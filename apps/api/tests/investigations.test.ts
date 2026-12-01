/**
 * "Work it out": the record the guides keep, and the context they read.
 *
 * What has to hold: findings about the same factor replace each other rather
 * than contradict; a trial always has a sane length and a check-back day; the
 * guides can't open more than three at once, touch someone else's, or keep
 * investigating after a referral; and the calendar a guide sees is today and
 * tomorrow only, titles trimmed, nothing about who.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any> & { id: string };
const db: { investigations: Row[] } = { investigations: [] };

vi.mock("@kinextion/database", () => ({
  prisma: {
    investigation: {
      count: async ({ where }: { where: Row }) =>
        db.investigations.filter((i) => i.userId === where.userId && where.status.in.includes(i.status)).length,
      create: async ({ data }: { data: Row }) => {
        const row = {
          id: `inv${db.investigations.length + 1}`,
          status: "open",
          findings: [],
          checkIns: [],
          experiment: null,
          experimentStartedOn: null,
          checkBackOn: null,
          createdAt: new Date(),
          ...data,
        };
        db.investigations.push(row);
        return row;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        db.investigations.find((i) => i.id === where.id) ?? null,
      update: async ({ where, data }: { where: { id: string }; data: Row }) =>
        Object.assign(db.investigations.find((i) => i.id === where.id)!, data),
      deleteMany: async ({ where }: { where: Row }) => {
        const before = db.investigations.length;
        db.investigations = db.investigations.filter((i) => !(i.id === where.id && i.userId === where.userId));
        return { count: before - db.investigations.length };
      },
    },
  },
}));

const { runChatTool, undoChatAction } = await import("../src/modules/ai/chat-tools.js");
const {
  applyCheckIn,
  checkBackDue,
  describeInvestigation,
  trialDates,
  withFinding,
} = await import("../src/lib/investigations.js");
const { formatAgenda } = await import("../src/lib/integration-sync.js");
const { describeLifeSignals, describeWorkouts } = await import("../src/lib/life-signals.js");
const { buildContext } = await import("@kinextion/ai-core");

const log = { info: () => {}, warn: () => {}, error: () => {} } as never;
const ctx = (userId = "u1") => ({ userId, timeZone: "UTC", log, created: 0 });

beforeEach(() => {
  db.investigations = [];
});

// ─── The record ───────────────────────────────────────────────────────────────

describe("findings", () => {
  it("replace an earlier verdict on the same factor instead of contradicting it", () => {
    const first = withFinding([], { factor: "Shoes", verdict: "suspect", evidence: "old trainers" });
    const second = withFinding(first, { factor: "shoes", verdict: "ruled_out", evidence: "new pair, same ache" });
    expect(second).toHaveLength(1);
    expect(second[0].verdict).toBe("ruled_out");
  });
});

describe("trials", () => {
  it("are clamped to 3–14 days so a result means something", () => {
    expect(trialDates("2026-11-30", 1).days).toBe(3);
    expect(trialDates("2026-11-30", 40).days).toBe(14);
    expect(trialDates("2026-11-30").checkBackOn.toISOString().slice(0, 10)).toBe("2026-12-07");
  });

  it("are due for a check-back only while testing, on or after the day", () => {
    const checkBackOn = new Date("2026-12-07T00:00:00Z");
    expect(checkBackDue({ status: "testing", checkBackOn }, "2026-12-06")).toBe(false);
    expect(checkBackDue({ status: "testing", checkBackOn }, "2026-12-07")).toBe(true);
    expect(checkBackDue({ status: "open", checkBackOn }, "2026-12-08")).toBe(false);
  });

  it("end on a check-in, keeping the change named only if it helped", () => {
    const inv = {
      id: "i",
      concern: "Back aches after work",
      area: "body",
      status: "testing",
      findings: [],
      experiment: "Walk after each meeting",
      experimentStartedOn: new Date("2026-11-30"),
      checkBackOn: new Date("2026-12-07"),
      checkIns: [],
      createdAt: new Date(),
    };
    const better = applyCheckIn(inv, "better", "2026-12-07");
    expect(better).toMatchObject({ status: "open", checkBackOn: null, experiment: "Walk after each meeting" });
    expect(better.checkIns[0]).toMatchObject({ answer: "better", experiment: "Walk after each meeting" });
    expect(applyCheckIn(inv, "same", "2026-12-07").experiment).toBeNull();
  });
});

describe("what the guides read", () => {
  const base = {
    id: "inv9",
    concern: "Lower back aches after work",
    area: "body",
    status: "testing",
    findings: [
      { factor: "Long unbroken sitting", verdict: "suspect", evidence: "6+ hrs booked most days" },
      { factor: "Shoes", verdict: "ruled_out", evidence: "" },
    ],
    experiment: "Stand and walk after each meeting",
    experimentStartedOn: new Date("2026-11-23T00:00:00Z"),
    checkBackOn: new Date("2026-11-30T00:00:00Z"),
    checkIns: [],
    createdAt: new Date(),
  };

  it("names the id, the findings, the change and when it's due", () => {
    const line = describeInvestigation(base, "2026-11-30");
    expect(line).toContain("[id inv9]");
    expect(line).toContain("Long unbroken sitting: likely (6+ hrs booked most days)");
    expect(line).toContain("Shoes: ruled out");
    expect(line).toContain("check-back due now");
  });

  it("suggests someone who can examine them after three changes without improvement", () => {
    const checkIns = ["same", "worse", "same"].map((answer, n) => ({
      date: `2026-11-0${n + 1}`,
      answer,
      experiment: `change ${n}`,
    }));
    expect(describeInvestigation({ ...base, checkIns }, "2026-11-30")).toContain("examine them");
  });
});

// ─── The tool ─────────────────────────────────────────────────────────────────

describe("the investigate tool", () => {
  it("opens, records a finding, starts a trial and closes", async () => {
    const opened = await runChatTool("investigate", { action: "open", concern: "Back aches after work", area: "body" }, ctx());
    expect(opened.isError).toBeFalsy();
    expect(opened.action?.undo).toEqual({ kind: "drop_investigation", investigationId: "inv1" });

    const found = await runChatTool(
      "investigate",
      { action: "finding", investigation_id: "inv1", factor: "Sitting", verdict: "suspect", evidence: "long meeting days" },
      ctx()
    );
    // Working notes, not news: no card.
    expect(found.action).toBeUndefined();
    expect(db.investigations[0].findings).toHaveLength(1);

    const tried = await runChatTool(
      "investigate",
      { action: "try", investigation_id: "inv1", change: "Walk to the kitchen after each meeting", days: 7 },
      ctx()
    );
    expect(tried.action?.title).toContain("Trying for 7 days");
    expect(db.investigations[0].status).toBe("testing");
    expect(db.investigations[0].checkBackOn).toBeInstanceOf(Date);

    await runChatTool("investigate", { action: "close", investigation_id: "inv1", outcome: "resolved" }, ctx());
    expect(db.investigations[0]).toMatchObject({ status: "resolved", checkBackOn: null });
  });

  it("refuses a fourth open investigation", async () => {
    for (const concern of ["Back", "Sleep", "Energy"]) {
      await runChatTool("investigate", { action: "open", concern: `${concern} problem`, area: "body" }, ctx());
    }
    const fourth = await runChatTool("investigate", { action: "open", concern: "Knee problem", area: "body" }, ctx());
    expect(fourth.isError).toBe(true);
    expect(db.investigations).toHaveLength(3);
  });

  it("won't touch someone else's", async () => {
    await runChatTool("investigate", { action: "open", concern: "Back aches", area: "body" }, ctx("u1"));
    const r = await runChatTool(
      "investigate",
      { action: "try", investigation_id: "inv1", change: "Different chair" },
      ctx("u2")
    );
    expect(r.isError).toBe(true);
    expect(db.investigations[0].status).toBe("open");
  });

  it("stops after a referral: no trials on a closed investigation", async () => {
    await runChatTool("investigate", { action: "open", concern: "Back pain with numb legs", area: "body" }, ctx());
    const referred = await runChatTool(
      "investigate",
      { action: "close", investigation_id: "inv1", outcome: "referred" },
      ctx()
    );
    expect(referred.action?.title).toBe("Worth seeing someone about");
    const r = await runChatTool("investigate", { action: "try", investigation_id: "inv1", change: "New chair" }, ctx());
    expect(r.isError).toBe(true);
  });

  it("can be undone from its card", async () => {
    await runChatTool("investigate", { action: "open", concern: "Back aches", area: "body" }, ctx());
    expect(await undoChatAction("u1", "UTC", { kind: "drop_investigation", investigationId: "inv1" }, log)).toBe(true);
    expect(db.investigations).toHaveLength(0);
  });

  it("rejects an area it doesn't know", async () => {
    const r = await runChatTool("investigate", { action: "open", concern: "Something", area: "finance" }, ctx());
    expect(r.isError).toBe(true);
  });
});

// ─── Calendar agenda ──────────────────────────────────────────────────────────

describe("formatAgenda", () => {
  it("keeps today and tomorrow, in local wall-clock time", () => {
    const lines = formatAgenda(
      [
        { title: "Standup", start: "2026-11-30T09:00:00-06:00", end: "2026-11-30T09:15:00-06:00", allDay: false },
        { title: "Yesterday's thing", start: "2026-11-29T15:00:00-06:00", end: "2026-11-29T16:00:00-06:00", allDay: false },
        { title: "Dentist", start: "2026-12-01T14:00:00-06:00", end: "2026-12-01T15:00:00-06:00", allDay: false },
        { title: "Next week", start: "2026-12-07T10:00:00-06:00", end: "2026-12-07T11:00:00-06:00", allDay: false },
      ],
      "2026-11-30"
    );
    expect(lines).toEqual(["Today 09:00–09:15: Standup", "Tomorrow 14:00–15:00: Dentist"]);
  });

  it("shows a multi-day trip that started earlier but covers today", () => {
    const lines = formatAgenda(
      [{ title: "Conference in Austin", start: "2026-11-28", end: "2026-12-02", allDay: true }],
      "2026-11-30"
    );
    expect(lines).toEqual(["Today, all day: Conference in Austin"]);
  });

  it("trims long titles", () => {
    const [line] = formatAgenda(
      [{ title: "x".repeat(200), start: "2026-11-30T09:00:00Z", end: "2026-11-30T10:00:00Z", allDay: false }],
      "2026-11-30"
    );
    expect(line.length).toBeLessThan(90);
  });
});

// ─── Life signals ─────────────────────────────────────────────────────────────

describe("describeLifeSignals", () => {
  it("words sleep, steps and the shape of the calendar", () => {
    const s = describeLifeSignals([
      { metricType: "sleep_duration", value: 400, provider: "oura" },
      { metricType: "steps", value: 3500, provider: "apple_health" },
      { metricType: "calendar_busy_minutes", value: 400, provider: "google_calendar" },
      { metricType: "calendar_busy_minutes", value: 380, provider: "google_calendar" },
      { metricType: "calendar_busy_minutes", value: 420, provider: "google_calendar" },
      { metricType: "calendar_first_busy_minute", value: 540, provider: "google_calendar" },
    ]);
    expect(s.body).toContain("Average sleep: 6h 40m");
    expect(s.body).toContain("Average daily steps: 3,500");
    expect(s.calendar).toContain("First commitment typically at 09:00");
    expect(s.calendar).toContain("3 days in the last 30 had 6+ hours booked");
    // Calendars are a different kind of source and aren't listed as devices.
    expect(s.providers).toEqual(["oura", "apple_health"]);
  });

  it("says nothing when nothing is connected", () => {
    expect(describeLifeSignals([])).toEqual({ body: [], calendar: [], providers: [] });
    expect(describeWorkouts([])).toBeNull();
  });
});

// ─── The prompt ───────────────────────────────────────────────────────────────

describe("the guides' context", () => {
  it("carries the skill, their day and body, and what's being worked out", () => {
    const { systemPrompt } = buildContext(
      "altheo",
      {
        profile: null,
        lifeSignals: ["Average daily steps: 3,500"],
        agenda: ["Today 14:00–15:00: Dentist"],
        investigations: ["[id inv1] Back aches after work (body, open)."],
      },
      []
    );
    expect(systemPrompt).toContain("## Working it out");
    expect(systemPrompt).toContain("## Their Day and Body");
    expect(systemPrompt).toContain("## Their Calendar, Today and Tomorrow");
    expect(systemPrompt).toContain("## What You're Working Out Together");
    expect(systemPrompt).toContain("## Kinextion's Voice");
  });

  it("leaves sections out entirely when there's nothing to say", () => {
    const { systemPrompt } = buildContext("kairo", { profile: null }, []);
    expect(systemPrompt).not.toContain("## Their Day and Body");
    expect(systemPrompt).not.toContain("## Their Calendar");
  });
});
