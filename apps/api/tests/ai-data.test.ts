/**
 * Data whose terms forbid AI use must never be in a prompt, and can't be
 * connected while that's so. See src/lib/ai-data.ts for the terms.
 */

import { describe, expect, it, vi } from "vitest";

const findMany = vi.fn(async (_args: { where: Record<string, unknown> }) => [] as unknown[]);
vi.mock("@kinextion/database", () => ({
  prisma: {
    wearableMetric: { findMany },
    workoutLog: { findMany: async () => [] },
    moodEntry: { findMany: async () => [] },
    habitLog: { findMany: async () => [] },
  },
}));

const { isHeld, mayReachAi } = await import("../src/lib/ai-data.js");
const { lifeSignalsFor } = await import("../src/lib/life-signals.js");
const { computePatterns } = await import("../src/lib/patterns.js");
const { PROVIDERS } = await import("../src/modules/integrations/providers/index.js");

describe("whose data may reach the guides", () => {
  it("holds back every provider whose terms forbid it", () => {
    for (const p of ["strava", "spotify", "oura", "whoop"]) {
      expect(PROVIDERS[p]).toBeDefined();
      expect(isHeld(p)).toBe(true);
    }
    for (const p of ["apple_health", "health_connect", "google_calendar", "outlook_calendar"]) expect(mayReachAi(p)).toBe(true);
  });

  it("keeps a provider nobody has vetted out by default", () => {
    expect(mayReachAi("something_new")).toBe(false);
  });

  it("only ever reads allowed sources for a prompt", async () => {
    await lifeSignalsFor("u1");
    await computePatterns("u1");
    expect(findMany).toHaveBeenCalledTimes(2);
    for (const [args] of findMany.mock.calls) {
      const allowed = (args.where.provider as { in: string[] }).in;
      expect(allowed).toContain("apple_health");
      expect(allowed).not.toContain("strava");
    }
  });
});
