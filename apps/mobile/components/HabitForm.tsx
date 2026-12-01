/**
 * The habit builder.
 *
 * Shared by "new habit" and "edit habit" so the two can't drift apart. It
 * walks the steps that make a habit hold, in order, one section each:
 *
 *   1. What        the habit, and which part of life it belongs to
 *   2. After I…    the anchor: an existing moment it attaches to, and a
 *                  window of the day (a window, never a minute — flexible
 *                  timing keeps habits going better than a rigid slot)
 *   3. Tiny        the version small enough for the worst day; required for
 *                  new habits, because it's what keeps a streak alive
 *   4. How often   every day, certain days, or a number of times a week
 *   5. Why         in the user's words, so it can be played back to them
 *
 * Extras (a backup plan, something to pair it with, the payoff) sit behind
 * one optional fold. The plan is written out as a sentence at the end —
 * "After I pour my coffee, I'll do 2 push-ups." — because stating the plan
 * in full is the implementation intention itself.
 *
 * Composition (docs/design-system.md, "Creating a habit": "this is small
 * enough that I'll actually do it"): each step is a serif question on the
 * page, not a card. The tiny version is the hero. Colour appears only for the
 * part of life it belongs to; every other choice is selected in ivory.
 *
 * The four loop fields keep their database names (cue = anchor, response =
 * tiny version, craving = why, reward = payoff); the UI never uses them.
 */

import { useState, type ReactNode } from "react";
import { Pressable, Switch, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn } from "react-native-reanimated";
import {
  HABIT_CATEGORY_HINTS,
  WELLNESS_CATEGORIES,
  WELLNESS_LABELS,
  basicTidy,
  describeHabitPlan,
  nextMondayKey,
  today,
  MEASURE_UNITS,
} from "@kinextion/shared";
import type { CreateHabitInput, PolishedField } from "@kinextion/shared";

import { Button, Chip, Divider, Field, Label, Txt } from "./ui";
import { categoryColor, color, font, space, tint, type Category } from "../theme";

const DAY_LABELS = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Moments most days already have. Tapping one fills the anchor field. */
const ANCHORS = [
  "After I wake up",
  "After I pour my coffee",
  "After I brush my teeth",
  "When I get to work",
  "After lunch",
  "When I get home",
  "After I get into bed",
];

const WINDOWS: Array<{ value: HabitFormValues["timeWindow"]; label: string }> = [
  { value: "morning", label: "Morning" },
  { value: "midday", label: "Midday" },
  { value: "evening", label: "Evening" },
  { value: "anytime", label: "Any time" },
];

export interface HabitFormValues {
  name: string;
  category: Category;
  /** The anchor: "After I …". */
  cue: string;
  /** Why it matters, in their words. */
  craving: string;
  /** The tiny version. */
  response: string;
  /** Today's payoff. */
  reward: string;
  frequency: "daily" | "weekly" | "custom";
  targetDays: number[];
  perWeekTarget: number;
  timeWindow: "morning" | "midday" | "evening" | "anytime";
  fullVersion: string;
  backupPlan: string;
  pairWith: string;
  /** New habits only: start today, or on the coming Monday. */
  start: "today" | "monday";
  /** A reminder at the start of its part of the day. */
  reminderEnabled: boolean;
  /** Count an amount ("8 glasses") rather than yes/no. Numbers as typed. */
  measureOn: boolean;
  measureTarget: string;
  measureTiny: string;
  measureUnit: string;
}

export function emptyHabitForm(): HabitFormValues {
  return {
    name: "",
    category: "physical",
    cue: "",
    craving: "",
    response: "",
    reward: "",
    frequency: "daily",
    targetDays: [],
    perWeekTarget: 3,
    timeWindow: "anytime",
    fullVersion: "",
    backupPlan: "",
    pairWith: "",
    start: "today",
    reminderEnabled: true,
    measureOn: false,
    measureTarget: "",
    measureTiny: "",
    measureUnit: "",
  };
}

