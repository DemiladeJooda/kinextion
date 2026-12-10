/**
 * The pictures in "What we're noticing". Each one is drawn from the person's
 * own readings and moves the way the thing itself does: moons fill, a walker
 * crosses the week's hills, a heart beats at their real resting rate, a tide
 * sits where their mood sat. Nothing here is generated or decorative, so every
 * shape can be read back as a number.
 *
 * Flat colour only, no glow. With Reduce Motion on, each is simply finished.
 */

import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from "react-native-svg";
import { drift, lineLength, linePath, moonPath, ridge, shares } from "@kinextion/shared";

import { Txt } from "../ui";
import { color, space, tint } from "../../theme";

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);
const ARect = Animated.createAnimatedComponent(Rect);

export const SCENE_HEIGHT = 168;
/** Room inside a scene, so a full moon or a peak never touches the edge. */
const PAD = 20;

export interface SceneProps {
  width: number;
  accent: string;
  /** On screen now: it plays when this turns true and rests when it's false. */
  active: boolean;
  /** One letter for each day, oldest first. */
  letters: string[];
}

type Week = readonly (number | null)[];

/** Runs from 0 to 1 once each time the scene comes into view. */
function useEntrance(active: boolean, duration: number): SharedValue<number> {
  const still = useReducedMotion();
  const t = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      t.value = 1;
    } else if (active) {
      t.value = 0;
      t.value = withTiming(1, { duration, easing: Easing.inOut(Easing.cubic) });
    }
    return () => cancelAnimation(t);
  }, [active, still, duration, t]);
  return t;
}

