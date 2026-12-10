import { describe, expect, it } from "vitest";
import { WORKOUT_PLANS, matchPlans, missingPlanExercises } from "./plans.js";
import { identityAfterWin, identityCore, identityHeadline } from "../onboarding/identity.js";

describe("workout plans", () => {
  it("only point at exercises in the library", () => {
    expect(missingPlanExercises()).toEqual([]);
  });

  it("have unique ids and at least one day each", () => {
    expect(new Set(WORKOUT_PLANS.map((p) => p.id)).size).toBe(WORKOUT_PLANS.length);
    for (const p of WORKOUT_PLANS) expect(p.days.length, p.id).toBeGreaterThan(0);
  });

  it("are found by the goal, in the words people use", () => {
    expect(matchPlans("get a big butt")[0]?.id).toBe("glutes");
    expect(matchPlans("I want to get stronger")[0]?.id).toBe("stronger-basics");
    expect(matchPlans("lose weight")[0]?.id).toBe("lean-conditioning");
    expect(matchPlans("abs")[0]?.id).toBe("core");
    expect(matchPlans("so stiff from my desk")[0]?.id).toBe("mobility");
    expect(matchPlans("run a 5k")[0]?.id).toBe("run-stronger");
    expect(matchPlans("build my glu")[0]?.id).toBe("glutes");
  });

  it("don't match an exercise name or nothing at all", () => {
    expect(matchPlans("sq")).toEqual([]);
    expect(matchPlans("deadlift")).toEqual([]);
  });
});

describe("identity echoes", () => {
  it("takes the core of what they wrote", () => {
    expect(identityCore("someone who runs fast.")).toBe("runs fast");
    expect(identityCore("I'm someone who protects my evenings")).toBe("protects my evenings");
    expect(identityCore("  ")).toBeNull();
  });

  it("rests some days and never repeats the full line every day", () => {
    const days = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
    const lines = days.map((d) => identityHeadline("someone who runs fast", d));
    expect(lines.filter((l) => l === null).length).toBeGreaterThan(3);
    expect(new Set(lines.filter(Boolean)).size).toBeGreaterThan(2);
    for (const l of lines) if (l) expect(l).toContain("runs fast");
  });

  it("is stable within a day", () => {
    expect(identityHeadline("someone who runs fast", "2026-12-06")).toBe(identityHeadline("someone who runs fast", "2026-12-06"));
    expect(identityAfterWin("someone who runs fast", "2026-12-06")).toContain("runs fast");
  });
});
