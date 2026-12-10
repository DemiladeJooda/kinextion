/**
 * "I'm someone who…", said back.
 *
 * Identity-based habits work because people act like who they believe they
 * are, and belief grows from hearing it and seeing evidence for it. So the
 * line someone wrote at onboarding comes back around the app, in different
 * words each time and never on every screen, so it settles in as a plain
 * fact about them rather than a slogan.
 *
 * Present tense, on purpose: "you're someone who…", not "you're becoming".
 */

/** "someone who runs fast." → "runs fast" */
export function identityCore(identity: string | null | undefined): string | null {
  const core = identity
    ?.trim()
    .replace(/^(i'?m|i am)\s+/i, "")
    .replace(/^someone\s+who\s+/i, "")
    .replace(/[.!]+$/, "")
    .trim();
  return core && core.length >= 2 ? core : null;
}

const HEADLINES: readonly ((x: string) => string)[] = [
  (x) => `You're someone who ${x}.`,
  (x) => `Someone who ${x}. That's you.`,
  (x) => `Still someone who ${x}, whatever today brings.`,
  (x) => `This is what someone who ${x} looks like.`,
  (x) => `Someone who ${x} shows up like this.`,
];

const AFTER_A_WIN: readonly ((x: string) => string)[] = [
  (x) => `That's what someone who ${x} does.`,
  (x) => `More proof you're someone who ${x}.`,
  (x) => `Someone who ${x}. Today said so.`,
];

/** A whole number from a string, so the same day picks the same line. */
function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/**
 * The line under the greeting for a given day, or null on the days it rests.
 * Shown roughly two days in three: often enough to sink in, not so often it
 * turns into wallpaper.
 */
export function identityHeadline(identity: string | null | undefined, dayKey: string): string | null {
  const core = identityCore(identity);
  if (!core) return null;
  const h = hash(`${dayKey}:${core}`);
  if (h % 3 === 0) return null;
  return HEADLINES[h % HEADLINES.length]!(core);
}

/** Said once the day's done. Different words from the morning's. */
export function identityAfterWin(identity: string | null | undefined, dayKey: string): string | null {
  const core = identityCore(identity);
  if (!core) return null;
  return AFTER_A_WIN[hash(`win:${dayKey}:${core}`) % AFTER_A_WIN.length]!(core);
}

/**
 * For the guides' prompts: how to use it. Kept in one place so chat, check-in
 * and micro-recommendations say it the same way.
 */
export const IDENTITY_ECHO_RULE =
  "They told us who they are: 'someone who …'. Treat it as already true, not a goal. Now and then, not every time, let it show through in your own words: 'that's the runner in you', 'very you, protecting your evenings'. Vary the phrasing, never quote the whole line back word for word, and never use it to guilt them after a miss.";
