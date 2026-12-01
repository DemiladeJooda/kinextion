# Mobile design review

30 November 2026. A review of the mobile app as it stood on `upgrade/expo-sdk-58` before
the design-system rebuild. The benchmark is a commercially successful wellness app (Oura,
Apple Health, Gentler Streak, Headspace), not an MVP. Scores are for the app before the
changes. What changed, and what's still left, is at the end.

**Overall: 4.3 / 10.** The product thinking is unusually good: honest empty states, no
seeded data, non-shaming habit logic, a real coach loop. The visual layer undoes it. It
uses the default look of an AI-generated wellness app: neon accents on blue-black, aurora
gradients, glows, and a tinted, bordered, shadowed card around nearly everything. Each
screen asks for the same amount of attention everywhere, so none of it is easy to read.

---

## Scores

### Visual hierarchy: 4
- Today had no focal point. "Today" (34pt, weight 800), a progress bar, and then a list
  where every row was the same card. The only cue for what to do first was a 10pt
  "NEXT UP" label inside the first card.
- Under "For you", up to twelve conditional cards could stack (usage, concern, promise,
  review, restart, reminders, going away, simulator, graduate, fade tip, slipping tip,
  recommendation, then stats tiles and the numbers grid). They all had the same shape:
  an icon, bold title, grey paragraph and a link. Nothing outranked anything else.
- Tools (then "In your pocket") was five identical cards, and Guides was two big cards
  that each had a list inside them.

### Typography and font weights: 4
- One family (the system sans) at 400, 600, 700 and 800. Display at 800 with negative
  tracking is the stock look of templated apps.
- Every section had an uppercase eyebrow (11pt, 700, +1.4 tracking). Uppercase eyebrows
  on every section are a common sign of AI-generated UI.
- The scale was overridden inline over and over: `fontSize: 9, 10, 11, 12, 26` appear
  directly in screens, so the seven-step scale was really about twelve steps.
- There was no editorial voice. Nothing in the type was distinctive enough to own.

### Spacing and alignment: 6
- The 4pt scale exists and most screens use it. That's the best thing in the system.
- Icon tiles came in 28, 34, 48, 52 and 56 point sizes with three different radii.
- Hand-tuned `marginTop: 1 / 2 / 3` values were scattered across screens to nudge
  subtitles, which is what happens when line heights don't match the scale.

### Colour discipline: 3
- Seven saturated accents (`#00C47A`, `#A855F7`, `#3B82F6`, `#F59E0B`, `#EC4899`,
  `#0ABAB5`, `#EF4444`) were mostly used as decoration. Pocket gave each tool a colour
  that meant nothing. The active tab was category green.
- The primary button was a green-to-teal gradient with a green glow. Every screen sat
  on `AuroraBackdrop`, which is green and purple blobs, used in 37 files.
- The mood scale ran red ("Rough") to purple ("Great"). Colouring a hard day as an error
  is judgemental, and it contradicts the app's own "never shame" principle.
- Guide colours came from two sources (the neon ones in `@kinextion/ai-core` and the
  theme), so Althea's green differed between screens.

### Container overuse: 2
- `Card` had a border, a 0.35-opacity shadow with 16pt blur, and often a tinted fill.
  It wrapped rows, empty states, notices, stats, tips, the mood picker, and even
  individual mood options (`PressCard` with its shadow turned off inline).
- Today could show 15+ containers at once. Containers were the only hierarchy tool in use.

### Information density: 4
- The habit list was fine. Everything after it was too much: paragraph copy on every
  coach card, three stat tiles, then a grid of number tiles.
- Rarely relevant items (Going away?, How habits form) took up permanent card-sized space.

### Native mobile conventions: 5
- Good: the blurred translucent tab bar, safe areas, pull to refresh, Reanimated layout
  transitions, and haptics.
- Bad: bottom sheets were `Modal`s with no grabber and no swipe-to-dismiss. The back
  button was a bordered pill, which is a web pattern. Every touch fired a haptic, so
  haptics stopped meaning anything. The "In Your Pocket" tab label was too long for a
  tab bar.

