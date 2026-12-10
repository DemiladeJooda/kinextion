/**
 * Turning a phone's raw health records into one figure a day.
 *
 * Two sources often describe the same thing: an iPhone and a watch both
 * record the night, Strava and the watch both save the run. Counted naively
 * a 7-hour night becomes 14, so overlapping records count once.
 */

import { localDateKey, type DateKey } from "./dates.js";

export interface HealthSpan {
  start: Date;
  end: Date;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

/** Sleep belongs to the day it's slept into: anything from 6pm on counts for tomorrow. */
const NIGHT_SHIFT_MS = 6 * HOUR_MS;

/** Minutes asleep per day, overlaps merged. Pass only time asleep, not time in bed. */
export function sleepMinutesByDay(asleep: readonly HealthSpan[], timeZone?: string): Map<DateKey, number> {
  const merged: Array<{ start: number; end: number }> = [];
  const spans = asleep
    .map((s) => ({ start: s.start.getTime(), end: s.end.getTime() }))
    .filter((s) => s.end > s.start)
    .sort((a, b) => a.start - b.start);
  for (const s of spans) {
    const last = merged[merged.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else merged.push({ ...s });
  }
  const days = new Map<DateKey, number>();
  for (const s of merged) {
    const day = localDateKey(new Date(s.start + NIGHT_SHIFT_MS), timeZone);
    days.set(day, (days.get(day) ?? 0) + (s.end - s.start) / MINUTE_MS);
  }
  return days;
}

/**
 * Workout minutes per day, by the day each workout started. `minutes` is the
 * active time (pauses excluded). When two overlap, the longer one is kept.
 */
export function workoutMinutesByDay(
  workouts: ReadonlyArray<HealthSpan & { minutes: number }>,
  timeZone?: string
): Map<DateKey, number> {
  const kept: Array<HealthSpan & { minutes: number }> = [];
  for (const w of [...workouts].sort((a, b) => b.minutes - a.minutes)) {
    if (w.minutes > 0 && !kept.some((k) => w.start < k.end && k.start < w.end)) kept.push(w);
  }
  const days = new Map<DateKey, number>();
  for (const w of kept) {
    const day = localDateKey(w.start, timeZone);
    days.set(day, (days.get(day) ?? 0) + w.minutes);
  }
  return days;
}
