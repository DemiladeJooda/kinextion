/**
 * What you just did in a tool, passed on.
 *
 * Sent to the API so Kairo and Althea can follow up ("you reffed the game
 * earlier, how was it?"), and kept on the phone so the chat screen can open
 * with that question instead of a generic one. Best-effort: a failed send
 * never gets in the way of the tool.
 */

import * as SecureStore from "expo-secure-store";
import type { ToolActivity } from "@kinextion/shared";

import type { Api } from "../hooks/useApi";

const KEY = "kx_last_activity_v1";
/** After this long, it's not worth opening a chat with. */
const FRESH_MS = 36 * 60 * 60 * 1000;

export interface NotedActivity extends ToolActivity {
  at: string;
  /** Set once a workout has been logged for it, so nobody's asked twice. */
  logged?: boolean;
}

/**
 * `followUp: false` tells the guides without opening the next chat on it:
 * picking a plan is news, but there's no workout to ask about yet.
 */
export function noteActivity(api: Api, activity: ToolActivity, { followUp = true }: { followUp?: boolean } = {}) {
  void api.recordActivity(activity).catch(() => {});
  if (!followUp) return;
  const noted: NotedActivity = { ...activity, at: new Date().toISOString() };
  void SecureStore.setItemAsync(KEY, JSON.stringify(noted)).catch(() => {});
}

/** The last tool use, if it's recent and hasn't been logged as a workout. */
export async function lastActivity(): Promise<NotedActivity | null> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    const a = JSON.parse(raw) as NotedActivity;
    return !a.logged && Date.now() - Date.parse(a.at) < FRESH_MS ? a : null;
  } catch {
    return null;
  }
}

/** Called once a workout's logged, here or by a guide. */
export async function markActivityLogged() {
  const a = await lastActivity();
  if (a) await SecureStore.setItemAsync(KEY, JSON.stringify({ ...a, logged: true })).catch(() => {});
}
