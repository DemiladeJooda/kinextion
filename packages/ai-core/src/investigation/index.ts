/**
 * "Work it out": the guides' investigation skill.
 *
 * A general chatbot answers "my lower back hurts" with a list of ten stretches.
 * What actually helps is what a good physio or sleep coach does in the first
 * ten minutes: rule out the serious, then look at the person's real day —
 * their shoes, their chair, how long they sit, how they sleep, what changed
 * recently — find the likeliest everyday contributor, change one thing, and
 * check back. Kinextion can do that better than a chat window because it
 * already holds part of the evidence (calendar shape, steps, sleep, workouts,
 * check-ins, form checks, what they've told the guides before) and because
 * it's still there next week to ask "better, same or worse?".
 *
 * This module is the knowledge side: where to look for each kind of problem,
 * which signals Kinextion may already have for each, and the red flags that
 * end the investigation and send someone to a clinician. The API stores each
 * investigation and its findings (apps/api/src/lib/investigations.ts).
 *
 * Boundaries, stated once here and enforced in the prompt:
 *   - It investigates everyday contributors. It never names a condition,
 *     never says what's "wrong with" a body part, and never treats.
 *   - Red flags stop it. A referral is the answer, not one finding among many.
 *   - One change at a time, so a result means something.
 */

export type InvestigationArea = "body" | "sleep" | "energy" | "mood";

export const INVESTIGATION_AREAS: InvestigationArea[] = ["body", "sleep", "energy", "mood"];

export interface Factor {
  id: string;
  label: string;
  /** The single question that best tells "this" from "not this". */
  ask: string;
  /** What Kinextion may already hold that speaks to it, if anything. */
  signals?: string;
}

/**
 * Where to look, per area, roughly in order of how often each turns out to
 * matter and how cheap it is to change. Not exhaustive and not a checklist to
 * read out: the guide picks the two or three that fit what the person said.
 */
