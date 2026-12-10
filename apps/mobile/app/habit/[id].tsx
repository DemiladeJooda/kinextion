/**
 * Edit a habit, or retire it.
 *
 * Retiring archives rather than deletes. The distinction matters: someone who
 * kept a habit for three weeks and then stopped has three weeks of history
 * worth keeping, and a delete would take the streak, the completion rate and
 * the therapist report's view of that period with it. Archiving removes the
 * habit from today and from the score's denominator, and leaves the past
 * exactly as it was.
 *
 * Composition: the habit name in the serif, its numbers and calendar on the
 * page, how it adds up to the bigger goal (with one sourced finding), then the
 * plan to change, then where it connects, then retiring. No
 * cards; hairlines and space divide the sections.
 */

import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

import { WELLNESS_LABELS, activityFor, type DisplayFields, type PolishedField } from "@kinextion/shared";
import { HabitProgress } from "../../components/ProgressCards";
import { HabitConnections } from "../../components/HabitConnections";
import { HabitStory, pathSteps } from "../../components/HabitPath";
import { useMe } from "../../components/Presence";
import {
  HabitForm,
  toCreateInput,
  type HabitFormValues,
} from "../../components/HabitForm";
import { Divider, EmptyState, Row, Txt } from "../../components/ui";
import { useAppState } from "../../lib/store";
import { categoryColor, color, space } from "../../theme";

