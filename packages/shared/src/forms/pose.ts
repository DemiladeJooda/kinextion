/**
 * Judging form from joints.
 *
 * A pose is 33 points in MediaPipe's order. This measures the angles that
 * matter for an exercise, says what's off, and counts reps. Points come from
 * one camera in two dimensions, so the targets are generous: a wrong
 * correction teaches worse than a missed one. The curve of someone's back
 * can't be read from joints at all, so nothing here comments on it.
 */

export type PosePoint = readonly [x: number, y: number, visibility: number];

/** x and y run 0 to 1 across the picture; `w` and `h` give its real shape. */
export interface PoseFrame {
  w: number;
  h: number;
  p: readonly PosePoint[];
}

export type PoseState = "good" | "watch" | "fix";
export type PoseView = "side" | "front";

type Side = 0 | 1;
/** Left then right, MediaPipe's numbering. */
const J = {
  ear: [7, 8],
  shoulder: [11, 12],
  elbow: [13, 14],
  wrist: [15, 16],
  hip: [23, 24],
  knee: [25, 26],
  ankle: [27, 28],
  heel: [29, 30],
  toe: [31, 32],
} as const;
type Joint = keyof typeof J;

export const POSE_LIMBS = ["torso", "armL", "armR", "legL", "legR", "footL", "footR"] as const;
export type PoseLimb = (typeof POSE_LIMBS)[number];

const SEEN = 0.5;
const deg = (r: number) => (r * 180) / Math.PI;

type XY = [number, number];
const at = (f: PoseFrame, joint: Joint, side: Side): XY => [f.p[J[joint][side]]![0] * f.w, f.p[J[joint][side]]![1] * f.h];
const sees = (f: PoseFrame, joint: Joint, side: Side) => (f.p[J[joint][side]]?.[2] ?? 0) >= SEEN;

function between(a: XY, b: XY, c: XY): number {
  const u = [a[0] - b[0], a[1] - b[1]] as const;
  const v = [c[0] - b[0], c[1] - b[1]] as const;
  const size = Math.hypot(...u) * Math.hypot(...v);
  return size === 0 ? 180 : deg(Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / size))));
}
/** How far off upright a line is: 0 vertical, 90 level. */
const tilt = (a: XY, b: XY) => deg(Math.atan2(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])));
/** How far off level a line is. */
const slope = (a: XY, b: XY) => 90 - tilt(a, b);

/** Measures that are the angle at a joint, and so can be drawn as one. */
const ANGLES = {
  knee: ["hip", "knee", "ankle"],
  hip: ["shoulder", "hip", "knee"],
  elbow: ["shoulder", "elbow", "wrist"],
  shoulder: ["hip", "shoulder", "elbow"],
  line: ["shoulder", "hip", "ankle"],
} as const satisfies Record<string, readonly [Joint, Joint, Joint]>;

type AngleName = keyof typeof ANGLES;
const isAngle = (m: string): m is AngleName => m in ANGLES;

/** Signed: how far the hips hang below (+) or rise above (-) a straight line. */
function sag(f: PoseFrame, s: Side, end: "ankle" | "knee"): number {
  const a = at(f, "shoulder", s);
  const h = at(f, "hip", s);
  const b = at(f, end, s);
  const along = b[0] === a[0] ? 0.5 : (h[0] - a[0]) / (b[0] - a[0]);
  const bend = 180 - between(a, h, b);
  return h[1] > a[1] + along * (b[1] - a[1]) ? bend : -bend;
}

const joint = (name: AngleName) => ({
  needs: ANGLES[name] as readonly Joint[],
  of: (f: PoseFrame, s: Side) => between(at(f, ANGLES[name][0], s), at(f, ANGLES[name][1], s), at(f, ANGLES[name][2], s)),
});

