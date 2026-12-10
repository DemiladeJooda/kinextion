/**
 * Agreeing the first habit with Althea.
 *
 * She doesn't open with "what would you like to try?": a blank question is
 * the hardest one to answer on day one. She's heard what you want, what's
 * been in the way and where you're starting from, so she offers three places
 * to start, each with why it fits you. You pick one (or say your own), and
 * then she asks the only sizing question that matters: could you do the small
 * version on your worst day? "Yes" is the agreement. "Easily" stretches it,
 * "not sure" shrinks it. It ends in a commitment made with your thumbprint.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  LinearTransition,
  cancelAnimation,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { sessionContext, type HabitOption, type HabitProposal, type HelpStyleId, type NegotiateTurnResult, type SessionTurn, type InvolvementId } from "@kinextion/shared";

import { Button, Divider, Txt } from "../ui";
import { useApi } from "../../hooks/useApi";
import { markMet } from "../../lib/guides-met";
import { color, font, guideColor, radius, space, tint } from "../../theme";
import { AnswerDock, GuideLine, GuideName, LiveOrb, useGuideVoice, useKeyboardUp, type StagePhase } from "./voice-stage";
import { HabitStory, pathSteps } from "../HabitPath";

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

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function HabitNegotiation({
  name,
  area,
  specifics,
  routine,
  obstacles,
  helpStyle,
  helpStyleOwn,
  involvement,
  coreWhy,
  said,
  identity,
  category,
  opening,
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
  /** How they asked to be helped, in their own words. */
  helpStyleOwn?: string;
  /** How far they'll let the guides in. */
  involvement?: InvolvementId;
  coreWhy?: string;
  /** "someone who…", from Becoming, when they gave one. */
  identity?: string;
  /** The habit's part of life, so the research shown fits it. */
  category?: string;
  /** What they told Kairo, so she knows the story behind the reason. */
  said?: string[];
  /** Althea's first turn, already on its way when this screen opens. */
  opening?: Promise<NegotiateTurnResult | null>;
  submitting: boolean;
  onCommit: (proposal: HabitProposal) => void;
  onSkip: () => void;
}) {
  const api = useApi();
  const [line, setLine] = useState("");
  const [thinking, setThinking] = useState(true);
  const [options, setOptions] = useState<HabitOption[]>([]);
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
      const early = turns.current.length === 0 ? await opening : null;
      const r = early ?? await api.negotiateTurn({
        ...sessionContext({ name, area, specifics, routine, obstacles, turns: turns.current }),
        helpStyle,
        ...(helpStyleOwn ? { helpStyleOwn } : {}),
        ...(involvement ? { involvement } : {}),
        coreWhy,
        said,
        ...(current.current ? { proposal: current.current } : {}),
      });
      markMet("altheo");
      if (r.options?.length && !current.current) setOptions(r.options);
      if (r.proposal) {
        current.current = r.proposal;
        setProposal(r.proposal);
        setOptions([]);
      }
      setLine(r.say);
      setThinking(false);
      turns.current.push({ role: "guide", text: r.say });
      if (r.agreed) setAgreed(true);
      speak(r.say, () => {
        if (!r.agreed && talking.current) void listener.start();
      });
    } catch (err) {
      if (__DEV__) console.warn("[habit negotiation]", err);
      setThinking(false);
      if (!line) setLine("Where would you like to start? Say it however it comes.");
      setNotice("Lost the connection for a second. Say that again?");
      turns.current.pop();
    }
  }, [api, area, coreWhy, helpStyle, helpStyleOwn, involvement, line, listener, name, obstacles, opening, routine, said, speak, specifics]);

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

  /** Their pick goes on the table straight away; Althea's reply follows. */
  const pick = (o: HabitOption) => {
    const { because: _because, ...chosen } = o;
    current.current = chosen;
    setProposal(chosen);
    setOptions([]);
    nudge(`Let's go with ${lowerFirst(o.name)}.`);
  };

  const onOrb = () => {
    if (listener.state === "listening") return listener.stop();
    if (thinking || listener.state === "transcribing") return;
    hush();
    talking.current = true;
    void listener.start();
  };

  const phase: StagePhase = listener.state === "listening" ? "listening" : thinking || listener.state === "transcribing" ? "thinking" : speaking ? "speaking" : "idle";

  const keyboardUp = useKeyboardUp();

  if (agreed && proposal) {
    return (
      <Commitment
        name={name}
        proposal={proposal}
        coreWhy={coreWhy}
        identity={identity}
        category={category}
        submitting={submitting}
        onCommit={() => {
          hush();
          onCommit(proposal);
        }}
      />
    );
  }

  const compact = keyboardUp || proposal !== null || options.length > 0;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, paddingHorizontal: space.gutter, paddingBottom: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: space.md }}>
        <GuideName name="Althea" accent={ACCENT} />
        <Pressable
          onPress={() => {
            hush();
            onSkip();
          }}
          hitSlop={12}
          accessibilityRole="button"
          style={({ pressed }) => [pressed && { opacity: 0.5 }]}
        >
          <Txt variant="small" c={color.textMuted}>
            I&apos;ll pick a habit later
          </Txt>
        </Pressable>
      </View>

      <LiveOrb phase={phase} volume={listener.volume} accent={ACCENT} size={keyboardUp ? 40 : compact ? 56 : 112} onPress={canListen ? onOrb : undefined} label={phase === "listening" ? "Stop listening" : "Talk to Althea"} />

      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {line ? (
          <Animated.View key={line} entering={FadeIn.duration(550)}>
            <GuideLine line={line} compact={keyboardUp} small={compact} />
          </Animated.View>
        ) : null}

        {notice ? (
          <Txt variant="small" c={color.textMuted} style={{ textAlign: "center", marginTop: space.sm }}>
            {notice}
          </Txt>
        ) : null}

        {options.length > 0 && !proposal ? (
          <View style={{ marginTop: space.xxl }}>
            <Divider />
            {options.map((o, i) => (
              <StartingPoint key={o.name} option={o} index={i} disabled={thinking} onPress={() => pick(o)} />
            ))}
          </View>
        ) : null}

        {proposal ? (
          <Animated.View entering={FadeInUp.duration(500)} layout={LinearTransition.springify().damping(24)} style={{ marginTop: space.xxl }}>
            {/* The one thing on this screen that earns a surface: it's what you're agreeing to. */}
            <View style={{ borderRadius: radius.lg, paddingHorizontal: space.xl, paddingVertical: space.xl, backgroundColor: color.surface, borderTopWidth: 2, borderTopColor: ACCENT }}>
              <Txt variant="label" c={color.textMuted}>
                Your first habit
              </Txt>
              <Txt variant="title" style={{ marginTop: space.xs, marginBottom: space.md }}>
                {proposal.name}
              </Txt>
              <Term label="When" text={proposal.anchor} />
              <Term label="On a bad day" text={proposal.tiny} note="This still counts" />
              <Term label="On a good day" text={proposal.full} />
              <Term label="How often" text={`${daysLabel(proposal.daysPerWeek)}, ${WHEN[proposal.timeWindow].toLowerCase()}`} last />
            </View>

            <WorstDay
              tiny={proposal.tiny}
              disabled={thinking}
              onEasy={() => nudge("Easily. I could do a bit more than that.")}
              onYes={() => {
                void Haptics.selectionAsync();
                hush();
                setAgreed(true);
              }}
              onUnsure={() => nudge("Honestly, not on a bad day. Make it smaller.")}
            />
          </Animated.View>
        ) : null}
      </ScrollView>

      <AnswerDock
        phase={phase}
        canListen={canListen}
        partial={listener.partial}
        error={listener.error}
        onSend={(t) => {
          talking.current = false;
          send(t);
        }}
        placeholder={proposal ? "Change anything" : "Or tell her your own idea"}
      />
    </KeyboardAvoidingView>
  );
}

