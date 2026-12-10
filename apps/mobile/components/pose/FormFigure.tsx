/**
 * A figure in Kinextion's colours doing the exercise, for anyone without an
 * avatar. Moves start to finish and back, resting at each end. Tap to stop it
 * on a position and read the angles. Still when Reduce Motion is on.
 */

import { useEffect, useMemo, useState } from "react";
import { Pressable } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, G, Line, LinearGradient, Rect, Stop } from "react-native-svg";
import { FIGURES, FIGURE_SIZE, anglesOf, drawFigure, figurePoint, ruleFor, type ExerciseForm, type FigureProp } from "@kinextion/shared";

import { FormLines } from "./FormLines";
import { PoseCaptions } from "./PoseCaptions";
import { brand, color, radius } from "../../theme";

const Z = FIGURE_SIZE;
const MOVE = 1500;
const REST = 900;
const LOOP = 2 * (MOVE + REST);

/** Lying and kneeling exercises leave the top of the picture empty, so it's cut off. */
function topOf(figure: Parameters<typeof drawFigure>[0]): number {
  const highest = Math.min(...[0, 0.5, 1].flatMap((t) => drawFigure(figure, t).frame.p.filter((p) => p[2] > 0).map((p) => p[1])));
  return highest > 0.42 ? Z * 0.32 : 0;
}

/** 0 at the start, 1 at the finish, easing between, resting at both. */
function phase(ms: number): number {
  const at = ms % LOOP;
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  if (at < REST) return 0;
  if (at < REST + MOVE) return ease((at - REST) / MOVE);
  if (at < 2 * REST + MOVE) return 1;
  return 1 - ease((at - 2 * REST - MOVE) / MOVE);
}

