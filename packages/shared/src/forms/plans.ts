/**
 * Workout plans, found by goal.
 *
 * Form Control used to ask "what are you training?" and expect an exercise
 * name. Plenty of people know the goal ("get stronger", "build my glutes")
 * and not the exercises. These are plain, fixed plans built from the form
 * library: no AI writing them, no personal advice, just well-worn structures
 * shown clearly. Which plan someone picks and what they do with it is passed
 * to the guides, so Kairo and Althea can follow up.
 *
 * Every exercise id must exist in FORM_LIBRARY (checked in plans.test.ts),
 * so each row opens the full demonstration and the camera check.
 */

import { FORM_LIBRARY } from "./library.js";

export interface PlanExercise {
  /** An id from FORM_LIBRARY. */
  id: string;
  sets: number;
  /** "8–12", "30s", "10 each side". */
  reps: string;
  /** Seconds between sets. */
  rest: number;
}

export interface PlanDay {
  name: string;
  /** What this day is for, in a few words. */
  focus: string;
  exercises: readonly PlanExercise[];
}

export interface WorkoutPlan {
  id: string;
  /** The goal, as someone would say it. */
  goal: string;
  title: string;
  summary: string;
  daysPerWeek: number;
  minutes: number;
  level: "Beginner" | "Any level" | "Some experience";
  gear: string;
  /** How to run it week to week: progression, rest days, what to expect. */
  how: readonly string[];
  days: readonly PlanDay[];
  /** Words people use for this goal, for matching what they type. */
  words: readonly string[];
  /** For the workout log. */
  type: "strength" | "cardio" | "mobility" | "mixed";
}

/**
 * What the plans are built on: the public activity guidelines and the
 * standard reference on progressing strength training. Shown on every plan,
 * because health guidance in an app should say where it comes from (App
 * Review 1.4.1), and because it's true: the weekly days, the sets and reps
 * and the "add a little when it gets easy" all come from these.
 */
export const PLAN_SOURCES: readonly { title: string; url: string }[] = [
  {
    title: "WHO guidelines on physical activity and sedentary behaviour (2020)",
    url: "https://www.who.int/publications/i/item/9789240015128",
  },
  {
    title: "Physical Activity Guidelines for Americans, 2nd edition (US HHS)",
    url: "https://odphp.health.gov/our-work/nutrition-physical-activity/physical-activity-guidelines/current-guidelines",
  },
  {
    title: "ACSM position stand: progression models in resistance training for healthy adults (2009)",
    url: "https://pubmed.ncbi.nlm.nih.gov/19204579/",
  },
];

