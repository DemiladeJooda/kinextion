/**
 * What the research says a small habit can add up to.
 *
 * People tell their guides big things (be around for my kids, stop feeling
 * like this), then agree to something small (a ten-minute walk). On its own
 * the small thing can feel unrelated. A real finding, plainly put, shows the
 * line from one to the other, so they trust what they're building.
 *
 * Rules (docs/claims-and-sources.md: never fabricate, credit the researchers):
 * - Every finding is from a real, published study, checked against the
 *   paper's record on Crossref (1 Dec 2026). The wording stays inside what
 *   the paper reports. No rounding up, no "studies show".
 * - Claims are attributed to the researchers, never stated as plain fact.
 * - Nothing here is generated. The AI never writes a statistic; it can only
 *   point at one of these.
 *
 * To add one: find the paper, check the DOI resolves and the abstract
 * supports every word, add it here with its keywords, and add a row to
 * docs/claims-and-sources.md.
 */

export interface Evidence {
  id: string;
  /** One or two plain sentences, attributed. Read aloud-friendly. */
  finding: string;
  /** Short credit line: "Lally et al., 2010". */
  credit: string;
  /** The journal, for the source line. */
  journal: string;
  url: string;
  /** Word stems that make this the right finding for a habit. */
  keywords: readonly RegExp[];
  /** Only offered for these parts of life, when set. */
  categories?: readonly ("physical" | "mental" | "emotional" | "spiritual")[];
}

const word = (stem: string) => new RegExp(`\\b${stem}`, "i");

export const EVIDENCE: readonly Evidence[] = [
  {
    id: "screens-before-bed",
    finding:
      "In a sleep lab study, Anne-Marie Chang and colleagues found that reading on a glowing screen before bed meant people took longer to fall asleep and felt less alert the next morning than when they read a printed book.",
    credit: "Chang et al., 2015",
    journal: "PNAS",
    url: "https://doi.org/10.1073/pnas.1418490112",
    keywords: [word("phone"), word("screen"), word("device"), word("charg"), word("ipad"), word("tablet")],
  },
  {
    id: "social-media-limit",
    finding:
      "Melissa Hunt and colleagues asked students to cap Facebook, Instagram and Snapchat at 10 minutes each a day. After three weeks they felt less lonely and less depressed than students who carried on as usual.",
    credit: "Hunt et al., 2018",
    journal: "Journal of Social and Clinical Psychology",
    url: "https://doi.org/10.1521/jscp.2018.37.10.751",
    keywords: [word("instagram"), word("tiktok"), word("snapchat"), word("facebook"), word("social media"), word("feed"), word("scroll"), word("apps?\\b")],
  },
  {
    id: "sleep-regularity",
    finding:
      "Tracking more than 60,000 people with wrist sensors, Daniel Windred and colleagues found that regular bed and wake times predicted a lower risk of dying early better than the number of hours people slept.",
    credit: "Windred et al., 2024",
    journal: "SLEEP",
    url: "https://doi.org/10.1093/sleep/zsad253",
    keywords: [word("bedtime"), word("wake"), word("sleep"), word("same time"), word("lights out"), word("bed\\b")],
  },
  {
    id: "daily-steps",
    finding:
      "Pooling 15 studies from around the world, Amanda Paluch and colleagues found that the more steps adults took a day, the lower their risk of dying early, with the benefit levelling off around 6,000 to 10,000 steps depending on age.",
    credit: "Paluch et al., 2022",
    journal: "The Lancet Public Health",
    url: "https://doi.org/10.1016/S2468-2667(21)00302-9",
    keywords: [word("walk"), word("steps?\\b"), word("stroll"), word("hike")],
    categories: ["physical"],
  },
  {
    id: "exercise-depression",
    finding:
      "Across 218 trials, Michael Noetel and colleagues found that walking or jogging, yoga and strength training each eased depression, and the effect grew with how hard people worked.",
    credit: "Noetel et al., 2024",
    journal: "BMJ",
    url: "https://doi.org/10.1136/bmj-2023-075847",
    keywords: [word("walk"), word("run"), word("jog"), word("yoga"), word("workout"), word("exercis"), word("gym"), word("train"), word("move"), word("stretch")],
    categories: ["mental", "emotional"],
  },
  {
    id: "strength-training",
    finding:
      "Reviewing 16 studies, Haruki Momma and colleagues found that 30 to 60 minutes a week of strength training was linked with about a 10 to 20 percent lower risk of dying early, and of heart disease and cancer.",
    credit: "Momma et al., 2022",
    journal: "British Journal of Sports Medicine",
    url: "https://doi.org/10.1136/bjsports-2021-105061",
    keywords: [word("strength"), word("lift"), word("weights?\\b"), word("push.?ups?"), word("squat"), word("plank"), word("resistance"), word("gym"), word("dumbbell"), word("kettlebell")],
  },
  {
    id: "meditation",
    finding:
      "Reviewing 47 trials, Madhav Goyal and colleagues found moderate evidence that mindfulness meditation programmes ease anxiety, depression and pain.",
    credit: "Goyal et al., 2014",
    journal: "JAMA Internal Medicine",
    url: "https://doi.org/10.1001/jamainternmed.2013.13018",
    keywords: [word("meditat"), word("mindful"), word("breath"), word("breathe"), word("stillness"), word("quiet minute")],
  },
  {
    id: "social-ties",
    finding:
      "Pooling 148 studies of over 300,000 people, Julianne Holt-Lunstad and colleagues found that people with stronger relationships had a 50 percent greater chance of survival over the years they were followed.",
    credit: "Holt-Lunstad et al., 2010",
    journal: "PLoS Medicine",
    url: "https://doi.org/10.1371/journal.pmed.1000316",
    keywords: [word("call"), word("friend"), word("family"), word("mum"), word("mom"), word("dad"), word("text (?:a|someone|my)"), word("visit"), word("reach out"), word("connect"), word("dinner with")],
  },
  {
    id: "expressive-writing",
    finding:
      "Across 146 studies, Joanne Frattaroli found that writing about your thoughts and feelings gives a small but real lift to wellbeing on average.",
    credit: "Frattaroli, 2006",
    journal: "Psychological Bulletin",
    url: "https://doi.org/10.1037/0033-2909.132.6.823",
    keywords: [word("journal"), word("writ"), word("diary"), word("notebook")],
  },
];

