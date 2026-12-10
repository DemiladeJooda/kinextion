/**
 * What good form looks like, drawn on a body: the limbs, the angle at each
 * joint that matters, and numbers that match the tips underneath.
 *
 * Used over the drawn figure and over avatar pictures, so both teach the same
 * thing in the same marks.
 */

import { Circle, G, Line, Path, Text as SvgText } from "react-native-svg";
import type { BodyPart, PoseAngle, PoseFrame } from "@kinextion/shared";

import { brand } from "../../theme";

type XY = [number, number];

const AT: Record<BodyPart, readonly number[]> = {
  head: [0],
  neck: [0, 11, 12],
  shoulders: [11],
  elbows: [13],
  hands: [15],
  back: [11, 12, 23, 24],
  core: [11, 12, 23, 23, 24, 24],
  hips: [23],
  knees: [25],
  ankles: [27],
  heels: [29],
  toes: [31],
};

/** The mirror-image limb, for when the far side was read instead. */
const other = (i: number) => (i === 0 ? 0 : i % 2 === 1 ? i + 1 : i - 1);

export function FormLines({ frame, width, height, angles, parts, skeleton, active }: { frame: PoseFrame; width: number; height: number; angles: PoseAngle[]; parts: BodyPart[]; skeleton: boolean; active: number | null }) {
  const p = (i: number): XY => [frame.p[i]![0] * width, frame.p[i]![1] * height];
  const seen = (i: number) => frame.p[i]![2] > 0.5;
  const unit = width / 240;
  // Number the side the camera saw better.
  const right = [11, 13, 15, 23, 25, 27].reduce((n, i) => n + frame.p[i + 1]![2] - frame.p[i]![2], 0) > 0.3;

  const spots = parts.map((part): XY => {
    const points = AT[part].map((i) => p(right ? other(i) : i));
    return [points.reduce((n, q) => n + q[0], 0) / points.length, points.reduce((n, q) => n + q[1], 0) / points.length];
  });
  // Push numbers off the body's middle so they sit beside the joint, then apart.
  const middle: XY = [(p(11)[0] + p(23)[0] + p(25)[0]) / 3, (p(11)[1] + p(23)[1] + p(25)[1]) / 3];
  const r = 9 * unit;
  const placed: XY[] = [];
  for (const [x, y] of spots) {
    const d = Math.hypot(x - middle[0], y - middle[1]) || 1;
    let q: XY = [x + ((x - middle[0]) / d) * 17 * unit, y + ((y - middle[1]) / d) * 13 * unit];
    for (let i = 0; i < 8 && placed.some((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) < r * 2.3); i++) q = [q[0] + (x >= middle[0] ? 7 : -7) * unit, q[1] - 6 * unit];
    placed.push([Math.max(r + 2, Math.min(width - r - 2, q[0])), Math.max(r + 2, Math.min(height - r - 2, q[1]))]);
  }

  return (
    <G>
      {skeleton
        ? [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [27, 31], [24, 26], [26, 28], [28, 32]].map(([a, b]) =>
            seen(a!) && seen(b!) ? <Line key={`${a}-${b}`} x1={p(a!)[0]} y1={p(a!)[1]} x2={p(b!)[0]} y2={p(b!)[1]} stroke="#E9FFFB" strokeOpacity={0.85} strokeWidth={2 * unit} strokeLinecap="round" /> : null
          )
        : null}

      {angles.map((a) => {
        const [A, B, C] = [p(a.a), p(a.b), p(a.c)];
        const t1 = Math.atan2(A[1] - B[1], A[0] - B[0]);
        let turn = Math.atan2(C[1] - B[1], C[0] - B[0]) - t1;
        while (turn > Math.PI) turn -= 2 * Math.PI;
        while (turn < -Math.PI) turn += 2 * Math.PI;
        const size = 17 * unit;
        const [x1, y1] = [B[0] + Math.cos(t1) * size, B[1] + Math.sin(t1) * size];
        const [x2, y2] = [B[0] + Math.cos(t1 + turn) * size, B[1] + Math.sin(t1 + turn) * size];
        const mid = t1 + turn / 2;
        return (
          <G key={a.b}>
            <Path d={`M${B[0]} ${B[1]}L${x1} ${y1}A${size} ${size} 0 0 ${turn > 0 ? 1 : 0} ${x2} ${y2}Z`} fill={brand.amber} fillOpacity={0.45} />
            <Circle cx={B[0]} cy={B[1]} r={3.2 * unit} fill="#FFFFFF" />
            <SvgText x={B[0] + Math.cos(mid) * 30 * unit} y={B[1] + Math.sin(mid) * 26 * unit + 4 * unit} fontSize={11 * unit} fontWeight="700" fill="#FFFFFF" stroke="#05081A" strokeWidth={2.4 * unit} textAnchor="middle">
              {`${Math.round(a.deg)}°`}
            </SvgText>
            <SvgText x={B[0] + Math.cos(mid) * 30 * unit} y={B[1] + Math.sin(mid) * 26 * unit + 4 * unit} fontSize={11 * unit} fontWeight="700" fill="#FFFFFF" textAnchor="middle">
              {`${Math.round(a.deg)}°`}
            </SvgText>
          </G>
        );
      })}

      {placed.map(([x, y], i) => (
        <G key={parts[i]} opacity={active === null || active === i ? 1 : 0.4}>
          <Line x1={spots[i]![0]} y1={spots[i]![1]} x2={x} y2={y} stroke={brand.purple} strokeWidth={1.4 * unit} />
          <Circle cx={x} cy={y} r={active === i ? r * 1.25 : r} fill={brand.purple} stroke="#FFFFFF" strokeWidth={1.4 * unit} />
          <SvgText x={x} y={y + 3.8 * unit} fontSize={10.5 * unit} fontWeight="700" fill="#FFFFFF" textAnchor="middle">
            {String(i + 1)}
          </SvgText>
        </G>
      ))}
    </G>
  );
}
