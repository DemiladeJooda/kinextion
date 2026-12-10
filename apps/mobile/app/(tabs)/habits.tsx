/**
 * Today — the screen the app opens on.
 *
 * One job: answer "what now?" within five seconds, then get out of the way.
 *
 *   The day      One serif sentence that says where the day stands ("Two
 *                things left today."), and a hairline that fills.
 *   Next         The single focal point: the next habit, large, with one
 *                primary action. Everything else on the screen is quieter.
 *   Also today   The rest of the list as rows on the page, not cards, plus
 *                "How are you feeling?" and an optional workout.
 *   One question At most one thing that needs an answer: a missed habit, a
 *                "better, same or worse?", a weekly check.
 *   For you      Reading, not doing. At most one note from the coach loop,
 *                what's being worked out, today's one thing, and numbers.
 *
 * The previous version stacked up to twelve tinted cards of identical shape
 * under "For you", each with an icon, a bold title and a link. Every block
 * asked to be read, and none of them was more important than another. Now the
 * coach notes go through a priority order and only the first one shows.
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";

import Svg, { Circle } from "react-native-svg";
import { GetToKnowCard } from "../../components/GetToKnowCard";
import { GuideBrief } from "../../components/GuideBrief";
import { YouAvatar, useMe } from "../../components/Presence";
import { YourNumbers } from "../../components/YourNumbers";
import { AmountSheet } from "../../components/AmountSheet";
import { MoodPicker, moodWord } from "../../components/MoodPicker";
import { CheckBack, OngoingRow, useInvestigations } from "../../components/WorkingItOut";
import type { RemoteAway } from "../../services";
import { useAutoSync } from "../../lib/auto-sync";
import {
  TAB_BAR_CLEARANCE,
  Button,
  Divider,
  Label,
  Row,
  Sheet,
  Skeleton,
  TextLink,
  Txt,
} from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import {
  addDays,
  localHour,
  orderForToday,
  plannedReminders,
  shouldOfferToFade,
  today,
  identityAfterWin,
  identityHeadline,
  isDueOn,
  describeAmount,
  reviewWindow,
  weekInReview,
  type ReminderHabit,
} from "@kinextion/shared";
import { canAskForNotifications, syncHabitReminders } from "../../lib/habit-reminders";
import { requestNotificationPermission } from "../../lib/notifications";
import { AutomaticityCheckCard, GraduateCard } from "../../components/ProgressCards";
import {
  ConcernCard,
  PromiseCard,
  RestartCard,
  UsageCard,
  WeekReviewCard,
  WhatWouldItTakeCard,
} from "../../components/CoachCards";
import { useUsageConcern } from "../../lib/usage";
import { useAppState, type Habit } from "../../lib/store";
import { categoryColor, color, font, motion, radius, space, tint } from "../../theme";

const PERIOD_LABEL: Record<"weekly" | "monthly" | "yearly", string> = {
  weekly: "This week",
  monthly: "This month",
  yearly: "This year",
};

function dateLine(): string {
  return new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

/** Hello, in the right part of the day. */
function greeting(hour: number, name: string): string {
  const part = hour < 5 ? "Still up" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name}.` : `${part}.`;
}

/** Where the day stands, in a few words, beside the ring. */
function dayWords(remaining: number): string {
  return remaining <= 0 ? "That's everything for today." : "Just your check-in left.";
}

export default function TodayScreen() {
  const router = useRouter();
  const {
    habits: allHabits,
    toggleHabit,
    setHabitDay,
    logAmount,
    editHabit,
    reminderHabits,
    answerMiss,
    applyReflection,
    promise,
    submitAutomaticity,
    showStreaks,
    score,
    periodScore,
    ready,
    checkIn,
    moodLogged,
    reflectionLogged,
    workoutLogged,
    submitCheckIn,
    refresh,
    loading,
    error,
  } = useAppState();
  const [refreshing, setRefreshing] = useState(false);

  // Only what's due today. A Mon/Wed/Fri habit on a Tuesday isn't a habit
  // you're failing. It's a day off, and it waits out of the way.
  const due = allHabits.filter((h) => h.due);
  const notToday = allHabits.filter((h) => !h.due);
  // Easiest win first, so the first tap of the day is very likely a success.
  const habitsLeft = orderForToday(
    due.filter((h) => h.todayState === null),
    localHour()
  );
  const next = habitsLeft[0] ?? null;
  const rest = habitsLeft.slice(1);
  const habitsDone = due.filter((h) => h.todayState !== null);
  const habitsKept = due.filter((h) => h.todayState === "done" || h.todayState === "minimum");
  const yesterdayOpen = allHabits.filter((h) => h.yesterdayOpen);
  const comeback = due.find((h) => h.comeback && h.todayState !== null && h.todayState !== "rest");

  const [sheetFor, setSheetFor] = useState<Habit | null>(null);
  const [amountFor, setAmountFor] = useState<Habit | null>(null);
  const [away, setAway] = useState<RemoteAway | null>(null);
  const awayApi = useApi();
  useAutoSync(allHabits, awayApi, refresh);
  useFocusEffect(
    useCallback(() => {
      awayApi.getAway().then(setAway).catch(() => {});
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
  );
  const investigations = useInvestigations();

  // ── Coach loop ────────────────────────────────────────────────────────
  const askAbout = habitsLeft.find((h) => h.askAboutMiss) ?? null;
  const hourNow = localHour();
  const todayKey = today();
  const tomorrowKey = addDays(todayKey, 1);
  const dueTomorrow =
    hourNow >= 17
      ? allHabits.filter((h) => {
          const r = reminderHabits.find((x) => x.id === h.id);
          return r && h.status !== "paused" && !h.promiseTomorrow && isDueOn(r, tomorrowKey, r.completed);
        })
      : [];
  const alreadyPromised = allHabits.some((h) => h.promiseTomorrow);
  const reviewSpan = reviewWindow(todayKey, hourNow);
  const review = reviewSpan
    ? weekInReview(
        reminderHabits.filter((h) => h.status !== "paused"),
        reviewSpan,
        todayKey
      )
    : null;
  const paused = Number(todayKey.slice(8, 10)) <= 3 ? allHabits.filter((h) => h.status === "paused") : [];
  const worrying = allHabits.some((h) => h.display.concern);
  const usage = useUsageConcern((id) => allHabits.find((h) => h.id === id)?.name ?? "this one");
  const [skippedChecks, setSkippedChecks] = useState<string[]>([]);
  const checkFor = habitsDone.find((h) => h.checkDue && !skippedChecks.includes(h.id)) ?? null;
  const graduating = allHabits.find((h) => h.canGraduate) ?? null;
  const [keptReminder, setKeptReminder] = useState<string[]>([]);
  const fading = allHabits.find((h) => shouldOfferToFade(h) && !keptReminder.includes(h.id)) ?? null;
  const slipping = due.find((h) => h.streak === 0 && h.consistency !== null && h.consistency < 0.5) ?? null;
  const reminders = useReminderAsk(reminderHabits);

  const checkBack = investigations.items.find((i) => i.checkBackDue) ?? null;
  const ongoing = investigations.items.filter((i) => i.id !== checkBack?.id);

  // The check-in counts as a to-do; the workout is offered, not required.
  const rested = due.filter((h) => h.todayState === "rest").length;
  const required = due.length - rested + 1;
  const completed = habitsKept.length + (moodLogged ? 1 : 0);
  const remaining = required - completed;

  // A success haptic on the transition to zero, not on opening a finished day.
  const lastRemaining = useRef<number | null>(null);
  useEffect(() => {
    if (lastRemaining.current !== null && lastRemaining.current > 0 && remaining === 0) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    lastRemaining.current = remaining;
  }, [remaining]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void refresh().finally(() => setRefreshing(false));
  }, [refresh]);

  const openNew = () => router.push("/habit/new" as never);
  const openHabit = (id: string) => router.push(`/habit/${id}` as never);
  const logNext = (h: Habit) => (h.measure ? setAmountFor(h) : toggleHabit(h.id));

  const me = useMe();
  // One arc per thing due today, in its part of life's colour; the check-in is Kairo's.
  const ringSegments: Segment[] = [
    ...due.map((h) => ({
      key: h.id,
      accent: categoryColor[h.category],
      state: (h.todayState === "done" || h.todayState === "minimum" ? "done" : h.todayState === "rest" ? "rest" : "open") as Segment["state"],
    })),
    { key: "check-in", accent: color.purple, state: moodLogged ? "done" : "open" },
  ];

  const doneCount = habitsDone.length + (moodLogged ? 1 : 0) + (workoutLogged ? 1 : 0);
  const firstLoad = loading && allHabits.length === 0 && !error;

  // ── One question at a time ────────────────────────────────────────────
  // A miss is the most time-sensitive, then a check-back that's due, then
  // the weekly "is this automatic yet?".
  let question: ReactNode = null;
  if (askAbout?.missedOn) {
    question = (
      <WhatWouldItTakeCard
        key={`${askAbout.id}-${askAbout.missedOn}`}
        habit={askAbout}
        onAnswer={(answer) => answerMiss(askAbout.id, askAbout.missedOn!, answer)}
        onApply={applyReflection}
        onTalkToKairo={() => router.push("/chat/kairo" as never)}
      />
    );
  } else if (checkBack) {
    question = <CheckBack key={checkBack.id} investigation={checkBack} onAnswered={investigations.replace} />;
  } else if (checkFor) {
    question = (
      <AutomaticityCheckCard
        key={checkFor.id}
        habit={checkFor}
        onSubmit={(items) => submitAutomaticity(checkFor.id, items)}
        onSkip={() => setSkippedChecks((s) => [...s, checkFor.id])}
      />
    );
  }

  // ── One note from the coach loop ──────────────────────────────────────
  // In order of how much it matters today. Only the first one shows; the
  // rest wait for a day when nothing above them has something to say.
  const note: ReactNode = usage.concern ? (
    <UsageCard concern={usage.concern} onTalk={() => router.push("/chat/kairo" as never)} onDismiss={usage.dismiss} />
  ) : worrying ? (
    <ConcernCard onTalk={() => router.push("/chat/kairo" as never)} />
  ) : graduating ? (
    <GraduateCard
      key={graduating.id}
      habit={graduating}
      onGraduate={() => editHabit(graduating.id, { status: "established" })}
    />
  ) : review ? (
    <WeekReviewCard review={review} onAdjust={openHabit} />
  ) : dueTomorrow.length > 0 && !alreadyPromised ? (
    <PromiseCard habits={dueTomorrow} onPromise={(ids) => promise(ids, tomorrowKey)} />
  ) : paused.length > 0 ? (
    <RestartCard habits={paused} onRestart={(id) => editHabit(id, { status: "building" })} />
  ) : slipping ? (
    <Note
      title={`${slipping.name} keeps slipping`}
      body="A smaller version you actually do beats a bigger one you skip. Want to shrink it?"
      actions={[{ label: "Make it smaller", onPress: () => openHabit(slipping.id) }]}
    />
  ) : fading ? (
    <Note
      title={`${fading.name} is holding steady`}
      body="You might not need the reminder anymore. Want to try without it?"
      actions={[
        { label: "Turn it off", onPress: () => void editHabit(fading.id, { reminderEnabled: false }) },
        { label: "Keep it", muted: true, onPress: () => setKeptReminder((k) => [...k, fading.id]) },
      ]}
    />
  ) : reminders.show ? (
    <Note
      title="A reminder at the right moment?"
      body="One nudge when each habit's part of the day starts, in your words, with Done on it. Nothing for habits you've already done."
      actions={[
        { label: "Turn on reminders", onPress: () => void reminders.enable() },
        { label: "Not now", muted: true, onPress: reminders.dismiss },
      ]}
    />
  ) : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["top"]}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.lg, paddingBottom: TAB_BAR_CLEARANCE }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={color.textFaint} />}
      >
        {/* ── The day ─────────────────────────────────────────────────── */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 44 }}>
          <Txt variant="small" c={color.textMuted} style={{ flex: 1 }}>
            {dateLine()}
          </Txt>
          <Pressable
            onPress={() => router.push("/profile" as never)}
            accessibilityRole="button"
            accessibilityLabel="You"
            hitSlop={8}
            style={({ pressed }) => [pressed && { opacity: 0.6 }]}
          >
            <YouAvatar size={30} portrait={me.portrait} name={me.firstName} />
          </Pressable>
          <Pressable
            onPress={openNew}
            accessibilityRole="button"
            accessibilityLabel="Add a habit"
            hitSlop={12}
            style={({ pressed }) => [
              { width: 44, height: 44, alignItems: "flex-end", justifyContent: "center" },
              pressed && { opacity: 0.5 },
            ]}
          >
            <Ionicons name="add" size={26} color={color.text} />
          </Pressable>
        </View>

        {firstLoad ? (
          <TodaySkeleton />
        ) : (
          <>
            <Txt variant="display" accessibilityRole="header" style={{ marginTop: space.sm }}>
              {greeting(hourNow, me.firstName)}
            </Txt>
            {/* Who they said they are, in different words most days (see identity.ts). */}
            {identityHeadline(me.identity, todayKey) ? (
              <Txt variant="body" c={color.textMuted} style={{ marginTop: space.xs, fontFamily: font.serifItalic, fontSize: 18, lineHeight: 25 }}>
                {identityHeadline(me.identity, todayKey)}
              </Txt>
            ) : null}

            {/* ── The first useful thing: a guide, with one thing for today ── */}
            <View style={{ marginTop: space.xxl }}>
              <GuideBrief me={me} />
            </View>

            {away ? <AwayNote away={away} onBack={() => router.push("/away" as never)} /> : null}

            {comeback ? (
              <Animated.View entering={FadeIn.duration(300)} style={{ marginTop: space.xl }}>
                <Txt variant="body" c={color.green}>
                  You&apos;re back on {comeback.name}. Coming back is the habit.
                </Txt>
              </Animated.View>
            ) : null}

            {ready && allHabits.length === 0 ? <NoHabitsYet onStart={openNew} /> : null}

            {/* ── Your day: the ring, and what's next ─────────────────── */}
            {due.length > 0 ? (
              <View style={{ marginTop: space.section, flexDirection: "row", alignItems: "center", gap: space.xl }}>
                <DayRing segments={ringSegments} remaining={remaining} />
                <View style={{ flex: 1, gap: space.xs }}>
                  {next ? (
                    <Animated.View key={next.id} entering={FadeInDown.duration(motion.normal)} style={{ gap: space.xs }}>
                      <Txt variant="small" c={color.textMuted}>
                        Do this next
                      </Txt>
                      <Txt variant="title">{next.name}</Txt>
                      <HabitSubline habit={next} showStreaks={showStreaks} />
                      <GoalLine habit={next} goal={me.goals[0]} onPress={() => openHabit(next.id)} />
                    </Animated.View>
                  ) : (
                    <>
                      <Txt variant="title">{dayWords(remaining)}</Txt>
                      <Txt variant="small" c={color.textMuted}>
                        {remaining <= 0 ? (identityAfterWin(me.identity, todayKey) ?? "Whatever else you do today is extra.") : "How are you feeling? It takes a few seconds."}
                      </Txt>
                    </>
                  )}
                </View>
              </View>
            ) : null}

            {next ? (
              <Animated.View key={`${next.id}-actions`} entering={FadeIn.duration(motion.normal)} style={{ marginTop: space.lg }}>
                <View style={{ flexDirection: "row", gap: space.sm }}>
                  <Button
                    label={next.measure ? "Log amount" : "Done"}
                    icon={next.measure ? undefined : "checkmark"}
                    onPress={() => logNext(next)}
                    style={{ flex: 1 }}
                  />
                  <Button label="Other options" variant="secondary" onPress={() => setSheetFor(next)} />
                </View>
              </Animated.View>
            ) : null}

            {yesterdayOpen.length > 0 ? (
              <YesterdayList
                habits={yesterdayOpen}
                onTick={(h) => setHabitDay(h.id, "done", { date: addDays(today(), -1) })}
              />
            ) : null}

            {/* ── Also today ──────────────────────────────────────────── */}
            {rest.length > 0 || !moodLogged || !workoutLogged ? (
              <View style={{ marginTop: space.section }}>
                <Label>{next ? "Also today" : "Today"}</Label>
                <View style={{ marginTop: space.xs }}>
                  {rest.map((h) => (
                    <Animated.View key={h.id} layout={LinearTransition.springify().damping(24)}>
                      <HabitLine
                        habit={h}
                        showStreaks={showStreaks}
                        onToggle={() => logNext(h)}
                        onMore={() => setSheetFor(h)}
                      />
                    </Animated.View>
                  ))}
                  {!moodLogged ? <FeelingLine onSubmit={(mood) => submitCheckIn({ mood })} /> : null}
                  {!workoutLogged ? (
                    <Row
                      title="Log a workout"
                      detail="If you trained today"
                      onPress={() => router.push("/workout/log" as never)}
                      leading={<RingSpacer />}
                    />
                  ) : null}
                </View>
              </View>
            ) : null}

            {question ? (
              <Animated.View entering={FadeIn.duration(motion.normal)} style={{ marginTop: space.section }}>
                {question}
              </Animated.View>
            ) : null}

            {error ? (
              <Txt variant="small" c={color.red} style={{ marginTop: space.lg }}>
                {error}
              </Txt>
            ) : null}

            <Folded label={`Done · ${doneCount}`} count={doneCount}>
              {habitsDone.map((h) => (
                <DoneLine
                  key={h.id}
                  title={h.name}
                  detail={h.todayState === "rest" ? "Rest day" : h.todayState === "minimum" ? "Tiny version" : "Done"}
                  accent={categoryColor[h.category]}
                  faded={h.todayState === "rest"}
                  actionLabel="Undo"
                  onPress={() => setHabitDay(h.id, "clear")}
                />
              ))}
              {moodLogged ? (
                <DoneLine
                  title={moodWord(checkIn?.mood) ? `Feeling ${moodWord(checkIn?.mood)}` : "Checked in"}
                  detail={reflectionLogged ? "Full check-in" : "Mood only"}
                  accent={color.purple}
                  actionLabel={reflectionLogged ? "Open" : "Add more"}
                  onPress={() => router.push("/checkin" as never)}
                />
              ) : null}
              {workoutLogged ? (
                <DoneLine
                  title="Workout"
                  detail="Logged"
                  accent={color.green}
                  actionLabel="Log another"
                  onPress={() => router.push("/workout/log" as never)}
                />
              ) : null}
            </Folded>

            <Folded label={`Not today · ${notToday.length}`} count={notToday.length}>
              {notToday.map((h) => (
                <DoneLine
                  key={h.id}
                  title={h.name}
                  detail={notTodayDetail(h)}
                  accent={categoryColor[h.category]}
                  faded
                  actionLabel="Open"
                  onPress={() => openHabit(h.id)}
                />
              ))}
            </Folded>

            {/* ── For you: reading, not doing ─────────────────────────── */}
            <View style={{ marginTop: space.section + space.lg }}>
              <Divider />
              <View style={{ marginTop: space.xxl, gap: space.section }}>
                <GetToKnowCard />

                {note}

                {ongoing.length > 0 ? (
                  <View>
                    <Label>Working it out</Label>
                    <View style={{ marginTop: space.xs }}>
                      {ongoing.map((inv) => (
                        <OngoingRow key={inv.id} investigation={inv} />
                      ))}
                    </View>
                  </View>
                ) : null}

                <YourNumbers
                  onSeeAll={() => router.push("/metrics" as never)}
                  onConnect={() => router.push("/profile" as never)}
                  onAsk={(href) => router.push(href as never)}
                  score={
                    // A zero on someone's first day is a grade for nothing.
                    periodScore?.average
                      ? { average: periodScore.average, label: PERIOD_LABEL[periodScore.period].toLowerCase(), today: score }
                      : null
                  }
                />

                <View style={{ flexDirection: "row", gap: space.xl }}>
                  {!away ? <TextLink label="Going away?" muted onPress={() => router.push("/away" as never)} /> : null}
                  <TextLink label="How habits form" muted onPress={() => router.push("/simulate" as never)} />
                </View>
              </View>
            </View>
          </>
        )}
      </ScrollView>

      <LogSheet
        habit={sheetFor}
        onClose={() => setSheetFor(null)}
        // iOS won't present a sheet while another is still closing.
        onAmount={(h) => setTimeout(() => setAmountFor(h), 450)}
        onMinimum={(h) => setHabitDay(h.id, "minimum")}
        onRest={(h) => setHabitDay(h.id, "rest")}
        onNote={(h, notes) => setHabitDay(h.id, h.todayState === null ? "clear" : h.todayState, { notes })}
        onEdit={(h) => openHabit(h.id)}
      />

      <AmountSheet
        habit={
          amountFor?.measure
            ? {
                name: amountFor.name,
                unit: amountFor.measure.unit,
                target: amountFor.measure.target,
                tiny: amountFor.measure.tiny,
                current: amountFor.todayValue,
              }
            : null
        }
        accent={amountFor ? categoryColor[amountFor.category] : color.amber}
        onClose={() => setAmountFor(null)}
        onSave={(value) => {
          if (amountFor) void logAmount(amountFor.id, value);
          setAmountFor(null);
        }}
      />
    </SafeAreaView>
  );
}

// ─── The day ──────────────────────────────────────────────────────────────────

interface Segment {
  key: string;
  accent: string;
  state: "done" | "open" | "rest";
}

const RING = 92;
const RING_STROKE = 7;
const RING_R = (RING - RING_STROKE) / 2;
const RING_C = 2 * Math.PI * RING_R;

/**
 * The day as a ring: one arc for each thing due, coloured by its part of
 * life. Done arcs are solid, open ones a faint version of their colour, rest
 * days barely there. You can read the shape of the day from across a room,
 * and the colour says what it's made of. The number in the middle is what's
 * left, never a percentage.
 */
function DayRing({ segments, remaining }: { segments: Segment[]; remaining: number }) {
  const n = Math.max(1, segments.length);
  // Round caps reach half a stroke past each end, so the gap allows for both.
  const gap = n > 1 ? RING_STROKE + 5 : 0;
  const arc = RING_C / n - gap;
  const done = segments.filter((s) => s.state === "done").length;
  const allDone = remaining <= 0;
  return (
    <View
      style={{ width: RING, height: RING, alignItems: "center", justifyContent: "center" }}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${done} of ${segments.length} done today`}
    >
      <Svg width={RING} height={RING} style={{ position: "absolute" }}>
        {segments.map((seg, i) => (
          <Circle
            key={seg.key}
            cx={RING / 2}
            cy={RING / 2}
            r={RING_R}
            fill="none"
            stroke={seg.state === "done" ? seg.accent : tint(seg.accent, seg.state === "rest" ? 0.12 : 0.26)}
            strokeWidth={RING_STROKE}
            strokeLinecap={n > 1 ? "round" : "butt"}
            strokeDasharray={`${Math.max(1, arc)} ${RING_C}`}
            transform={`rotate(${-90 + (i * 360) / n + (gap / RING_C) * 180} ${RING / 2} ${RING / 2})`}
          />
        ))}
      </Svg>
      {allDone ? (
        <Ionicons name="checkmark" size={30} color={color.green} />
      ) : (
        <>
          <Txt variant="figure" style={{ fontSize: 32, lineHeight: 34 }}>
            {remaining}
          </Txt>
          <Txt variant="small" c={color.textMuted} style={{ lineHeight: 15 }}>
            left today
          </Txt>
        </>
      )}
    </View>
  );
}