export default function EditHabitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { habits, editHabit, archiveHabit, showStreaks } = useAppState();
  const me = useMe();

  const habit = habits.find((h) => h.id === id);

  const [values, setValues] = useState<HabitFormValues | null>(
    habit
      ? {
          name: habit.name,
          category: habit.category,
          cue: habit.cue ?? "",
          craving: habit.craving ?? "",
          response: habit.response ?? "",
          reward: habit.reward ?? "",
          frequency:
            (habit.frequency as HabitFormValues["frequency"]) ?? "daily",
          targetDays: habit.targetDays ?? [],
          perWeekTarget: habit.perWeekTarget ?? 1,
          timeWindow: habit.timeWindow,
          fullVersion: habit.fullVersion ?? "",
          backupPlan: habit.backupPlan ?? "",
          pairWith: habit.pairWith ?? "",
          start: "today",
          reminderEnabled: habit.reminderEnabled,
          measureOn: Boolean(habit.measure),
          measureTarget: habit.measure ? String(habit.measure.target) : "",
          measureTiny: habit.measure?.tiny ? String(habit.measure.tiny) : "",
          measureUnit: habit.measure?.unit ?? "",
        }
      : null,
  );
  const activity = habit ? activityFor(habit.name) : null;
  const note = habit ? introFor(habit) : null;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const header = (
    <Stack.Screen
      options={{
        title: "",
        headerStyle: { backgroundColor: color.bg },
        headerShadowVisible: false,
        headerTintColor: color.text,
        headerBackTitle: "Back",
      }}
    />
  );

  if (!habit || !values) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: color.bg }}
        edges={["bottom"]}
      >
        {header}
        <View style={{ padding: space.gutter }}>
          <EmptyState
            icon="help-circle-outline"
            title="Habit not found"
            body="It may have been archived. Pull to refresh on the habits tab."
          />
        </View>
      </SafeAreaView>
    );
  }

  const onSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await editHabit(habit.id, toCreateInput(values));
      router.back();
    } catch {
      setError("Couldn't save those changes. Try again.");
      setSaving(false);
    }
  };

  const onArchive = () => {
    Alert.alert(
      `Retire "${habit.name}"?`,
      "It comes off today's list and stops counting toward your score. Your logs and streak history are kept.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Retire",
          style: "destructive",
          onPress: () => {
            void (async () => {
              try {
                await archiveHabit(habit.id);
                router.back();
              } catch {
                setError("Couldn't retire that habit. Try again.");
              }
            })();
          },
        },
      ],
    );
  };

  const progress = (
    <View style={{ marginTop: space.xxxl }}>
      <HabitProgress habit={habit} showStreaks={showStreaks} />
    </View>
  );
  // Where this small thing leads, and the research that says it can.
  const story = (
    <View style={{ marginTop: space.section }}>
      <HabitStory
        habit={{ name: habit.name, anchor: habit.cue, tiny: habit.response, full: habit.fullVersion, category: habit.category }}
        steps={pathSteps({
          tiny: habit.display.response || habit.response,
          name: habit.name,
          identity: me.identity ? `I'm ${me.identity.replace(/\.$/, "")}` : null,
          why: habit.display.craving || habit.craving,
        })}
        accent={categoryColor[habit.category]}
      />
    </View>
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: color.bg }}
      edges={["bottom"]}
    >
      {header}

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: space.gutter,
            paddingTop: space.md,
            paddingBottom: space.section,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: categoryColor[habit.category] }} />
            <Txt variant="label" c={color.textMuted}>
              {WELLNESS_LABELS[habit.category]}
            </Txt>
          </View>
          <Txt variant="display" accessibilityRole="header" style={{ marginTop: space.sm }}>
            {habit.name}
          </Txt>
          {note ? (
            <Txt variant="body" c={color.textMuted} style={{ marginTop: space.sm }}>
              {note}
            </Txt>
          ) : null}

          {/* Until there's something to show, where this leads comes before an empty chart. */}
          {habit.month.kept === 0 && !habit.consistency ? (
            <>
              {story}
              {progress}
            </>
          ) : (
            <>
              {progress}
              {story}
            </>
          )}

          <View style={{ marginTop: space.xxxl }}>
            <Divider />
            {/* Your real curve so far, and a few ways it could go from here. */}
            <Row
              title="Where this could go"
              detail="Your days so far, and when it might start to feel automatic"
              onPress={() => router.push(`/simulate?habit=${habit.id}` as never)}
            />
            {activity ? (
              <Row
                title="See yourself doing this"
                detail="Your avatar, doing it"
                onPress={() => router.push(`/avatar?activity=${activity.id}` as never)}
              />
            ) : null}
          </View>

          <View style={{ marginTop: space.section, marginBottom: space.xxxl }}>
            <Txt variant="title" accessibilityRole="header">
              Change the plan
            </Txt>
            <Txt variant="body" c={color.textMuted} style={{ marginTop: space.sm }}>
              Shrink it until it&apos;s easy. That&apos;s usually the fix. Changes never reset its history.
            </Txt>
          </View>

          <HabitForm
            readings={readingsOf(habit)}
            values={values}
            onChange={setValues}
            onSubmit={() => void onSave()}
            submitLabel="Save changes"
            saving={saving}
            error={error}
          />

          <HabitConnections
            habitId={habit.id}
            autoLog={habit.autoLog}
            onAutoLog={(next) => editHabit(habit.id, { autoLog: next })}
          />

          <View style={{ marginTop: space.section }}>
            <Divider />
            <Row
              title="Retire this habit"
              detail="Keeps every log you've made. It just stops asking you about it."
              trailing={<Ionicons name="archive-outline" size={18} color={color.textMuted} />}
              onPress={onArchive}
              divider={false}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/**
 * One line under the name, only when there's something the numbers don't
 * say yet: a habit with nothing logged.
 */
function introFor(habit: { month: { kept: number; due: number }; consistency: number | null }): string | null {
  if (habit.month.due === 0 && habit.consistency === null) return "Nothing logged yet. The first day can be the tiny version.";
  return null;
}

/** The AI's reading of each field it tidied, with the text it came from. */
function readingsOf(habit: {
  cue: string;
  response: string | null;
  craving: string | null;
  backupPlan: string | null;
  display: DisplayFields;
}) {
  const raw: Record<PolishedField, string> = {
    cue: habit.cue ?? "",
    response: habit.response ?? "",
    craving: habit.craving ?? "",
    backupPlan: habit.backupPlan ?? "",
  };
  return Object.fromEntries(
    habit.display.polishedByAi.map((f) => [
      f,
      { from: raw[f], text: habit.display[f] },
    ]),
  ) as Partial<Record<PolishedField, { from: string; text: string }>>;
}
