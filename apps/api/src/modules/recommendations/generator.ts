/**
 * Generating one micro-recommendation.
 *
 * This used to be a stateless chat call from the phone: a good action, then
 * nothing. It's now the read half of a loop — every past recommendation and
 * what the user did with it feeds back in, so the system converges on what
 * actually gets done by *this* person rather than what reads well in general.
 *
 * Three tiers of tailoring, strongest last:
 *   1. Today's state — habits left, streaks, mood, wearables, calendar gaps.
 *   2. Measured preferences — categories and times that land, with sample
 *      sizes, gated so nothing is claimed on thin evidence.
 *   3. Verbatim history — the actual wording of recommendations they took and
 *      ignored, which carries the things statistics miss: too long, too gym,
 *      too chirpy, wrong kind of ask.
 */

import { SAFETY_BLOCK } from "@kinextion/ai-core";
import { WELLNESS_CATEGORIES } from "@kinextion/shared";
import { generateStructured } from "../ai/services/ai-service.js";
import type { HabitContext } from "../../lib/habit-context.js";
import type { RecommendationHistory } from "./preferences.js";

export interface RecommendationOption {
  /** The action. Under 15 words, starts with a verb. */
  action: string;
  /** Why this one, as a benefit felt today. Stored as the row's context. */
  why: string;
  category: string;
}

/**
 * Two options rather than one. Choosing between two feels like your own
 * decision rather than being told what to do (Possibilities, in Zoe
 * Chance's 4Ps), and which one gets picked is a preference signal too.
 */
export interface GeneratedRecommendation extends RecommendationOption {
  alternative: RecommendationOption | null;
}

/** Used when the model is unreachable — see the note at the call site. */
const FALLBACK: GeneratedRecommendation = {
  action: "Pick the easiest thing on your list and start it now.",
  why: "Couldn't reach the model just now, so this is the general answer rather than one built from your day.",
  category: "mental",
  alternative: {
    action: "Stand up and stretch for one minute.",
    why: "Also a general one: your back and your focus will both feel it this afternoon.",
    category: "physical",
  },
};

function toOption(
  raw: { action?: string; why?: string; category?: string } | undefined
): RecommendationOption | null {
  const action = raw?.action?.trim().slice(0, 160);
  const why = raw?.why?.trim().slice(0, 300);
  if (!action || !why) return null;
  return {
    action,
    why,
    category: WELLNESS_CATEGORIES.includes(raw?.category as never)
      ? (raw?.category as string)
      : "mental",
  };
}

function historySection(history: RecommendationHistory): string {
  const parts: string[] = [];

  if (history.lines.length) {
    parts.push(
      `### What this person actually acts on\n${history.lines.map((l) => `- ${l}`).join("\n")}`,
      history.profile.provisional
        ? "This is an early read — lean on it, but don't announce it as settled fact."
        : "This pattern is well established. Weight it heavily."
    );
  }

  if (history.landed.length) {
    parts.push(
      `### Recommendations they took\n${history.landed.map((c) => `- "${c}"`).join("\n")}\n` +
        "Match the shape of these — the length, the size of the ask, the tone."
    );
  }

  if (history.ignored.length) {
    parts.push(
      `### Recommendations they skipped\n${history.ignored.map((c) => `- "${c}"`).join("\n")}\n` +
        "Don't repeat these or anything close to them. Work out what they have in common and avoid it."
    );
  }

  if (parts.length === 0) {
    return (
      "### What this person actually acts on\n" +
      "Nothing yet: no recommendation has been answered, so don't claim to know what works for them. " +
      "What they've told Kinextion, above, still counts."
    );
  }

  return parts.join("\n\n");
}

/**
 * Whether this recommendation should echo who they said they are. About one
 * in three: often enough to sink in, rare enough that it never reads as a
 * slogan. Random rather than counted, because recommendations are generated
 * on demand and there's nothing to count against.
 */
function echoIdentity(contextBlock: string, roll = Math.random()): boolean {
  return contextBlock.includes("Who they are, in their words") && roll < 0.35;
}

export async function generateRecommendation(
  context: HabitContext,
  history: RecommendationHistory
): Promise<GeneratedRecommendation> {
  const system = [
    "You offer two micro-actions for right now inside Kinextion, for the user to choose between. Each is doable in two minutes or less.",
    "",
    "## The two options",
    "- Make them genuinely different: a different category, or a different kind of ask (move vs. pause, alone vs. reaching out). Never two versions of the same thing.",
    "- Put the one most likely to get done first.",
    "- Each reason is a benefit they'd feel today, concrete and immediate ('You'll sleep easier tonight'), never a long-term health claim.",
    "- Write them as invitations, not orders.",
    "",
    "## What makes a good one",
    "- It starts with a verb and takes under two minutes.",
    "- It fits what is actually left in their day, not an idealised day.",
    "- It is specific. 'Go for a walk' is weak; 'Walk to the end of the road and back' is not.",
    "- Never repeat a recommendation they've already been given this week.",
    "",
    "## Honesty",
    "- The reason may only cite signals present below, and may quote their numbers.",
    "- Never invent a step count, a sleep figure, a calendar event or a trend, and never say they told you something they didn't.",
    "- Their goal, their reason and their first habit are signals too. If any is below, build at least one option on it: a step toward it that fits this hour. They've just taken the time to tell us, so never say you don't know them yet.",
    "- Only when there is nothing below at all, give a good general action and say plainly that it's a general one.",
    "- Never compare them with other people. The only comparison is with themselves.",
    ...(echoIdentity(context.contextBlock)
      ? [
          "",
          "## Who they are",
          "- 'Who they are, in their words' is below. This time, let one reason quietly reflect it in fresh words, as a plain fact about them ('very much someone who protects their evenings'). Don't quote the whole line, and don't make the action about identity.",
        ]
      : []),
    "",
    SAFETY_BLOCK,
    "",
    "## Today",
    context.contextBlock.trim() || "Nothing tracked yet today.",
    "",
    "## What has worked for this person before",
    historySection(history),
  ].join("\n");

  try {
    const result = await generateStructured<{
      options?: Array<{ action?: string; why?: string; category?: string }>;
      // The older single-option shape, still accepted.
      action?: string;
      why?: string;
      category?: string;
    }>({
      task: "recommendation",
      system,
      messages: [
        {
          role: "user",
          content: "Give me two small things I could do right now.",
        },
      ],
      toolName: "recommend",
      toolDescription:
        "Return two micro-actions to choose between, each with its reason and category.",
      inputSchema: {
        type: "object",
        properties: {
          options: {
            type: "array",
            minItems: 2,
            maxItems: 2,
            items: {
              type: "object",
              properties: {
                action: {
                  type: "string",
                  maxLength: 120,
                  description: "The action. Under 15 words, starting with a verb. No preamble.",
                },
                why: {
                  type: "string",
                  maxLength: 240,
                  description:
                    "One sentence: the benefit they'd feel today, grounded in the specifics above.",
                },
                category: { type: "string", enum: [...WELLNESS_CATEGORIES] },
              },
              required: ["action", "why", "category"],
            },
          },
        },
        required: ["options"],
      },
    });

    const options = result.options?.length ? result.options.map(toOption) : [toOption(result)];
    const [first, second] = options;
    if (!first) return FALLBACK;

    const alternative = second && second.action !== first.action ? second : null;
    return { ...first, alternative };
  } catch {
    // A failed model call shouldn't leave the home screen with a hole in it,
    // and the fallback says what it is rather than passing itself off as
    // personalised. The caller stores it like any other, so a dismissal of a
    // fallback is still honest feedback about a generic suggestion.
    return FALLBACK;
  }
}