/** The skeleton has the real screen's shape, so nothing jumps when data lands. */
function TodaySkeleton() {
  return (
    <View accessibilityLabel="Loading today">
      <Skeleton height={34} width="80%" style={{ marginTop: space.sm }} />
      <Skeleton height={2} style={{ marginTop: space.lg }} />
      <View style={{ marginTop: space.section, gap: space.sm }}>
        <Skeleton height={14} width={40} />
        <Skeleton height={26} width="60%" />
        <Skeleton height={14} width="45%" />
        <Skeleton height={52} style={{ marginTop: space.md, borderRadius: radius.md }} />
      </View>
      <View style={{ marginTop: space.section, gap: space.xl }}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={18} width={`${70 - i * 12}%`} />
        ))}
      </View>
    </View>
  );
}

// ─── Habit lines ──────────────────────────────────────────────────────────────

/**
 * The one line under a habit's name. Priority: what logged it automatically,
 * today's amount, at risk, a promise, then the cue. Never more than one.
 */
function HabitSubline({ habit, showStreaks }: { habit: Habit; showStreaks: boolean }) {
  let text: string | null = null;
  let c: string = color.textMuted;

  if (habit.todayAuto) {
    text = `Logged automatically · ${habit.todayAuto}`;
  } else if (habit.measure && habit.todayValue) {
    text = describeAmount({ measureTarget: habit.measure.target, measureUnit: habit.measure.unit }, habit.todayValue);
  } else if (habit.atRisk) {
    // An invitation, never "you broke it".
    const tiny = habit.display.response ? `even "${habit.display.response}" counts` : "any version counts";
    text = showStreaks ? `Keeps your run going · ${tiny}` : `Missed last time · ${tiny} today`;
    c = color.amber;
  } else if (habit.promiseToday) {
    text = "You said you'd do this today";
  } else if (habit.display.cue) {
    text = habit.display.cue;
  }

  const meta =
    habit.status === "established" ? "Automatic" : showStreaks && habit.streak > 0 ? streakText(habit) : null;

  if (!text && !meta) return null;
  return (
    <Txt variant="small" c={c} numberOfLines={2}>
      {text}
      {text && meta ? <Txt variant="small" c={color.textFaint}>{"  ·  "}</Txt> : null}
      {meta ? (
        <Txt variant="small" c={color.textFaint}>
          {meta}
        </Txt>
      ) : null}
    </Txt>
  );
}

