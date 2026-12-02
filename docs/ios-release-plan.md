# iOS and App Store plan

Written 30 November 2026, from a pass through `apps/mobile` on `upgrade/expo-sdk-58`.
Goal: move from testing in Expo Go to a real iOS build, then TestFlight, then the App
Store.

## The most useful thing to know first

**You don't need the Mac to ship.** EAS Build compiles iOS apps in the cloud and EAS Submit
uploads them to App Store Connect, both from Windows. You can install a development build
on your iPhone and start TestFlight before the Mac mini arrives. The Mac is for the things
the cloud can't do comfortably: the iOS simulator, fast local native rebuilds, debugging
native crashes in Xcode, and adding the home-screen widget target.

So the plan starts now and the Mac speeds up step 3 onwards.

---

## What the code review found

| Finding | Why it matters | Fix |
|---|---|---|
| No app icon in `app.json`, and no `assets/` folder | Builds fail App Store validation without a 1024×1024 icon | Design the icon (the two-ring mark on warm black works), add `icon` and the splash image |
| `extra.eas.projectId` is `REPLACE_WITH_EAS_PROJECT_ID` | EAS can't build | `eas init` |
| `ios.supportsTablet: true` | Apple then requires iPad screenshots and reviews the iPad layout, and the app isn't designed for iPad | Set to `false` for v1 |
| `expo-splash-screen` was listed twice in plugins | Config noise | Fixed today |
| Native features that can't run in Expo Go: Apple Health (`lib/health.ts` waits for a native module), the widget (`lib/widget.ts`, and `docs/widgets.md` doesn't exist yet), live pose (`@pose-tracker/react-native-pose-estimation`), on-device speech recognition | They only work in a development build | Step 2 below |
| No in-app consent for sending personal data to a third-party AI | App Review Guideline 5.1.2(i) (updated November 2025) requires clear disclosure, and explicit permission, before personal data goes to third-party AI. Guides now *say* Anthropic writes replies, but there's no consent step | Add a one-screen consent in onboarding before the first guide conversation. Store it, and make it revocable in Privacy |
| Community has video responses and comments, and reporting exists (`ContentReport`), but there's no way to block another member | Guideline 1.2 requires filtering, reporting **and blocking** for user-generated content | Add "Block" next to "Report" |
| Sign-in is email-code only | Good: Sign in with Apple isn't required. Adding Google sign-in later would make it required (Guideline 4.8) | Keep in mind |
| In-app account deletion exists (`settings/privacy.tsx`, profile) | Required by 5.1.1(v) | Already done |
| Health claims | Guideline 1.4.1 rejects unsupported health claims | Keep `docs/claims-and-sources.md` current; "Working it out" never diagnoses |
| `NSCameraUsageDescription` and others are well written | Already done | Add `NSHealthShareUsageDescription` when Apple Health lands |
| Calendar OAuth runs server-side (Google/Microsoft), not through iOS Calendar | No iOS calendar permission is needed | Google needs OAuth verification for the sensitive `calendar.readonly` scope before public launch (allow weeks); Microsoft needs publisher verification |

---

## Steps

### 1. This week, on Windows

1. **Enrol in the Apple Developer Program** ($99/year). Decide whether to enrol as an
   individual or an organisation. As an organisation, the App Store shows "Kinextion"
   instead of your name, but you need a D-U-N-S number first, which can take one to two
   weeks. Start this first: it's the longest wait.
2. `npm i -g eas-cli`, then `eas login` and `eas init` in `apps/mobile` (this fills in
   `projectId`).
3. App icon and splash: a 1024×1024 PNG with no transparency, plus a splash image.
4. `app.json`: set `supportsTablet: false`, and add `ios.privacyManifests` for any
   required-reason APIs the app calls directly. Run `npx expo-doctor` and fix what it reports.
5. Reserve the bundle ID `com.kinextion.app` and create the app record in App Store Connect.

### 2. Replace Expo Go with a development build (Windows is fine)

The Mac mini is here, so the quickest route is a local build: `expo-dev-client` is installed and `pnpm ios` / `pnpm ios:device` build it on the Mac. Step-by-step in `docs/mac-setup.md`. The EAS route below still works for cloud builds.