/** How habits form at all: shown with every habit, because it's the step-by-step part. */
export const HABIT_FORMATION: Evidence = {
  id: "habit-formation",
  finding:
    "When Phillippa Lally and colleagues followed people building a new daily habit, it took anywhere from 18 to 254 days to feel automatic, and missing one day didn't undo it.",
  credit: "Lally et al., 2010",
  journal: "European Journal of Social Psychology",
  url: "https://doi.org/10.1002/ejsp.674",
  keywords: [],
};

/** Why "After I…" works: shown when nothing more specific fits. */
export const PLANNING: Evidence = {
  id: "implementation-intentions",
  finding:
    "Across 94 studies, Peter Gollwitzer and Paschal Sheeran found that people who planned exactly when they'd act, as in \"after I pour my coffee, I'll…\", followed through much more often than people who only set the goal.",
  credit: "Gollwitzer & Sheeran, 2006",
  journal: "Advances in Experimental Social Psychology",
  url: "https://doi.org/10.1016/S0065-2601(06)38002-1",
  keywords: [],
};

export interface HabitText {
  name: string;
  anchor?: string | null;
  tiny?: string | null;
  full?: string | null;
  category?: string | null;
}

/**
 * The finding that best fits this habit: the one whose keywords it mentions
 * most, among those allowed for its part of life. With no match, the planning
 * finding, since every Kinextion habit is tied to an "After I…" moment.
 */
export function evidenceFor(habit: HabitText): Evidence {
  const text = [habit.name, habit.anchor, habit.tiny, habit.full].filter(Boolean).join(" ");
  // The anchor is when, not what: "after I put my phone down" shouldn't make a walk about screens.
  const what = [habit.name, habit.tiny, habit.full].filter(Boolean).join(" ");
  let best: { e: Evidence; score: number } | null = null;
  for (const e of EVIDENCE) {
    if (e.categories && !(habit.category && (e.categories as readonly string[]).includes(habit.category))) continue;
    const score = e.keywords.reduce((n, k) => n + (k.test(what) ? 2 : k.test(text) ? 1 : 0), 0);
    if (score >= 2 && (!best || score > best.score)) best = { e, score };
  }
  return best?.e ?? PLANNING;
}
