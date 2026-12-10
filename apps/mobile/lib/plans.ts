/**
 * The workout plan you picked, kept on this phone.
 *
 * Plans are fixed (packages/shared/src/forms/plans.ts), so all that's kept is
 * which one and which day is next. Picking one tells the guides and starts
 * drawing your avatar doing its exercises, so they're ready when you open them.
 */

import * as SecureStore from "expo-secure-store";
import { planById, planExerciseIds, type WorkoutPlan } from "@kinextion/shared";

import type { Api } from "../hooks/useApi";
import { noteActivity } from "./activity";
import { prefetchFrames } from "./form-frames";

const KEY = "kx_plan_v1";

export interface MyPlan {
  id: string;
  since: string;
  /** Index into plan.days of the session to do next. */
  nextDay: number;
}

export async function myPlan(): Promise<MyPlan | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    const p = raw ? (JSON.parse(raw) as MyPlan) : null;
    return p && planById(p.id) ? p : null;
  } catch {
    return null;
  }
}

export async function choosePlan(api: Api, plan: WorkoutPlan): Promise<MyPlan> {
  const mine: MyPlan = { id: plan.id, since: new Date().toISOString(), nextDay: 0 };
  await SecureStore.setItemAsync(KEY, JSON.stringify(mine));
  noteActivity(api, { tool: "plan", title: `Picked the "${plan.title}" workout plan`, detail: `${plan.goal}, ${plan.daysPerWeek} days a week` }, { followUp: false });
  prefetchFrames(api, planExerciseIds(plan));
  return mine;
}

export async function leavePlan() {
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
}

/** A session done: the next one comes up, and the guides hear about it. */
export async function finishDay(api: Api, plan: WorkoutPlan, mine: MyPlan): Promise<MyPlan> {
  const day = plan.days[mine.nextDay % plan.days.length]!;
  const next: MyPlan = { ...mine, nextDay: (mine.nextDay + 1) % plan.days.length };
  await SecureStore.setItemAsync(KEY, JSON.stringify(next));
  noteActivity(api, { tool: "plan", title: `Did a session from the "${plan.title}" plan`, detail: `${plan.title}: ${day.name}` });
  return next;
}