1. `eas device:create` registers your iPhone.
2. `eas build -p ios --profile development` builds in the cloud, and you install it from
   the link. It behaves like Expo Go (live reload from `pnpm dev`), but it's *your* app
   with your native modules.
3. From here the "Expo Go path" fallbacks stop being the main path. Keep them until
   everything is verified in the dev build, then remove them.

### 3. Native features (much faster with the Mac)

1. **Apple Health**: add a HealthKit module with a config plugin, the HealthKit
   entitlement and `NSHealthShareUsageDescription`, and register it as the
   `HealthSource` that `lib/health.ts` waits for. Rules: health data is never used for
   advertising, and it's sent to the AI only with the consent above (Guideline 5.1.3).
2. **Widget**: a WidgetKit target reading the snapshot `lib/widget.ts` publishes, through
   an App Group. Write `docs/widgets.md` as you go.
3. **Live pose and speech recognition**: confirm both work in the dev build. If pose
   doesn't, ship without it (it's labelled Beta) rather than hold the release.
4. **Push**: `eas credentials` sets up an APNs key. Local reminders already work.

### 4. Production readiness

- API on HTTPS at the production URL in `eas.json`, the Clerk production instance, and
  production OAuth redirect URLs for every provider.
- Crash reporting (Sentry has an Expo plugin) before TestFlight, not after.
- `pnpm db:push` (or a proper migration) for today's `Investigation` model.
- The AI consent screen and community blocking from the table above.

### 5. TestFlight

1. `eas build -p ios --profile production`, then `eas submit -p ios`.
2. **Internal testing** (up to 100 people on your App Store Connect team) needs no review.
   Start here with Zoe and a few testers.
3. **External testing** needs a short beta review. Use it for the first cohort.

### 5a. Over-the-air updates (EAS Update)

`expo-updates` is installed so testers get JavaScript and styling changes without a new
build or a review. It's switched off until the one-time setup is done:

1. `eas init` (fills `projectId`, step 1 above), then `eas update:configure` in
   `apps/mobile`. That adds `updates.url` to `app.json`.
2. Rebuild once (`eas build -p ios --profile production`, submit to TestFlight). Builds
   made before this step can't receive updates.

Day to day, from `apps/mobile`:

- `pnpm update:production`: sends the current code to TestFlight builds (the
  `production` channel). `pnpm update:preview` does the same for `preview` builds.
- The app checks on launch, downloads in the background, and switches on the next launch.

When an update isn't enough: `runtimeVersion` uses the `fingerprint` policy, so a build
only accepts updates made from the same native code. After adding a native package or
changing `app.json` or a plugin, make a new build. An update sent anyway just won't
reach the old builds, so nothing breaks.

Env: `eas update` bundles on this machine and ignores the `env` blocks in `eas.json`,
so the update scripts set `EXPO_PUBLIC_DATA_API_URL` themselves. Other `EXPO_PUBLIC_*`
values come from `apps/mobile/.env`. Check the Clerk key there is the right one for the
channel before sending a production update.

### 6. App Store submission

- **Screenshots**: iPhone 6.9" is the required size. Use real screens with honest data:
  the Today sentence, "Working it out", a guide reply.
- **Privacy nutrition labels**: contact info (email), health and fitness, user content
  (messages, audio, video), identifiers, usage data and diagnostics. State that
  conversations are processed by a third-party AI.
- **Age rating**: answer the questionnaire honestly about wellness topics, AI chat and
  user-generated content.
- **Review notes**: a demo account (`lib/test-account.ts` exists; give it realistic data),
  one sentence on what the guides are and that they aren't medical advice, how to reach
  community features, and that the camera analysis isn't stored.
- **URLs**: support URL and privacy policy (the website's `/privacy` is already updated
  for today's calendar change).

## Order of risk

1. D-U-N-S or enrolment delay: start today.
2. The AI-consent requirement: a common rejection reason for AI apps right now. Build it
   before the first external TestFlight.
3. Google's calendar scope verification: weeks, and it blocks public calendar connections.
   You can ship without calendars and switch them on when approved, the same way the
   integrations checklist already works.
4. HealthKit review scrutiny: say exactly what's read and why, and use it for nothing else.
