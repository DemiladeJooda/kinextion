/**
 * "What we're noticing": what your numbers mean, said in sentences, with a
 * guide to ask about each one.
 *
 * Every connected source feeds the same readings (Oura, WHOOP, Strava, Apple
 * Health, Health Connect), plus what the user logs themselves: workouts and
 * mood. On Today they're not a wall of tiles. A dashboard of figures asks you
 * to do the interpreting, which is the job people hoped the app would do.
 * So Today leads with observations (week-on-week changes worked out here by
 * weekInsights, and the server's longer-range patterns), each one tap from
 * asking the guide it belongs to what to do about it. Up to three figures sit
 * underneath as evidence. The full set lives behind "All your data".
 */


import { useEffect, useState } from "react";
import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { GUIDES, type GuideId } from "@kinextion/ai-core";
import Animated, { FadeInDown } from "react-native-reanimated";
import {
  METRIC_META,
  MIN_WEEK_READINGS,
  addDays,
  formatMinutes,
  localDateKey,
  summarizeWeeks,
  weekInsights,
  type DailyReading,
  type WeekStat,
} from "@kinextion/shared";

import { Label, Row, TextLink, Txt } from "./ui";
import { askHref } from "./GuideBrief";
import { useApi } from "../hooks/useApi";
import { sampleHealth, showsSampleHealth } from "../lib/sample-health";
import { color, guideColor, space } from "../theme";

type Icon = keyof typeof Ionicons.glyphMap;

const thousands = (n: number) => Math.round(n).toLocaleString("en-US");

/** The tiles in the order shown, each with how its figure reads. */
const TILES: {
  key: string;
  label: string;
  icon: Icon;
  accent: string;
  per: string;
  format: (v: number, pair?: number) => string;
  pairWith?: string;
}[] = [
  { key: "resting_heart_rate", label: "Resting heart rate", icon: "heart", accent: color.red, per: "avg", format: (v) => `${Math.round(v)} bpm` },
  {
    key: "blood_pressure_systolic",
    label: "Blood pressure",
    icon: "pulse",
    accent: color.pink,
    per: "avg",
    pairWith: "blood_pressure_diastolic",
    format: (v, d) => `${Math.round(v)}/${Math.round(d ?? 0)}`,
  },
  { key: "steps", label: "Steps", icon: "footsteps", accent: color.green, per: "a day", format: (v) => thousands(v) },
  { key: "sleep_duration", label: "Sleep", icon: "moon", accent: color.blue, per: "a night", format: (v) => formatMinutes(v) },
  { key: "hrv", label: "HRV", icon: "analytics", accent: color.purple, per: "avg", format: (v) => `${Math.round(v)} ms` },
  { key: "readiness", label: "Readiness", icon: "battery-charging", accent: color.teal, per: "avg", format: (v) => `${Math.round(v)}` },
  { key: "recovery", label: "Recovery", icon: "battery-charging", accent: color.teal, per: "avg", format: (v) => `${Math.round(v)}%` },
  { key: "sleep_score", label: "Sleep score", icon: "bed", accent: color.blue, per: "avg", format: (v) => `${Math.round(v)}` },
  { key: "active_calories", label: "Active calories", icon: "flame", accent: color.amber, per: "a day", format: (v) => thousands(v) },
  { key: "weight", label: "Weight", icon: "body", accent: color.textMuted, per: "avg", format: (v) => `${v.toFixed(1)} kg` },
  { key: "mood", label: "Mood", icon: "happy", accent: color.pink, per: "avg", format: (v) => `${v.toFixed(1)}/10` },
];

/** What connecting a source would add, named the way people say it. */
const WANTED: { keys: string[]; label: string }[] = [
  { keys: ["resting_heart_rate", "hrv"], label: "Heart rate" },
  { keys: ["blood_pressure_systolic"], label: "Blood pressure" },
  { keys: ["sleep_duration", "sleep_score"], label: "Sleep" },
  { keys: ["steps"], label: "Steps" },
];

const INSIGHT_ACCENT: Record<string, string> = {
  sleep_duration: color.blue,
  steps: color.green,
  resting_heart_rate: color.red,
  hrv: color.purple,
  blood_pressure_systolic: color.pink,
  weight: color.textMuted,
  mood: color.purple,
  workout: color.amber,
};

interface Loaded {
  stats: Record<string, WeekStat>;
  workouts: { days: number[]; count: number; previousCount: number; minutes: number };
  insights: { key: string; text: string; metric: string; accent: string }[];
  /** Showing sample numbers because nothing is connected yet (development only). */
  sample: boolean;
}

