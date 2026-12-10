import { describe, expect, it } from "vitest";
import { drift, lineLength, moonPath, ridge, shares, splitAverages } from "./index.js";

/** The lit area a moon path really encloses, from its two arcs. */
function litArea(path: string, r: number): number {
  const [, rx, sweep] = /A ([\d.]+) [\d.]+ 0 0 ([01]) \S+ \S+ Z/.exec(path)!;
  const half = (Math.PI * r * r) / 2;
  const bulge = (Math.PI * Number(rx) * r) / 2;
  return (sweep === "1" ? half + bulge : half - bulge) / (Math.PI * r * r);
}

describe("moonPath", () => {
  it("lights exactly the share of the disc it's given", () => {
    for (const lit of [0, 0.2, 0.5, 0.75, 1]) expect(litArea(moonPath(20, 20, 10, lit), 10)).toBeCloseTo(lit);
  });
  it("never draws more than a full moon", () => {
    expect(moonPath(0, 0, 10, 1.4)).toBe(moonPath(0, 0, 10, 1));
  });
});

describe("shares", () => {
  it("starts at zero and leaves a missing day missing", () => {
    expect(shares([300, null, 600])).toEqual([0.5, null, 1]);
    expect(shares([0, null])).toEqual([0, null]);
    expect(shares([5], 10)).toEqual([0.5]);
  });
});

describe("drift", () => {
  it("doesn't blow a one-beat change up to the full height", () => {
    const d = drift([58, 59, null], 58, 10);
    expect(d.days[1]! - d.days[0]!).toBeCloseTo(0.1);
    expect(d.days[2]).toBeNull();
  });
  it("copes with nothing", () => {
    expect(drift([null, null], null, 5)).toEqual({ days: [null, null], previous: null });
  });
});

describe("ridge", () => {
  it("passes through every day and never above the highest", () => {
    const points = ridge([0.2, 1, null, 0.5], 300, 100);
    expect(points[0]).toEqual({ x: 0, y: 80 });
    expect(points[points.length - 1].x).toBeCloseTo(300);
    expect(points[points.length - 1].y).toBeCloseTo(50);
    expect(Math.min(...points.map((p) => p.y))).toBeGreaterThanOrEqual(0);
    expect(lineLength(points)).toBeGreaterThan(300);
  });
  it("draws nothing it has no days for", () => {
    expect(ridge([null, null], 300, 100)).toEqual([]);
  });
});

describe("splitAverages", () => {
  const day = (i: number, value: number) => ({ date: `2026-12-0${i}`, value });
  it("compares the higher half of days with the lower half", () => {
    const sleep = [1, 2, 3, 4, 5, 6].map((i) => day(i, i * 60));
    const mood = [4, 5, 6, 7, 8, 9].map((v, i) => day(i + 1, v));
    expect(splitAverages(sleep, mood)).toEqual({ high: 8, low: 5 });
  });
  it("stays quiet when a side is thin", () => {
    expect(splitAverages([day(1, 1), day(2, 2)], [day(1, 5), day(2, 6)])).toBeNull();
    expect(splitAverages([1, 2, 3, 4, 5, 6].map((i) => day(i, 7)), [1, 2, 3, 4, 5, 6].map((i) => day(i, i)))).toBeNull();
  });
});
