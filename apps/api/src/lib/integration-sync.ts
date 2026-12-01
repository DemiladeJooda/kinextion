/**
 * Keeping connected services current, and reading a calendar's agenda.
 *
 * Syncing used to live only in the "/sync" route, so a calendar connected
 * once went stale unless someone pressed a button — and the guides were
 * reading a month-old picture of a person's week. The same steps now run from
 * the route, and quietly in the background before a conversation when a
 * calendar hasn't been read for a while.
 */

import { prisma, type Prisma } from "@kinextion/database";
import { localDateKey, addDays } from "@kinextion/shared";
import { decryptToken, encryptToken } from "./crypto.js";
import { autoLogFromMetrics } from "./auto-log.js";
import { CALENDAR_PROVIDERS, PROVIDERS, type AgendaEvent } from "../modules/integrations/providers/index.js";

type IntegrationRow = NonNullable<Awaited<ReturnType<typeof prisma.integration.findUnique>>>;

/** A calendar older than this is refreshed before a conversation. */
const CALENDAR_STALE_MS = 6 * 60 * 60 * 1000;

/** Decrypt, and refresh first if expired. Persists a refreshed token. */
export async function freshAccessToken(integration: IntegrationRow): Promise<string> {
  const provider = PROVIDERS[integration.provider];
  if (!provider || !integration.accessToken) throw new Error("Not connected");

  if (integration.tokenExpiresAt && integration.tokenExpiresAt < new Date() && integration.refreshToken) {
    const refreshed = await provider.refresh(decryptToken(integration.refreshToken));
    await prisma.integration.update({
      where: { id: integration.id },
      data: {
        accessToken: encryptToken(refreshed.accessToken),
        refreshToken: refreshed.refreshToken
          ? encryptToken(refreshed.refreshToken)
          : integration.refreshToken,
        tokenExpiresAt: refreshed.expiresAt,
      },
    });
    return refreshed.accessToken;
  }
  return decryptToken(integration.accessToken);
}

export interface SyncResult {
  synced: number;
  autoLogged: Awaited<ReturnType<typeof autoLogFromMetrics>>;
}

/**
 * Pull the latest from one connected provider into WearableMetric rows.
 * Throws on failure, after recording the error on the integration.
 */
export async function syncProvider(
  userId: string,
  timeZone: string,
  providerId: string
): Promise<SyncResult> {
  const provider = PROVIDERS[providerId];
  if (!provider) throw new Error("Unknown provider");

  const integration = await prisma.integration.findUnique({
    where: { userId_provider: { userId, provider: providerId } },
  });
  if (!integration || !integration.accessToken) throw new Error("Not connected");

  const since = integration.lastSyncedAt ?? new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  try {
    const accessToken = await freshAccessToken(integration);
    const metrics = await provider.fetchMetrics(accessToken, since);

    for (const m of metrics) {
      await prisma.wearableMetric.upsert({
        where: {
          userId_provider_metricType_date: {
            userId,
            provider: providerId,
            metricType: m.metricType,
            date: new Date(m.date),
          },
        },
        create: {
          userId,
          integrationId: integration.id,
          provider: providerId,
          metricType: m.metricType,
          date: new Date(m.date),
          value: m.value,
          unit: m.unit,
          raw: m.raw as Prisma.InputJsonValue | undefined,
        },
        update: {
          value: m.value,
          unit: m.unit,
          raw: m.raw as Prisma.InputJsonValue | undefined,
        },
      });
    }

    await prisma.integration.update({
      where: { id: integration.id },
      data: { lastSyncedAt: new Date(), status: "connected", lastError: null },
    });

    // Habits linked to this service tick themselves, shown and undoable.
    const autoLogged = await autoLogFromMetrics(userId, timeZone, providerId, metrics);
    return { synced: metrics.length, autoLogged };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    await prisma.integration.update({
      where: { id: integration.id },
      data: { status: "error", lastError: message },
    });
    throw err instanceof Error ? err : new Error(message);
  }
}

