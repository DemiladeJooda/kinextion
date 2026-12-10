/**
 * Internal, for the team: the habits success measures, what the guides cost,
 * usage against cost, and content reports to review.
 *
 * Only accounts listed in ADMIN_USER_IDS (comma-separated Clerk user ids)
 * get in; everyone else gets a 404, so the route doesn't advertise itself.
 * Metrics are aggregates. Reports carry the reported words, so they can be
 * judged, but never who reported them.
 */

import type { FastifyInstance } from "fastify";
import { getAuth } from "@clerk/fastify";
import { z } from "zod";
import { prisma } from "@kinextion/database";
import { loadHabitMetrics } from "../../lib/habit-metrics.js";
import { loadAICostMetrics } from "../../lib/ai-cost-metrics.js";
import { loadScalingMetrics } from "../../lib/scaling-metrics.js";

/** The report window: 7 to 365 days, 28 by default. */
const windowDays = (raw?: string) => Math.min(365, Math.max(7, Number(raw) || 28));

export function adminIds(env: NodeJS.ProcessEnv = process.env): Set<string> {
  return new Set(
    (env.ADMIN_USER_IDS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

export async function adminRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireAuth);
  app.addHook("preHandler", async (request, reply) => {
    const clerkId = getAuth(request).userId;
    if (!clerkId || !adminIds().has(clerkId)) {
      return reply.status(404).send({ success: false, error: "Not found" });
    }
  });

  app.get<{ Querystring: { days?: string } }>("/metrics", async (request) => {
    return { success: true, data: await loadHabitMetrics(windowDays(request.query.days)) };
  });

  /** What the guides cost, per person and per task. */
  app.get<{ Querystring: { days?: string } }>("/ai-costs", async (request) => {
    return { success: true, data: await loadAICostMetrics(windowDays(request.query.days)) };
  });

  /**
   * Reports waiting for a person: community responses and comments, and
   * guide replies. Oldest first, so nothing waits longest. Apple asks for
   * "timely responses" to reports; aim to clear this list within a day.
   */
  app.get<{ Querystring: { status?: string } }>("/reports", async (request) => {
    const status = ["open", "actioned", "dismissed"].includes(request.query.status ?? "") ? request.query.status! : "open";
    const reports = await prisma.contentReport.findMany({
      where: { status },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: { id: true, responseId: true, commentId: true, messageId: true, excerpt: true, reason: true, note: true, status: true, createdAt: true, reviewedAt: true },
    });
    const commentIds = reports.map((r) => r.commentId).filter((id): id is string => Boolean(id));
    const comments = commentIds.length
      ? await prisma.roomComment.findMany({ where: { id: { in: commentIds } }, select: { id: true, body: true, deletedAt: true } })
      : [];
    const bodies = new Map(comments.map((c) => [c.id, c.deletedAt ? null : c.body]));
    return {
      success: true,
      data: reports.map((r) => ({
        ...r,
        kind: r.commentId ? "comment" : r.responseId ? "response" : "guide_reply",
        text: r.commentId ? (bodies.get(r.commentId) ?? null) : r.excerpt,
      })),
    };
  });

  /**
   * Act on a report. `remove` takes a comment down (its words go, the thread
   * keeps its shape) or rejects a response so nobody can hear it; for a
   * guide reply it marks the report handled, since the fix is in the
   * guidance, not the data. `dismiss` closes it with nothing changed.
   */
  app.post<{ Params: { id: string } }>("/reports/:id", async (request, reply) => {
    const parsed = z.object({ action: z.enum(["remove", "dismiss"]) }).safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: "action must be remove or dismiss" });
    const report = await prisma.contentReport.findUnique({ where: { id: request.params.id } });
    if (!report) return reply.status(404).send({ success: false, error: "Not found" });
    const now = new Date();
    if (parsed.data.action === "remove") {
      if (report.commentId) await prisma.roomComment.updateMany({ where: { id: report.commentId, deletedAt: null }, data: { deletedAt: now } });
      if (report.responseId) await prisma.roomResponse.updateMany({ where: { id: report.responseId }, data: { status: "rejected", publishedAt: null } });
    }
    // Every report about the same thing is settled together.
    const same = report.commentId ? { commentId: report.commentId } : report.responseId ? { responseId: report.responseId } : { id: report.id };
    const { count } = await prisma.contentReport.updateMany({
      where: { ...same, status: "open" },
      data: { status: parsed.data.action === "remove" ? "actioned" : "dismissed", reviewedAt: now },
    });
    return { success: true, data: { settled: count } };
  });

  /** How often the app is used against what it costs to run, with projections. */
  app.get<{ Querystring: { days?: string } }>("/scaling", async (request) => {
    return { success: true, data: await loadScalingMetrics(windowDays(request.query.days)) };
  });
}
