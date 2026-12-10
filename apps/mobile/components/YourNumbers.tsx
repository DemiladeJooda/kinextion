/**
 * "What we're noticing": what your numbers mean, one picture at a time, with
 * a guide to ask about each.
 *
 * Every connected source feeds the same readings, plus what the user logs
 * themselves: workouts and mood. On Today they're not a wall of tiles. A
 * dashboard of figures asks you to do the interpreting, which is the job
 * people hoped the app would do. So each observation gets a sentence and a
 * picture drawn from their own days (components/noticing), and the full set
 * lives behind "All your data".
 */

import { useCallback, useState } from "react";
import { View } from "react-native";
import { useFocusEffect } from "expo-router";
import Animated, { FadeInDown } from "react-native-reanimated";
import {
  addDays,
  localDateKey,
  summarizeWeeks,
  weekInsights,
  type DailyReading,
  type WeekStat,
} from "@kinextion/shared";

import { Label, Row, TextLink, Txt } from "./ui";
import { askHref } from "./GuideBrief";
import { Reel, type Noticing } from "./noticing/Reel";
import { buildNoticings, dayLetters } from "./noticing/build";
import { useApi } from "../hooks/useApi";
import { sampleHealth, showsSampleHealth } from "../lib/sample-health";
import { color, space } from "../theme";

/** What connecting a source would add, named the way people say it. */
const WANTED: { keys: string[]; label: string }[] = [
  { keys: ["resting_heart_rate", "hrv"], label: "Heart rate" },
  { keys: ["blood_pressure_systolic"], label: "Blood pressure" },
  { keys: ["sleep_duration", "sleep_score"], label: "Sleep" },
  { keys: ["steps"], label: "Steps" },
];

interface Loaded {
  stats: Record<string, WeekStat>;
  noticings: Noticing[];
  letters: string[];
  /** Showing sample numbers because nothing is connected yet (development only). */
  sample: boolean;
}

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
  const [focused, setFocused] = useState(false);

  // Each time Today comes back: connecting a source happens on another tab.
  useFocusEffect(useCallback(() => {
    let current = true;
    setFocused(true);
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
      // A week nobody recorded isn't a week without workouts. A watch only
      // sends its last few days when it's first connected, so look for any sign
      // of it that week; for workouts they log themselves, any sign of them.
      const before = (date: string) => date <= addDays(todayKey, -7);
      const sawLastWeek = tracked.some((m) => !before(m.date.slice(0, 10)))
        ? metrics.some((m) => before(m.date.slice(0, 10)))
        : readings.some((x) => before(x.date)) || [...perDay.keys()].some(before);
      const workouts = {
        days: thisWeek.map((o) => perDay.get(addDays(todayKey, o)) ?? 0),
        count: count(thisWeek),
        previousCount: sawLastWeek ? count(thisWeek.map((o) => o - 7)) : null,
      };
      const insights = weekInsights(stats, workouts, todayKey);
      if (current) setData({ stats, noticings: buildNoticings({ stats, workouts, insights, patterns }), letters: dayLetters(todayKey), sample });
    })();
    return () => {
      current = false;
      setFocused(false);
    };
  }, [api]));

  if (!data) return null;

  const missing = WANTED.filter((w) => !w.keys.some((k) => data.stats[k]?.value != null));
  const nothingYet = data.noticings.length === 0;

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

      {data.noticings.length > 0 ? (
        <Reel
          items={data.noticings}
          letters={data.letters}
          focused={focused}
          onAsk={(n) => onAsk(askHref(n.guide, `I saw this on my Today screen: "${n.text}" What does that mean for me, and is there one thing I should change?`))}
        />
      ) : null}

      {data.sample || missing.length > 0 ? (
        <Row
          title={data.sample ? "These are sample numbers" : nothingYet ? "Bring your numbers in" : `Add ${listOf(missing.map((m) => m.label.toLowerCase()))}`}
          detail={data.sample ? "Connect a source in You and yours replace them" : "Apple Health or Health Connect, in You"}
          onPress={onConnect}
          divider={false}
        />
      ) : null}

      {data.noticings.length > 0 ? (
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