/** Measures with a left and a right. */
const SIDED = {
  knee: joint("knee"),
  hip: joint("hip"),
  elbow: joint("elbow"),
  shoulder: joint("shoulder"),
  line: joint("line"),
  /** Torso off upright. */
  lean: {
    needs: ["shoulder", "hip"],
    // Shoulders are wider than hips, so one side alone looks tilted from the front.
    of: (f: PoseFrame, s: Side) => {
      const both = sees(f, "shoulder", 0) && sees(f, "shoulder", 1) && sees(f, "hip", 0) && sees(f, "hip", 1);
      const mid = (j: Joint): XY => (both ? [(at(f, j, 0)[0] + at(f, j, 1)[0]) / 2, (at(f, j, 0)[1] + at(f, j, 1)[1]) / 2] : at(f, j, s));
      return tilt(mid("shoulder"), mid("hip"));
    },
  },
  /** Thigh above level: 90 standing, 0 level, below 0 deeper. */
  thigh: {
    needs: ["hip", "knee"],
    of: (f: PoseFrame, s: Side) => {
      const h = at(f, "hip", s);
      const k = at(f, "knee", s);
      return deg(Math.atan2(k[1] - h[1], Math.abs(k[0] - h[0])));
    },
  },
  /** Forearm off upright. */
  forearm: { needs: ["elbow", "wrist"], of: (f: PoseFrame, s: Side) => tilt(at(f, "elbow", s), at(f, "wrist", s)) },
  /** Heel above the toes, in degrees. Read against where it started. */
  heel: {
    needs: ["heel", "toe"],
    of: (f: PoseFrame, s: Side) => {
      const heel = at(f, "heel", s);
      const toe = at(f, "toe", s);
      return deg(Math.atan2(toe[1] - heel[1], Math.abs(toe[0] - heel[0])));
    },
  },
  sag: { needs: ["shoulder", "hip", "ankle"], of: (f: PoseFrame, s: Side) => sag(f, s, "ankle") },
  sagKnee: { needs: ["shoulder", "hip", "knee"], of: (f: PoseFrame, s: Side) => sag(f, s, "knee") },
  /** Hips above the knees, in shin lengths: about 1 standing, 0 with hips at knee height. Works from any side. */
  drop: {
    needs: ["hip", "knee", "ankle"],
    of: (f: PoseFrame, s: Side) => {
      const shin = Math.hypot(at(f, "ankle", s)[0] - at(f, "knee", s)[0], at(f, "ankle", s)[1] - at(f, "knee", s)[1]);
      return shin === 0 ? 1 : (at(f, "knee", s)[1] - at(f, "hip", s)[1]) / shin;
    },
  },
} satisfies Record<string, { needs: readonly Joint[]; of: (f: PoseFrame, s: Side) => number }>;

/** Measures that compare left with right. */
const PAIRED = {
  /** Gap between the knees against the gap between the ankles. */
  knees: { needs: ["knee", "ankle"], of: (f: PoseFrame) => Math.abs(at(f, "knee", 0)[0] - at(f, "knee", 1)[0]) / Math.max(1, Math.abs(at(f, "ankle", 0)[0] - at(f, "ankle", 1)[0])) },
  hands: { needs: ["wrist"], of: (f: PoseFrame) => slope(at(f, "wrist", 0), at(f, "wrist", 1)) },
  hips: { needs: ["hip"], of: (f: PoseFrame) => slope(at(f, "hip", 0), at(f, "hip", 1)) },
} satisfies Record<string, { needs: readonly Joint[]; of: (f: PoseFrame) => number }>;

export type Measure = keyof typeof SIDED | keyof typeof PAIRED;
/** Which side to read: the clearer one, or the larger or smaller of the two. */
type Pick = "clear" | "min" | "max";

const isPaired = (m: Measure): m is keyof typeof PAIRED => m in PAIRED;

interface Reading {
  value: number;
  /** Sides it was read from. */
  sides: Side[];
}

export function measure(f: PoseFrame, m: Measure, pick: Pick = "clear"): Reading | null {
  if (isPaired(m)) {
    const { needs, of } = PAIRED[m];
    return needs.every((j) => sees(f, j, 0) && sees(f, j, 1)) ? { value: of(f), sides: [0, 1] } : null;
  }
  const { needs, of } = SIDED[m];
  const clear = ([0, 1] as Side[]).filter((s) => needs.every((j) => sees(f, j, s))).map((s) => ({ s, value: of(f, s), v: needs.reduce((n, j) => n + f.p[J[j][s]]![2], 0) / needs.length }));
  if (clear.length === 0) return null;
  if (clear.length === 1) return pick === "clear" ? { value: clear[0]!.value, sides: [clear[0]!.s] } : null;
  const [l, r] = clear as [(typeof clear)[0], (typeof clear)[0]];
  if (pick !== "clear") {
    const one = (l.value < r.value) === (pick === "min") ? l : r;
    return { value: one.value, sides: [one.s] };
  }
  // Side on, the far limbs are half guesswork. Only average when both are plain.
  if (Math.abs(l.v - r.v) > 0.12) return l.v > r.v ? { value: l.value, sides: [0] } : { value: r.value, sides: [1] };
  return { value: (l.value + r.value) / 2, sides: [0, 1] };
}