/** Sways between 0 and 1 for as long as the scene is in view. */
function useSway(active: boolean, duration: number): SharedValue<number> {
  const still = useReducedMotion();
  const t = useSharedValue(0.5);
  useEffect(() => {
    if (active && !still) t.value = withRepeat(withTiming(1, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [active, still, duration, t]);
  return t;
}

/** The days along the foot of a scene. The last one is today. */
function Days({ letters, days }: { letters: string[]; days: Week }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end", height: 28, paddingHorizontal: PAD - 10 }}>
      {letters.map((l, i) => (
        <Txt key={i} variant="small" c={days[i] === null ? color.borderStrong : i === letters.length - 1 ? color.text : color.textFaint} style={{ flex: 1, textAlign: "center" }}>
          {l}
        </Txt>
      ))}
    </View>
  );
}

/** Where each day's column is centred, matching the letters under it. */
const columns = (width: number, n: number) => {
  const col = (width - (PAD - 10) * 2) / n;
  return Array.from({ length: n }, (_, i) => PAD - 10 + col * (i + 0.5));
};

// ─── Sleep: a moon a night ───────────────────────────────────────────────────

export function Moons({ width, accent, active, letters, days }: SceneProps & { days: Week }) {
  const t = useEntrance(active, 1500);
  const xs = columns(width, days.length);
  const r = Math.min(17, (xs[1] - xs[0]) / 2 - 4);
  const lit = shares(days);
  return (
    <View>
      <Svg width={width} height={SCENE_HEIGHT - 28}>
        {days.map((_, i) => {
          // A shallow arc, the way a moon crosses the sky.
          const p = i / (days.length - 1);
          const y = 92 - Math.sin(Math.PI * p) * 46;
          return <Moon key={i} t={t} i={i} n={days.length} x={xs[i]} y={y} r={r} lit={lit[i]} accent={accent} />;
        })}
      </Svg>
      <Days letters={letters} days={days} />
    </View>
  );
}

function Moon({ t, i, n, x, y, r, lit, accent }: { t: SharedValue<number>; i: number; n: number; x: number; y: number; r: number; lit: number | null; accent: string }) {
  const props = useAnimatedProps(() => {
    const start = (i / n) * 0.6;
    const p = interpolate(t.value, [start, start + 0.4], [0, 1], "clamp");
    return { d: moonPath(x, y, r, (lit ?? 0) * p) };
  });
  // No reading is an outline, not a dark moon: a dark moon would say no sleep.
  if (lit === null) return <Circle cx={x} cy={y} r={3} fill={color.borderStrong} />;
  return (
    <>
      <Circle cx={x} cy={y} r={r} fill={tint(accent, 0.16)} />
      <APath animatedProps={props} fill={accent} />
    </>
  );
}

// ─── Steps: a walk over the week ─────────────────────────────────────────────

export function Hills({ width, accent, active, letters, days }: SceneProps & { days: Week }) {
  const t = useEntrance(active, 2400);
  const xs = columns(width, days.length);
  const inner = xs[xs.length - 1] - xs[0];
  const top = 24;
  const floor = SCENE_HEIGHT - 36;
  const heights = shares(days);
  const points = ridge(heights, inner, floor - top).map((p) => ({ x: p.x + xs[0], y: p.y + top }));
  const length = Math.max(1, lineLength(points));
  const px = points.map((p) => p.x);
  const py = points.map((p) => p.y);
  const at = points.map((_, i) => i / Math.max(1, points.length - 1));
  const many = points.length > 1;

  const line = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - t.value) }));
  const walker = useAnimatedProps(() => ({
    cx: many ? interpolate(t.value, at, px) : (px[0] ?? 0),
    // On the line, with a small bounce for each step. It stands still at the end.
    cy: (many ? interpolate(t.value, at, py) : (py[0] ?? 0)) - 8 - Math.abs(Math.sin(t.value * Math.PI * 14)) * 4 * (t.value < 1 ? 1 : 0),
  }));
  if (points.length === 0) return <View style={{ height: SCENE_HEIGHT }} />;
  return (
    <View>
      <Svg width={width} height={SCENE_HEIGHT - 28}>
        {many ? (
          <>
            <Path d={`${linePath(points)} L ${px[px.length - 1]} ${floor} L ${px[0]} ${floor} Z`} fill={tint(accent, 0.14)} />
            {/* Dashed by distance along the line, so it can be drawn as it's walked. */}
            <APath d={linePath(points)} animatedProps={line} stroke={accent} strokeWidth={2} strokeLinecap="round" fill="none" strokeDasharray={[length, length]} />
          </>
        ) : null}
        {heights.map((h, i) => (h === null ? null : <Circle key={i} cx={xs[i]} cy={top + (floor - top) * (1 - h)} r={3} fill={color.surface} stroke={accent} strokeWidth={1.5} />))}
        <ACircle animatedProps={walker} r={6} fill={color.text} />
      </Svg>
      <Days letters={letters} days={days} />
    </View>
  );
}

// ─── Heart: beating at their own pace ────────────────────────────────────────

export function Heartbeat({ width, accent, active, bpm }: SceneProps & { bpm: number }) {
  const still = useReducedMotion();
  const beat = useSharedValue(0);
  const ring = useSharedValue(0);
  useEffect(() => {
    if (!active || still || bpm < 25 || bpm > 220) return;
    // One whole cycle is exactly one beat at their resting rate.
    const cycle = 60_000 / bpm;
    const on = cycle * 0.14;
    beat.value = 0;
    ring.value = 0;
    beat.value = withRepeat(
      withSequence(
        withTiming(1, { duration: on }),
        withTiming(0.2, { duration: on }),
        withTiming(0.65, { duration: on }),
        withTiming(0, { duration: cycle - on * 3, easing: Easing.out(Easing.quad) })
      ),
      -1
    );
    ring.value = withRepeat(withTiming(1, { duration: cycle, easing: Easing.out(Easing.quad) }), -1);
    return () => {
      cancelAnimation(beat);
      cancelAnimation(ring);
    };
  }, [active, still, bpm, beat, ring]);
  const core = useAnimatedStyle(() => ({ transform: [{ scale: 1 + beat.value * 0.12 }] }));
  const wave = useAnimatedStyle(() => ({ transform: [{ scale: 1 + ring.value * 0.9 }], opacity: (1 - ring.value) * 0.6 }));
  const size = 72;
  const disc = { position: "absolute" as const, width: size, height: size, borderRadius: size / 2 };
  return (
    <View style={{ width, height: SCENE_HEIGHT, alignItems: "center", justifyContent: "center" }}>
      <Animated.View style={[disc, { borderWidth: 1.5, borderColor: accent }, wave]} />
      <Animated.View style={[disc, { backgroundColor: accent }, core]} />
    </View>
  );
}

