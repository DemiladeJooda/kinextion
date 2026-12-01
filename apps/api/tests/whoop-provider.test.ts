import { afterEach, describe, expect, it, vi } from "vitest";
import { whoop } from "../src/modules/integrations/providers/whoop.js";

const SINCE = new Date("2026-11-10T12:00:00.000Z");

type Pages = Record<string, { status?: number; body?: unknown }[]>;

/** Serves each path's pages in order and records the URLs asked for. */
function stubWhoop(pages: Pages): URL[] {
  const calls: URL[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: URL) => {
      calls.push(input);
      const page = pages[input.pathname]?.shift() ?? { body: { records: [] } };
      const status = page.status ?? 200;
      return { ok: status < 400, status, json: async () => page.body };
    })
  );
  return calls;
}

function workout(start: string, minutes: number, sport = "running", offset = "Z") {
  const end = new Date(Date.parse(start) + minutes * 60000).toISOString();
  return { start, end, sport_name: sport, timezone_offset: offset };
}

const RECOVERY = "/developer/v2/recovery";
const WORKOUT = "/developer/v2/activity/workout";

afterEach(() => vi.unstubAllGlobals());

describe("whoop.fetchMetrics", () => {
  it("reads every page from the v2 API", async () => {
    const calls = stubWhoop({
      [RECOVERY]: [
        { body: { records: [{ created_at: "2026-11-10T13:00:00Z", score: { recovery_score: 70 } }], next_token: "page2" } },
        { body: { records: [{ created_at: "2026-11-11T13:00:00Z", score: { recovery_score: 40 } }] } },
      ],
    });

    const metrics = await whoop.fetchMetrics("token", SINCE);

    expect(metrics.filter((m) => m.metricType === "recovery").map((m) => m.value)).toEqual([70, 40]);
    expect(calls.every((u) => u.pathname.includes("/developer/v2/"))).toBe(true);
    const recoveryCalls = calls.filter((u) => u.pathname === RECOVERY);
    expect(recoveryCalls).toHaveLength(2);
    expect(recoveryCalls[0].searchParams.get("limit")).toBe("25");
    expect(recoveryCalls[1].searchParams.get("nextToken")).toBe("page2");
  });

  it("fails the sync when recovery can't be read", async () => {
    stubWhoop({ [RECOVERY]: [{ status: 500 }] });
    await expect(whoop.fetchMetrics("token", SINCE)).rejects.toThrow("(500)");
  });

  it("keeps recovery when workouts are refused", async () => {
    stubWhoop({
      [RECOVERY]: [{ body: { records: [{ created_at: "2026-11-11T13:00:00Z", score: { hrv_rmssd_milli: 55 } }] } }],
      [WORKOUT]: [{ status: 403 }],
    });

    const metrics = await whoop.fetchMetrics("token", SINCE);

    expect(metrics.map((m) => m.metricType)).toEqual(["hrv"]);
  });

  it("adds up training minutes and leaves out recovery activities", async () => {
    stubWhoop({
      [WORKOUT]: [
        {
          body: {
            records: [
              workout("2026-11-11T08:00:00.000Z", 30),
              workout("2026-11-11T18:00:00.000Z", 20, "weightlifting"),
              workout("2026-11-11T20:00:00.000Z", 45, "meditation"),
              workout("2026-11-11T21:00:00.000Z", 15, "Ice Bath"),
              workout("2026-11-11T22:00:00.000Z", 10, "ice_bath"),
            ],
          },
        },
      ],
    });

    const metrics = await whoop.fetchMetrics("token", SINCE);

    expect(metrics).toEqual([{ metricType: "workout", date: "2026-11-11", value: 50, unit: "min" }]);
  });

  it("puts an evening workout on the day it happened locally", async () => {
    stubWhoop({ [WORKOUT]: [{ body: { records: [workout("2026-11-11T01:30:00.000Z", 40, "running", "-06:00")] } }] });

    const [metric] = await whoop.fetchMetrics("token", SINCE);

    expect(metric.date).toBe("2026-11-10");
  });

  it("only sends days it has seen in full, so a later sync can't shrink a total", async () => {
    const calls = stubWhoop({
      [WORKOUT]: [
        {
          body: {
            records: [
              workout("2026-11-08T15:00:00.000Z", 60), // Partly outside the window.
              workout("2026-11-09T15:00:00.000Z", 25),
            ],
          },
        },
      ],
    });

    const metrics = await whoop.fetchMetrics("token", SINCE);

    expect(calls.find((u) => u.pathname === WORKOUT)?.searchParams.get("start")).toBe("2026-11-07T12:00:00.000Z");
    expect(metrics.map((m) => m.date)).toEqual(["2026-11-09"]);
  });
});
