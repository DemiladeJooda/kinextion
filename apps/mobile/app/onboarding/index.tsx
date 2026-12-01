/**
 * Arriving.
 *
 * Four short chapters: say hello, say what's going on, say why it matters,
 * decide what to try. It only asks what it needs to actually help today, and
 * each question says why it's there. Everything else (your days, your home,
 * whether you see a therapist) comes later, one at a time. See GetToKnowCard.
 *
 * Composition (docs/design-system.md, Onboarding: "understood, not
 * processed"): one question per screen, set in the serif, on the page. Answers
 * are rows, not cards. A chapter name instead of a progress bar, because
 * "Why it matters" tells you more than 60%.
 */

import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import {
  FOCUS_AREAS,
  HELP_STYLES,
  OBSTACLE_OPTIONS,
  ROUTINE_OPTIONS,
  habitFromProposal,
  type HabitProposal,
  type HelpStyleId,
} from "@kinextion/shared";

import { BrandMark, Button, Divider, Notice, Txt } from "../../components/ui";
import { JourneyPath } from "../../components/JourneyPath";
import { WhySession, type WhyOutcome } from "../../components/onboarding/WhySession";
import { HabitNegotiation } from "../../components/onboarding/HabitNegotiation";
import { GuideName } from "../../components/onboarding/voice-stage";
import { markOnboardingFinished } from "../../components/GetToKnowCard";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../lib/auth";
import { useAppState } from "../../lib/store";
import { color, font, guideColor, space, type } from "../../theme";

type Screen = "hello" | "name" | "area" | "specific" | "routine" | "obstacles" | "style" | "invite" | "why" | "becoming" | "journey" | "negotiate";

const FLOW: readonly Screen[] = ["hello", "name", "area", "specific", "routine", "obstacles", "style", "invite", "why", "becoming", "journey", "negotiate"];

const CHAPTERS: readonly { title: string; screens: readonly Screen[] }[] = [
  { title: "Hello", screens: ["hello", "name"] },
  { title: "What's going on", screens: ["area", "specific", "routine", "obstacles", "style"] },
  { title: "Why it matters", screens: ["invite", "why", "becoming"] },
  { title: "What you'll try", screens: ["journey", "negotiate"] },
];

const OTHER_ID = "other";