/** One of Althea's three suggestions: what it is, how small it starts, why it's yours. */
function StartingPoint({ option, index, disabled, onPress }: { option: HabitOption; index: number; disabled: boolean; onPress: () => void }) {
  return (
    <Animated.View entering={FadeInDown.delay(150 + index * 120).duration(450)}>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${option.name}. Starts with: ${option.tiny}. ${option.because}`}
        style={({ pressed }) => [{ flexDirection: "row", gap: space.lg, paddingVertical: space.lg }, pressed && { opacity: 0.55 }]}
      >
        <View style={{ width: 2, borderRadius: 1, backgroundColor: tint(ACCENT, 0.7) }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="heading">{option.name}</Txt>
          <Txt variant="body" c={color.text}>
            {option.tiny}
          </Txt>
          <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
            {option.because}
          </Txt>
        </View>
        <Ionicons name="chevron-forward" size={18} color={color.textFaint} style={{ alignSelf: "center" }} />
      </Pressable>
      <Divider />
    </Animated.View>
  );
}

/**
 * The sizing question, asked the way a coach would: about the worst day, not
 * the best one. "Yes" is the agreement, so there's no separate confirm button.
 */
function WorstDay({ tiny, disabled, onEasy, onYes, onUnsure }: { tiny: string; disabled: boolean; onEasy: () => void; onYes: () => void; onUnsure: () => void }) {
  const answers = [
    { key: "yes", label: "Yes, I could", onPress: onYes, strong: true },
    { key: "easy", label: "Easily. I could do more", onPress: onEasy },
    { key: "unsure", label: "Honestly, not sure", onPress: onUnsure },
  ];
  return (
    <View style={{ marginTop: space.xxl }}>
      <Txt variant="heading">On your worst day this week, could you still do this much?</Txt>
      <Txt variant="body" c={color.textMuted} style={{ marginTop: space.xs }}>
        {tiny}
      </Txt>
      <View style={{ marginTop: space.md }}>
        {answers.map((a, i) => (
          <View key={a.key}>
            <Pressable
              onPress={a.onPress}
              disabled={disabled}
              accessibilityRole="button"
              style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", minHeight: 52, opacity: disabled ? 0.5 : 1 }, pressed && { opacity: 0.55 }]}
            >
              <Txt variant={a.strong ? "bodyStrong" : "body"} c={a.strong ? color.text : color.textMuted} style={{ flex: 1 }}>
                {a.label}
              </Txt>
              <Ionicons name={a.strong ? "checkmark-circle" : "chevron-forward"} size={a.strong ? 22 : 18} color={a.strong ? ACCENT : color.textFaint} />
            </Pressable>
            {i < answers.length - 1 ? <Divider /> : null}
          </View>
        ))}
      </View>
    </View>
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

const HOLD_MS = 1600;
const PRINT = 120;
const STROKE = 3;
const R = (PRINT - STROKE) / 2;
const CIRC = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Your thumb on it. The print fills from the bottom in Althea's colour while
 * a ring closes around it, with a heartbeat of haptics on the way. Let go
 * early and it drains away; nothing is promised until the ring meets.
 */
function Thumbprint({ onDone }: { onDone: () => void }) {
  const fill = useSharedValue(0);
  const pop = useSharedValue(1);
  const ticks = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTicks = () => {
    ticks.current.forEach(clearTimeout);
    ticks.current = [];
  };
  useEffect(() => clearTicks, []);

  const complete = () => {
    clearTicks();
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onDone();
  };

  const press = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    ticks.current = [0.33, 0.66].map((t) => setTimeout(() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), HOLD_MS * t));
    fill.value = withTiming(1, { duration: HOLD_MS, easing: Easing.inOut(Easing.quad) }, (finished) => {
      if (!finished) return;
      pop.value = withSequence(withTiming(1.08, { duration: 160 }), withTiming(1, { duration: 220 }));
      runOnJS(complete)();
    });
  };

  const release = () => {
    clearTicks();
    if (fill.value >= 1) return;
    cancelAnimation(fill);
    fill.value = withTiming(0, { duration: 260 });
  };

  const ring = useAnimatedProps(() => ({ strokeDashoffset: CIRC * (1 - fill.value) }));
  const rise = useAnimatedStyle(() => ({ height: 64 * fill.value }));
  const scale = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <Animated.View style={[{ alignItems: "center", gap: space.md }, scale]}>
      <Pressable
        onPressIn={press}
        onPressOut={release}
        accessibilityRole="button"
        accessibilityLabel="Hold to commit"
        accessibilityHint="Press and hold your thumb here for a moment to make the promise"
        onAccessibilityTap={complete}
        style={{ width: PRINT, height: PRINT, alignItems: "center", justifyContent: "center" }}
      >
        <Svg width={PRINT} height={PRINT} style={{ position: "absolute" }}>
          <Circle cx={PRINT / 2} cy={PRINT / 2} r={R} stroke={color.borderStrong} strokeWidth={1} fill={color.surface} />
          <AnimatedCircle
            cx={PRINT / 2}
            cy={PRINT / 2}
            r={R}
            stroke={ACCENT}
            strokeWidth={STROKE}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={`${CIRC} ${CIRC}`}
            animatedProps={ring}
            transform={`rotate(-90 ${PRINT / 2} ${PRINT / 2})`}
          />
        </Svg>
        <View style={{ width: 64, height: 64 }}>
          <Ionicons name="finger-print" size={64} color={color.textFaint} />
          <Animated.View style={[{ position: "absolute", left: 0, right: 0, bottom: 0, overflow: "hidden" }, rise]}>
            <Ionicons name="finger-print" size={64} color={ACCENT} style={{ position: "absolute", bottom: 0 }} />
          </Animated.View>
        </View>
      </Pressable>
      <Txt variant="bodyStrong">Hold to commit</Txt>
      <Txt variant="small" c={color.textFaint}>
        Keep your thumb on it until the ring closes
      </Txt>
    </Animated.View>
  );
}

/** The promise, and what happens after it that a chat window can't do. */
function Commitment({
  name,
  proposal,
  coreWhy,
  identity,
  category,
  submitting,
  onCommit,
}: {
  name: string;
  proposal: HabitProposal;
  coreWhy?: string;
  identity?: string;
  category?: string;
  submitting: boolean;
  onCommit: () => void;
}) {
  const [held, setHeld] = useState(false);

  const promise = `${proposal.anchor}, I'll ${lowerFirst(proposal.tiny)}.`;

  const next = [
    { key: "nudge", text: `We'll nudge you at the moment you chose: “${proposal.anchor}.”` },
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
      </Animated.View>

      {/* Before the promise: where this small thing leads, and why that's believable. */}
      {held ? null : (
        <View style={{ marginTop: space.section }}>
          <HabitStory
            habit={{ ...proposal, category }}
            steps={pathSteps({ tiny: proposal.tiny, name: proposal.name, days: daysLabel(proposal.daysPerWeek).toLowerCase(), identity: identity ? `I'm ${identity}` : null, why: coreWhy })}
            accent={ACCENT}
            delay={400}
          />
        </View>
      )}

      {held ? (
        <Animated.View entering={FadeInUp.duration(500)} style={{ marginTop: space.section }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.sm }}>
            <Ionicons name="finger-print" size={18} color={ACCENT} />
            <Txt variant="label" c={ACCENT}>
              Promised
            </Txt>
          </View>
          <Txt variant="label" c={color.textMuted} style={{ marginTop: space.md, marginBottom: space.xs }}>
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
        <Animated.View entering={FadeInUp.delay(500)} style={{ marginTop: space.section }}>
          <Thumbprint onDone={() => setHeld(true)} />
        </Animated.View>
      )}
    </ScrollView>
  );
}
