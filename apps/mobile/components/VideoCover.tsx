/**
 * A cover for someone's answer, drawn from Kinextion's colours.
 *
 * People's answers have no thumbnails and we won't invent a face for them, so
 * each gets its own light: the colours and where they fall come from its id,
 * which keeps a cover the same every time it's seen.
 */

import { type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import { brand, radius, tint } from "../theme";

const PAIRS = [
  [brand.purple, brand.teal],
  [brand.teal, brand.green],
  [brand.blue, brand.purple],
  [brand.green, brand.blue],
  [brand.amber, brand.purple],
] as const;

function seedOf(id: string): number {
  let n = 0;
  for (const ch of id) n = (n * 31 + ch.charCodeAt(0)) >>> 0;
  return n;
}

export function VideoCover({ id, style, children }: { id: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  const seed = seedOf(id);
  const [a, b] = PAIRS[seed % PAIRS.length]!;
  const flip = seed % 2 === 0;
  const layer = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 } as const;

  return (
    <View style={[{ borderRadius: radius.lg, overflow: "hidden", backgroundColor: "#0B1120" }, style]}>
      <LinearGradient colors={[tint(a, 0.85), tint(a, 0)]} start={{ x: flip ? 0 : 1, y: 0 }} end={{ x: flip ? 0.75 : 0.25, y: 0.9 }} style={layer} />
      <LinearGradient colors={[tint(b, 0), tint(b, 0.7)]} start={{ x: flip ? 0.3 : 0.7, y: 0.1 }} end={{ x: flip ? 1 : 0, y: 1 }} style={layer} />
      <LinearGradient colors={["rgba(5,8,26,0)", "rgba(5,8,26,0.88)"]} start={{ x: 0, y: 0.25 }} end={{ x: 0, y: 1 }} style={layer} />
      {children}
    </View>
  );
}
