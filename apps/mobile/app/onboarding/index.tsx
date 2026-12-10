/**
 * Arriving.
 *
 * Four short chapters: say hello, say what you want to improve, say why it
 * matters, decide what to try. It only asks what it needs to actually help
 * today, and each question says why it's there. Everything else (your days,
 * your home, whether you see a therapist) comes later, one at a time. See
 * GetToKnowCard.
 *
 * Priming: the first real question is about what you'd like to get better,
 * not what's wrong. People who start by naming where they're headed arrive at
 * the plan with energy instead of a list of problems. The questions after it
 * still find out what's in the way, but they ask it as "where are you
 * starting from", so nobody feels behind before they've begun.
 *
 * Composition (docs/design-system.md, Onboarding: "understood, not
 * processed"): one question per screen, set in the serif, on the page. A
 * chapter name with a thin bar under it that moves on every screen, and Back
 * is always there.
 */

import { useEffect, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import Animated, { Easing, FadeIn, FadeInDown, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import {
  FOCUS_AREAS,
  GOAL_MAX,
  INVOLVEMENT_LEVELS,
  NO_COMPARISON,
  OBSTACLE_OPTIONS,
  ROUTINE_OPTIONS,
  SPECIFICS_MAX,
  habitFromProposal,
  sessionContext,
  type FocusArea,
  type HabitProposal,
  type HelpStyleId,
  type InvolvementId,
  type NegotiateTurnResult,
} from "@kinextion/shared";

import { BrandMark, Button, Divider, Notice, Txt } from "../../components/ui";
import { JourneyPath } from "../../components/JourneyPath";
import { WhySession, type WhyOutcome } from "../../components/onboarding/WhySession";
import { HabitNegotiation } from "../../components/onboarding/HabitNegotiation";
import { GuideName } from "../../components/onboarding/voice-stage";
import { markOnboardingFinished } from "../../components/GetToKnowCard";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../lib/auth";
import { clearDraft, loadDraft, saveDraft } from "../../lib/onboarding-draft";
import { useAppState } from "../../lib/store";
import { categoryColor, color, font, guideColor, motion, radius, space, tint, type } from "../../theme";

type Screen = "hello" | "name" | "area" | "first" | "specific" | "routine" | "obstacles" | "style" | "invite" | "why" | "becoming" | "journey" | "negotiate";

const FLOW: readonly Screen[] = ["hello", "name", "area", "first", "specific", "routine", "obstacles", "style", "invite", "why", "becoming", "journey", "negotiate"];

const CHAPTERS: readonly { title: string; screens: readonly Screen[] }[] = [
  { title: "Hello", screens: ["hello", "name"] },
  { title: "What you want", screens: ["area", "first", "specific", "routine", "obstacles", "style"] },
  { title: "Why it matters", screens: ["invite", "why", "becoming"] },
  { title: "Your first habit", screens: ["journey", "negotiate"] },
];

/** The key for "what they wrote themselves", alongside the area ids. */
const OWN = "own";

/** Everything answered so far, kept on the phone until setup finishes. */
interface Answers {
  screen: Screen;
  name: string;
  areaIds: string[];
  own: string;
  chosenFirst: string | null;
  specifics: string[];
  specificOther: string;
  routine?: string;
  obstacles: string[];
  obstacleOther: string;
  /** Kept for drafts saved before the involvement question replaced it. */
  helpStyle?: HelpStyleId;
  involvement?: InvolvementId;
  helpOwn: string;
  why: WhyOutcome;
  identity: string;
  agreedAt: string | null;
}

/** Picks setup back up where it stopped, if it stopped. */
export default function OnboardingScreen() {
  const { userId } = useAuth();
  const [draft, setDraft] = useState<Answers | null | undefined>();

  useEffect(() => {
    if (!userId) return;
    let live = true;
    void loadDraft<Answers>(userId).then((d) => live && setDraft(d));
    return () => {
      live = false;
    };
  }, [userId]);

  if (!userId || draft === undefined) return <View style={{ flex: 1, backgroundColor: color.bg }} />;
  return <Setup key={userId} userId={userId} draft={draft} />;
}

function Setup({ userId, draft }: { userId: string; draft: Answers | null }) {
  const router = useRouter();
  const api = useApi();
  const { signOut } = useAuth();
  const { addHabits } = useAppState();

  const [index, setIndex] = useState(() => {
    if (!draft) return 0;
    const goalCount = draft.areaIds.length + (draft.own.trim() ? 1 : 0);
    return Math.max(0, (goalCount > 1 ? FLOW : FLOW.filter((s) => s !== "first")).indexOf(draft.screen));
  });
  const [name, setName] = useState(draft?.name ?? "");
  const [areaIds, setAreaIds] = useState<string[]>(draft?.areaIds ?? []);
  const [own, setOwn] = useState(draft?.own ?? "");
  const [chosenFirst, setChosenFirst] = useState<string | null>(draft?.chosenFirst ?? null);
  const [specifics, setSpecifics] = useState<string[]>(draft?.specifics ?? []);
  const [specificOther, setSpecificOther] = useState(draft?.specificOther ?? "");
  const [routine, setRoutine] = useState<string | undefined>(draft?.routine);
  const [obstacles, setObstacles] = useState<string[]>(draft?.obstacles ?? []);
  const [obstacleOther, setObstacleOther] = useState(draft?.obstacleOther ?? "");
  const helpStyle = draft?.helpStyle;
  const [involvement, setInvolvement] = useState<InvolvementId | undefined>(draft?.involvement);
  const [helpOwn, setHelpOwn] = useState(draft?.helpOwn ?? "");
  const [why, setWhy] = useState<WhyOutcome>(draft?.why ?? { ladder: [] });
  const [identity, setIdentity] = useState(draft?.identity ?? "");
  const [agreedAt, setAgreedAt] = useState<string | null>(draft?.agreedAt ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Everything they'd like to improve, in the order they chose it, with their own words last.
  const goalKeys = [...areaIds, ...(own.trim() ? [OWN] : [])];
  const labelFor = (key: string) => (key === OWN ? own.trim() : (FOCUS_AREAS.find((a) => a.id === key)?.label ?? key));
  // One goal needs no "which first?"; with more, they pick.
  const firstKey = goalKeys.length === 1 ? goalKeys[0] : chosenFirst && goalKeys.includes(chosenFirst) ? chosenFirst : null;
  const flow = goalKeys.length > 1 ? FLOW : FLOW.filter((s) => s !== "first");

  const screen = flow[Math.min(index, flow.length - 1)];
  const area = FOCUS_AREAS.find((a) => a.id === firstKey) ?? null;
  const areaLabel = firstKey ? labelFor(firstKey) : "";
  const firstName = name.trim();

  // A different first goal asks a different follow-up, so its answers start fresh.
  const askedAbout = useRef(firstKey);
  useEffect(() => {
    if (askedAbout.current === firstKey) return;
    askedAbout.current = firstKey;
    setSpecifics([]);
    setSpecificOther("");
  }, [firstKey]);

  // Saved as each screen is finished; "hello" has nothing in it yet.
  const finished = useRef(false);
  useEffect(() => {
    if (screen === "hello" || finished.current) return;
    void saveDraft<Answers>(userId, { screen, name, areaIds, own, chosenFirst, specifics, specificOther, routine, obstacles, obstacleOther, helpStyle, involvement, helpOwn, why, identity, agreedAt });
    // The answers on a screen are settled by the time it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen, userId]);

  const allSpecifics = [...specifics, ...(specificOther.trim() ? [specificOther.trim()] : [])];
  const allObstacles = [...obstacles, ...(obstacleOther.trim() ? [obstacleOther.trim()] : [])];
  const goals = firstKey ? [firstKey, ...goalKeys.filter((k) => k !== firstKey)].map(labelFor) : goalKeys.map(labelFor);

  const go = () => {
    void Haptics.selectionAsync();
    setIndex((i) => Math.min(flow.length - 1, i + 1));
  };

  const back = () => {
    void Haptics.selectionAsync();
    if (index > 0) return setIndex((i) => i - 1);
    Alert.alert("Leave setup?", "You'll be signed out. Your account stays, and setup is waiting next time you sign in.", [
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
    const becoming = identity.trim();
    const level = INVOLVEMENT_LEVELS.find((l) => l.id === involvement);
    try {
      await api.completeOnboarding({
        displayName: firstName,
        primaryGoals: goals.map((g) => g.slice(0, GOAL_MAX)).slice(0, 5),
        identityGoal: becoming.length >= 3 ? `someone who ${becoming}` : undefined,
        preferences: {
          ...(level ? { involvement: level.id, coachingIntensity: level.intensity, supportTools: level.supportTools, calendarDetail: level.calendarDetail } : {}),
          ...(agreedAt ? { aiConsentAt: agreedAt } : {}),
        },
        understanding: {
          area: areaLabel.slice(0, GOAL_MAX),
          specifics: allSpecifics.slice(0, SPECIFICS_MAX),
          routine,
          obstacles: allObstacles.slice(0, 8),
          helpStyle,
          helpStyleOwn: helpOwn.trim() || undefined,
          involvement,
          whyLadder: outcome.ladder.slice(0, 8),
          coreWhy: outcome.coreWhy,
        },
      });
      finished.current = true;
      await clearDraft();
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

  // Althea starts thinking while they read the journey, so she's ready when
  // they reach her. If it fails, her own screen asks again.
  const [opening, setOpening] = useState<Promise<NegotiateTurnResult | null> | undefined>();
  useEffect(() => {
    if (screen !== "journey") return;
    const own = helpOwn.trim();
    setOpening(api.negotiateTurn({ ...sessionContext({ ...context, turns: [] }), helpStyle, ...(own ? { helpStyleOwn: own } : {}), ...(involvement ? { involvement } : {}), coreWhy: why.coreWhy, said: why.said }).catch(() => null));
    // Once each time they arrive; every answer it needs is already in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }}>
      <Header flow={flow} index={index} onBack={back} />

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
          <HabitNegotiation {...context} helpStyle={helpStyle} helpStyleOwn={helpOwn.trim() || undefined} involvement={involvement} coreWhy={why.coreWhy} said={why.said} identity={identity.trim().length >= 3 ? `someone who ${identity.trim()}` : undefined} category={area?.category} opening={opening} submitting={submitting} onCommit={(p) => void finish(p)} onSkip={() => void finish(null)} />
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
                <Question title={`Lovely to meet you, ${firstName}. What would you like to work on?`} why="Say it your way, pick from these, or both. As many as you like.">
                  <Answer value={own} onChange={setOwn} placeholder="In your own words" multiline />
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.xl }}>
                    {FOCUS_AREAS.map((a, i) => (
                      <GoalChip key={a.id} index={i} area={a} selected={areaIds.includes(a.id)} onPress={() => toggle(a.id, setAreaIds)} />
                    ))}
                  </View>
                  <Next onPress={go} disabled={goalKeys.length === 0} />
                </Question>
              ) : screen === "first" ? (
                <Question title="Which one shall we start with?" why="One at a time is how things stick. The rest are saved, and your guides will come back to them.">
                  <Options>
                    {goalKeys.map((k, i) => (
                      <Option key={k} index={i} label={labelFor(k)} selected={firstKey === k} last={i === goalKeys.length - 1} onPress={() => setChosenFirst(k)} />
                    ))}
                  </Options>
                  <Next onPress={go} disabled={!firstKey} />
                </Question>
              ) : screen === "specific" ? (
                <Question title={area?.question ?? "What would better look like for you?"} why="The same words mean different things to different people. This is how we avoid guessing.">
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
                <Question title="Where are you starting from?" why="So we build on what's already working, instead of starting you over.">
                  <Options>
                    {ROUTINE_OPTIONS.map((r, i) => (
                      <Option key={r} index={i} label={r} selected={routine === r} last={i === ROUTINE_OPTIONS.length - 1} onPress={() => setRoutine(r)} />
                    ))}
                  </Options>
                  <Next onPress={go} disabled={!routine} />
                </Question>
              ) : screen === "obstacles" ? (
                <Question title="What are some current blockers in your day-to-day?" why="Your plan gets built around these. Pick as many as are true.">
                  <Options>
                    {OBSTACLE_OPTIONS.map((o, i) => (
                      <Option key={o} index={i} multi label={o} selected={obstacles.includes(o)} onPress={() => toggle(o, setObstacles)} />
                    ))}
                  </Options>
                  <Answer value={obstacleOther} onChange={setObstacleOther} placeholder="Something else" />
                  <Next onPress={go} disabled={allObstacles.length === 0} />
                </Question>
              ) : screen === "style" ? (
                <Question title="How can we help you best?" why="The more your guides can see, the more they can do for you. Pick how far you'd like them to go. You can change it any time.">
                  <Options>
                    {INVOLVEMENT_LEVELS.map((l, i) => (
                      <Option key={l.id} index={i} label={l.label} note={l.note} selected={involvement === l.id} last={i === INVOLVEMENT_LEVELS.length - 1} onPress={() => setInvolvement(l.id)} />
                    ))}
                  </Options>
                  <Txt variant="small" c={color.textFaint} style={{ marginTop: space.lg }}>
                    We ask for each permission only when it&apos;s needed, and you can say no. iPhone never lets any app see your browsing or what you do inside other apps, so we never will. Screen Time limits you choose are as far as it goes.
                  </Txt>
                  <Answer value={helpOwn} onChange={setHelpOwn} placeholder="Anything else? Like “push me, but not before 9am”" multiline maxLength={160} />
                  <Next onPress={go} disabled={!involvement} />
                </Question>
              ) : screen === "invite" ? (
                <Invite
                  name={firstName}
                  onNext={() => {
                    setAgreedAt(new Date().toISOString());
                    go();
                  }}
                />
              ) : screen === "becoming" ? (
                <Becoming area={area} coreWhy={why.coreWhy} identity={identity} onChange={setIdentity} onNext={go} />
              ) : (
                <Question title="This won't be a straight line." why={`Up and down is how it normally goes. ${NO_COMPARISON}`}>
                  <JourneyPath />
                  <Next onPress={go} label="Find my first habit" />
                </Question>
              )}
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

/**
 * Back, the chapter's name, and a quiet bar underneath: one segment per
 * chapter, filling a little on every screen, so it moves whenever you do.
 */
function Header({ flow, index, onBack }: { flow: readonly Screen[]; index: number; onBack: () => void }) {
  const screen = flow[Math.min(index, flow.length - 1)];
  const chapter = CHAPTERS.findIndex((c) => c.screens.includes(screen));
  const fills = CHAPTERS.map((c, ci) => {
    if (ci < chapter) return 1;
    if (ci > chapter) return 0;
    const mine = flow.filter((s) => c.screens.includes(s));
    return (mine.indexOf(screen) + 1) / mine.length;
  });
  const first = index === 0;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space.lg, paddingTop: space.sm, minHeight: 44 }}>
      <Pressable
        onPress={onBack}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={first ? "Leave setup" : "Back"}
        style={({ pressed }) => [{ width: 72, flexDirection: "row", alignItems: "center" }, pressed && { opacity: 0.5 }]}
      >
        <Ionicons name="chevron-back" size={22} color={color.text} />
        {first ? null : (
          <Txt variant="body" c={color.text}>
            Back
          </Txt>
        )}
      </Pressable>
      <View
        style={{ flex: 1, alignItems: "center", gap: space.sm }}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${CHAPTERS[chapter].title}, part ${chapter + 1} of ${CHAPTERS.length}`}
      >
        <Animated.View key={chapter} entering={FadeIn.duration(400)}>
          <Txt variant="label" c={color.text}>
            {CHAPTERS[chapter].title}
          </Txt>
        </Animated.View>
        <View style={{ flexDirection: "row", gap: space.xs, width: "100%", maxWidth: 180 }}>
          {fills.map((f, i) => (
            <Segment key={CHAPTERS[i].title} fill={f} />
          ))}
        </View>
      </View>
      <View style={{ width: 72 }} />
    </View>
  );
}

/** One chapter's share of the bar. The fill eases to its new length. */
function Segment({ fill }: { fill: number }) {
  const progress = useSharedValue(fill);
  useEffect(() => {
    progress.value = withTiming(fill, { duration: motion.slow, easing: Easing.out(Easing.cubic) });
  }, [fill, progress]);
  const style = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View style={{ flex: 1, height: 3, borderRadius: radius.pill, backgroundColor: color.border, overflow: "hidden" }}>
      <Animated.View style={[{ height: "100%", borderRadius: radius.pill, backgroundColor: tint(color.ink, 0.75) }, style]} />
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
            Take a few minutes to tell us what you'd like to get better, so your guides don't start from zero.
          </Txt>
          <Txt variant="body" c={color.textMuted}>
            No right answers. Go back or change anything later.
          </Txt>
        </Animated.View>
      </View>
      <Animated.View entering={FadeIn.delay(1100)} style={{ paddingTop: space.xxl }}>
        <Button label="Let's start" onPress={onNext} />
      </Animated.View>
    </View>
  );
}

/**
 * Something to aim for, as a pill you can tap. Its part of life shows as a
 * dot, and fills the pill once it's chosen: the first colour in the app means
 * something you want.
 */
function GoalChip({ area, index, selected, onPress }: { area: FocusArea; index: number; selected: boolean; onPress: () => void }) {
  const accent = categoryColor[area.category];
  return (
    <Animated.View entering={FadeIn.duration(320).delay(80 + index * 40)}>
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          onPress();
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={area.label}
        style={({ pressed }) => [
          {
            flexDirection: "row",
            alignItems: "center",
            gap: space.sm,
            minHeight: 44,
            paddingHorizontal: space.lg,
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: selected ? accent : color.borderStrong,
            backgroundColor: selected ? tint(accent, 0.16) : "transparent",
          },
          pressed && { opacity: 0.6 },
        ]}
      >
        {selected ? <Ionicons name="checkmark" size={15} color={accent} /> : <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: accent }} />}
        <Txt variant="body" c={selected ? color.text : color.textMuted}>
          {area.label}
        </Txt>
      </Pressable>
    </Animated.View>
  );
}

/** Kairo says why the next few minutes are worth it, and what happens to the answers. */
function Invite({ name, onNext }: { name: string; onNext: () => void }) {
  const uses = [
    "Plans slip for everyone. When yours does, we'll remind you why you started, in your own words.",
    "Your first habit gets shaped around it, so it fits the reason, not just the goal.",
    "Nobody in your community ever sees it.",
  ];
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: "center" }}>
        <GuideName name="Kairo, one of your two guides" accent={guideColor.kairo} />
        <Txt variant="display" style={{ marginTop: space.lg }}>
          {name ? `${name}, before` : "Before"} we plan anything, I'd love to know what's underneath this.
        </Txt>
        <View style={{ marginTop: space.xxl, gap: space.lg }}>
          {uses.map((u, i) => (
            <Animated.View key={u} entering={FadeInDown.delay(300 + i * 160).duration(500)} style={{ flexDirection: "row", gap: space.md }}>
              <View style={{ width: 2, alignSelf: "stretch", borderRadius: 1, backgroundColor: tint(guideColor.kairo, 0.6) }} />
              <Txt variant="body" c={color.textMuted} style={{ flex: 1 }}>
                {u}
              </Txt>
            </Animated.View>
          ))}
        </View>
        <Txt variant="small" c={color.textFaint} style={{ marginTop: space.xl }}>
          About three minutes. Easier out loud, if you can talk where you are. Typing works too.
        </Txt>
      </View>
      <View style={{ paddingTop: space.xxl, gap: space.lg }}>
        {/* Asked plainly, before anything is sent: Apple 5.1.2 wants who gets what, and a yes. */}
        <Txt variant="small" c={color.textMuted}>
          Kairo and Althea are AI. What you tell them, your habits and check-ins, and any health or calendar data you connect go to Anthropic to write their
          replies. If a natural voice is on, replies go to OpenAI or ElevenLabs to be read aloud. None of it is for ads.
        </Txt>
        <Button label="I agree, let's talk" onPress={onNext} />
      </View>
    </View>
  );
}

/**
 * Who they'll be when this is working. Asked as a picture of the future, in
 * Kairo's voice, straight after their why, with a few ways to finish the
 * sentence for when the words don't come.
 */
function Becoming({
  area,
  coreWhy,
  identity,
  onChange,
  onNext,
}: {
  area: FocusArea | null;
  coreWhy?: string;
  identity: string;
  onChange: (v: string) => void;
  onNext: () => void;
}) {
  const starters = area?.becoming ?? ["looks after myself", "keeps promises to myself", "comes back after a bad day"];
  return (
    <View style={{ flex: 1 }}>
      <GuideName name="Kairo" accent={guideColor.kairo} />
      <View style={{ marginTop: space.lg, flex: 1 }}>
        <Question title="Picture a few months from now, and this is working. How would you describe yourself?" why="Your guides will measure progress against this, not against streaks.">
          {coreWhy ? (
            <View style={{ borderLeftWidth: 2, borderLeftColor: guideColor.kairo, paddingLeft: space.lg, marginBottom: space.xxl }}>
              <Txt variant="small" c={color.textMuted}>
                Your reason
              </Txt>
              <Txt variant="body" style={{ fontFamily: font.serifItalic, fontSize: 19, lineHeight: 26, marginTop: space.xs }}>
                {coreWhy}
              </Txt>
            </View>
          ) : null}
          <Txt variant="title" c={color.textMuted}>
            I&apos;m someone who
          </Txt>
          <TextInput
            value={identity}
            onChangeText={onChange}
            placeholder={`${starters[0]}…`}
            placeholderTextColor={color.textFaint}
            selectionColor={color.text}
            autoCapitalize="none"
            autoCorrect
            spellCheck
            multiline
            maxLength={110}
            accessibilityLabel="I'm someone who"
            style={[type.title, { paddingVertical: space.sm, color: color.text, borderBottomWidth: 1, borderBottomColor: identity ? color.borderStrong : color.border }]}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.lg }}>
            {starters.map((s) => (
              <Pressable
                key={s}
                onPress={() => {
                  void Haptics.selectionAsync();
                  onChange(s);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Use: ${s}`}
                style={({ pressed }) => [
                  { paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: identity === s ? tint(guideColor.kairo, 0.18) : color.surfaceAlt },
                  pressed && { opacity: 0.6 },
                ]}
              >
                <Txt variant="small" c={identity === s ? color.text : color.textMuted}>
                  {s}
                </Txt>
              </Pressable>
            ))}
          </View>
          <Next onPress={onNext} label={identity.trim() ? "That's me" : "Skip for now"} variant={identity.trim() ? "primary" : "secondary"} />
        </Question>
      </View>
    </View>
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
  maxLength = 120,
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
  maxLength?: number;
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
      maxLength={maxLength}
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