export default function OnboardingScreen() {
  const router = useRouter();
  const api = useApi();
  const { signOut } = useAuth();
  const { addHabits } = useAppState();

  const [index, setIndex] = useState(0);
  const [name, setName] = useState("");
  const [areaId, setAreaId] = useState<string | null>(null);
  const [areaOther, setAreaOther] = useState("");
  const [specifics, setSpecifics] = useState<string[]>([]);
  const [specificOther, setSpecificOther] = useState("");
  const [routine, setRoutine] = useState<string | undefined>();
  const [obstacles, setObstacles] = useState<string[]>([]);
  const [obstacleOther, setObstacleOther] = useState("");
  const [helpStyle, setHelpStyle] = useState<HelpStyleId | undefined>();
  const [why, setWhy] = useState<WhyOutcome>({ ladder: [] });
  const [identity, setIdentity] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const screen = FLOW[index];
  const area = FOCUS_AREAS.find((a) => a.id === areaId) ?? null;
  const areaLabel = area?.label ?? areaOther.trim();
  const firstName = name.trim();

  const allSpecifics = [...specifics, ...(specificOther.trim() ? [specificOther.trim()] : [])];
  const allObstacles = [...obstacles, ...(obstacleOther.trim() ? [obstacleOther.trim()] : [])];

  const go = () => {
    void Haptics.selectionAsync();
    setIndex((i) => Math.min(FLOW.length - 1, i + 1));
  };

  const back = () => {
    void Haptics.selectionAsync();
    if (index > 0) return setIndex((i) => i - 1);
    Alert.alert("Leave setup?", "You'll be signed out. Your account stays, and setup starts again next time you sign in.", [
      { text: "Stay", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => void signOut() },
    ]);
  };

  const toggle = (value: string, set: (fn: (p: string[]) => string[]) => void) => {
    set((p) => (p.includes(value) ? p.filter((x) => x !== value) : [...p, value]));
  };

  const finish = async (proposal: HabitProposal | null, outcome: WhyOutcome = why) => {
    setError(null);
    setSubmitting(true);
    try {
      await api.completeOnboarding({
        displayName: firstName,
        primaryGoals: [areaLabel.slice(0, 60)],
        identityGoal: identity.trim().length >= 3 ? identity.trim() : undefined,
        preferences: helpStyle ? { coachingIntensity: HELP_STYLES.find((s) => s.id === helpStyle)?.intensity } : undefined,
        understanding: {
          area: areaLabel.slice(0, 60),
          specifics: allSpecifics.slice(0, 6),
          routine,
          obstacles: allObstacles.slice(0, 8),
          helpStyle,
          whyLadder: outcome.ladder.slice(0, 8),
          coreWhy: outcome.coreWhy,
        },
      });
      // The profile is saved first, so a failure here never loses onboarding.
      if (proposal) await addHabits([habitFromProposal(proposal, why.coreWhy, area?.category ?? "physical")]).catch(() => {});
      await markOnboardingFinished();
      router.replace("/(tabs)" as never);
      if (outcome.concern) router.push("/chat/kairo" as never);
    } catch {
      setError("Couldn't save that. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const context = { name: firstName, area: areaLabel, specifics: allSpecifics, routine, obstacles: allObstacles };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <Header screen={screen} onBack={back} />

      {screen === "why" ? (
        <WhySession
          {...context}
          onDone={(outcome) => {
            setWhy(outcome);
            // Someone who's just said something frightening isn't asked to plan a habit.
            if (outcome.concern) void finish(null, outcome);
            else go();
          }}
        />
      ) : screen === "negotiate" ? (
        <>
          {error ? (
            <View style={{ paddingHorizontal: space.gutter }}>
              <Notice>{error}</Notice>
            </View>
          ) : null}
          <HabitNegotiation {...context} helpStyle={helpStyle} coreWhy={why.coreWhy} submitting={submitting} onCommit={(p) => void finish(p)} onSkip={() => void finish(null)} />
        </>
      ) : (
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
          <ScrollView
            contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.xxxl, paddingBottom: space.xl, flexGrow: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Animated.View key={screen} entering={FadeIn.duration(360)} style={{ flex: 1 }}>
              {screen === "hello" ? (
                <Hello onNext={go} />
              ) : screen === "name" ? (
                <Question title="First, what should we call you?">
                  <Answer
                    value={name}
                    onChange={setName}
                    placeholder="Your first name"
                    autoCapitalize="words"
                    autoFocus
                    large
                    onSubmit={() => firstName && go()}
                  />
                  <Next onPress={go} disabled={!firstName} />
                </Question>
              ) : screen === "area" ? (
                <Question title={`Good to meet you, ${firstName}. What do you most want help with?`} why="Start with one thing. We'll get to the rest over time.">
                  <Options>
                    {FOCUS_AREAS.map((a, i) => (
                      <Option
                        key={a.id}
                        index={i}
                        label={a.label}
                        selected={areaId === a.id}
                        onPress={() => {
                          setAreaId(a.id);
                          setSpecifics([]);
                          setAreaOther("");
                        }}
                      />
                    ))}
                    <Option
                      index={FOCUS_AREAS.length}
                      label="Something else"
                      selected={areaId === OTHER_ID}
                      last={areaId !== OTHER_ID}
                      onPress={() => {
                        setAreaId(OTHER_ID);
                        setSpecifics([]);
                      }}
                    />
                  </Options>
                  {areaId === OTHER_ID ? <Answer value={areaOther} onChange={setAreaOther} placeholder="What's on your mind?" autoFocus /> : null}
                  <Next onPress={go} disabled={!areaId || (areaId === OTHER_ID && !areaOther.trim())} />
                </Question>
              ) : screen === "specific" ? (
                <Question title={area?.question ?? "Tell me a bit more. What's actually going on?"} why="The same words mean different things to different people. This is how we avoid guessing.">
                  {area ? (
                    <Options>
                      {area.specifics.map((s, i) => (
                        <Option key={s} index={i} multi label={s} selected={specifics.includes(s)} onPress={() => toggle(s, setSpecifics)} />
                      ))}
                    </Options>
                  ) : null}
                  <Answer value={specificOther} onChange={setSpecificOther} placeholder={area ? "Or say it your way" : "In your own words"} multiline />
                  <Next onPress={go} disabled={allSpecifics.length === 0} />
                </Question>
              ) : screen === "routine" ? (
                <Question title="Do you already have something you do for this?" why="So we build on what you've got, and don't start you over.">
                  <Options>
                    {ROUTINE_OPTIONS.map((r, i) => (
                      <Option key={r} index={i} label={r} selected={routine === r} last={i === ROUTINE_OPTIONS.length - 1} onPress={() => setRoutine(r)} />
                    ))}
                  </Options>
                  <Next onPress={go} disabled={!routine} />
                </Question>
              ) : screen === "obstacles" ? (
                <Question title="What's usually gotten in the way?" why="Your plan should be built around this. Pick as many as are true.">
                  <Options>
                    {OBSTACLE_OPTIONS.map((o, i) => (
                      <Option key={o} index={i} multi label={o} selected={obstacles.includes(o)} onPress={() => toggle(o, setObstacles)} />
                    ))}
                  </Options>
                  <Answer value={obstacleOther} onChange={setObstacleOther} placeholder="Something else" />
                  <Next onPress={go} disabled={allObstacles.length === 0} />
                </Question>
              ) : screen === "style" ? (
                <Question title="When it gets hard, what actually helps you?" why="This is how your guides will talk to you. You can change it any time.">
                  <Options>
                    {HELP_STYLES.map((s, i) => (
                      <Option key={s.id} index={i} label={s.label} note={s.note} selected={helpStyle === s.id} last={i === HELP_STYLES.length - 1} onPress={() => setHelpStyle(s.id)} />
                    ))}
                  </Options>
                  <Next onPress={go} disabled={!helpStyle} />
                </Question>
              ) : screen === "invite" ? (
                <Invite name={firstName} area={areaLabel} onNext={go} />
              ) : screen === "becoming" ? (
                <Becoming coreWhy={why.coreWhy} identity={identity} onChange={setIdentity} onNext={go} />
              ) : (
                <Question title="This won't be a straight line." why="Everyone's way there looks different. Up and down is how it normally goes.">
                  <JourneyPath />
                  <Next onPress={go} label="What should I try?" />
                </Question>
              )}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

/** Back, and which chapter you're in. Words rather than a bar. */
function Header({ screen, onBack }: { screen: Screen; onBack: () => void }) {
  const chapter = CHAPTERS.findIndex((c) => c.screens.includes(screen));

  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.lg, paddingTop: space.sm, minHeight: 44 }}>
      <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => [{ width: 32 }, pressed && { opacity: 0.5 }]}>
        <Ionicons name="chevron-back" size={24} color={color.text} />
      </Pressable>
      <View style={{ flex: 1, alignItems: "center" }} accessible accessibilityLabel={`Chapter ${chapter + 1} of ${CHAPTERS.length}: ${CHAPTERS[chapter].title}`}>
        <Animated.View key={chapter} entering={FadeIn.duration(400)}>
          <Txt variant="label" c={color.text}>
            {CHAPTERS[chapter].title}
          </Txt>
        </Animated.View>
        <Txt variant="small" c={color.textFaint}>
          {chapter + 1} of {CHAPTERS.length}
        </Txt>
      </View>
      <View style={{ width: 32 }} />
    </View>
  );
}

function Hello({ onNext }: { onNext: () => void }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Animated.View entering={FadeIn.duration(900)}>
          <BrandMark size={56} />
        </Animated.View>
        <Animated.View entering={FadeIn.delay(250).duration(700)} style={{ marginTop: space.xxl }}>
          <Txt variant="display">Hi. We're really glad you're here.</Txt>
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(650).duration(600)} style={{ marginTop: space.xl, gap: space.md }}>
          <Txt variant="body" c={color.textMuted}>
            Take a few minutes to tell us what's going on, so your guides don't start from zero.
          </Txt>
          <Txt variant="body" c={color.textMuted}>
            No right answers. Change anything later.
          </Txt>
        </Animated.View>
      </View>
      <Animated.View entering={FadeIn.delay(1100)} style={{ paddingTop: space.xxl }}>
        <Button label="Let's start" onPress={onNext} />
      </Animated.View>
    </View>
  );
}

