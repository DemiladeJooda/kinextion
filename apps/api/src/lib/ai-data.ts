/**
 * Whose data may reach an AI model.
 *
 * Kinextion's guides are a third-party model, so anything placed in a prompt
 * has been "ingested" as far as a partner's terms are concerned. Read on the
 * official pages on 2 December 2026:
 *
 *  - Strava, API Policy 5.3: no use in connection with operating any AI
 *    application, naming "ingestion into a context window", and including data
 *    derived from it. 5.x adds that a user's consent doesn't change this.
 *  - Spotify, Developer Policy III: no ingesting Spotify content into a model.
 *  - Oura, API and MCP Agreement: the API may not be used to prompt, or
 *    otherwise provide input to, an AI model.
 *  - WHOOP, API Terms: no use to develop or improve any AI application. Less
 *    explicit about prompts, but too broad to rely on.
 *
 * Habits also log themselves from connected data, and the guides read habits,
 * so keeping the raw numbers out isn't enough: these providers can't be
 * connected at all until we hold their written permission. Apple Health and
 * Health Connect are the way in: people's watches and rings write there, the
 * person grants Kinextion access directly, and Apple allows it with consent
 * (App Review 5.1.2 and 5.1.3).
 *
 * This is an allow list on purpose: a provider added later stays out of
 * prompts until someone has read its terms and adds it here.
 */

const AI_ALLOWED = ["apple_health", "health_connect", "google_calendar", "outlook_calendar"] as const;

/** For a Prisma `where`: only rows whose source allows AI use. */
export const aiAllowedProviders = { in: [...AI_ALLOWED] as string[] };

export function mayReachAi(provider: string): boolean {
  return (AI_ALLOWED as readonly string[]).includes(provider);
}

/** Built, but held back: their terms don't allow what Kinextion would do with them. */
export function isHeld(provider: string): boolean {
  return !mayReachAi(provider);
}