/**
 * What this small thing is for, once, on the next habit only. Their reason in
 * their words if they gave one, otherwise the goal they came with. The habit's
 * page, a tap away, has the whole path and the research behind it.
 */
function GoalLine({ habit, goal, onPress }: { habit: Habit; goal?: string; onPress: () => void }) {
  const why = (habit.display.craving || habit.craving || goal || "").trim().replace(/[.!]+$/, "");
  if (!why) return null;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`What it's for: ${why}. See how it adds up`}
      style={({ pressed }) => [{ marginTop: space.xs }, pressed && { opacity: 0.5 }]}
    >
      <Txt variant="small" c={categoryColor[habit.category]} numberOfLines={2} style={{ fontFamily: font.serifItalic, fontSize: 16, lineHeight: 21 }}>
        {why}
      </Txt>
    </Pressable>
  );
}

function streakText(h: Habit): string {
  return h.streakUnit === "week" ? `${h.streak} weeks running` : `${h.streak} days running`;
}

/** Aligns non-habit rows with the habit ring column. */
function RingSpacer() {
  return <View style={{ width: 24 }} />;
}

/**
 * A habit as a line on the page. The ring is the hit target for "done"; its
 * colour is the category, so nothing else needs to say so.
 */
function HabitLine({
  habit,
  showStreaks,
  onToggle,
  onMore,
}: {
  habit: Habit;
  showStreaks: boolean;
  onToggle: () => void;
  onMore: () => void;
}) {
  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.lg }}>
        <Pressable
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            onToggle();
          }}
          accessibilityRole="button"
          accessibilityLabel={habit.measure ? `Log ${habit.name}` : `Mark ${habit.name} done`}
          hitSlop={12}
          style={({ pressed }) => ({
            width: 24,
            height: 24,
            borderRadius: 12,
            borderWidth: 1.5,
            borderColor: categoryColor[habit.category],
            backgroundColor: pressed ? categoryColor[habit.category] : "transparent",
          })}
        />
        <Pressable
          onPress={onMore}
          style={{ flex: 1 }}
          accessibilityRole="button"
          accessibilityLabel={`${habit.name}, options`}
        >
          <Txt variant="body">{habit.name}</Txt>
          <HabitSubline habit={habit} showStreaks={showStreaks} />
        </Pressable>
      </View>
      <Divider inset={24 + space.md} />
    </View>
  );
}

