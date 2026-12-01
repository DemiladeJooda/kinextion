/**
 * Who's in the room: your two guides and you.
 *
 * A guide is the same object everywhere in the app (onboarding, the voice
 * dock, Today, Guides): a solid disc in their colour with their initial in
 * the serif, and hairline rings when they're "here". You are your portrait if
 * you've made one, or your initial. Putting the three side by side is how the
 * app says, without a sentence, that this is a relationship and not a tool.
 */

import { useCallback, useEffect, useState } from "react";
import { Image, View } from "react-native";
import { useFocusEffect } from "expo-router";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";
import { GUIDES, type GuideId } from "@kinextion/ai-core";

import { Txt } from "./ui";
import { useApi } from "../hooks/useApi";
import { useUser } from "../lib/auth";
import { avatarPortrait } from "../lib/avatar";
import type { RemoteProfile } from "../services";
import { color, font, guideColor, tint } from "../theme";

/**
 * A guide's face. `present` adds two rings that breathe slowly, for the
 * places where they're inviting you to talk rather than just being named.
 */
export function GuideAvatar({ id, size = 40, present = false, dim = false }: { id: GuideId; size?: number; present?: boolean; dim?: boolean }) {
  const accent = guideColor[id];
  const outer = useSharedValue(1);
  const inner = useSharedValue(1);

  useEffect(() => {
    if (!present) return;
    const breathe = (to: number, ms: number) => withRepeat(withTiming(to, { duration: ms, easing: Easing.inOut(Easing.sin) }), -1, true);
    outer.value = breathe(1.08, 3200);
    inner.value = withDelay(500, breathe(1.05, 2800));
  }, [present, outer, inner]);

  const outerStyle = useAnimatedStyle(() => ({ transform: [{ scale: outer.value }] }));
  const innerStyle = useAnimatedStyle(() => ({ transform: [{ scale: inner.value }] }));
  const ring = (k: number, alpha: number) => ({
    position: "absolute" as const,
    width: size * k,
    height: size * k,
    borderRadius: size,
    borderWidth: 1,
    borderColor: tint(accent, alpha),
  });
  const box = present ? size * 1.6 : size;

  return (
    <View
      style={{ width: box, height: box, alignItems: "center", justifyContent: "center", opacity: dim ? 0.45 : 1 }}
      accessible
      accessibilityLabel={GUIDES[id].name}
    >
      {present ? (
        <>
          <Animated.View style={[ring(1.58, 0.22), outerStyle]} />
          <Animated.View style={[ring(1.28, 0.4), innerStyle]} />
        </>
      ) : null}
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: accent, alignItems: "center", justifyContent: "center" }}>
        <Txt style={{ fontFamily: font.serifMedium, fontSize: size * 0.46, lineHeight: size * 0.56, color: color.onInk }}>{GUIDES[id].name[0]}</Txt>
      </View>
    </View>
  );
}

/** You: your portrait if there is one, otherwise your initial on a quiet disc. */
export function YouAvatar({ size = 32, portrait, name }: { size?: number; portrait: string | null; name: string }) {
  return portrait ? (
    <Image source={{ uri: portrait }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.surfaceAlt }} accessibilityLabel="You" />
  ) : (
    <View
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color.surfaceAlt, borderWidth: 1, borderColor: color.borderStrong, alignItems: "center", justifyContent: "center" }}
      accessible
      accessibilityLabel="You"
    >
      <Txt style={{ fontFamily: font.serif, fontSize: size * 0.44, lineHeight: size * 0.54, color: color.text }}>{(name[0] ?? "Y").toUpperCase()}</Txt>
    </View>
  );
}

/** One guide's face overlapping yours: "the two of you". */
export function Together({ id, portrait, name, size = 32 }: { id: GuideId; portrait: string | null; name: string; size?: number }) {
  return (
    <View style={{ flexDirection: "row" }}>
      <View style={{ borderRadius: size, borderWidth: 2, borderColor: color.bg }}>
        <GuideAvatar id={id} size={size} />
      </View>
      <View style={{ marginLeft: -size * 0.3, borderRadius: size, borderWidth: 2, borderColor: color.bg }}>
        <YouAvatar size={size} portrait={portrait} name={name} />
      </View>
    </View>
  );
}

export interface Me {
  firstName: string;
  portrait: string | null;
  /** "someone who moves every day", from onboarding. */
  identity: string | null;
  goals: string[];
}

/** What the screens need to talk to you as you: your name, face, and who you said you're becoming. */
export function useMe(): Me {
  const api = useApi();
  const { user } = useUser();
  const [portrait, setPortrait] = useState<string | null>(null);
  const [profile, setProfile] = useState<RemoteProfile | null>(null);

  useFocusEffect(
    useCallback(() => {
      void avatarPortrait()
        .then(setPortrait)
        .catch(() => {});
    }, [])
  );

  useEffect(() => {
    void api
      .getMyProfile()
      .then((me) => setProfile(me.profile ?? null))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const firstName = (profile?.displayName ?? user?.firstName ?? "").trim().split(/\s+/)[0] ?? "";
  return {
    firstName,
    portrait: portrait ?? (user?.hasImage && user.imageUrl ? user.imageUrl : null),
    identity: profile?.identityGoal?.trim() || null,
    goals: profile?.primaryGoals ?? [],
  };
}
