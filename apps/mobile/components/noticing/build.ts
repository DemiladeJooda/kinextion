/**
 * Which pictures this week gets, and what each one says.
 *
 * What changed comes first, then the two-things-together pattern, then any
 * reading that held steady, so there's still something to see in a quiet week.
 * Each reading appears once. Six at most: it's a look, not a report.
 */

import type { GuideId } from "@kinextion/ai-core";
import { addDays, dayOfWeek, formatMinutes, type WeekInsight, type WeekStat } from "@kinextion/shared";

import type { PatternInsight } from "../../services";
import { color } from "../../theme";
import type { Noticing, Picture } from "./Reel";

const MAX = 6;
/** From here up, an observation is a real change, and leads. Below it, it's worth a picture but not first place. */
const STANDS_OUT = 1;
/** Fewer days than this is a dot or two, not a picture of a week. */
const MIN_DAYS = 3;
const INITIALS = ["S", "M", "T", "W", "T", "F", "S"];

export const dayLetters = (today: string) => Array.from({ length: 7 }, (_, i) => INITIALS[dayOfWeek(addDays(today, i - 6))]);

const thousands = (n: number) => Math.round(n).toLocaleString("en-US");
/** Sleep and mood are Kairo's to talk about; the rest is Althea's. */
const guideFor = (metric: string): GuideId => (metric === "sleep_duration" || metric === "sleep_score" || metric === "mood" ? "kairo" : "altheo");

interface Look {
  label: string;
  accent: string;
  legend: string;
  figure: (s: WeekStat & { value: number }, stats: Record<string, WeekStat>) => string;
  per: (s: WeekStat & { value: number }) => string;
  picture: (s: WeekStat & { value: number }) => Picture;
  /** Said when the week held no change worth a sentence of its own. */
  steady: string;
}

const drift = (s: WeekStat): Picture => ({ kind: "drift", days: s.days, previous: s.previous });
const DRIFT_LEGEND = "Each dot is a day. The dashed line is last week's average.";

/** In the order they're shown when nothing stands out. */
const LOOKS: Record<string, Look> = {
  sleep_duration: {
    label: "Sleep",
    accent: color.blue,
    legend: "Each moon is a night. Your longest one this week is the full moon.",
    figure: (s) => formatMinutes(s.value),
    per: (s) => `a night, ${Math.round((s.value / 1440) * 100)}% of your day`,
    picture: (s) => ({ kind: "moons", days: s.days }),
    steady: "Your nights have been about the same length as last week.",
  },
  steps: {
    label: "Steps",
    accent: color.green,
    legend: "Your week as a walk. The higher the hill, the more you moved. Today is still going.",
    figure: (s) => thousands(s.value),
    per: () => "steps a day",
    picture: (s) => ({ kind: "hills", days: s.days }),
    steady: "You've been moving about as much as last week.",
  },
  resting_heart_rate: {
    label: "Resting heart rate",
    accent: color.pink,
    legend: "This is beating at your own resting pace.",
    figure: (s) => `${Math.round(s.value)}`,
    per: () => "beats a minute, at rest",
    picture: (s) => ({ kind: "heart", bpm: s.value }),
    steady: "Your resting heart rate this week, on average.",
  },
  mood: {
    label: "Mood",
    accent: color.purple,
    legend: "Each dot is a check-in. The water sits where your mood did, out of ten.",
    figure: (s) => s.value.toFixed(1),
    per: () => "out of ten, on average",
    picture: (s) => ({ kind: "tide", days: s.days }),
    steady: "Your mood has sat about where it did last week.",
  },
  hrv: { label: "HRV", accent: color.blue, legend: DRIFT_LEGEND, figure: (s) => `${Math.round(s.value)}`, per: () => "ms, on average", picture: drift, steady: "Your HRV is about where it was last week." },
  blood_pressure_systolic: {
    label: "Blood pressure",
    accent: color.pink,
    legend: "Each dot is the top number on a day you measured. The dashed line is last week's average.",
    figure: (s, stats) => `${Math.round(s.value)}/${Math.round(stats.blood_pressure_diastolic?.value ?? 0)}`,
    per: () => "on average",
    picture: drift,
    steady: "Your readings this week, on average.",
  },
  weight: { label: "Weight", accent: color.textMuted, legend: DRIFT_LEGEND, figure: (s) => s.value.toFixed(1), per: () => "kg, on average", picture: drift, steady: "Your weight this week, on average." },
};