/** A finished or resting item: one quiet line with its one action. */
function DoneLine({
  title,
  detail,
  accent,
  faded,
  actionLabel,
  onPress,
}: {
  title: string;
  detail: string;
  accent: string;
  faded?: boolean;
  actionLabel: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}. ${actionLabel}`}
      style={({ pressed }) => [
        { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md },
        pressed && { opacity: 0.5 },
      ]}
    >
      {faded ? (
        <View style={{ width: 24, alignItems: "center" }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accent }} />
        </View>
      ) : (
        <Ionicons name="checkmark-circle" size={24} color={accent} />
      )}
      <View style={{ flex: 1 }}>
        <Txt variant="body" c={color.textMuted} numberOfLines={1}>
          {title}
        </Txt>
        <Txt variant="small" c={color.textFaint}>
          {detail}
        </Txt>
      </View>
      <Txt variant="small" c={color.textMuted}>
        {actionLabel}
      </Txt>
    </Pressable>
  );
}

/** A collapsed group with a count. Hidden entirely when empty. */
function Folded({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (count === 0) return null;

  return (
    <View style={{ marginTop: space.xl }}>
      <Pressable
        onPress={() => {
          void Haptics.selectionAsync();
          setOpen((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        hitSlop={8}
        style={{ flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 44 }}
      >
        <Txt variant="small" c={color.textMuted} style={{ flex: 1 }}>
          {label}
        </Txt>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={color.textFaint} />
      </Pressable>
      {open ? <Animated.View entering={FadeIn.duration(motion.fast)}>{children}</Animated.View> : null}
    </View>
  );
}

// ─── How are you feeling? ─────────────────────────────────────────────────────

/**
 * The check-in as a line. Tapping opens five words in place; picking one
 * saves and folds it into Done. It writes through the check-in route, so a
 * word picked here and a journal written tonight edit the same day.
 */
function FeelingLine({ onSubmit }: { onSubmit: (mood: number) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const onPick = async (value: number) => {
    setPicked(value);
    setFailed(false);
    try {
      await onSubmit(value);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {
      setPicked(null);
      setFailed(true);
    }
  };

  if (!open) {
    return <Row title="How are you feeling?" detail="One tap" onPress={() => setOpen(true)} leading={<RingSpacer />} />;
  }

  return (
    <Animated.View entering={FadeIn.duration(motion.fast)} style={{ paddingVertical: space.lg, gap: space.lg }}>
      <Txt variant="body">How are you feeling?</Txt>
      <MoodPicker value={picked} onPick={(v) => void onPick(v)} disabled={picked !== null} />
      {failed ? (
        <Txt variant="small" c={color.red}>
          That didn&apos;t save. Try again.
        </Txt>
      ) : null}
      <Divider />
    </Animated.View>
  );
}

// ─── Logging options ──────────────────────────────────────────────────────────

/**
 * What "Other options" opens: the ways a day can go other than "done". The
 * tiny version is first because it's the one to reach for on a bad day, and
 * it names the user's own tiny version so there's nothing to recall.
 */
function LogSheet({
  habit,
  onClose,
  onAmount,
  onMinimum,
  onRest,
  onNote,
  onEdit,
}: {
  habit: Habit | null;
  onClose: () => void;
  onAmount: (h: Habit) => void;
  onMinimum: (h: Habit) => void;
  onRest: (h: Habit) => void;
  onNote: (h: Habit, notes: string) => void;
  onEdit: (h: Habit) => void;
}) {
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState("");
  // Keep the last habit so the sheet doesn't empty while it slides away.
  const shown = useRef<Habit | null>(null);
  if (habit) shown.current = habit;
  const h = habit ?? shown.current;

  const close = () => {
    setWriting(false);
    setNote("");
    onClose();
  };
  const choose = (fn: (h: Habit) => void) => () => {
    if (!h) return;
    void Haptics.selectionAsync();
    fn(h);
    close();
  };

  return (
    <Sheet visible={habit !== null} onClose={close} title={h?.name}>
      {h ? (
        writing ? (
          <View style={{ gap: space.md }}>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="How did it go?"
              placeholderTextColor={color.textFaint}
              maxLength={500}
              multiline
              autoFocus
              accessibilityLabel="Note"
              style={{
                minHeight: 96,
                color: color.text,
                fontSize: 16,
                backgroundColor: color.surfaceAlt,
                borderRadius: radius.md,
                padding: space.md,
                textAlignVertical: "top",
              }}
            />
            <Button
              label="Save note"
              disabled={!note.trim()}
              onPress={() => {
                onNote(h, note.trim());
                close();
              }}
            />
          </View>
        ) : (
          <View>
            {h.measure ? (
              <Row
                title="Log an amount"
                detail={`Usual ${describeAmount({ measureTarget: h.measure.target, measureUnit: h.measure.unit })}`}
                onPress={choose(onAmount)}
              />
            ) : null}
            <Row
              title="I did the tiny version"
              detail={h.display.response ? `"${h.display.response}" counts` : "It counts"}
              onPress={choose(onMinimum)}
            />
            <Row title="Take a rest day" detail="One a week. Nothing is lost." onPress={choose(onRest)} />
            <Row title="Add a note" onPress={() => setWriting(true)} />
            <Row title="Edit habit" onPress={choose(onEdit)} divider={false} />
          </View>
        )
      ) : null}
    </Sheet>
  );
}

// ─── Yesterday ────────────────────────────────────────────────────────────────

/**
 * Habits due yesterday that were never ticked, until noon. Forgetting to tap
 * shouldn't cost a streak for something that actually happened.
 */
function YesterdayList({ habits, onTick }: { habits: Habit[]; onTick: (h: Habit) => void }) {
  return (
    <View style={{ marginTop: space.section }}>
      <Label>Did these yesterday?</Label>
      <Txt variant="small" c={color.textFaint} style={{ marginTop: 2 }}>
        You can still tick them until noon.
      </Txt>
      <View style={{ marginTop: space.xs }}>
        {habits.map((h) => (
          <Row
            key={h.id}
            title={h.name}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              onTick(h);
            }}
            leading={
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: 1.5,
                  borderColor: categoryColor[h.category],
                }}
              />
            }
            trailing={
              <Txt variant="small" c={color.textMuted}>
                Mark done
              </Txt>
            }
            accessibilityLabel={`Mark ${h.name} done for yesterday`}
          />
        ))}
      </View>
    </View>
  );
}

// ─── Away ─────────────────────────────────────────────────────────────────────

const AWAY_WORDS: Record<string, string> = {
  travel: "You're travelling",
  illness: "You're taking time to get better",
  family: "You're with family",
  move: "You're moving",
  other: "You're taking a break",
};

/** While away: the habits are paused and nothing counts against them. */
function AwayNote({ away, onBack }: { away: RemoteAway; onBack: () => void }) {
  const until = away.endsOn
    ? ` until ${new Date(`${away.endsOn}T12:00:00Z`).toLocaleDateString(undefined, {
        weekday: "short",
        month: "short",
        day: "numeric",
      })}`
    : "";
  const back = away.endsOn && away.endsOn <= today();
  return (
    <View style={{ marginTop: space.xl }}>
      <Note
        title={back ? "Welcome back" : `${AWAY_WORDS[away.reason] ?? AWAY_WORDS.other}${until}`}
        body={
          back
            ? "Ready to pick your habits back up? Nothing counted while you were gone."
            : `${away.habits.length} habit${away.habits.length === 1 ? "" : "s"} paused. Nothing counts as missed.`
        }
        actions={[{ label: "I'm back", onPress: onBack }]}
      />
    </View>
  );
}

// ─── Notes ────────────────────────────────────────────────────────────────────

/** A short note on the page: a heading, a sentence, and its actions as text. */
function Note({
  title,
  body,
  actions,
}: {
  title: string;
  body: string;
  actions: { label: string; onPress: () => void; muted?: boolean }[];
}) {
  return (
    <View style={{ gap: space.sm }}>
      <Txt variant="heading">{title}</Txt>
      <Txt variant="body" c={color.textMuted}>
        {body}
      </Txt>
      <View style={{ flexDirection: "row", gap: space.xl, marginTop: space.xs }}>
        {actions.map((a) => (
          <TextLink key={a.label} label={a.label} muted={a.muted} onPress={a.onPress} />
        ))}
      </View>
    </View>
  );
}

/**
 * Asks for notifications once there's something worth being reminded of,
 * rather than at launch. Gone once allowed, or once the OS won't ask again.
 */
function useReminderAsk(reminderHabits: ReminderHabit[]) {
  const api = useApi();
  const [show, setShow] = useState(false);
  const worthIt = reminderHabits.some((h) => h.reminderEnabled && h.timeWindow !== "anytime");

  useEffect(() => {
    if (!worthIt) return;
    void canAskForNotifications().then(setShow);
  }, [worthIt]);

  const enable = async () => {
    const granted = await requestNotificationPermission();
    setShow(false);
    if (!granted) return;
    await api.updateProfile({ preferences: { habitReminders: true } }).catch(() => {});
    const now = new Date();
    await syncHabitReminders(plannedReminders(reminderHabits, today(), now.getHours() * 60 + now.getMinutes()));
  };

  return { show: show && worthIt, enable, dismiss: () => setShow(false) };
}

// ─── Empty ────────────────────────────────────────────────────────────────────

/**
 * The real empty state. No seeded habits: an empty list that points at one
 * way in is more honest than a populated one nobody chose.
 */
function NoHabitsYet({ onStart }: { onStart: () => void }) {
  return (
    <Animated.View entering={FadeInDown.duration(motion.slow)} style={{ marginTop: space.xl, gap: space.xl }}>
      <Txt variant="body" c={color.textMuted}>
        Kinextion can suggest one from what it already knows about you, work one out with you in conversation, or stay
        out of the way while you write your own.
      </Txt>
      <Button label="Build your first habit" onPress={onStart} />
    </Animated.View>
  );
}

/** Why a habit isn't on today's list, in a few words. */
function notTodayDetail(h: Habit): string {
  if (h.status === "paused") return "Paused";
  if (h.startsOn && h.startsOn > today()) {
    const day = new Date(`${h.startsOn}T12:00:00Z`).toLocaleDateString(undefined, {
      weekday: "long",
      timeZone: "UTC",
    });
    return `Starts ${day}`;
  }
  return h.frequency === "weekly" ? "Done this week" : h.scheduleLabel;
}
