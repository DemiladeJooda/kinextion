/**
 * The filter in front of community comments.
 *
 * App Review 1.2 asks for three things where people post: a way to filter
 * objectionable material before it's posted, a way to report it, and a way
 * to block whoever posted it. Reports and blocks catch what a filter can't
 * judge; this catches what nobody should have to report: slurs, and telling
 * someone to kill themselves. It runs on the server, so an old app can't
 * skip it.
 *
 * Deliberately narrow. A broad swear list blocks ordinary venting ("this
 * week was shit") in a product built for honesty, and false positives teach
 * people the filter is arbitrary. Each term here has no innocent reading as a
 * whole word. Spacing, repeated letters and digit swaps ("n1gg3r",
 * "f a g g o t") are undone before matching.
 *
 * The terms are stored ROT13 so this file doesn't read as a list of slurs.
 */

const rot13 = (s: string) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 13) % 26) + 97));

/** Matched with spaces or punctuation allowed between letters. */
const LONG = ["avttre", "avttn", "snttbg", "ergneq", "genaal", "jrgonpx"].map(rot13);
/** Too short to match across spaces safely: whole words only. */
const SHORT = ["snt", "xvxr", "fcvp", "puvax", "phag", "xlf"].map(rot13);
/** Telling someone to end their life, in its common forms. */
const PHRASES = [/\bkill\s+(your|ur)\s*self\b/, /\bgo\s+(kill|hang)\s+(your|ur)\s*self\b/, /\b(you|u)\s+should\s+(die|kill\s+(your|ur)\s*self)\b/];

const LEET: Record<string, string> = { "0": "o", "1": "i", "!": "i", "3": "e", "4": "a", "@": "a", "5": "s", "$": "s", "7": "t" };

function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[0134579!@$]/g, (c) => LEET[c] ?? c);
}

/** Each letter may repeat, with spaces, dots, dashes or underscores between letters. */
const spaced = (word: string) => new RegExp(`(^|[^a-z])${word.split("").map((c) => `${c}+`).join("[\\s._*-]*")}(e?s|ed|ing)?($|[^a-z])`);
const whole = (word: string) => new RegExp(`(^|[^a-z])${word.split("").map((c) => `${c}+`).join("")}s?($|[^a-z])`);

const PATTERNS = [...LONG.map(spaced), ...SHORT.map(whole), ...PHRASES];

/** True when a comment shouldn't be posted as written. */
export function isObjectionable(text: string): boolean {
  const t = normalise(text);
  return PATTERNS.some((p) => p.test(t));
}

/** What the person is told. Plain, not a lecture, and it doesn't repeat the word. */
export const OBJECTIONABLE_MESSAGE =
  "That includes words that aren't allowed in Kinextion communities. Change it and try again.";
