import { describe, expect, it } from "vitest";
import { BODY_PARTS, FIGURES, FORM_LIBRARY, POSE_PATTERNS, POSE_RULES, drawFigure, followPose, formById, judgeStill, measure, ruleFor, viewOf } from "./index.js";
import type { LivePose, PoseFrame, PoseRule } from "./index.js";
import { FORM_TIPS } from "./tips.js";

/** Their library entries run from the working end to the resting one. */
const BACKWARDS = ["deadlift", "kettlebell-swing"];
const working = (id: string) => drawFigure(FIGURES[id]!, BACKWARDS.includes(id) ? 0 : 1).frame;

/** Plays reps through the tracker. `depth` 1 goes all the way. */
function play(id: string, { reps = 3, depth = 1, rule = ruleFor({ id }), change = (f: PoseFrame) => f }: { reps?: number; depth?: number; rule?: PoseRule | null; change?: (f: PoseFrame, t: number) => PoseFrame } = {}) {
  const follow = followPose(rule, formById(id)!.view);
  const said = new Set<string>();
  let now = 1000;
  let live!: LivePose;
  let peaks = 0;
  for (let rep = 0; rep < reps; rep++) {
    for (let i = 0; i <= 60; i++) {
      const t = ((1 - Math.cos((i / 60) * 2 * Math.PI)) / 2) * depth;
      now += 40;
      live = follow(change(drawFigure(FIGURES[id]!, rule?.ready ? 1 : BACKWARDS.includes(id) ? 1 - t : t).frame, t), now);
      if (live.peaked) peaks++;
      if (live.cue && !live.cueOk) said.add(live.cue);
      if (live.framing) said.add(live.framing);
    }
  }
  return { live, said: [...said], peaks };
}

describe("every exercise", () => {
  it("has a figure, and two or three tips pinned to the body", () => {
    for (const e of FORM_LIBRARY) {
      expect(FIGURES[e.id], e.id).toBeDefined();
      expect(e.tips.length, e.id).toBeGreaterThanOrEqual(2);
      expect(new Set(e.tips.map((t) => t.at)).size, e.id).toBe(e.tips.length);
      for (const t of e.tips) expect(BODY_PARTS).toContain(t.at);
    }
    const ids = new Set(FORM_LIBRARY.map((e) => e.id));
    for (const id of [...Object.keys(FORM_TIPS), ...Object.keys(FIGURES), ...Object.keys(POSE_RULES), ...POSE_PATTERNS]) expect(ids, id).toContain(id);
  });

  it("stays on the page and above the floor", () => {
    for (const [id, figure] of Object.entries(FIGURES))
      for (const t of [0, 0.25, 0.5, 0.75, 1])
        for (const [x, y, seen] of drawFigure(figure, t).frame.p) {
          if (!seen) continue;
          expect(x, `${id} ${t}`).toBeGreaterThan(0.01);
          expect(x, `${id} ${t}`).toBeLessThan(0.99);
          expect(y, `${id} ${t}`).toBeGreaterThan(0.005);
          expect(y, `${id} ${t}`).toBeLessThan(0.96);
        }
  });

  it("passes its own rules when done as drawn", () => {
    for (const e of FORM_LIBRARY) {
      const rule = ruleFor(e);
      if (!rule) continue;
      expect(judgeStill(working(e.id), rule, e.view).filter((r) => r.state !== "good"), e.id).toEqual([]);
      const { live, said } = play(e.id);
      expect(said, e.id).toEqual([]);
      // High knees counts each knee, so one loop is two.
      const reps = e.id === "high-knees" ? 6 : 3;
      if (rule.drive) expect([live.reps, live.clean], e.id).toEqual([reps, reps]);
      if (rule.ready) expect(live.held, e.id).toBeGreaterThan(5);
    }
  });
});

describe("catching what's off", () => {
  it("doesn't count half a squat, and says to go lower", () => {
    const { live, said } = play("squat", { depth: 0.62 });
    expect(live.reps).toBe(0);
    expect(said).toContain("Sit a little lower");
  });

  it("notices heels coming up, against where they started", () => {
    const { live, said } = play("squat", {
      change: (f, t) => ({ ...f, p: f.p.map((p, i) => (i === 29 || i === 30 ? [p[0], p[1] - 0.06 * t, p[2]] : p)) }),
    });
    expect(said).toContain("Press your heels down");
    expect(live).toMatchObject({ reps: 3, clean: 0 });
  });

  it("tells sagging hips from high ones in a plank", () => {
    const shift = (by: number) => (f: PoseFrame) => ({ ...f, p: f.p.map((p, i) => [p[0], p[1] + (i === 23 || i === 24 ? by : 0), p[2]] as const) });
    expect(play("plank", { change: shift(0.07) }).said).toContain("Lift your hips, squeeze your glutes");
    expect(play("plank", { change: shift(-0.1) }).said).toContain("Bring your hips down");
  });

  it("sees knees falling in, but only from the front", () => {
    const person = drawFigure(FIGURES["overhead-press"]!, 0).frame;
    const at = (drop: number, knees: number): PoseFrame => {
      const p = person.p.map((q) => [...q] as [number, number, number]);
      for (const s of [0, 1]) {
        const side = s === 0 ? 1 : -1;
        p[27 + s]![0] = 0.5 + side * 0.06;
        p[25 + s]![0] = 0.5 + side * knees;
        for (const i of [0, 11, 13, 15, 23]) p[i + (i ? s : 0)]![1] += drop;
      }
      return { ...person, p };
    };
    const run = (knees: number) => {
      const follow = followPose(POSE_RULES.squat!, "side");
      let last!: LivePose;
      const said = new Set<string>();
      for (let i = 0; i <= 80; i++) {
        last = follow(at(0.17 * Math.sin((Math.min(i, 60) / 60) * Math.PI), knees), 1000 + i * 40);
        if (last.cue && !last.cueOk) said.add(last.cue);
      }
      return { last, said: [...said] };
    };
    expect(viewOf(person)).toBe("front");
    expect(run(0.065)).toMatchObject({ last: { reps: 1, clean: 1 }, said: [] });
    expect(run(0.02).said).toContain("Push your knees out");
  });

  it("asks to be seen before judging anything", () => {
    const follow = followPose(POSE_RULES.squat!, "side");
    expect(follow(null, 0).framing).toBe("Step into view");
    const cut = working("squat");
    const noFeet = { ...cut, p: cut.p.map((p, i) => (i > 26 ? ([p[0], p[1], 0.1] as const) : p)) };
    expect(follow(noFeet, 40)).toMatchObject({ framing: "Move back so your feet are in view", readings: [], cue: null });
  });

  it("offers a photo once a rep, at the working end", () => {
    expect(play("push-up").peaks).toBe(3);
  });

  it("lets a found exercise borrow a rule, and still measures without one", () => {
    expect(ruleFor({ id: "found-sumo-squat", like: "squat" })).toBe(POSE_RULES.squat);
    expect(ruleFor({ id: "found-mystery" })).toBeNull();
    expect(play("cobra", { rule: null }).live.angles.length).toBeGreaterThan(1);
    expect(measure(working("wall-sit"), "knee")!.value).toBeCloseTo(90, -1);
  });
});
