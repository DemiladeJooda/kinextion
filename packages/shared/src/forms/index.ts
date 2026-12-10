/**
 * Exercise forms: the library, search, and the shape an exercise found online
 * has to fit before the app will use it.
 */

import { z } from "zod";
import { FORM_LIBRARY } from "./library.js";
import { POSE_PATTERNS } from "./pose.js";
import { BODY_PARTS } from "./tips.js";

export { FORM_LIBRARY } from "./library.js";
export * from "./plans.js";
export * from "./pose.js";
export * from "./figures.js";
export { BODY_PARTS, type BodyPart } from "./tips.js";

export const FORM_GROUPS = [
  { id: "legs", label: "Legs" },
  { id: "hinge", label: "Hips & hamstrings" },
  { id: "push", label: "Push" },
  { id: "pull", label: "Pull" },
  { id: "core", label: "Core" },
  { id: "stretch", label: "Stretch" },
  { id: "yoga", label: "Yoga" },
  { id: "cardio", label: "Cardio" },
] as const;

export type FormGroup = (typeof FORM_GROUPS)[number]["id"];

const text = (max: number) => z.string().trim().min(1).max(max);

/**
 * Everything the form screen, the camera and the avatar need to know. The
 * limits are looser than what the lookup is asked for, so a slightly long
 * answer is kept rather than thrown away.
 */
export const exerciseFormSchema = z.object({
  id: z.string().min(1).max(60),
  name: text(60),
  group: z.enum(FORM_GROUPS.map((g) => g.id) as [FormGroup, ...FormGroup[]]),
  gear: text(100),
  /** Where to put the phone. */
  view: z.enum(["side", "front"]),
  /** Held rather than repeated. */
  hold: z.boolean(),
  aka: z.array(text(60)).max(8),
  /** What the camera scores, and what good looks like. */
  checks: z.array(z.object({ name: text(40), good: text(180) })).min(3).max(4),
  steps: z.array(text(260)).min(2).max(5),
  avoid: text(260),
  /** What people often miss and a trick for it, pinned to a part of the body. */
  tips: z.array(z.object({ at: z.enum(BODY_PARTS), miss: text(200), trick: text(240) })).max(4).default([]),
  /** For a found exercise: a known one whose joints move the same way. */
  like: z.enum(POSE_PATTERNS).nullish(),
  /** The two poses the avatar is drawn in. */
  start: text(800),
  end: text(800),
});

export type ExerciseForm = z.infer<typeof exerciseFormSchema>;

export interface FormSource {
  title: string;
  url: string;
}

/** An exercise the library doesn't have, written up from the web. */
export interface FoundExercise {
  exercise: ExerciseForm;
  sources: FormSource[];
  /** Signed by the server, so only text it wrote can reach the image model. */
  seal: string;
}

export const formLookupSchema = z.object({ query: z.string().trim().min(2).max(60) });

const plain = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
/** Enough to make "squats" find "squat" without a stemmer. */
const stem = (w: string) => (w.length > 2 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const words = (s: string) => plain(s).split(" ").filter(Boolean).map(stem);

/**
 * Exercises matching what someone typed, best first. Every word has to appear
 * somewhere; the name counts for more than an alias, and an alias for more
 * than the group or equipment.
 */
export function searchForms(query: string, list: readonly ExerciseForm[] = FORM_LIBRARY): ExerciseForm[] {
  const wanted = words(query);
  if (wanted.length === 0) return [...list];

  const has = (haystack: string[], w: string) => haystack.some((h) => h.startsWith(w));
  return list
    .map((e) => {
      const name = words(e.name);
      const aka = e.aka.flatMap(words);
      const rest = [...words(e.gear), ...words(FORM_GROUPS.find((g) => g.id === e.group)?.label ?? "")];
      let score = words(e.name).join(" ") === wanted.join(" ") ? 10 : 0;
      for (const w of wanted) {
        if (has(name, w)) score += 4;
        else if (has(aka, w)) score += 2;
        else if (has(rest, w)) score += 1;
        else return { e, score: 0 };
      }
      return { e, score: score - name.length * 0.1 };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.e);
}

export function formById(id: string): ExerciseForm | null {
  return FORM_LIBRARY.find((e) => e.id === id) ?? null;
}

/** The library entry a habit or workout name points at, if it's clear. */
export function formFor(name: string): ExerciseForm | null {
  const lower = ` ${words(name).join(" ")} `;
  return (
    FORM_LIBRARY.flatMap((e) => [e.name, ...e.aka].map((n) => ({ e, n: words(n).join(" ") })))
      .sort((a, b) => b.n.length - a.n.length)
      .find(({ n }) => lower.includes(` ${n} `))?.e ?? null
  );
}
