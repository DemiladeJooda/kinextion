# Testing and App Store review

What to watch while testers use Kinextion, and where the app stands against
Apple's review. Written 7 December 2026.

---

## 1. Measuring use against cost

Three things are recorded now, all in our own database, none sent to an
analytics company:

| What | Table | Recorded by | Kept |
|---|---|---|---|
| How people use the app: opens, time in it, screens | `AppEvent` | the phone (`lib/usage-stats.ts`), sent every 30 s and when the app is put away | 180 days, deleted with the account |
| How hard the API works: requests, speed, errors per route per hour | `ApiStat` | the API itself, counted in memory, written once a minute | 400 days, holds nothing personal |
| What Claude costs: tokens and dollars per call | `AiUsage` | every model call | until the account is deleted (then unattributed) |
| What voice and avatar images cost | `ServiceUsage` | each voice or image call | same as above |

People can turn usage stats off in **You → Privacy and data → Share usage
stats**. The privacy policy says all of this.

### Reading it

```bash
pnpm --filter @kinextion/api usage:report          # last 28 days
pnpm --filter @kinextion/api usage:report -- 7     # last week
pnpm --filter @kinextion/api usage:report -- 7 --json
pnpm --filter @kinextion/api ai:costs              # Claude spend in detail
```

Or over HTTP, for anyone in `ADMIN_USER_IDS`: `GET /api/admin/scaling?days=28`.

### The numbers that matter during testing

| Number | Where | What good looks like | If it's off |
|---|---|---|---|
| Came back the next day | People | over 40% with a small, invited group | Onboarding or the first day isn't landing |
| Came back after a week | People | over 20% | The habit loop isn't holding |
| Stickiness (daily ÷ active) | People | 20% or more for an everyday app | People try it and drift |
| Median session | People | 2 to 5 minutes | Much longer may mean something's confusing |
| Per active person, a month | Cost | well under what you'll charge | See "By task" in `ai:costs`: chat and coach are the usual weight |
| Per guide message | Cost | a cent or two | Context is too big; check `cacheReadShare` in `ai:costs` |
| Requests per person a day | API | stable as people join | A screen is polling or refetching in a loop |
| Average response, share over 1 s | API | under 300 ms, under 2% slow | "Where the time goes" names the routes to fix first |
| Server errors | API | under 0.5% | Look at the API logs for that route |
| Busiest hour, per second | Projections | what one server handles (hundreds a second) at your target size | Plan a second instance or a cache |

The projections section multiplies this window's per-person rates out to 100,
1,000 and 10,000 people. It's a straight line, so it's a first guess: real
growth brings caching savings and bursts it can't see. Re-run it each week of
testing and watch whether the per-person numbers hold steady as people join.

The first run on the dev database already flagged something: 15% of requests
took over a second (average 459 ms). Some of that is a dev machine talking to
a remote database, but check `byTime` once staging is up.

### Costs not in these numbers

Hosting (API server, Postgres, R2 storage), Clerk, EAS builds and Apple's
developer fee are monthly bills, not per-use, so they aren't counted per
person. Add them to the monthly total by hand. Voice and image prices are
list-price estimates (see `apps/api/src/lib/service-usage.ts`); the
providers' own dashboards are the real bill.

---

## 2. The public address (Vercel)

The website is on Vercel. **The API can't go on Vercel**: it keeps a database
connection pool, runs scheduled jobs and holds websockets, which serverless
functions don't do (see `DEPLOYMENT.md`). The usual setup:

1. Host the API on Railway, Render or Fly from `apps/api/Dockerfile`.
2. In Vercel's domain settings, add `api.<your domain>` pointing at that host
   (a CNAME), and `api-staging.<your domain>` for staging.
3. Set `API_PUBLIC_URL=https://api.<your domain>` on the API. Google and
   Microsoft send people back there after they connect a calendar, so add
   `https://api.<your domain>/api/integrations/google/callback` (and the
   staging one) to the Google OAuth client's redirect URIs.
4. Put the same addresses in `apps/mobile/eas.json` (`EXPO_PUBLIC_DATA_API_URL`)
   and the site's address in `EXPO_PUBLIC_SITE_URL`. Both currently assume
   `kinextion.com`; change them if your Vercel domain is different. The privacy
   policy and terms links in the app open `EXPO_PUBLIC_SITE_URL/privacy` and
   `/terms`, so those pages must be live on that domain before review.

---

## 3. App Store review

Reviewed as an App Reviewer would, against the App Review Guidelines (last
updated 16 October 2026) and the most common rejection reasons developers
report. ✅ means done in the code; ⬜ means something only you can do.

### Fixed in this pass

