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

e.g. `https://api.kinextion.com/api/integrations/google_calendar/callback`

---

## Don't register these: Strava, Spotify, Oura, WHOOP

Their developer terms, read on 2 December 2026, don't allow their data to be used by an AI app. The code for them exists and is **held**: `apps/api/src/lib/ai-data.ts` keeps it off, and adding keys doesn't turn it on. The reasons and links are in `docs/connected-phone-strategy.md`.

- Watches reach Kinextion through Apple Health instead.
- Music opens in the person's own app. Nothing is read from it.
- If a provider's terms change, read them in full, get a lawyer's view, then add it to the allow list with a test.

How auto-logging works, for the sources that are allowed:
- After each sync, a habit linked to a source is logged for today and yesterday when the reading counts.
- It never overwrites a day the user logged or undid.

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
- Google: do the Limited Use rules allow calendar data in a prompt to a third-party AI, for a feature the person turned on? Settle this before adding the keys.
- Google: calendar read scopes are "sensitive". What does OAuth verification need, and how long does it take? Until it's verified, are we capped at a set number of test users?
- Microsoft: multi-tenant app registration and publisher verification.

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
- **The app:** `apps/mobile/lib/health.ts` defines the reader interface. You has an Apple Health row with Connect, and tapping it once connected offers Disconnect, which also deletes the readings it sent. A habit can link to "Steps from Apple Health" or "A workout in Apple Health". Once connected, the last seven days are sent when the Habits tab opens, at most every 15 minutes, whether or not a habit is linked.
- **iOS reader:** `apps/mobile/lib/apple-health.ios.ts`, using `@kingstinct/react-native-healthkit` (with `react-native-nitro-modules`). Read only: daily steps, workout minutes and sleep minutes. The permission sheet appears only when someone taps Connect on You or links a habit to Apple Health. `packages/shared/src/habits/health-days.ts` counts overlapping records once. The plugin block in `app.json` sets the HealthKit entitlement and `NSHealthShareUsageDescription`, with no write access and no background delivery. It also sets `NSHealthUpdateUsageDescription`, because Apple rejects the upload without it (ITMS-90683): the library contains write APIs even though the app never calls them.

Good to know:
- Apple never says whether reading was allowed, only whether the person was asked. Saying no looks the same as having no data, so the row suggests checking the Health app when nothing comes back.
- The module isn't in Expo Go. There the app says "Coming in the next app update".

Still needed:
1. **A real iPhone:** the HealthKit capability has to be on for `com.kinextion.app` in the Apple Developer account, and the provisioning profile regenerated. It needs the paid Apple Developer Program.
2. **Android:** `react-native-health-connect` with `expo-health-connect`, its Health Connect permissions for steps, exercise and sleep, and an adapter that calls `registerHealthSource({ provider, hasAsked, requestAccess, readDays })`. Nothing else in the app changes.

**To check**
- App Store review rules for HealthKit apps: privacy policy wording, and no use of health data for advertising (we don't).
- Google Play's Health Connect declaration form, and whether approval is needed before release.
