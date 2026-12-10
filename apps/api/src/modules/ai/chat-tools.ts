/**
 * What the guides can do in the app, not just say.
 *
 * Asked "make me a habit for this" in chat, Altheo and Kairo used to reply
 * with a description and nothing else. These tools let them act: create or
 * change a habit, log one, save a check-in, make tomorrow's promise, note
 * something worth remembering. Every action:
 *
 *   - goes through the same rules as the app's own buttons (logHabitDay,
 *     saveCheckIn, changeToUpdate, statusSideEffects), so a guide can't do
 *     anything a tap couldn't;
 *   - is validated with Zod before it runs — the model's input is a request,
 *     not a command;
 *   - comes back to the app as a card with Undo, so nothing a guide does is
 *     silent or permanent.
 *
 * Whatever matters from a conversation ends up as real app data — a habit,
 * a log, a check-in, a fact — rather than in a stored transcript.
 */

import type Anthropic from "@anthropic-ai/sdk";
import type { FastifyBaseLogger } from "fastify";
import { z } from "zod";
import { prisma, type Prisma } from "@kinextion/database";
import {
  addDays,
  CONNECT_TOPICS,
  changeToUpdate,
  createHabitSchema,
  dateFromKey,
  describeChange,
  describeHabitPlan,
  displayFields,
  habitChangeSchema,
  habitTimeWindowSchema,
  awayReasonSchema,
  localDateKey,
  nextMondayKey,
  wellnessCategorySchema,
} from "@kinextion/shared";
import { logHabitDay } from "../habits/log-day.js";
import { schedulePolish } from "../habits/polish.js";
import { saveCheckIn } from "../checkin/save.js";
import { statusSideEffects } from "../../lib/habit-status.js";
import { upsertFacts } from "../../lib/memory/store.js";
import { toStructuredSchema } from "./services/ai-service.js";
import { habitData } from "../../lib/habit-json.js";
import { endAway, startAway } from "../habits/away.js";
import { recomputeTodayScore } from "../../lib/score.js";
import {
  ACTIVE_STATUSES,
  DEFAULT_TRIAL_DAYS,
  MAX_OPEN,
  areaSchema,
  findingSchema,
  readFindings,
  trialDates,
  withFinding,
} from "../../lib/investigations.js";

/** Habits a guide may create in one reply — three being built is plenty. */
const MAX_CREATES_PER_TURN = 3;

// ─── Undo ─────────────────────────────────────────────────────────────────────

export const undoSpecSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("archive_habit"), habitId: z.string() }),
  z.object({
    kind: z.literal("restore_habit"),
    habitId: z.string(),
    previous: z.record(z.unknown()),
  }),
  z.object({
    kind: z.literal("restore_log"),
    habitId: z.string(),
    date: z.string().date(),
    previous: z.object({ completed: z.boolean(), state: z.string() }).nullable(),
  }),
  z.object({ kind: z.literal("drop_promise"), habitId: z.string(), forDate: z.string().date() }),
  z.object({ kind: z.literal("forget_fact"), factId: z.string() }),
  z.object({ kind: z.literal("end_away") }),
  z.object({ kind: z.literal("drop_investigation"), investigationId: z.string() }),
  z.object({ kind: z.literal("delete_workout"), workoutId: z.string() }),
]);

export type UndoSpec = z.infer<typeof undoSpecSchema>;

export interface ChatAction {
  kind:
    | "habit_created"
    | "habit_changed"
    | "habit_logged"
    | "checkin_saved"
    | "promise_made"
    | "remembered"
    | "away_started"
    | "investigation"
    | "connect_offer"
    | "workout_logged";
  title: string;
  detail?: string;
  /** For connect_offer: the Connect topic whose podcasts and playlists to show. */
  connectTopic?: string;
  /** Absent when an action can't be undone from the card (a check-in, which
   *  is edited on its own screen instead). */
  undo?: UndoSpec;
}

// ─── Tool inputs ──────────────────────────────────────────────────────────────

const connectOfferInput = z.object({
  topic: z.enum(CONNECT_TOPICS.map((t) => t.id) as [string, ...string[]]),
  reason: z.string().trim().max(120).optional(),
});

