/**
 * How Kinextion is used against what it costs to run, for planning scale.
 *
 * Three sources side by side: how often people open the app and for how
 * long (AppEvent), how hard that works the API (ApiStat), and what the
 * paid services cost (AiUsage for Claude, ServiceUsage for voice and
 * images). Dividing one by another gives the per-person numbers that
 * project: what a month costs per active person, how many requests a
 * person makes a day, how busy the busiest hour gets. Those projected to
 * 100, 1,000 and 10,000 people are a first answer to "what happens if this
 * works?", and a straight line: real growth brings caching wins and
 * bursts the line can't see.
 *
 * Aggregates only. Nothing here names a person.
 */

import { prisma } from "@kinextion/database";

const usd = (micros: number) => Math.round(micros) / 1_000_000;
const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;
const ratio = (a: number, b: number) => (b ? a / b : null);

export interface ScalingInput {
  days: number;
  from: Date;
  to: Date;
  usage: {
    /** Distinct people per day that opened the app, oldest first. */
    dailyActive: number[];
    /** Distinct people in the last 7 days of the window. */
    weeklyActive: number;
    /** Distinct people in the whole window. */
    windowActive: number;
    sessions: number;
    medianSessionSeconds: number | null;
    avgScreensPerSession: number | null;
    topScreens: Array<{ screen: string; views: number }>;
    platforms: Array<{ platform: string; people: number }>;
    signups: number;
    /** Of people who signed up at least a day / a week before the window's end, how many came back after. */
    returnedDay1: { cohort: number; returned: number };
    returnedDay7: { cohort: number; returned: number };
  };
  activity: { guideMessages: number; habitLogs: number; checkIns: number; workouts: number };
  api: {
    requests: number;
    errors5xx: number;
    errors4xx: number;
    totalMs: number;
    slow: number;
    busiestHour: { hour: string; requests: number } | null;
    routes: Array<{ route: string; method: string; requests: number; totalMs: number; maxMs: number; errors: number }>;
  };
  costs: {
    aiMicros: number;
    aiCalls: number;
    aiInputTokens: number;
    aiOutputTokens: number;
    services: Array<{ service: string; task: string; calls: number; units: number; unit: string; costMicros: number }>;
  };
}

export function scalingMetrics(input: ScalingInput) {
  const { days, usage, activity, api, costs } = input;
  const toMonth = 30 / days;
  const avgDaily = usage.dailyActive.length ? usage.dailyActive.reduce((s, n) => s + n, 0) / days : 0;
  const serviceMicros = costs.services.reduce((s, x) => s + x.costMicros, 0);
  const totalMicros = costs.aiMicros + serviceMicros;
  const people = usage.windowActive;
  const monthlyPerPerson = people ? (totalMicros * toMonth) / people : null;
  const requestsPerPersonDay = people && avgDaily ? api.requests / days / avgDaily : null;
  const dauShare = people ? avgDaily / people : null;

  /** What N monthly active people would mean at this window's rates. */
  const project = (n: number) => ({
    monthlyActive: n,
    monthlyCostUsd: monthlyPerPerson === null ? null : round(usd(monthlyPerPerson * n)),
    dailyActive: dauShare === null ? null : Math.round(dauShare * n),
    requestsPerDay: requestsPerPersonDay === null || dauShare === null ? null : Math.round(requestsPerPersonDay * dauShare * n),
    busiestHourRequests:
      api.busiestHour && people ? Math.round((api.busiestHour.requests / people) * n) : null,
    /** Requests a second at the busiest hour's average pace. Bursts within the hour run higher. */
    busiestHourPerSecond: api.busiestHour && people ? round((api.busiestHour.requests / people / 3600) * n, 2) : null,
  });

  return {
    window: { days, from: input.from.toISOString(), to: input.to.toISOString() },
    usage: {
      averageDailyActive: round(avgDaily, 1),
      weeklyActive: usage.weeklyActive,
      monthlyActive: people,
      /** Daily over monthly: how much of the month people show up. 0.2 is healthy for an everyday app. */
      stickiness: ratio(avgDaily, people) === null ? null : round(avgDaily / people, 3),
      sessions: usage.sessions,
      sessionsPerActiveDay: avgDaily ? round(usage.sessions / days / avgDaily, 2) : null,
      medianSessionMinutes: usage.medianSessionSeconds === null ? null : round(usage.medianSessionSeconds / 60, 1),
      avgScreensPerSession: usage.avgScreensPerSession === null ? null : round(usage.avgScreensPerSession, 1),
      signups: usage.signups,
      cameBackNextDay: ratio(usage.returnedDay1.returned, usage.returnedDay1.cohort),
      cameBackAfterAWeek: ratio(usage.returnedDay7.returned, usage.returnedDay7.cohort),
      topScreens: usage.topScreens,
      platforms: usage.platforms,
      dailyActive: usage.dailyActive,
    },
    activity: {
      ...activity,
      perActivePerson: people
        ? {
            guideMessages: round(activity.guideMessages / people, 1),
            habitLogs: round(activity.habitLogs / people, 1),
            checkIns: round(activity.checkIns / people, 1),
            workouts: round(activity.workouts / people, 1),
          }
        : null,
    },
    api: {
      requests: api.requests,
      requestsPerActivePersonPerDay: requestsPerPersonDay === null ? null : round(requestsPerPersonDay, 1),
      averageMs: api.requests ? Math.round(api.totalMs / api.requests) : null,
      serverErrorRate: ratio(api.errors5xx, api.requests),
      clientErrorRate: ratio(api.errors4xx, api.requests),
      slowShare: ratio(api.slow, api.requests),
      busiestHour: api.busiestHour,
      /** Where the server's time goes: the routes to cache or speed up first. */
      byTime: [...api.routes]
        .sort((a, b) => b.totalMs - a.totalMs)
        .slice(0, 15)
        .map((r) => ({ ...r, averageMs: r.requests ? Math.round(r.totalMs / r.requests) : 0 })),
    },
    costs: {
      totalUsd: round(usd(totalMicros), 4),
      projectedMonthlyUsd: round(usd(totalMicros * toMonth)),
      aiUsd: round(usd(costs.aiMicros), 4),
      servicesUsd: round(usd(serviceMicros), 4),
      perActivePersonMonthlyUsd: monthlyPerPerson === null ? null : round(usd(monthlyPerPerson), 4),
      perSessionUsd: usage.sessions ? round(usd(totalMicros / usage.sessions), 4) : null,
      perGuideMessageUsd: activity.guideMessages ? round(usd(costs.aiMicros / activity.guideMessages), 4) : null,
      aiTokensPerActivePersonPerDay:
        people && avgDaily ? Math.round((costs.aiInputTokens + costs.aiOutputTokens) / days / avgDaily) : null,
      aiCalls: costs.aiCalls,
      services: costs.services.map((s) => ({ ...s, usd: round(usd(s.costMicros), 4) })),
    },
    projections: [100, 1_000, 10_000].map(project),
  };
}

