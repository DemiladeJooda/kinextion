/**
 * A drawn figure doing each exercise, for people without an avatar.
 *
 * Poses place the hips, the torso's angle, and where each hand and foot is;
 * elbows and knees are worked out so limbs keep their length as it moves.
 * The result is the same 33 points the camera gives, so one set of drawing and
 * judging code serves the figure, the avatar and the live camera.
 *
 * Units: x to the right, y up from the floor. Side views face right. Angles are
 * degrees anticlockwise from "pointing right", so 90 is straight up.
 */

import type { PoseFrame, PosePoint } from "./pose.js";

type XY = readonly [number, number];

/** A hand at an angle and reach from the shoulder, or planted at a point. */
type Hand = ({ d: number; r: number } | { x: number; y: number }) & { e?: 1 | -1 };
interface Foot {
  x: number;
  y: number;
  /** Which way the toes point: 0 is flat, facing right. */
  f: number;
  /** Which way the knee bends. */
  k?: 1 | -1;
  /** Moves in an arc around the hip instead of straight across. */
  swings?: boolean;
}
interface Pose {
  hip: XY;
  t: number;
  /** Head angle, when not in line with the torso. */
  n?: number;
  a: Hand;
  b?: Hand;
  l: Foot;
  m?: Foot;
}

export type FigureProp =
  | { kind: "box"; x: number; w: number; h: number }
  | { kind: "wall"; x: number }
  | { kind: "bar"; y: number }
  | { kind: "weight"; at: "hands" | "shoulders" | "hips" | "chest"; big?: boolean };

interface Figure {
  view?: "front";
  start: Pose;
  end: Pose;
  props?: FigureProp[];
  /** Thighs pointing at the camera look shorter. */
  thigh?: number;
  /** Further away, for long floor poses. */
  zoom?: number;
}

const SHIN = 43;
const THIGH = 44;
const TORSO = 50;
const UPPER = 29;
const FORE = 27;
const rad = (d: number) => (d * Math.PI) / 180;
const step = (p: XY, d: number, r: number): XY => [p[0] + Math.cos(rad(d)) * r, p[1] + Math.sin(rad(d)) * r];

const arm = (d: number, r = 1, e?: 1 | -1): Hand => ({ d, r, e });
const on = (x: number, y = 3, e?: 1 | -1): Hand => ({ x, y, e });
const foot = (x: number, y = 5, f = 0, k?: 1 | -1): Foot => ({ x, y, f, k });

const swing = (x: number, y: number, f: number): Foot => ({ x, y, f, swings: true });

/** A straight body from the feet (or knees) to shoulders at a given height. */
function straight(from: XY, leg: number, shoulderY: number): { hip: XY; t: number; shoulderX: number } {
  const t = (Math.asin((shoulderY - from[1]) / (leg + TORSO)) * 180) / Math.PI;
  return { hip: step(from, t, leg), t, shoulderX: step(from, t, leg + TORSO)[0] };
}
const body = (from: XY, leg: number, shoulderY: number) => {
  const { hip, t } = straight(from, leg, shoulderY);
  return { hip, t };
};

const UP: XY = [0, 91];
const DOWN = arm(-88, 0.98);
const ONHIPS = arm(-78, 0.8, -1);
const toes = (x: number, y = 16) => foot(x, y, -68);
const high = straight([-72, 16], 87, 59);
const HANDS = high.shoulderX;

const lungeLow: Pose = { hip: [-9, 48], t: 88, a: ONHIPS, l: foot(35), m: foot(-66, 17, -62) };
const allFours = (over: Partial<Pose> = {}): Pose => ({ hip: [-28, 49], t: 9, n: 4, a: on(21), l: foot(-70, 5, 180), ...over });
const supine = (over: Partial<Pose> = {}): Pose => ({ hip: [5, 8], t: 180, a: on(10, 5), l: foot(40), ...over });
const prone = (over: Partial<Pose> = {}): Pose => ({ hip: [0, 9], t: 0, n: 0, a: arm(0, 1), l: foot(-86, 9, 185), ...over });
const bentOver = (a: Hand): Pose => ({ hip: [-19, 81], t: 24, n: 22, a, l: foot(0) });
const stride = (near: boolean): Pose => {
  const front = foot(16, 48, -18);
  const back = foot(-10, 9, -40);
  const fore = arm(-32, 0.74);
  const rear = arm(-138, 0.66);
  return { hip: [-2, 93], t: 85, a: near ? rear : fore, b: near ? fore : rear, l: near ? front : back, m: near ? back : front };
};
const run = (near: boolean): Pose => {
  const front = foot(14, 46, -10);
  const back = foot(-42, 18, -58);
  const fore = arm(-35, 0.72);
  const rear = arm(-145, 0.66);
  return { hip: [-2, 94], t: 82, a: near ? rear : fore, b: near ? fore : rear, l: near ? front : back, m: near ? back : front };
};