export const WORKOUT_PLANS: readonly WorkoutPlan[] = [
  {
    id: "stronger-basics",
    goal: "Get stronger",
    title: "Strong basics",
    summary: "Three full-body days built on squats, push-ups, rows and hinges. Simple, and it works for years.",
    daysPerWeek: 3,
    minutes: 40,
    level: "Any level",
    gear: "Dumbbells or a gym. Bodyweight swaps on every exercise.",
    how: [
      "Leave a day between sessions, e.g. Monday, Wednesday, Friday.",
      "Pick a weight you could lift two more times than the reps say. When every set feels that way, go up a little next time.",
      "Alternate A and B: A, B, A one week, then B, A, B the next.",
      "Form first. Film a set with Form Control if something feels off.",
    ],
    days: [
      {
        name: "Day A",
        focus: "Squat and push",
        exercises: [
          { id: "goblet-squat", sets: 3, reps: "8–10", rest: 90 },
          { id: "push-up", sets: 3, reps: "6–12", rest: 90 },
          { id: "one-arm-row", sets: 3, reps: "10 each side", rest: 60 },
          { id: "plank", sets: 3, reps: "30s", rest: 45 },
        ],
      },
      {
        name: "Day B",
        focus: "Hinge and pull",
        exercises: [
          { id: "romanian-deadlift", sets: 3, reps: "8–10", rest: 90 },
          { id: "overhead-press", sets: 3, reps: "8–10", rest: 90 },
          { id: "reverse-lunge", sets: 3, reps: "8 each side", rest: 60 },
          { id: "dead-bug", sets: 3, reps: "8 each side", rest: 45 },
        ],
      },
    ],
    words: ["stronger", "strength", "strong", "lift", "lifting", "weights", "power", "tone", "toned", "fit", "fitter", "full body"],
    type: "strength",
  },
  {
    id: "glutes",
    goal: "Build your glutes",
    title: "Glutes and legs",
    summary: "Bridges, thrusts and lunges, done often and with control. Stronger hips help your back and knees too.",
    daysPerWeek: 3,
    minutes: 35,
    level: "Any level",
    gear: "A bench or sofa edge. Dumbbells help but aren't needed.",
    how: [
      "Three days a week with a rest day between.",
      "Squeeze and pause for a second at the top of every bridge and thrust. That pause does most of the work.",
      "Add reps first, then weight. When you hit the top of the range on every set, make it harder.",
      "Glutes grow slowly. Give it eight weeks before you judge it.",
    ],
    days: [
      {
        name: "Day A",
        focus: "Hips",
        exercises: [
          { id: "hip-thrust", sets: 4, reps: "10–15", rest: 75 },
          { id: "romanian-deadlift", sets: 3, reps: "10", rest: 75 },
          { id: "side-lunge", sets: 3, reps: "8 each side", rest: 60 },
          { id: "glute-bridge", sets: 2, reps: "20", rest: 45 },
        ],
      },
      {
        name: "Day B",
        focus: "Legs",
        exercises: [
          { id: "split-squat", sets: 3, reps: "10 each side", rest: 75 },
          { id: "goblet-squat", sets: 3, reps: "12", rest: 75 },
          { id: "step-up", sets: 3, reps: "10 each side", rest: 60 },
          { id: "single-leg-deadlift", sets: 2, reps: "8 each side", rest: 60 },
        ],
      },
    ],
    words: ["glute", "glutes", "butt", "bum", "booty", "behind", "hips", "peach", "bigger butt", "big butt", "bottom", "legs", "thighs", "lower body"],
    type: "strength",
  },
  {
    id: "upper-body",
    goal: "Build your upper body",
    title: "Chest, back and arms",
    summary: "Push and pull in balance, so your shoulders stay healthy while your chest, back and arms grow.",
    daysPerWeek: 3,
    minutes: 40,
    level: "Some experience",
    gear: "Dumbbells or a gym. A pull-up bar if you have one.",
    how: [
      "Push day, pull day, then repeat, with a rest day between.",
      "Every pushing set gets a pulling set. That balance is what keeps shoulders happy.",
      "Last set of each exercise: stop one or two reps before you'd fail.",
    ],
    days: [
      {
        name: "Push",
        focus: "Chest, shoulders, triceps",
        exercises: [
          { id: "bench-press", sets: 4, reps: "6–10", rest: 120 },
          { id: "overhead-press", sets: 3, reps: "8–10", rest: 90 },
          { id: "triceps-dip", sets: 3, reps: "8–12", rest: 60 },
          { id: "lateral-raise", sets: 3, reps: "12–15", rest: 45 },
        ],
      },
      {
        name: "Pull",
        focus: "Back and biceps",
        exercises: [
          { id: "pull-up", sets: 4, reps: "As many as clean", rest: 120 },
          { id: "bent-over-row", sets: 3, reps: "8–10", rest: 90 },
          { id: "face-pull", sets: 3, reps: "15", rest: 45 },
          { id: "biceps-curl", sets: 3, reps: "10–12", rest: 45 },
        ],
      },
    ],
    words: ["upper body", "chest", "arms", "biceps", "back", "shoulders", "muscle", "bulk", "bigger", "build muscle", "pecs", "v shape"],
    type: "strength",
  },
  {
    id: "lean-conditioning",
    goal: "Lose fat and get fitter",
    title: "Lean and conditioned",
    summary: "Short circuits that keep your heart rate up, plus strength to keep the muscle you have.",
    daysPerWeek: 3,
    minutes: 30,
    level: "Any level",
    gear: "No equipment.",
    how: [
      "Do each circuit with as little rest between exercises as you can, then rest the time shown before the next round.",
      "Walk on the days in between. Daily steps matter more than people think.",
      "Food does most of the work for fat loss. Training keeps you strong while it happens.",
      "Swap jumps for steps any time your knees or neighbours need it.",
    ],
    days: [
      {
        name: "Circuit A",
        focus: "Whole body",
        exercises: [
          { id: "squat", sets: 4, reps: "15", rest: 60 },
          { id: "push-up", sets: 4, reps: "8–12", rest: 60 },
          { id: "mountain-climber", sets: 4, reps: "30s", rest: 60 },
          { id: "jumping-jack", sets: 4, reps: "40s", rest: 60 },
        ],
      },
      {
        name: "Circuit B",
        focus: "Legs and core",
        exercises: [
          { id: "reverse-lunge", sets: 4, reps: "10 each side", rest: 60 },
          { id: "burpee", sets: 4, reps: "8", rest: 60 },
          { id: "high-knees", sets: 4, reps: "30s", rest: 60 },
          { id: "plank", sets: 4, reps: "30s", rest: 60 },
        ],
      },
    ],
    words: ["lose weight", "weight loss", "fat", "lean", "slim", "cut", "shred", "burn", "cardio", "conditioning", "stamina", "fitter", "fitness", "endurance", "belly"],
    type: "mixed",
  },
  {
    id: "core",
    goal: "A stronger core",
    title: "Solid middle",
    summary: "Core work that protects your back: holding still under load, not endless crunches.",
    daysPerWeek: 3,
    minutes: 15,
    level: "Any level",
    gear: "No equipment.",
    how: [
      "Fifteen minutes, three times a week. It fits after another workout or on its own.",
      "Move slowly. If your lower back lifts or arches, make it easier.",
      "Add five seconds or two reps a week.",
    ],
    days: [
      {
        name: "Core",
        focus: "Bracing and control",
        exercises: [
          { id: "dead-bug", sets: 3, reps: "8 each side", rest: 30 },
          { id: "plank", sets: 3, reps: "30–45s", rest: 30 },
          { id: "side-plank", sets: 2, reps: "20–30s each side", rest: 30 },
          { id: "bird-dog", sets: 3, reps: "8 each side", rest: 30 },
          { id: "leg-raise", sets: 2, reps: "8–12", rest: 30 },
        ],
      },
    ],
    words: ["core", "abs", "six pack", "stomach", "belly", "tummy", "back pain", "posture", "flat stomach"],
    type: "strength",
  },
  {
    id: "mobility",
    goal: "Move better, feel less stiff",
    title: "Loosen up",
    summary: "A daily ten minutes for hips, hamstrings and upper back: the places sitting tightens.",
    daysPerWeek: 5,
    minutes: 12,
    level: "Beginner",
    gear: "A bit of floor.",
    how: [
      "Most days, at any time. After sitting for a long stretch works well.",
      "Breathe slowly into each position. It should feel like a stretch, never pain.",
      "You'll notice it most when you stand up from a desk.",
    ],
    days: [
      {
        name: "Daily",
        focus: "Hips, hamstrings, upper back",
        exercises: [
          { id: "cat-cow", sets: 1, reps: "10 slow", rest: 0 },
          { id: "world-s-greatest-stretch", sets: 1, reps: "5 each side", rest: 0 },
          { id: "hip-flexor-stretch", sets: 1, reps: "45s each side", rest: 0 },
          { id: "hamstring-stretch", sets: 1, reps: "45s each side", rest: 0 },
          { id: "chest-stretch", sets: 1, reps: "45s", rest: 0 },
          { id: "child-s-pose", sets: 1, reps: "60s", rest: 0 },
        ],
      },
    ],
    words: ["mobility", "flexible", "flexibility", "stiff", "stiffness", "stretch", "stretching", "tight", "loosen", "desk", "posture", "yoga", "sore"],
    type: "mobility",
  },
  {
    id: "starting-out",
    goal: "Start from zero",
    title: "First steps",
    summary: "For when it's been a while, or ever. Short, kind sessions that build the habit before the intensity.",
    daysPerWeek: 3,
    minutes: 20,
    level: "Beginner",
    gear: "No equipment.",
    how: [
      "Three short sessions a week. Showing up matters more than how hard it is.",
      "Stop each set while it still feels like you could do more.",
      "After three weeks of showing up, move on to Strong basics.",
    ],
    days: [
      {
        name: "Session",
        focus: "Everything, gently",
        exercises: [
          { id: "squat", sets: 2, reps: "8–10", rest: 60 },
          { id: "knee-push-up", sets: 2, reps: "6–10", rest: 60 },
          { id: "glute-bridge", sets: 2, reps: "12", rest: 45 },
          { id: "bird-dog", sets: 2, reps: "6 each side", rest: 45 },
          { id: "wall-sit", sets: 2, reps: "20s", rest: 45 },
        ],
      },
    ],
    words: ["start", "beginner", "begin", "getting started", "new", "out of shape", "never", "again", "back into", "easy", "gentle", "zero"],
    type: "mixed",
  },
  {
    id: "run-stronger",
    goal: "Run further, run stronger",
    title: "Runner's strength",
    summary: "Two short strength days that make running feel easier and keep knees and ankles happy.",
    daysPerWeek: 2,
    minutes: 25,
    level: "Any level",
    gear: "No equipment. Dumbbells optional.",
    how: [
      "Twice a week, on easy-run days or rest days, never right before a hard run.",
      "Single-leg work is the point: running is one leg at a time.",
      "Keep running as you normally do. This sits alongside it.",
    ],
    days: [
      {
        name: "Strength",
        focus: "Single leg and stiffness",
        exercises: [
          { id: "split-squat", sets: 3, reps: "8 each side", rest: 60 },
          { id: "single-leg-deadlift", sets: 3, reps: "8 each side", rest: 60 },
          { id: "calf-raise", sets: 3, reps: "15", rest: 45 },
          { id: "step-up", sets: 3, reps: "8 each side", rest: 60 },
          { id: "side-plank", sets: 2, reps: "30s each side", rest: 30 },
        ],
      },
    ],
    words: ["run", "running", "runner", "jog", "jogging", "5k", "10k", "marathon", "faster", "speed", "sprint", "endurance"],
    type: "strength",
  },
];