// ─── Mood: a tide ────────────────────────────────────────────────────────────

export function Tide({ width, accent, active, letters, days }: SceneProps & { days: Week }) {
  const t = useEntrance(active, 1400);
  const sway = useSway(active, 2600);
  const xs = columns(width, days.length);
  const top = 20;
  const floor = SCENE_HEIGHT - 28;
  // Out of ten, always: a good week and a hard one are drawn on the same scale.
  const heights = shares(days, 10);
  const points = ridge(heights, xs[xs.length - 1] - xs[0], floor - top).map((p) => ({ x: p.x + xs[0], y: p.y + top }));
  const first = points[0];
  const last = points[points.length - 1];
  const front = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - t.value) * (floor - top) + (sway.value - 0.5) * 5 }] }));
  const back = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - t.value) * (floor - top) - 6 - (sway.value - 0.5) * 7 }] }));
  if (!first) return <View style={{ height: SCENE_HEIGHT }} />;
  // The water runs on to both edges at the level of the nearest day.
  const water = `M 0 ${first.y} ${linePath(points).replace("M", "L")} L ${width} ${last.y} L ${width} ${floor + 20} L 0 ${floor + 20} Z`;
  return (
    <View>
      <View style={{ width, height: floor, overflow: "hidden" }}>
        <Animated.View style={[{ position: "absolute" }, back]}>
          <Svg width={width} height={floor + 20}>
            <Path d={water} fill={tint(accent, 0.18)} />
          </Svg>
        </Animated.View>
        <Animated.View style={[{ position: "absolute" }, front]}>
          <Svg width={width} height={floor + 20}>
            <Path d={water} fill={tint(accent, 0.42)} />
            {heights.map((h, i) => (h === null ? null : <Circle key={i} cx={xs[i]} cy={top + (floor - top) * (1 - h)} r={4} fill={color.text} />))}
          </Svg>
        </Animated.View>
      </View>
      <Days letters={letters} days={days} />
    </View>
  );
}

// ─── Workouts: a stone for each one ──────────────────────────────────────────

const MAX_STONES = 4;

export function Stones({ width, accent, active, letters, days }: SceneProps & { days: readonly number[] }) {
  const xs = columns(width, days.length);
  const floor = SCENE_HEIGHT - 40;
  let order = 0;
  return (
    <View>
      <View style={{ width, height: SCENE_HEIGHT - 28 }}>
        <View style={{ position: "absolute", left: PAD, right: PAD, top: floor, height: 1, backgroundColor: color.borderStrong }} />
        {days.flatMap((n, i) =>
          Array.from({ length: Math.min(n, MAX_STONES) }, (_, level) => (
            <Stone key={`${i}-${level}`} active={active} order={order++} x={xs[i]} y={floor - 20 * (level + 1)} width={Math.max(18, 34 - level * 5)} accent={accent} />
          ))
        )}
      </View>
      <Days letters={letters} days={days} />
    </View>
  );
}

function Stone({ active, order, x, y, width, accent }: { active: boolean; order: number; x: number; y: number; width: number; accent: string }) {
  const still = useReducedMotion();
  const t = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (still) {
      t.value = 1;
    } else if (active) {
      t.value = 0;
      t.value = withDelay(order * 160, withTiming(1, { duration: 520, easing: Easing.in(Easing.quad) }));
    }
    return () => cancelAnimation(t);
  }, [active, still, order, t]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, t.value * 4), transform: [{ translateY: (t.value - 1) * 90 }] }));
  return <Animated.View style={[{ position: "absolute", left: x - width / 2, top: y, width, height: 18, borderRadius: 9, backgroundColor: accent }, style]} />;
}