/** Strip empty optional fields — the API would rather have them absent. */
export function toCreateInput(values: HabitFormValues): CreateHabitInput {
  const trimmed = (s: string) => (s.trim() ? s.trim() : undefined);
  return {
    name: values.name.trim(),
    category: values.category,
    cue: trimmed(values.cue),
    craving: trimmed(values.craving),
    response: trimmed(values.response),
    reward: trimmed(values.reward),
    frequency: values.frequency,
    targetDays: values.frequency === "custom" ? values.targetDays : undefined,
    perWeekTarget: values.frequency === "weekly" ? values.perWeekTarget : undefined,
    timeWindow: values.timeWindow,
    fullVersion: trimmed(values.fullVersion),
    backupPlan: trimmed(values.backupPlan),
    pairWith: trimmed(values.pairWith),
    startsOn: values.start === "monday" ? nextMondayKey(today()) : undefined,
    reminderEnabled: values.reminderEnabled,
    // Always sent, so turning the amount off on an edit clears it.
    ...measureFields(values),
  };
}

function measureFields(values: HabitFormValues) {
  const num = (s: string) => {
    const n = Number(s.replace(",", "."));
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const target = values.measureOn ? num(values.measureTarget) : null;
  return {
    measureTarget: target,
    measureTiny: target ? num(values.measureTiny) : null,
    measureUnit: target ? values.measureUnit.trim() || null : null,
  };
}

export function HabitForm({
  values,
  onChange,
  onSubmit,
  submitLabel,
  saving,
  error,
  isNew = false,
  readings,
}: {
  values: HabitFormValues;
  onChange: (next: HabitFormValues) => void;
  onSubmit: () => void;
  submitLabel: string;
  saving?: boolean;
  error?: string | null;
  /** New habits require a tiny version and can start on Monday. Existing
   *  ones built before the tiny version existed can still be saved. */
  isNew?: boolean;
  /**
   * Kinextion's tidied reading of each field, and the raw text it was read
   * from. Shown under a field while that field is unchanged, so the tidy-up
   * is visible rather than silent.
   */
  readings?: Partial<Record<PolishedField, { from: string; text: string }>>;
}) {
  // Open by default when the user has already filled an extra, so editing
  // never hides content behind a collapsed section.
  const [showExtras, setShowExtras] = useState(Boolean(values.backupPlan || values.pairWith || values.reward));

  const accent = categoryColor[values.category];
  const set = <K extends keyof HabitFormValues>(key: K, value: HabitFormValues[K]) => onChange({ ...values, [key]: value });

  const isMonday = nextMondayKey(today()) === today();
  const missingTiny = isNew && values.response.trim().length === 0;
  const canSubmit = values.name.trim().length > 0 && !missingTiny && !saving;
  /** The reading for a field, if it still applies to what's in the box. */
  const readingFor = (field: PolishedField): string | null => {
    const r = readings?.[field];
    if (!r || r.from !== values[field]) return null;
    return r.text.trim() && r.text.trim() !== values[field].trim() ? r.text : null;
  };
  /** What the app will show for a field: the reading, else a basic tidy. */
  const shown = (field: PolishedField) => readingFor(field) ?? basicTidy(values[field]);
  const preview = describeHabitPlan({
    ...values,
    cue: shown("cue"),
    response: shown("response"),
    backupPlan: shown("backupPlan"),
  });

  return (
    <View>
      {/* ── 1. What ─────────────────────────────────────────────────── */}
      <Step n={1} title="What will you do?" first>
        <Field
          label="The habit"
          quiet
          value={values.name}
          onChangeText={(v) => set("name", v)}
          placeholder="Push-ups"
          maxLength={100}
          hint="Name it as the thing you do, not the outcome you want."
        />
        <Group label="Part of life">
          <Choices>
            {WELLNESS_CATEGORIES.map((c) => (
              <Chip
                key={c}
                label={WELLNESS_LABELS[c]}
                accent={categoryColor[c as Category]}
                selected={values.category === c}
                onPress={() => set("category", c as Category)}
              />
            ))}
          </Choices>
          <Hint>{HABIT_CATEGORY_HINTS[values.category]}</Hint>
        </Group>
      </Step>

      {/* ── 2. After I… ─────────────────────────────────────────────── */}
      <Step n={2} title="When does it happen?" body="Attach it to something you already do every day.">
        <Field label="When does it happen?" quiet value={values.cue} onChangeText={(v) => set("cue", v)} placeholder="After I pour my coffee" maxLength={200} />
        <Reading text={readingFor("cue")} />
        <Choices>
          {ANCHORS.map((a) => (
            <Chip key={a} label={a} selected={values.cue === a} onPress={() => set("cue", a)} />
          ))}
        </Choices>
        <Group label="Part of the day">
          <Choices>
            {WINDOWS.map((w) => (
              <Chip key={w.value} label={w.label} selected={values.timeWindow === w.value} onPress={() => set("timeWindow", w.value)} />
            ))}
          </Choices>
          {values.timeWindow === "anytime" ? (
            <Hint>Any-time habits only appear in the evening "still open" nudge.</Hint>
          ) : (
            <SwitchRow label="Remind me when this part of the day starts" value={values.reminderEnabled} onChange={(v) => set("reminderEnabled", v)} />
          )}
        </Group>
      </Step>

      {/* ── 3. Tiny version ────────────────────────────────────────── */}
      {/* Asked as a pair, usual version first, because people think in
          their normal version; the tiny one only makes sense next to it.
          The tiny one is the hero: it's what the habit is on a hard day. */}
      <Step
        n={3}
        title="What still counts on a bad day?"
        body="Some days you'll be tired, busy or not feeling it. Decide now what still counts, so a bad day never breaks the habit."
      >
        <Field
          label="Your usual version (optional)"
          value={values.fullVersion}
          onChangeText={(v) => set("fullVersion", v)}
          placeholder={tinyExampleFor(values.name).full}
          maxLength={200}
        />
        <Field
          label={isNew ? "Your tiny version" : "Your tiny version (recommended)"}
          value={values.response}
          onChangeText={(v) => set("response", v)}
          placeholder={tinyExampleFor(values.name).tiny}
          maxLength={200}
          hint="The easiest version that still counts. Doing it keeps your streak."
        />
        <Reading text={readingFor("response")} />
        <TinyExamples name={values.name} />

        {/* Amounts: for habits people count, like water, pages or minutes. */}
        <SwitchRow label="Count an amount instead" detail="For things like glasses of water, pages or minutes" value={values.measureOn} onChange={(v) => set("measureOn", v)} />
        {values.measureOn ? (
          <Animated.View entering={FadeIn.duration(200)} style={{ gap: space.md }}>
            <View style={{ flexDirection: "row", gap: space.md }}>
              <View style={{ flex: 1 }}>
                <Field label="Usual amount" value={values.measureTarget} onChangeText={(v) => set("measureTarget", v.replace(/[^0-9.,]/g, ""))} placeholder="8" maxLength={7} />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Tiny amount" value={values.measureTiny} onChangeText={(v) => set("measureTiny", v.replace(/[^0-9.,]/g, ""))} placeholder="2" maxLength={7} />
              </View>
            </View>
            <Choices>
              {MEASURE_UNITS.map((u) => (
                <Chip key={u} label={u} selected={values.measureUnit === u} onPress={() => set("measureUnit", u)} />
              ))}
            </Choices>
            <Hint>Log how much each day. The usual amount is done, the tiny amount still counts.</Hint>
          </Animated.View>
        ) : null}
      </Step>

      {/* ── 4. How often ───────────────────────────────────────────── */}
      <Step n={4} title="How often?">
        <Choices>
          {(
            [
              ["daily", "Every day"],
              ["custom", "Certain days"],
              ["weekly", "Times a week"],
            ] as const
          ).map(([f, label]) => (
            <Chip key={f} label={label} selected={values.frequency === f} onPress={() => set("frequency", f)} />
          ))}
        </Choices>

        {values.frequency === "custom" ? (
          <Animated.View entering={FadeIn.duration(200)} style={{ flexDirection: "row", justifyContent: "space-between" }}>
            {DAY_LABELS.map((label, index) => {
              const on = values.targetDays.includes(index);
              return (
                <Pressable
                  key={index}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    set("targetDays", on ? values.targetDays.filter((d) => d !== index) : [...values.targetDays, index].sort());
                  }}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={DAY_NAMES[index]}
                  hitSlop={4}
                  style={({ pressed }) => [
                    {
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: on ? color.ink : "transparent",
                      borderWidth: on ? 0 : 1,
                      borderColor: color.borderStrong,
                    },
                    pressed && { opacity: 0.6 },
                  ]}
                >
                  <Txt variant="label" c={on ? color.onInk : color.textMuted}>
                    {label}
                  </Txt>
                </Pressable>
              );
            })}
          </Animated.View>
        ) : null}

        {values.frequency === "weekly" ? (
          <Animated.View entering={FadeIn.duration(200)} style={{ gap: space.sm }}>
            <Choices>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <Chip key={n} label={n === 1 ? "Once" : `${n} times`} selected={values.perWeekTarget === n} onPress={() => set("perWeekTarget", n)} />
              ))}
            </Choices>
            <Hint>Any days that suit you. It leaves your list once the week&apos;s done.</Hint>
          </Animated.View>
        ) : null}
      </Step>

      {/* ── 5. Why ─────────────────────────────────────────────────── */}
      <Step n={5} title="Why does this matter to you?" body="In your words. Kinextion will say it back to you on the days it's hard.">
        <Field label="Why does this matter to you?" quiet value={values.craving} onChangeText={(v) => set("craving", v)} placeholder="I think more clearly after moving" maxLength={200} multiline />
        <Reading text={readingFor("craving")} />
      </Step>

      {/* ── Extras, optional ───────────────────────────────────────── */}
      <View style={{ marginTop: space.xxxl }}>
        <Divider />
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            setShowExtras((v) => !v);
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded: showExtras }}
          style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.lg }, pressed && { opacity: 0.55 }]}
        >
          <View style={{ flex: 1 }}>
            <Txt variant="bodyStrong">Make it stick</Txt>
            <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
              A backup plan, something to pair it with, the payoff. All optional.
            </Txt>
          </View>
          <Ionicons name={showExtras ? "chevron-up" : "chevron-down"} size={18} color={color.textFaint} />
        </Pressable>
        <Divider />
      </View>

      {showExtras ? (
        <Animated.View entering={FadeIn.duration(220)} style={{ gap: space.xl, marginTop: space.xl }}>
          <Field
            label="If something gets in the way"
            value={values.backupPlan}
            onChangeText={(v) => set("backupPlan", v)}
            placeholder="If I get home late, I'll do the tiny version before dinner"
            maxLength={300}
            hint="Plan for the most likely obstacle now, so you don't have to think later."
          />
          <Reading text={readingFor("backupPlan")} />
          <Field label="Pair it with" value={values.pairWith} onChangeText={(v) => set("pairWith", v)} placeholder="Only listen to my podcast on the walk" maxLength={200} />
          <Field label="Today's payoff" value={values.reward} onChangeText={(v) => set("reward", v)} placeholder="Coffee when I get back" maxLength={200} />
        </Animated.View>
      ) : null}

      {/* ── Start ──────────────────────────────────────────────────── */}
      {isNew && !isMonday ? (
        <Group label="Start" style={{ marginTop: space.xxxl }}>
          <Choices>
            <Chip label="Today" selected={values.start === "today"} onPress={() => set("start", "today")} />
            <Chip label="Monday, a fresh start" selected={values.start === "monday"} onPress={() => set("start", "monday")} />
          </Choices>
        </Group>
      ) : null}

      {/* ── The plan, written out: the sentence the whole form exists to make ── */}
      {values.name.trim() ? (
        <View style={{ marginTop: space.section }} accessible accessibilityLabel={`Your plan. ${preview.plan} ${preview.extras.join(" ")}`}>
          <View style={{ width: 24, height: 2, backgroundColor: accent, marginBottom: space.lg }} />
          <Label>Your plan</Label>
          <Txt variant="title" style={{ marginTop: space.sm }}>
            {preview.plan}
          </Txt>
          {preview.extras.map((line) => (
            <Txt key={line} variant="small" c={color.textMuted} style={{ marginTop: space.xs }}>
              {line}
            </Txt>
          ))}
        </View>
      ) : null}

      <View style={{ marginTop: space.xxxl, gap: space.md }}>
        {error ? (
          <Txt variant="small" c={color.red}>
            {error}
          </Txt>
        ) : null}

        {missingTiny && values.name.trim() ? (
          <Pressable onPress={() => set("response", values.name.trim())} accessibilityRole="button" hitSlop={8}>
            <Txt variant="small" c={color.textMuted}>
              Add a tiny version to save it. Not sure? Tap here to use the habit itself for now.
            </Txt>
          </Pressable>
        ) : null}

        <Button label={submitLabel} loading={saving} disabled={!canSubmit} onPress={onSubmit} />
      </View>
    </View>
  );
}