function Invite({ name, area, onNext }: { name: string; area: string; onNext: () => void }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <GuideName name="Kairo" accent={guideColor.kairo} />
        <Txt variant="display" style={{ marginTop: space.lg }}>
          {name ? `${name}, before` : "Before"} we plan anything, I'd love to know what's underneath this.
        </Txt>
        <Txt variant="body" c={color.textMuted} style={{ marginTop: space.xl }}>
          Plans fall apart. The reason you want "{area.toLowerCase()}" is what keeps you going when they do. A few questions, about three minutes.
        </Txt>
        <Txt variant="small" c={color.textFaint} style={{ marginTop: space.lg }}>
          It's easier out loud, if you're somewhere you can talk. Typing works too.
        </Txt>
      </View>
      <View style={{ paddingTop: space.xxl }}>
        <Button label="I'm ready" onPress={onNext} />
      </View>
    </View>
  );
}

function Becoming({ coreWhy, identity, onChange, onNext }: { coreWhy?: string; identity: string; onChange: (v: string) => void; onNext: () => void }) {
  return (
    <Question title="So, who do you want to become?" why="Your habits and your progress will be told in these words. Skip it if nothing comes yet.">
      {coreWhy ? (
        <View style={{ borderLeftWidth: 2, borderLeftColor: guideColor.kairo, paddingLeft: space.lg, marginBottom: space.xxl }}>
          <Txt variant="small" c={color.textMuted}>
            What you told Kairo
          </Txt>
          <Txt variant="body" style={{ fontFamily: font.serifItalic, fontSize: 19, lineHeight: 26, marginTop: space.xs }}>
            {coreWhy}
          </Txt>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "baseline", borderBottomWidth: 1, borderBottomColor: identity ? color.borderStrong : color.border }}>
        <Txt variant="title" c={color.textMuted}>
          I'm{" "}
        </Txt>
        <TextInput
          value={identity}
          onChangeText={onChange}
          placeholder="someone who shows up for my kids"
          placeholderTextColor={color.textFaint}
          selectionColor={color.text}
          autoCapitalize="none"
          autoCorrect
          spellCheck
          autoFocus
          multiline
          maxLength={120}
          accessibilityLabel="Who you want to become"
          style={[type.title, { flex: 1, paddingVertical: space.md, color: color.text }]}
        />
      </View>
      <Next onPress={onNext} label={identity.trim() ? "Continue" : "Skip for now"} variant={identity.trim() ? "primary" : "secondary"} />
    </Question>
  );
}

