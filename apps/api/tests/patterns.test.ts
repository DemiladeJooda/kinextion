/** What the app draws for "two things that move together" has to agree with what it says. */

import { describe, expect, it, vi } from "vitest";

const day = (i: number) => new Date(Date.UTC(2026, 10, i + 1, 12));
const sleep = [300, 320, 340, 420, 440, 460];
const moods = [4, 5, 4, 7, 8, 7];

vi.mock("@kinextion/database", () => ({
  prisma: {
    wearableMetric: { findMany: async () => sleep.map((value, i) => ({ metricType: "sleep_duration", date: day(i), value })) },
    moodEntry: { findMany: async () => moods.map((mood, i) => ({ mood, createdAt: day(i) })) },
    habitLog: { findMany: async () => [] },
  },
}));

const { computePatterns } = await import("../src/lib/patterns.js");

describe("computePatterns", () => {
  it("gives the averages on either side of the middle, pointing the same way as the words", async () => {
    const [p] = await computePatterns("u1");
    expect(p.with).toBe("mood");
    expect(p.summary).toContain("higher mood");
    expect(p.split!.high).toBeCloseTo(22 / 3);
    expect(p.split!.low).toBeCloseTo(13 / 3);
  });
});
