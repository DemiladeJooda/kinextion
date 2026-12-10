/**
 * Your avatar doing an exercise: made once, kept on this phone, and made ahead
 * of time where we can guess you'll want it.
 *
 * Each picture takes 20–40 seconds (OpenAI draws it, Claude checks the pose),
 * which is a long wait on a screen you just opened. So:
 *
 *   - Making one lives here, outside any screen. Leave the exercise and it
 *     carries on; come back and the screen picks up where it is.
 *   - A second request for the same exercise joins the one already running
 *     instead of paying for it twice.
 *   - A small queue makes pictures in the background, one at a time: a starter
 *     set once your avatar exists, and the exercises of a plan you pick.
 *
 * Every picture costs real money, so the queue is short and stops after a run
 * of failures rather than retrying forever.
 */

import { AppState } from "react-native";
import type { ExerciseForm, FoundExercise } from "@kinextion/shared";
import { formById } from "@kinextion/shared";

import type { Api } from "../hooks/useApi";
import { imageIfExists, loadManifest, readImage, saveImage } from "./avatar";
import { poseFile } from "./forms";

/** Common enough that most people will open one of them early. Kept short on purpose. */
export const STARTER_FORMS = ["squat", "push-up", "plank", "glute-bridge", "reverse-lunge"] as const;

/** Roughly how long one picture takes, for the progress bar. */
export const MS_PER_FRAME = 30_000;

export type FrameStep = "start" | "end";

export interface Making {
  step: FrameStep;
  startedAt: number;
  /** How many pictures this exercise needs: 1 for a hold, 2 otherwise. */
  total: number;
}

export interface Made {
  uris: string[];
  /** The pictures as base64, for finding the joints right after. */
  images: string[];
}

const making = new Map<string, Making>();
const running = new Map<string, Promise<Made>>();
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());

export function onMakingChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function makingNow(id: string): Making | null {
  return making.get(id) ?? null;
}

export function frameFiles(exercise: ExerciseForm): string[] {
  return (exercise.hold ? (["end"] as const) : (["start", "end"] as const)).map((f) => poseFile(exercise.id, f));
}

/** The finished pictures, if every one is already on the phone. */
export async function madeFrames(exercise: ExerciseForm): Promise<string[] | null> {
  const uris = await Promise.all(frameFiles(exercise).map(imageIfExists));
  return uris.every(Boolean) ? (uris as string[]) : null;
}

/**
 * Make the pictures for one exercise, or join the run already making them.
 * Throws if the avatar is missing or the API fails.
 */
export function makeFrames(api: Api, exercise: ExerciseForm, found: FoundExercise | null): Promise<Made> {
  const already = running.get(exercise.id);
  if (already) return already;

  const job = (async (): Promise<Made> => {
    const total = exercise.hold ? 1 : 2;
    const startedAt = Date.now();
    const set = (step: FrameStep) => {
      making.set(exercise.id, { step, startedAt, total });
      emit();
    };
    set(exercise.hold ? "end" : "start");
    const avatar = await readImage("latest");
    const which = found ? { found: found.exercise, seal: found.seal } : { id: exercise.id };
    const draw = async (frame: FrameStep, previous?: string) =>
      (await api.generateAvatar({ kind: "form", consent: true, exercise: which, frame, avatar, ...(previous ? { previous } : {}) })).image;

    const images: string[] = [];
    if (!exercise.hold) {
      images.push(await draw("start"));
      set("end");
    }
    images.push(await draw("end", images[0]));
    const uris = await Promise.all(frameFiles(exercise).map((file, i) => saveImage(file, images[i]!)));
    return { uris, images };
  })();

  running.set(exercise.id, job);
  void job
    .catch(() => {})
    .finally(() => {
      running.delete(exercise.id);
      making.delete(exercise.id);
      emit();
    });
  return job;
}

// ─── The background queue ────────────────────────────────────────────────────

const queue: string[] = [];
let draining = false;
let lastApi: Api | null = null;

// Picks the queue back up when the app comes back to the front.
AppState.addEventListener("change", (state) => {
  if (state === "active" && lastApi && queue.length) void drain(lastApi);
});

/**
 * Make these exercises' pictures in the background, one at a time, skipping
 * any already made. Only library exercises: ones found online are made when
 * opened. Does nothing without an avatar.
 */
export function prefetchFrames(api: Api, ids: readonly string[]) {
  for (const id of ids) if (!queue.includes(id)) queue.push(id);
  lastApi = api;
  void drain(api);
}

async function drain(api: Api) {
  if (draining) return;
  draining = true;
  let failures = 0;
  try {
    if (!(await loadManifest())) {
      queue.length = 0;
      return;
    }
    while (queue.length && failures < 2) {
      // Backgrounded apps get suspended mid-request; wait until we're back.
      if (AppState.currentState !== "active") break;
      const id = queue.shift()!;
      const exercise = formById(id);
      if (!exercise || (await madeFrames(exercise))) continue;
      try {
        await makeFrames(api, exercise, null);
        failures = 0;
      } catch {
        failures++;
      }
    }
  } finally {
    draining = false;
  }
}