export const FIGURES: Readonly<Record<string, Figure>> = {
  // Legs
  squat: { start: { hip: UP, t: 89, a: arm(0), l: foot(0) }, end: { hip: [-19, 40], t: 58, n: 72, a: arm(2), l: foot(0) } },
  "back-squat": { start: { hip: UP, t: 88, a: arm(40, 0.42, -1), l: foot(0) }, end: { hip: [-19, 41], t: 54, n: 68, a: arm(10, 0.42, -1), l: foot(0) }, props: [{ kind: "weight", at: "shoulders", big: true }] },
  "goblet-squat": { start: { hip: UP, t: 89, a: arm(-38, 0.42), l: foot(0) }, end: { hip: [-17, 40], t: 64, n: 76, a: arm(-48, 0.42), l: foot(0) }, props: [{ kind: "weight", at: "hands" }] },
  "split-squat": { start: { hip: [-14, 83], t: 89, a: ONHIPS, l: foot(35, 5, 0), m: foot(-58, 14, -55) }, end: lungeLow },
  "reverse-lunge": { start: { hip: [33, 91], t: 89, a: ONHIPS, l: foot(35), m: foot(33) }, end: lungeLow },
  "side-lunge": {
    view: "front",
    start: { hip: UP, t: 90, a: arm(-118, 0.48, 1), l: foot(11) },
    end: { hip: [24, 56], t: 83, n: 88, a: arm(-118, 0.48, 1), l: foot(45, 5), m: foot(-61, 5) },
  },
  "step-up": {
    start: { hip: [-16, 86], t: 80, a: DOWN, b: arm(-70, 0.9), l: foot(20, 33), m: foot(-28, 6, -10) },
    end: { hip: [20, 119], t: 88, a: arm(-60, 0.8), b: arm(-125, 0.85), l: foot(20, 33), m: foot(47, 78, -15) },
    props: [{ kind: "box", x: 24, w: 60, h: 28 }],
  },
  "wall-sit": { start: { hip: [-28, 85], t: 90, a: DOWN, l: foot(4) }, end: { hip: [-28, 48], t: 90, a: DOWN, l: foot(16) }, props: [{ kind: "wall", x: -40 }] },
  "calf-raise": { start: { hip: UP, t: 90, a: on(38, 118), b: DOWN, l: foot(0) }, end: { hip: [5, 105], t: 90, a: on(38, 130), b: DOWN, l: foot(5, 18, -52) }, props: [{ kind: "wall", x: 42 }] },

  // Hips and hamstrings
  deadlift: { start: { hip: [-27, 56], t: 40, n: 45, a: on(12, 21), l: foot(0) }, end: { hip: UP, t: 90, a: on(8, 86), l: foot(0) }, props: [{ kind: "weight", at: "hands", big: true }] },
  "romanian-deadlift": { start: { hip: UP, t: 90, a: on(8, 86), l: foot(0) }, end: { hip: [-25, 82], t: 14, n: 14, a: on(13, 40), l: foot(0) }, props: [{ kind: "weight", at: "hands" }] },
  "single-leg-deadlift": { start: { hip: UP, t: 90, a: DOWN, l: foot(0), m: swing(-8, 12, -20) }, end: { hip: [-8, 87], t: 4, n: 4, a: on(42, 36), l: foot(0), m: swing(-94, 92, -92) } },
  "kettlebell-swing": { start: { hip: [-27, 76], t: 24, n: 28, a: on(-14, 50), l: foot(0) }, end: { hip: UP, t: 91, a: arm(-4), l: foot(0) }, props: [{ kind: "weight", at: "hands" }] },
  "glute-bridge": { start: supine({ l: foot(50) }), end: { hip: [6, 33], t: 209, n: 180, a: on(16, 4), l: foot(50) } },
  "hip-thrust": {
    start: { hip: [-8, 14], t: 142, n: 110, a: on(-6, 24, 1), l: foot(45) },
    end: { hip: [2, 47], t: 180, n: 160, a: on(6, 56, 1), l: foot(45) },
    props: [{ kind: "box", x: -58, w: 34, h: 38 }, { kind: "weight", at: "hips", big: true }],
  },
  "good-morning": { start: { hip: UP, t: 90, a: arm(108, 0.42, -1), l: foot(0) }, end: { hip: [-25, 82], t: 18, n: 18, a: arm(34, 0.42, -1), l: foot(0) } },

  // Push
  "push-up": { start: { ...body([-72, 16], 87, 59), a: on(HANDS), l: toes(-72) }, end: { ...body([-72, 16], 87, 23), a: on(HANDS), l: toes(-72) }, zoom: 0.92 },
  "knee-push-up": {
    start: { ...body([-40, 6], THIGH, 59), a: on(40), l: foot(-79, 24, 160) },
    end: { ...body([-40, 6], THIGH, 22), a: on(40), l: foot(-79, 24, 160) },
  },
  "bench-press": {
    start: { hip: [10, 50], t: 180, a: arm(90), l: foot(50) },
    end: { hip: [10, 50], t: 180, a: on(-15, 62, -1), l: foot(50) },
    props: [{ kind: "box", x: -28, w: 104, h: 38 }, { kind: "weight", at: "hands", big: true }],
  },
  "overhead-press": { view: "front", start: { hip: UP, t: 90, a: arm(38, 0.4, -1), l: foot(13) }, end: { hip: UP, t: 90, a: arm(86, 0.99, -1), l: foot(13) }, props: [{ kind: "weight", at: "hands" }] },
  "lateral-raise": { view: "front", start: { hip: UP, t: 90, a: arm(-84, 0.98, 1), l: foot(13) }, end: { hip: UP, t: 90, a: arm(-2, 0.98, -1), l: foot(13) }, props: [{ kind: "weight", at: "hands" }] },
  "triceps-dip": {
    start: { hip: [-14, 50], t: 92, a: on(-26, 47), l: foot(48) },
    end: { hip: [-12, 33], t: 94, a: on(-26, 47), l: foot(48) },
    props: [{ kind: "box", x: -46, w: 44, h: 43 }],
  },
  "pike-push-up": { start: { hip: [-8, 89], t: -38, n: -44, a: on(58), l: toes(-45, 14) }, end: { hip: [2, 77], t: -52, n: -46, a: on(58), l: toes(-45, 14) } },

  // Pull
  "pull-up": {
    view: "front",
    start: { hip: [0, 102], t: 90, a: on(33, 205, 1), l: foot(7, 16) },
    end: { hip: [0, 144], t: 90, a: on(33, 205, 1), l: foot(7, 58) },
    props: [{ kind: "bar", y: 207 }],
    zoom: 0.86,
  },
  "bent-over-row": { start: bentOver(arm(-90)), end: bentOver(arm(-148, 0.56)), props: [{ kind: "weight", at: "hands" }] },
  "one-arm-row": {
    start: { hip: [-20, 90], t: 10, n: 4, a: arm(-90), b: on(30, 42), l: foot(-28), m: foot(-62, 47, 180) },
    end: { hip: [-20, 90], t: 10, n: 4, a: arm(-158, 0.6), b: on(30, 42), l: foot(-28), m: foot(-62, 47, 180) },
    props: [{ kind: "box", x: -14, w: 112, h: 39 }, { kind: "weight", at: "hands" }],
  },
  "biceps-curl": { start: { hip: UP, t: 90, a: arm(-86, 0.98), l: foot(0) }, end: { hip: UP, t: 90, a: arm(-28, 0.44), l: foot(0) }, props: [{ kind: "weight", at: "hands" }] },
  "lat-pulldown": {
    view: "front",
    thigh: 0.25,
    start: { hip: [0, 54], t: 90, a: on(46, 154, 1), l: foot(17) },
    end: { hip: [0, 54], t: 90, a: on(46, 108, 1), l: foot(17) },
    props: [{ kind: "box", x: 0, w: 54, h: 40 }, { kind: "weight", at: "hands" }],
  },
  "face-pull": { start: { hip: UP, t: 92, a: arm(8), l: foot(6), m: foot(-10) }, end: { hip: UP, t: 92, a: arm(79, 0.4, 1), l: foot(6), m: foot(-10) }, props: [{ kind: "weight", at: "hands" }] },
  superman: { start: prone(), end: prone({ t: 10, n: 8, a: arm(12), l: foot(-85, 20, 178) }), zoom: 0.82 },

  // Core
  plank: { start: { hip: [-6, 48], t: -18, n: -14, a: on(69, 4), l: foot(-66, 8, 190) }, end: { ...body([-72, 16], 87, 34), a: on(straight([-72, 16], 87, 34).shoulderX + 27, 4), l: toes(-72) }, zoom: 0.88 },
  "side-plank": { start: { hip: [2, 9], t: 28, n: 40, a: on(74, 4), b: on(8, 20, 1), l: foot(-84, 6, 250) }, end: { ...body([-84, 8], 87, 34), n: 24, a: on(74, 4), b: on(10, 34, 1), l: foot(-84, 8, 260) }, zoom: 0.88 },
  "dead-bug": { start: supine({ a: arm(90), l: foot(47, 53, 20) }), end: supine({ a: arm(90), b: arm(168), l: foot(47, 53, 20), m: foot(90, 17, 80) }), zoom: 0.88 },
  "bird-dog": { start: allFours(), end: allFours({ b: arm(6), m: foot(-114, 57, 262) }), zoom: 0.88 },
  crunch: { start: supine({ a: arm(160, 0.42, -1), l: foot(47) }), end: supine({ t: 160, n: 138, a: arm(134, 0.42, -1), l: foot(47) }) },
  "mountain-climber": {
    start: { ...body([-72, 16], 87, 59), a: on(HANDS), l: foot(2, 18, -60), m: toes(-72) },
    end: { ...body([-72, 16], 87, 59), a: on(HANDS), l: toes(-72), m: foot(2, 18, -60) },
    zoom: 0.92,
  },
  "russian-twist": { view: "front", start: { hip: [0, 7], t: 98, a: on(38, 34, 1), b: on(34, 32, -1), l: foot(24, 5) }, end: { hip: [0, 7], t: 82, a: on(-34, 32, 1), b: on(-38, 34, -1), l: foot(24, 5) } },
  "leg-raise": { start: supine({ l: swing(91, 14, 75) }), end: supine({ l: swing(8, 94, 160) }), zoom: 0.9 },

  // Stretch
  "hamstring-stretch": { start: { hip: [-40, 9], t: 92, a: on(-10, 24), l: foot(46, 7, 82) }, end: { hip: [-40, 9], t: 44, n: 40, a: on(36, 20), l: foot(46, 7, 82) } },
  "hip-flexor-stretch": { start: { hip: [-8, 50], t: 90, a: ONHIPS, l: foot(34), m: foot(-56, 8, 185) }, end: { hip: [6, 44], t: 91, a: ONHIPS, l: foot(34), m: foot(-66, 9, 185) } },
  "cat-cow": { start: allFours({ hip: [-28, 48], t: 12, n: -62 }), end: allFours({ hip: [-28, 50], t: 4, n: 48 }) },
  "world-s-greatest-stretch": {
    start: { hip: [-4, 44], t: 14, n: 12, a: on(46), b: on(42), l: foot(34), m: toes(-88, 17) },
    end: { hip: [-4, 44], t: 18, n: 40, a: arm(88), b: on(42), l: foot(34), m: toes(-88, 17) },
    zoom: 0.92,
  },
  "chest-stretch": { view: "front", start: { hip: UP, t: 90, a: arm(28, 0.72, -1), l: foot(11) }, end: { hip: UP, t: 90, a: arm(40, 0.82, -1), l: foot(13) } },
  "child-s-pose": { start: { hip: [-30, 22], t: 88, a: on(2, 24), l: foot(-34, 6, 185) }, end: { hip: [-30, 24], t: -10, n: -18, a: on(76, 4), l: foot(-34, 6, 185) } },

  // Yoga
  "downward-dog": { start: allFours({ l: foot(-64, 14, -62) }), end: { hip: [-10, 87], t: -38, n: -46, a: on(74, 3), l: foot(-44, 8, -12) } },
  "warrior-2": { view: "front", start: { hip: [0, 79], t: 90, a: arm(-72, 0.99, 1), l: foot(45) }, end: { hip: [10, 54], t: 90, a: arm(0, 0.98, -1), l: foot(60), m: foot(-70) } },
  "tree-pose": { view: "front", start: { hip: UP, t: 90, a: arm(-118, 0.48, 1), l: foot(9) }, end: { hip: [0, 91], t: 90, a: arm(-118, 0.48, 1), l: foot(0, 62, 0, 1), m: foot(-7) } },
  cobra: { start: prone({ a: on(36, 3) }), end: prone({ t: 42, n: 66, a: on(40, 3) }), zoom: 0.92 },
  "chair-pose": { start: { hip: UP, t: 90, a: DOWN, l: foot(0) }, end: { hip: [-24, 58], t: 62, n: 66, a: arm(66), l: foot(0) } },
  triangle: { view: "front", start: { hip: [0, 74], t: 90, a: arm(0, 0.98, -1), l: foot(62) }, end: { hip: [0, 74], t: 22, n: 18, a: on(58, 24, 1), b: arm(92, 0.98, 1), l: foot(62) } },

  // Cardio
  running: { start: run(true), end: run(false) },
  "jumping-jack": { view: "front", start: { hip: UP, t: 90, a: arm(-82, 0.98, 1), l: foot(8) }, end: { hip: [0, 88], t: 90, a: arm(72, 0.98, -1), l: foot(36) } },
  burpee: { start: { ...body([-72, 16], 87, 59), a: on(HANDS), l: toes(-72) }, end: { hip: [20, 108], t: 90, a: arm(86), l: foot(20, 23, -50) }, zoom: 0.86 },
  "high-knees": { start: stride(true), end: stride(false) },
  "box-jump": { start: { hip: [-66, 62], t: 52, n: 64, a: arm(-150, 0.95), l: foot(-48) }, end: { hip: [26, 104], t: 62, n: 72, a: arm(-20, 0.9), l: foot(42, 43) }, props: [{ kind: "box", x: 48, w: 62, h: 38 }], zoom: 0.92 },
};

