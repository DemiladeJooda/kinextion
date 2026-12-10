import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { audioSeconds, recordServiceUsage } from "../../lib/service-usage.js";
import { z } from "zod";
import { prisma } from "@kinextion/database";
import { sendMessageSchema } from "@kinextion/shared";
import { getGreeting } from "@kinextion/ai-core";
import {
  describeAIFailure,
  sendToAI,
  streamChatWithTools,
  streamFromAI,
} from "./services/ai-service.js";
import {
  CHAT_ACTIONS_PROMPT,
  CHAT_TOOLS,
  runChatTool,
  LISTEN_NOTE,
  undoChatAction,
  undoSpecSchema,
  type ChatAction,
  type ToolContext,
} from "./chat-tools.js";
import {
  MAX_AUDIO_BYTES,
  MAX_SPEECH_CHARS,
  VOICE_PROMPT,
  premiumVoice,
  speakable,
  transcriber,
} from "./voice.js";
import { prepareTurn, resolveConversation } from "./conversation.js";
import { compactConversation } from "../../lib/memory/store.js";
import type { ChatMessage, Persona } from "@kinextion/shared";

/**
 * Each call is a model request plus a background summarisation, making this
 * the most expensive surface in the API and the one most worth capping.
 */
const CHAT_RATE_LIMIT = { rateLimit: { max: 20, timeWindow: "1 minute" } };

