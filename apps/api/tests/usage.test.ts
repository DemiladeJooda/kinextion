/**
 * Usage measurement: the app's events, the API's own load, the other paid
 * services, and the report that divides one by another.
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://test/test";
process.env.CLERK_SECRET_KEY = "sk_test_x";
process.env.CLERK_PUBLISHABLE_KEY = "pk_test_x";
process.env.ANTHROPIC_API_KEY = "sk-ant-test";
process.env.INTEGRATIONS_ENCRYPTION_KEY = "test-encryption-key-for-usage-tests";

const state: { events: Array<Record<string, unknown>>; reports: Array<Record<string, unknown>> } = { events: [], reports: [] };
let clerkId: string | null = "clerk_1";

vi.mock("@clerk/fastify", () => ({
  clerkPlugin: async () => {},
  getAuth: () => ({ userId: clerkId }),
  clerkClient: { users: { getUser: async () => ({ emailAddresses: [{ emailAddress: "t@example.com" }] }) } },
}));
vi.mock("@kinextion/database", () => {
  const user = { id: "user_1", clerkId: "clerk_1", email: "t@example.com" };
  return {
    Prisma: { DbNull: null },
    prisma: {
      user: { findUnique: async () => user, create: async () => user },
      appEvent: {
        createMany: async ({ data }: { data: Array<Record<string, unknown>> }) => {
          state.events.push(...data);
          return { count: data.length };
        },
      },
      contentReport: {
        create: async ({ data }: { data: Record<string, unknown> }) => {
          state.reports.push(data);
          return data;
        },
      },
    },
  };
});

const { buildApp } = await import("../src/server.js");
const { eventTime } = await import("../src/modules/usage/routes.js");
const { countRequest, pendingStats, statusClass } = await import("../src/lib/request-stats.js");
const { scalingMetrics } = await import("../src/lib/scaling-metrics.js");
const { audioSeconds, serviceCostMicros } = await import("../src/lib/service-usage.js");

let app: Awaited<ReturnType<typeof buildApp>>["app"];
beforeAll(async () => {
  ({ app } = await buildApp());
  await app.ready();
});
afterAll(async () => {
  await app.close();
});
beforeEach(() => {
  state.events = [];
  state.reports = [];
  clerkId = "clerk_1";
});

describe("POST /api/usage/events", () => {
  const batch = {
    sessionId: "session-abc123",
    platform: "ios",
    appVersion: "0.1.0",
    events: [
      { name: "app_open", props: { cold: true } },
      { name: "screen_view", screen: "/habit/[id]" },
      { name: "screen_view", screen: "/habit/ck123?name=Jo Smith" },
    ],
  };

  it("stores events against the signed-in person, dropping a screen that isn't a route pattern", async () => {
    const res = await app.inject({ method: "POST", url: "/api/usage/events", payload: batch });
    expect(res.statusCode).toBe(202);
    expect(state.events).toHaveLength(3);
    expect(state.events.every((e) => e.userId === "user_1" && e.sessionId === "session-abc123")).toBe(true);
    expect(state.events.map((e) => e.screen)).toEqual([null, "/habit/[id]", null]);
  });

  it("drops an event name that isn't on the list, without an error", async () => {
    const res = await app.inject({ method: "POST", url: "/api/usage/events", payload: { ...batch, events: [{ name: "typed_text", props: { text: "secret" } }] } });
    expect(res.statusCode).toBe(202);
    expect(state.events).toHaveLength(0);
  });

  it("needs a session", async () => {
    clerkId = null;
    const res = await app.inject({ method: "POST", url: "/api/usage/events", payload: batch });
    expect(res.statusCode).toBe(401);
  });
});

describe("event time", () => {
  const now = new Date("2026-12-07T12:00:00Z");
  it("keeps the phone's time within the last week", () => {
    expect(eventTime("2026-12-05T09:00:00Z", now).toISOString()).toBe("2026-12-05T09:00:00.000Z");
  });
  it("uses the server's time for anything implausible", () => {
    expect(eventTime("2026-11-01T09:00:00Z", now)).toBe(now);
    expect(eventTime("2027-01-01T09:00:00Z", now)).toBe(now);
    expect(eventTime(undefined, now)).toBe(now);
  });
});

describe("request stats", () => {
  it("counts by route pattern, not by URL", async () => {
    await app.inject({ method: "GET", url: "/api/nope/123" });
    await app.inject({ method: "POST", url: "/api/usage/events", payload: { sessionId: "x" } });
    const routes = pendingStats().map((b) => `${b.method} ${b.route} ${b.status}`);
    expect(routes).toContain("POST /api/usage/events 200");
    expect(routes.some((r) => r.includes("123"))).toBe(false);
  });

  it("folds status codes into classes and keeps the slowest", () => {
    expect([201, 304, 429, 503].map(statusClass)).toEqual([200, 300, 400, 500]);
    const at = new Date("2026-12-07T10:15:00Z");
    countRequest("/api/test-route", "GET", 200, 40, at);
    countRequest("/api/test-route", "GET", 204, 1500, at);
    const b = pendingStats().find((x) => x.route === "/api/test-route")!;
    expect(b).toMatchObject({ count: 2, totalMs: 1540, maxMs: 1500, slow: 1, status: 200 });
    expect(b.hour.toISOString()).toBe("2026-12-07T10:00:00.000Z");
  });
});

describe("service costs", () => {
  it("prices speech by character, listening by second and images by quality", () => {
    expect(serviceCostMicros("elevenlabs", "speak", 1000)).toBe(50_000);
    expect(serviceCostMicros("openai", "listen", 60)).toBe(3_000);
    expect(serviceCostMicros("openai", "avatar", 1, "high")).toBe(250_000);
    expect(audioSeconds(40_000, "audio/mp4")).toBe(10);
    expect(audioSeconds(320_000, "audio/wav")).toBe(10);
  });
});

describe("POST /api/chat/me/report", () => {
  it("keeps the reported reply for review", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/chat/me/report",
      payload: { persona: "kairo", reply: "Skip meals to lose weight faster.", reason: "harmful" },
    });
    expect(res.statusCode).toBe(201);
    expect(state.reports[0]).toMatchObject({ reporterId: "user_1", reason: "harmful", excerpt: "[kairo] Skip meals to lose weight faster." });
  });

  it("refuses a reason that isn't on the list", async () => {
    const res = await app.inject({ method: "POST", url: "/api/chat/me/report", payload: { persona: "kairo", reply: "x", reason: "boring" } });
    expect(res.statusCode).toBe(400);
  });
});

describe("the scaling report", () => {
  const base = {
    days: 10,
    from: new Date("2026-11-27T00:00:00Z"),
    to: new Date("2026-12-07T00:00:00Z"),
    usage: {
      dailyActive: [4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
      weeklyActive: 8,
      windowActive: 10,
      sessions: 80,
      medianSessionSeconds: 150,
      avgScreensPerSession: 6,
      topScreens: [],
      platforms: [{ platform: "ios", people: 10 }],
      signups: 10,
      returnedDay1: { cohort: 10, returned: 6 },
      returnedDay7: { cohort: 5, returned: 2 },
    },
    activity: { guideMessages: 200, habitLogs: 300, checkIns: 40, workouts: 10 },
    api: { requests: 4000, errors5xx: 4, errors4xx: 40, totalMs: 400_000, slow: 20, busiestHour: { hour: "2026-12-01T13:00:00.000Z", requests: 360 }, routes: [] },
    costs: { aiMicros: 2_000_000, aiCalls: 250, aiInputTokens: 900_000, aiOutputTokens: 100_000, services: [{ service: "openai", task: "speak", calls: 50, units: 20_000, unit: "chars", costMicros: 340_000 }] },
  };

  it("divides cost and load by the people using it", () => {
    const m = scalingMetrics(base);
    expect(m.usage.averageDailyActive).toBe(4);
    expect(m.usage.stickiness).toBe(0.4);
    expect(m.usage.cameBackNextDay).toBe(0.6);
    expect(m.costs.totalUsd).toBe(2.34);
    // $2.34 over 10 days is $7.02 for a 30-day month, shared by 10 people.
    expect(m.costs.projectedMonthlyUsd).toBe(7.02);
    expect(m.costs.perActivePersonMonthlyUsd).toBe(0.702);
    expect(m.costs.perGuideMessageUsd).toBe(0.01);
    expect(m.api.requestsPerActivePersonPerDay).toBe(100);
    expect(m.api.serverErrorRate).toBe(0.001);
  });

  it("projects in a straight line to more people", () => {
    const [hundred, thousand] = scalingMetrics(base).projections;
    expect(hundred).toMatchObject({ monthlyActive: 100, monthlyCostUsd: 70.2, dailyActive: 40, requestsPerDay: 4000, busiestHourRequests: 3600 });
    expect(thousand.busiestHourPerSecond).toBe(10);
  });

  it("says nothing rather than dividing by zero", () => {
    const m = scalingMetrics({ ...base, usage: { ...base.usage, dailyActive: [], windowActive: 0, sessions: 0 } });
    expect(m.costs.perActivePersonMonthlyUsd).toBeNull();
    expect(m.projections[0].monthlyCostUsd).toBeNull();
  });
});