export function planById(id: string): WorkoutPlan | undefined {
  return WORKOUT_PLANS.find((p) => p.id === id);
}

/** Every exercise a plan uses, once each, in order. */
export function planExerciseIds(plan: WorkoutPlan): string[] {
  return [...new Set(plan.days.flatMap((d) => d.exercises.map((e) => e.id)))];
}

/**
 * Plans that fit what someone typed, best first. Matches the goal and the
 * words people use for it ("big butt" finds glutes), so it can sit beside
 * exercise search in one box.
 */
export function matchPlans(query: string, plans: readonly WorkoutPlan[] = WORKOUT_PLANS): WorkoutPlan[] {
  const q = ` ${query.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim()} `;
  if (q.trim().length < 3) return [];
  // The word still being typed counts as a prefix, so "build my glu" already finds glutes.
  const typing = q.trim().split(" ").pop() ?? "";
  const scored = plans
    .map((p) => {
      let score = 0;
      for (const w of p.words) {
        if (q.includes(` ${w} `) || q.includes(` ${w}s `)) score += w.includes(" ") ? 3 : 2;
        else if (typing.length >= 3 && !w.includes(" ") && w.startsWith(typing)) score += 1;
      }
      const goal = p.goal.toLowerCase();
      if (goal.includes(q.trim()) || q.includes(` ${goal} `)) score += 4;
      return { p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((x) => x.p);
}

/** Library ids no plan should point at. Empty when every plan is sound. */
export function missingPlanExercises(): string[] {
  const known = new Set(FORM_LIBRARY.map((e) => e.id));
  return WORKOUT_PLANS.flatMap((p) => planExerciseIds(p).filter((id) => !known.has(id)).map((id) => `${p.id}:${id}`));
}
