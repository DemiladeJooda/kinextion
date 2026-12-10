/**
 * Guides: the room where you talk to them.
 *
 * Not a directory of two bots with a paragraph each. The guides are here, as
 * presences: tap one and they step forward and say something to you about
 * your day, built from what the app already knows (what's left, how you said
 * you're feeling, who you said you want to be). One button starts talking.
 * Underneath, three ways in that are about you, not generic prompts. The
 * small print (what they see, what they're not) is folded away, because it's
 * read once and then gets in the way.
 *
 * Who steps forward first: Kairo if you've said today is rough, otherwise
 * Althea. Either is one tap away.
 */

import { useCallback, useState, type ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { GUIDES, type GuideId } from "@kinextion/ai-core";
import { localHour } from "@kinextion/shared";

import { TAB_BAR_CLEARANCE, Button, Divider, Label, Row, ScreenHeader, Txt } from "../../components/ui";
import { GuideAvatar, YouAvatar, useMe, type Me } from "../../components/Presence";
import { askHref } from "../../components/GuideBrief";
import { moodWord } from "../../components/MoodPicker";
import { useAppState, type Habit } from "../../lib/store";
import { lastActivity, type NotedActivity } from "../../lib/activity";
import { color, guideColor, motion, space } from "../../theme";

const ORDER: GuideId[] = ["altheo", "kairo"];

interface Context {
  me: Me;
  next: Habit | null;
  left: number;
  hasHabits: boolean;
  mood: number | null;
  hour: number;
  /** Something done in a tool lately, not yet logged as a workout. */
  activity: NotedActivity | null;
}

/** Opening on what they just did in a tool, so logging it is one tap. */
function followUp(a: NotedActivity, name: string): { line: string; ways: string[] } | null {
  const said =
    a.tool === "referee"
      ? { line: `${name}you had the Referee out earlier. How was the game? I can log it as a workout.`, log: "Log the game as a workout" }
      : a.tool === "plan"
        ? { line: `${name}you were on “${a.detail ?? a.title}” earlier. How did the session go? Want me to log it?`, log: "Log today's session" }
        : a.tool === "form"
          ? { line: `${name}you were checking your form earlier. Good session? I can log it for you.`, log: "Log my workout" }
          : null;
  if (!said) return null;
  return { line: said.line.charAt(0).toUpperCase() + said.line.slice(1), ways: [said.log, "It was harder than I expected", "Should I rest tomorrow?"] };
}

/** What each guide would say to you right now, and three ways in that fit. */
function invitation(id: GuideId, c: Context): { line: string; ways: string[] } {
  const name = c.me.firstName ? `${c.me.firstName}, ` : "";
  if (id === "altheo") {
    const after = c.activity ? followUp(c.activity, name) : null;
    if (after) return after;
    const line = !c.hasHabits
      ? `${name}let's find one small thing you'd actually keep. Five minutes, out loud.`
      : c.next
        ? `${name}you have ${c.left === 1 ? "one habit" : `${c.left} habits`} left today. Want to make “${c.next.name}” easier to start?`
        : `${name}today's done. Want to set tomorrow up so it's just as easy?`;
    return {
      line: line.charAt(0).toUpperCase() + line.slice(1),
      ways: [
        c.next ? `Help me make “${c.next.name}” easier` : "Help me pick my next habit",
        "Should I train or rest today?",
        c.hour >= 17 ? "Plan tomorrow around my day" : "Fit a 20-minute session into today",
      ],
    };
  }
  const word = moodWord(c.mood);
  const low = c.mood !== null && c.mood <= 4;
  const line = low
    ? `${name}you said today's ${word}. Want to talk about it? No fixing unless you want it.`
    : c.me.identity
      ? `${name}you're ${c.me.identity.replace(/\.$/, "")}. What's blocking that this week?`
      : `${name}how are you, really? Not the quick answer.`;
  return {
    line: line.charAt(0).toUpperCase() + line.slice(1),
    ways: [
      low ? "Today's been hard" : "Something's weighing on me",
      "Why do I keep losing consistency?",
      c.hour >= 18 || c.hour < 5 ? "Help me wind down tonight" : "Help me get my head straight for today",
    ],
  };
}

export default function GuidesScreen() {
  const router = useRouter();
  const me = useMe();
  const { habits, checkIn } = useAppState();

  const due = habits.filter((h) => h.due);
  const open = due.filter((h) => h.todayState === null);
  const mood = checkIn?.mood ?? null;
  const [activity, setActivity] = useState<NotedActivity | null>(null);
  useFocusEffect(
    useCallback(() => {
      void lastActivity().then(setActivity);
    }, [])
  );
  const context: Context = { me, next: open[0] ?? null, left: open.length, hasHabits: habits.length > 0, mood, hour: localHour(), activity };

  const [picked, setPicked] = useState<GuideId | null>(null);
  const selected: GuideId = picked ?? (mood !== null && mood <= 4 ? "kairo" : "altheo");
  const guide = GUIDES[selected];
  const { line, ways } = invitation(selected, context);

  const choose = (id: GuideId) => {
    if (id === selected) return;
    void Haptics.selectionAsync();
    setPicked(id);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.xxl, paddingBottom: TAB_BAR_CLEARANCE }}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader title="Guides" subtitle="Two guides. One memory of you." />

        {/* ── Who's here ─────────────────────────────────────────────── */}
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: space.xxxl, marginTop: space.xxl }}>
          {ORDER.map((id) => {
            const active = id === selected;
            return (
              <Pressable
                key={id}
                onPress={() => choose(id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${GUIDES[id].name}, ${GUIDES[id].role}`}
                style={{ alignItems: "center", gap: space.sm, width: 140 }}
              >
                <View style={{ height: 132, alignItems: "center", justifyContent: "center" }}>
                  <GuideAvatar id={id} size={active ? 80 : 52} present={active} dim={!active} />
                </View>
                <Txt variant={active ? "heading" : "body"} c={active ? color.text : color.textMuted}>
                  {GUIDES[id].name}
                </Txt>
                <View style={{ height: 2, width: 20, borderRadius: 1, backgroundColor: active ? guideColor[id] : "transparent" }} />
              </Pressable>
            );
          })}
        </View>

        {/* ── What they'd say to you now ─────────────────────────────── */}
        <Animated.View key={selected} entering={FadeIn.duration(motion.slow)} style={{ marginTop: space.xxl }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <Txt variant="small" c={color.textMuted} style={{ flex: 1 }}>
              {guide.role}
            </Txt>
            <YouAvatar size={22} portrait={me.portrait} name={me.firstName} />
          </View>
          <Txt variant="title" style={{ marginTop: space.md }}>
            {line}
          </Txt>
          <Button
            label={`Talk to ${guide.name}`}
            icon="mic"
            onPress={() => router.push(`/chat/${selected}` as never)}
            style={{ marginTop: space.xl }}
          />

          <View style={{ marginTop: space.section }}>
            <Label>Or start with</Label>
            <View style={{ marginTop: space.xs }}>
              {ways.map((w, i) => (
                <Animated.View key={w} entering={FadeInDown.delay(80 + i * 60).duration(motion.normal)}>
                  <Way label={w} accent={guideColor[selected]} last={i === ways.length - 1} onPress={() => router.push(askHref(selected, w) as never)} />
                </Animated.View>
              ))}
            </View>
          </View>
        </Animated.View>

        {/* ── The thing a chatbot can't do ───────────────────────────── */}
        <View style={{ marginTop: space.section }}>
          <Divider />
          <Row
            title="Something keeps happening?"
            detail="Work it out together: they look at your days, ask a question or two, suggest one change for a week, and check back."
            leading={<Ionicons name="git-compare-outline" size={20} color={color.pink} />}
            onPress={() => router.push(askHref(selected, "Something keeps happening and I'd like to work out why.") as never)}
          />
          <Fold title="How your guides work">
            <Small title="Not a substitute for care">
              Neither guide is a doctor or a therapist. If something sounds serious, they&apos;ll say so and point you to someone who
              can help.
            </Small>
            <Small title="What they see">
              Your habits, check-ins, connected apps and what you&apos;ve told them, as set in You. Replies are written by Claude, an AI
              model made by Anthropic, which receives the context each reply uses. Nothing you say here is shared with your
              community.
            </Small>
            <Small title="If a reply is wrong or harmful">
              Press and hold it to report it. Someone on the Kinextion team reads every report.
            </Small>
          </Fold>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

/** One way into a conversation: a line on the page in the guide's colour. */
function Way({ label, accent, last, onPress }: { label: string; accent: string; last: boolean; onPress: () => void }) {
  return (
    <View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 54 }, pressed && { opacity: 0.55 }]}
      >
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accent }} />
        <Txt variant="body" style={{ flex: 1 }}>
          {label}
        </Txt>
        <Ionicons name="arrow-forward" size={16} color={color.textFaint} />
      </Pressable>
      {last ? null : <Divider inset={6 + space.md} />}
    </View>
  );
}

function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          setOpen((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={{ flexDirection: "row", alignItems: "center", minHeight: 52 }}
      >
        <Txt variant="body" c={color.textMuted} style={{ flex: 1 }}>
          {title}
        </Txt>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={color.textFaint} />
      </Pressable>
      {open ? (
        <Animated.View entering={FadeIn.duration(motion.fast)} style={{ gap: space.lg, paddingBottom: space.lg }}>
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}

function Small({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.xs }}>
      <Txt variant="label">{title}</Txt>
      <Txt variant="small" c={color.textMuted}>
        {children}
      </Txt>
    </View>
  );
}