// ─── Layout pieces ────────────────────────────────────────────────────────────

/** One step: a small number, a serif question, then its answers. Hairline above, no box. */
function Step({ n, title, body, first, children }: { n: number; title: string; body?: string; first?: boolean; children: ReactNode }) {
  return (
    <View style={{ marginTop: first ? 0 : space.xxxl }}>
      {first ? null : <Divider />}
      <View style={{ paddingTop: first ? 0 : space.xxl, gap: space.lg }}>
        <View>
          <Txt variant="small" c={color.textFaint} style={{ fontFamily: font.serif, fontSize: 15 }}>
            {n} of 5
          </Txt>
          <Txt variant="title" accessibilityRole="header" style={{ marginTop: space.xs }}>
            {title}
          </Txt>
          {body ? (
            <Txt variant="body" c={color.textMuted} style={{ marginTop: space.sm }}>
              {body}
            </Txt>
          ) : null}
        </View>
        {children}
      </View>
    </View>
  );
}

function Group({ label, children, style }: { label: string; children: ReactNode; style?: object }) {
  return (
    <View style={[{ gap: space.sm, marginTop: space.sm }, style]}>
      <Label>{label}</Label>
      {children}
    </View>
  );
}

function Choices({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>{children}</View>;
}

function Hint({ children }: { children: ReactNode }) {
  return (
    <Txt variant="small" c={color.textMuted}>
      {children}
    </Txt>
  );
}

function SwitchRow({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.xs }}>
      <View style={{ flex: 1 }}>
        <Txt variant="body">{label}</Txt>
        {detail ? (
          <Txt variant="small" c={color.textMuted} style={{ marginTop: 2 }}>
            {detail}
          </Txt>
        ) : null}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => {
          void Haptics.selectionAsync();
          onChange(v);
        }}
        accessibilityLabel={label}
        trackColor={{ false: color.surfaceAlt, true: tint(color.green, 0.6) }}
        thumbColor={color.text}
        ios_backgroundColor={color.surfaceAlt}
      />
    </View>
  );
}

