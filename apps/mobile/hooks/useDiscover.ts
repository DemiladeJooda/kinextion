import { useEffect, useState } from "react";
import type { DiscoverRow } from "@kinextion/shared";

import { useApi } from "./useApi";
import { PREVIEW_ROWS } from "../lib/discover-preview";

/**
 * This week's public conversations: one row per question, its answers inside.
 * Until anyone has made an answer public, the labelled preview stands in.
 * Null while loading.
 */
export function useDiscover(seed: string): DiscoverRow[] | null {
  const api = useApi();
  const [rows, setRows] = useState<DiscoverRow[] | null>(null);

  useEffect(() => {
    let here = true;
    api
      .getDiscover(seed)
      .then((data) => data.rows.filter((r) => r.responses.length > 0))
      .catch(() => [])
      .then((real) => here && setRows(real.length ? real : PREVIEW_ROWS));
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);

  return rows;
}

/** Topics to tap instead of typing. Each finds the words people actually use for it. */
export const TOPICS: readonly { label: string; words: readonly string[] }[] = [
  { label: "Love", words: ["love", "relationship", "partner", "heart"] },
  { label: "Running", words: ["run", "running", "race", "miles"] },
  { label: "Rest", words: ["rest", "sleep", "tired", "recover"] },
  { label: "Habits", words: ["habit", "routine", "every day", "consistent"] },
  { label: "Fear", words: ["fear", "afraid", "scared", "nervous"] },
  { label: "Body", words: ["body", "weight", "strength", "health"] },
  { label: "Time", words: ["time", "busy", "schedule"] },
  { label: "Starting", words: ["start", "day one", "begin", "first"] },
];

/** Conversations whose question (or community) mentions what was typed. */
export function matching(rows: readonly DiscoverRow[], query: string): DiscoverRow[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...rows];
  const words = TOPICS.find((t) => t.label.toLowerCase() === q)?.words ?? [q];
  return rows.filter((r) => {
    const text = `${r.topic.text} ${r.community.name}`.toLowerCase();
    return words.some((w) => text.includes(w));
  });
}
