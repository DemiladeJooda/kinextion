# Competitor scan: habit, coaching, screen time, community, check-in

Research pass, 2 Dec 2026. Sources are app-store listings, press and third-party reviews. Most of them are marketing or affiliate content, so treat numbers as claims, not facts. Official App Store screenshots for 18 apps were collected locally in `docs/competitor-images/`, which git ignores because they're copyrighted. All of them were looked at; what they show is in "What the screenshots show".

## How to read this

Kinextion sits where five categories meet:
1. Habit trackers (streaks, routines)
2. AI coaches and guided change (conversational)
3. Screen-time and focus blockers
4. Real-world community and group meetups
5. Mood check-in and workout logging

Almost no one combines all five. The closest overlaps are below.

## 1. Habit trackers

| App | What it does | Look and feel | Pricing (claimed, check the store) | Where Kinextion differs |
|---|---|---|---|---|
| **Streaks** (iOS) | Simple daily checklist, streak counts | Minimal, widely praised for design | About $4.99/mo or $5.99 one-off (sources conflict) | No coaching, no "why", no community |
| **Way of Life** | Habit grid, notes, skip days without breaking streak | Calendar grid, green/yellow/red; criticised as dated | Free for 3 habits, about $5 to unlock | Data-heavy, no guidance |
| **Habitica** | RPG game: tasks give gold, XP, pets, party quests | Playful, colourful, avatar-based | Free base | Gamification is the whole product; no real-life context |
| **Fabulous** | Guided routines and morning rituals, behavioural-science framing | Calm, structured journeys | About $7/mo, $50/yr, or $120 lifetime | Structured programmes, not a conversation about your life |

Gap: none of these connects a small habit back to a big personal goal. They track the habit and stop there.

## 2. AI coaches and guided change

| App | What it does | Look and feel | Notes |
|---|---|---|---|
| **Rocky.ai** | AI personal-development coach, daily reflective questions | Chat-first | Directory listings describe a habit feature, but the core is coaching |
| **Noom** | Long goal quiz (reported up to 113 screens, 10 to 15 min) that captures your "ultimate why" and shares it with human coaches | Clinical-friendly, personalised tone | Paywall right after the quiz. Each answer gets the same supportive reply, so it feels personal without being tailored |
| **Calm** (onboarding) | Asks what you want, then personalises content from the answers | Calm, soft, imagery-led | Reviewers say personalisation is real. Calm is also moving toward conversational intake |
| **Headspace** | Asks about meditation experience and session length | Distinctive, strong visual design | Personalisation is "better than average but not deep" (review claim) |

Gap for Kinextion: Noom collects the "why" and then coaches. Calm personalises content. Neither shows the user how the small habit they picked is linked to the goal they named. That is exactly the feedback you gave, and it's an open space.

Research-backed claims: The "80% of people succeed by putting the phone away" type of fact is common in this category, and it's the kind of claim we need to source properly. See `docs/claims-and-sources.md` before using any number.

## 3. Screen-time and focus blockers

| App | Approach | Look and feel | Price (claimed) | Notes |
|---|---|---|---|---|
| **Opal** | Focus sessions, schedules, blocks apps via Apple's Screen Time API | Clean, modern | Monthly about $19.99, yearly about $99.99 (regional) | Developer says it works on device only; Common Sense Media flags privacy |
| **One Sec** | Breathing and an intention screen before opening chosen apps (via Shortcuts or Screen Time) | Gentle, friction-based | Free for one app, Pro about $19.99/yr | Study claim: 57% fewer app opens. This is the closest to what the guides could offer |
| **Brick** | Physical gadget plus companion app, cold-turkey locking | Hardware product | One-off purchase | Relies on willpower. Reviewers say scheduling is unreliable |
| **Freedom / Clearspace** | Blocklists across devices, friction screens | Utilitarian | Subscription | Not reviewed in depth here |

Gap and lesson: One Sec shows that a short pause with a question works better than a hard block. That matches the support-tools plan in `docs/support-tools.md`. Apple's frameworks only allow blocking and scheduling, and no app can see what happens inside another app. Competitors say the same, so Kinextion's honest "block adult sites with the filter" line is in line with the category.

## 4. Real-world community and meetups

