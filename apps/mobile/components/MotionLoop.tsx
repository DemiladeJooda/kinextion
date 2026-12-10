/**
 * Two poses, trading places: enough to read as movement.
 *
 * With captions it says which pose you're looking at. Tap to hold a pose and
 * tap again to move on. With Reduced Motion on it never moves by itself.
 */

import { useEffect, useState, type ReactNode } from "react";
import { Image, Pressable, View } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { Txt } from "./ui";
import { radius, space } from "../theme";

const HOLD = 1900;
const FADE = 260;

export function MotionLoop({ frames, captions, fit = "cover", over }: { frames: [string, string]; captions?: [string, string]; fit?: "cover" | "contain"; /** Drawn on top of whichever picture is showing. */ over?: (second: boolean) => ReactNode }) {
  const reduced = useReducedMotion();
  const [second, setSecond] = useState(false);
  const [held, setHeld] = useState(reduced);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (held) return;
    const timer = setInterval(() => setSecond((v) => !v), HOLD);
    return () => clearInterval(timer);
  }, [held]);

  useEffect(() => {
    opacity.value = withTiming(second ? 1 : 0, { duration: reduced ? 0 : FADE });
  }, [second, reduced, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const fill = { position: "absolute", width: "100%", height: "100%" } as const;

  return (
    <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1 }}>
      <Pressable
        style={{ flex: 1 }}
        accessibilityRole="button"
        accessibilityLabel={captions ? `Showing ${captions[second ? 1 : 0]}. Tap for the other position.` : "Tap for the other position"}
        onPress={() => {
          setHeld(true);
          setSecond((v) => !v);
        }}
        onLongPress={() => setHeld(reduced)}
      >
        <Image source={{ uri: frames[0] }} style={fill} resizeMode={fit} />
        <Animated.Image source={{ uri: frames[1] }} style={[fill, style]} resizeMode={fit} />
        {over ? (
          // Lines only once the picture under them has settled.
          <Animated.View key={String(second)} pointerEvents="none" entering={FadeIn.delay(reduced ? 0 : FADE).duration(120)} style={fill}>
            {over(second)}
          </Animated.View>
        ) : null}
        {captions ? (
          <View style={{ position: "absolute", left: space.md, bottom: space.md, flexDirection: "row", gap: space.xs }}>
            {captions.map((c, i) => (
              <View key={c} style={{ paddingHorizontal: space.md, paddingVertical: 5, borderRadius: radius.sm, backgroundColor: (i === 1) === second ? "rgba(241,236,226,0.94)" : "rgba(15,14,12,0.6)" }}>
                <Txt variant="small" c={(i === 1) === second ? "#0F0E0C" : "#F1ECE2"}>
                  {c}
                </Txt>
              </View>
            ))}
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}