const createInput = z.object({
  name: z.string().trim().min(1).max(100),
  category: wellnessCategorySchema,
  anchor: z.string().trim().min(1).max(200),
  tiny_version: z.string().trim().min(1).max(200),
  usual_version: z.string().trim().max(200).optional(),
  why: z.string().trim().max(200).optional(),
  frequency: z.enum(["daily", "weekly", "custom"]),
  days: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  times_per_week: z.number().int().min(1).max(7).optional(),
  part_of_day: habitTimeWindowSchema,
  start: z.enum(["today", "monday"]).optional(),
  /** Counted habits: "8" glasses, tiny "2". */
  usual_amount: z.number().positive().max(100_000).optional(),
  tiny_amount: z.number().positive().max(100_000).optional(),
  unit: z.string().trim().min(1).max(20).optional(),
});

const changeInput = z.object({ habit_id: z.string(), change: habitChangeSchema });

const logInput = z.object({
  habit_id: z.string(),
  how: z.enum(["done", "tiny", "rest"]),
  day: z.enum(["today", "yesterday"]).default("today"),
  /** For a counted habit: how much ("6" glasses). The habit's own amounts decide what it counts as. */
  amount: z.number().min(0).max(100_000).optional(),
});

const checkInInput = z.object({
  mood: z.number().int().min(1).max(10),
  energy: z.number().int().min(1).max(10).optional(),
  stress: z.number().int().min(1).max(10).optional(),
});

const promiseInput = z.object({ habit_ids: z.array(z.string()).min(1).max(3) });

const awayInput = z.object({
  reason: awayReasonSchema,
  until: z.string().date().optional(),
});

const investigateInput = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("open"),
    concern: z.string().trim().min(3).max(120),
    area: areaSchema,
  }),
  z.object({
    action: z.literal("finding"),
    investigation_id: z.string(),
    factor: findingSchema.shape.factor,
    verdict: findingSchema.shape.verdict,
    evidence: z.string().trim().max(200).optional(),
  }),
  z.object({
    action: z.literal("try"),
    investigation_id: z.string(),
    change: z.string().trim().min(3).max(200),
    days: z.number().int().optional(),
  }),
  z.object({
    action: z.literal("close"),
    investigation_id: z.string(),
    outcome: z.enum(["resolved", "closed", "referred"]),
  }),
]);

const workoutInput = z.object({
  name: z.string().trim().min(1).max(100),
  type: z.enum(["strength", "cardio", "mobility", "mixed"]),
  minutes: z.number().int().min(1).max(600).optional(),
  how_hard: z.enum(["too_easy", "just_right", "too_hard"]).optional(),
  notes: z.string().trim().max(200).optional(),
});

const rememberInput = z.object({
  fact: z.string().trim().min(3).max(200),
  kind: z.enum(["constraint", "identity", "goal", "preference", "context"]),
  lasting: z.boolean(),
});

// ─── Tool definitions ─────────────────────────────────────────────────────────

function tool(name: string, description: string, schema: Record<string, unknown>): Anthropic.Beta.BetaTool {
  return {
    name,
    description,
    input_schema: toStructuredSchema(schema) as Anthropic.Beta.BetaTool.InputSchema,
    // Inputs stream as they're written; they're validated with Zod before
    // anything runs, so a truncated input is an error, never an action.
    eager_input_streaming: true,
  };
}

const CHANGE_SCHEMA = {
  type: "object",
  description: "Exactly one change.",
  properties: {
    type: { type: "string", enum: ["shrink", "move", "schedule", "pause", "none"] },
    response: { type: "string", description: "For shrink: the new tiny version." },
    cue: { type: "string", description: "For move: the new anchor, 'After I …'." },
    timeWindow: { type: "string", enum: ["morning", "midday", "evening", "anytime"] },
    frequency: { type: "string", enum: ["daily", "weekly", "custom"] },
    targetDays: { type: "array", items: { type: "integer" }, description: "For custom: weekdays, 0 = Sunday." },
    perWeekTarget: { type: "integer", description: "For weekly: times a week." },
  },
  required: ["type"],
};

