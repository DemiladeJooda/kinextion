# Kinextion mobile design system

The decisions every screen follows. The tokens live in `apps/mobile/theme/index.ts` and
the primitives in `apps/mobile/components/ui.tsx`. Change them there, never per screen.
The reasoning behind the rebuild is in `docs/design-review-mobile.md`.

The references are Oura for sophistication, Headspace for warmth, Apple Health for native
usability and Gentler Streak for emotional intelligence. We take the principles from
them, not the interfaces.

---

## 1. Identity in one paragraph

Kinextion is a calm, knowledgeable companion that understands your days. It should feel
like a well-made notebook kept by someone who pays attention: warm dark paper, ivory ink,
a serif for the things worth reading slowly, and colour only where it means something.
It's quiet until it has something to say, and when it does, it's specific.

## 2. Colour

| Token | Value | Use |
|---|---|---|
| `bg` | `#0F0E0C` | The page. Warm near-black. |
| `surface` / `surfaceAlt` | `#181714` / `#221F1B` | Sheets, fields, the rare card. Depth is tonal, not shadowed. |
| `text` | `#F1ECE2` | Ivory. Primary text and the primary button fill (`ink`). |
| `textMuted` | `#A9A397` | Secondary text. About 7.7:1. |
| `textFaint` | `#857F73` | The floor for anything readable. About 4.8:1. Never lighter. |
| `border` | ivory at 8% | Hairlines only. |

**Meaning colours.** Each has one job and is never used for decoration:

| Colour | Means |
|---|---|
| `green` | Althea · physical · done |
| `purple` | Kairo · emotional |
| `blue` | mental · focus |
| `teal` | spiritual · community |
| `amber` | needs attention (a habit at risk) |
| `red` | errors only, never a mood or a missed day |

Rules:
- No gradients, glows or aurora washes behind things you read or operate. The exception
  is pictures: the Connect map's pins, place cards and video covers use `brand`, the
  website's five colours at full strength, so the app and site feel like one place.
- Accent colours never fill a button. The primary action is always ivory, so "the
  thing to press" always looks the same.
- If a colour appears, someone should be able to say what it means.

## 3. Type

Two families, five sizes that do the real work, and nothing heavier than 600.

