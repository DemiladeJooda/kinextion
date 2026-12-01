# Third-party services: what's built, what each one needs

Everything below is built and tested against mocks. Each service switches on
when its keys are in `.env`, and the app shows "connect" or "coming soon"
until then. Nothing else in the app depends on any of them.

Things marked **To check** are questions for the research day, not facts.
Pricing, approval rules and limits change, so confirm each one on the
provider's own developer site.

All OAuth services use the same redirect URL. Register this with each
provider:

```
{API_PUBLIC_URL}/api/integrations/{provider}/callback
```

e.g. `https://api.kinextion.com/api/integrations/strava/callback`

---

## Fitness and sleep (auto-logging habits)

| Service | Env vars | What Kinextion reads | Logs habits like |
|---|---|---|---|
| Strava | `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` | Activities, totalled per day (minutes) | "Evening walk", "Run" |
| Whoop | `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` | Recovery (HRV, resting HR), workouts (minutes) | "Train" |
| Oura | `OURA_CLIENT_ID`, `OURA_CLIENT_SECRET` | Sleep score, daily steps | "8,000 steps" |

How auto-logging works:
- After each sync, a habit linked to that service is logged for today and yesterday when the reading counts.
- It never overwrites a day the user logged or undid.
- The Habits tab syncs linked services when it opens, at most every 15 minutes.