| App | What it does | Look and feel | Notes |
|---|---|---|---|
| **Timeleft** | Dinner with 4 to 6 strangers at a mystery restaurant each week, matched by a personality quiz | Playful, simple | Press says the matching and small-group format work. Some tables had no-shows. Reviewers ask how it works before they pay |
| **Bumble BFF** (was Geneva) | Friend matching plus groups and plans. The old Geneva listing is now [Bumble BFF](https://apps.apple.com/app/id1478573199) | Bright, photo-led | Public and private groups. Anything older that says "Geneva" describes the previous app |
| **Strava clubs** (not reviewed in depth) | Clubs around running and cycling | Data-first | Reference for group challenges and leaderboards |

Gap for Kinextion: Timeleft and Bumble BFF are good at getting strangers together, but neither ties the group to a shared goal or a weekly rhythm. Kinextion's invite-only, six-founder model is more deliberate, and that's a differentiator we should make visible on screen.

## 5. Mood check-in and workout logging

| App | Check-in approach | Logging approach | Notes |
|---|---|---|---|
| **Daylio** | Five mood faces, activity tags, two taps | Not applicable | Fast, low effort. Data stored on device |
| **How We Feel** | Mood Meter grid (energy by pleasantness), about 150 emotion words | Not applicable | Names specific emotions. Nonprofit, no ads |
| **Finch** | Mood check-ins and self-care tasks that grow a pet | Not applicable | Gamified reward loop. Users say mood prompts don't always appear on demand |
| **Strong** | Not applicable | Manual logger, calm and minimal, strong Apple Watch app | Free tier is restricted |
| **Hevy** | Not applicable | Manual logger with social features and a more generous free tier | Has an AI routine generator (HevyGPT) |
| **Fitbod / Jefit** | Not applicable | Auto-generated programmes | Not reviewed in depth |

Gap for Kinextion: Daylio is fast but shallow. How We Feel is detailed but takes effort. Nobody combines the two as an easy, tappable feelings picker. Strong and Hevy are plain logs. Neither asks "what did you actually do?" for a user who doesn't know the exercise name. The workout log change you asked for ("I ran today", "worked biceps", "not sure what, but this exercise") is a real gap.

## Theme patterns across the category

- **Calm, soft palettes** dominate wellness (Calm, Headspace, Finch). Kinextion's teal, green and purple system is already more distinct.
- **Grid and streak views** dominate habits (Streaks, Way of Life). Kinextion's rows-over-cards approach is different and should stay.
- **Gamification** (Habitica, Finch) is loud. Kinextion's serif headlines and quiet tone are an edge if we keep them.
- **Conversational onboarding** is the trend (Calm moving toward it, Noom's long quiz). Kinextion's chat-first onboarding is in the same direction, with a clearer purpose.
- **Privacy as a selling point** is growing (Daylio local storage, How We Feel no ads, Opal's on-device claim). Kinextion's "we never see inside other apps" line fits this.

## Where Kinextion can be better than most

1. **Show the chain from habit to goal.** No one in this list does it visibly. Built: the goal line on Today and "How it adds up" on each habit.
2. **Pause before blocking.** Use One Sec's friction idea, not Brick's lock, as the default support tool.
3. **Real-facts cards, sourced.** Noom and Calm personalise but don't cite. Kinextion's evidence file can do this honestly.
4. **Forgiving logs.** Let people say "ran today" or "worked biceps" and fill in detail after. Strong and Hevy need exercise names.
5. **Feelings as a picker, not a form.** Combine Daylio's speed with How We Feel's depth.
6. **Community with a purpose.** Timeleft and Bumble BFF bring people together but don't give them a shared goal. Kinextion's founding-six model can.

## What the screenshots show

| Pattern | Who does it | In Kinextion |
|---|---|---|
| A month of moods at a glance | Daylio, How We Feel, Way of Life | Built: five weeks of dots at the foot of the check-in, no average and no score |
| One question per screen with a progress bar | Timeleft, Noom, Calm | Built |
| Habits that tick themselves from Apple Health | Streaks | Ready on the server; needs the native module |
| Last time's numbers in the workout log | Strong, Hevy | Not built. A good next step for the log |
| Home-screen widget | Strong, Streaks | Data ready; needs a native target |
| A pause with a question before opening an app | One Sec, Opal | Planned in `docs/support-tools.md` |
| A plain privacy promise as its own screen | How We Feel | Built into the AI permission step |
| Serif type on a dark, quiet page | How We Feel, Timeleft | Already ours, so type alone won't set Kinextion apart |

## Not done

- No hands-on use of any competitor. This comes from listings, screenshots and reviews.
- Fabulous and Rocky.ai had thin sources.

## Source notes

Sources were web search results: App Store listings, Mozilla's privacy review (Finch), Common Sense Media (Opal), Axios and Inquirer (Timeleft), Tom's Guide and NBC (Brick), Fortune and TechRadar (One Sec), a RevenueCat teardown (Noom), Appcues (Calm and Headspace), and affiliate comparison blogs. Where sources disagreed, the numbers are flagged. Confirm any price or user figure on the store page before it goes in front of users.
