/**
 * Usage stats for the team: how often the app is opened, for how long, and
 * which screens. Sent to Kinextion's own API (POST /api/usage/events), never
 * to an analytics company, and never what anyone typed or said.
 *
 * Different from lib/usage.ts, which stays on the phone and is for the
 * person (the healthy-use check-ins). This one is for planning: it's what
 * GET /api/admin/scaling divides costs by.
 *
 * - A session starts when the app opens, or comes back after 30 minutes away.
 * - Screens are route patterns (/habit/[id]), so no ids or names are sent.
 * - Events wait in memory and go every 30 seconds or when the app is put
 *   away. A send that fails is dropped: stats are never worth a retry loop
 *   or an error.
 * - Off in demo mode, and whenever the person turns it off in Privacy.
 */

import { useEffect, useRef } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";
import { useSegments } from "expo-router";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import type { AppEventInput, AppEventName } from "@kinextion/shared";

import { dataApiBaseUrl } from "../services/client";
import { DEMO_MODE } from "./demo/session";

const OFF_KEY = "kx_usage_stats_off";
const SESSION_GAP_MS = 30 * 60_000;
const FLUSH_MS = 30_000;
const MAX_QUEUE = 300;

let queue: AppEventInput[] = [];
let sessionId = newId();
let activeSince = Date.now();
let backgroundAt: number | null = null;
let off: boolean | null = null;
let lastScreen: string | null = null;

function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

async function isOff(): Promise<boolean> {
  if (DEMO_MODE) return true;
  if (off === null) {
    off = (await SecureStore.getItemAsync(OFF_KEY).catch(() => null)) === "1";
  }
  return off;
}

/** Whether usage stats are being sent, for the Privacy switch. */
export async function usageStatsOn(): Promise<boolean> {
  return !(await isOff());
}

/** The Privacy switch. Turning it off drops anything not yet sent. */
export async function setUsageStatsOn(on: boolean): Promise<void> {
  off = !on;
  if (!on) queue = [];
  await SecureStore.setItemAsync(OFF_KEY, on ? "0" : "1").catch(() => {});
}

/** Records one event. Safe to call from anywhere; does nothing when off. */
export function trackUsage(name: AppEventName, extra: Omit<AppEventInput, "name" | "at"> = {}): void {
  if (off === true || DEMO_MODE) return;
  if (queue.length >= MAX_QUEUE) queue.shift();
  queue.push({ name, ...extra, at: new Date().toISOString() });
}

async function flush(getToken: () => Promise<string | null>): Promise<void> {
  if (queue.length === 0 || (await isOff())) {
    if (off) queue = [];
    return;
  }
  const events = queue.splice(0, 100);
  try {
    const token = await getToken();
    if (!token) return;
    await fetch(`${dataApiBaseUrl()}/api/usage/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        sessionId,
        platform: Platform.OS === "ios" || Platform.OS === "android" ? Platform.OS : "web",
        appVersion: `${Constants.expoConfig?.version ?? "0"}${__DEV__ ? "-dev" : ""}`,
        events,
      }),
    });
  } catch {
    // Dropped on purpose.
  }
}

/**
 * Starts the session tracking. Mount once, inside the signed-in part of the
 * app; `getToken` is the Clerk session's.
 */
export function useUsageStats(getToken: () => Promise<string | null>, signedIn: boolean): void {
  const segments = useSegments();
  const tokenRef = useRef(getToken);
  tokenRef.current = getToken;

  useEffect(() => {
    if (!signedIn) return;
    void isOff().then((isOffNow) => {
      if (isOffNow) return;
      activeSince = Date.now();
      trackUsage("app_open", { props: { cold: true } });
    });

    const onChange = (state: AppStateStatus) => {
      if (state === "active") {
        const away = backgroundAt === null ? 0 : Date.now() - backgroundAt;
        if (away > SESSION_GAP_MS) {
          sessionId = newId();
          lastScreen = null;
          trackUsage("app_open", { props: { cold: false } });
        }
        activeSince = Date.now();
        backgroundAt = null;
      } else if (state === "background" && backgroundAt === null) {
        backgroundAt = Date.now();
        trackUsage("app_background", { props: { seconds: Math.round((backgroundAt - activeSince) / 1000) } });
        void flush(tokenRef.current);
      }
    };
    const sub = AppState.addEventListener("change", onChange);
    const timer = setInterval(() => void flush(tokenRef.current), FLUSH_MS);
    return () => {
      sub.remove();
      clearInterval(timer);
      void flush(tokenRef.current);
    };
  }, [signedIn]);

  // Route patterns, not paths: useSegments gives "[id]", never the id itself.
  const screen = `/${segments.join("/")}`.slice(0, 80);
  useEffect(() => {
    // Sign-in screens flash past while the session settles; they aren't use.
    if (!signedIn || screen === lastScreen || screen.startsWith("/(auth)")) return;
    lastScreen = screen;
    trackUsage("screen_view", { screen });
  }, [screen, signedIn]);
}