/** Readings that can fill a quiet week. Weight and blood pressure only appear when there's something to say. */
const FILLERS = ["sleep_duration", "steps", "resting_heart_rate", "mood", "workout"];

const METRIC_WORD: Record<string, string> = {
  sleep_score: "sleep",
  sleep_duration: "sleep",
  hrv: "HRV",
  resting_heart_rate: "heart rate",
  workout: "workout time",
  steps: "steps",
  readiness: "readiness",
  recovery: "recovery",
  active_calories: "active calories",
};

function fromPattern(p: PatternInsight): Noticing | null {
  if (!p.split || !p.with) return null;
  const mood = p.with === "mood";
  const word = METRIC_WORD[p.metricType] ?? "of it";
  const say = (v: number) => (mood ? v.toFixed(1) : `${Math.round(v * 100)}%`);
  const level = (v: number) => (mood ? v / 10 : v);
  // A higher heart rate isn't "more heart rate".
  const [more, less] = ["hrv", "resting_heart_rate", "readiness", "recovery"].includes(p.metricType) ? [`Higher ${word}`, `Lower ${word}`] : [`More ${word}`, `Less ${word}`];
  return {
    key: `pattern-${p.metricType}-${p.with}`,
    metric: `pattern-${p.metricType}-${p.with}`,
    accent: mood ? color.purple : color.green,
    guide: "kairo",
    label: mood ? "Mood, side by side" : "Habits, side by side",
    text: p.summary,
    legend: mood ? "Your average mood out of ten on each kind of day." : "The share of your habits you did on each kind of day.",
    picture: {
      kind: "vessels",
      pair: [
        { label: more, figure: say(p.split.high), level: level(p.split.high) },
        { label: less, figure: say(p.split.low), level: level(p.split.low) },
      ],
    },
  };
}

export function buildNoticings({
  stats,
  workouts,
  insights,
  patterns,
}: {
  stats: Record<string, WeekStat>;
  workouts: { days: number[]; count: number };
  insights: WeekInsight[];
  patterns: PatternInsight[];
}): Noticing[] {
  const out: Noticing[] = [];
  const seen = new Set<string>();

  const add = (metric: string, text?: string) => {
    if (seen.has(metric)) return;
    if (metric === "workout") {
      if (workouts.count === 0 || !text) return;
      seen.add(metric);
      out.push({
        key: metric,
        metric,
        accent: color.amber,
        guide: "altheo",
        label: "Workouts",
        figure: `${workouts.count}`,
        per: workouts.count === 1 ? "workout" : "workouts",
        text,
        legend: "A stone for each one, on the day you did it.",
        picture: { kind: "stones", days: workouts.days },
      });
      return;
    }
    const look = LOOKS[metric];
    const s = stats[metric];
    if (!look || !s || s.value === null || s.readings < MIN_DAYS) return;
    const stat = { ...s, value: s.value };
    // "About the same as last week" needs a last week, and needs to be true: a real change has its own sentence.
    const sentence = text ?? (s.previousReadings >= MIN_DAYS ? look.steady : `Your ${look.label.toLowerCase()} this week, so far.`);
    seen.add(metric);
    out.push({ key: metric, metric, accent: look.accent, guide: guideFor(metric), label: look.label, figure: look.figure(stat, stats), per: look.per(stat), text: sentence, legend: look.legend, picture: look.picture(stat) });
  };

  for (const i of insights) if (i.weight >= STANDS_OUT && out.length < 3) add(i.metricType, i.text);
  const pattern = patterns.map(fromPattern).find((p) => p !== null);
  if (pattern) out.push(pattern);
  for (const metric of FILLERS) if (out.length < MAX) add(metric, insights.find((i) => i.metricType === metric)?.text);
  return out;
}