/** Wide shoulders against the torso means facing the camera. */
export function viewOf(f: PoseFrame): PoseView | null {
  if (!(["shoulder", "hip"] as const).every((j) => sees(f, j, 0) && sees(f, j, 1))) return null;
  const [a, b, c, d] = [at(f, "shoulder", 0), at(f, "shoulder", 1), at(f, "hip", 0), at(f, "hip", 1)];
  const torso = Math.hypot((a[0] + b[0] - c[0] - d[0]) / 2, (a[1] + b[1] - c[1] - d[1]) / 2);
  return Math.hypot(a[0] - b[0], a[1] - b[1]) / Math.max(1, torso) > 0.55 ? "front" : "side";
}

// ─── Rules ────────────────────────────────────────────────────────────────────

type Range = readonly [low: number, high: number];

export interface PoseCheck {
  name: string;
  measure: Measure;
  pick?: Pick;
  /** Always, only while deep in the rep, or once at the far or near end of each rep. */
  when?: "always" | "deep" | "peak" | "rest";
  good: Range;
  /** Outside `good` but inside this is a nudge. Outside both needs fixing. */
  ok: Range;
  /** What to say below or above the good range. */
  low?: string;
  high?: string;
  /** Only readable from here. Defaults to the exercise's own view. */
  from?: PoseView;
}

export interface PoseRule {
  /** The measure that runs from `rest` to `work` and back each rep. */
  drive?: { measure: Measure; pick?: Pick; rest: number; work: number; short: string };
  /** For holds: in position once this is true. */
  ready?: { measure: Measure; pick?: Pick; in: Range };
  checks: readonly PoseCheck[];
  /** Views it can be judged from, when not only the exercise's own. */
  views?: readonly PoseView[];
}

const heels = (when: PoseCheck["when"] = "deep"): PoseCheck => ({ name: "Heels", measure: "heel", when, good: [-90, 14], ok: [-90, 24], high: "Press your heels down", from: "side" });
const still = (most: number, say = "Keep your body still"): PoseCheck => ({ name: "Torso", measure: "lean", good: [0, most], ok: [0, most + 10], high: say });
const plankLine: PoseCheck = { name: "Body line", measure: "sag", good: [-16, 13], ok: [-26, 22], low: "Bring your hips down", high: "Lift your hips, squeeze your glutes" };

const squat = (lean: number): PoseRule => ({
  drive: { measure: "drop", rest: 0.9, work: 0.25, short: "Sit a little lower" },
  views: ["side", "front"],
  checks: [
    { name: "Depth", measure: "drop", when: "peak", good: [-1, 0.32], ok: [-1, 0.55], high: "Sit a little lower" },
    { name: "Chest", measure: "lean", when: "deep", good: [0, lean], ok: [0, lean + 12], high: "Lift your chest", from: "side" },
    heels(),
    { name: "Knees", measure: "knees", when: "deep", good: [0.85, 9], ok: [0.7, 9], low: "Push your knees out", from: "front" },
  ],
});
const lunge: PoseRule = {
  drive: { measure: "knee", pick: "min", rest: 154, work: 105, short: "Drop the back knee lower" },
  checks: [
    { name: "Depth", measure: "thigh", pick: "min", when: "peak", good: [-30, 28], ok: [-40, 42], high: "Drop the back knee lower" },
    { name: "Torso", measure: "lean", when: "deep", good: [0, 25], ok: [0, 36], high: "Stay tall" },
  ],
};
const hinge = (knee: Range, work: number): PoseRule => ({
  drive: { measure: "hip", rest: 162, work, short: "Push your hips further back" },
  checks: [
    { name: "Knees", measure: "knee", when: "peak", good: knee, ok: [knee[0] - 15, 181], low: "Hips back, less knee bend" },
    { name: "Hips", measure: "lean", when: "peak", good: [35, 95], ok: [22, 100], low: "Push your hips further back" },
    { name: "Finish", measure: "hip", when: "rest", good: [160, 181], ok: [148, 181], low: "Stand all the way up" },
  ],
});
const bridge: PoseRule = {
  drive: { measure: "hip", rest: 130, work: 162, short: "Lift your hips higher" },
  checks: [
    { name: "Top", measure: "hip", when: "peak", good: [160, 181], ok: [148, 181], low: "Lift your hips higher" },
    { name: "Shins", measure: "knee", when: "peak", good: [70, 112], ok: [58, 126], low: "Move your feet away a little", high: "Bring your feet closer" },
  ],
};
const press = (line: PoseCheck): PoseRule => ({
  drive: { measure: "elbow", rest: 155, work: 100, short: "Go a little lower" },
  checks: [line, { name: "Depth", measure: "elbow", when: "peak", good: [0, 105], ok: [0, 120], high: "Go a little lower" }],
});
const row: PoseRule = {
  drive: { measure: "elbow", pick: "min", rest: 150, work: 95, short: "Pull your elbow further back" },
  checks: [{ name: "Torso", measure: "lean", good: [35, 100], ok: [25, 100], low: "Stay tipped forward" }],
};

