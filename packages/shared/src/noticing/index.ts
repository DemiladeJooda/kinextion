/**
 * The geometry behind "What we're noticing": each picture is drawn from the
 * person's own readings, on their phone. Every scale starts at zero unless it
 * says otherwise, so a picture never makes a small change look like a big one.
 */

import type { DailyPoint } from "../utils/insights.js";

/**
 * The lit part of a moon. `lit` is the share of the disc that's bright, 0 to 1,
 * and the area is exact: half the sleep is half the light.
 */
export function moonPath(cx: number, cy: number, r: number, lit: number): string {
  "worklet";
  const k = Math.min(1, Math.max(0, lit));
  const rx = r * Math.abs(1 - 2 * k);
  return `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${k < 0.5 ? 0 : 1} ${cx} ${cy - r} Z`;
}

/** Each reading as a share of the biggest one. A day without a reading stays null. */
export function shares(days: readonly (number | null)[], full?: number): (number | null)[] {
  const top = full ?? Math.max(0, ...days.map((d) => d ?? 0));
  return days.map((d) => (d === null ? null : top > 0 ? Math.min(1, Math.max(0, d / top)) : 0));
}

/** For readings that live in a narrow band (heart rate, weight): where each sits between the lowest and highest, never closer than `minSpan`. */
export function drift(days: readonly (number | null)[], previous: number | null, minSpan: number): { days: (number | null)[]; previous: number | null } {
  const seen = [...days, previous].filter((d): d is number => d !== null);
  if (seen.length === 0) return { days: days.map(() => null), previous: null };
  const lo = Math.min(...seen);
  const hi = Math.max(...seen);
  const span = Math.max(hi - lo, minSpan);
  const floor = (lo + hi) / 2 - span / 2;
  const at = (v: number | null) => (v === null ? null : (v - floor) / span);
  return { days: days.map(at), previous: at(previous) };
}

/**
 * A smooth line through the days that have a reading, as points across a
 * width. It eases from one day to the next and never swings past either, so a
 * hill is never higher than the day it stands for.
 */
export function ridge(heights: readonly (number | null)[], width: number, height: number, stepsPerDay = 8): { x: number; y: number }[] {
  const gap = heights.length > 1 ? width / (heights.length - 1) : 0;
  const days = heights.flatMap((h, i) => (h === null ? [] : [{ x: i * gap, y: height * (1 - h) }]));
  if (days.length < 2) return days;
  const out = [days[0]];
  for (let i = 1; i < days.length; i++) {
    const [a, b] = [days[i - 1], days[i]];
    for (let s = 1; s <= stepsPerDay; s++) {
      const t = s / stepsPerDay;
      const ease = (1 - Math.cos(Math.PI * t)) / 2;
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * ease });
    }
  }
  return out;
}

export function linePath(points: readonly { x: number; y: number }[]): string {
  return points.map((p, i) => `${i ? "L" : "M"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
}

export function lineLength(points: readonly { x: number; y: number }[]): number {
  return points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - points[i].x, p.y - points[i].y), 0);
}

export interface SplitAverages {
  /** The average of the second series on the days the first was above its middle. */
  high: number;
  /** And on the days it was at or below it. */
  low: number;
}

/** Fewer days than this on either side and an average isn't worth drawing. */
const MIN_SIDE = 3;

/**
 * "On your longer nights, your mood was…": the days both series share, split
 * at the middle of the first. Null when a side is too thin to mean anything.
 */
export function splitAverages(a: readonly DailyPoint[], b: readonly DailyPoint[]): SplitAverages | null {
  const byDate = new Map(b.map((p) => [p.date, p.value]));
  const pairs = a.flatMap((p) => {
    const v = byDate.get(p.date);
    return v === undefined ? [] : [[p.value, v] as const];
  });
  if (pairs.length < MIN_SIDE * 2) return null;
  const sorted = pairs.map(([x]) => x).sort((x, y) => x - y);
  const mid = (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.ceil((sorted.length - 1) / 2)]) / 2;
  const above = pairs.filter(([x]) => x > mid).map(([, y]) => y);
  const below = pairs.filter(([x]) => x <= mid).map(([, y]) => y);
  if (above.length < MIN_SIDE || below.length < MIN_SIDE) return null;
  const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  return { high: mean(above), low: mean(below) };
}
