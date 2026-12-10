/**
 * Log a workout: what you did, in your words, as detailed as you like.
 *
 * Built for someone who just finished and is standing in a locker room. Pick
 * what you did (a run, the gym, yoga) and Save works straight away. Then, only
 * if they want: which muscles, the exercises if they don't know the muscles
 * ("I did lat pulldowns, no idea what that works"), how far, how long, how
 * hard. Every extra detail is one Althea can use, and none is required.
 *
 * Stored on WorkoutLog as it always was: a name ("Strength: back, biceps"),
 * a type, a duration and exercises. Distance goes in the exercise's notes.
 *
 * Composition (docs/design-system.md): sections on the page, divided by
 * space; selected things fill with Althea's green.
 */

import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import { Button, Chip, Label, Txt } from "../../components/ui";
import { useAppState } from "../../lib/store";
import type { LogWorkoutInput, LoggedExercise } from "../../services";
import { loadManifest } from "../../lib/avatar";
import { color, radius, space, tint, type } from "../../theme";

const ACCENT = color.green;

type WorkoutType = LogWorkoutInput["type"];
type Exercise = LoggedExercise;

/** What they did, in everyday words. Each maps onto the stored type. */
const ACTIVITIES: Array<{ id: string; label: string; icon: keyof typeof Ionicons.glyphMap; type: WorkoutType; distance?: boolean; avatar?: string }> = [
  { id: "gym", label: "Gym / weights", icon: "barbell-outline", type: "strength" },
  { id: "run", label: "Run", icon: "walk-outline", type: "cardio", distance: true, avatar: "run" },
  { id: "walk", label: "Walk", icon: "footsteps-outline", type: "cardio", distance: true, avatar: "walk" },
  { id: "cycle", label: "Cycle", icon: "bicycle-outline", type: "cardio", distance: true },
  { id: "swim", label: "Swim", icon: "water-outline", type: "cardio", distance: true },
  { id: "class", label: "Class / HIIT", icon: "flash-outline", type: "mixed" },
  { id: "sport", label: "Sport", icon: "football-outline", type: "mixed" },
  { id: "yoga", label: "Yoga / stretch", icon: "body-outline", type: "mobility", avatar: "stretch" },
  { id: "home", label: "Home workout", icon: "home-outline", type: "mixed" },
];

/** What they trained, for strength. Several at once is the normal case. */
const MUSCLES = [
  { id: "chest", label: "Chest", avatar: "back" },
  { id: "back", label: "Back", avatar: "back" },
  { id: "shoulders", label: "Shoulders", avatar: "arms" },
  { id: "biceps", label: "Biceps", avatar: "arms" },
  { id: "triceps", label: "Triceps", avatar: "arms" },
  { id: "legs", label: "Legs", avatar: "legs" },
  { id: "glutes", label: "Glutes", avatar: "legs" },
  { id: "core", label: "Core", avatar: "core" },
  { id: "full", label: "Full body", avatar: "legs" },
] as const;

/** The exercises people most often name, so adding one is usually a tap. */
const COMMON_EXERCISES = ["Squat", "Bench press", "Deadlift", "Pull-up", "Lat pulldown", "Row", "Shoulder press", "Bicep curl", "Push-up", "Lunge", "Leg press", "Plank"];

const DURATIONS = [10, 20, 30, 45, 60, 90];

const EFFORT: Array<{ value: NonNullable<LogWorkoutInput["difficulty"]>; label: string }> = [
  { value: "too_easy", label: "Easy" },
  { value: "just_right", label: "Just right" },
  { value: "too_hard", label: "Too hard" },
];

/** "Strength: back, biceps", "Run · 5 km", "Sport: basketball". */
function workoutName(activity: string, opts: { muscles?: string[]; sport?: string; distance?: string }): string {
  const a = ACTIVITIES.find((x) => x.id === activity);
  if (!a) return "Workout";
  if (a.id === "gym") return opts.muscles?.length ? `Strength: ${opts.muscles.join(", ").toLowerCase()}` : "Strength session";
  if (a.id === "sport" && opts.sport?.trim()) return `Sport: ${opts.sport.trim().toLowerCase()}`;
  if (a.distance && opts.distance?.trim()) return `${a.label} · ${opts.distance.trim()}`;
  return a.label;
}