function Question({ title, why, children }: { title: string; why?: string; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1 }}>
      {/* Short questions get the display size; long ones step down so they never run to five lines. */}
      <Txt variant={title.length <= 56 ? "display" : "title"} accessibilityRole="header">
        {title}
      </Txt>
      {why ? (
        <Txt variant="body" c={color.textMuted} style={{ marginTop: space.md }}>
          {why}
        </Txt>
      ) : null}
      <View style={{ marginTop: space.xxxl, flex: 1 }}>{children}</View>
    </View>
  );
}

function Next({ onPress, disabled, label = "Continue", variant = "primary" }: { onPress: () => void; disabled?: boolean; label?: string; variant?: "primary" | "secondary" }) {
  return (
    <View style={{ marginTop: "auto", paddingTop: space.xxxl }}>
      <Button label={label} variant={variant} onPress={onPress} disabled={disabled} />
    </View>
  );
}

/** A list of answers on the page, divided by hairlines. */
function Options({ children }: { children: React.ReactNode }) {
  return (
    <View>
      <Divider />
      {children}
    </View>
  );
}

function Option({
  index,
  label,
  note,
  selected,
  multi,
  last,
  onPress,
}: {
  index: number;
  label: string;
  note?: string;
  selected: boolean;
  multi?: boolean;
  /** Skip the hairline under the final row when nothing follows it. */
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Animated.View entering={FadeIn.duration(320).delay(80 + index * 40)}>
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        accessibilityRole={multi ? "checkbox" : "radio"}
        accessibilityState={multi ? { checked: selected } : { selected }}
        accessibilityLabel={note ? `${label}. ${note}` : label}
        style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.lg, paddingVertical: space.lg, minHeight: 56 }, pressed && { opacity: 0.55 }]}
      >
        <View style={{ flex: 1 }}>
          <Txt variant={selected ? "bodyStrong" : "body"} c={selected ? color.text : color.textMuted}>
            {label}
          </Txt>
          {note ? (
            <Txt variant="small" c={color.textFaint} style={{ marginTop: 2 }}>
              {note}
            </Txt>
          ) : null}
        </View>
        <Mark selected={selected} multi={multi} />
      </Pressable>
      {last ? null : <Divider />}
    </Animated.View>
  );
}

/** Radio or checkbox, drawn in ivory. Selection is a fill, not a colour. */
function Mark({ selected, multi }: { selected: boolean; multi?: boolean }) {
  const shape = { width: 22, height: 22, borderRadius: multi ? 6 : 11, alignItems: "center" as const, justifyContent: "center" as const };
  return selected ? (
    <View style={[shape, { backgroundColor: color.ink }]}>
      <Ionicons name="checkmark" size={15} color={color.onInk} />
    </View>
  ) : (
    <View style={[shape, { borderWidth: 1.5, borderColor: color.borderStrong }]} />
  );
}

/** A written answer: on the page, a hairline underneath, no box. */
function Answer({
  value,
  onChange,
  placeholder,
  autoFocus,
  autoCapitalize = "sentences",
  multiline,
  large,
  onSubmit,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  autoCapitalize?: "words" | "sentences";
  multiline?: boolean;
  /** The serif, for a single answer that is the whole screen (a name). */
  large?: boolean;
  onSubmit?: () => void;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={color.textFaint}
      selectionColor={color.text}
      autoFocus={autoFocus}
      autoCapitalize={autoCapitalize}
      autoCorrect={!large}
      spellCheck={!large}
      multiline={multiline}
      maxLength={120}
      returnKeyType={multiline ? "default" : "done"}
      onSubmitEditing={onSubmit}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      accessibilityLabel={placeholder}
      style={[
        large ? type.title : type.body,
        {
          color: color.text,
          paddingVertical: space.md,
          marginTop: large ? 0 : space.lg,
          borderBottomWidth: 1,
          borderBottomColor: focused || value ? color.borderStrong : color.border,
        },
      ]}
    />
  );
}