export const CHAT_TOOLS: Anthropic.Beta.BetaTool[] = [
  tool(
    "create_habit",
    "Add a habit to their Today list. Use when they ask you to set one up, or agree to one you offered. Always give it an anchor and a tiny version.",
    {
      type: "object",
      properties: {
        name: { type: "string", description: "What they do, under 6 words." },
        category: { type: "string", enum: ["physical", "mental", "emotional", "spiritual"] },
        anchor: { type: "string", description: "An existing moment in their day: 'After I …' or 'When I …'." },
        tiny_version: { type: "string", description: "The bad-day version that still counts, e.g. '5 push-ups on your knees'." },
        usual_version: { type: "string", description: "The normal version, e.g. '10 push-ups'." },
        why: { type: "string", description: "Why it matters to them, in their words, if they said." },
        frequency: { type: "string", enum: ["daily", "weekly", "custom"], description: "weekly = a number of times a week; custom = certain weekdays." },
        days: { type: "array", items: { type: "integer" }, description: "For custom: weekdays, 0 = Sunday." },
        times_per_week: { type: "integer", description: "For weekly." },
        part_of_day: { type: "string", enum: ["morning", "midday", "evening", "anytime"] },
        start: { type: "string", enum: ["today", "monday"], description: "Default today." },
        usual_amount: { type: "number", description: "Only when they want to count an amount each day (8 glasses, 20 pages). Most habits are yes/no; leave this out unless they talk in amounts." },
        tiny_amount: { type: "number", description: "Counted habits only: the amount that still counts on a bad day." },
        unit: { type: "string", description: "Counted habits only: glasses, pages, minutes, km…" },
      },
      required: ["name", "category", "anchor", "tiny_version", "frequency", "part_of_day"],
    }
  ),
  tool(
    "change_habit",
    "Change one of their existing habits: make the tiny version smaller, move it to a different moment or part of the day, change the days, or pause it. Use when they ask, or agree to a change you offered.",
    {
      type: "object",
      properties: { habit_id: { type: "string" }, change: CHANGE_SCHEMA },
      required: ["habit_id", "change"],
    }
  ),
  tool(
    "log_habit",
    "Mark a habit for today (or yesterday, before noon). Use when they tell you they did it ('done'), did the tiny version ('tiny'), or are taking a planned rest day ('rest').",
    {
      type: "object",
      properties: {
        habit_id: { type: "string" },
        how: { type: "string", enum: ["done", "tiny", "rest"] },
        day: { type: "string", enum: ["today", "yesterday"] },
        amount: {
          type: "number",
          description: "Counted habits only: how much they said (6 glasses → 6). 'how' is then worked out from the habit's amounts.",
        },
      },
      required: ["habit_id", "how"],
    }
  ),
  tool(
    "save_check_in",
    "Save how they're feeling today, 1–10, when they tell you plainly (e.g. 'honestly about a 4 today'). Don't guess a number they didn't give.",
    {
      type: "object",
      properties: {
        mood: { type: "integer", description: "1 = awful, 10 = great." },
        energy: { type: "integer", description: "1–10, only if they said." },
        stress: { type: "integer", description: "1–10, only if they said." },
      },
      required: ["mood"],
    }
  ),
  tool(
    "promise_tomorrow",
    "Record what they're committing to do tomorrow, when they say so. Their morning reminder will quote it back.",
    {
      type: "object",
      properties: { habit_ids: { type: "array", items: { type: "string" } } },
      required: ["habit_ids"],
    }
  ),
  tool(
    "remember",
    "Note one thing worth keeping beyond this conversation: an injury, a schedule, a goal, a preference. One line, in third person. Not for passing moods or anything the app already tracks.",
    {
      type: "object",
      properties: {
        fact: { type: "string" },
        kind: { type: "string", enum: ["constraint", "identity", "goal", "preference", "context"] },
        lasting: { type: "boolean", description: "True if it should be kept indefinitely (an injury, a value)." },
      },
      required: ["fact", "kind", "lasting"],
    }
  ),
  tool(
    "investigate",
    "Record 'Working it out' as it happens. open: when you start looking into something that keeps coming back. finding: each factor you've judged likely, ruled out or unclear, with the evidence in a few words. try: the one change they've agreed to test; the app asks 'better, same or worse?' when the days are up. close: resolved, closed (stopped without an answer), or referred (a red flag came up; this belongs with a clinician).",
    {
      type: "object",
      properties: {
        action: { type: "string", enum: ["open", "finding", "try", "close"] },
        investigation_id: {
          type: "string",
          description: "For finding, try and close: an id from 'What You're Working Out Together', or the one open just returned.",
        },
        concern: { type: "string", description: "For open: the problem in a few plain words, e.g. 'Lower back aches after work'." },
        area: { type: "string", enum: ["body", "sleep", "energy", "mood"], description: "For open." },
        factor: { type: "string", description: "For finding: e.g. 'Long unbroken sitting', 'Shoes'." },
        verdict: { type: "string", enum: ["suspect", "ruled_out", "unclear"], description: "For finding." },
        evidence: { type: "string", description: "For finding: what points that way, in a few words. Never a quote." },
        change: { type: "string", description: "For try: the one concrete change, anchored to their day." },
        days: { type: "integer", description: `For try: how long before checking back, 3 to 14. Default ${DEFAULT_TRIAL_DAYS}.` },
        outcome: { type: "string", enum: ["resolved", "closed", "referred"], description: "For close." },
      },
      required: ["action"],
    }
  ),
  tool(
    "going_away",
    "Pause their habits while they're away (travel, illness, family, a move), so nothing counts as missed. Only when they say they're going away or can't keep their routine for a while. It starts now, not on a later date: if they're leaving in a few days, say so and suggest they tell you on the day. Work out 'until' from today's date when they say how long. They'll be asked whether each habit's cue still fits when they're back.",
    {
      type: "object",
      properties: {
        reason: { type: "string", enum: ["travel", "illness", "family", "move", "other"] },
        until: { type: "string", description: "YYYY-MM-DD they expect to be back, if they said." },
      },
      required: ["reason"],
    }
  ),
  tool(
    "log_workout",
    "Log a workout they did today: a gym session, a run, a game they played or refereed, a plan session from Form Control. Use when they tell you about it, or say yes when you offer after seeing it in 'What They Did in Kinextion's Tools'. It counts toward today's score.",
    {
      type: "object",
      properties: {
        name: { type: "string", description: "What they did, short: 'Refereed basketball', 'Glutes plan: Day A', '5k run'." },
        type: { type: "string", enum: ["strength", "cardio", "mobility", "mixed"], description: "Refereeing or playing a sport is cardio unless they say otherwise." },
        minutes: { type: "integer", description: "How long, if they said or it's clear." },
        how_hard: { type: "string", enum: ["too_easy", "just_right", "too_hard"], description: "Only if they said how it felt." },
        notes: { type: "string", description: "Anything worth keeping, in a few words: a distance, a sore knee." },
      },
      required: ["name", "type"],
    }
  ),
  tool(
    "offer_connect",
    "Show playlists and a podcast that fit what they're working on, as two quiet rows under your reply. Use it when they're about to do the thing, or say it's dull or hard to start (a run, a lift, winding down). Mention it in passing, in your own words, like a friend would. The links open in the music app they already use; you can't see what they play. At most once a day, and never when they're upset or in a hard moment.",
    {
      type: "object",
      properties: {
        topic: { type: "string", enum: CONNECT_TOPICS.map((t) => t.id), description: "The topic that matches what they're doing." },
        reason: { type: "string", description: "A caption they read under the row, so speak to them, kindly: 'For the minutes after five.' Never describe them, like 'Gets bored'. Under 60 characters." },
      },
      required: ["topic"],
    }
  ),
];