/**
 * Refresh any connected calendar that hasn't been read in a while. Fire and
 * forget: a conversation never waits on Google or Microsoft, and a failure is
 * recorded on the integration for the Profile screen to show.
 */
export function refreshStaleCalendars(
  userId: string,
  timeZone: string,
  log?: { warn: (obj: unknown, msg?: string) => void }
): void {
  void (async () => {
    const calendars = await prisma.integration.findMany({
      where: { userId, provider: { in: [...CALENDAR_PROVIDERS] }, status: { not: "disconnected" } },
      select: { provider: true, lastSyncedAt: true },
    });
    for (const c of calendars) {
      if (c.lastSyncedAt && Date.now() - c.lastSyncedAt.getTime() < CALENDAR_STALE_MS) continue;
      await syncProvider(userId, timeZone, c.provider).catch((err) =>
        log?.warn({ err, provider: c.provider }, "background calendar sync failed")
      );
    }
  })().catch(() => {});
}

// ─── Agenda ───────────────────────────────────────────────────────────────────

/** Titles are trimmed: a guide needs "Dentist", not a pasted meeting invite. */
const MAX_TITLE = 60;
const MAX_EVENTS = 16;

/** "09:30" from an ISO string's wall-clock portion, or null for a date-only value. */
function wallClock(iso: string): string | null {
  const t = iso.indexOf("T");
  return t === -1 ? null : iso.slice(t + 1, t + 6);
}

function dateKeyOf(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Agenda events as prompt lines, grouped as today and tomorrow. Pure.
 */
export function formatAgenda(events: AgendaEvent[], todayKey: string): string[] {
  const tomorrowKey = addDays(todayKey, 1);
  const lines: string[] = [];

  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start));
  for (const e of sorted) {
    const day = dateKeyOf(e.start);
    // Multi-day all-day events (a trip) started earlier but still cover today.
    const covers = e.allDay && day < todayKey && dateKeyOf(e.end) > todayKey;
    const label = day === todayKey || covers ? "Today" : day === tomorrowKey ? "Tomorrow" : null;
    if (!label) continue;

    const title = e.title.length > MAX_TITLE ? `${e.title.slice(0, MAX_TITLE - 1)}…` : e.title;
    const from = wallClock(e.start);
    const to = wallClock(e.end);
    lines.push(e.allDay || !from ? `${label}, all day: ${title}` : `${label} ${from}${to ? `–${to}` : ""}: ${title}`);
    if (lines.length >= MAX_EVENTS) break;
  }
  return lines;
}

/**
 * Today's and tomorrow's events from the first connected calendar, but only
 * if the user switched on calendarDetail. Empty otherwise, and on any error:
 * a calendar outage must never break a conversation.
 */
export async function agendaFor(userId: string, timeZone: string): Promise<string[]> {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { preferences: true } });
  const prefs = (profile?.preferences ?? {}) as { calendarDetail?: boolean };
  if (!prefs.calendarDetail) return [];

  const integration = await prisma.integration.findFirst({
    where: { userId, provider: { in: [...CALENDAR_PROVIDERS] }, status: "connected" },
    orderBy: { createdAt: "asc" },
  });
  const provider = integration ? PROVIDERS[integration.provider] : null;
  if (!integration || !provider?.fetchAgenda) return [];

  const todayKey = localDateKey(new Date(), timeZone);
  // A generous UTC window; formatAgenda keeps only local today and tomorrow.
  const from = new Date(Date.now() - 36 * 60 * 60 * 1000);
  const to = new Date(Date.now() + 60 * 60 * 60 * 1000);

  try {
    const token = await freshAccessToken(integration);
    const events = await provider.fetchAgenda(token, from, to, timeZone);
    return formatAgenda(events, todayKey);
  } catch {
    return [];
  }
}
