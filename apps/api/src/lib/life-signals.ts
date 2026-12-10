/**
 * What connected services say about someone's days, in words a guide can use.
 *
 * Two readers: the habit assistant (lib/habit-context.ts), which has always
 * had this, and the guides in conversation, which didn't — so Althea could be
 * asked about an aching back with no idea the person sits through six hours of
 * meetings a day and walks 3,000 steps. Both now read the same lines from the
 * same function, so they can't drift into knowing different things.
 *
 * Numbers only. Calendar metrics are the five per-day shape figures that
 * calendar-rhythm.ts reduces events to; titles never reach this file.
 */

import { prisma } from "@kinextion/database";
import { aiAllowedProviders } from "./ai-data.js";

/** Long enough to show a typical week, short enough to be about now. */
const LOOKBACK_DAYS = 30;
const WORKOUT_LOOKBACK_DAYS = 14;

export interface MetricRow {
  metricType: string;
  value: number;
  provider: string;
}

export interface LifeSignals {
  /** Sleep, steps, heart data, training. */
  body: string[];
  /** When the day starts and ends, how booked it is, where the gap is. */
  calendar: string[];
  /** Body-data providers that contributed (calendars excluded). */
  providers: string[];
}

/** Average, one decimal. Null on no data — "none" and "zero" differ. */
function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round((values.reduce((s, v) => s + v, 0) / values.length) * 10) / 10;
}

/** Minutes-from-midnight as a clock time the model can quote back. */
export function clock(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function hoursAndMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

const BODY_METRICS: Array<[type: string, label: string, format: (v: number) => string]> = [
  ["sleep_duration", "Average sleep", (v) => hoursAndMinutes(v)],
  ["sleep_score", "Average sleep score", (v) => `${v}`],
  ["steps", "Average daily steps", (v) => Math.round(v).toLocaleString("en-US")],
  ["resting_heart_rate", "Average resting heart rate", (v) => `${v} bpm`],
  ["hrv", "Average HRV", (v) => `${v} ms`],
  ["active_calories", "Average active calories", (v) => `${Math.round(v)}`],
];

/**
 * Turn stored metric rows into lines. Pure, so both readers and the tests can
 * share it.
 */
export function describeLifeSignals(metrics: MetricRow[], lookbackDays = LOOKBACK_DAYS): LifeSignals {
  const byType = new Map<string, number[]>();
  for (const m of metrics) {
    const list = byType.get(m.metricType) ?? [];
    list.push(m.value);
    byType.set(m.metricType, list);
  }

  const body: string[] = [];
  for (const [type, label, format] of BODY_METRICS) {
    const avg = mean(byType.get(type) ?? []);
    if (avg !== null) body.push(`${label}: ${format(avg)}`);
  }
  const workoutDays = (byType.get("workout") ?? []).length;
  if (workoutDays) body.push(`Training recorded on ${workoutDays} of the last ${lookbackDays} days`);

  const calendar: string[] = [];
  const firstBusy = mean(byType.get("calendar_first_busy_minute") ?? []);
  const lastBusy = mean(byType.get("calendar_last_busy_minute") ?? []);
  const busy = mean(byType.get("calendar_busy_minutes") ?? []);
  const freeBlock = mean(byType.get("calendar_longest_free_minutes") ?? []);
  const freeStart = mean(byType.get("calendar_free_block_start_minute") ?? []);

  if (firstBusy !== null) calendar.push(`First commitment typically at ${clock(firstBusy)}`);
  if (lastBusy !== null) calendar.push(`Last commitment typically ends around ${clock(lastBusy)}`);
  if (busy !== null) calendar.push(`Typically ${hoursAndMinutes(busy)} booked on a working day`);
  if (freeBlock !== null && freeStart !== null) {
    calendar.push(
      `Longest reliably free stretch: about ${hoursAndMinutes(freeBlock)}, starting near ${clock(freeStart)}`
    );
  }
  // The single most useful derived fact for "Working it out": how many days
  // were heavily booked. Six-plus hours in meetings is most of a day sitting.
  const heavyDays = (byType.get("calendar_busy_minutes") ?? []).filter((v) => v >= 360).length;
  if (heavyDays >= 3) {
    calendar.push(`${heavyDays} days in the last ${lookbackDays} had 6+ hours booked`);
  }

  const providers = [...new Set(metrics.map((m) => m.provider))].filter((p) => !p.endsWith("_calendar"));

  return { body, calendar, providers };
}

/** Recent logged workouts as one line, or null when there are none. */
export function describeWorkouts(
  workouts: Array<{ name: string; type: string; duration: number | null; createdAt: Date; difficulty: string | null }>,
  now = new Date()
): string | null {
  if (!workouts.length) return null;
  const items = workouts.slice(0, 5).map((w) => {
    const days = Math.max(0, Math.floor((now.getTime() - w.createdAt.getTime()) / 86_400_000));
    const when = days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
    const hard = w.difficulty === "too_hard" ? ", felt too hard" : "";
    return `${w.name} (${w.type}${w.duration ? `, ${w.duration} min` : ""}, ${when}${hard})`;
  });
  return `Logged workouts, last ${WORKOUT_LOOKBACK_DAYS} days: ${items.join("; ")}`;
}

/**
 * Everything above, for one user, as prompt lines for a guide. Best-effort:
 * an empty list when nothing is connected or logged.
 */
export async function lifeSignalsFor(userId: string): Promise<string[]> {
  const since = new Date(Date.now() - LOOKBACK_DAYS * 86_400_000);
  const workoutSince = new Date(Date.now() - WORKOUT_LOOKBACK_DAYS * 86_400_000);

  const [metrics, workouts] = await Promise.all([
    prisma.wearableMetric.findMany({
      where: { userId, date: { gte: since }, provider: aiAllowedProviders },
      select: { metricType: true, value: true, provider: true },
    }),
    prisma.workoutLog.findMany({
      where: { userId, createdAt: { gte: workoutSince } },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: { name: true, type: true, duration: true, createdAt: true, difficulty: true },
    }),
  ]);

  const signals = describeLifeSignals(metrics);
  const lines = [...signals.body, ...signals.calendar.map((l) => `Calendar: ${l}`)];
  const workoutLine = describeWorkouts(workouts);
  if (workoutLine) lines.push(workoutLine);
  if (signals.providers.length) lines.push(`Sources: ${signals.providers.join(", ")}`);
  return lines;
}
