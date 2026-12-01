import type { OAuthTokens, ProviderAdapter, WearableMetricInput } from "./types.js";

const CLIENT_ID = process.env.WHOOP_CLIENT_ID;
const CLIENT_SECRET = process.env.WHOOP_CLIENT_SECRET;

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  expires_in?: number;
  scope?: string;
}

interface WhoopWorkoutRecord {
  start: string;
  end: string;
  /** "-05:00", "+01:00" or "Z". */
  timezone_offset?: string;
  sport_name?: string;
}

interface WhoopRecoveryRecord {
  created_at: string;
  score?: { recovery_score?: number; hrv_rmssd_milli?: number; resting_heart_rate?: number };
}

interface WhoopPage<T> {
  records?: T[];
  next_token?: string | null;
}

const API_BASE = "https://api.prod.whoop.com/developer/v2";
const PAGE_SIZE = 25; // Whoop's maximum; the default is only 10.
const MAX_PAGES = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Logged on Whoop's workouts feed but not training, so they mustn't tick a
 * "Train" habit. v2 also puts recovery activities in that feed.
 */
const NOT_TRAINING = new Set([
  "meditation",
  "ice bath",
  "sauna",
  "massage therapy",
  "percussive massage",
  "air compression",
  "gaming",
  "watching sports",
  "commuting",
  "high stress work",
  "public speaking",
  "cooking",
  "cleaning",
]);

function isTraining(sportName: string | undefined): boolean {
  const name = (sportName ?? "").toLowerCase().replace(/[^a-z]+/g, " ").trim();
  return !NOT_TRAINING.has(name);
}

/** The calendar day the workout happened on, where the person was. */
function localDay(iso: string, offset: string | undefined): string {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(offset ?? "");
  if (!match) return iso.slice(0, 10);
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  const shift = (match[1] === "-" ? -minutes : minutes) * 60000;
  return new Date(Date.parse(iso) + shift).toISOString().slice(0, 10);
}

/** Every page of a collection, or the status of the request that failed. */
async function fetchAll<T>(
  path: string,
  accessToken: string,
  start: Date
): Promise<{ records: T[] } | { failedWith: number }> {
  const records: T[] = [];
  let nextToken: string | null | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const url = new URL(`${API_BASE}${path}`);
    url.searchParams.set("start", start.toISOString());
    url.searchParams.set("limit", String(PAGE_SIZE));
    if (nextToken) url.searchParams.set("nextToken", nextToken);

    const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!res.ok) return { failedWith: res.status };

    const body = (await res.json()) as WhoopPage<T>;
    records.push(...(body.records ?? []));
    nextToken = body.next_token;
    if (!nextToken) break;
  }
  return { records };
}

export const whoop: ProviderAdapter = {
  id: "whoop",

  isConfigured: () => !!CLIENT_ID && !!CLIENT_SECRET,

  getAuthorizeUrl(state, redirectUri) {
    const url = new URL("https://api.prod.whoop.com/oauth/oauth2/auth");
    url.searchParams.set("client_id", CLIENT_ID ?? "");
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "read:recovery read:sleep read:workout read:profile offline");
    url.searchParams.set("state", state);
    return url.toString();
  },

  async exchangeCode(code, redirectUri): Promise<OAuthTokens> {
    const res = await fetch("https://api.prod.whoop.com/oauth/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: CLIENT_ID ?? "",
        client_secret: CLIENT_SECRET ?? "",
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri,
      }),
    });
    if (!res.ok) throw new Error(`Whoop token exchange failed (${res.status})`);
    const data = (await res.json()) as TokenResponse;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? null,
      expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
      externalUserId: null,
      scopes: (data.scope ?? "").split(" ").filter(Boolean),
    };
  },

  async refresh(refreshToken): Promise<OAuthTokens> {
    const res = await fetch("https://api.prod.whoop.com/oauth/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: CLIENT_ID ?? "",
        client_secret: CLIENT_SECRET ?? "",
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
    });
    if (!res.ok) throw new Error(`Whoop token refresh failed (${res.status})`);
    const data = (await res.json()) as TokenResponse;
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? refreshToken,
      expiresAt: data.expires_in ? new Date(Date.now() + data.expires_in * 1000) : null,
      externalUserId: null,
      scopes: (data.scope ?? "").split(" ").filter(Boolean),
    };
  },

  async fetchMetrics(accessToken, since): Promise<WearableMetricInput[]> {
    const recoveries = await fetchAll<WhoopRecoveryRecord>("/recovery", accessToken, since);
    if ("failedWith" in recoveries) {
      throw new Error(`Whoop recovery fetch failed (${recoveries.failedWith})`);
    }

    const metrics: WearableMetricInput[] = [];
    for (const r of recoveries.records) {
      const date = r.created_at.slice(0, 10);
      const raw = r as unknown as Record<string, unknown>;
      if (r.score?.recovery_score != null) {
        metrics.push({ metricType: "recovery", date, value: r.score.recovery_score, unit: "%", raw });
      }
      if (r.score?.hrv_rmssd_milli != null) {
        metrics.push({ metricType: "hrv", date, value: r.score.hrv_rmssd_milli, unit: "ms", raw });
      }
      if (r.score?.resting_heart_rate != null) {
        metrics.push({
          metricType: "resting_heart_rate",
          date,
          value: r.score.resting_heart_rate,
          unit: "bpm",
          raw,
        });
      }
    }
    // Workout minutes per day. Accounts connected before the workout scope
    // was requested get a 401/403 here; recovery still syncs.
    //
    // A day's row is replaced on every sync, so each day sent has to be the
    // whole day. Fetch further back than `since`, then only send days the
    // window fully covers, in any timezone.
    const workouts = await fetchAll<WhoopWorkoutRecord>(
      "/activity/workout",
      accessToken,
      new Date(since.getTime() - 3 * DAY_MS)
    );
    if ("records" in workouts) {
      const firstWholeDay = new Date(since.getTime() - DAY_MS).toISOString().slice(0, 10);
      const minutes = new Map<string, number>();
      for (const w of workouts.records) {
        if (!isTraining(w.sport_name)) continue;
        const day = localDay(w.start, w.timezone_offset);
        if (day < firstWholeDay) continue;
        const mins = (Date.parse(w.end) - Date.parse(w.start)) / 60000;
        if (mins > 0) minutes.set(day, (minutes.get(day) ?? 0) + mins);
      }
      for (const [date, value] of minutes) {
        metrics.push({ metricType: "workout", date, value: Math.round(value), unit: "min" });
      }
    }
    return metrics;
  },
};