/** Added to the guides' system prompt whenever tools are offered. */
export const CHAT_ACTIONS_PROMPT = [
  "## Acting in the app",
  "You can act on what they say, not only reply: create or change a habit, log one, log a workout, save a check-in, record tomorrow's promise, remember something, or pause everything while they're away. Habit ids are in 'Their Habits'.",
  "- When they ask you to do something, do it — don't describe it and leave them to do it themselves.",
  "- For anything they didn't ask for, offer first and act once they agree.",
  "- Keep habits small: an anchor to an existing moment and a tiny version that still counts on a bad day.",
  `- Create at most ${MAX_CREATES_PER_TURN} habits at a time. If they're already building three, say so kindly and offer to shrink one instead.`,
  "- Say something to them before you use a tool, so they aren't left waiting on silence.",
  "- After acting, say in one short sentence what you did. The app shows a card with Undo, so don't ask them to confirm again.",
  "- If an action fails, the result says why; tell them plainly and offer what you can do instead.",
  "- When you're working something out with them, record it with investigate as you go. Don't announce the tool; the app shows a quiet card.",
].join("\n");

// ─── Running a tool ───────────────────────────────────────────────────────────

/** How an offered listen is noted in the transcript, and found again. */
export const LISTEN_NOTE = "Offered a listen:";

