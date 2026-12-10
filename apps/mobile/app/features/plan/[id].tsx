/**
 * One workout plan: what it's for, how to run it, and each day's exercises.
 * Every exercise opens its demonstration and camera check.
 *
 * Picking it tells the guides and starts drawing your avatar doing its
 * exercises in the background. Marking a session done logs it as a workout,
 * so the score moves and the guides know, without a second form.
 */

import { useCallback, useState } from "react";
import { Alert, Linking, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { PLAN_SOURCES, formById, planById } from "@kinextion/shared";

import { Button, Label, Notice, Row, TextLink, Txt } from "../../../components/ui";
import { useApi } from "../../../hooks/useApi";
import { choosePlan, finishDay, leavePlan, myPlan, type MyPlan } from "../../../lib/plans";
import { useAppState } from "../../../lib/store";
import { color, space } from "../../../theme";

const rest = (s: number) => (s === 0 ? "no rest" : s <= 90 ? `${s}s rest` : `${Math.round(s / 30) / 2} min rest`);

export default function PlanScreen() {
  const router = useRouter();
  const api = useApi();
  const { logWorkout } = useAppState();
  const { id } = useLocalSearchParams<{ id: string }>();
  const plan = planById(id);
  const [mine, setMine] = useState<MyPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void myPlan().then(setMine);
    }, [])
  );

  const header = <Stack.Screen options={{ title: "", headerStyle: { backgroundColor: color.bg }, headerShadowVisible: false, headerTintColor: color.text, headerBackTitle: "Plans" }} />;
  if (!plan) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: color.bg, padding: space.gutter }} edges={["bottom"]}>
        {header}
        <Txt variant="body">That plan isn&apos;t here any more.</Txt>
      </SafeAreaView>
    );
  }

  const following = mine?.id === plan.id;
  const today = following ? plan.days[mine!.nextDay % plan.days.length]! : null;

  const start = async () => {
    setBusy(true);
    setError(null);
    try {
      const switching = mine && mine.id !== plan.id;
      setMine(await choosePlan(api, plan));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(switching ? "Switched. Your guides know." : "It's yours. Your guides know, and your avatar is being drawn doing these in the background.");
    } catch {
      setError("Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    if (!mine || !today) return;
    setBusy(true);
    setError(null);
    try {
      await logWorkout({
        name: `${plan.title}: ${today.name}`,
        type: plan.type,
        duration: plan.minutes,
        exercises: today.exercises.map((e) => ({ name: formById(e.id)?.name ?? e.id, sets: e.sets, notes: e.reps })),
      });
      setMine(await finishDay(api, plan, mine));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setDone(`Logged as a workout. ${plan.days.length > 1 ? "The next day is up for next time." : "Same again next time."}`);
    } catch {
      setError("Couldn't log that. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      {header}
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxxl }} showsVerticalScrollIndicator={false}>
        <Txt variant="small" c={color.textMuted}>
          {plan.goal}
        </Txt>
        <Txt variant="display" accessibilityRole="header" style={{ marginTop: space.xs }}>
          {plan.title}
        </Txt>
        <Txt variant="body" c={color.textMuted} style={{ marginTop: space.md }}>
          {plan.summary}
        </Txt>
        <Txt variant="small" c={color.textFaint} style={{ marginTop: space.md }}>
          {`${plan.daysPerWeek} days a week · about ${plan.minutes} min · ${plan.level}\n${plan.gear}`}
        </Txt>

        <View style={{ marginTop: space.xl, gap: space.md }}>
          {following && today ? (
            <Button label={`I did ${plan.days.length > 1 ? today.name : "today's session"}`} icon="checkmark" loading={busy} onPress={() => void finish()} />
          ) : (
            <Button label={mine ? "Switch to this plan" : "Use this plan"} icon="flag-outline" loading={busy} onPress={() => void start()} />
          )}
          {done ? <Notice accent={color.green} icon="checkmark-circle-outline">{done}</Notice> : null}
          {error ? <Notice>{error}</Notice> : null}
        </View>

        <View style={{ marginTop: space.section, gap: space.md }}>
          <Label>How to do it</Label>
          {plan.how.map((h) => (
            <View key={h} style={{ flexDirection: "row", gap: space.md }}>
              <Txt variant="body" c={color.textFaint}>
                ·
              </Txt>
              <Txt variant="body" style={{ flex: 1 }}>
                {h}
              </Txt>
            </View>
          ))}
        </View>

        {plan.days.map((day, di) => {
          const next = following && today === day;
          return (
            <View key={day.name} style={{ marginTop: space.section }}>
              <Label c={next ? color.green : color.textMuted}>{`${day.name}${next ? " · up next" : ""} · ${day.focus}`}</Label>
              {day.exercises.map((e, i) => {
                const ex = formById(e.id);
                return (
                  <Row
                    key={`${di}-${e.id}`}
                    title={ex?.name ?? e.id}
                    detail={`${e.sets} × ${e.reps}${e.rest ? ` · ${rest(e.rest)}` : ""}`}
                    divider={i < day.exercises.length - 1}
                    onPress={ex ? () => router.push(`/features/exercise/${e.id}` as never) : undefined}
                  />
                );
              })}
            </View>
          );
        })}

        <View style={{ marginTop: space.section }}>
          <Label>Where this comes from</Label>
          {PLAN_SOURCES.map((src, i) => (
            <Row
              key={src.url}
              title={src.title}
              detail={new URL(src.url).host.replace(/^www\./, "")}
              divider={i < PLAN_SOURCES.length - 1}
              trailing={<Ionicons name="open-outline" size={16} color={color.textFaint} />}
              onPress={() => void Linking.openURL(src.url)}
            />
          ))}
        </View>

        <Txt variant="small" c={color.textFaint} style={{ marginTop: space.xxl }}>
          A general plan, not medical advice or advice for you personally. Check with a doctor before you start a new exercise
          plan, especially if you have a health condition, an injury, or are pregnant. Tap any exercise to see it done and have the
          camera check your form. Stop if something hurts.
        </Txt>

        {following ? (
          <View style={{ marginTop: space.xl, alignSelf: "flex-start" }}>
            <TextLink
              muted
              label="Stop following this plan"
              onPress={() =>
                Alert.alert("Stop this plan?", "Your logged workouts stay.", [
                  { text: "Keep it", style: "cancel" },
                  { text: "Stop", style: "destructive", onPress: () => void leavePlan().then(() => setMine(null)) },
                ])
              }
            />
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