export default function LogWorkoutScreen() {
  const router = useRouter();
  const { logWorkout, workoutLogged } = useAppState();

  const [activity, setActivity] = useState<string | null>(null);
  const [muscles, setMuscles] = useState<string[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [draft, setDraft] = useState("");
  const [sport, setSport] = useState("");
  const [distance, setDistance] = useState("");
  const [unit, setUnit] = useState<"km" | "mi">("km");
  const [duration, setDuration] = useState(30);
  const [difficulty, setDifficulty] = useState<LogWorkoutInput["difficulty"]>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const picked = ACTIVITIES.find((a) => a.id === activity) ?? null;
  const distanceText = distance.trim() && Number(distance) > 0 ? `${Number(distance)} ${unit}` : "";

  const toggleMuscle = (id: string) => {
    void Haptics.selectionAsync();
    setMuscles((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  };

  const addExercise = (name: string) => {
    const n = name.trim();
    if (!n || exercises.some((e) => e.name.toLowerCase() === n.toLowerCase())) return;
    void Haptics.selectionAsync();
    setExercises((xs) => [...xs, { name: n.slice(0, 80) }]);
    setDraft("");
  };

  const setSets = (i: number, field: "sets" | "reps" | "weight", text: string) => {
    const n = Number(text.replace(/[^0-9.]/g, ""));
    setExercises((xs) => xs.map((e, j) => (j === i ? { ...e, [field]: text.trim() && n > 0 ? (field === "weight" ? n : Math.round(n)) : undefined } : e)));
  };

  const onSave = async () => {
    if (!picked) return;
    setSaving(true);
    setError(null);
    const muscleLabels = MUSCLES.filter((m) => muscles.includes(m.id)).map((m) => m.label);
    const logged: Exercise[] = picked.distance && distanceText ? [{ name: picked.label, duration, notes: distanceText }, ...exercises] : exercises;
    try {
      await logWorkout({
        name: workoutName(picked.id, { muscles: muscleLabels, sport, distance: distanceText }),
        type: picked.type,
        duration,
        difficulty,
        exercises: logged,
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const avatar = picked.avatar ?? MUSCLES.find((m) => muscles.includes(m.id))?.avatar ?? null;
      if (avatar && (await loadManifest())) router.replace(`/avatar?activity=${avatar}` as never);
      else router.back();
    } catch {
      setError("Couldn't save that workout. Try again.");
      setSaving(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: color.bg }} edges={["bottom"]}>
      <Stack.Screen
        options={{ title: "Log a workout", headerStyle: { backgroundColor: color.bg }, headerShadowVisible: false, headerTintColor: color.text, headerBackTitle: "Back" }}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.md, paddingBottom: space.section }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Txt variant="display" accessibilityRole="header">
            What did you do?
          </Txt>
          <Txt variant="body" c={color.textMuted} style={{ marginTop: space.sm }}>
            {workoutLogged ? "You've already logged one today. A second session counts too." : "Pick one and save, or add as much detail as you like."}
          </Txt>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.xxl }}>
            {ACTIVITIES.map((a, i) => {
              const on = activity === a.id;
              return (
                <Animated.View key={a.id} entering={FadeIn.duration(300).delay(i * 30)} style={{ flexBasis: "31%", flexGrow: 1 }}>
                  <Pressable
                    onPress={() => {
                      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      setActivity(a.id);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={a.label}
                    style={({ pressed }) => [
                      {
                        alignItems: "center",
                        gap: space.xs,
                        paddingVertical: space.lg,
                        paddingHorizontal: space.xs,
                        borderRadius: radius.md,
                        borderWidth: 1,
                        borderColor: on ? ACCENT : color.border,
                        backgroundColor: on ? tint(ACCENT, 0.14) : color.surface,
                      },
                      pressed && { opacity: 0.6 },
                    ]}
                  >
                    <Ionicons name={a.icon} size={22} color={on ? ACCENT : color.textMuted} />
                    <Txt variant="small" c={on ? color.text : color.textMuted} style={{ textAlign: "center" }}>
                      {a.label}
                    </Txt>
                  </Pressable>
                </Animated.View>
              );
            })}
          </View>

          {picked ? (
            <Animated.View key={picked.id} entering={FadeInDown.duration(380)} style={{ gap: space.xxxl, marginTop: space.xxxl }}>
              {picked.id === "gym" ? (
                <>
                  <Section label="What did you train?" hint="Pick all that apply.">
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                      {MUSCLES.map((m) => (
                        <Chip key={m.id} label={m.label} accent={ACCENT} selected={muscles.includes(m.id)} onPress={() => toggleMuscle(m.id)} />
                      ))}
                    </View>
                  </Section>

                  <Section label="Exercises" hint="Not sure what it worked? Just name what you did. Sets and reps are optional.">
                    {exercises.map((e, i) => (
                      <ExerciseRow key={e.name} exercise={e} onChange={(f, t) => setSets(i, f, t)} onRemove={() => setExercises((xs) => xs.filter((_, j) => j !== i))} />
                    ))}
                    <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, marginTop: exercises.length ? space.md : 0 }}>
                      <TextInput
                        value={draft}
                        onChangeText={setDraft}
                        onSubmitEditing={() => addExercise(draft)}
                        placeholder="Add an exercise"
                        placeholderTextColor={color.textFaint}
                        selectionColor={color.text}
                        returnKeyType="done"
                        maxLength={80}
                        style={[type.body, { flex: 1, color: color.text, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: draft ? color.borderStrong : color.border }]}
                      />
                      {draft.trim() ? (
                        <Pressable onPress={() => addExercise(draft)} accessibilityRole="button" accessibilityLabel="Add exercise" hitSlop={10}>
                          <Ionicons name="add-circle" size={26} color={ACCENT} />
                        </Pressable>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.xs, marginTop: space.md }}>
                      {COMMON_EXERCISES.filter((c) => !exercises.some((e) => e.name === c)).map((c) => (
                        <Pressable
                          key={c}
                          onPress={() => addExercise(c)}
                          accessibilityRole="button"
                          accessibilityLabel={`Add ${c}`}
                          style={({ pressed }) => [{ paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill, backgroundColor: color.surfaceAlt }, pressed && { opacity: 0.6 }]}
                        >
                          <Txt variant="small" c={color.textMuted}>
                            + {c}
                          </Txt>
                        </Pressable>
                      ))}
                    </View>
                  </Section>
                </>
              ) : null}

              {picked.id === "sport" ? (
                <Section label="Which sport?">
                  <TextInput
                    value={sport}
                    onChangeText={setSport}
                    placeholder="Basketball, football, tennis…"
                    placeholderTextColor={color.textFaint}
                    selectionColor={color.text}
                    maxLength={40}
                    style={[type.body, { color: color.text, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: sport ? color.borderStrong : color.border }]}
                  />
                </Section>
              ) : null}

              {picked.distance ? (
                <Section label="How far? (optional)">
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
                    <TextInput
                      value={distance}
                      onChangeText={(t) => setDistance(t.replace(/[^0-9.]/g, ""))}
                      placeholder="0"
                      placeholderTextColor={color.textFaint}
                      selectionColor={color.text}
                      keyboardType="decimal-pad"
                      maxLength={6}
                      accessibilityLabel={`Distance in ${unit === "km" ? "kilometres" : "miles"}`}
                      style={[type.title, { minWidth: 72, color: color.text, paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: distance ? color.borderStrong : color.border }]}
                    />
                    {(["km", "mi"] as const).map((u) => (
                      <Chip key={u} label={u} accent={ACCENT} selected={unit === u} onPress={() => setUnit(u)} />
                    ))}
                  </View>
                </Section>
              ) : null}

              <Section label="How long">
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                  {DURATIONS.map((d) => (
                    <Chip key={d} label={`${d} min`} accent={ACCENT} selected={duration === d} onPress={() => setDuration(d)} />
                  ))}
                </View>
              </Section>

              <Section label="How did it feel? (optional)" hint="Althea uses this to pitch your next session.">
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
                  {EFFORT.map((e) => (
                    <Chip key={e.value} label={e.label} accent={color.teal} selected={difficulty === e.value} onPress={() => setDifficulty(difficulty === e.value ? undefined : e.value)} />
                  ))}
                </View>
              </Section>
            </Animated.View>
          ) : null}

          {error ? (
            <Txt variant="small" c={color.red} style={{ marginTop: space.xl }}>
              {error}
            </Txt>
          ) : null}

          <Button
            label={picked ? `Save · ${workoutName(picked.id, { muscles: MUSCLES.filter((m) => muscles.includes(m.id)).map((m) => m.label), sport, distance: distanceText })}` : "Pick what you did first"}
            icon="checkmark"
            accent={ACCENT}
            loading={saving}
            disabled={!picked || saving}
            onPress={() => void onSave()}
            style={{ marginTop: space.xxxl }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Section({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <Label>{label}</Label>
        {hint ? (
          <Txt variant="small" c={color.textFaint}>
            {hint}
          </Txt>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** One exercise: its name, then sets × reps @ weight as small fields you can skip. */
function ExerciseRow({ exercise, onChange, onRemove }: { exercise: Exercise; onChange: (field: "sets" | "reps" | "weight", text: string) => void; onRemove: () => void }) {
  const field = (f: "sets" | "reps" | "weight", placeholder: string, width: number) => (
    <TextInput
      defaultValue={exercise[f] ? String(exercise[f]) : ""}
      onChangeText={(t) => onChange(f, t)}
      placeholder={placeholder}
      placeholderTextColor={color.textFaint}
      selectionColor={color.text}
      keyboardType={f === "weight" ? "decimal-pad" : "number-pad"}
      maxLength={5}
      accessibilityLabel={`${exercise.name} ${f}`}
      style={[type.body, { width, textAlign: "center", color: color.text, paddingVertical: space.xs, borderBottomWidth: 1, borderBottomColor: color.border }]}
    />
  );
  return (
    <Animated.View entering={FadeIn.duration(250)} style={{ flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: color.border }}>
      <Txt variant="body" style={{ flex: 1 }} numberOfLines={1}>
        {exercise.name}
      </Txt>
      {field("sets", "sets", 44)}
      <Txt variant="small" c={color.textFaint}>
        ×
      </Txt>
      {field("reps", "reps", 44)}
      {field("weight", "kg", 52)}
      <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${exercise.name}`} hitSlop={10}>
        <Ionicons name="close" size={18} color={color.textFaint} />
      </Pressable>
    </Animated.View>
  );
}