| Variant | Family | Size/line | Use |
|---|---|---|---|
| `display` | Newsreader 400 | 34/40 | Screen titles, and the day's sentence on Today |
| `title` | Newsreader 400 | 26/32 | The one focal statement on a screen (the next habit, a guide's name) |
| `figure` | Newsreader 300 | 44/48 | Large numbers. Tabular. |
| `heading` | System 600 | 17/23 | Block headings |
| `body` / `bodyStrong` | System 400/600 | 16/23 | Everything you read or operate |
| `small` | System 400 | 13/18 | Supporting lines |
| `label` | System 600 | 13/18 | Section labels. Sentence case. Never uppercase, never tracked. |

Rules:
- The serif is for reading moments only. Anything you operate (buttons, rows, fields) is
  set in the system sans.
- No inline `fontSize` overrides. If a size is missing, it's a design question.
- Fonts load before the splash hides (`app/_layout.tsx`), so titles never reflow.

## 4. Space, shape, surfaces

- 4pt grid. The screen gutter is `space.gutter` (24). Unrelated sections are separated by
  `space.section` (48). Space is the divider; use a hairline only when space isn't enough.
- Radii: 8 / 12 / 16 / 24. Rows and sections have none, because they sit on the page.
  Only things you can pick up are rounded: buttons, fields, sheets.
- **Container rule:** reach for type, space and alignment first. `Card` is for a block
  that really is a separate object. If removing the card loses nothing, remove it.

## 5. Components

| Primitive | When |
|---|---|
| `Row` | Any list item or "go somewhere" link. Sits on the page with a hairline. |
| `Button` | `primary` (ivory, one per screen), `secondary` (hairline outline, an equal alternative), `ghost` (text). |
| `TextLink` | An action inside a block of text. No arrow glyphs. |
| `Sheet` | Every bottom sheet. Grabber, follows the finger, flick or tap the scrim to dismiss. |
| `Label` | Section headings. |
| `Chip` | A choice among several. Squared, not a pill. |
| `Badge` | A factual status ("Beta") that changes what someone can expect. Never decoration. |
| `Skeleton` | The shape of the real layout, never a spinner on a blank screen. |
| `MoodPicker` | Mood anywhere. Words on a rising scale: no emoji, no colour judgement. |

## 6. Navigation architecture

Five tabs, each with one job:

| Tab | Job |
|---|---|
| **Today** | What now? The app opens here. |
| **Guides** | Talk to Althea or Kairo, and bring them something to work out. |
| **Tools** | The camera features, grouped by what they answer. |
| **Community** | The weekly rooms. |
| **You** | Profile, connections, privacy, settings. |

The tab bar is native and translucent. The active tab is shown one way only: a filled
ivory icon. Detail screens push from the right with swipe-back; check-in and sheets come
up from the bottom.

*Open question:* Tools is used occasionally, not daily. A four-tab bar, with Tools reached
from Guides and from "Working it out" (where the camera gathers evidence), would be calmer.
Decide after real usage data.

## 7. Interaction principles

- **Haptics mark decisions.** Medium for committing something (logging a habit, the
  primary button), selection for choosing, success only when the day is finished or a
  check-back is answered. No haptics for navigation or scrolling.
- **Motion settles.** Critically damped springs (`motion.spring`). No overshoot, no
  staggered entrances on every render. Animate a change of state, not the arrival of a
  screen.
- **Data pictures are drawn, never generated.** "What we're noticing"
  (`components/noticing`) shows one picture at a time, from the person's own readings,
  on their phone. Every shape reads back as a number, a day without a reading is left
  empty, and the words carry the whole meaning. They play when they come into view, rest
  when they leave, and are simply finished when Reduce Motion is on.
- **Optimistic where it's safe.** Ticks, switches and check-ins update at once and roll
  back with a plain message if the save fails.
- **One question at a time.** A screen asks for at most one answer: a missed habit, a
  check-back, or a weekly check. Never two stacked.
- **One primary action per screen.**
- **Honest empty, offline and error states.** Say what happened and what to do, in one
  sentence. Never fake content.

## 8. How each part should feel

The emotional brief for each surface. When a design decision is unclear, the feeling
decides it.

| Surface | They should feel | So |
|---|---|---|
| **Onboarding** | Understood, not processed | One question per screen, serif questions, lots of space, voice first. Chapter name with a thin segmented bar under it (one segment per chapter, moving on every screen); no "2 of 4" counts. End by saying back, tidied, what it learned. No feature tour. |
| **Today, morning** | Settled. "I know what's next and it's doable." | One sentence for the day, one focal habit, the easiest win first. |
| **Today, evening** | Closure | "That's everything for today." A quiet line fills. Nothing new is asked after the last tick. |
| **Creating a habit** | "This is small enough that I'll actually do it." | A conversation or a short negotiation, not a form. The tiny version is the hero. |
| **A missed day** | Nothing's broken | Curiosity ("What would it take?"), never loss framing or red. |
| **Habit progress** | It's working, and I can see why | Long horizons, honest numbers, no score that judges. |
| **Guides** | Someone who knows my week | They use real specifics from your days, briefly. |
| **Working it out** | Finally, someone's actually looking at my life | Methodical and calm, a bit like a detective. Safety first. One change at a time, with a check-back. |
| **Community** | Among people, not in front of an audience | Weekly rhythm, speak before you listen, no counts as status. |
| **Tools** | Precise and private | Plain instrument language. Say what's analysed and what's kept. |

## 9. Voice

Calm, grounded, emotionally intelligent and quietly confident. The same rules are given
to the guides as `VOICE_BLOCK` in `packages/ai-core/src/personas/index.ts`, so the app's
copy and the guides' replies sound like one product.

- Short, natural sentences. Speak to adults. Not everything needs to inspire.
- Every line earns its place: it tells someone what to do, or how something is, or it
  acknowledges something real.
- Never shame a missed day, a broken run or an off week. A miss is information.
- Specific beats general: their numbers, their words, their day.
- No clichés: "journey", "unlock", "you've got this", "great question", "self-care isn't
  selfish". No exclamation marks. No arrow glyphs in links.
- Wellness, not medicine. Describe what people often notice, never promise outcomes, and
  say plainly when something needs a professional.

| Instead of | Write |
|---|---|
| "NEXT UP" | "Next" |
| "Save your streak today" | "Keeps your run going · even 'one push-up' counts" |
| "Turn on reminders →" | "Turn on reminders" |
| "What's good! I'm Althea…" | "I'm Althea. I make sure the practical half is covered: how cool your room is, how you're moving…" |
| "Look how far you've come." | "You said Sundays used to be the worst. You haven't mentioned one in a month." |
| "Rough 😞" in red | "Rough" on a neutral rising scale |
