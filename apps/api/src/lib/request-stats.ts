/**
 * API load, per route per hour: how many requests, how slow, how many failed.
 *
 * This is the number that says when the API needs a second machine, a bigger
 * database or a cache. Counting happens in memory on every response and is
 * written once a minute as one upsert per route, so measuring the API adds
 * almost nothing to it. A failed write is logged and the counts are dropped:
 * losing a minute of stats is better than piling them up in memory.
 *
 * Nothing about the person or the request is kept: the route pattern
 * (/api/habits/:id, never the id), the method, the status class and timings.
 */

import type { FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { prisma } from "@kinextion/database";

const FLUSH_MS = 60_000;
const SLOW_MS = 1_000;

interface Bucket {
  hour: Date;
  route: string;
  method: string;
  status: number;
  count: number;
  totalMs: number;
  maxMs: number;
  slow: number;
}

const buckets = new Map<string, Bucket>();

export function hourOf(at: Date): Date {
  const h = new Date(at);
  h.setUTCMinutes(0, 0, 0);
  return h;
}

export const statusClass = (code: number) => Math.min(500, Math.max(200, Math.floor(code / 100) * 100));

/** Adds one response to this minute's counts. Exported for tests. */
export function countRequest(route: string, method: string, statusCode: number, ms: number, at = new Date()) {
  const hour = hourOf(at);
  const status = statusClass(statusCode);
  const key = `${hour.toISOString()} ${method} ${route} ${status}`;
  const b = buckets.get(key) ?? { hour, route, method, status, count: 0, totalMs: 0, maxMs: 0, slow: 0 };
  const rounded = Math.max(0, Math.round(ms));
  b.count += 1;
  b.totalMs += rounded;
  b.maxMs = Math.max(b.maxMs, rounded);
  if (rounded >= SLOW_MS) b.slow += 1;
  buckets.set(key, b);
}

/** What's waiting to be written. For tests. */
export function pendingStats(): Bucket[] {
  return [...buckets.values()];
}

/** Writes the counts so far and starts a fresh minute. */
export async function flushRequestStats(): Promise<number> {
  if (buckets.size === 0) return 0;
  const batch = [...buckets.values()];
  buckets.clear();
  try {
    // Raw SQL for GREATEST: an upsert can add to the counts but can't keep
    // the larger of two maximums.
    await prisma.$transaction(
      batch.map(
        (b) => prisma.$executeRaw`
          INSERT INTO "ApiStat" ("id", "hour", "route", "method", "status", "count", "totalMs", "maxMs", "slow")
          VALUES (${randomUUID()}, ${b.hour}, ${b.route}, ${b.method}, ${b.status}, ${b.count}, ${b.totalMs}, ${b.maxMs}, ${b.slow})
          ON CONFLICT ("hour", "route", "method", "status") DO UPDATE SET
            "count" = "ApiStat"."count" + EXCLUDED."count",
            "totalMs" = "ApiStat"."totalMs" + EXCLUDED."totalMs",
            "maxMs" = GREATEST("ApiStat"."maxMs", EXCLUDED."maxMs"),
            "slow" = "ApiStat"."slow" + EXCLUDED."slow"`
      )
    );
  } catch (err) {
    console.warn("[request-stats] dropped a minute of counts:", err instanceof Error ? err.message : err);
  }
  return batch.length;
}

/**
 * Counts every response by its route pattern. Health checks and unmatched
 * URLs (scanners trying /wp-admin) are left out so they don't drown the
 * real traffic. Writing starts only when `flush` is true: tests count without
 * a database.
 */
export function registerRequestStats(app: FastifyInstance, { flush }: { flush: boolean }) {
  app.addHook("onResponse", (request, reply, done) => {
    const route = request.routeOptions.url;
    if (route && route !== "/health") {
      countRequest(route, request.method, reply.statusCode, reply.elapsedTime);
    }
    done();
  });

  if (!flush) return;
  const timer = setInterval(() => void flushRequestStats(), FLUSH_MS);
  timer.unref();
  app.addHook("onClose", async () => {
    clearInterval(timer);
    await flushRequestStats();
  });
}