### Brand personality: 3
- Aurora gradients, neon and glow read as a generic "AI wellness" template, not as
  Kinextion. The brand mark (two interlocking rings for two guides) is a good idea, but
  its glow and pulse made it look like a loading spinner.
- No ownable typographic or compositional choices.

### Interaction quality: 6
- Thoughtful: optimistic ticks, a success haptic only on the transition to "all done",
  and finished items folding away.
- Springs overshot (`damping: 18`), list entrances were staggered on every render, and
  everything scaled to 0.97 on press, so the motion felt busy rather than settled.

### Accessibility: 5
- Many controls have good labels and roles.
- `textFaint` (`#5A6B85` on `#070B14`) is about 3.6:1. That fails WCAG AA for the small
  captions it was used for everywhere.
- 9–11pt label text, and emoji faces as the main mood affordance (VoiceOver reads
  "disappointed face", not "Rough").

### Microcopy: 6
- The habit copy is genuinely good: "Rest days are part of the plan", "Coming back is
  the habit", the tiny-version framing.
- Weak spots: arrow glyphs in links ("Turn on reminders →"), shouted "NEXT UP", loss
  framing ("Save your streak"). The guide prompts told the model to sound like
  "What's good!", "storms pass", "seeds need time" and "Look how far you've come",
  which are exactly the clichés the brand voice rules out.

### Consistency across screens: 4
- Components were restyled at the call site (shadows zeroed, borders overridden), there
  were raw hex values in seven places, three icon-tile sizes, and guide colours from two
  sources.

---

## Highest-impact fixes, and what was done

The leverage is in the primitives: about 60 screens compose `components/ui.tsx` and
`theme/index.ts`, so fixing those first changes every screen at once.

