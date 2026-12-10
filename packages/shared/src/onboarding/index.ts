/**
 * What Kinextion asks when you arrive, and what it saves for later.
 *
 * Onboarding asks only what it needs to help today: what's wrong, specifically,
 * what's blocking them day to day, how far they'll let the guides in, and why
 * it matters. Everything else (your days, your
 * home, your kit, whether you see a therapist) arrives later, one question at
 * a time, each saying why it's being asked.
 */

import { z } from "zod";

export interface FocusArea {
  id: string;
  /** Said as something to move toward, not a problem to fix. */
  label: string;
  /** Asked straight after, because "sleep better" means ten different things. */
  question: string;
  specifics: readonly string[];
  category: "physical" | "mental" | "emotional" | "spiritual";
  /** Ways to finish "I'm someone who…", offered when the words don't come. */
  becoming: readonly string[];
}

export const FOCUS_AREAS: readonly FocusArea[] = [
  {
    id: "sleep",
    label: "Sleep better",
    question: "What would better sleep look like for you?",
    specifics: ["Falling asleep more easily", "Sleeping through the night", "Waking up with energy", "Getting more hours", "Getting up without a fight"],
    category: "physical",
    becoming: ["wakes up rested", "protects my evenings", "has energy for the people I love"],
  },
  {
    id: "moving",
    label: "Move more",
    question: "Where would you like moving to feel easier?",
    specifics: ["Getting started", "Doing it most weeks", "Fitting it into my day", "Knowing what to do", "Getting back into it"],
    category: "physical",
    becoming: ["moves every day, even a little", "enjoys being active", "keeps going after a missed day"],
  },
  {
    id: "strength",
    label: "Get stronger or fitter",
    question: "What would getting fitter mean for you?",
    specifics: ["Breaking through a plateau", "Training without getting hurt", "Having a real plan", "Showing up consistently", "Recovering well"],
    category: "physical",
    becoming: ["trains with a plan", "is strong for whatever life asks", "shows up, even on low days"],
  },
  {
    id: "food",
    label: "Eat well",
    question: "What would eating well look like for you?",
    specifics: ["Eating regular meals", "Eating earlier in the evening", "Cooking more often", "Eating calmly, not from stress", "Knowing what's right for me"],
    category: "physical",
    becoming: ["looks after myself with food", "cooks for myself", "eats without guilt"],
  },
  {
    id: "stress",
    label: "Feel calmer",
    question: "How does stress show up for you?",
    specifics: ["I can't switch off", "Too much on my plate", "I get short with people", "It sits in my body", "I avoid things"],
    category: "mental",
    becoming: ["stays steady under pressure", "knows how to switch off", "makes room to breathe"],
  },
  {
    id: "focus",
    label: "Focus better",
    question: "What pulls you off course most?",
    specifics: ["My phone", "Putting things off", "Too many things at once", "Running out of energy by afternoon"],
    category: "mental",
    becoming: ["finishes what I start", "is present, not on my phone", "does the important thing first"],
  },
  {
    id: "self",
    label: "Feel more like myself",
    question: "What would feeling like yourself again look like?",
    specifics: ["More energy", "A lighter mood", "A routine I like", "Feeling confident", "Doing things I love again"],
    category: "emotional",
    becoming: ["feels like myself again", "makes time for what I love", "is kind to myself"],
  },
  {
    id: "people",
    label: "Feel closer to people",
    question: "What would you like more of?",
    specifics: ["Time with friends", "Feeling connected", "Being present at home", "Finding people like me"],
    category: "emotional",
    becoming: ["shows up for my people", "is present at home", "reaches out first"],
  },
];

/** Labels used before 30 Nov 2026, so saved answers still find their area. */
const EARLIER_LABELS: Record<string, string> = {
  "My sleep": "sleep",
  "Moving my body": "moving",
  "Getting stronger or fitter": "strength",
  "How I eat": "food",
  Stress: "stress",
  "Focus and my phone": "focus",
  "Feeling more like myself": "self",
  "The people around me": "people",
};

export function findFocusArea(label: string | undefined): FocusArea | undefined {
  if (!label) return undefined;
  const id = EARLIER_LABELS[label];
  return FOCUS_AREAS.find((a) => a.label === label || a.id === id);
}

