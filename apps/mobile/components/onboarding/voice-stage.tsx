/**
 * What the two onboarding conversations share: the guide's voice, the listener,
 * the living orb, and the place to answer.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, TextInput, View } from "react-native";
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
import type { Persona } from "@kinextion/shared";

import { Txt } from "../ui";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../lib/auth";
import { createSpeaker, useListener, voiceSupported, type Speaker } from "../../lib/voice";
import { color, radius, space, tint, type } from "../../theme";

export type StagePhase = "idle" | "listening" | "thinking" | "speaking";

export function useGuideVoice(persona: Persona, onHeard: (text: string) => void) {
  const api = useApi();
  const { getToken } = useAuth();
  const [speaking, setSpeaking] = useState(false);
  const [canListen, setCanListen] = useState(voiceSupported);
  const speaker = useRef<Speaker | null>(null);
  const heard = useRef(onHeard);
  heard.current = onHeard;

  const listener = useListener({ onFinal: (text) => heard.current(text), getToken });

  const voice = useRef(api.getVoice().catch(() => ({ premium: false, listening: false })));
  useEffect(() => {
    void voice.current.then((v) => {
      if (v.listening) setCanListen(true);
    });
  }, []);

  const speak = useCallback(
    (text: string, onDone?: () => void) => {
      speaker.current?.stop();
      void voice.current.then((v) => {
        const next = createSpeaker({
          persona,
          premium: v.premium,
          getToken,
          onSpeaking: setSpeaking,
          onIdle: () => {
            setSpeaking(false);
            onDone?.();
          },
        });
        speaker.current = next;
        next.say(text);
        next.end();
      });
    },
    [persona, getToken]
  );

  const hush = useCallback(() => {
    speaker.current?.stop();
    speaker.current = null;
    setSpeaking(false);
  }, []);

  useEffect(() => () => speaker.current?.stop(), []);

  return { listener, speak, hush, speaking, canListen };
}

/** The guide's name, with their colour as a small dot: the only place it appears. */
export function GuideName({ name, accent }: { name: string; accent: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accent }} />
      <Txt variant="label" c={color.textMuted}>
        {name}
      </Txt>
    </View>
  );
}

/**
 * The guide, present. A solid disc in their colour with two hairline rings:
 * the rings breathe at rest, follow your voice while you talk, and move
 * outward while the guide speaks. No gradient and no glow, so it reads as a
 * thing to press rather than an effect.
 */
export function LiveOrb({
  phase,
  volume,
  accent,
  size = 112,
  onPress,
  label,
}: {
  phase: StagePhase;
  volume: number;
  accent: string;
  size?: number;
  onPress?: () => void;
  label: string;
}) {
  const core = useSharedValue(1);
  const outer = useSharedValue(1);
  const inner = useSharedValue(1);
  const presence = useSharedValue(0.5);

  useEffect(() => {
    if (phase === "listening") core.value = withSpring(1 + volume * 0.18, { damping: 20, stiffness: 220 });
  }, [phase, volume, core]);

  useEffect(() => {
    for (const v of [core, outer, inner, presence]) cancelAnimation(v);
    const pulse = (duration: number, to: number) => withRepeat(withTiming(to, { duration, easing: Easing.inOut(Easing.sin) }), -1, true);

    if (phase === "speaking") {
      core.value = pulse(520, 1.05);
      outer.value = pulse(900, 1.22);
      inner.value = withDelay(180, pulse(760, 1.12));
      presence.value = withTiming(1, { duration: 240 });
    } else if (phase === "thinking") {
      core.value = pulse(1100, 1.03);
      outer.value = pulse(1400, 1.08);
      inner.value = withDelay(260, pulse(1200, 1.05));
      presence.value = withTiming(0.7, { duration: 240 });
    } else if (phase === "listening") {
      outer.value = pulse(1200, 1.12);
      inner.value = withDelay(160, pulse(1000, 1.07));
      presence.value = withTiming(1, { duration: 200 });
    } else {
      core.value = pulse(2600, 1.02);
      outer.value = pulse(3000, 1.05);
      inner.value = withDelay(400, pulse(2800, 1.03));
      presence.value = withTiming(0.5, { duration: 300 });
    }
  }, [phase, core, outer, inner, presence]);

  const coreStyle = useAnimatedStyle(() => ({ transform: [{ scale: core.value }] }));
  const outerStyle = useAnimatedStyle(() => ({ transform: [{ scale: outer.value }], opacity: presence.value * 0.5 }));
  const innerStyle = useAnimatedStyle(() => ({ transform: [{ scale: inner.value }], opacity: presence.value }));

  const box = size * 1.8;
  const ring = (k: number) => ({ position: "absolute" as const, width: size * k, height: size * k, borderRadius: size, borderWidth: 1, borderColor: tint(accent, 0.45) });

  return (
    <Pressable
      disabled={!onPress}
      onPress={() => {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress?.();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [{ width: box, height: box, alignItems: "center", justifyContent: "center", alignSelf: "center" }, pressed && { opacity: 0.8 }]}
    >
      <Animated.View style={[ring(1.6), outerStyle]} />
      <Animated.View style={[ring(1.28), innerStyle]} />
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: accent, alignItems: "center", justifyContent: "center" }, coreStyle]}>
        {phase === "listening" ? <Ionicons name="mic" size={size * 0.28} color={color.onInk} /> : phase === "idle" && onPress ? <Ionicons name="mic-outline" size={size * 0.28} color={color.onInk} /> : null}
      </Animated.View>
    </Pressable>
  );
}