/** "How Kinextion reads this": the tidied version, under the user's own. */
function Reading({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Txt variant="small" c={color.textMuted} style={{ marginTop: -space.sm }}>
      How Kinextion reads this: <Txt variant="small">{text}</Txt>
    </Txt>
  );
}

// ─── Tiny version examples ────────────────────────────────────────────────────

const TINY_EXAMPLES: Array<{ match: RegExp; full: string; tiny: string }> = [
  { match: /push|press/i, full: "10 push-ups", tiny: "5 push-ups on your knees" },
  { match: /read|book|page/i, full: "Read for 20 minutes", tiny: "Read one page" },
  { match: /walk|step/i, full: "A 30-minute walk", tiny: "Walk to the end of the street" },
  { match: /run|jog/i, full: "A 5k run", tiny: "Put on your running shoes and jog one block" },
  { match: /journal|write|diary/i, full: "Write a page", tiny: "Write one sentence" },
  { match: /meditat|breath|mindful/i, full: "10 minutes of meditation", tiny: "Three slow breaths" },
  { match: /gym|lift|train|workout|strength/i, full: "A full gym session", tiny: "Put on your gear and do one warm-up set" },
  { match: /water|drink|hydrat/i, full: "8 glasses of water", tiny: "One glass when you wake up" },
  { match: /stretch|yoga|mobil/i, full: "20 minutes of yoga", tiny: "One minute of stretching" },
  { match: /sleep|bed|phone|screen/i, full: "Phone away by 10pm", tiny: "Phone on the charger across the room" },
];