/** Asked as where they're starting from, so nobody feels behind. */
export const ROUTINE_OPTIONS = [
  "I've got something that mostly works",
  "I start, but it keeps slipping",
  "I've tried things, nothing's stuck yet",
  "This is my first real go",
] as const;

export const OBSTACLE_OPTIONS = [
  "I start strong, then drop off",
  "I forget",
  "My schedule changes a lot",
  "I don't know where to start",
  "I get overwhelmed",
  "I lose interest",
  "Other people need me",
  "I'm too tired",
] as const;

/** How they want to be talked to. Ids are stored; labels can change. */
export const HELP_STYLES = [
  { id: "straight", label: "Be straight with me", intensity: "intense", note: "Direct, and holds me to it" },
  { id: "gentle", label: "Be gentle with me", intensity: "gentle", note: "Patient on the hard days" },
  { id: "plan", label: "Tell me what to do", intensity: "balanced", note: "Clear next steps, less talk" },
  { id: "why", label: "Help me understand why", intensity: "balanced", note: "Questions before answers" },
] as const;

export type HelpStyleId = (typeof HELP_STYLES)[number]["id"];

/**
 * How far they'll let the guides in, asked at onboarding as "How can we help
 * you best?". It's the first read on how much someone wants AI in their data,
 * and it sets three things at once: how hard the guides push, how far they go
 * past talking (supportTools), and whether they may read calendar events.
 *
 * Ordered from least to most. Each step includes the ones before it. Honest
 * about the phone: iOS never lets an app see browsing or what happens inside
 * other apps, only limits the person chose through Screen Time (see
 * docs/support-tools.md). Permissions are still asked one at a time, when
 * they're first needed; this only says how far they're happy to go.
 */
export const INVOLVEMENT_LEVELS = [
  {
    id: "talk",
    label: "Just talk with me",
    note: "Only what you tell us. Nothing from your phone.",
    intensity: "gentle",
    supportTools: "talk",
    calendarDetail: false,
    forGuides: "only what they tell you; don't ask to connect anything unless they bring it up",
  },
  {
    id: "body",
    label: "Learn from my body and my day",
    note: "Sleep, steps and workouts from Apple Health, and how full your calendar is.",
    intensity: "balanced",
    supportTools: "suggest",
    calendarDetail: false,
    forGuides: "happy to connect Apple Health and their calendar; offer it when it would make your help more specific",
  },
  {
    id: "phone",
    label: "Help with my phone habits too",
    note: "Also time limits on apps like Instagram or TikTok, set together through Screen Time.",
    intensity: "balanced",
    supportTools: "set_up",
    calendarDetail: false,
    forGuides: "health, calendar, and help putting Screen Time limits on the apps that pull at them",
  },
  {
    id: "all",
    label: "All in. Use whatever helps",
    note: "Health, your calendar's events, Screen Time and nudges at the right moment. You can pull any of it back.",
    intensity: "intense",
    supportTools: "set_up",
    calendarDetail: true,
    forGuides: "everything the app can use; be proactive, connect the dots across their data, and nudge at the right moment",
  },
] as const;

export type InvolvementId = (typeof INVOLVEMENT_LEVELS)[number]["id"];
export const involvementSchema = z.enum(["talk", "body", "phone", "all"]);

export function findInvolvement(id: string | undefined | null) {
  return INVOLVEMENT_LEVELS.find((l) => l.id === id);
}

/**
 * Kinextion doesn't compare. Said in onboarding and in the guides' rules:
 * people start from different places, carry different things and are driven
 * by different reasons, so the only person to measure against is who you
 * were last week.
 */
export const NO_COMPARISON =
  "Kinextion never compares you to anyone. Everyone's path, situation and reasons are different, so the only person we measure you against is you.";

/**
 * The longest goal someone can write in their own words. The inputs, the
 * session routes and the saved profile all use this one number: when they
 * disagreed, a goal the app had accepted was refused by the API.
 */
export const GOAL_MAX = 160;

/** How much of a session is sent back each time. Longer talks keep the latest. */
export const SESSION_TURNS_MAX = 14;
export const SPECIFICS_MAX = 8;