export function FormFigure({ exercise, active }: { exercise: ExerciseForm; active: number | null }) {
  const figure = FIGURES[exercise.id];
  const reduced = useReducedMotion();
  const [held, setHeld] = useState<0 | 1 | null>(reduced ? 1 : null);
  const [t, setT] = useState<number>(held ?? 0);

  useEffect(() => {
    if (held !== null) {
      setT(held);
      return;
    }
    const from = Date.now();
    let last = -1;
    let id = requestAnimationFrame(function tick() {
      const next = phase(Date.now() - from);
      // Nothing to redraw while it rests.
      if (Math.abs(next - last) > 0.004 || (next !== last && (next === 0 || next === 1))) setT((last = next));
      id = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(id);
  }, [held]);

  const drawn = useMemo(() => (figure ? drawFigure(figure, t) : null), [figure, t]);
  const top = useMemo(() => (figure ? topOf(figure) : 0), [figure]);
  if (!figure || !drawn) return null;

  const p = (i: number) => [drawn.frame.p[i]![0] * Z, drawn.frame.p[i]![1] * Z] as const;
  const zoom = figure.zoom ?? 1;
  const limb = (a: number, b: number, w: number, fill: string) => <Line key={`${a}-${b}`} x1={p(a)[0]} y1={p(a)[1]} x2={p(b)[0]} y2={p(b)[1]} stroke={fill} strokeWidth={w * zoom} strokeLinecap="round" />;
  const side = (s: 0 | 1) => {
    const ink = s === 0 ? "url(#near)" : drawn.view === "front" ? "url(#near)" : "url(#far)";
    return [limb(27 + s, 31 + s, 7, ink), limb(23 + s, 25 + s, 15, ink), limb(25 + s, 27 + s, 11, ink)];
  };
  const arm = (s: 0 | 1) => {
    const ink = s === 0 || drawn.view === "front" ? "url(#near)" : "url(#far)";
    return [limb(11 + s, 13 + s, 10, ink), limb(13 + s, 15 + s, 8, ink)];
  };
  const settled = t === 0 || t === 1;
  const end = t > 0.5 ? 1 : 0;

  return (
    <Pressable
      onPress={() => setHeld((h) => (h === null ? end : h === 0 ? 1 : reduced ? 0 : null))}
      accessibilityRole="button"
      accessibilityLabel={`A figure doing ${exercise.name}. Tap to ${held === null ? "stop it on this position" : "change position"}.`}
      style={{ borderRadius: radius.xl, overflow: "hidden", backgroundColor: color.surface }}
    >
      <Svg width="100%" style={{ aspectRatio: Z / (Z - top) }} viewBox={`0 ${top} ${Z} ${Z - top}`}>
        <Defs>
          <LinearGradient id="room" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#0A2A2A" />
            <Stop offset="0.55" stopColor="#0B1024" />
            <Stop offset="1" stopColor="#1C0F33" />
          </LinearGradient>
          <LinearGradient id="near" x1="0" y1="0" x2={Z} y2={Z} gradientUnits="userSpaceOnUse">
            <Stop offset="0.15" stopColor={brand.green} />
            <Stop offset="0.55" stopColor={brand.teal} />
            <Stop offset="1" stopColor={brand.blue} />
          </LinearGradient>
          <LinearGradient id="far" x1="0" y1="0" x2={Z} y2={Z} gradientUnits="userSpaceOnUse">
            <Stop offset="0" stopColor="#1C7F74" />
            <Stop offset="1" stopColor="#5B2E97" />
          </LinearGradient>
        </Defs>
        <Rect width={Z} height={Z} fill="url(#room)" />
        <Ellipse cx={Z / 2} cy={Z - 15} rx={104} ry={7} fill="#FFFFFF" fillOpacity={0.06} />
        {(figure.props ?? []).map((prop) => (
          <Scenery key={prop.kind} prop={prop} zoom={zoom} />
        ))}

        <G>
          {drawn.view === "side" ? [arm(1), side(1)] : side(1)}
          {/* A filled trunk, so it reads as a body and not a wire. */}
          {drawn.view === "front" ? [limb(11, 12, 16, "url(#near)"), limb(11, 23, 17, "url(#near)"), limb(12, 24, 17, "url(#near)"), limb(23, 24, 16, "url(#near)")] : limb(11, 23, 22, "url(#near)")}
          {side(0)}
          <Circle cx={drawn.head[0] * Z} cy={drawn.head[1] * Z} r={drawn.headRadius * Z * 1.15} fill="url(#near)" />
          {drawn.view === "side" ? arm(0) : [arm(0), arm(1)]}
        </G>
        {(figure.props ?? []).map((prop) => (prop.kind === "weight" ? <Weight key="weight" at={prop.at} big={prop.big} zoom={zoom} p={p} front={drawn.view === "front"} /> : null))}

        <FormLines frame={drawn.frame} width={Z} height={Z} angles={settled || held !== null ? anglesOf(drawn.frame, ruleFor(exercise)).slice(0, 3) : []} parts={exercise.tips.map((x) => x.at)} skeleton={false} active={active} />
      </Svg>
      <PoseCaptions second={end === 1} hold={exercise.hold} />
    </Pressable>
  );
}

function Scenery({ prop, zoom }: { prop: FigureProp; zoom: number }) {
  const stuff = "rgba(255,255,255,0.13)";
  if (prop.kind === "box") {
    const [x, y] = figurePoint([prop.x - prop.w / 2, prop.h], zoom);
    return <Rect x={x * Z} y={y * Z} width={prop.w * zoom} height={prop.h * zoom} rx={4} fill={stuff} />;
  }
  if (prop.kind === "wall") return <Rect x={figurePoint([prop.x, 0], zoom)[0] * Z - 3} y={0} width={5} height={Z - 18} fill={stuff} />;
  if (prop.kind === "bar") return <Rect x={30} y={figurePoint([0, prop.y], zoom)[1] * Z - 2} width={Z - 60} height={5} rx={2.5} fill="rgba(255,255,255,0.45)" />;
  return null;
}

function Weight({ at, big, zoom, p, front }: { at: "hands" | "shoulders" | "hips" | "chest"; big?: boolean; zoom: number; p: (i: number) => readonly [number, number]; front: boolean }) {
  const spots = at === "hands" ? (front ? [p(15), p(16)] : [p(15)]) : at === "shoulders" ? [[p(11)[0] - 6, p(11)[1] - 8] as const] : at === "hips" ? [[p(23)[0], p(23)[1] - 13] as const] : [p(11)];
  return (
    <>
      {spots.map(([x, y], i) => (
        <G key={i}>
          <Circle cx={x} cy={y} r={(big ? 15 : 7.5) * zoom} fill="#2A2F45" stroke="rgba(255,255,255,0.55)" strokeWidth={1.6} />
          <Circle cx={x} cy={y} r={2.4 * zoom} fill="#FFFFFF" />
        </G>
      ))}
    </>
  );
}