/** The example closest to what they're building, push-ups if nothing matches. */
function tinyExampleFor(name: string) {
  return TINY_EXAMPLES.find((e) => e.match.test(name)) ?? TINY_EXAMPLES[0];
}

/**
 * Worked examples: the closest one to their habit first, then two others,
 * so the idea ("the same habit, made tiny") is obvious at a glance. Two
 * columns on the page, the tiny side brighter.
 */
function TinyExamples({ name }: { name: string }) {
  const first = tinyExampleFor(name);
  const rest = TINY_EXAMPLES.filter((e) => e !== first).slice(0, 2);
  return (
    <View>
      <View style={{ flexDirection: "row", gap: space.lg, paddingBottom: space.sm }}>
        <Txt variant="label" c={color.textFaint} style={{ flex: 1 }}>
          Usual
        </Txt>
        <Txt variant="label" c={color.textFaint} style={{ flex: 1 }}>
          Tiny
        </Txt>
      </View>
      {[first, ...rest].map((e) => (
        <View key={e.full}>
          <Divider />
          <View style={{ flexDirection: "row", gap: space.lg, paddingVertical: space.sm }} accessible accessibilityLabel={`${e.full}, made tiny: ${e.tiny}`}>
            <Txt variant="small" c={color.textMuted} style={{ flex: 1 }}>
              {e.full}
            </Txt>
            <Txt variant="small" style={{ flex: 1 }}>
              {e.tiny}
            </Txt>
          </View>
        </View>
      ))}
    </View>
  );
}