/** Whose question each reading is. Body things go to Althea; sleep and mood to Kairo. */
const GUIDE_FOR: Record<string, GuideId> = {
  sleep_duration: "kairo",
  sleep_score: "kairo",
  mood: "kairo",
  pattern: "kairo",
};

/** The figures worth showing as evidence, in order. */
const GLANCE = ["sleep_duration", "steps", "resting_heart_rate", "hrv", "mood", "readiness", "recovery"];

export function YourNumbers({
  onSeeAll,
  onConnect,
  onAsk,
  score,
}: {
  onSeeAll: () => void;
  onConnect: () => void;
  /** Opens a guide with a question about one observation. */
  onAsk: (href: string) => void;
  /** The period's score, said as a sentence rather than a tile. */
  score: { average: number; label: string; today: number | null } | null;
}) {
  const api = useApi();
  const [data, setData] = useState<Loaded | null>(null);

  useEffect(() => {
    const todayKey = localDateKey();
    const from = addDays(todayKey, -14);
    void (async () => {
      const integrations = await api.listIntegrations().catch(() => null);
      const sample = integrations ? showsSampleHealth(integrations.integrations) : false;
      const [metrics, realWorkouts, realMoods, patterns] = await Promise.all([
        (sample ? sampleHealth.metrics({ from }) : api.listMetrics({ from })).catch(() => []),
        api.listWorkouts(40).catch(() => []),
        api.listMoodEntries(30).catch(() => []),
        (sample ? sampleHealth.patterns() : api.listPatterns()).catch(() => []),
      ]);
      // What they've really logged always wins; samples only fill a blank.
      const logged = sample && realWorkouts.length === 0 ? await sampleHealth.workouts(40) : realWorkouts;
      const moods = sample && realMoods.length === 0 ? await sampleHealth.moods(30) : realMoods;

      const readings: DailyReading[] = [
        ...metrics.map((m) => ({ metricType: m.metricType, date: m.date.slice(0, 10), value: m.value })),
        ...moods.map((m) => ({ metricType: "mood", date: localDateKey(new Date(m.createdAt)), value: m.mood })),
      ];
      const stats = summarizeWeeks(readings, todayKey);

      // Sessions per day: what they logged, plus a tracked workout on a day
      // with no log (so a synced run counts once, not twice).
      const perDay = new Map<string, number>();
      for (const w of logged) {
        const key = localDateKey(new Date(w.createdAt));
        perDay.set(key, (perDay.get(key) ?? 0) + 1);
      }
      const tracked = metrics.filter((m) => m.metricType === "workout" && m.value > 0);
      for (const m of tracked) {
        const key = m.date.slice(0, 10);
        if (!perDay.has(key)) perDay.set(key, 1);
      }
      const count = (offsets: number[]) => offsets.reduce((sum, o) => sum + (perDay.get(addDays(todayKey, o)) ?? 0), 0);
      const thisWeek = Array.from({ length: 7 }, (_, i) => i - 6);
      const minutes =
        logged
          .filter((w) => localDateKey(new Date(w.createdAt)) >= addDays(todayKey, -6))
          .reduce((sum, w) => sum + (w.duration ?? 0), 0) || (stats.workout?.value ?? 0) * (stats.workout?.readings ?? 0);
      const workouts = {
        days: thisWeek.map((o) => perDay.get(addDays(todayKey, o)) ?? 0),
        count: count(thisWeek),
        previousCount: count(thisWeek.map((o) => o - 7)),
        minutes,
      };

      const local = weekInsights(stats, workouts, todayKey).map((i) => ({
        key: i.text,
        text: i.text,
        metric: i.metricType,
        accent: INSIGHT_ACCENT[i.metricType] ?? color.teal,
      }));
      const longer = patterns.map((p) => ({ key: p.summary, text: p.summary, metric: "pattern", accent: color.pink }));
      setData({ stats, workouts, insights: [...local.slice(0, 2), ...longer.slice(0, 1)], sample });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data) return null;

  const glance = GLANCE.flatMap((key) => {
    const t = TILES.find((x) => x.key === key);
    const stat = data.stats[key];
    if (!t || !stat || stat.value === null) return [];
    return [{ key, label: t.label, accent: t.accent, value: t.format(stat.value), change: statChange(key, stat) }];
  }).slice(0, 3);
  const missing = WANTED.filter((w) => !w.keys.some((k) => data.stats[k]?.value != null));
  const nothingYet = glance.length === 0 && data.insights.length === 0 && data.workouts.count === 0;

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={{ gap: space.lg }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
        <Label>What we&apos;re noticing</Label>
        {data.sample ? (
          <Txt variant="small" c={color.amber}>
            Sample data
          </Txt>
        ) : null}
        <View style={{ flex: 1 }} />
        {!nothingYet ? <TextLink label="All your data" muted onPress={onSeeAll} /> : null}
      </View>

      {score ? (
        <Txt variant="body" c={color.textMuted}>
          You&apos;re at{" "}
          <Txt variant="bodyStrong" c={color.text}>
            {score.average}
          </Txt>{" "}
          out of 100 {score.label}
          {score.today !== null ? `, and ${score.today} today` : ""}. It moves with your habits, check-ins, sleep and movement.
        </Txt>
      ) : null}

      {data.insights.map((i, n) => {
        const guide = GUIDE_FOR[i.metric] ?? "altheo";
        return (
          <Animated.View key={i.key} entering={FadeInDown.delay(80 * n).duration(400)} style={{ flexDirection: "row", gap: space.lg }}>
            <View style={{ width: 3, borderRadius: 2, backgroundColor: i.accent }} />
            <View style={{ flex: 1, gap: space.sm }}>
              <Txt variant="body">{i.text}</Txt>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: guideColor[guide] }} />
                <TextLink
                  label={`Ask ${GUIDES[guide].name} what to do with this`}
                  muted
                  onPress={() => onAsk(askHref(guide, `I saw this on my Today screen: "${i.text}" What does that mean for me, and is there one thing I should change?`))}
                />
              </View>
            </View>
          </Animated.View>
        );
      })}

      {glance.length > 0 ? (
        <View style={{ flexDirection: "row", gap: space.lg, marginTop: space.xs }}>
          {glance.map((g) => {
            const changeColor = !g.change || g.change.good === null ? color.textFaint : g.change.good ? color.green : color.amber;
            return (
              <View key={g.key} style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={`${g.label}: ${g.value}${g.change ? `, ${g.change.text}` : ""}`}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: g.accent }} />
                  <Txt variant="small" c={color.textMuted} numberOfLines={1}>
                    {g.label}
                  </Txt>
                </View>
                <Txt variant="heading">{g.value}</Txt>
                <Txt variant="small" c={changeColor} numberOfLines={1}>
                  {g.change ? (g.change.text === "steady" ? "Steady" : `${g.change.up ? "Up" : "Down"} ${g.change.text}`) : "This week"}
                </Txt>
              </View>
            );
          })}
        </View>
      ) : null}

      {data.sample || missing.length > 0 ? (
        <Row
          title={data.sample ? "These are sample numbers" : nothingYet ? "Bring your numbers in" : `Add ${listOf(missing.map((m) => m.label.toLowerCase()))}`}
          detail={data.sample ? "Connect a source in You and yours replace them" : "Apple Health, Health Connect, Oura or WHOOP, in You"}
          onPress={onConnect}
          divider={false}
        />
      ) : null}

      {data.insights.length > 0 ? (
        <Txt variant="small" c={color.textFaint}>
          Patterns in your own data, not medical advice.
        </Txt>
      ) : null}
    </Animated.View>
  );
}

/** "a, b and c" */
function listOf(items: string[]): string {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

interface Change {
  text: string;
  /** Null where up or down isn't good or bad, so it isn't coloured. */
  good: boolean | null;
  up: boolean;
}

function changeText(value: number, previous: number, higherIsBetter: boolean | null, say: (diff: number) => string): Change | null {
  const diff = value - previous;
  if (diff === 0) return null;
  return { text: say(diff), good: higherIsBetter === null ? null : diff > 0 === higherIsBetter, up: diff > 0 };
}

/** The week-on-week change for a tile, or null when either week is too thin. */
function statChange(key: string, s: WeekStat): Change | null {
  if (s.value === null || s.previous === null || s.readings < MIN_WEEK_READINGS || s.previousReadings < MIN_WEEK_READINGS) {
    return null;
  }
  const better = key === "mood" ? true : (METRIC_META[key]?.higherIsBetter ?? null);
  const pct = s.previous ? ((s.value - s.previous) / s.previous) * 100 : 0;
  if (Math.abs(pct) < 2) return { text: "steady", good: null, up: false };
  return changeText(s.value, s.previous, better, () => `${Math.round(Math.abs(pct))}% vs last week`);
}
