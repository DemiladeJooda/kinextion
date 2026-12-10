import { describe, expect, it } from "vitest";
import { sleepMinutesByDay, workoutMinutesByDay } from "./health-days.js";

const TZ = "America/Chicago"; // UTC-6 in December
const at = (s: string) => new Date(`${s}:00-06:00`);

describe("sleepMinutesByDay", () => {
  it("counts a night once when a phone and a watch both recorded it", () => {
    const days = sleepMinutesByDay(
      [
        { start: at("2026-12-01T23:00"), end: at("2026-12-02T06:00") },
        { start: at("2026-12-01T23:10"), end: at("2026-12-02T02:00") },
        { start: at("2026-12-02T02:00"), end: at("2026-12-02T06:30") },
      ],
      TZ
    );
    expect([...days]).toEqual([["2026-12-02", 450]]);
  });

  it("puts sleep on the day woken into, either side of midnight", () => {
    const days = sleepMinutesByDay(
      [
        { start: at("2026-12-01T22:00"), end: at("2026-12-01T23:30") },
        { start: at("2026-12-02T00:30"), end: at("2026-12-02T05:30") },
        { start: at("2026-12-02T14:00"), end: at("2026-12-02T14:20") },
      ],
      TZ
    );
    expect([...days]).toEqual([["2026-12-02", 90 + 300 + 20]]);
  });

  it("ignores empty and backwards spans", () => {
    expect(sleepMinutesByDay([{ start: at("2026-12-02T05:00"), end: at("2026-12-02T05:00") }], TZ).size).toBe(0);
  });
});

describe("workoutMinutesByDay", () => {
  it("adds separate workouts and keeps the longer of two that overlap", () => {
    const days = workoutMinutesByDay(
      [
        { start: at("2026-12-02T07:00"), end: at("2026-12-02T07:35"), minutes: 30 },
        { start: at("2026-12-02T07:01"), end: at("2026-12-02T07:34"), minutes: 28 },
        { start: at("2026-12-02T18:00"), end: at("2026-12-02T18:20"), minutes: 20 },
        { start: at("2026-12-01T18:00"), end: at("2026-12-01T18:45"), minutes: 45 },
      ],
      TZ
    );
    expect(Object.fromEntries(days)).toEqual({ "2026-12-02": 50, "2026-12-01": 45 });
  });
});