export async function chatRoutes(app: FastifyInstance) {
  // Must be `async`: Fastify's hook runner continues only when a hook returns
  // a promise, so a bare `return` here would hang the request forever.
  app.addHook("preHandler", async (request, reply) => {
    // /greeting/:persona carries no user data — leave it open.
    if (request.url.startsWith("/api/chat/greeting/")) return;
    await app.requireAuth(request, reply);
  });

  /**
   * Compaction is best-effort and off the reply path — the user already has
   * their answer, and a failed compaction should never surface as a failed
   * message. The nightly retention job catches whatever this misses.
   */
  const compactInBackground = (conversationId: string) => {
    void compactConversation(conversationId).catch((err) => {
      app.log.warn({ err, conversationId }, "background compaction failed");
    });
  };

  // Send a message and get the whole reply at once.
  app.post("/me/message", { config: CHAT_RATE_LIMIT }, async (request, reply) => {
    const parsed = sendMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      });
    }

    const { persona, content, conversationId, topicId } = parsed.data;
    const convo = await resolveConversation(request.userId, persona, conversationId);
    if ("error" in convo) {
      return reply.status(404).send({ success: false, error: "Conversation not found" });
    }

    const turn = await prepareTurn(
      request.userId,
      convo.id,
      persona as Persona,
      content,
      topicId,
      request.timeZone
    );
    let aiResponse: string;
    try {
      aiResponse = await sendToAI(persona as Persona, turn.systemPrompt, turn.messages);
    } catch (err) {
      const failure = describeAIFailure(err);
      app.log.error({ err, cause: failure.cause, conversationId: convo.id }, "chat failed");
      return reply
        .status(failure.status)
        .send({ success: false, error: failure.message, code: failure.code });
    }

    await prisma.message.create({
      data: { conversationId: convo.id, role: "assistant", content: aiResponse },
    });

    compactInBackground(convo.id);

    return {
      success: true,
      data: { conversationId: convo.id, message: aiResponse, persona },
    };
  });

  /**
   * Same exchange, streamed as plain UTF-8 text.
   *
   * The conversation id travels in a response header rather than the body,
   * because the body is the reply text itself — a client streaming tokens
   * into a bubble can't also be parsing an envelope out of it.
   */
  app.post("/me/stream", { config: CHAT_RATE_LIMIT }, async (request, reply) => {
    const parsed = sendMessageSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(", "),
      });
    }

    const { persona, content, conversationId, topicId, voice } = parsed.data;
    const convo = await resolveConversation(request.userId, persona, conversationId);
    if ("error" in convo) {
      return reply.status(404).send({ success: false, error: "Conversation not found" });
    }

    const turn = await prepareTurn(
      request.userId,
      convo.id,
      persona as Persona,
      content,
      topicId,
      request.timeZone
    );
    if (voice) turn.systemPrompt = `${turn.systemPrompt}\n\n${VOICE_PROMPT}`;

    // Client navigated away or hit stop → abort upstream so we stop paying
    // for tokens nobody will read.
    const controller = new AbortController();
    request.raw.on("close", () => controller.abort());

    // Newer apps ask for events: text plus action cards, with the guide able
    // to act in the app. Older builds keep the plain-text stream.
    if (request.headers["x-chat-protocol"] === "events") {
      return streamEvents(request, reply, convo.id, persona as Persona, turn, controller);
    }

    /**
     * Headers wait for the first chunk of text. Committing to a 200 before
     * the model has answered meant a failure (no credits, a bad key, an
     * outage) arrived as a reply bubble saying "Something went wrong" — it
     * looked like the guide talking. Until text flows, a failure can still
     * be a real error response the app shows as one.
     */
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      reply.raw.writeHead(200, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-store",
        // Stops nginx and friends buffering the stream into one chunk.
        "X-Accel-Buffering": "no",
        "X-Conversation-Id": convo.id,
      });
    };

    let full = "";
    let streamed = "";
    try {
      full = await streamFromAI(
        persona as Persona,
        turn.systemPrompt,
        turn.messages,
        (chunk) => {
          start();
          streamed += chunk;
          reply.raw.write(chunk);
        },
        controller.signal
      );
    } catch (err) {
      if (controller.signal.aborted) {
        if (started) reply.raw.end();
        return reply;
      }
      const failure = describeAIFailure(err);
      app.log.error({ err, cause: failure.cause, conversationId: convo.id }, "chat stream failed");
      if (!started) {
        return reply
          .status(failure.status)
          .header("X-Conversation-Id", convo.id)
          .send({ success: false, error: failure.message, code: failure.code });
      }
      // Cut off mid-reply: keep what arrived and say so.
      reply.raw.write("\n\n(I got cut off there — say that again?)");
      full = streamed;
    }
    reply.raw.end();

    // Persist whatever actually reached the user, even a partial reply —
    // otherwise the next turn's history would contradict what's on screen.
    if (full) {
      await prisma.message.create({
        data: { conversationId: convo.id, role: "assistant", content: full },
      });
      compactInBackground(convo.id);
    }

    return reply;
  });

  // Conversation history for the authenticated user.
  app.get<{ Querystring: { persona?: string } }>("/me/conversations", async (request) => {
    const { persona } = request.query;
    const where: Record<string, unknown> = { userId: request.userId };
    if (persona) where.persona = persona;

    const conversations = await prisma.conversation.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      include: { messages: { orderBy: { createdAt: "desc" }, take: 1 } },
    });

    return { success: true, data: conversations };
  });

  /** Whether this conversation has had its one "want a playlist?" for the day. */
  async function offeredListenToday(conversationId: string): Promise<boolean> {
    const since = new Date(Date.now() - 20 * 3_600_000);
    return (
      (await prisma.message
        .count({ where: { conversationId, role: "assistant", createdAt: { gte: since }, content: { contains: LISTEN_NOTE } } })
        .catch(() => 0)) > 0
    );
  }

  /**
   * The chat as newline-delimited JSON events:
   *   {"t":"text","v":"…"}       part of the reply
   *   {"t":"action","action":{…}} something the guide did, with its Undo
   *   {"t":"error","v":"…"}      it went wrong after text had started
   *   {"t":"done"}
   * Headers still wait for the first event, so a failure before anything is
   * said is a real error response, as on the plain-text route.
   */
  async function streamEvents(
    request: FastifyRequest,
    reply: FastifyReply,
    conversationId: string,
    persona: Persona,
    turn: { systemPrompt: string; messages: ChatMessage[] },
    controller: AbortController
  ) {
    let started = false;
    const send = (event: Record<string, unknown>) => {
      if (!started) {
        started = true;
        reply.raw.writeHead(200, {
          "Content-Type": "application/x-ndjson; charset=utf-8",
          "Cache-Control": "no-cache, no-store",
          "X-Accel-Buffering": "no",
          "X-Conversation-Id": conversationId,
        });
      }
      reply.raw.write(`${JSON.stringify(event)}\n`);
    };

    const ctx: ToolContext = {
      userId: request.userId,
      timeZone: request.timeZone,
      log: request.log,
      created: 0,
      listenOffered: await offeredListenToday(conversationId),
    };
    const actions: ChatAction[] = [];
    let streamed = "";

    try {
      const full = await streamChatWithTools({
        persona,
        systemPrompt: `${turn.systemPrompt}\n\n${CHAT_ACTIONS_PROMPT}`,
        messages: turn.messages,
        tools: CHAT_TOOLS,
        onText: (v) => {
          streamed += v;
          send({ t: "text", v });
        },
        runTool: async (name, input) => {
          const outcome = await runChatTool(name, input, ctx);
          request.log.info({ event: "chat_tool", name, ok: !outcome.isError }, "chat event");
          if (outcome.action) {
            actions.push(outcome.action);
            send({ t: "action", action: outcome.action });
          }
          return outcome;
        },
        signal: controller.signal,
      });
      streamed = full;
    } catch (err) {
      if (controller.signal.aborted) {
        if (started) reply.raw.end();
        return reply;
      }
      const failure = describeAIFailure(err);
      app.log.error({ err, cause: failure.cause, conversationId }, "chat stream failed");
      if (!started) {
        return reply
          .status(failure.status)
          .header("X-Conversation-Id", conversationId)
          .send({ success: false, error: failure.message, code: failure.code });
      }
      send({ t: "error", v: "I got cut off there — say that again?" });
    }
    send({ t: "done" });
    reply.raw.end();

    // The transcript keeps the words plus a short note of what was done, so
    // the next turn knows ("Added: Push-ups") without storing tool traffic.
    const note = actions.length ? `\n\n[${actions.map((a) => a.title).join("; ")}]` : "";
    if (streamed || note) {
      await prisma.message.create({
        data: { conversationId, role: "assistant", content: `${streamed}${note}`.trim() },
      });
      compactInBackground(conversationId);
    }
    return reply;
  }

  /**
   * Whether a premium voice is set up (the app uses the phone's voice
   * otherwise), and whether the server can listen for builds without the
   * phone's recogniser, like Expo Go.
   */
  app.get("/me/voice", async () => {
    const provider = premiumVoice();
    const listener = transcriber();
    return {
      success: true,
      data: { premium: Boolean(provider), provider: provider?.id ?? null, listening: Boolean(listener) },
    };
  });

  // Raw audio clips, only on this route's scope. Fastify's default parsers
  // don't take audio, and the global 1 MB limit is too small for speech.
  app.addContentTypeParser(/^audio\//, { parseAs: "buffer", bodyLimit: MAX_AUDIO_BYTES }, (_req, body, done) =>
    done(null, body)
  );

  /** A recorded clip of the user talking, as text. 501 when no listener is set up. */
  app.post("/me/transcribe", { config: CHAT_RATE_LIMIT }, async (request, reply) => {
    const provider = transcriber();
    if (!provider) return reply.status(501).send({ success: false, error: "Listening isn't set up on the server." });
    const audio = request.body;
    if (!Buffer.isBuffer(audio) || audio.length < 1000) {
      return reply.status(400).send({ success: false, error: "Didn't catch anything." });
    }
    try {
      const contentType = request.headers["content-type"] ?? "audio/mp4";
      const text = await provider.transcribe(audio, contentType);
      recordServiceUsage({ service: provider.id, task: "listen", model: provider.model(), units: audioSeconds(audio.length, contentType), unit: "seconds" });
      return { success: true, data: { text } };
    } catch (err) {
      request.log.warn({ err, provider: provider.id }, "transcription failed");
      // Outside production say why, so a wrong key doesn't look like a quiet mic.
      const detail = process.env.NODE_ENV !== "production" && err instanceof Error ? ` (${err.message})` : "";
      return reply.status(502).send({ success: false, error: `Couldn't hear that. Try again?${detail}` });
    }
  });

  /** A guide's reply, spoken in the premium voice. 501 when there isn't one. */
  app.post("/me/speech", { config: CHAT_RATE_LIMIT }, async (request, reply) => {
    const parsed = z
      .object({ persona: z.enum(["altheo", "kairo"]), text: z.string().min(1).max(MAX_SPEECH_CHARS) })
      .safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: "Nothing to say." });
    const provider = premiumVoice();
    if (!provider) return reply.status(501).send({ success: false, error: "No premium voice set up." });
    const text = speakable(parsed.data.text);
    if (!text) return reply.status(400).send({ success: false, error: "Nothing to say." });
    try {
      const { audio, contentType } = await provider.synthesize(text, parsed.data.persona);
      recordServiceUsage({ service: provider.id, task: "speak", model: provider.model(), units: text.length, unit: "chars" });
      return reply.header("Content-Type", contentType).header("Cache-Control", "no-store").send(audio);
    } catch (err) {
      request.log.warn({ err, provider: provider.id }, "speech failed");
      return reply.status(502).send({ success: false, error: "The voice didn't come through." });
    }
  });

  /**
   * Report something a guide said: harmful, wrong or inappropriate. The
   * reply's text is kept with the report (chats are compacted, and the team
   * has to read what was said to act on it) and the team reviews it in
   * GET /api/admin/reports. Apple 1.2 and 4.7: AI output needs a way to
   * flag it, the same as anything a person posts.
   */
  app.post("/me/report", { config: { rateLimit: { max: 10, timeWindow: "10 minutes" } } }, async (request, reply) => {
    const parsed = z
      .object({
        persona: z.enum(["altheo", "kairo"]),
        reply: z.string().trim().min(1).max(4000),
        reason: z.enum(["harmful", "wrong", "inappropriate", "other"]),
        note: z.string().trim().max(500).optional(),
        messageId: z.string().max(64).optional(),
      })
      .safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: "Couldn't send that report." });
    const { persona, reply: text, reason, note, messageId } = parsed.data;
    await prisma.contentReport.create({
      data: {
        reporterId: request.userId,
        messageId: messageId ?? null,
        excerpt: `[${persona}] ${text}`.slice(0, 4000),
        reason,
        note: note ?? null,
      },
    });
    request.log.warn({ reason, persona }, "guide reply reported");
    return reply.status(201).send({ success: true, data: { recorded: true } });
  });

  /** Undo an action from its card in the chat. */
  app.post("/me/actions/undo", async (request, reply) => {
    const parsed = z.object({ undo: undoSpecSchema }).safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: "Nothing to undo." });
    }
    const ok = await undoChatAction(request.userId, request.timeZone, parsed.data.undo, request.log);
    if (!ok) return reply.status(404).send({ success: false, error: "That's already gone." });
    return { success: true, data: { undone: true } };
  });

  // Get greeting from a persona.
  app.get<{ Params: { persona: string } }>("/greeting/:persona", async (request) => {
    const persona = request.params.persona as Persona;
    return { success: true, data: { message: getGreeting(persona), persona } };
  });
}
