/**
 * Sitting down with Kairo.
 *
 * Someone says what they want; Kairo goes gently underneath it, one question
 * at a time, until the real reason comes out. As they talk, what they said
 * stacks up the screen: from the goal, down to why it matters. By the end
 * they can see it.
 *
 * It's never called therapy, and it can always be skipped.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, FadeInUp, LinearTransition } from "react-native-reanimated";
import { kairoHello, sessionContext, type SessionTurn } from "@kinextion/shared";

import { Button, Txt } from "../ui";
import { useApi } from "../../hooks/useApi";
import { markMet } from "../../lib/guides-met";
import { color, font, guideColor, space, tint, type } from "../../theme";
import { AnswerDock, GuideLine, GuideName, LiveOrb, useGuideVoice, useKeyboardUp, type StagePhase } from "./voice-stage";

const ACCENT = guideColor.kairo;

/** If the connection drops, the conversation keeps going rather than stopping dead. */
const OFFLINE_QUESTIONS = [
  "I'm here to make sure the underneath doesn't get skipped. Say you weren't sleeping. I'd want to understand what's on your mind when the lights go out. Althea would look at how cool your room is and how you're lying. Same problem, both halves.\n\nIf this got better, what would be different?",
  "Who else would notice?",
  "When did it start to matter this much?",
];

export interface WhyOutcome {
  ladder: string[];
  /** Their own answers, for Althea. */
  said?: string[];
  coreWhy?: string;
  concern?: boolean;
}

export function WhySession({
  name,
  area,
  specifics,
  routine,
  obstacles,
  onDone,
}: {
  name: string;
  area: string;
  specifics: string[];
  routine?: string;
  obstacles: string[];
  onDone: (outcome: WhyOutcome) => void;
}) {
  const api = useApi();
  // Said at once, while Kairo thinks about their goal.
  const [hello] = useState(() => kairoHello(name));
  const [line, setLine] = useState(hello);
  const [thinking, setThinking] = useState(true);
  const [ladder, setLadder] = useState<string[]>([area]);
  const [finished, setFinished] = useState(false);
  const [coreWhy, setCoreWhy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [concern, setConcern] = useState(false);

  const turns = useRef<SessionTurn[]>([]);
  const talking = useRef(false);
  const sendRef = useRef<(text: string) => void>(() => {});

  const { listener, speak, speakOn, hush, speaking, canListen } = useGuideVoice("kairo", (text) => sendRef.current(text));

  const land = useCallback(
    (say: string, opts: { done?: boolean }) => {
      const first = turns.current.length === 0;
      const said = first ? `${hello}\n\n${say}` : say;
      setLine(said);
      setThinking(false);
      turns.current.push({ role: "guide", text: said });
      if (opts.done) setFinished(true);
      (first ? speakOn : speak)(say, () => {
        if (!opts.done && talking.current) void listener.start();
      });
    },
    [hello, speak, speakOn, listener]
  );

  const ask = useCallback(async () => {
    setThinking(true);
    try {
      const r = await api.whyTurn(sessionContext({ name, area, specifics, routine, obstacles, turns: turns.current }));
      markMet("kairo");
      if (r.ladder) setLadder((l) => [...l, r.ladder as string]);
      if (r.concern) setConcern(true);
      if (r.coreWhy) setCoreWhy(r.coreWhy);
      land(r.say, { done: r.done });
    } catch (err) {
      // Worth seeing in development: this once hid a request the API refused every time.
      if (__DEV__) console.warn("[why session] using offline questions:", err);
      const asked = turns.current.filter((t) => t.role === "guide").length;
      const said = turns.current.filter((t) => t.role === "you");
      if (asked >= OFFLINE_QUESTIONS.length) {
        setCoreWhy(said[said.length - 1]?.text.slice(0, 140) ?? null);
        land("I think that's it. That's what this is for.", { done: true });
      } else {
        land(OFFLINE_QUESTIONS[asked], {});
      }
    }
  }, [api, area, land, name, obstacles, routine, specifics]);

  useEffect(() => {
    speak(hello, undefined, true);
    void ask();
    // Opens once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useCallback(
    (text: string) => {
      hush();
      turns.current.push({ role: "you", text });
      void ask();
    },
    [ask, hush]
  );
  sendRef.current = send;

  const typed = (text: string) => {
    talking.current = false;
    send(text);
  };

  const onOrb = () => {
    if (finished) return;
    if (listener.state === "listening") return listener.stop();
    if (thinking || listener.state === "transcribing") return;
    hush();
    talking.current = true;
    void listener.start();
  };

  const phase: StagePhase = listener.state === "listening" ? "listening" : thinking || listener.state === "transcribing" ? "thinking" : speaking ? "speaking" : "idle";

  const keyboardUp = useKeyboardUp();
  const introducing = line.startsWith(hello);

  const finish = () => {
    hush();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onDone({ ladder, said: turns.current.filter((t) => t.role === "you").map((t) => t.text.trim().slice(0, 800)).filter(Boolean).slice(-6), coreWhy: coreWhy?.trim() || undefined, concern });
  };

  if (finished) {
    const landed = coreWhy && !concern;
    return (
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.gutter, paddingVertical: space.xxl }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <View style={{ flex: 1, justifyContent: "center" }}>
          <Ladder rungs={ladder} settled />

          {landed ? (
            <Animated.View entering={FadeIn.duration(800).delay(300)} style={{ marginTop: space.xxxl }}>
              <View style={{ width: 24, height: 2, backgroundColor: ACCENT, marginBottom: space.lg }} />
              <Txt variant="label" c={color.textMuted}>
                Why this matters
              </Txt>
              {editing ? (
                <TextInput
                  value={coreWhy}
                  onChangeText={setCoreWhy}
                  multiline
                  autoFocus
                  maxLength={140}
                  selectionColor={color.text}
                  accessibilityLabel="Why this matters, in your words"
                  style={[type.display, { color: color.text, padding: 0, marginTop: space.sm, borderBottomWidth: 1, borderBottomColor: color.borderStrong }]}
                />
              ) : (
                <Txt variant="display" style={{ marginTop: space.sm }}>
                  {coreWhy}
                </Txt>
              )}
            </Animated.View>
          ) : null}

          <Animated.View entering={FadeIn.delay(700)}>
            <Txt variant="body" c={color.textMuted} style={{ marginTop: space.xl }}>
              {line}
            </Txt>
          </Animated.View>
        </View>

        <Animated.View entering={FadeInUp.delay(1000)} style={{ gap: space.xs, paddingTop: space.xxxl }}>
          <Button label={landed ? (editing ? "Yes, that's it" : "That's it") : "Keep going"} onPress={finish} />
          {landed && !editing ? <Button label="Let me say it better" variant="ghost" accent={color.textMuted} onPress={() => setEditing(true)} /> : null}
        </Animated.View>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, paddingHorizontal: space.gutter, paddingBottom: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: space.md }}>
        <GuideName name="Kairo" accent={ACCENT} />
        <Pressable onPress={finish} hitSlop={12} accessibilityRole="button" style={({ pressed }) => [pressed && { opacity: 0.5 }]}>
          <Txt variant="small" c={color.textMuted}>
            Skip for now
          </Txt>
        </Pressable>
      </View>

      <LiveOrb phase={speaking ? "speaking" : phase} volume={listener.volume} accent={ACCENT} size={keyboardUp ? 40 : introducing ? 56 : 112} onPress={canListen ? onOrb : undefined} label={phase === "listening" ? "Stop listening" : "Talk to Kairo"} />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={introducing} keyboardShouldPersistTaps="handled">
        {line ? (
          <Animated.View key={introducing ? "hello" : line} entering={FadeIn.duration(600)}>
            <GuideLine line={line} compact={keyboardUp} letter={introducing} />
          </Animated.View>
        ) : null}
        {keyboardUp || introducing ? null : (
          <>
            <View style={{ flex: 1, minHeight: space.xl }} />
            <Ladder rungs={ladder} />
          </>
        )}
      </ScrollView>

      <AnswerDock phase={phase} canListen={canListen} partial={listener.partial} error={listener.error} onSend={typed} placeholder="Say it however it comes out" />
    </KeyboardAvoidingView>
  );
}

