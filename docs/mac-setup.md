# Developing on the Mac mini

Written 30 November 2026. This replaces Expo Go with a **development build**: Kinextion
installed as its own app, with all its native modules, that still live-reloads from your
code the way Expo Go did. You build it once (and again only when native code changes),
then day to day you just start Metro.

What a development build gets you that Expo Go couldn't:

- On-device speech recognition (`expo-speech-recognition`), instead of sending audio to
  the API to transcribe.
- The live pose camera (MediaPipe in a web view). It works anywhere, but the Simulator has no camera. Set `EXPO_PUBLIC_POSE_SAMPLE` to a picture or video URL to try it there.
- Reliable local notifications and the real app icon, name and permissions prompts.
- The way in for Apple Health (HealthKit) and the home-screen widget, which can't run in
  Expo Go at all.
- The iOS simulator, so you can test without picking up the phone.

The Expo Go fallbacks in the code (voice through the server, and so on) stay for now. They're
harmless, and they get removed once everything's been checked in the development build.

---

## 1. Set up the Mac (once, about an hour, mostly downloads)

1. **Xcode** from the Mac App Store. Open it once, accept the licence, and let it install
   the iOS platform and a simulator when it asks. Then, in Terminal:
   ```sh
   xcode-select --install
   sudo xcodebuild -license accept
   ```
2. **Homebrew**: follow the one-line install on brew.sh, then:
   ```sh
   brew install node@22 watchman cocoapods git
   corepack enable
   ```
   `corepack` gives you the exact pnpm the repo pins (`pnpm@10.33.0`).
3. **Sign in to Xcode with your Apple ID**: Xcode → Settings → Accounts → +. Use the
   account enrolled in the Apple Developer Program if you have it (see "Signing" below).

## 2. Get the code and secrets onto the Mac

1. Push from Windows first (`git push`). The Mac clones `main` from GitHub:
   ```sh
   git clone https://github.com/DemiladeJooda/kinextion.git
   cd kinextion
   pnpm install
   ```
2. Copy the two env files across. They're not in git, and they shouldn't go through
   email or chat. Use AirDrop, a USB stick, or your password manager:
   - `.env` at the repo root (API keys, database, Clerk)
   - `apps/mobile/.env` (the Clerk publishable key)

   The database is hosted, so the Mac uses the same one as Windows.

## 3. First run in the simulator

Three terminal tabs:

```sh
# Tab 1: the data API (port 3001)
pnpm --filter @kinextion/api dev

# Tab 2: the web app, which also serves guide chat (port 3000)
pnpm --filter @kinextion/web dev

# Tab 3: build and open the app
cd apps/mobile
pnpm ios
```

`pnpm ios` (`expo run:ios`) generates the native project from `app.json`, installs pods,
builds, opens the simulator and starts Metro. The first build takes 5 to 15 minutes; after
that it's quick.

To try it without the API running, use demo mode instead of tab 3's last line:
`pnpm demo` (with the app already built and installed).

## 4. Your iPhone

1. Plug the phone into the Mac with a cable, unlock it and tap **Trust**.
2. On the phone: Settings → Privacy & Security → **Developer Mode** → on. It restarts.
3. On the Mac:
   ```sh
   cd apps/mobile
   pnpm ios:device
   ```
   Pick your phone from the list. The first time, Xcode may ask you to choose a team: open
   `apps/mobile/ios/Kinextion.xcworkspace`, select the Kinextion target → Signing &
   Capabilities → Team, then run `pnpm ios:device` again.
4. After that the cable is optional. With the phone on the same Wi-Fi as the Mac, start
   Metro with `pnpm dev` and open Kinextion on the phone: it connects to the Mac.

### Signing

- **With the paid Apple Developer Program** ($99/year): everything works, the build doesn't
  expire, and push notifications and (later) HealthKit can be signed.
- **With a free Apple ID**: builds to your own phone expire after 7 days, and Apple won't sign
  the Push Notifications capability that `expo-notifications` adds. If signing fails with
  "Personal development teams do not support the Push Notifications capability", enrol, or
  remove the capability in Xcode for that build only (it comes back on the next prebuild).

## 5. Day to day

| You changed | Do this |
|---|---|
| Any TypeScript (screens, components, shared packages) | Nothing. It reloads, like Expo Go |
| Started work for the day | `pnpm dev` in `apps/mobile`, open the app |
| Added a package with native code, or changed `app.json` / plugins | `pnpm ios` (or `pnpm ios:device`) to rebuild |
| A native build gets into a strange state | `pnpm ios:clean`, then `pnpm ios` |
| Want Expo Go for a quick look | `pnpm go` |

`ios/` and `android/` are generated and ignored by git. Change `app.json` or a config plugin,
never the generated files, or the change disappears on the next prebuild.

## 6. Building in the cloud instead (optional)

Local builds are faster on the Mac, but EAS still works, for TestFlight and for builds you can
send to someone else:

```sh
npm i -g eas-cli
eas login
eas init            # once: replaces the placeholder projectId in app.json
pnpm build:ios:dev  # a development build for registered iPhones
pnpm build:ios:sim  # the same, for the simulator
```

See `docs/ios-release-plan.md` for TestFlight and the App Store.

## If something goes wrong

- **Red screen "No script URL provided"**: Metro isn't running. `pnpm dev` in `apps/mobile`.
- **The app loads but nothing comes back from the API**: check both servers are running, the
  phone is on the same Wi-Fi, and macOS allowed Node through the firewall (System Settings →
  Network → Firewall). The app finds the Mac by itself; there's no IP to type in.
- **`pod install` fails**: `pnpm ios:clean`, then `pnpm ios`. If CocoaPods itself is out of
  date, `brew upgrade cocoapods`.
- **Pods can't find a workspace package**: this repo uses pnpm's default (isolated) layout,
  which Expo supports. If a native module ever fails to resolve, the fallback is adding
  `node-linker=hoisted` to a root `.npmrc` and running `pnpm install` again.