export interface ToolContext {
  userId: string;
  timeZone: string;
  log: FastifyBaseLogger;
  /** Habits created so far this turn. */
  created: number;
  /** A listen was already offered today; a second one is clutter. */
  listenOffered?: boolean;
}

export interface ToolOutcome {
  /** What the model is told. */
  result: string;
  isError?: boolean;
  action?: ChatAction;
}

function fail(result: string): ToolOutcome {
  return { result, isError: true };
}

async function ownedHabit(userId: string, habitId: string) {
  const habit = await prisma.habit.findUnique({ where: { id: habitId } });
  return habit && habit.userId === userId && habit.isActive ? habit : null;
}

export async function runChatTool(name: string, raw: unknown, ctx: ToolContext): Promise<ToolOutcome> {
  const today = localDateKey(new Date(), ctx.timeZone);

  switch (name) {
    case "create_habit": {
      const p = createInput.safeParse(raw);
      if (!p.success) return fail(`Invalid habit: ${p.error.issues.map((i) => i.message).join(", ")}`);
      if (ctx.created >= MAX_CREATES_PER_TURN) return fail("That's enough new habits for one go.");
      const i = p.data;
      const input = createHabitSchema.safeParse({
        name: i.name,
        category: i.category,
        cue: i.anchor,
        response: i.tiny_version,
        fullVersion: i.usual_version,
        craving: i.why,
        frequency: i.frequency,
        targetDays: i.frequency === "custom" ? i.days : undefined,
        perWeekTarget: i.frequency === "weekly" ? (i.times_per_week ?? 1) : undefined,
        timeWindow: i.part_of_day,
        ...(i.usual_amount
          ? { measureTarget: i.usual_amount, measureTiny: i.tiny_amount, measureUnit: i.unit }
          : {}),
      });
      if (!input.success) return fail(`Invalid habit: ${input.error.issues.map((x) => x.message).join(", ")}`);
      if (input.data.frequency === "custom" && !input.data.targetDays?.length) {
        return fail("A certain-days habit needs at least one day.");
      }
      const monday = nextMondayKey(today);
      const habit = await prisma.habit.create({
        data: {
          userId: ctx.userId,
          ...habitData(input.data),
          startsOn: i.start === "monday" && monday !== today ? dateFromKey(monday) : null,
        },
      });
      ctx.created++;
      schedulePolish(ctx.log, habit.id, ctx.userId);
      const plan = describeHabitPlan({ name: habit.name, cue: habit.cue, response: habit.response }).plan;
      return {
        result: `Created "${habit.name}" (id ${habit.id}). It's on their Today list${i.start === "monday" ? " from Monday" : ""}.`,
        action: {
          kind: "habit_created",
          title: `Added: ${habit.name}`,
          detail: plan,
          undo: { kind: "archive_habit", habitId: habit.id },
        },
      };
    }

    case "change_habit": {
      const p = changeInput.safeParse(raw);
      if (!p.success) return fail(`Invalid change: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const habit = await ownedHabit(ctx.userId, p.data.habit_id);
      if (!habit) return fail("No such habit. Use an id from 'Their Habits'.");
      const update = changeToUpdate(p.data.change);
      if (!update) return { result: "Nothing to change." };

      const previous = Object.fromEntries(
        Object.keys(update).map((k) => [k, (habit as Record<string, unknown>)[k] ?? null])
      );
      const extra = await statusSideEffects(habit, update.status, today);
      await prisma.habit.updateMany({
        where: { id: habit.id, userId: ctx.userId },
        data: { ...update, ...extra } as Prisma.HabitUpdateManyMutationInput,
      });
      schedulePolish(ctx.log, habit.id, ctx.userId);
      return {
        result: `Changed "${habit.name}": ${describeChange(p.data.change)}.`,
        action: {
          kind: "habit_changed",
          title: `${habit.name}: ${describeChange(p.data.change)}`,
          undo: { kind: "restore_habit", habitId: habit.id, previous },
        },
      };
    }

    case "log_habit": {
      const p = logInput.safeParse(raw);
      if (!p.success) return fail(`Invalid log: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const date = p.data.day === "yesterday" ? addDays(today, -1) : today;
      const before = await prisma.habitLog.findUnique({
        where: { habitId_date: { habitId: p.data.habit_id, date: dateFromKey(date) } },
      });
      const state = p.data.how === "tiny" ? "minimum" : p.data.how;
      const result = await logHabitDay({
        userId: ctx.userId,
        timeZone: ctx.timeZone,
        habitId: p.data.habit_id,
        date,
        state,
        completed: state !== "rest",
        value: p.data.amount,
        source: "chat",
      });
      if (!result.ok) return fail(result.error);
      const logged = result.log;
      const amountLabel =
        p.data.amount != null && logged.value != null
          ? `${logged.value}${logged.completed ? "" : ", not enough to count yet"}`
          : null;
      const label =
        amountLabel ??
        (logged.state === "minimum" ? "tiny version" : logged.state === "rest" ? "rest day" : "done");
      return {
        result: `Logged "${result.habitName}" as ${label} for ${p.data.day}.`,
        action: {
          kind: "habit_logged",
          title: `${result.habitName}: ${label}${p.data.day === "yesterday" ? " (yesterday)" : ""}`,
          undo: {
            kind: "restore_log",
            habitId: p.data.habit_id,
            date,
            previous: before ? { completed: before.completed, state: before.state } : null,
          },
        },
      };
    }

    case "save_check_in": {
      const p = checkInInput.safeParse(raw);
      if (!p.success) return fail(`Invalid check-in: ${p.error.issues.map((i) => i.message).join(", ")}`);
      await saveCheckIn(ctx.userId, ctx.timeZone, p.data);
      const parts = [`mood ${p.data.mood}/10`];
      if (p.data.energy) parts.push(`energy ${p.data.energy}/10`);
      if (p.data.stress) parts.push(`stress ${p.data.stress}/10`);
      return {
        result: `Saved today's check-in: ${parts.join(", ")}.`,
        action: { kind: "checkin_saved", title: "Check-in saved", detail: `${parts.join(" · ")}. Edit it in Check-in.` },
      };
    }

    case "promise_tomorrow": {
      const p = promiseInput.safeParse(raw);
      if (!p.success) return fail(`Invalid promise: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const tomorrow = addDays(today, 1);
      const names: string[] = [];
      let undo: UndoSpec | undefined;
      for (const id of p.data.habit_ids) {
        const habit = await ownedHabit(ctx.userId, id);
        if (!habit) continue;
        const shown = displayFields(habit);
        const text = describeHabitPlan({ name: habit.name, cue: shown.cue, response: shown.response }).plan;
        await prisma.precommitment.upsert({
          where: { habitId_forDate: { habitId: habit.id, forDate: dateFromKey(tomorrow) } },
          create: { userId: ctx.userId, habitId: habit.id, forDate: dateFromKey(tomorrow), text },
          update: { text },
        });
        names.push(habit.name);
        undo ??= { kind: "drop_promise", habitId: habit.id, forDate: tomorrow };
      }
      if (!names.length) return fail("No such habits. Use ids from 'Their Habits'.");
      return {
        result: `Recorded tomorrow's promise: ${names.join(", ")}.`,
        action: {
          kind: "promise_made",
          title: `Promised for tomorrow: ${names.join(", ")}`,
          detail: "Your morning reminder will say it back to you.",
          // One promise per card can be undone; several are rare and each
          // can be changed tomorrow evening.
          undo: names.length === 1 ? undo : undefined,
        },
      };
    }

    case "log_workout": {
      const p = workoutInput.safeParse(raw);
      if (!p.success) return fail(`Invalid workout: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const w = p.data;
      const workout = await prisma.workoutLog.create({
        data: {
          userId: ctx.userId,
          name: w.name,
          type: w.type,
          duration: w.minutes,
          difficulty: w.how_hard,
          exercises: (w.notes ? [{ name: w.name, notes: w.notes }] : []) as Prisma.InputJsonValue,
        },
      });
      await recomputeTodayScore(ctx.userId, ctx.timeZone).catch(() => null);
      return {
        result: `Logged "${workout.name}" as a ${workout.type} workout${w.minutes ? ` of ${w.minutes} minutes` : ""}.`,
        action: {
          kind: "workout_logged",
          title: `Workout logged: ${workout.name}`,
          detail: [w.minutes ? `${w.minutes} min` : null, w.type, w.notes].filter(Boolean).join(" · "),
          undo: { kind: "delete_workout", workoutId: workout.id },
        },
      };
    }

    case "offer_connect": {
      const p = connectOfferInput.safeParse(raw);
      if (!p.success) return fail(`Invalid offer: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const topic = CONNECT_TOPICS.find((t) => t.id === p.data.topic);
      if (!topic) return fail("No such topic.");
      if (ctx.listenOffered) return fail("You've already offered a listen today. Leave it there and carry on talking.");
      ctx.listenOffered = true;
      return {
        result: "Shown under your reply: playlists, and a podcast if there is one.",
        action: {
          kind: "connect_offer",
          title: `${LISTEN_NOTE} ${topic.label.toLowerCase()}`,
          detail: p.data.reason,
          connectTopic: topic.id,
        },
      };
    }

    case "remember": {
      const p = rememberInput.safeParse(raw);
      if (!p.success) return fail(`Invalid note: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const slug = p.data.fact.toLowerCase().replace(/[^a-z0-9]+/g, "_").slice(0, 40).replace(/^_|_$/g, "");
      const key = `${p.data.kind}:${slug}`;
      await upsertFacts(ctx.userId, [
        { tier: p.data.lasting ? "core" : "pattern", category: p.data.kind, key, content: p.data.fact, confidence: 0.9 },
      ]);
      const fact = await prisma.memoryFact.findUnique({ where: { userId_key: { userId: ctx.userId, key } } });
      return {
        result: "Noted.",
        action: {
          kind: "remembered",
          title: "Remembered",
          detail: p.data.fact,
          undo: fact ? { kind: "forget_fact", factId: fact.id } : undefined,
        },
      };
    }

    case "going_away": {
      const p = awayInput.safeParse(raw);
      if (!p.success) return fail(`Invalid away: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const r = await startAway(ctx.userId, today, p.data);
      if (!r.ok) return fail(r.error);
      const back = r.data.endsOn ? ` until ${r.data.endsOn}` : "";
      return {
        result: `Paused ${r.data.habits.length} habit(s)${back}. Nothing counts as missed while they're away.`,
        action: {
          kind: "away_started",
          title: `Away${back ? `, back ${new Date(`${r.data.endsOn}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}` : ""}`,
          detail: `${r.data.habits.map((h) => h.name).join(", ") || "No habits"} paused. Nothing counts as missed.`,
          undo: { kind: "end_away" },
        },
      };
    }

    case "investigate": {
      const p = investigateInput.safeParse(raw);
      if (!p.success) return fail(`Invalid investigation: ${p.error.issues.map((i) => i.message).join(", ")}`);
      const i = p.data;

      if (i.action === "open") {
        const active = await prisma.investigation.count({
          where: { userId: ctx.userId, status: { in: [...ACTIVE_STATUSES] } },
        });
        if (active >= MAX_OPEN) {
          return fail(`They already have ${MAX_OPEN} open. Close or finish one before opening another.`);
        }
        const inv = await prisma.investigation.create({
          data: { userId: ctx.userId, concern: i.concern, area: i.area },
        });
        return {
          result: `Opened (id ${inv.id}). Record findings as you go.`,
          action: {
            kind: "investigation",
            title: `Working out: ${inv.concern}`,
            detail: "Kept with your guides. You can close it any time.",
            undo: { kind: "drop_investigation", investigationId: inv.id },
          },
        };
      }

      const inv = await prisma.investigation.findUnique({ where: { id: i.investigation_id } });
      if (!inv || inv.userId !== ctx.userId) {
        return fail("No such investigation. Use an id from 'What You're Working Out Together'.");
      }

      if (i.action === "finding") {
        const findings = withFinding(readFindings(inv.findings), {
          factor: i.factor,
          verdict: i.verdict,
          evidence: i.evidence ?? "",
        });
        await prisma.investigation.update({ where: { id: inv.id }, data: { findings } });
        // Findings are working notes, not news: no card for each one.
        return { result: `Noted: ${i.factor}, ${i.verdict.replace("_", " ")}.` };
      }

      if (i.action === "try") {
        if (inv.status !== "open" && inv.status !== "testing") return fail("That investigation is closed.");
        const { startedOn, checkBackOn, days } = trialDates(today, i.days ?? DEFAULT_TRIAL_DAYS);
        await prisma.investigation.update({
          where: { id: inv.id },
          data: { status: "testing", experiment: i.change, experimentStartedOn: startedOn, checkBackOn },
        });
        return {
          result: `Recorded. The app will ask how it's going in ${days} days.`,
          action: {
            kind: "investigation",
            title: `Trying for ${days} days: ${i.change}`,
            detail: `For "${inv.concern}". You'll be asked how it went.`,
          },
        };
      }

      await prisma.investigation.update({
        where: { id: inv.id },
        data: { status: i.outcome, checkBackOn: null },
      });
      return {
        result: `Closed as ${i.outcome}.`,
        action:
          i.outcome === "referred"
            ? {
                kind: "investigation",
                title: "Worth seeing someone about",
                detail: `"${inv.concern}" is one for a doctor or physio, so it's no longer being looked into here.`,
              }
            : undefined,
      };
    }

    default:
      return fail(`Unknown tool ${name}.`);
  }
}

// ─── Undo ─────────────────────────────────────────────────────────────────────

const RESTORABLE = new Set([
  "response",
  "cue",
  "timeWindow",
  "frequency",
  "targetDays",
  "perWeekTarget",
  "status",
]);

/** Reverse an action from its card. Everything is scoped to the user. */
export async function undoChatAction(
  userId: string,
  timeZone: string,
  undo: UndoSpec,
  log: FastifyBaseLogger
): Promise<boolean> {
  switch (undo.kind) {
    case "archive_habit": {
      const r = await prisma.habit.updateMany({ where: { id: undo.habitId, userId }, data: { isActive: false } });
      return r.count > 0;
    }
    case "restore_habit": {
      const habit = await prisma.habit.findUnique({ where: { id: undo.habitId } });
      if (!habit || habit.userId !== userId) return false;
      const previous = Object.fromEntries(Object.entries(undo.previous).filter(([k]) => RESTORABLE.has(k)));
      const extra = await statusSideEffects(
        habit,
        typeof previous.status === "string" ? previous.status : undefined,
        localDateKey(new Date(), timeZone)
      );
      const r = await prisma.habit.updateMany({
        where: { id: undo.habitId, userId },
        data: { ...previous, ...extra } as Prisma.HabitUpdateManyMutationInput,
      });
      if (r.count) schedulePolish(log, undo.habitId, userId);
      return r.count > 0;
    }
    case "restore_log": {
      const habit = await prisma.habit.findUnique({ where: { id: undo.habitId } });
      if (!habit || habit.userId !== userId) return false;
      const date = dateFromKey(undo.date);
      if (undo.previous) {
        await prisma.habitLog.update({
          where: { habitId_date: { habitId: undo.habitId, date } },
          data: { completed: undo.previous.completed, state: undo.previous.state },
        });
      } else {
        await prisma.habitLog.deleteMany({ where: { habitId: undo.habitId, userId, date } });
      }
      return true;
    }
    case "drop_promise": {
      const r = await prisma.precommitment.deleteMany({
        where: { habitId: undo.habitId, userId, forDate: dateFromKey(undo.forDate) },
      });
      return r.count > 0;
    }
    case "forget_fact": {
      const r = await prisma.memoryFact.deleteMany({ where: { id: undo.factId, userId } });
      return r.count > 0;
    }
    case "end_away": {
      const r = await endAway(userId, localDateKey(new Date(), timeZone));
      return r.ok;
    }
    case "drop_investigation": {
      const r = await prisma.investigation.deleteMany({ where: { id: undo.investigationId, userId } });
      return r.count > 0;
    }
    case "delete_workout": {
      const r = await prisma.workoutLog.deleteMany({ where: { id: undo.workoutId, userId } });
      if (r.count) await recomputeTodayScore(userId, timeZone).catch(() => null);
      return r.count > 0;
    }
  }
}
