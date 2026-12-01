/**
 * The bottom of a voice conversation: one orb.
 *
 * Tap it to talk. The rings follow your voice while listening, breathe
 * slowly while the guide thinks, and move outward while the guide speaks.
 * Tapping it while the guide is talking interrupts and listens, like cutting
 * in on a person. The words you're saying appear above it as you say them.
 *
 * The same object as the onboarding orb (components/onboarding/voice-stage):
 * a solid disc in the guide's colour with two hairline rings. No glow.
 */

import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { Txt } from "./ui";
import { color, space, tint } from "../theme";

export type VoiceState = "idle" | "listening" | "thinking" | "speaking";

const ORB = 64;

const HINT: Record<VoiceState, string> = {
  idle: "Tap to talk",
  listening: "Listening. Tap when you're done.",
  thinking: "Thinking",
  speaking: "Tap to cut in",
};

export function VoiceDock({
  state,
  partial,
  volume,
  accent,
  speakAloud,
  error,
  onOrb,
  onKeyboard,
  onToggleSpeech,
}: {
  state: VoiceState;
  partial: string;
  volume: number;
  accent: string;
  speakAloud: boolean;
  error: string | null;
  onOrb: () => void;
  onKeyboard: () => void;
  onToggleSpeech: () => void;
}) {
  const core = useSharedValue(1);
  const outer = useSharedValue(1);
  const inner = useSharedValue(1);
  const presence = useSharedValue(0.5);

  // Follow the voice while listening.
  useEffect(() => {
    if (state === "listening") core.value = withSpring(1 + volume * 0.16, { damping: 20, stiffness: 220 });
  }, [state, volume, core]);

  useEffect(() => {
    for (const v of [core, outer, inner, presence]) cancelAnimation(v);
    const pulse = (duration: number, to: number) => withRepeat(withTiming(to, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);

    if (state === "speaking") {
      core.value = pulse(520, 1.04);
      outer.value = pulse(900, 1.22);
      inner.value = withDelay(180, pulse(760, 1.12));
      presence.value = withTiming(1, { duration: 240 });
    } else if (state === "thinking") {
      core.value = pulse(1100, 1.03);
      outer.value = pulse(1400, 1.08);
      inner.value = withDelay(260, pulse(1200, 1.05));
      presence.value = withTiming(0.7, { duration: 240 });
    } else if (state === "listening") {
      outer.value = pulse(1200, 1.12);
      inner.value = withDelay(160, pulse(1000, 1.07));
      presence.value = withTiming(1, { duration: 200 });
    } else {
      core.value = withTiming(1, { duration: 250 });
      outer.value = pulse(3000, 1.05);
      inner.value = withDelay(400, pulse(2800, 1.03));
      presence.value = withTiming(0.45, { duration: 300 });
    }
  }, [state, core, outer, inner, presence]);

  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: core.value }] }));
  const outerStyle = useAnimatedStyle(() => ({ transform: [{ scale: outer.value }], opacity: presence.value * 0.5 }));
  const innerStyle = useAnimatedStyle(() => ({ transform: [{ scale: inner.value }], opacity: presence.value }));
  const ring = (k: number) => ({ position: "absolute" as const, width: ORB * k, height: ORB * k, borderRadius: ORB, borderWidth: 1, borderColor: tint(accent, 0.45) });

  const icon = state === "listening" ? "mic" : state === "speaking" ? "volume-high" : state === "thinking" ? "ellipsis-horizontal" : "mic-outline";

  return (
    <View
      style={{
        paddingTop: space.md,
        paddingBottom: space.md,
        paddingHorizontal: space.lg,
        borderTopWidth: 1,
        borderTopColor: color.border,
        backgroundColor: color.bg,
        alignItems: "center",
        gap: space.xs,
      }}
    >
      <View style={{ minHeight: 22, paddingHorizontal: space.lg }} accessibilityLiveRegion="polite">
        {error ? (
          <Txt variant="small" c={color.red} style={{ textAlign: "center" }}>
            {error}
          </Txt>
        ) : partial ? (
          <Txt variant="body" style={{ textAlign: "center" }} numberOfLines={3}>
            {partial}
          </Txt>
        ) : null}
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", alignSelf: "stretch", justifyContent: "space-between" }}>
        <SideButton icon="keypad-outline" label="Type" onPress={onKeyboard} />

        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onOrb();
          }}
          accessibilityRole="button"
          accessibilityLabel={HINT[state]}
          style={({ pressed }) => [{ width: ORB * 1.8, height: ORB * 1.8, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.8 }]}
        >
          <Animated.View style={[ring(1.6), outerStyle]} />
          <Animated.View style={[ring(1.28), innerStyle]} />
          <Animated.View
            style={[{ width: ORB, height: ORB, borderRadius: ORB / 2, backgroundColor: accent, alignItems: "center", justifyContent: "center" }, coreStyle]}
          >
            <Ionicons name={icon} size={26} color={color.onInk} />
          </Animated.View>
        </Pressable>

        <SideButton
          icon={speakAloud ? "volume-medium-outline" : "volume-mute-outline"}
          label={speakAloud ? "Voice on" : "Voice off"}
          onPress={onToggleSpeech}
        />
      </View>

      <Txt variant="small" c={color.textMuted}>
        {HINT[state]}
      </Txt>
    </View>
  );
}

function SideButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [{ width: 64, alignItems: "center", gap: 4 }, pressed && { opacity: 0.5 }]}
    >
      <Ionicons name={icon} size={22} color={color.textMuted} />
      <Txt variant="small" c={color.textMuted} style={{ fontSize: 12 }}>
        {label}
      </Txt>
    </Pressable>
  );
}