/** Fits what someone gave us into what the session routes accept, rather than failing on it. */
export function sessionContext<T extends { name?: string; area: string; specifics: readonly string[]; routine?: string; obstacles: readonly string[]; turns: readonly SessionTurn[] }>(input: T) {
  return {
    ...(input.name ? { name: input.name.slice(0, 50) } : {}),
    area: input.area.trim().slice(0, GOAL_MAX),
    specifics: input.specifics.slice(0, SPECIFICS_MAX).map((s) => s.slice(0, 120)),
    ...(input.routine ? { routine: input.routine.slice(0, 60) } : {}),
    obstacles: input.obstacles.slice(0, 8).map((s) => s.slice(0, 120)),
    turns: input.turns.slice(-SESSION_TURNS_MAX).map((t) => ({ role: t.role, text: t.text.slice(0, 1500) })),
  };
}

export const understandingSchema = z.object({
  area: z.string().trim().min(1).max(GOAL_MAX),
  specifics: z.array(z.string().trim().min(1).max(120)).max(SPECIFICS_MAX).default([]),
  routine: z.string().trim().max(60).optional(),
  obstacles: z.array(z.string().trim().min(1).max(120)).max(8).default([]),
  helpStyle: z.enum(["straight", "gentle", "plan", "why"]).optional(),
  /** How they want to be helped, in their own words, beside or instead of a preset. */
  helpStyleOwn: z.string().trim().min(1).max(160).optional(),
  /** How far they'll let the guides in (INVOLVEMENT_LEVELS). */
  involvement: involvementSchema.optional(),
  /** From what they want, down to the real reason, in their words. */
  whyLadder: z.array(z.string().trim().min(1).max(160)).max(8).default([]),
  coreWhy: z.string().trim().max(200).optional(),
});

export type Understanding = z.infer<typeof understandingSchema>;

/**
 * The first thing anyone hears from Kairo: who they are, and why there are two
 * guides. The same for everyone, so the app says it at once while Kairo thinks
 * about their goal. The API tells Kairo it has been said. A belief, not a claim.
 */
export function kairoHello(name?: string): string {
  return `Hi${name?.trim() ? ` ${name.trim()}` : ""}, I'm Kairo, one of your two AI guides. We believe health has two sides that keep pulling on each other: your body and your day, and what's going on underneath. A rough night makes everything feel heavier, and a heavy mind makes for a rough night. Work on only one, and the other can quietly undo it. That's why there are two of us.`;
}

/** One side of the conversation, as the session routes receive it. */
export const sessionTurnSchema = z.object({
  role: z.enum(["guide", "you"]),
  text: z.string().trim().min(1).max(1500),
});

export type SessionTurn = z.infer<typeof sessionTurnSchema>;

export const whyTurnSchema = z.object({
  name: z.string().trim().max(50).optional(),
  area: z.string().trim().min(1).max(GOAL_MAX),
  specifics: z.array(z.string().trim().max(120)).max(SPECIFICS_MAX).default([]),
  routine: z.string().trim().max(60).optional(),
  obstacles: z.array(z.string().trim().max(120)).max(8).default([]),
  turns: z.array(sessionTurnSchema).max(SESSION_TURNS_MAX).default([]),
});

export type WhyTurnInput = z.infer<typeof whyTurnSchema>;

export interface WhyTurnResult {
  /** What the guide says next. Spoken aloud. */
  say: string;
  /** Their latest answer as a short label for the ladder, in their words. */
  ladder: string | null;
  done: boolean;
  coreWhy: string | null;
  concern: boolean;
}

export const habitProposalSchema = z.object({
  name: z.string().trim().min(1).max(100),
  anchor: z.string().trim().min(1).max(160),
  tiny: z.string().trim().min(1).max(160),
  full: z.string().trim().min(1).max(160),
  timeWindow: z.enum(["morning", "midday", "evening", "anytime"]),
  daysPerWeek: z.number().int().min(1).max(7),
});

export type HabitProposal = z.infer<typeof habitProposalSchema>;

