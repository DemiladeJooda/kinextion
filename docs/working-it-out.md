# Working it out

The skill that sets Kinextion apart from a general chatbot. Someone says "my lower back
hurts after work". ChatGPT gives them ten stretches. Kinextion asks what's going on in
their actual life, the way a good physio or sleep coach would in a first session. It
rules out the serious, looks at their real day (shoes, chair, hours sitting, sleep,
recent training changes), names the likeliest everyday contributor, suggests **one**
change for a week, and then **comes back and asks whether it helped**.

## Why it works here and not in a chat window

A general assistant can reason just as well. What it can't do is:

1. **Already hold the evidence.** Calendar shape (six hours booked = a day sitting), daily
   steps, sleep, resting heart rate and HRV, logged workouts and how hard they felt,
   check-in stress, and what the person has told the guides before. The guide starts with
   "Your calendar's had five hours of meetings most days this month, and you're under
   4,000 steps on those days" instead of a questionnaire.
2. **Gather new evidence.** Form check (technique under load) and Your space (a desk or
   room) are camera tools Kinextion already has.
3. **Follow through.** On the check-back day, Today asks "Better, same or worse?". The
   answer is waiting for the guide next time. After three changes with no improvement,
   the guide says so and suggests someone who can examine them.

The moat isn't the reasoning. It's persistent context plus follow-through, which is what
makes it useful.

## How it's built

| Piece | Where |
|---|---|
| Where to look per area (body, sleep, energy, mood), the one question that best separates each factor, which Kinextion signals speak to it, and red flags | `packages/ai-core/src/investigation/index.ts` |
| The skill instructions for both guides (app only, not the website) | same file, `INVESTIGATION_PROMPT`, added in `context-builder.ts` |
| Storage: concern, findings, the change being tried, check-back date, check-ins | `Investigation` model in `schema.prisma` |
| Rules and how it reads back to the guides | `apps/api/src/lib/investigations.ts` |
| `investigate` chat tool: open, finding, try, close | `apps/api/src/modules/ai/chat-tools.ts` |
| App routes: list, check-in, close, delete | `apps/api/src/modules/investigations/routes.ts` |
| The guides' new context: devices, calendar shape, today's events (opt-in), open investigations | `apps/api/src/lib/life-signals.ts`, `lib/integration-sync.ts`, `modules/ai/conversation.ts` |
| Check-back question and ongoing rows on Today | `apps/mobile/components/WorkingItOut.tsx` |
| Tests | `apps/api/tests/investigations.test.ts` |

## Safety

- **Red flags end it.** Numbness around the groin or new bladder or bowel trouble
  (urgent), spreading weakness or numbness, pain after a fall, pain with fever or
  unexplained weight loss, night pain that doesn't ease, chest pain, symptoms lasting over
  six weeks, and sleep apnoea signs. If one is present, the guide says plainly that this
  needs a doctor, closes the investigation as `referred`, and stops suggesting chairs and
  shoes.
- **It never diagnoses.** It looks at everyday contributors and never names a condition or
  suggests treatment. `MEDICAL_BOUNDARIES` was updated to allow this narrowly.
- **One change at a time**, 3–14 days, so a result means something.
- **Three open at most**, so nothing gets lost.
- **The user owns it.** Investigations are in the data export, can be deleted, and go when
  the account is deleted.

The red-flag list follows standard primary-care guidance (NHS "Back pain" and NICE NG59
for low back pain, and sleep apnoea screening signs). Before launch, add the exact sources
to `docs/claims-and-sources.md`, and have a clinician (a physio and a GP) review the list
and the wording.

## Before it goes live

- `pnpm db:push` to create the `Investigation` table.
- Run `pnpm --filter @kinextion/api chat:smoke` with a live key and try three real
  scripts: back pain with no red flags, back pain *with* a red flag, and 3am waking. Check
  that it asks before suggesting, records findings, refers on the red flag, and doesn't
  interrogate someone who just wants to vent.
- Optionally send a local notification on the check-back morning. Today already asks,
  but a nudge would close the loop for people who don't open the app that day.

## What would make it stronger next

- **Proactive noticing.** When a check-in tag or memory fact repeats ("back", "tired",
  "can't sleep") three times in two weeks and nothing is open, a guide offers once to look
  into it. The signal is already in the data; it needs a small job and a Today note.
- **Evidence from the camera.** Let a guide attach a Form check or Your space result to
  an investigation as a finding.
- **Outcomes.** Count resolved investigations as a product metric. "Three in five people
  who tried one change said it was better" is the claim the website will eventually want,
  and it has to come from real data.