| # | Fix | Status |
|---|---|---|
| 1 | New palette: warm neutrals; accents muted and used only for meaning; contrast floor 4.6:1 | Done (`theme/index.ts`) |
| 2 | Typography: Newsreader serif for titles, focal statements and figures; system sans for everything you operate; nothing heavier than 600; sentence-case labels | Done (theme + `_layout.tsx` font loading) |
| 3 | Remove the aurora backdrop, glows and the gradient button everywhere | Done (37 files) |
| 4 | Flat `Card` (tonal, no border, no shadow); new `Row`, `Divider`, `TextLink`; primary button is always solid ivory | Done (`components/ui.tsx`) |
| 5 | Native bottom sheet with grabber, drag and flick-to-dismiss | Done (`Sheet`), used on Today |
| 6 | Today recomposed: one serif sentence for the day, one focal "Next" with one primary action, rows on the page, one question at a time, one coach note at a time | Done (`app/(tabs)/habits.tsx`) |
| 7 | Mood without emoji or a red-to-purple scale | Done (`components/MoodPicker.tsx`, Today and Check-in) |
| 8 | Tab bar: Today / Guides / Tools / Community / You, one active signal | Done |
| 9 | Tools and Guides rebuilt as editorial lists | Done |
| 10 | Guide voice: shared voice rules, clichés removed from both personas, new greetings | Done (`packages/ai-core/src/personas`) |
| 11 | Skeleton in the shape of Today, not a spinner | Done |
| 12 | Haptics only for decisions (commit, select), not navigation | Done in primitives |
| 13 | Onboarding recomposed: a chapter name instead of a progress bar; one serif question per screen; answers as rows on the page with an ivory mark, not cards; written answers on a hairline, with the name in the serif; each guide as a flat disc in their colour with hairline rings instead of a gradient orb; the why ladder as serif text instead of pills; the deal as label and term rows; the promise without all-caps labels | Done (`app/onboarding`, `components/onboarding/*`, `JourneyPath`) |
| 14 | You recomposed: identity without the gradient ring; two serif figures instead of three tinted stat tiles (the weekly score stays on Today); "What your guides can see" as sections of rows, with a green dot for connected, a "Connect" link otherwise, and sync or disconnect behind a tap; one shared integrations fetch instead of three; sign out and delete as plain actions, red only on delete. The placeholder "Data sources" switches, which connected nothing, are removed | Done (`app/(tabs)/profile.tsx`, `components/PhoneHealthRow.tsx`) |
| 15 | Habits recomposed. **Builder:** five numbered serif questions on the page instead of five cards; choices selected in ivory, with colour only on the part-of-life chips; worked tiny examples as a two-column list instead of a tinted box with arrows; day picker as round toggles; the plan written out in the serif as the last thing before saving. **Habit page:** the name in the serif with its part of life as a dot; serif figures led by "this month" instead of four tinted stats; calendar and automaticity curve on the page; a missed day is a faint mark, never red; "Where this could go", auto-logging and community as sections of rows; retiring as a plain row. **Add a habit:** Althea as the single focal way in, the other four as rows | Done (`components/HabitForm.tsx`, `app/habit/[id].tsx`, `app/habit/new.tsx`, `HabitProgress` in `ProgressCards.tsx`, `HabitConnections.tsx`) |
| 16 | Guide chat recomposed: the guide's replies sit on the page at reading size instead of in bubbles, with the greeting in the serif; your messages on a quiet surface to the right, no longer tinted by the guide's colour; what the guide did shows as a line with a green tick and an Undo link, not a tinted card; openers as a short list instead of filled pills; composer and voice dock moved off the old blue background onto the warm one; the voice orb is the same flat disc with hairline rings as onboarding; the guide's colour appears only as the dot by their name | Done (`app/chat/[persona].tsx`, `components/VoiceDock.tsx`) |
| 17 | Founder walk-through, 30 Nov. **Onboarding:** the first question is what you would like to improve, not what you need help with: your own words first, then goals as multi-select pills in their part-of-life colour, and a "which first?" step when you pick several. Back is labelled on every screen. "Do you already have something?" became "Where are you starting from?"; "what usually helps" became "How can we help you best?". Kairo says why it asks and how the answer gets used, before and during the conversation. "Who do you want to become?" became a picture of a few months from now, finishing "I'm someone who…", with starters. Althea opens with three starting points built from your answers, each saying why it fits, instead of a blank "what would you try?"; sizing is one question about your worst day, and "yes" is the agreement. The commitment is a thumbprint that fills while a ring closes. **Today:** opens with a greeting, who you said you are becoming, and a guide (beside your own face) with one useful thing for today, instead of a count. The day is a ring of arcs in each habit's colour beside what's next. The numbers became "What we're noticing": observations in sentences, each with the guide to ask about it, three figures as evidence, and the score said as a sentence. **Guides:** the guides as presences you tap between; the one in front says something about your day, with one Talk button and three ways in that fit you. Small print folded away. Opening a guide from any of these sends the question for you | Done (`app/onboarding`, `HabitNegotiation`, `WhySession`, onboarding prompts in `apps/api`, `(tabs)/habits.tsx`, `GuideBrief`, `Presence`, `YourNumbers`, `(tabs)/chat.tsx`, `chat/[persona].tsx` ask param) |

## What's still not right

These screens now pick up the new tokens (palette, flat surfaces, solid buttons, serif
titles, no aurora), but they haven't been recomposed. They are still stacks of cards:

- **Stray old colours**: a few switch tracks and fills still use raw `rgba(255,255,255,…)`
  (`settings/habits`, `settings/notifications`, `therapist`, `group/[id]`, `avatar/create`).
  They should use `color.surfaceAlt` and the tokens.
- **Habit side screens** (`habit/starter`, `suggest`, `discover`, `negotiate`): they inherit
  the tokens but still use cards.
- **Coach cards** (`CoachCards`, the weekly check and graduation in `ProgressCards`, `MicroRecommendation`, `YourNumbers`).
  They're flatter now, but they still have icon tiles and inline tinted fills. They
  should become `Note`-style blocks like the ones on Today.
- **Community, Metrics and Settings**: they inherit the tokens, with no composition pass yet.
- **Not verified on a device.** Everything typechecks and bundles. Nobody has looked at
  it in Expo Go yet. Check the Newsreader rendering, the sheet gesture, and contrast in
  sunlight first.
