/**
 * What someone did in Kinextion's tools, kept just long enough for a guide to
 * follow up.
 *
 * The tools (Referee, Form Control, plans, Your space) used to end at the
 * tool. Someone could referee a two-hour game and Althea would never know.
 * Now each use is noted, the latest per tool, and the guides see the last few
 * days of it next to whether a workout has been logged since. So "you reffed
 * the game earlier, how was it? Want me to log it?" happens without anyone
 * filling in a form.
 *
 * Stored as a MemoryFact under "activity:<tool>", so it needs no new table
 * and goes when the account goes. Kept out of the general memory list (see
 * loadFactsForPrompt) because it's news, not a lasting fact.
 */

import { prisma } from "@kinextion/database";
import type { ToolActivity } from "@kinextion/shared";

export const ACTIVITY_PREFIX = "activity:";

/** How long a tool use stays worth asking about. */
const FRESH_DAYS = 3;

export async function recordToolActivity(userId: string, activity: ToolActivity): Promise<void> {
  const key = `${ACTIVITY_PREFIX}${activity.tool}`;
  const content = activity.detail ? `${activity.title} (${activity.detail})` : activity.title;
  await prisma.memoryFact.upsert({
    where: { userId_key: { userId, key } },
    create: { userId, key, content, tier: "pattern", category: "context", confidence: 1, source: "derived" },
    update: { content, lastSeenAt: new Date(), hits: { increment: 1 } },
  });
}

function ago(then: Date, now: Date, timeZone: string): string {
  const day = (d: Date) => d.toLocaleDateString("en-CA", { timeZone });
  const time = then.toLocaleTimeString("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).toLowerCase().replace(" ", "");
  if (day(then) === day(now)) return `today at ${time}`;
  if (day(then) === day(new Date(now.getTime() - 86_400_000))) return `yesterday at ${time}`;
  return then.toLocaleDateString("en-US", { timeZone, weekday: "long" });
}

/** One line per recent tool use, for the guides' prompt. Empty when there's nothing fresh. */
export async function toolActivityForPrompt(userId: string, timeZone: string, now = new Date()): Promise<string[]> {
  const since = new Date(now.getTime() - FRESH_DAYS * 86_400_000);
  const [uses, lastWorkout] = await Promise.all([
    prisma.memoryFact.findMany({
      where: { userId, key: { startsWith: ACTIVITY_PREFIX }, lastSeenAt: { gte: since } },
      orderBy: { lastSeenAt: "desc" },
      take: 5,
    }),
    prisma.workoutLog.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { createdAt: true, name: true } }),
  ]);
  return uses.map((u) => {
    const logged = lastWorkout && lastWorkout.createdAt >= u.lastSeenAt;
    return `${ago(u.lastSeenAt, now, timeZone)}: ${u.content}. ${logged ? `A workout ("${lastWorkout.name}") has been logged since.` : "No workout logged since."}`;
  });
}
