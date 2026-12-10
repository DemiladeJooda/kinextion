/**
 * The last five weeks of check-ins, one dot a day.
 *
 * A look back, not a score: no average, no run to protect, and an empty day is
 * just an empty day. Colour says where the day sat on the mood map; tapping a
 * day says it in words, so colour is never the only way to read it. Hidden
 * until there are a few days to look at.
 */

import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import * as Haptics from "expo-haptics";
import { FEELINGS, addDays, feelingZone, localDateKey, today, type DateKey, type FeelingZone } from "@kinextion/shared";

import { useApi } from "../hooks/useApi";
import type { RemoteMoodEntry } from "../services";
import { describePoint } from "./MoodMap";
import { Label, Txt } from "./ui";
import { color, space } from "../theme";

const ZONE_COLOR: Record<FeelingZone, string> = { bright: color.amber, easy: color.green, tense: color.pink, heavy: color.blue };
const ZONE_WORD: Record<FeelingZone, string> = { bright: "Bright", easy: "At ease", tense: "Tense", heavy: "Heavy" };
const WEEKS = 5;
const MIN_DAYS = 3;

/** Monday first, from a YYYY-MM-DD key read as a plain calendar date. */
const weekday = (key: DateKey) => (new Date(`${key}T12:00:00Z`).getUTCDay() + 6) % 7;
const dayName = (key: DateKey) => new Date(`${key}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });

const point = (e: RemoteMoodEntry) => ({ pleasant: e.mood, energy: e.energy ?? 5.5 });

/** What a day was, in words: their own feeling words first, then where the dot was. */
function inWords(e: RemoteMoodEntry): string {
  const felt = (e.tags ?? []).filter((t) => Object.values(FEELINGS).some((z) => (z as readonly string[]).includes(t)));
  return [felt.length ? felt.join(", ") : null, describePoint(point(e)).toLowerCase()].filter(Boolean).join(". ");
}

export function MoodMonth() {
  const api = useApi();
  const [days, setDays] = useState<Map<DateKey, RemoteMoodEntry>>(new Map());
  const [picked, setPicked] = useState<DateKey | null>(null);

  useEffect(() => {
    api
      .listMoodEntries(60)
      .then((entries) => {
        const byDay = new Map<DateKey, RemoteMoodEntry>();
        // Newest first, so the first one seen is the day's final answer.
        for (const e of entries) {
          const key = localDateKey(new Date(e.createdAt));
          if (!byDay.has(key)) byDay.set(key, e);
        }
        setDays(byDay);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const end = today();
  const start = addDays(end, -weekday(end) - 7 * (WEEKS - 1));
  const grid = Array.from({ length: WEEKS }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
  const shown = grid.flat().filter((k) => days.has(k)).length;
  if (shown < MIN_DAYS) return null;

  const entry = picked ? days.get(picked) : undefined;

  return (
    <View style={{ marginTop: space.section }}>
      <Label>The last few weeks</Label>
      <View style={{ marginTop: space.md }}>
        {grid.map((week) => (
          <View key={week[0]} style={{ flexDirection: "row" }}>
            {week.map((key) => {
              const e = days.get(key);
              const zone = e ? feelingZone(e.mood, e.energy ?? 5.5) : null;
              const dot = (
                <View
                  style={{
                    width: zone ? 16 : 5,
                    height: zone ? 16 : 5,
                    borderRadius: 8,
                    backgroundColor: zone ? ZONE_COLOR[zone] : color.borderStrong,
                    opacity: key > end ? 0 : picked && zone && picked !== key ? 0.45 : 1,
                  }}
                />
              );
              return e ? (
                <Pressable
                  key={key}
                  onPress={() => {
                    void Haptics.selectionAsync();
                    setPicked(picked === key ? null : key);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: picked === key }}
                  accessibilityLabel={`${dayName(key)}: ${inWords(e)}`}
                  style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center" }}
                >
                  {dot}
                </Pressable>
              ) : (
                <View key={key} style={{ flex: 1, height: 44, alignItems: "center", justifyContent: "center" }}>
                  {dot}
                </View>
              );
            })}
          </View>
        ))}
      </View>
      {entry && picked ? (
        <Txt variant="small" c={color.textMuted} style={{ marginTop: space.sm }}>
          {dayName(picked)}: {inWords(entry)}.
        </Txt>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.lg, marginTop: space.sm }}>
          {(Object.keys(ZONE_WORD) as FeelingZone[]).map((z) => (
            <View key={z} style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: ZONE_COLOR[z] }} />
              <Txt variant="small" c={color.textMuted}>
                {ZONE_WORD[z]}
              </Txt>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}
