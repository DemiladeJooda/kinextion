/**
 * App usage from the phone: opening it, leaving it, which screens.
 *
 * Signed in only, and always 202: usage stats must never surface an error in
 * the app or be worth retrying. The phone batches events and sends them
 * every half minute or when the app goes to the background; a batch that
 * arrives late keeps the time it happened, within the last week.
 */

import type { FastifyInstance } from "fastify";
import { prisma, type Prisma } from "@kinextion/database";
import { appEventBatchSchema } from "@kinextion/shared";

const WEEK_MS = 7 * 86_400_000;
/** Route patterns only: letters, digits and the brackets, slashes and dashes expo-router uses. */
const SCREEN = /^[\w\-/[\]().]{1,80}$/;

/** The phone's time for an event, unless it's implausible. */
export function eventTime(at: string | undefined, now = new Date()): Date {
  if (!at) return now;
  const t = new Date(at);
  const ms = t.getTime();
  if (Number.isNaN(ms) || ms > now.getTime() + 5 * 60_000 || ms < now.getTime() - WEEK_MS) return now;
  return t;
}

export async function usageRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireAuth);

  app.post("/events", { config: { rateLimit: { max: 30, timeWindow: "1 minute" } } }, async (request, reply) => {
    const parsed = appEventBatchSchema.safeParse(request.body);
    if (!parsed.success) return reply.status(202).send({ success: true, data: { accepted: 0 } });

    const { sessionId, platform, appVersion, events } = parsed.data;
    const now = new Date();
    try {
      await prisma.appEvent.createMany({
        data: events.map((e) => ({
          userId: request.userId,
          sessionId,
          name: e.name,
          screen: e.screen && SCREEN.test(e.screen) ? e.screen : null,
          props: (e.props ?? undefined) as Prisma.InputJsonValue | undefined,
          platform: platform ?? null,
          appVersion: appVersion ?? null,
          createdAt: eventTime(e.at, now),
        })),
      });
    } catch (err) {
      request.log.warn({ err }, "usage batch dropped");
    }
    return reply.status(202).send({ success: true, data: { accepted: events.length } });
  });
}
