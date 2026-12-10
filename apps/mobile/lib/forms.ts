/**
 * Exercises found online, kept on this phone, and the avatar pictures that go
 * with any exercise.
 */

import * as FileSystem from "expo-file-system/legacy";
import { formById, type ExerciseForm, type FoundExercise, type PoseFrame } from "@kinextion/shared";

const FILE = `${FileSystem.documentDirectory}found-exercises.json`;
const MAX = 40;

export async function foundExercises(): Promise<FoundExercise[]> {
  try {
    return JSON.parse(await FileSystem.readAsStringAsync(FILE)) as FoundExercise[];
  } catch {
    return [];
  }
}

/** Newest first; looking one up again replaces it. */
export async function keepExercise(found: FoundExercise): Promise<void> {
  const rest = (await foundExercises()).filter((f) => f.exercise.id !== found.exercise.id);
  await FileSystem.writeAsStringAsync(FILE, JSON.stringify([found, ...rest].slice(0, MAX)));
}

export async function forgetExercise(id: string): Promise<void> {
  const rest = (await foundExercises()).filter((f) => f.exercise.id !== id);
  await FileSystem.writeAsStringAsync(FILE, JSON.stringify(rest));
}

export async function exerciseById(id: string): Promise<{ exercise: ExerciseForm; found: FoundExercise | null } | null> {
  const known = formById(id);
  if (known) return { exercise: known, found: null };
  const found = (await foundExercises()).find((f) => f.exercise.id === id);
  return found ? { exercise: found.exercise, found } : null;
}

/** Starts with `scene-`, so a new scan clears these with the other scenes. */
export const poseFile = (id: string, frame: "start" | "end") => `scene-form-${id}-${frame}`;

/** Where the joints are in an exercise's avatar pictures, so they're only looked for once. */
export type FoundPoses = (PoseFrame | null)[];
const posesFile = (id: string) => `${FileSystem.documentDirectory}avatar/scene-form-${id}-joints.json`;

export async function keptPoses(id: string): Promise<FoundPoses | null> {
  try {
    return JSON.parse(await FileSystem.readAsStringAsync(posesFile(id))) as FoundPoses;
  } catch {
    return null;
  }
}

export const keepPoses = (id: string, poses: FoundPoses): Promise<void> => FileSystem.writeAsStringAsync(posesFile(id), JSON.stringify(poses));
