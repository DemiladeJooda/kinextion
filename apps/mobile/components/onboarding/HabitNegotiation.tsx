/**
 * Agreeing the first habit with Althea.
 *
 * Asks what they want to try, then pushes back: too big, too easy, what about
 * the thing that's stopped you before. They can tap smaller or bigger, or just
 * say what they think. It ends in a commitment they make with their thumb.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  LinearTransition,
  cancelAnimation,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import type { HabitProposal, HelpStyleId, SessionTurn } from "@kinextion/shared";

import { Button, Chip, Divider, Txt } from "../ui";
import { useApi } from "../../hooks/useApi";
import { color, font, guideColor, radius, space, tint } from "../../theme";
import { AnswerDock, GuideName, LiveOrb, useGuideVoice, type StagePhase } from "./voice-stage";

const ACCENT = guideColor.altheo;

const WHEN: Record<HabitProposal["timeWindow"], string> = {
  morning: "Mornings",
  midday: "Middle of the day",
  evening: "Evenings",
  anytime: "Any time",
};

function daysLabel(n: number): string {
  return n >= 7 ? "Every day" : `${n} ${n === 1 ? "day" : "days"} a week`;
}

export function HabitNegotiation({
  name,
  area,
  specifics,
  routine,
  obstacles,
  helpStyle,
  coreWhy,
  submitting,
  onCommit,
  onSkip,
}: {
  name: string;
  area: string;
  specifics: string[];
  routine?: string;
  obstacles: string[];
  helpStyle?: HelpStyleId;
  coreWhy?: string;
  submitting: boolean;
  onCommit: (proposal: HabitProposal) => void;
  onSkip: () => void;
}) {
  const api = useApi();
  const [line, setLine] = useState("");
  const [thinking, setThinking] = useState(true);
  const [proposal, setProposal] = useState<HabitProposal | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const turns = useRef<SessionTurn[]>([]);
  const talking = useRef(false);
  const current = useRef<HabitProposal | null>(null);
  const sendRef = useRef<(text: string) => void>(() => {});

  const { listener, speak, hush, speaking, canListen } = useGuideVoice("altheo", (text) => sendRef.current(text));

  const ask = useCallback(async () => {
    setThinking(true);
    setNotice(null);
    try {
      const r = await api.negotiateTurn({
        name,
        area,
        specifics,
        routine,
        obstacles,
        helpStyle,
        coreWhy,
        turns: turns.current,
        ...(current.current ? { proposal: current.current } : {}),
      });
      if (r.proposal) {
        current.current = r.proposal;
        setProposal(r.proposal);
      }
      setLine(r.say);
      setThinking(false);
      turns.current.push({ role: "guide", text: r.say });
      if (r.agreed) setAgreed(true);
      speak(r.say, () => {
        if (!r.agreed && talking.current) void listener.start();
      });
    } catch {
      setThinking(false);
      if (!line) setLine("What's one thing you'd want to try?");
      setNotice("Lost the connection for a second. Say that again?");
      turns.current.pop();
    }
  }, [api, area, coreWhy, helpStyle, line, listener, name, obstacles, routine, speak, specifics]);

  useEffect(() => {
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

  const nudge = (text: string) => {
    void Haptics.selectionAsync();
    talking.current = false;
    send(text);
  };

  const onOrb = () => {
    if (listener.state === "listening") return listener.stop();
    if (thinking || listener.state === "transcribing") return;
    hush();
    talking.current = true;
    void listener.start();
  };

  const phase: StagePhase = listener.state === "listening" ? "listening" : thinking || listener.state === "transcribing" ? "thinking" : speaking ? "speaking" : "idle";

  if (agreed && proposal) {
    return <Commitment name={name} proposal={proposal} coreWhy={coreWhy} submitting={submitting} onCommit={() => { hush(); onCommit(proposal); }} />;
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, paddingHorizontal: space.gutter, paddingBottom: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: space.md }}>
        <GuideName name="Althea" accent={ACCENT} />
        <Pressable onPress={() => { hush(); onSkip(); }} hitSlop={12} accessibilityRole="button" style={({ pressed }) => [pressed && { opacity: 0.5 }]}>
          <Txt variant="small" c={color.textMuted}>
            I'll pick a habit later
          </Txt>
        </Pressable>
      </View>

      <LiveOrb phase={phase} volume={listener.volume} accent={ACCENT} size={proposal ? 56 : 112} onPress={canListen ? onOrb : undefined} label={phase === "listening" ? "Stop listening" : "Talk to Althea"} />

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {line ? (
          <Animated.View key={line} entering={FadeIn.duration(550)}>
            <Txt variant={proposal ? "heading" : "title"} style={{ textAlign: "center", fontWeight: proposal ? "500" : undefined }} accessibilityRole="header">
              {line}
            </Txt>
          </Animated.View>
        ) : null}

        {notice ? (
          <Txt variant="small" c={color.textMuted} style={{ textAlign: "center", marginTop: space.sm }}>
            {notice}
          </Txt>
        ) : null}

        {proposal ? (
          <Animated.View entering={FadeInUp.duration(500)} layout={LinearTransition.springify().damping(24)} style={{ marginTop: space.xxl }}>
            {/* The one thing on this screen that earns a surface: it's what you're agreeing to. */}
            <View style={{ borderRadius: radius.lg, paddingHorizontal: space.xl, paddingVertical: space.xl, backgroundColor: color.surface }}>
              <Txt variant="label" c={color.textMuted}>
                On the table
              </Txt>
              <Txt variant="title" style={{ marginTop: space.xs, marginBottom: space.md }}>
                {proposal.name}
              </Txt>
              <Term label="When" text={proposal.anchor} />
              <Term label="On a bad day" text={proposal.tiny} note="This still counts" />
              <Term label="On a good day" text={proposal.full} />
              <Term label="How often" text={`${daysLabel(proposal.daysPerWeek)}, ${WHEN[proposal.timeWindow].toLowerCase()}`} last />
            </View>

            <View style={{ flexDirection: "row", gap: space.sm, justifyContent: "center", marginTop: space.lg }}>
              <Chip label="Smaller" icon="remove" onPress={() => nudge("Make it smaller.")} />
              <Chip label="Bigger" icon="add" onPress={() => nudge("I could do more than that. Make it bigger.")} />
            </View>

            <Button label="This feels right" style={{ marginTop: space.lg }} disabled={thinking} onPress={() => setAgreed(true)} />
          </Animated.View>
        ) : null}
      </ScrollView>

      <AnswerDock phase={phase} canListen={canListen} partial={listener.partial} error={listener.error} onSend={(t) => { talking.current = false; send(t); }} placeholder="What do you want to try?" />
    </KeyboardAvoidingView>
  );
}

