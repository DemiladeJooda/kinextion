import { useEffect, useState } from "react";
import type { PlacementsView } from "@kinextion/shared";

import { useApi } from "./useApi";

const EMPTY: PlacementsView = { media: [], places: [] };
const FRESH_MS = 5 * 60 * 1000;

/** One request shared by everything on Connect, kept for a few minutes. */
let cached: { at: number; view: Promise<PlacementsView> } | null = null;

/**
 * What's featured in Connect right now. Never null, so a failed request just
 * means no placements.
 */
export function usePlacements(): PlacementsView {
  const api = useApi();
  const [view, setView] = useState<PlacementsView>(EMPTY);

  useEffect(() => {
    let here = true;
    if (!cached || Date.now() - cached.at > FRESH_MS) {
      cached = { at: Date.now(), view: api.getPlacements().catch(() => EMPTY) };
    }
    void cached.view.then((v) => here && setView(v));
    return () => {
      here = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return view;
}