/**
 * What they've said so far, climbing toward the real reason. Newest on top,
 * in the serif; older answers recede. Joined by a thin line in Kairo's colour.
 */
function Ladder({ rungs, settled }: { rungs: string[]; settled?: boolean }) {
  const newestFirst = [...rungs].reverse();

  return (
    <View style={{ alignItems: settled ? "flex-start" : "center" }} accessible accessibilityLabel={`What you've said so far: ${rungs.join(", then ")}`}>
      {newestFirst.map((rung, i) => (
        <Animated.View
          key={rung + (rungs.length - i)}
          layout={LinearTransition.springify().damping(24)}
          entering={FadeInDown.duration(500)}
          style={{ alignItems: settled ? "flex-start" : "center" }}
        >
          {i > 0 ? <View style={{ width: 1, height: 16, backgroundColor: tint(ACCENT, 0.5), marginLeft: settled ? space.xs : 0, marginVertical: space.xs }} /> : null}
          <Txt
            variant="body"
            c={i === 0 ? color.text : color.textMuted}
            numberOfLines={2}
            style={{
              textAlign: settled ? "left" : "center",
              fontFamily: i === 0 ? font.serifItalic : undefined,
              fontSize: i === 0 ? 19 : 15,
              lineHeight: i === 0 ? 25 : 21,
              opacity: 1 - Math.min(0.5, i * 0.15),
            }}
          >
            {rung}
          </Txt>
        </Animated.View>
      ))}
    </View>
  );
}