/** One term of the deal: a quiet label, then what it says. */
function Term({ label, text, note, last }: { label: string; text: string; note?: string; last?: boolean }) {
  return (
    <View>
      <View style={{ flexDirection: "row", gap: space.lg, paddingVertical: space.md }}>
        <Txt variant="small" c={color.textMuted} style={{ width: 92, paddingTop: 2 }}>
          {label}
        </Txt>
        <View style={{ flex: 1 }}>
          <Txt variant="body">{text}</Txt>
          {note ? (
            <Txt variant="small" c={color.textFaint}>
              {note}
            </Txt>
          ) : null}
        </View>
      </View>
      {last ? null : <Divider />}
    </View>
  );
}

const HOLD_MS = 1400;

/** The promise, and what happens after it that a chat window can't do. */
function Commitment({
  name,
  proposal,
  coreWhy,
  submitting,
  onCommit,
}: {
  name: string;
  proposal: HabitProposal;
  coreWhy?: string;
  submitting: boolean;
  onCommit: () => void;
}) {
  const [held, setHeld] = useState(false);
  const fill = useSharedValue(0);

  const complete = () => {
    setHeld(true);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const press = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    fill.value = withTiming(1, { duration: HOLD_MS, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(complete)();
    });
  };

  const release = () => {
    if (held) return;
    cancelAnimation(fill);
    fill.value = withTiming(0, { duration: 180 });
  };

  const fillStyle = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  const promise = `${proposal.anchor}, I'll ${lowerFirst(proposal.tiny)}.`;

  const next = [
    { key: "nudge", text: `We'll nudge you at the moment it matters: ${lowerFirst(proposal.anchor)}.` },
    { key: "miss", text: "Miss a day and nothing resets. We'll ask what got in the way and change the plan." },
    { key: "why", text: "Your reason stays. On a hard day, we'll say it back to you." },
  ];

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.gutter, paddingVertical: space.xxl, justifyContent: "center" }} showsVerticalScrollIndicator={false}>
      <Animated.View entering={FadeIn.duration(600)}>
        <Txt variant="label" c={color.textMuted}>
          {name ? `${name}'s first promise` : "Your first promise"}
        </Txt>
        <Txt variant="display" style={{ marginTop: space.md }} accessibilityRole="header">
          {promise}
        </Txt>
        {coreWhy ? (
          <Txt variant="body" c={color.textMuted} style={{ marginTop: space.lg, fontFamily: font.serifItalic, fontSize: 19, lineHeight: 26 }}>
            {coreWhy}
          </Txt>
        ) : null}
      </Animated.View>

      {held ? (
        <Animated.View entering={FadeInUp.duration(500)} style={{ marginTop: space.section }}>
          <Txt variant="label" c={color.textMuted} style={{ marginBottom: space.sm }}>
            What happens now
          </Txt>
          {next.map((n, i) => (
            <Animated.View key={n.key} entering={FadeInDown.delay(150 + i * 170)}>
              <Txt variant="body" style={{ paddingVertical: space.md }}>
                {n.text}
              </Txt>
              {i < next.length - 1 ? <Divider /> : null}
            </Animated.View>
          ))}
          <Button label="Let's begin" loading={submitting} disabled={submitting} onPress={onCommit} style={{ marginTop: space.xxl }} />
        </Animated.View>
      ) : (
        <Animated.View entering={FadeInUp.delay(500)} style={{ marginTop: space.xxxl }}>
          <Pressable
            onPressIn={press}
            onPressOut={release}
            accessibilityRole="button"
            accessibilityLabel="Hold to commit"
            accessibilityHint="Press and hold for a moment to make the promise"
            onAccessibilityTap={complete}
            style={{ height: 60, borderRadius: radius.md, backgroundColor: color.surface, borderWidth: 1, borderColor: color.borderStrong, overflow: "hidden", justifyContent: "center", alignItems: "center" }}
          >
            {/* Fills in Althea's colour as you hold: the one moment colour moves on this screen. */}
            <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: tint(ACCENT, 0.32) }, fillStyle]} />
            <Txt variant="bodyStrong">Hold to commit</Txt>
          </Pressable>
        </Animated.View>
      )}
    </ScrollView>
  );
}
