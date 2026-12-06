---
id: DOC-016
type: reference
status: active
owner: prez
date: 2026-12-06
summary: The owner's checklist for the r0 phone runs that TASK-007, TASK-008, TASK-009 and TASK-011 still need, with what each step proves and what it does not.
tags: [area/mobile, area/process, phase/r0]
related: [TASK-007, TASK-008, TASK-009, TASK-011, PROG-008, FACT-030]
---

# Phone runs for r0

Four tasks are waiting for numbers from a real phone. Part A takes about ten minutes per
phone and needs no app build. Part B runs the native shell on a phone and needs Xcode or
Android Studio. Do Part A first.

Best results come from one mid-range Android phone, because the budgets are set for one
(REQ-006), plus an iPhone. Any phone helps.

## Part A: the phone run in the browser (TASK-008, TASK-009, TASK-011)

What it measures, in one page: signing, verifying and reducing 10,000 events against
the 5 s budget on one core and on all of them (TASK-026), and the property tests
TEST-001 to TEST-003 (TASK-008); local storage of 10,000 events, the storage quota
and whether the browser grants persistent storage (TASK-009); matching 200 Calls
against 2,000 members against the 1 s budget (TASK-011).
An address typed without https:// is redirected to it.

1. Put the Mac and the phone on the same Wi-Fi network.
2. On the Mac, in the repository folder, run:
   `pnpm --filter @gallants/keep run phone:serve`
   It prints one or more lines starting with "Open on the phone". Leave it running.
3. On the phone, type that address into the browser exactly as printed.
4. The browser warns that the connection is not private. That is expected: the Mac
   made its own certificate for this run.
   - iPhone Safari: tap "Show Details", then "visit this website", then "Visit Website".
   - Android Chrome: tap "Advanced", then "Proceed to …".
5. Keep the screen on and the browser in front until the page says "Done". This takes
   one to five minutes. If the phone asks whether the site may store data, answer
   "Allow" and write down that it asked.
6. On the Mac a line "PHONE_RESULT saved" appears. The result is in
   `docs/evidence/phones/`.
7. Repeat steps 3 to 6 in every other browser on the phone you want measured, for
   example Firefox or Samsung Internet on Android.
8. Stop the Mac side with Ctrl-C and tell the agent: "phone results are in", with the
   phone's model and, if it asked about storage, which browsers asked.

If a step on the page says FAILED, the run still sends what it has; tell the agent.

Not covered by Part A: whether the browser later deletes the data (eviction), which
needs days of the phone being used normally; anything about the installed app; the
web view, which TASK-008 also needs (Part B). The certificate warning may change how a
browser treats the page; a later run on the Keep's real domain removes it.

## Part B: the native shell on a phone (TASK-007)

Proves on a real device what PROG-008 proved on simulators: the same web bundle runs,
the key store keeps a value across reinstalls, and SQLite counts launches.

Build the bundle with the self-check first, on the Mac:

1. `cd apps/web && VITE_SHELL_SELFCHECK=1 pnpm run build`
2. `cd ../mobile && pnpm exec cap sync`

Android (USB cable; on the phone turn on Developer options and USB debugging):

3. `export JAVA_HOME=/opt/homebrew/opt/openjdk@21`
4. `pnpm exec cap run android` and choose the phone.
5. In a second terminal: `adb logcat | grep exp002`. Open the app, close it, open it
   again. Copy the lines into `docs/evidence/exp-002/android-device-selfcheck.log`.

iPhone (USB cable; a free Apple ID is enough for your own phone):

3. `pnpm exec cap open ios`. In Xcode select the App target, Signing & Capabilities,
   choose your Team, and pick the iPhone as the run destination.
4. Press Run. On the iPhone, trust the developer in Settings, General, VPN & Device
   Management if asked.
5. In Xcode's console filter for `exp002`. Open the app twice. Copy the lines into
   `docs/evidence/exp-002/ios-device-selfcheck.log`.

Not covered by Part B: push wake-up, which needs Apple signing for push and a Firebase
project; the iOS background tick, which runs only when iOS decides, so leave the app
installed for a day; cold start and scroll measurements for REQ-142; the protocol
timing inside the app's web view, which the self-check does not run yet.

Debug builds log plugin arguments (PROG-008). The self-check stores only a random test
value, but do not use a debug build with real data.