export const negotiateTurnSchema = whyTurnSchema.extend({
  helpStyle: z.enum(["straight", "gentle", "plan", "why"]).optional(),
  helpStyleOwn: z.string().trim().min(1).max(160).optional(),
  involvement: involvementSchema.optional(),
  coreWhy: z.string().trim().max(200).optional(),
  /** What they told Kairo, in short, so Althea doesn't plan around the wrong life. */
  said: z.array(z.string().trim().min(1).max(800)).max(6).optional(),
  proposal: habitProposalSchema.optional(),
});

export type NegotiateTurnInput = z.infer<typeof negotiateTurnSchema>;

/** A starting point Althea offers, with why it fits this person. */
export interface HabitOption extends HabitProposal {
  because: string;
}

export interface NegotiateTurnResult {
  say: string;
  proposal: HabitProposal | null;
  agreed: boolean;
  /** On the opening turn: two or three places to start, built from what they said. */
  options?: HabitOption[];
}

/** A settled proposal as a habit, carrying their why. */
export function habitFromProposal(proposal: HabitProposal, coreWhy: string | undefined, category: FocusArea["category"]) {
  const everyDay = proposal.daysPerWeek >= 7;
  return {
    name: proposal.name,
    category,
    cue: proposal.anchor.slice(0, 200),
    response: proposal.tiny.slice(0, 200),
    fullVersion: proposal.full.slice(0, 200),
    ...(coreWhy ? { craving: coreWhy.slice(0, 200) } : {}),
    frequency: everyDay ? ("daily" as const) : ("weekly" as const),
    ...(everyDay ? {} : { perWeekTarget: proposal.daysPerWeek }),
    timeWindow: proposal.timeWindow,
  };
}

// ─── Getting to know you, a little at a time ─────────────────────────────────

export type GetToKnowField = "work" | "household" | "location" | "fitness" | "equipment" | "support";

export interface GetToKnowQuestion {
  id: GetToKnowField;
  question: string;
  /** What it's for. Shown every time, so nothing feels like prying. */
  why: string;
  placeholder?: string;
  options?: readonly { label: string; value: string }[];
  multi?: boolean;
}

export const GET_TO_KNOW: readonly GetToKnowQuestion[] = [
  {
    id: "work",
    question: "What does a normal weekday look like for you?",
    why: "So we don't plan a 6am anything around someone working nights. Only your guides see this.",
    placeholder: "e.g. desk job, home by six",
  },
  {
    id: "fitness",
    question: "How active are you right now?",
    why: "It keeps your first few weeks the right size.",
    options: [
      { label: "Not very", value: "beginner" },
      { label: "Somewhat", value: "intermediate" },
      { label: "Very", value: "advanced" },
    ],
  },
  {
    id: "household",
    question: "Who's at home with you?",
    why: "Evenings look different with kids at bath time or a partner on shifts. Skip it if you'd rather.",
    placeholder: "e.g. my partner and two kids",
  },
  {
    id: "equipment",
    question: "Is there anything you'd actually want to use?",
    why: "Having a gym membership and wanting to go are different things. Pick only what you'd use.",
    multi: true,
    options: [
      { label: "A gym", value: "A gym" },
      { label: "Weights at home", value: "Weights at home" },
      { label: "Somewhere to walk", value: "Somewhere to walk" },
      { label: "A bike", value: "A bike" },
      { label: "A friend to do it with", value: "A friend to do it with" },
      { label: "Just my body", value: "Just my body" },
    ],
  },
  {
    id: "location",
    question: "Roughly where do you live?",
    why: "Heat, cold and daylight change what's realistic. A city is plenty.",
    placeholder: "e.g. Houston",
  },
  {
    id: "support",
    question: "Do you talk to anyone for support, like a therapist or coach?",
    why: "Kairo can work alongside that and never replaces it. It doesn't need any details.",
    options: [
      { label: "Yes, regularly", value: "regular" },
      { label: "Now and then", value: "sometimes" },
      { label: "Not right now", value: "none" },
      { label: "I'd rather not say", value: "private" },
    ],
  },
];

/** The next question to ask, or null when there's nothing left or it's too soon. */
export function nextGetToKnow(state: { done: readonly string[]; lastShown: string | null }, today: string): GetToKnowQuestion | null {
  if (state.lastShown === today) return null;
  return GET_TO_KNOW.find((q) => !state.done.includes(q.id)) ?? null;
}