/**
 * Named by exercise id. An exercise with no rule still gets the outline, the
 * joints and Claude's look; some movements can't be judged from joints alone.
 */
export const POSE_RULES: Readonly<Record<string, PoseRule>> = {
  squat: squat(48),
  "back-squat": squat(52),
  "goblet-squat": squat(42),
  "split-squat": lunge,
  "reverse-lunge": lunge,
  "side-lunge": {
    drive: { measure: "knee", pick: "min", rest: 162, work: 120, short: "Sit further into that hip" },
    checks: [{ name: "Straight leg", measure: "knee", pick: "max", when: "peak", good: [158, 181], ok: [146, 181], low: "Keep the other leg long" }],
  },
  "step-up": { checks: [still(28, "Stay tall")] },
  "wall-sit": {
    ready: { measure: "knee", in: [60, 135] },
    checks: [
      { name: "Thighs", measure: "thigh", good: [-14, 16], ok: [-24, 30], low: "Slide up a little", high: "Slide down a little" },
      { name: "Knees", measure: "knee", good: [78, 106], ok: [66, 122], low: "Walk your feet out", high: "Walk your feet in" },
    ],
  },
  "calf-raise": { drive: { measure: "heel", rest: 4, work: 22, short: "Rise higher onto your toes" }, checks: [{ name: "Knees", measure: "knee", good: [160, 181], ok: [148, 181], low: "Keep your knees straight" }] },

  deadlift: hinge([68, 181], 110),
  "romanian-deadlift": hinge([130, 181], 115),
  "good-morning": hinge([130, 181], 120),
  "kettlebell-swing": hinge([110, 181], 115),
  "single-leg-deadlift": {
    drive: { measure: "lean", rest: 12, work: 55, short: "Tip a little further" },
    checks: [{ name: "Back leg", measure: "line", pick: "max", when: "peak", good: [155, 181], ok: [142, 181], low: "Reach your back leg long" }],
  },
  "glute-bridge": bridge,
  "hip-thrust": { ...bridge, drive: { ...bridge.drive!, rest: 120 } },

  "push-up": press(plankLine),
  "knee-push-up": press({ ...plankLine, measure: "sagKnee" }),
  "bench-press": { drive: { measure: "elbow", rest: 152, work: 95, short: "Lower the bar further" }, checks: [{ name: "Wrists", measure: "forearm", when: "peak", good: [0, 18], ok: [0, 30], high: "Stack your wrists over your elbows" }] },
  "overhead-press": {
    drive: { measure: "elbow", rest: 90, work: 150, short: "Press all the way up" },
    checks: [
      { name: "Finish", measure: "elbow", when: "peak", good: [155, 181], ok: [142, 181], low: "Straighten your arms at the top" },
      { name: "Even", measure: "hands", when: "deep", good: [0, 8], ok: [0, 14], high: "Press both sides together" },
    ],
  },
  "lateral-raise": {
    drive: { measure: "shoulder", rest: 28, work: 70, short: "Lift to shoulder height" },
    checks: [
      { name: "Height", measure: "shoulder", when: "peak", good: [72, 104], ok: [60, 116], low: "Lift to shoulder height", high: "Stop at shoulder height" },
      { name: "Even", measure: "hands", when: "deep", good: [0, 9], ok: [0, 15], high: "Lift both sides together" },
    ],
  },
  "triceps-dip": { drive: { measure: "elbow", rest: 152, work: 108, short: "Bend your elbows more" }, checks: [{ name: "Depth", measure: "elbow", when: "peak", good: [82, 112], ok: [70, 125], low: "Not so deep", high: "Bend your elbows more" }] },
  "pike-push-up": { drive: { measure: "elbow", rest: 152, work: 108, short: "Lower your head further" }, checks: [{ name: "Hips", measure: "hip", good: [45, 122], ok: [35, 136], high: "Walk your feet in, hips high" }] },

  "pull-up": {
    views: ["side", "front"],
    drive: { measure: "elbow", rest: 150, work: 80, short: "Pull until your chin clears the bar" },
    checks: [{ name: "Bottom", measure: "elbow", when: "rest", good: [152, 181], ok: [138, 181], low: "Straighten your arms at the bottom" }],
  },
  "bent-over-row": row,
  "one-arm-row": row,
  "biceps-curl": {
    drive: { measure: "elbow", pick: "min", rest: 145, work: 70, short: "Curl all the way up" },
    checks: [
      { name: "Elbows", measure: "shoulder", good: [0, 30], ok: [0, 42], high: "Pin your elbows to your sides" },
      still(13, "No swinging"),
    ],
  },
  "lat-pulldown": { drive: { measure: "elbow", rest: 145, work: 90, short: "Pull down to your upper chest" }, checks: [{ name: "Even", measure: "hands", good: [0, 9], ok: [0, 15], high: "Pull both sides together" }] },
  "face-pull": { drive: { measure: "elbow", rest: 145, work: 100, short: "Pull until your hands reach your ears" }, checks: [{ name: "Elbows", measure: "shoulder", when: "peak", good: [62, 125], ok: [48, 135], low: "Lift your elbows" }, still(16)] },

  plank: { ready: { measure: "lean", in: [58, 96] }, checks: [plankLine, { name: "Elbows", measure: "shoulder", good: [66, 112], ok: [52, 126], low: "Move your elbows forward", high: "Bring your elbows under your shoulders" }] },
  "side-plank": { views: ["front", "side"], ready: { measure: "lean", in: [45, 96] }, checks: [{ name: "Hips", measure: "line", pick: "max", good: [162, 181], ok: [150, 181], low: "Lift your hips into line" }] },
  "dead-bug": { drive: { measure: "knee", pick: "max", rest: 115, work: 150, short: "Reach the leg longer" }, checks: [] },
  "bird-dog": { drive: { measure: "knee", pick: "max", rest: 110, work: 150, short: "Reach the leg longer" }, checks: [{ name: "Reach", measure: "line", pick: "max", when: "peak", good: [155, 181], ok: [142, 181], low: "Leg level with your back" }] },
  "leg-raise": { drive: { measure: "hip", rest: 160, work: 108, short: "Lift your legs higher" }, checks: [{ name: "Legs", measure: "knee", good: [150, 181], ok: [132, 181], low: "Keep your legs long" }] },

  "hip-flexor-stretch": { ready: { measure: "knee", pick: "min", in: [50, 125] }, checks: [{ name: "Torso", measure: "lean", good: [0, 16], ok: [0, 26], high: "Bring your chest up tall" }] },
  "downward-dog": {
    ready: { measure: "hip", in: [40, 128] },
    checks: [
      { name: "Hips", measure: "hip", good: [45, 104], ok: [38, 118], high: "Lift your hips up and back" },
      { name: "Arms", measure: "elbow", good: [156, 181], ok: [144, 181], low: "Straighten your arms" },
    ],
  },
  "warrior-2": {
    ready: { measure: "knee", pick: "min", in: [60, 150] },
    checks: [
      { name: "Front knee", measure: "knee", pick: "min", good: [78, 122], ok: [66, 136], low: "Take a longer stance", high: "Bend your front knee more" },
      { name: "Back leg", measure: "knee", pick: "max", good: [158, 181], ok: [146, 181], low: "Straighten your back leg" },
      { name: "Arms", measure: "shoulder", good: [74, 108], ok: [62, 120], low: "Lift your arms to shoulder height", high: "Lower your arms to shoulder height" },
      { name: "Torso", measure: "lean", good: [0, 12], ok: [0, 20], high: "Stack your shoulders over your hips" },
    ],
  },
  "tree-pose": {
    ready: { measure: "knee", pick: "min", in: [10, 110] },
    checks: [
      { name: "Hips", measure: "hips", good: [0, 9], ok: [0, 15], high: "Level your hips" },
      { name: "Torso", measure: "lean", good: [0, 9], ok: [0, 15], high: "Grow tall through your standing leg" },
    ],
  },
  "chair-pose": { ready: { measure: "knee", in: [60, 145] }, checks: [{ name: "Depth", measure: "thigh", good: [-15, 48], ok: [-25, 60], high: "Sit back a little more" }, { name: "Chest", measure: "lean", good: [0, 46], ok: [0, 58], high: "Lift your chest" }, heels("always")] },
  triangle: { ready: { measure: "lean", in: [25, 100] }, checks: [{ name: "Legs", measure: "knee", pick: "min", good: [156, 181], ok: [144, 181], low: "Straighten both legs" }] },

  running: {
    checks: [
      { name: "Posture", measure: "lean", good: [0, 16], ok: [0, 24], high: "Run taller" },
      { name: "Arms", measure: "elbow", good: [50, 118], ok: [40, 135], high: "Bend your elbows more" },
    ],
  },
  "jumping-jack": { drive: { measure: "shoulder", rest: 35, work: 125, short: "Arms all the way up" }, checks: [{ name: "Arms", measure: "shoulder", when: "peak", good: [130, 181], ok: [115, 181], low: "Arms all the way up" }] },
  burpee: { drive: { measure: "lean", rest: 22, work: 62, short: "Step right back to a plank" }, checks: [] },
  "high-knees": { drive: { measure: "thigh", pick: "min", rest: 50, work: 24, short: "Knees a little higher" }, checks: [{ name: "Knees", measure: "thigh", pick: "min", when: "peak", good: [-60, 24], ok: [-60, 38], high: "Knees a little higher" }, still(15, "Stay tall, don't lean back")] },
};

