# Connected to your phone: what Kinextion uses, what it leaves alone, and why

Rewritten 3 December 2026, after reading each provider's own terms. The first version listed integrations that their terms don't allow an AI app to use. Read with `docs/support-tools.md` and `docs/integrations-checklist.md`.

This is a product decision record, not legal advice. Have a lawyer read the terms again before launch.

## The strategy

Kinextion knows **why** someone is doing something, in their words. The phone knows **what actually happened**. The guides bring the two together at the moment it helps.

Three rules keep that from feeling busy or creepy:

1. **Ask at the moment of value.** Never a wall of permissions at sign-up.
2. **The guide mentions it; the app doesn't pop it.** One listening offer a day at most, never in a hard moment, always with "Not now".
3. **If a provider's terms are unclear, the data doesn't reach the AI.** This is enforced in code (`apps/api/src/lib/ai-data.ts`), as an allow list.

## The rule that changed the plan

Kinextion's guides are AI, so anything they read goes into a model. Several providers forbid exactly that, and a user's consent doesn't change it.

| Provider | What its terms say (read 2 December 2026) | What we do |
|---|---|---|
| **Strava** | [API Policy](https://www.strava.com/legal/api_policy) 5.3: no use in operating an AI application, including putting data in a context window, and including derived data | Held. Can't be connected |
| **Spotify** | [Developer Policy](https://developer.spotify.com/policy): no ingesting Spotify content into a machine-learning or AI model. New apps are limited to 5 users until an extended quota, which needs a registered business and 250,000 monthly users | Held. We open Spotify; we never read from it |
| **Oura** | API and MCP Agreement, 8 June 2026: not to prompt or give input to an AI model | Held |
| **WHOOP** | API Terms: not to develop or improve an AI model, application or system | Held |
| **Apple Health** | [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) 5.1.3 and 5.1.2(i): never for ads, disclosed, and explicit permission before sharing with a third-party AI | Allowed. This is the one pipe for watches |
| **Google and Outlook calendars** | Google's calendar scopes need verification. Its Limited Use rules haven't been checked against our AI use yet | Allowed in code, and off until keys exist. **Check before adding keys** |

**Why Apple Health solves most of it:** most watches and fitness apps can write to it. One permission covers them, the person controls it in iOS, and there's no contract with each brand.

## The phone, piece by piece

| Part of the phone | Status |
|---|---|
| **Microphone** | Built. Every failure says what happened, and a denied mic offers a way into Settings |
| **Music and podcasts** | Built. Opens Spotify, Apple Music or YouTube Music, whichever they choose once. Their own playlist is kept on the phone |
| **Notifications** | Built |
| **Camera** | Used for avatars only |
| **Apple Health** | The server and the app side are ready. Needs the native module and a rebuild |
| **Screen Time** (pause or block an app) | Needs Apple's Family Controls entitlement. See `docs/support-tools.md` |
| **Widget, Live Activity, Action button** | The widget's data is ready. Each needs a native target |
| **Inside Instagram, browser history, watch history** | Never. iOS doesn't expose it, and reading it would cost more trust than it earns. Kinextion can ask about it and, with Screen Time, pause it |

## What's built now

- **AI permission step.** Setup names Anthropic and OpenAI, says what's sent, and waits for "I agree, let's talk". The time is stored.
- **AI-data gate.** Only Apple Health, Health Connect and the two calendars can reach a prompt. Held providers show as unavailable, and the server refuses to connect them.
- **Connect.** One show and one set of playlists for what they're working on, an own-playlist row, and sharing through the phone's share sheet.
- **In conversation.** Kairo or Althea can put playlists under a reply when someone says the run is dull. Once a day.
- **Goal line.** One line under the next habit on Today, in their own words.
- **No signal.** Opening the app offline no longer sends a member back to setup, and unfinished setup answers survive a closed app.

## Decided against, for now

- **Playlists shared inside Kinextion communities.** Public sharing needs reporting, blocking and moderation (App Review 1.2). Spotify and Apple already host public playlists, so we open theirs.
- ~~**Cover art in our own screens.**~~ Reversed 9 December 2026: Connect now shows album and podcast covers from Apple's catalogue, each linking back to Apple Music or Apple Podcasts. Apple's terms tie artwork to its "Listen on" badges, so **add the official badge before public launch**. A paid placement's own artwork comes from the sponsor, with the rights in the deal.
- **MusicKit playback.** Possible later. It needs the capability on the Apple account and gives little over opening the app they already use.

## Next, in order

1. App icon. The App Store won't accept a build without one.
2. Apple Health module: sleep, steps, workouts. The biggest single gain in advice quality.
3. Request the Family Controls entitlement. It can take weeks, so ask early.
4. Home-screen widget, then one-press logging from the Action button.

## Risks to watch

- **Terms change.** Re-read every provider's terms before adding its key. The allow list is the safety net, not the decision.
- **Feeling watched.** Every permission says what's read and what never is.
- **Health claims.** Facts come from `packages/shared/src/habits/evidence.ts` with a source, or they don't ship.

## What only the account owner can do

- Request the Family Controls (Distribution) entitlement.
- Turn on HealthKit for `com.kinextion.app`.
- Have a lawyer review the privacy policy and terms before public launch.
