# Support tools: what the guides can do, not just say

Founder feedback, 1 Dec 2026: "just like there is a meter for how the AI should operate, like in tone, the same should be in resources that help you achieve your goal. If you say you have a problem scrolling, with the right permissions it should be able to do a timeout for you for Instagram after talking to it."

## What's built

- **The setting.** Profile → Edit has a "What the guides can do, not just say" card. It works like the tone and intensity dials.
  - Level (`preferences.supportTools`): `talk` (conversation only), `suggest` (the default: suggest a tool and show where to turn it on), or `set_up` (put it in place once agreed).
  - Tools (`preferences.supportToolKinds`): app time limits, quiet hours, the adult-website filter and reminders. None picked means any.
  - Options and copy: `SUPPORT_TOOLS_OPTIONS` and `SUPPORT_TOOL_KINDS` in `packages/shared/src/constants`.
- **The guides read it.** `formatProfileContext` in `packages/ai-core/src/context/context-builder.ts` adds a "Support tools" line. The rules are in `apps/api/guidance/altheo.md` and `kairo.md`:
  - Offer one concrete tool, only after agreeing what the person wants.
  - Walk them through Settings > Screen Time.
  - Never say a limit was set.
  - Never imply the app can see inside other apps.
- **Honest status.** Every Screen Time tool is marked `ready: false`, and the settings card says so. Today only reminders work end to end.

## What iPhone allows

- **Possible, with Apple's approval:** an app can put limits in place that the person chose, through Apple's Screen Time frameworks:
  - **FamilyControls**: authorisation, plus the system app picker.
  - **ManagedSettings**: shield chosen apps or categories, and filter adult web content (`webContent.blockedByFilter = .auto()`), which covers Safari and other WebKit browsers.
  - **DeviceActivity**: schedules ("quiet hours after 10pm") and usage thresholds ("15 minutes of Instagram a day").
- **Not possible, and not wanted:** seeing what someone watches or does inside another app.
  - iOS doesn't allow it, and the picker hands back opaque tokens, so the app never even learns which apps were chosen by name.
  - "Detect any time you watch porn" becomes "block adult sites with Screen Time's filter". That's the honest version, and the copy says so.

## Still to build (native, needs a rebuild)

1. **Entitlement.** Request the Family Controls (Distribution) entitlement from Apple for `com.kinextion.app`. Development builds work with the development entitlement; TestFlight and the App Store need the distribution one. Approval can take weeks, so request it early.
2. **Expo module** (`apps/mobile/modules/screen-time`, Swift). It exposes:
   - `requestAuthorization()`
   - `pickApps()`: presents `FamilyActivityPicker` and stores the selection in an App Group.
   - `setDailyLimit(selectionId, minutes)`
   - `setQuietHours(selectionId, start, end)`
   - `setAdultFilter(on)`
   - `clear(selectionId)`
   - `listActive()`: returns labels and minutes only, never tokens.
3. **Extension targets** via a config plugin:
   - A DeviceActivityMonitor extension, which applies and removes shields when a threshold or schedule fires.
   - A ShieldConfiguration extension, which shows the Kinextion-styled "you agreed to 15 minutes" screen with a "talk to Althea" button.
   - Both share an App Group with the app.
4. **Agreement flow.** When a guide and the person agree on a limit, the chat shows a confirmation card: what, how long, and an undo. Nothing is set without that tap.
   - On "set_up", the card calls the module.
   - On "suggest", it shows the Settings steps.
   - Either way, flip `ready` to `true` for that kind, and change the guidance line in `context-builder.ts` from "you can't do it for them yet" to "offer the card".
5. **Capability flag.** Like the app's other integrations (built as if it exists, switched on when available), the module reports whether it's available: entitlement present and authorised. Without it, everything falls back to the "suggest" behaviour that ships today.
6. **Android, later.** The closest equivalents are `UsageStatsManager` for usage and Digital Wellbeing-style limits through an accessibility or device-admin approach. Play's policies on these are strict, so it needs a separate review.