/** Rules a found exercise may borrow, when it moves the same way. */
export const POSE_PATTERNS = ["squat", "reverse-lunge", "romanian-deadlift", "glute-bridge", "push-up", "overhead-press", "biceps-curl", "bent-over-row", "plank", "side-plank", "lateral-raise", "leg-raise"] as const;

export const ruleFor = (exercise: { id: string; like?: string | null }): PoseRule | null => POSE_RULES[exercise.id] ?? (exercise.like ? (POSE_RULES[exercise.like] ?? null) : null);

// ─── Reading one pose ─────────────────────────────────────────────────────────

export interface PoseAngle {
  a: number;
  b: number;
  c: number;
  deg: number;
  state: PoseState | null;
}

export interface CheckReading {
  name: string;
  state: PoseState;
  say: string | null;
  measure: Measure;
  sides: Side[];
}

const inside = (v: number, [low, high]: Range) => v >= low && v <= high;

function judge(check: PoseCheck, read: Reading): CheckReading {
  const state: PoseState = inside(read.value, check.good) ? "good" : inside(read.value, check.ok) ? "watch" : "fix";
  const say = state === "good" ? null : ((read.value < check.good[0] ? check.low : check.high) ?? null);
  // Out of range the harmless way, such as a squat deeper than it needs to be.
  return { name: check.name, state: say ? state : "good", say, measure: check.measure, sides: read.sides };
}