// ─── Anything else: where the week sat, beside last week ─────────────────────

/** The smallest range each reading is drawn on, so ordinary wobble looks like wobble. */
const MIN_SPAN: Record<string, number> = { hrv: 30, blood_pressure_systolic: 30, weight: 4, readiness: 30, recovery: 40, sleep_score: 30 };

export function Drift({ width, accent, active, letters, days, previous, metric }: SceneProps & { days: Week; previous: number | null; metric: string }) {
  const t = useEntrance(active, 1300);
  const xs = columns(width, days.length);
  const top = 28;
  const floor = SCENE_HEIGHT - 52;
  const y = (v: number) => top + (floor - top) * (1 - v);
  const d = drift(days, previous, MIN_SPAN[metric] ?? 20);
  return (
    <View>
      <Svg width={width} height={SCENE_HEIGHT - 28}>
        {d.previous !== null ? <Line x1={PAD} x2={width - PAD} y1={y(d.previous)} y2={y(d.previous)} stroke={color.textFaint} strokeWidth={1} strokeDasharray={[3, 5]} /> : null}
        {d.days.map((v, i) => (v === null ? null : <Bead key={i} t={t} i={i} n={days.length} x={xs[i]} from={y(d.previous ?? 0.5)} to={y(v)} accent={accent} />))}
      </Svg>
      <Days letters={letters} days={days} />
    </View>
  );
}

function Bead({ t, i, n, x, from, to, accent }: { t: SharedValue<number>; i: number; n: number; x: number; from: number; to: number; accent: string }) {
  const at = (value: number) => {
    "worklet";
    const start = (i / n) * 0.5;
    return interpolate(value, [start, start + 0.5], [from, to], "clamp");
  };
  const stem = useAnimatedProps(() => ({ d: `M ${x} ${from} L ${x} ${at(t.value)}` }));
  const bead = useAnimatedProps(() => ({ cy: at(t.value) }));
  return (
    <>
      <APath animatedProps={stem} stroke={tint(accent, 0.4)} strokeWidth={2} />
      <ACircle animatedProps={bead} cx={x} r={6} fill={accent} />
    </>
  );
}

// ─── Two things that move together ───────────────────────────────────────────

export interface Vessel {
  label: string;
  figure: string;
  /** How full, 0 to 1. */
  level: number;
}

/** "On your longer nights" beside "on your shorter ones", each filled to its own level. */
export function Vessels({ width, accent, active, id, pair }: SceneProps & { id: string; pair: readonly [Vessel, Vessel] }) {
  const t = useEntrance(active, 1600);
  const sway = useSway(active, 2200);
  return (
    <View style={{ width, height: SCENE_HEIGHT, flexDirection: "row", alignItems: "center", justifyContent: "space-evenly" }}>
      {pair.map((v, i) => (
        <View key={v.label} style={{ alignItems: "center", gap: space.sm }}>
          <Globe t={t} sway={sway} id={`${id}-${i}`} level={v.level} figure={v.figure} accent={accent} />
          <Txt variant="small" c={color.textMuted}>
            {v.label}
          </Txt>
        </View>
      ))}
    </View>
  );
}

function Globe({ t, sway, id, level, figure, accent }: { t: SharedValue<number>; sway: SharedValue<number>; id: string; level: number; figure: string; accent: string }) {
  const size = 96;
  const r = size / 2 - 2;
  const fill = useAnimatedProps(() => ({ y: size - 2 - r * 2 * level * t.value + (sway.value - 0.5) * 2 }));
  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size} style={{ position: "absolute" }}>
        <Defs>
          <ClipPath id={id}>
            <Circle cx={size / 2} cy={size / 2} r={r} />
          </ClipPath>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={r} fill={tint(accent, 0.1)} stroke={tint(accent, 0.5)} strokeWidth={1} />
        <G clipPath={`url(#${id})`}>
          <ARect animatedProps={fill} x={0} width={size} height={size} fill={tint(accent, 0.42)} />
        </G>
      </Svg>
      <Txt variant="title">{figure}</Txt>
    </View>
  );
}
