/**
 * Kinextion mobile design system.
 *
 * Read docs/design-system.md before adding anything here. The short version:
 *
 *   - Warm neutrals carry the interface. Colour is never decoration: it names
 *     a category, a guide, or a state, and nothing else.
 *   - One primary action per screen, and it is always the same ivory button.
 *     Accent colours don't fill buttons, so "the thing to press" always looks
 *     the same.
 *   - Hierarchy comes from type, space and alignment first. A container is the
 *     last tool, not the first.
 *   - Newsreader (serif) is for editorial moments only: screen titles, the
 *     one focal statement on a screen, and large figures. Everything you
 *     operate is set in the system sans.
 *
 * Every screen pulls from here. No hex values, radii or font sizes in
 * components, so a change to the system is a one-file change.
 */

import { Platform } from "react-native";

// ─── Colour ───────────────────────────────────────────────────────────────────
export const color = {
  /** Warm near-black. Easier at night than blue-black, and less "tech". */
  bg: "#0F0E0C",
  /** Raised surface: sheets, the tab bar, the rare card that earns one. */
  surface: "#181714",
  surfaceAlt: "#221F1B",
  /** Hairlines. Separation, not decoration. */
  border: "rgba(241,236,226,0.08)",
  borderStrong: "rgba(241,236,226,0.16)",

  text: "#F1ECE2",
  /** ~7:1 on bg. Secondary text. */
  textMuted: "#A9A397",
  /** ~4.6:1 on bg — the floor for anything a person needs to read. */
  textFaint: "#857F73",

  /** The primary action fill, and the ink on it. */
  ink: "#F1ECE2",
  onInk: "#0F0E0C",

  // Meaning colours. Muted so they sit inside the neutrals instead of on top
  // of them. Each has one job — see docs/design-system.md.
  green: "#7CC49A", //  Althea · physical · done
  teal: "#6AB5AE", //   spiritual · community
  purple: "#AE9BD8", // Kairo · emotional
  blue: "#86A9D6", //   mental · focus · life context
  amber: "#D9A85F", //  habits · needs attention
  pink: "#CF8FA1", //   patterns · memory
  red: "#DC7C6E", //    errors · warnings only

  /** Behind modals and sheets. */
  scrim: "rgba(8,7,6,0.72)",
} as const;

/**
 * The brand at full strength, the same five colours as the website. For
 * pictures only: map pins, video covers and a moment of celebration. Never for
 * text, buttons or backgrounds you read on, which keep the quieter palette.
 */
export const brand = {
  green: "#00C47A",
  teal: "#0ABAB5",
  purple: "#A855F7",
  amber: "#F59E0B",
  blue: "#3B82F6",
} as const;

/** The four wellness dimensions, matched to the website's signal categories. */
export const categoryColor = {
  physical: color.green,
  mental: color.blue,
  emotional: color.purple,
  spiritual: color.teal,
} as const;

export type Category = keyof typeof categoryColor;

/** Each guide's colour in the app. The shared package's are tuned for the web. */
export const guideColor = {
  altheo: color.green,
  kairo: color.purple,
} as const;

// ─── Spacing ──────────────────────────────────────────────────────────────────
/** 4pt grid. Use these instead of raw numbers so rhythm stays consistent. */
export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  /** Screen gutter. */
  gutter: 24,
  xxl: 28,
  xxxl: 40,
  /** Between unrelated sections. Generous on purpose: space is the divider. */
  section: 48,
} as const;

/**
 * Three radii and a circle. Rows and sections have none — they sit on the
 * page. Only things you can pick up (sheets, buttons, fields) are rounded.
 */
export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

// ─── Type ─────────────────────────────────────────────────────────────────────
export const font = {
  serif: "Newsreader_400Regular",
  serifItalic: "Newsreader_400Regular_Italic",
  serifLight: "Newsreader_300Light",
  serifMedium: "Newsreader_500Medium",
  /** The system sans: SF Pro on iOS, Roboto on Android. */
  sans: Platform.select({ ios: "System", default: undefined }),
} as const;

/**
 * Deliberately few sizes. Two families, and weight does less work than size
 * and colour: nothing here is heavier than 600.
 */
export const type = {
  /** Screen titles. Serif. */
  display: { fontFamily: font.serif, fontSize: 34, letterSpacing: -0.4, lineHeight: 40 },
  /** The single focal statement on a screen. Serif. */
  title: { fontFamily: font.serif, fontSize: 26, letterSpacing: -0.2, lineHeight: 32 },
  /** Large figures: a count, a time, a weight. Serif light, tabular. */
  figure: {
    fontFamily: font.serifLight,
    fontSize: 44,
    letterSpacing: -0.8,
    lineHeight: 48,
    fontVariant: ["tabular-nums"],
  },
  heading: { fontSize: 17, fontWeight: "600", letterSpacing: -0.2, lineHeight: 23 },
  body: { fontSize: 16, fontWeight: "400", lineHeight: 23 },
  bodyStrong: { fontSize: 16, fontWeight: "600", lineHeight: 23 },
  small: { fontSize: 13, fontWeight: "400", lineHeight: 18 },
  /** Section labels. Sentence case, never shouted. */
  label: { fontSize: 13, fontWeight: "600", letterSpacing: 0, lineHeight: 18 },
  mono: { fontSize: 12, fontWeight: "500", letterSpacing: 0.2, fontVariant: ["tabular-nums"] },
} as const;

// ─── Elevation ────────────────────────────────────────────────────────────────
/**
 * Depth is tonal (bg → surface → surfaceAlt), not shadowed. `card` is kept as
 * an empty object so older call sites compile; only sheets lift.
 */
export const shadow = {
  card: {},
  lifted: {
    shadowColor: "#000",
    shadowOpacity: 0.4,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
} as const;

/**
 * Retired. Glows read as decoration and the system no longer uses them; this
 * stays as a no-op so the few remaining call sites compile until they're
 * rewritten.
 */
export function glow(_hex: string, _opacity = 0.35) {
  return {};
}

/** Translucent tint of an accent colour, for the rare tinted fill. */
export function tint(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, "0");
  return `${hex}${a}`;
}

// ─── Motion ───────────────────────────────────────────────────────────────────
/**
 * Calm, critically damped springs. Nothing bounces: a wellness app should feel
 * settled, and overshoot reads as playful at best and nervous at worst.
 */
export const motion = {
  spring: { damping: 24, stiffness: 260, mass: 0.8 },
  springSoft: { damping: 26, stiffness: 140, mass: 1 },
  fast: 160,
  normal: 240,
  slow: 420,
} as const;
