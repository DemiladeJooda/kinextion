/**
 * Something that takes a while, shown honestly.
 *
 * A spinner says "wait" and nothing else. The AI pictures and web lookups take
 * 15 seconds to a couple of minutes, so this says what's happening now, how far
 * along it roughly is, and whether you can leave. The bar eases toward 90% over
 * the expected time and never claims to be finished before it is. Over time it
 * slows, rather than stopping, so a slow run never looks stuck.
 */

import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { Txt } from "./ui";
import { color, radius, space, tint } from "../theme";

export function SlowWork({
  steps,
  expectedMs,
  startedAt,
  accent = color.text,
  note,
}: {
  /** What's happening, in order. Each gets an even share of the expected time; the last stays up. */
  steps: readonly string[];
  expectedMs: number;
  /** When the work began, so a screen opened halfway through shows the right place. */
  startedAt?: number;
  accent?: string;
  /** A quieter line underneath, e.g. "You can leave this screen." */
  note?: string;
}) {
  const [now, setNow] = useState(Date.now());
  const [began] = useState(() => startedAt ?? Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const elapsed = Math.max(0, now - began);
  // 0 → 0.9 over the expected time, then creeping toward 0.97.
  const t = elapsed / expectedMs;
  const fill = t < 1 ? 0.9 * (1 - Math.pow(1 - t, 2)) : 0.9 + 0.07 * (1 - Math.exp(-(t - 1)));
  const step = Math.min(steps.length - 1, Math.floor((elapsed / expectedMs) * steps.length));
  const seconds = Math.round(elapsed / 1000);

  const width = useSharedValue(0);
  useEffect(() => {
    width.value = withTiming(fill, { duration: 500, easing: Easing.out(Easing.quad) });
  }, [fill, width]);
  const bar = useAnimatedStyle(() => ({ width: `${width.value * 100}%` }));

  return (
    <View style={{ gap: space.md, paddingVertical: space.md }} accessible accessibilityRole="progressbar" accessibilityLabel={`${steps[step]}. About ${Math.round(fill * 100)} percent.`}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <Pulse accent={accent} />
        <Animated.View key={step} entering={FadeIn.duration(300)} exiting={FadeOut.duration(150)} style={{ flex: 1 }}>
          <Txt variant="body">{steps[step]}</Txt>
        </Animated.View>
        <Txt variant="small" c={color.textFaint}>
          {seconds}s
        </Txt>
      </View>
      <View style={{ height: 3, borderRadius: radius.pill, backgroundColor: color.border, overflow: "hidden" }}>
        <Animated.View style={[{ height: "100%", borderRadius: radius.pill, backgroundColor: tint(accent, 0.8) }, bar]} />
      </View>
      {note ? (
        <Txt variant="small" c={color.textFaint}>
          {note}
        </Txt>
      ) : null}
    </View>
  );
}

/** A breathing dot: alive, not anxious. Still with Reduced Motion. */
function Pulse({ accent }: { accent: string }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    scale.value = withRepeat(withSequence(withTiming(1.35, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [reduced, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }], opacity: 2.2 - scale.value }));
  return <Animated.View style={[{ width: 10, height: 10, borderRadius: 5, backgroundColor: accent }, style]} />;
}

/** A soft sweep across a placeholder, so an empty frame reads as "on its way". */
export function Shimmer({ children }: { children?: React.ReactNode }) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const x = useSharedValue(-1);
  useEffect(() => {
    if (reduced) return;
    x.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.quad) }), -1);
  }, [reduced, x]);
  const sweep = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * w }] }));
  return (
    <View style={{ flex: 1, overflow: "hidden" }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {children}
      <Animated.View pointerEvents="none" style={[{ position: "absolute", top: 0, bottom: 0, width: "60%", left: "20%", backgroundColor: "rgba(255,255,255,0.06)" }, sweep]} />
    </View>
  );
}