/** Words as you say them, the hint, and the way to type instead. */
export function AnswerDock({
  phase,
  canListen,
  partial,
  error,
  onSend,
  placeholder,
}: {
  phase: StagePhase;
  canListen: boolean;
  partial: string;
  error: string | null;
  onSend: (text: string) => void;
  placeholder: string;
}) {
  const [typing, setTyping] = useState(!canListen);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    if (!canListen) setTyping(true);
  }, [canListen]);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    onSend(text);
  };

  const hint =
    phase === "listening" ? "Listening. Tap the circle when you're done." : phase === "thinking" ? "Thinking" : phase === "speaking" ? "Tap the circle to cut in" : "Tap the circle and just talk";

  return (
    <View style={{ gap: space.sm, minHeight: 92 }}>
      {error ? (
        <Txt variant="small" c={color.red} style={{ textAlign: "center" }}>
          {error}
        </Txt>
      ) : partial ? (
        <Txt variant="body" c={color.text} style={{ textAlign: "center" }} numberOfLines={3}>
          {partial}
        </Txt>
      ) : !typing ? (
        <Txt variant="small" c={color.textFaint} style={{ textAlign: "center" }}>
          {hint}
        </Txt>
      ) : null}

      {typing ? (
        <View style={{ flexDirection: "row", gap: space.sm, alignItems: "flex-end" }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={placeholder}
            placeholderTextColor={color.textFaint}
            multiline
            maxLength={800}
            autoCorrect
            spellCheck
            autoCapitalize="sentences"
            style={[
              type.body,
              {
                flex: 1,
                maxHeight: 110,
                backgroundColor: color.surface,
                borderRadius: radius.lg,
                paddingHorizontal: space.lg,
                paddingVertical: space.md,
                color: color.text,
              },
            ]}
          />
          <Pressable
            onPress={send}
            disabled={!draft.trim() || phase === "thinking"}
            accessibilityLabel="Send"
            style={{ width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: draft.trim() ? color.ink : color.surfaceAlt }}
          >
            <Ionicons name="arrow-up" size={22} color={draft.trim() ? color.onInk : color.textFaint} />
          </Pressable>
        </View>
      ) : null}

      {canListen ? (
        <Pressable onPress={() => setTyping((t) => !t)} hitSlop={10} style={{ alignSelf: "center", paddingVertical: space.xs }}>
          <Txt variant="small" c={color.textMuted}>
            {typing ? "Talk instead" : "Type instead"}
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}