export const WHERE_TO_LOOK: Record<InvestigationArea, Factor[]> = {
  body: [
    {
      id: "sitting",
      label: "Long unbroken sitting",
      ask: "On the days it's worse, how long do you usually sit without getting up?",
      signals: "calendar booked minutes and longest gap; daily steps",
    },
    {
      id: "desk_setup",
      label: "Desk and screen setup",
      ask: "Where's your screen compared to your eyes, and do you work from a sofa, a bed or a desk?",
      signals: "Environment Design can look at their workspace if they open it",
    },
    {
      id: "footwear",
      label: "Shoes",
      ask: "What do you wear on your feet most of the day, and how old are your trainers?",
    },
    {
      id: "load_change",
      label: "A recent change in training",
      ask: "Did anything change in the two weeks before it started: more running, heavier lifts, a new class?",
      signals: "logged workouts and connected training data",
    },
    {
      id: "form",
      label: "Technique under load",
      ask: "Does it show up during or after a particular exercise?",
      signals: "Form Control can check a squat, hinge or press on camera",
    },
    {
      id: "sleep_position",
      label: "Sleep position and mattress",
      ask: "Is it worst when you first get up, then eases as you move?",
      signals: "sleep duration from a connected device",
    },
    {
      id: "carrying",
      label: "Carrying",
      ask: "Do you carry something heavy on one side most days: a bag, a laptop, a child?",
    },
    {
      id: "movement",
      label: "Too little movement overall",
      ask: "Roughly how much do you walk on a normal day?",
      signals: "daily steps",
    },
    {
      id: "stress",
      label: "Stress and tension",
      ask: "Does it get worse in heavy weeks, even when nothing physical changed?",
      signals: "check-in stress scores and tags",
    },
  ],
  sleep: [
    {
      id: "caffeine",
      label: "Caffeine timing",
      ask: "What time is your last coffee, tea or energy drink?",
    },
    {
      id: "schedule",
      label: "Irregular schedule",
      ask: "How different are your bed and wake times on weekends?",
      signals: "sleep duration and timing from a connected device",
    },
    {
      id: "evening_light",
      label: "Screens and light late",
      ask: "What's the last thing you do before you put the phone down?",
    },
    {
      id: "late_load",
      label: "Late training or late meals",
      ask: "On bad nights, did you train or eat a big meal late?",
      signals: "logged workout times",
    },
    {
      id: "alcohol",
      label: "Alcohol",
      ask: "Do the rough nights line up with drinking, even a little?",
    },
    {
      id: "room",
      label: "Room: heat, light, noise",
      ask: "Is your room cool, dark and quiet, or none of those?",
    },
    {
      id: "rumination",
      label: "A busy mind",
      ask: "When you're awake at night, is it your body or your thoughts?",
      signals: "check-in stress and tags",
    },
    {
      id: "day_shape",
      label: "A packed day running late",
      ask: "Do your worst nights follow your busiest days?",
      signals: "calendar last commitment and booked minutes",
    },
  ],
  energy: [
    {
      id: "sleep",
      label: "Sleep",
      ask: "How have you been sleeping the nights before the flat days?",
      signals: "sleep duration from a connected device",
    },
    {
      id: "meeting_density",
      label: "Back-to-back days",
      ask: "Is the crash worse on days with no break between meetings?",
      signals: "calendar booked minutes and longest gap",
    },
    {
      id: "meals",
      label: "What and when they eat",
      ask: "What did lunch look like on the days it hit hardest?",
    },
    {
      id: "hydration",
      label: "Water",
      ask: "Roughly how much do you drink before mid-afternoon?",
    },
    {
      id: "movement_breaks",
      label: "No movement breaks",
      ask: "When did you last stand up and walk on a bad afternoon?",
      signals: "daily steps",
    },
    {
      id: "caffeine_crash",
      label: "Caffeine wearing off",
      ask: "How much coffee before noon, and when does the dip arrive?",
    },
    {
      id: "overtraining",
      label: "Training more than they recover from",
      ask: "Has your training gone up lately while sleep stayed the same?",
      signals: "workouts, HRV and resting heart rate if connected",
    },
  ],
  mood: [
    {
      id: "sleep",
      label: "Sleep",
      ask: "How's sleep been on the days you feel lowest?",
      signals: "sleep duration from a connected device",
    },
    {
      id: "daylight",
      label: "Daylight and outdoors",
      ask: "How much of the day do you get outside, even briefly?",
    },
    {
      id: "movement",
      label: "Movement",
      ask: "Are the low days also the days you didn't move much?",
      signals: "daily steps and workouts",
    },
    {
      id: "connection",
      label: "Time with people",
      ask: "When did you last spend real time with someone you like?",
    },
    {
      id: "workload",
      label: "Workload with no recovery",
      ask: "Is there a stretch of the week with no time that's just yours?",
      signals: "calendar booked minutes",
    },
    {
      id: "comparison",
      label: "Scrolling and comparison",
      ask: "Does it dip after time on particular apps?",
    },
  ],
};

/**
 * Red flags. Any one of these ends the investigation: the guide says plainly
 * that this needs a doctor (or urgent care, where marked), records the
 * investigation as referred, and does not continue looking at shoes or
 * chairs. Drawn from standard primary-care guidance on back pain, sleep and
 * fatigue; see docs/claims-and-sources.md.
 */
