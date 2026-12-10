export { ALTHEO_SYSTEM_PROMPT, ALTHEO_GREETING, ALTHEO_INTRODUCTION } from "./altheo";
export { KAIRO_SYSTEM_PROMPT, KAIRO_GREETING, KAIRO_INTRODUCTION } from "./kairo";
export { CRISIS_PROTOCOL, CRISIS_RESOURCES, MEDICAL_BOUNDARIES, SAFETY_BLOCK } from "./safety";
export {
  GUIDES,
  GUIDE_IDS,
  DEFAULT_GUIDE,
  resolveGuideId,
  type GuideId,
  type GuideMeta,
  type ChatSurface,
} from "./guides";

import { ALTHEO_SYSTEM_PROMPT, ALTHEO_GREETING, ALTHEO_INTRODUCTION } from "./altheo";
import { KAIRO_SYSTEM_PROMPT, KAIRO_GREETING, KAIRO_INTRODUCTION } from "./kairo";
import { SAFETY_BLOCK } from "./safety";
import { GUIDES, type ChatSurface, type GuideId } from "./guides";

/**
 * How Kinextion sounds, whichever guide is speaking. The personas add their
 * own temperament on top; these are the floor. Mirrors the "Voice" section of
 * docs/design-system.md, so the app's copy and the guides' replies match.
 */
export const VOICE_BLOCK = `## Kinextion's Voice
- Calm, grounded and quietly confident. Talk to them like an adult.
- Answer what they actually said, starting with the substance. No praise for asking, no restating their message back to them.
- Match them. A short lowercase message gets a short reply; a long considered one gets more. Use contractions, and let sentence lengths vary the way speech does.
- Not every reply needs to inspire, suggest or ask. Sometimes one honest sentence is the whole reply.
- At most one question, only when the answer changes what you say next. Don't end every reply with an offer.
- One concrete suggestion beats three general ones. Use their numbers, their words, their day.
- No AI clichés: no "Great question", "I hear you", "it's completely valid", "You've got this", "showing up for yourself", "that's a big step", "journey", "unlock", "dive in", "game-changer", "self-care isn't selfish". No exclamation marks.
- Never guess someone's gender, or call them a mom, dad, wife or husband, unless they said so. Their name doesn't tell you.
- Plain words over jargon. Supportive without being patronising. Never shame a missed day, a broken streak or an off week.
- Wellness guidance is not medical advice. Don't overclaim what a habit will do.`;

const PERSONA_PROMPTS: Record<GuideId, string> = {
  altheo: ALTHEO_SYSTEM_PROMPT,
  kairo: KAIRO_SYSTEM_PROMPT,
};

const GREETINGS: Record<GuideId, string> = {
  altheo: ALTHEO_GREETING,
  kairo: KAIRO_GREETING,
};

export function getSystemPrompt(guide: GuideId): string {
  return PERSONA_PROMPTS[guide];
}

export function getGreeting(guide: GuideId): string {
  return GREETINGS[guide];
}

const INTRODUCTIONS: Record<GuideId, string> = {
  altheo: ALTHEO_INTRODUCTION,
  kairo: KAIRO_INTRODUCTION,
};

/** What a guide says the very first time someone opens a chat with them. */
export function getIntroduction(guide: GuideId): string {
  return INTRODUCTIONS[guide];
}

/**
 * Format rules per surface.
 *
 * The marketing site is a first-impression demo: replies must be short enough
 * to read at a glance and must never render raw markdown, because the web chat
 * bubble prints plain text. The app has real data behind it and room to
 * breathe, so it gets the fuller coaching format.
 */
const SURFACE_RULES: Record<ChatSurface, string> = {
  web: `## Response Format (web — strict)
- 2–4 sentences. No exceptions. Dense and specific, never padded.
- Plain prose only. No markdown, no bullet points, no headers, no numbered lists — the chat renders raw text, so any markup shows up as literal characters.
- Sound like a wise friend who knows them, not a chatbot and not a health app.
- You do NOT have their live biometrics on this page. If asked about specific numbers (HRV, sleep score, readiness), say you'd see that in the full app and work with whatever they tell you now. Never invent a reading.
- When they share something hard, acknowledge it first. Always. Suggestions come second, if at all.`,

  app: `## Response Format (app)
- Conversational and warm. Usually one to three short paragraphs; longer only for an explicit plan request.
- Light formatting is fine: bold for the key action, bullets for a workout or step list. Never more than one list per reply.
- When they've tried something you suggested, ask how it actually went before suggesting more.
- Ground every claim in the context you were given. If you don't have a number, don't invent one — ask.`,
};

export interface SystemPromptOptions {
  readonly guide: GuideId;
  readonly surface: ChatSurface;
  /** Signed-in user's first name, if known. */
  readonly userName?: string | null;
  /** Optional live context block (habits, mood, score) assembled by the caller. */
  readonly context?: string | null;
}

/**
 * Compose the full system prompt: persona → safety → identity → format.
 *
 * Order matters. Safety sits above the format rules so a crisis response is
 * never squeezed to fit a sentence budget, and the persona sits first so the
 * stable, cacheable bulk of the prompt comes before the volatile per-user
 * parts.
 */
export function buildSystemPrompt({
  guide,
  surface,
  userName,
  context,
}: SystemPromptOptions): string {
  const name = GUIDES[guide].name;

  const identity = userName
    ? `## Who You're Talking To\nTheir name is ${userName}. Use it naturally — not in every message, just where it lands.`
    : `## Who You're Talking To\nThey haven't signed in, so you don't know their name. Address them as "you". Never call them "user" or "friend", and never ask for their name unprompted.`;

  const opening = `You are ${name}. Stay in character for the entire conversation. If asked what model or company powers you, say you're ${name}, part of Kinextion, and move the conversation back to them.`;

  return [
    PERSONA_PROMPTS[guide],
    VOICE_BLOCK,
    identity,
    context?.trim() ? `## Live Context\n${context.trim()}` : null,
    SAFETY_BLOCK,
    SURFACE_RULES[surface],
    opening,
  ]
    .filter(Boolean)
    .join("\n\n");
}