const bend = (name: AngleName, side: Side, value: number, state: PoseState | null): PoseAngle => {
  const [a, b, c] = ANGLES[name];
  return { a: J[a][side], b: J[b][side], c: J[c][side], deg: value, state };
};

/** The angles worth writing on a picture: this exercise's, or all the main ones. */
export function anglesOf(f: PoseFrame, rule: PoseRule | null, readings: readonly CheckReading[] = []): PoseAngle[] {
  const out = new Map<number, PoseAngle>();
  const add = (name: AngleName, sides: readonly Side[], state: PoseState | null) => {
    for (const side of sides) {
      const [a, b, c] = ANGLES[name];
      if (![a, b, c].every((j) => sees(f, j, side))) continue;
      const angle = bend(name, side, SIDED[name].of(f, side), state);
      if (!out.has(angle.b) || state) out.set(angle.b, angle);
    }
  };
  if (!rule) {
    const clear: Side[] = viewOf(f) === "front" ? [0, 1] : [clearer(f)];
    for (const name of ["knee", "hip", "elbow"] as const) add(name, clear, null);
    return [...out.values()];
  }
  const wanted = [rule.drive, rule.ready, ...rule.checks].filter((x): x is NonNullable<typeof x> => Boolean(x));
  for (const w of wanted) {
    const name: AngleName | null = isAngle(w.measure) ? w.measure : w.measure === "drop" || w.measure === "thigh" ? "knee" : w.measure === "sag" ? "line" : w.measure === "sagKnee" ? "hip" : null;
    const read = name && measure(f, name, isAngle(w.measure) ? w.pick : undefined);
    if (!name || !read) continue;
    const state = "name" in w ? (readings.find((r) => r.name === w.name)?.state ?? null) : null;
    add(name, viewOf(f) === "front" && !("pick" in w && w.pick) ? [0, 1] : [read.sides.includes(clearer(f)) ? clearer(f) : read.sides[0]!], state);
  }
  return [...out.values()];
}