export type ScalingMetrics = ReturnType<typeof scalingMetrics>;

const num = (v: unknown) => (typeof v === "bigint" ? Number(v) : typeof v === "number" ? v : Number(v ?? 0));

export async function loadScalingMetrics(days = 28): Promise<ScalingMetrics> {
  const to = new Date();
  const from = new Date(to.getTime() - days * 86_400_000);
  const weekAgo = new Date(to.getTime() - 7 * 86_400_000);
  const dayAgo = new Date(to.getTime() - 86_400_000);
  const window = { createdAt: { gte: from, lt: to } };

  const [daily, weekly, monthly, sessions, screens, platforms, signups, d1, d7] = await Promise.all([
    prisma.$queryRaw<Array<{ day: Date; people: bigint }>>`
      SELECT date_trunc('day', "createdAt") AS day, count(DISTINCT "userId") AS people
      FROM "AppEvent" WHERE "createdAt" >= ${from} AND "createdAt" < ${to}
      GROUP BY 1 ORDER BY 1`,
    prisma.$queryRaw<Array<{ n: bigint }>>`
      SELECT count(DISTINCT "userId") AS n FROM "AppEvent" WHERE "createdAt" >= ${weekAgo} AND "createdAt" < ${to}`,
    prisma.$queryRaw<Array<{ n: bigint }>>`
      SELECT count(DISTINCT "userId") AS n FROM "AppEvent" WHERE "createdAt" >= ${from} AND "createdAt" < ${to}`,
    // A session's length is the foreground seconds the phone reported when
    // it went to the background, or first to last event when it never did.
    prisma.$queryRaw<Array<{ sessions: bigint; median: number | null; screens: number | null }>>`
      WITH s AS (
        SELECT "sessionId",
          COALESCE(SUM(("props"->>'seconds')::numeric) FILTER (WHERE "name" = 'app_background'),
                   EXTRACT(EPOCH FROM max("createdAt") - min("createdAt"))) AS secs,
          count(*) FILTER (WHERE "name" = 'screen_view') AS screens
        FROM "AppEvent" WHERE "createdAt" >= ${from} AND "createdAt" < ${to}
        GROUP BY "sessionId")
      SELECT count(*) AS sessions,
        percentile_cont(0.5) WITHIN GROUP (ORDER BY secs)::float AS median,
        avg(screens)::float AS screens
      FROM s`,
    prisma.appEvent.groupBy({
      by: ["screen"],
      where: { ...window, name: "screen_view", screen: { not: null } },
      _count: { _all: true },
      orderBy: { _count: { screen: "desc" } },
      take: 15,
    }),
    prisma.$queryRaw<Array<{ platform: string | null; people: bigint }>>`
      SELECT "platform", count(DISTINCT "userId") AS people FROM "AppEvent"
      WHERE "createdAt" >= ${from} AND "createdAt" < ${to} GROUP BY 1`,
    prisma.user.count({ where: window }),
    prisma.$queryRaw<Array<{ cohort: bigint; returned: bigint }>>`
      SELECT count(*) AS cohort,
        count(*) FILTER (WHERE EXISTS (
          SELECT 1 FROM "AppEvent" e WHERE e."userId" = u."id" AND e."createdAt" >= u."createdAt" + interval '1 day')) AS returned
      FROM "User" u WHERE u."createdAt" >= ${from} AND u."createdAt" < ${dayAgo}`,
    prisma.$queryRaw<Array<{ cohort: bigint; returned: bigint }>>`
      SELECT count(*) AS cohort,
        count(*) FILTER (WHERE EXISTS (
          SELECT 1 FROM "AppEvent" e WHERE e."userId" = u."id" AND e."createdAt" >= u."createdAt" + interval '7 days')) AS returned
      FROM "User" u WHERE u."createdAt" >= ${from} AND u."createdAt" < ${weekAgo}`,
  ]);

  const [guideMessages, habitLogs, checkIns, workouts, routes, busiest, ai, services] = await Promise.all([
    prisma.message.count({ where: { ...window, role: "user" } }),
    prisma.habitLog.count({ where: window }),
    prisma.moodEntry.count({ where: window }),
    prisma.workoutLog.count({ where: window }),
    prisma.apiStat.groupBy({
      by: ["route", "method", "status"],
      where: { hour: { gte: from, lt: to } },
      _sum: { count: true, totalMs: true, slow: true },
      _max: { maxMs: true },
    }),
    prisma.$queryRaw<Array<{ hour: Date; requests: bigint }>>`
      SELECT "hour", sum("count") AS requests FROM "ApiStat"
      WHERE "hour" >= ${from} AND "hour" < ${to} GROUP BY 1 ORDER BY 2 DESC LIMIT 1`,
    prisma.aiUsage.aggregate({
      where: window,
      _sum: { costMicros: true, inputTokens: true, outputTokens: true, cacheReadTokens: true, cacheWriteTokens: true },
      _count: { _all: true },
    }),
    prisma.serviceUsage.groupBy({
      by: ["service", "task", "unit"],
      where: window,
      _sum: { units: true, costMicros: true },
      _count: { _all: true },
    }),
  ]);

  // Fold status classes into one row per route.
  const byRoute = new Map<string, ScalingInput["api"]["routes"][number]>();
  let requests = 0, errors5xx = 0, errors4xx = 0, totalMs = 0, slow = 0;
  for (const r of routes) {
    const count = r._sum.count ?? 0;
    const key = `${r.method} ${r.route}`;
    const row = byRoute.get(key) ?? { route: r.route, method: r.method, requests: 0, totalMs: 0, maxMs: 0, errors: 0 };
    row.requests += count;
    row.totalMs += r._sum.totalMs ?? 0;
    row.maxMs = Math.max(row.maxMs, r._max.maxMs ?? 0);
    if (r.status === 500) row.errors += count;
    byRoute.set(key, row);
    requests += count;
    totalMs += r._sum.totalMs ?? 0;
    slow += r._sum.slow ?? 0;
    if (r.status === 500) errors5xx += count;
    if (r.status === 400) errors4xx += count;
  }

  // Days with nobody still count as zero, so the daily average is honest.
  const perDay = new Map(daily.map((d) => [d.day.toISOString().slice(0, 10), num(d.people)]));
  const dailyActive = Array.from({ length: days }, (_, i) => {
    const day = new Date(from.getTime() + (i + 1) * 86_400_000).toISOString().slice(0, 10);
    return perDay.get(day) ?? 0;
  });

  const s = sessions[0];
  return scalingMetrics({
    days,
    from,
    to,
    usage: {
      dailyActive,
      weeklyActive: num(weekly[0]?.n),
      windowActive: num(monthly[0]?.n),
      sessions: num(s?.sessions),
      medianSessionSeconds: s?.median ?? null,
      avgScreensPerSession: s?.screens ?? null,
      topScreens: screens.map((x) => ({ screen: x.screen ?? "", views: x._count._all })),
      platforms: platforms.map((p) => ({ platform: p.platform ?? "unknown", people: num(p.people) })),
      signups,
      returnedDay1: { cohort: num(d1[0]?.cohort), returned: num(d1[0]?.returned) },
      returnedDay7: { cohort: num(d7[0]?.cohort), returned: num(d7[0]?.returned) },
    },
    activity: { guideMessages, habitLogs, checkIns, workouts },
    api: {
      requests,
      errors5xx,
      errors4xx,
      totalMs,
      slow,
      busiestHour: busiest[0] ? { hour: busiest[0].hour.toISOString(), requests: num(busiest[0].requests) } : null,
      routes: [...byRoute.values()],
    },
    costs: {
      aiMicros: ai._sum.costMicros ?? 0,
      aiCalls: ai._count._all,
      aiInputTokens: (ai._sum.inputTokens ?? 0) + (ai._sum.cacheReadTokens ?? 0) + (ai._sum.cacheWriteTokens ?? 0),
      aiOutputTokens: ai._sum.outputTokens ?? 0,
      services: services.map((x) => ({
        service: x.service,
        task: x.task,
        unit: x.unit,
        calls: x._count._all,
        units: x._sum.units ?? 0,
        costMicros: x._sum.costMicros ?? 0,
      })),
    },
  });
}
