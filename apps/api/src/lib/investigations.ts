/**
 * "Work it out" investigations: storage rules and how they read back.
 *
 * The guides open and update these through the `investigate` chat tool; the
 * app asks "better, same or worse?" on the check-back day through the routes
 * in modules/investigations. What the skill knows (where to look, red flags)
 * lives in @kinextion/ai-core; this file only keeps the record honest.
 */

import { z } from "zod";
import { prisma } from "@kinextion/database";
import { addDays, dateFromKey, localDateKey } from "@kinextion/shared";
import { INVESTIGATION_AREAS } from "@kinextion/ai-core";

/** More than this and nothing gets the attention it needs. */
export const MAX_OPEN = 3;
/** A change needs a few days to show anything, and two weeks is plenty. */
export const MIN_TRIAL_DAYS = 3;
export const MAX_TRIAL_DAYS = 14;
export const DEFAULT_TRIAL_DAYS = 7;

export const ACTIVE_STATUSES = ["open", "testing"] as const;

export const areaSchema = z.enum(INVESTIGATION_AREAS as [string, ...string[]]);
export const verdictSchema = z.enum(["suspect", "ruled_out", "unclear"]);
export const checkInAnswerSchema = z.enum(["better", "same", "worse"]);

export const findingSchema = z.object({
  factor: z.string().trim().min(2).max(60),
  verdict: verdictSchema,
  evidence: z.string().trim().max(200).default(""),
});
export type Finding = z.infer<typeof findingSchema>;

export const checkInSchema = z.object({
  date: z.string().date(),
  answer: checkInAnswerSchema,
  experiment: z.string().max(200).nullable(),
  note: z.string().max(300).optional(),
});
export type CheckIn = z.infer<typeof checkInSchema>;

export interface InvestigationRecord {
  id: string;
  concern: string;
  area: string;
  status: string;
  findings: unknown;
  experiment: string | null;
  experimentStartedOn: Date | null;
  checkBackOn: Date | null;
  checkIns: unknown;
  createdAt: Date;
}

/** Stored JSON, read defensively: a malformed row degrades to empty. */
export function readFindings(raw: unknown): Finding[] {
  const parsed = z.array(findingSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export function readCheckIns(raw: unknown): CheckIn[] {
  const parsed = z.array(checkInSchema).safeParse(raw);
  return parsed.success ? parsed.data : [];
}

/**
 * Add a finding, replacing an earlier one about the same factor — what was
 * a suspect yesterday can be ruled out today, and both shouldn't stand.
 */
export function withFinding(findings: Finding[], next: Finding): Finding[] {
  const key = next.factor.toLowerCase();
  return [...findings.filter((f) => f.factor.toLowerCase() !== key), next].slice(-12);
}

const toKey = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/** True when the app should be asking "better, same or worse?" today. */
export function checkBackDue(inv: Pick<InvestigationRecord, "status" | "checkBackOn">, todayKey: string): boolean {
  const due = toKey(inv.checkBackOn);
  return inv.status === "testing" && due !== null && due <= todayKey;
}

/** The trial's start and check-back dates for a change starting today. */
export function trialDates(todayKey: string, days = DEFAULT_TRIAL_DAYS) {
  const n = Math.min(MAX_TRIAL_DAYS, Math.max(MIN_TRIAL_DAYS, Math.round(days)));
  return { startedOn: dateFromKey(todayKey), checkBackOn: dateFromKey(addDays(todayKey, n)), days: n };
}

const VERDICT_WORD: Record<Finding["verdict"], string> = {
  suspect: "likely",
  ruled_out: "ruled out",
  unclear: "unclear",
};

/**
 * One line per investigation, for the guides' prompt. Includes the id so the
 * tool can be pointed at it, and the last check-in so a guide picks up where
 * the app left off.
 */
export function describeInvestigation(inv: InvestigationRecord, todayKey: string): string {
  const parts = [`[id ${inv.id}] ${inv.concern} (${inv.area}, ${inv.status})`];

  const findings = readFindings(inv.findings);
  if (findings.length) {
    parts.push(
      `Findings: ${findings
        .map((f) => `${f.factor}: ${VERDICT_WORD[f.verdict]}${f.evidence ? ` (${f.evidence})` : ""}`)
        .join("; ")}`
    );
  }

  if (inv.experiment) {
    const since = toKey(inv.experimentStartedOn);
    const back = toKey(inv.checkBackOn);
    parts.push(
      `Trying${since ? ` since ${since}` : ""}: ${inv.experiment}` +
        (back ? (back <= todayKey ? `; check-back due now` : `; check back ${back}`) : "")
    );
  }

  const checkIns = readCheckIns(inv.checkIns);
  const last = checkIns[checkIns.length - 1];
  if (last) {
    parts.push(
      `Last check-in ${last.date}: ${last.answer}${last.experiment ? ` after "${last.experiment}"` : ""}${
        last.note ? ` (${last.note})` : ""
      }`
    );
  }
  if (checkIns.length >= 3 && checkIns.slice(-3).every((c) => c.answer !== "better")) {
    parts.push("Three changes without improvement: suggest someone who can examine them.");
  }

  return `${parts.join(". ")}.`;
}

/** Active investigations, oldest first. */
export async function activeInvestigations(userId: string) {
  return prisma.investigation.findMany({
    where: { userId, status: { in: [...ACTIVE_STATUSES] } },
    orderBy: { createdAt: "asc" },
  });
}

/** Prompt lines for the guides. Best-effort: empty on any failure. */
export async function investigationsForPrompt(userId: string, timeZone: string): Promise<string[]> {
  const todayKey = localDateKey(new Date(), timeZone);
  const rows = await activeInvestigations(userId);
  return rows.map((r) => describeInvestigation(r, todayKey));
}

/**
 * Record a check-in from the app. The change being tried ends either way:
 * the guide decides what to try next with the person, in conversation.
 */
export function applyCheckIn(
  inv: InvestigationRecord,
  answer: CheckIn["answer"],
  todayKey: string,
  note?: string
) {
  const checkIns = [
    ...readCheckIns(inv.checkIns),
    { date: todayKey, answer, experiment: inv.experiment, ...(note ? { note } : {}) },
  ].slice(-12);
  return {
    checkIns,
    status: "open",
    checkBackOn: null,
    // Keep the change named if it helped, so "keep doing it" stays visible.
    experiment: answer === "better" ? inv.experiment : null,
  };
}