/** The side nearer the camera, by how well it's seen. */
function clearer(f: PoseFrame): Side {
  const total = (s: Side) => (["shoulder", "elbow", "hip", "knee", "ankle"] as const).reduce((n, j) => n + (f.p[J[j][s]]?.[2] ?? 0), 0);
  return total(0) >= total(1) ? 0 : 1;
}

const LIMB_OF: Partial<Record<Measure, "leg" | "arm" | "foot" | "torso">> = {
  knee: "leg", thigh: "leg", drop: "leg", knees: "leg", elbow: "arm", shoulder: "arm", forearm: "arm", hands: "arm",
  heel: "foot", lean: "torso", sag: "torso", sagKnee: "torso", line: "torso", hip: "torso", hips: "torso",
};
const RANK = { good: 0, watch: 1, fix: 2 } as const;

export function limbsOf(readings: readonly CheckReading[]): Partial<Record<PoseLimb, PoseState>> {
  const out: Partial<Record<PoseLimb, PoseState>> = {};
  for (const r of readings) {
    const limb = LIMB_OF[r.measure];
    const names = !limb ? [] : limb === "torso" ? (["torso"] as const) : r.sides.map((s) => `${limb}${s === 0 ? "L" : "R"}` as PoseLimb);
    for (const n of names) if (!out[n] || RANK[r.state] > RANK[out[n]!]) out[n] = r.state;
  }
  return out;
}

/** Every check against one still picture of the working position. */
export function judgeStill(f: PoseFrame, rule: PoseRule, view: PoseView): CheckReading[] {
  return rule.checks
    .filter((c) => c.when !== "rest" && (c.from ?? view) === view && c.measure !== "heel")
    .flatMap((c) => {
      const read = measure(f, c.measure, c.pick);
      return read ? [judge(c, read)] : [];
    });
}

// ─── Following a set ──────────────────────────────────────────────────────────

export interface LivePose {
  /** Null when nobody's in view. */
  view: PoseView | null;
  /** What to do before anything can be judged. */
  framing: string | null;
  readings: CheckReading[];
  angles: PoseAngle[];
  limbs: Partial<Record<PoseLimb, PoseState>>;
  /** One thing to say, or null. */
  cue: string | null;
  cueOk: boolean;
  reps: number;
  /** Reps with nothing to fix. */
  clean: number;
  /** Seconds in position, for holds. */
  held: number;
  /** True on the frame that reaches the working end of a rep. The best moment for a photo. */
  peaked: boolean;
}

/** A fault has to last this long before it's worth saying. */
const LASTS_MS = 350;
const CUE_STAYS_MS = 1600;

