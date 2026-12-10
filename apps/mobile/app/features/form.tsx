/**
 * Form Control: find an exercise, see it done, then have the camera watch.
 *
 * The library is built in and searches instantly. Anything it doesn't have can
 * be looked up online and is then kept on this phone. Type a goal instead
 * ("get stronger", "bigger glutes") and the plans that fit come up first.
 */

import { useCallback, useMemo, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { FORM_GROUPS, FORM_LIBRARY, matchPlans, searchForms, type ExerciseForm, type FormGroup, type FoundExercise } from "@kinextion/shared";

import { SlowWork } from "../../components/SlowWork";
import { Button, Chip, IconField, Label, Notice, Row, Txt } from "../../components/ui";
import { useApi } from "../../hooks/useApi";
import { STARTER_FORMS, prefetchFrames } from "../../lib/form-frames";
import { foundExercises, keepExercise } from "../../lib/forms";
import { color, space } from "../../theme";

export default function FormScreen() {
  const api = useApi();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<FormGroup | null>(null);
  const [found, setFound] = useState<FoundExercise[]>([]);
  const [looking, setLooking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void foundExercises().then(setFound);
      // Anyone with an avatar gets the common ones drawn ahead of time. Skips what's already made.
      prefetchFrames(api, STARTER_FORMS);
    }, [api])
  );

  const open = (e: ExerciseForm) => router.push(`/features/exercise/${e.id}` as never);

  const searching = query.trim().length > 1;
  const all = useMemo(() => [...found.map((f) => f.exercise), ...FORM_LIBRARY], [found]);
  const results = useMemo(() => (searching ? searchForms(query, all) : all.filter((e) => e.group === group)), [searching, query, all, group]);
  const plans = useMemo(() => (searching ? matchPlans(query).slice(0, 3) : []), [searching, query]);

  const lookUp = async () => {
    setError(null);
    setLooking(true);
    try {
      const result = await api.lookUpForm(query.trim());
      await keepExercise(result);
      setQuery("");
      open(result.exercise);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't search just now.");
    } finally {
      setLooking(false);
    }
  };

  const list = (exercises: readonly ExerciseForm[]) =>
    exercises.map((e) => <Row key={e.id} title={e.name} detail={e.gear} onPress={() => open(e)} />);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      <Stack.Screen options={{ title: "", headerStyle: { backgroundColor: color.bg }, headerShadowVisible: false, headerTintColor: color.text, headerBackTitle: "Tools" }} />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxxl }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: space.gutter, gap: space.lg }}>
          <Txt variant="display" accessibilityRole="header">
            What are you working on?
          </Txt>
          <IconField
            icon="search"
            value={query}
            onChangeText={(next) => {
              setQuery(next);
              setError(null);
            }}
            placeholder="An exercise, or a goal like “get stronger”"
            inputProps={{ autoCorrect: false, returnKeyType: "search", clearButtonMode: "while-editing", maxLength: 60 }}
          />
        </View>

        {!searching ? (
          <View style={{ paddingHorizontal: space.gutter, marginTop: space.md }}>
            <Row
              title="Workout plans"
              detail="Pick a goal, get a plan, see every move done."
              leading={<Ionicons name="flag-outline" size={20} color={color.green} />}
              divider={false}
              onPress={() => router.push("/features/plans" as never)}
            />
          </View>
        ) : null}

        {searching ? (
          <View style={{ paddingHorizontal: space.gutter, marginTop: space.lg }}>
            {plans.length ? (
              <View style={{ marginBottom: space.xl }}>
                <Label>Plans for that goal</Label>
                {plans.map((p, i) => (
                  <Row
                    key={p.id}
                    title={p.goal}
                    detail={`${p.title} · ${p.daysPerWeek} days a week`}
                    leading={<Ionicons name="flag-outline" size={20} color={color.green} />}
                    divider={i < plans.length - 1}
                    onPress={() => router.push(`/features/plan/${p.id}` as never)}
                  />
                ))}
              </View>
            ) : null}
            {results.length && plans.length ? <Label>Exercises</Label> : null}
            {list(results)}
            <View style={{ marginTop: space.xl, gap: space.md }}>
              <Txt variant="small" c={color.textMuted}>
                {results.length === 0 ? (plans.length ? "No exercise by that name. Try a plan above, or search the web." : "That one isn't in our library yet.") : "Not what you meant?"}
              </Txt>
              <Button
                label={looking ? "Searching the web" : `Search the web for “${query.trim()}”`}
                icon="globe-outline"
                variant={results.length === 0 ? "primary" : "secondary"}
                loading={looking}
                onPress={() => void lookUp()}
              />
              {looking ? (
                <SlowWork
                  expectedMs={15_000}
                  accent={color.green}
                  steps={["Searching the web", "Reading a few trusted sources", "Writing it up in plain words", "Checking what the camera should look for"]}
                />
              ) : null}
              {error ? <Notice>{error}</Notice> : null}
            </View>
          </View>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: space.sm, paddingVertical: space.lg }}>
              <Chip label="All" selected={group === null} onPress={() => setGroup(null)} />
              {FORM_GROUPS.map((g) => (
                <Chip key={g.id} label={g.label} selected={group === g.id} onPress={() => setGroup(g.id)} />
              ))}
            </ScrollView>

            <View style={{ paddingHorizontal: space.gutter, gap: space.xxl }}>
              {group === null ? (
                <>
                  {found.length > 0 ? (
                    <View>
                      <Label>Found online</Label>
                      {list(found.map((f) => f.exercise))}
                    </View>
                  ) : null}
                  {FORM_GROUPS.map((g) => (
                    <View key={g.id}>
                      <Label>{g.label}</Label>
                      {list(FORM_LIBRARY.filter((e) => e.group === g.id))}
                    </View>
                  ))}
                </>
              ) : (
                <View>{list(results)}</View>
              )}
              <View style={{ flexDirection: "row", gap: space.md }}>
                <Ionicons name="globe-outline" size={18} color={color.textFaint} />
                <Txt variant="small" c={color.textFaint} style={{ flex: 1 }}>
                  Missing something? Type its name above and we'll search the web for it.
                </Txt>
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