| Guideline | What a reviewer would have rejected | Fix |
|---|---|---|
| 1.2 | Community posts had no way to report or block in the app (the API could take reports, but nothing called it) | ⋯ on every response and comment: Report (with reasons) and Block. Blocked people's responses and comments vanish for you. Privacy → Blocked people to unblock |
| 1.2 | No filter on what's posted | Comments, display names and community names are checked on the server for slurs and telling someone to kill themselves. Ordinary swearing still goes through |
| 1.2 | Reports went nowhere a person would see | `GET /api/admin/reports` lists them oldest first; `POST /api/admin/reports/:id` with `remove` or `dismiss` acts on them. Aim to clear it daily |
| 1.2, 4.7 | No way to flag something a guide said | Press and hold any guide reply → Report. The reply is kept with the report so it can be reviewed. The chat's "How your guides work" says so |
| 5.1.1(i) | No privacy policy link in the app | Privacy and data → Policies, and on the sign-up screen |
| 5.1.1, 4.7.5 | Sign-up asked no age and showed no terms | Required checkbox: at least 13 (as the terms say), agrees to the Terms and Privacy Policy, guardian if under 18 |
| 5.1.1, 5.1.2 | Privacy policy said audio never leaves the phone, but the server-side transcription sends a clip; ElevenLabs wasn't named; avatar photos to OpenAI only in one section | Policy corrected, dated 7 December 2026; onboarding's consent names OpenAI or ElevenLabs |
| 5.1.1 | New usage stats weren't disclosed | Disclosed in the policy, with a switch to turn them off |
| 1.4.1 | Workout plans gave health guidance with no sources and no "see a doctor" | Each plan lists its sources (WHO 2020 guidelines, US Physical Activity Guidelines, the ACSM progression position stand) and says to check with a doctor before starting |
| 2.1 | "Not available yet" connection rows are placeholders | Hidden in store builds; still shown in development builds |
| 5.1.2 | Privacy manifest listed no collected data | `app.json` → `ios.privacyManifests` now declares what's collected (linked to the person, never for tracking) and the API reasons |
| 2.1 | iPad support was on without anyone testing on an iPad (reviewers do test on iPads, and screenshots would be required) | `supportsTablet: false` for the first release. It still runs on iPad in iPhone mode. Turn it back on once tested |

Already in place and checked: in-app account deletion (5.1.1(v)), data
download, crisis lines in Help and in the guides' safety rules, "not a doctor
or therapist" wording, an explicit yes before anything goes to Anthropic
(5.1.2), camera, microphone, location and Health purpose strings, Health data
read-only and never for ads (5.1.3), location used on the phone only (5.1.5),
email and password sign-in (so Sign in with Apple isn't required under 4.8),
no encryption export paperwork (`usesNonExemptEncryption: false`).

### Only you can do these before submitting

- ⬜ **Demo account for the reviewer (2.1).** Sign-up needs an emailed code a
  reviewer can't receive, so make an account yourself on the production Clerk
  instance, finish onboarding, add a few habits, check-ins and a guide chat,
  and put its email and password in App Store Connect → App Review
  Information. Keep the API up during review.
- ⬜ **Put the reviewer in a community (1.2).** If the reviewer can't see a
  community, they can't see report and block working. Seed a small community
  with a couple of responses and comments and add the demo account to it.
- ⬜ **Review notes (2.3.1).** Say plainly: the guides are AI (Claude by
  Anthropic) and not medical care; press and hold a reply to report it; ⋯ on
  community posts reports or blocks; camera frames aren't stored; location is
  used only on the phone to sort nearby places; Apple Health is read-only;
  calendar connection is optional. Point to Privacy and data for deletion.
- ⬜ **Age rating questionnaire (2.3.6).** Answer it honestly for AI chat,
  people posting video and audio, and mental-health topics. Expect 13+ at
  least; 16+ is safer with strangers' video. If you pick 18+, change
  `MIN_AGE` in `app/(auth)/sign-up.tsx` and the terms page to match.
- ⬜ **App Privacy answers in App Store Connect.** Match the privacy manifest:
  contact info (email, name), health and fitness, sensitive info (optional
  background), user content (journal, chat, photos, video, audio), usage
  data (product interaction, for analytics), user ID. All linked to the
  person, none used for tracking.
- ⬜ **Medical device question.** Kinextion is a wellness app and makes no
  diagnostic claims, so answer that it isn't a regulated medical device. Keep
  the wording that way: no "therapy", "treatment" or "diagnosis" in the store
  listing.
- ⬜ **Privacy policy and terms live** at the site address in `eas.json`,
  and a support URL and contact email in App Store Connect.
- ⬜ **Screenshots (2.3.3, 2.3.9)** of the app in use, with made-up data, not
  real people. The avatar screenshots shouldn't use a real person's face
  unless it's yours.
- ⬜ **Release Clerk keys and `NODE_ENV=production`** on the API; the server
  refuses to start otherwise.

### Known gaps, not blockers

- Video and audio responses can't be filtered automatically (there's no
  transcript). Communities are invite-and-admission only, and report and block
  cover them. If public Discover grows, add transcription and run the same
  filter on it.
- Discover is public and not signed in, so blocking someone doesn't remove
  them from Discover's rows, only from your rooms and comments.
- Reports are reviewed through the admin API; there's no admin screen yet.