**To check**
- Strava: is there a limit on connected athletes before an app review? What does review need (screenshots, privacy policy, brand guidelines for "Powered by Strava")?
- Whoop: is developer access open or by application? Is the `read:workout` scope available to us? The code uses `/developer/v2/…`; [v1 is no longer supported](https://developer.whoop.com/docs/developing/v1-v2-migration). Not yet tested against a real Whoop account.
- Oura: do users need an active Oura membership for API data? Is `daily_activity` covered by the `daily` scope?
- For each one: commercial-use terms, rate limits, and any rules on storing data (we keep daily totals, plus raw payloads for Strava).

## Calendars

| Service | Env vars | What's read |
|---|---|---|
| Google Calendar | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Busy times, for the rhythm of someone's week |
| Outlook | `MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`, `MICROSOFT_TENANT_ID` | Same |

**How it works once keys are in**
- Connecting stores only five numbers a day (`calendar-rhythm.ts`). The guides and the habit assistant both read them, through `lib/life-signals.ts`.
- Calendars older than six hours are refreshed in the background when a conversation starts (`lib/integration-sync.ts`), so nobody has to press sync.
- A second, separate switch in You → Calendar, "Let your guides see today's events", lets the guides read today's and tomorrow's titles and times live for a reply. Off by default and never stored. No new OAuth scope: `calendar.readonly` and `Calendars.Read` already cover it.

**To check**
- Google: calendar read scopes are "sensitive". What does OAuth verification need, and how long does it take? Until it's verified, are we capped at a set number of test users?
- Microsoft: multi-tenant app registration and publisher verification.

## Music

| Service | Env vars |
|---|---|
| Spotify | `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` |

**To check:** does development mode limit how many users can connect before an extension request?

## Voice

| Piece | How | Cost |
|---|---|---|
| Listening (speech to text) | On the phone: Apple/Google speech recognition via `expo-speech-recognition`, on-device where supported | No API bill. On phones without on-device recognition, audio goes to Apple's or Google's speech service (disclosed in the privacy policy). Kinextion only receives the text |
| Listening, server (Expo Go and phones without the recogniser) | The app records a short clip with `expo-audio`, it ends by itself after a pause, and `POST /api/chat/me/transcribe` turns it into text. ElevenLabs Scribe with `ELEVENLABS_API_KEY` (no voice ids needed; optional `ELEVENLABS_STT_MODEL`, default `scribe_v1`), or OpenAI with `OPENAI_API_KEY` (optional `OPENAI_STT_MODEL`, default `gpt-4o-mini-transcribe`). ElevenLabs wins if both are set | Billed per minute of audio. The clip is dropped after transcription; only the text is kept, as the chat message |
| Speaking, default | On the phone: `expo-speech`, using the best English voice the phone has | No API bill |
| Speaking, premium | ElevenLabs: `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ALTHEO`, `ELEVENLABS_VOICE_KAIRO`, optional `ELEVENLABS_MODEL` (default `eleven_flash_v2_5`). Otherwise OpenAI on `OPENAI_API_KEY` alone: `gpt-4o-mini-tts` (optional `OPENAI_TTS_MODEL`), voices `marin` for Althea and `cedar` for Kairo (optional `OPENAI_VOICE_ALTHEO` / `OPENAI_VOICE_KAIRO`), each guide's performance directed in `packages/shared/src/voice/index.ts` | Billed per character (ElevenLabs) or per token of text and audio (OpenAI) |

If the premium voice is missing or fails, the app falls back to the phone's
voice for that stretch. The first sentence is voiced alone so the guide
starts quickly; later sentences are voiced together, fetched while the
previous stretch plays.

**To check**
- ElevenLabs: price per character on each plan, commercial licence for app use, and picking or designing a voice for each guide.
- Alternatives to compare on the same day: OpenAI TTS, Google Cloud TTS, Azure Neural voices.
- Apple speech recognition: per-device and per-app request limits for long conversations. Does on-device recognition need iOS 17 or later for English?

**Build note:** the speech recogniser is a native module that Expo Go does not include. In Expo Go, voice works through the server listener above once one of its keys is set; with neither key, chat opens in typing mode. A dev build (`eas build --profile development`) uses the free on-phone recogniser instead.

## Home-screen widgets

Built so far:
- The snapshot of today's habits (`packages/shared/src/habits/widget.ts`).
- The app publishing it (`apps/mobile/lib/widget.ts`).
- The `kinextion://quick-log?habit=…&state=done` link that logs a habit.

Still needed, at build time:
1. **iOS:** a WidgetKit extension target, e.g. via `@bacons/apple-targets`. It needs an App Group shared with the app (e.g. `group.com.kinextion.app`) and a small Expo module named `KinextionWidget` with `setSnapshot(json)`. That method writes to the App Group's `UserDefaults` and calls `WidgetCenter.shared.reloadAllTimelines()`. Buttons that tick a habit without opening the app use an AppIntent (iOS 17+). Without one, the button opens the quick-log link.
2. **Android:** an App Widget, e.g. via `react-native-android-widget`, reading the same snapshot from `SharedPreferences` through the same `KinextionWidget` module.

**To check:** the Apple developer account needs App Groups enabled for the bundle id.

## Apple Health and Health Connect

No partner deal or API fees: the phone reads its own health store.

Built so far:
- **The API:** `POST /api/integrations/device/{apple_health|health_connect}/connect` and `/ingest`. Ingest takes daily totals for the last week only (steps, workout minutes, sleep minutes) and runs auto-logging.
- **The app:** `apps/mobile/lib/health.ts` defines the reader interface, auto-sync uses it when the Habits tab opens, Profile has a "Phone health" card, and a habit can link to "Steps from Apple Health" or "A workout in Apple Health".

Still needed, at build time:
1. Install the native packages, checked against the Expo version in use at the time: `@kingstinct/react-native-healthkit` (iOS) and `react-native-health-connect` with `expo-health-connect` (Android).
2. Add their config plugins to `app.json`, including the HealthKit entitlement and `NSHealthShareUsageDescription`, plus the Android Health Connect permissions for steps, exercise and sleep.
3. Write a small adapter per platform. Each one calls `registerHealthSource({ provider, requestAccess, readDays })` from `lib/health.ts` and returns daily totals. Nothing else in the app changes.
4. Rebuild the dev client.

**To check**
- App Store review rules for HealthKit apps: privacy policy wording, and no use of health data for advertising (we don't).
- Google Play's Health Connect declaration form, and whether approval is needed before release.
