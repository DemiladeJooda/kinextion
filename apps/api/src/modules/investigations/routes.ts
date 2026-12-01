/**
 * "Work it out" from the app's side.
 *
 * The guides open investigations and record findings in conversation (the
 * `investigate` chat tool). The app needs three things of its own: to show
 * what's being worked out, to ask "better, same or worse?" on the check-back
 * day without anyone opening a chat, and to let someone close or delete one.
 */

import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "@kinextion/database";
import {
  activeInvestigations,
  applyCheckIn,
  checkBackDue,
  checkInAnswerSchema,
  readCheckIns,
  readFindings,
  type InvestigationRecord,
} from "../../lib/investigations.js";

/** Who leads on each area: Althea the body and energy, Kairo sleep and mood. */
export function guideFor(area: string): "altheo" | "kairo" {
  return area === "sleep" || area === "mood" ? "kairo" : "altheo";
}

export function toView(inv: InvestigationRecord, todayKey: string) {
  const checkIns = readCheckIns(inv.checkIns);
  return {
    id: inv.id,
    concern: inv.concern,
    area: inv.area,
    status: inv.status,
    guide: guideFor(inv.area),
    findings: readFindings(inv.findings),
    experiment: inv.experiment,
    experimentStartedOn: inv.experimentStartedOn?.toISOString().slice(0, 10) ?? null,
    checkBackOn: inv.checkBackOn?.toISOString().slice(0, 10) ?? null,
    checkBackDue: checkBackDue(inv, todayKey),
    lastCheckIn: checkIns[checkIns.length - 1] ?? null,
  };
}

const checkInBody = z.object({
  answer: checkInAnswerSchema,
  note: z.string().trim().max(300).optional(),
});

const closeBody = z.object({ outcome: z.enum(["resolved", "closed"]) });

export async function investigationRoutes(app: FastifyInstance) {
  app.addHook("preHandler", app.requireAuth);

  async function owned(userId: string, id: string) {
    const inv = await prisma.investigation.findUnique({ where: { id } });
    return inv && inv.userId === userId ? inv : null;
  }

  app.get("/", async (request) => {
    const today = request.localToday();
    const rows = await activeInvestigations(request.userId);
    return { success: true, data: rows.map((r) => toView(r, today)) };
  });

  app.post<{ Params: { id: string } }>("/:id/check-in", async (request, reply) => {
    const parsed = checkInBody.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: "Answer better, same or worse." });
    }
    const inv = await owned(request.userId, request.params.id);
    if (!inv) return reply.status(404).send({ success: false, error: "Not found" });
    if (inv.status !== "testing") {
      return reply.status(409).send({ success: false, error: "Nothing is being tried right now." });
    }

    const today = request.localToday();
    const next = applyCheckIn(inv, parsed.data.answer, today, parsed.data.note);
    const updated = await prisma.investigation.update({
      where: { id: inv.id },
      data: { checkIns: next.checkIns, status: next.status, checkBackOn: next.checkBackOn, experiment: next.experiment },
    });
    request.log.info({ event: "investigation_check_in", area: inv.area, answer: parsed.data.answer }, "investigation event");
    return { success: true, data: toView(updated, today) };
  });

  app.post<{ Params: { id: string } }>("/:id/close", async (request, reply) => {
    const parsed = closeBody.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: "Invalid outcome" });
    const inv = await owned(request.userId, request.params.id);
    if (!inv) return reply.status(404).send({ success: false, error: "Not found" });

    await prisma.investigation.update({
      where: { id: inv.id },
      data: { status: parsed.data.outcome, checkBackOn: null },
    });
    return { success: true, data: { closed: true } };
  });

  /** Gone entirely, findings and all. Their data, their call. */
  app.delete<{ Params: { id: string } }>("/:id", async (request, reply) => {
    const r = await prisma.investigation.deleteMany({ where: { id: request.params.id, userId: request.userId } });
    if (!r.count) return reply.status(404).send({ success: false, error: "Not found" });
    return { success: true, data: { deleted: true } };
  });
}