export function followPose(rule: PoseRule | null, view: PoseView) {
  let reps = 0;
  let clean = 0;
  let held = 0;
  let last = 0;
  let phase: "rest" | "work" = "rest";
  let best = { progress: 0, frame: null as PoseFrame | null };
  let least = { progress: 1, frame: null as PoseFrame | null };
  let began = false;
  let faults = new Set<string>();
  let wrongView = 0;
  let cue: { text: string; ok: boolean; until: number } | null = null;
  const flat: [number[], number[]] = [[], []];
  const since = new Map<string, number>();
  const settled = new Map<string, CheckReading>();

  const read = (f: PoseFrame, m: Measure, pick?: Pick): Reading | null => {
    const r = measure(f, m, pick);
    if (!r || m !== "heel") return r;
    // Feet never look level on camera, so a heel is judged against its own lowest.
    const values = r.sides.map((s) => SIDED.heel.of(f, s) - Math.min(...flat[s]));
    return { sides: r.sides, value: values.reduce((a, b) => a + b, 0) / values.length };
  };

  return (f: PoseFrame | null, now: number): LivePose => {
    const gap = last ? Math.min(250, now - last) : 0;
    last = now;
    const out: LivePose = { view: null, framing: null, readings: [], angles: [], limbs: {}, cue: null, cueOk: true, reps, clean, held, peaked: false };
    if (!f || f.p.length < 33) return { ...out, framing: "Step into view" };
    out.view = viewOf(f);

    for (const s of [0, 1] as Side[]) {
      if (!sees(f, "heel", s) || !sees(f, "toe", s)) continue;
      // Standing at the start sets the baseline; after that it can only drop.
      const v = SIDED.heel.of(f, s);
      if (flat[s].length < 8) flat[s].push(v);
      else if (v < Math.min(...flat[s])) flat[s][0] = Math.min(...flat[s]) * 0.8 + v * 0.2;
    }

    if (!rule) return { ...out, angles: anglesOf(f, null) };

    const main = rule.drive ?? rule.ready;
    const driven = main ? read(f, main.measure, main.pick) : null;
    if (main && !driven) {
      const needs = isPaired(main.measure) ? PAIRED[main.measure].needs : SIDED[main.measure].needs;
      const low = (needs as readonly Joint[]).some((j) => ["knee", "ankle", "heel", "toe"].includes(j));
      return { ...out, angles: anglesOf(f, null), framing: low ? "Move back so your feet are in view" : "Get your arms and body in view" };
    }

    const views = rule.views ?? [view];
    const facing = out.view && views.includes(out.view) ? out.view : views[0]!;
    wrongView = out.view && !views.includes(out.view) ? wrongView + gap : 0;
    if (wrongView > 1500) return { ...out, angles: anglesOf(f, null), framing: view === "side" ? "Turn side-on to the camera" : "Turn to face the camera" };

    let deep = !rule.drive && !rule.ready;
    let done: CheckReading[] | null = null;

    if (rule.ready) {
      deep = inside(driven!.value, rule.ready.in);
      if (deep) held += gap / 1000;
    } else if (rule.drive) {
      const { rest, work } = rule.drive;
      const progress = (driven!.value - rest) / (work - rest);
      deep = progress > 0.6;
      if (progress > best.progress) best = { progress, frame: f };
      if (progress < least.progress) least = { progress, frame: f };

      if (phase === "rest" && progress >= 1) {
        phase = "work";
        out.peaked = true;
      } else if (phase === "work" && progress < 0.3) {
        phase = "rest";
        done = rule.checks
          .filter((c) => (c.when === "peak" || c.when === "rest") && (c.from ?? facing) === facing)
          .flatMap((c) => {
            // "Rest" is judged on the way out of this rep's starting point.
            const frame = c.when === "peak" ? best.frame : began ? least.frame : null;
            const r = frame && read(frame, c.measure, c.pick);
            return r ? [judge(c, r)] : [];
          });
        for (const r of done) {
          settled.set(r.name, r);
          if (r.state !== "good") faults.add(r.name);
        }
        reps += 1;
        if (faults.size === 0) clean += 1;
        const first = done.filter((r) => r.say).sort((a, b) => RANK[b.state] - RANK[a.state])[0];
        cue = first ? { text: first.say!, ok: false, until: now + CUE_STAYS_MS * 1.5 } : faults.size === 0 ? { text: "Good rep", ok: true, until: now + CUE_STAYS_MS } : cue;
        faults = new Set();
        best = { progress: 0, frame: null };
        least = { progress: 1, frame: null };
        began = true;
      } else if (phase === "rest" && progress < 0.15 && best.progress > 0.45) {
        // Went partway and came back. Not a rep, and worth a word.
        cue = { text: rule.drive.short, ok: false, until: now + CUE_STAYS_MS * 1.5 };
        best = { progress: 0, frame: null };
      }
    }

    const live = rule.checks
      .filter((c) => c.when !== "peak" && c.when !== "rest" && (c.from ?? facing) === facing)
      .flatMap((c) => {
        if ((c.when === "deep" || rule.ready) && !deep) return [];
        const r = read(f, c.measure, c.pick);
        return r ? [judge(c, r)] : [];
      });

    for (const r of live) {
      if (r.state === "good") since.delete(r.name);
      else if (!since.has(r.name)) since.set(r.name, now);
      // Held back until it's lasted, so a single odd frame says nothing.
      if (r.state !== "good" && now - since.get(r.name)! < LASTS_MS) continue;
      settled.set(r.name, r);
      if (r.state !== "good") {
        faults.add(r.name);
        const showing = cue && cue.until > now && !cue.ok;
        if (r.say && (!showing || (r.state === "fix" && cue!.text !== r.say))) cue = { text: r.say, ok: false, until: now + CUE_STAYS_MS };
      }
    }
    if (rule.ready && deep && live.every((r) => r.state === "good") && (!cue || cue.until < now)) cue = { text: "Good. Hold it there", ok: true, until: now + CUE_STAYS_MS };

    out.readings = rule.checks.flatMap((c) => (settled.has(c.name) ? [settled.get(c.name)!] : []));
    const current = [...live.filter((r) => r.state === "good" || settled.get(r.name) === r), ...(done ?? [])];
    out.limbs = limbsOf(current);
    out.angles = anglesOf(f, rule, current);
    if (cue && cue.until > now) {
      out.cue = cue.text;
      out.cueOk = cue.ok;
    }
    return { ...out, reps, clean, held };
  };
}