// ─── Solving ──────────────────────────────────────────────────────────────────

/** Where the middle joint goes when a two-part limb reaches from `a` to `b`. */
function bend(a: XY, b: XY, first: number, second: number, way: 1 | -1): { mid: XY; end: XY } {
  const dir = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  const far = Math.max(Math.abs(first - second) + 1, Math.min(first + second - 0.2, Math.hypot(b[0] - a[0], b[1] - a[1])));
  const off = (Math.acos((first * first + far * far - second * second) / (2 * first * far)) * 180) / Math.PI;
  return { mid: step(a, dir + way * off, first), end: step(a, dir, far) };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix2 = (a: XY, b: XY, t: number): XY => [mix(a[0], b[0], t), mix(a[1], b[1], t)];

/** Partway from a to b, turning about a hip that may itself be moving. */
function arc(hipA: XY, a: XY, hipB: XY, b: XY, hip: XY, t: number): XY {
  const angle = (h: XY, p: XY) => (Math.atan2(p[1] - h[1], p[0] - h[0]) * 180) / Math.PI;
  const from = angle(hipA, a);
  const turn = ((((angle(hipB, b) - from) % 360) + 540) % 360) - 180;
  return step(hip, from + turn * t, mix(Math.hypot(a[0] - hipA[0], a[1] - hipA[1]), Math.hypot(b[0] - hipB[0], b[1] - hipB[1]), t));
}

export const FIGURE_SIZE = 240;
const FLOOR = 18;

export interface DrawnFigure {
  frame: PoseFrame;
  /** Head centre, in the same 0 to 1 terms. */
  head: XY;
  headRadius: number;
  view: "side" | "front";
}

const place = ([x, y]: XY, zoom: number): XY => [0.5 + (x * zoom) / FIGURE_SIZE, 1 - (FLOOR + y * zoom) / FIGURE_SIZE];
export const figurePoint = (p: XY, zoom = 1): XY => place(p, zoom);

/** The figure partway from start (0) to end (1). */
export function drawFigure(figure: Figure, t: number): DrawnFigure {
  const front = figure.view === "front";
  const zoom = figure.zoom ?? 1;
  const { start: A, end: B } = figure;
  const hip = mix2(A.hip, B.hip, t);
  const torso = mix(A.t, B.t, t);
  const chest = step(hip, torso, TORSO);
  const points: PosePoint[] = Array.from({ length: 33 }, () => [0, 0, 0]);
  const put = (i: number, p: XY, v = 1) => {
    const [x, y] = place(p, zoom);
    points[i] = [x, y, v];
  };

  for (const s of [0, 1] as const) {
    // Front on, limb 0 is on the right of the picture and limb 1 mirrors it.
    const flip = front && s === 1 ? -1 : 1;
    const across = front ? flip : s === 0 ? 0 : 0.12;
    const shoulder = step(chest, torso - 90, 17 * across);
    // The hips tip less than the shoulders do when the torso bends sideways.
    const pelvis = step(hip, front ? (torso - 90) * 0.2 : torso - 90, 9 * across);
    const v = front || s === 0 ? 1 : 0.8;

    const hand = (p: Pose, at: XY): XY => {
      const own = s === 0 ? p.a : p.b;
      const h = own ?? p.a;
      const m = own ? 1 : flip;
      if ("x" in h) return [h.x * m, h.y];
      return step(at, m === 1 ? h.d : 180 - h.d, (UPPER + FORE) * h.r);
    };
    const polar = (p: Pose) => {
      const own = s === 0 ? p.a : p.b;
      const h = own ?? p.a;
      return "x" in h ? null : { d: own || flip === 1 ? h.d : 180 - h.d, r: h.r };
    };
    const [pa, pb] = [polar(A), polar(B)];
    const wrist = pa && pb ? step(shoulder, mix(pa.d, pb.d, t), (UPPER + FORE) * mix(pa.r, pb.r, t)) : mix2(hand(A, shoulder), hand(B, shoulder), t);
    const now = t < 0.5 ? A : B;
    const own = s === 0 ? now.a : now.b;
    const e = (own ?? now.a).e ?? (front ? 1 : -1);
    const elbow = bend(shoulder, wrist, UPPER, FORE, (own ? e : e * flip) as 1 | -1);
    put(11 + s, shoulder, v);
    put(13 + s, elbow.mid, v);
    put(15 + s, elbow.end, v);

    const leg = (p: Pose): Foot => {
      const f = s === 0 ? p.l : p.m;
      return f ?? { ...p.l, x: p.l.x * flip };
    };
    const [fa, fb] = [leg(A), leg(B)];
    const ankle = fa.swings && fb.swings ? arc(A.hip, [fa.x, fa.y], B.hip, [fb.x, fb.y], hip, t) : mix2([fa.x, fa.y], [fb.x, fb.y], t);
    const knee = bend(pelvis, ankle, THIGH * (figure.thigh ?? 1), SHIN, ((t < 0.5 ? fa.k : fb.k) ?? (front ? flip : 1)) as 1 | -1);
    put(23 + s, pelvis, v);
    put(25 + s, knee.mid, v);
    put(27 + s, knee.end, v);
    const way = front ? (flip === 1 ? -38 : 218) : mix(fa.f, fb.f, t);
    const sole = step(knee.end, way - 90 * (front ? 0 : 1), front ? 1 : 4);
    put(29 + s, front ? knee.end : step(sole, way + 180, 5), v);
    put(31 + s, step(sole, way, front ? 9 : 15), v);
  }

  const look = mix(A.n ?? A.t, B.n ?? B.t, t);
  const head = step(chest, look, 18);
  for (let i = 0; i < 11; i++) put(i, head, 1);
  return { frame: { w: FIGURE_SIZE, h: FIGURE_SIZE, p: points }, head: place(head, zoom), headRadius: (9.5 * zoom) / FIGURE_SIZE, view: front ? "front" : "side" };
}
