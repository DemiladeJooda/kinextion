/**
 * Making someone's avatar.
 *
 * Photos come in, an image goes back, and neither is kept here. The finished
 * avatar lives on the person's own phone. Photos are only passed to the image
 * model for that one request.
 */

import type { FastifyBaseLogger, FastifyInstance } from "fastify";
import { avatarPrompt, avatarRequestSchema, exerciseOf, type AvatarRequest, type ExerciseForm } from "@kinextion/shared";
import { poseLooksRight, sealMatches } from "../forms/service.js";
import { recordServiceUsage } from "../../lib/service-usage.js";

/** Seven phone photos as base64 fit well under this. */
const BODY_LIMIT = 26 * 1024 * 1024;

function referencesOf(request: AvatarRequest): string[] {
  if (request.kind === "base") return request.images;
  if (request.kind === "mood") return [request.avatar, request.face];
  return request.previous ? [request.avatar, request.previous] : [request.avatar];
}

function toBlob(base64: string): Blob {
  return new Blob([new Uint8Array(Buffer.from(base64, "base64"))], { type: "image/jpeg" });
}

class ImageError extends Error {
  constructor(
    readonly code: string | undefined,
    readonly status: number
  ) {
    super(`Image model said no (${status})`);
  }
}

const imageModel = () => process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-2";
const qualityOf = (request: AvatarRequest) => (request.kind === "base" ? "high" : "medium");

async function draw(request: AvatarRequest, prompt: string, key: string): Promise<string> {
  const form = new FormData();
  form.append("model", imageModel());
  form.append("prompt", prompt);
  form.append("size", request.kind === "mood" ? "1024x1024" : "1024x1536");
  form.append("quality", qualityOf(request));
  form.append("output_format", "jpeg");
  referencesOf(request).forEach((image, i) => form.append("image[]", toBlob(image), `ref-${i}.jpg`));

  const res = await fetch("https://api.openai.com/v1/images/edits", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  });
  const body = (await res.json()) as { data?: { b64_json?: string }[]; error?: { code?: string } };
  const image = body.data?.[0]?.b64_json;
  if (!res.ok || !image) throw new ImageError(body.error?.code, res.status);
  recordServiceUsage({ service: "openai", task: "avatar", model: imageModel(), units: 1, unit: "images", quality: qualityOf(request) });
  return image;
}

/**
 * Draws a pose, has it looked at, and draws it once more if it's wrong. Null
 * when the second go is wrong too: a bad example is worse than none. If the
 * check itself is down, the picture is withheld for the same reason.
 */
async function drawChecked(request: Extract<AvatarRequest, { kind: "form" }>, exercise: ExerciseForm, prompt: string, key: string, log: FastifyBaseLogger): Promise<string | null> {
  let wording = prompt;
  for (let go = 1; go <= 2; go++) {
    const image = await draw(request, wording, key);
    const check = await poseLooksRight(image, exercise.name, exercise[request.frame]);
    if (check.ok) return image;
    log.info({ exercise: exercise.id, frame: request.frame, go, problem: check.problem }, "avatar pose redrawn");
    wording = `${prompt} An earlier attempt got this wrong, so fix it: ${check.problem}`;
  }
  return null;
}

export async function avatarRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireAuth);

  app.post(
    "/generate",
    {
      bodyLimit: BODY_LIMIT,
      config: { rateLimit: { max: 40, timeWindow: "1 hour", keyGenerator: (request) => request.headers.authorization ?? request.ip } },
    },
    async (request, reply) => {
      const parsed = avatarRequestSchema.safeParse(request.body);
      if (!parsed.success) return reply.status(400).send({ success: false, error: "Those photos didn't come through. Try again?" });

      const key = process.env.OPENAI_API_KEY;
      if (!key) return reply.status(501).send({ success: false, error: "Avatars aren't set up yet." });

      const input = parsed.data;
      const prompt = avatarPrompt(input);
      const genuine = input.kind !== "form" || "id" in input.exercise || sealMatches(input.exercise.found, input.exercise.seal);
      if (!prompt || !genuine) return reply.status(400).send({ success: false, error: "We don't have that one yet." });

      try {
        const image = input.kind === "form" ? await drawChecked(input, exerciseOf(input)!, prompt, key, request.log) : await draw(input, prompt, key);
        if (!image) return reply.status(422).send({ success: false, error: "The picture didn't show good form, so we left it out. The steps below are right." });
        return { success: true, data: { image } };
      } catch (err) {
        const code = err instanceof ImageError ? err.code : undefined;
        request.log.warn({ err, code }, "avatar generation refused or failed");
        const blocked = code === "moderation_blocked";
        return reply.status(blocked ? 422 : 502).send({
          success: false,
          error: blocked ? "That one wouldn't generate. Try a clearer photo in everyday clothes." : "Couldn't make that just now. Try again in a moment.",
        });
      }
    }
  );
}
