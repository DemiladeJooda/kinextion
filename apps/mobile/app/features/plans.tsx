/**
 * Workout plans, by goal.
 *
 * For when you know what you want ("get stronger", "build my glutes") but not
 * which exercises get you there. Plain, fixed plans built from the form
 * library: nothing here is written by AI or tailored as advice. Which one you
 * pick is passed to the guides, so they can follow up.
 */

import { useCallback, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { WORKOUT_PLANS, matchPlans, planById, type WorkoutPlan } from "@kinextion/shared";

import { IconField, Label, Row, Txt } from "../../components/ui";
import { myPlan, type MyPlan } from "../../lib/plans";
import { color, space } from "../../theme";

export default function PlansScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ goal?: string }>();
  const [goal, setGoal] = useState(params.goal ?? "");
  const [mine, setMine] = useState<MyPlan | null>(null);

  useFocusEffect(
    useCallback(() => {
      void myPlan().then(setMine);
    }, [])
  );

  const matched = useMemo(() => (goal.trim().length > 2 ? matchPlans(goal) : []), [goal]);
  const current = mine ? planById(mine.id) : undefined;
  const rest = WORKOUT_PLANS.filter((p) => !matched.includes(p) && p.id !== current?.id);

  const row = (p: WorkoutPlan, i: number, list: readonly WorkoutPlan[]) => (
    <Row
      key={p.id}
      title={p.goal}
      detail={`${p.title} · ${p.daysPerWeek} days a week · ${p.minutes} min`}
      divider={i < list.length - 1}
      onPress={() => router.push(`/features/plan/${p.id}` as never)}
    />
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      <Stack.Screen options={{ title: "", headerStyle: { backgroundColor: color.bg }, headerShadowVisible: false, headerTintColor: color.text, headerBackTitle: "Back" }} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingBottom: space.xxxl, gap: space.xxl }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ gap: space.lg }}>
          <Txt variant="display" accessibilityRole="header">
            What&apos;s the goal?
          </Txt>
          <IconField
            icon="flag-outline"
            value={goal}
            onChangeText={setGoal}
            placeholder="Get stronger, build my glutes, lose weight…"
            inputProps={{ autoCorrect: false, returnKeyType: "search", clearButtonMode: "while-editing", maxLength: 80 }}
          />
        </View>

        {current ? (
          <View>
            <Label>Your plan</Label>
            <Row
              title={current.goal}
              detail={`${current.title} · next up: ${current.days[mine!.nextDay % current.days.length]!.name}`}
              leading={<Ionicons name="checkmark-circle" size={22} color={color.green} />}
              divider={false}
              onPress={() => router.push(`/features/plan/${current.id}` as never)}
            />
          </View>
        ) : null}

        {matched.length ? (
          <View>
            <Label>Fits that goal</Label>
            {matched.map(row)}
          </View>
        ) : goal.trim().length > 2 ? (
          <Txt variant="small" c={color.textMuted}>
            No plan matches that yet. Try a different word, or pick from the goals below. Your guides can build something more personal in chat.
          </Txt>
        ) : null}

        <View>
          <Label>{matched.length ? "Other goals" : "Goals"}</Label>
          {rest.map(row)}
        </View>

        <Txt variant="small" c={color.textFaint}>
          These are general plans built on the WHO and US activity guidelines (sources on each plan), not medical advice or advice for you personally. Check with a doctor before starting a new exercise plan. Kinextion never compares you with anyone: start where you are. Stop if something hurts.
        </Txt>
      </ScrollView>
    </SafeAreaView>
  );
}