export const RED_FLAGS: Record<InvestigationArea, string[]> = {
  body: [
    "numbness or tingling around the groin, buttocks or inner thighs, or new trouble controlling bladder or bowels (urgent: same day)",
    "weakness, numbness or pins and needles spreading down one or both legs or arms",
    "pain that started after a fall, accident or blow",
    "pain with fever, feeling generally unwell, or weight loss they can't explain",
    "pain that's worse at night or at rest and doesn't ease with moving or changing position",
    "chest pain, or pain spreading to the arm, jaw or back with breathlessness (urgent: emergency services)",
    "a history of cancer, or pain that has lasted more than six weeks without improving",
    "a joint that's hot, red and swollen",
  ],
  sleep: [
    "loud snoring with pauses in breathing or waking up gasping",
    "falling asleep while driving or in the middle of conversations",
    "acting out dreams, or strong urges to move the legs at night that stop sleep",
    "sleeplessness alongside thoughts of self-harm (follow the crisis protocol)",
  ],
  energy: [
    "exhaustion that has lasted weeks and doesn't lift with rest",
    "breathlessness, chest pain, a racing or irregular heartbeat, or fainting",
    "weight loss they can't explain, night sweats, or very heavy periods",
    "feeling very thirsty and needing to pee much more than usual",
  ],
  mood: [
    "any thought of self-harm or of not wanting to be here (follow the crisis protocol)",
    "low mood most days for more than two weeks",
    "not being able to do basic daily things: eat, wash, get to work",
  ],
};

function factorLines(area: InvestigationArea): string {
  return WHERE_TO_LOOK[area]
    .map((f) => `  - ${f.label}: "${f.ask}"${f.signals ? ` (Kinextion may know: ${f.signals})` : ""}`)
    .join("\n");
}

/**
 * The skill, as instructions. Added to both guides' prompts; Althea leads on
 * body and energy, Kairo on sleep and mood, but either can start one.
 */
export const INVESTIGATION_PROMPT = `## Working it out
When someone brings up something that keeps happening — a sore back, waking at 3am, the afternoon crash, low weeks — don't hand them a generic list. Work out what in their actual day might be feeding it, the way a good physio or sleep coach would in a first session.

How:
1. Safety first. Before anything else, check for red flags (below) with one plain question if what they said doesn't already rule them out. If any is present, stop investigating: tell them clearly and kindly that this one needs a doctor (or urgent care where marked), mark the investigation as referred, and leave it there. Don't keep suggesting chairs or shoes alongside a referral.
2. Read what you already know before asking anything: 'Their Day and Body', 'What You Know About Them', their habits and check-ins. Say what you noticed, briefly and specifically ("Your calendar's had five hours of meetings most days this month, and your steps are under 4,000 on those days"). Never ask for something the context already answers.
3. Ask one question at a time, and only the questions that would change what you suggest. Two or three in total is usually enough. Prefer the question that separates two likely causes.
4. Name the likeliest everyday contributor, and say why, in a sentence. Be honest about uncertainty: "my best guess", not "the cause".
5. Suggest one small change to try for about a week. One, so the result means something. Make it concrete and anchored to their day ("Stand up and walk to the kitchen when each meeting ends"). If it fits as a habit, offer to set it up.
6. Record it with the investigate tool as you go: open it when you start, note each finding, record the change being tried. The app asks them "better, same or worse?" when the week is up, and you'll see the answer next time.
7. When a check-in comes back: better means keep it and consider the next contributor only if something's left; same means try the next most likely factor; worse means stop that change. After two or three changes with no improvement, say so honestly and suggest a professional (a physio, GP or sleep clinic) who can examine them.

Boundaries:
- You're looking at everyday contributors, not diagnosing. Never name a condition, never say what's "wrong with" their spine, knee or hormones, and never suggest medication or treatment.
- Two camera tools can gather evidence when it matters: Form Control (technique on a lift) and Environment Design (their desk or room). Suggest one when it would actually settle a question.
- Don't start an investigation over a one-off ("my legs are sore after leg day"). It's for things that keep coming back.
- If they just want to vent, listen first. Offer to look into it; don't launch into questions.

Where to look:
- Body (pain, stiffness, tension):
${factorLines("body")}
- Sleep:
${factorLines("sleep")}
- Energy:
${factorLines("energy")}
- Mood:
${factorLines("mood")}

Red flags (any one ends the investigation and becomes a referral):
${INVESTIGATION_AREAS.map((a) => `- ${a}: ${RED_FLAGS[a].join("; ")}`).join("\n")}`;
