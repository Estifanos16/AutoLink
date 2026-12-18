# AutoLink — EAS Build & OTA Update Guide

This guide covers building the AutoLink driver app with EAS and shipping
JavaScript-only changes over the air (OTA) with EAS Update.

- Expo project: `estifanos16/autolink`
- EAS project ID: `73a2ce89-983f-4def-bfa1-9964aa47f8a2`
- Android package: `com.autolink.app`
- Runtime version policy: `appVersion` (runtime version = `expo.version` in `app.json`)

## OTA updates vs native builds

| Change type | Ship via |
| --- | --- |
| JS/TS application code, Expo Router screens, styles, bundled assets | `eas update` (OTA, no reinstall) |
| Tests, documentation, and tooling-only changes | Nothing — no-op for OTA (see §7) |
| Native dependencies, config plugins, `app.json` native fields, permissions, `android/`/`ios/` files, app version bump, CI/workflow files | `eas build` (new binary) or manual review — never automatic OTA |

An OTA update only reaches builds whose **runtime version** matches. With the
`appVersion` policy that means `expo.version` in `app.json` — bumping the app
version starts a new runtime line that existing installs will never see.

## Prerequisites

```bash
npm install -g eas-cli        # or use npx eas-cli@latest
cd mobile
eas login                   # Expo account estifanos16
eas whoami                   # verify
```

## 1. Development build (dev client)

```bash
cd mobile
eas build --profile development --platform android
```

Produces an installable debug APK with `expo-dev-client`. Install it on a
device/emulator, then run `npx expo start --dev-client` to load your local JS.
The `development` channel is linked to this profile.

## 2. Preview APK (internal testing)

```bash
eas build --profile preview --platform android
```

Produces a release-mode **APK** (`android.buildType: apk` in `eas.json`) that
can be installed directly on Android phones via the shareable build URL.
Channel: `preview`.

## 3. Production AAB (Play Store)

```bash
eas build --profile production --platform android
```

Produces a release **AAB** (`.aab`) suitable for Play Store upload.
`autoIncrement: true` + `appVersionSource: remote` manage `versionCode`
automatically on Expo's servers. Channel: `production`.

Submit to the Play Store separately (e.g. `eas submit --platform android`)
when you are ready — this is not part of the automated workflow.

## 4. How OTA updates work

- Each build profile is bound to an EAS Update **channel** (`development`,
  `preview`, `production`).
- `eas update --channel production` bundles the current JS and publishes it
  to the branch linked to that channel.
- Installed production builds check for updates on launch and download the
  newest update matching their platform, runtime version, and channel.
- Updates never change native code — they cannot add native modules.

## 5. GitHub `EXPO_TOKEN` secret (one-time manual step)

The automated OTA workflow authenticates with an Expo access token:

1. Run `eas login` locally (or use an existing Expo account).
2. Create a token: `eas token:create` (or Expo dashboard → Account → Access
   tokens). Grant it access to the `autolink` project.
3. In the GitHub repo `Estifanos16/AutoLink`: **Settings → Secrets and
   variables → Actions → New repository secret**.
4. Name: `EXPO_TOKEN`, value: the token. Never commit it.

## 6. Manual production update

```bash
cd mobile
eas update --channel production \
  --message "Production update: $(git rev-parse --short HEAD)" \
  --non-interactive
```

`--non-interactive` requires `EXPO_TOKEN` in the environment
(`export EXPO_TOKEN=...`).

## 7. What requires a new Android build

Run `node mobile/scripts/ota-compat.mjs --base <sha> --head <sha>` to check a
range, or let CI do it. The classifier uses an allowlist — only
`mobile/app/`, `mobile/src/`, and `mobile/assets/` are OTA-publishable.

**Blocked (new build required):**

- `mobile/package.json` / `package-lock.json` (dependency changes — native
  modules may be added/removed/updated)
- `mobile/app.json` / `app.config.*` (plugins, permissions, package name,
  version, runtime version, updates URL)
- `mobile/eas.json`
- `mobile/android/`, `mobile/ios/`, `mobile/plugins/` (native code/config)
- `mobile/scripts/` (the OTA guard itself — never self-modified in CI)
- **Anything else not listed as publishable** — metro/babel/jest configs,
  credentials, keystores, certificates, and unknown future paths all fail
  closed and require a new build.

**Not published on their own:** changes limited to `mobile/tests/`,
`mobile/docs/`, and tooling files (`tsconfig.json`, `eslint.config.js`,
`AGENTS.md`, etc.) are classified as no-ops — CI skips the OTA publish
rather than shipping an empty update. They can ride along with a
publishable change in the same push.

If in doubt, build a new binary — an OTA update that references a missing
native module will crash the app on launch.

### Required procedure after a native change

When you make any blocked change (native dependency, config plugin,
`app.json` native field, permission, etc.):

1. **Update the native configuration or dependency** and commit it.
2. **Bump `expo.version` in `app.json`** (e.g. `1.0.0` → `1.0.1`).
   This is mandatory, not optional: `runtimeVersion` uses the `appVersion`
   policy, so the runtime version *is* `expo.version`. Without the bump,
   the new binary shares the same runtime string as installed builds, and
   those old installs would keep receiving OTA updates built against
   native code they don't have — crashing on launch.
3. **Create a new Android build**: `eas build --profile production --platform android`.
   The new binary carries the new runtime version, so it only receives
   updates published after this point.
4. **Verify the new build** on a device (install the AAB/APK, confirm it
   launches and receives updates) **before resuming production OTA
   updates**. The workflow will skip OTA publishing for the native-change
   commit automatically; subsequent JS-only pushes publish normally once
   the new build is live.

## 8. GitHub Actions OTA automation

`.github/workflows/mobile-ota.yml` runs on every push to `main` that touches
`mobile/**` (plus the workflow file itself), and manually via
**Actions → Mobile OTA Update → Run workflow**.

Pipeline:

1. **Mobile quality checks** — `npm ci`, `npm run typecheck`,
   `npm run lint`, `npm test -- --ci` (all must pass).
2. **OTA compatibility check** — diffs the push and classifies changed
   files using the classifier from the *base* commit (so a push cannot
   weaken the guard). If native-affecting or unclassified files changed,
   the publish job is skipped and the run explains that a new Android
   build is required. The publish job also only runs on `main`, so manual
   dispatch from another branch can never reach production.
3. **Publish** — `eas update --channel production` with the commit SHA in
   the update message, authenticated via `EXPO_TOKEN`.

Concurrency is serialized (`mobile-ota-production`, no cancel) so two pushes
can't publish simultaneously. Permissions are `contents: read` only.

For manual dispatch the check compares `HEAD~1..HEAD`; if you need to
re-publish an older state, push the change or run `eas update` locally.

## 9. Recovering from a failed or bad OTA publish

- **Republish a fix**: commit the fix and push — the workflow republishes.
  Updates are cumulative; users get the newest compatible update.
- **Roll back**: `eas update:republish` or publish an update from the last
  known-good commit:
  `git checkout <good-sha> -- mobile && eas update --channel production --message "Rollback" --non-interactive && git checkout -- mobile`
  (run carefully; prefer committing a revert instead).
- **Channel/branch issues**: inspect with `eas channel:list` and
  `eas branch:list`. The `production` channel is created automatically by
  the first `eas build --profile production`.
- **Update not reaching devices**: confirm the installed build's runtime
  version matches `expo.version` (`eas build:list` / device logs), and that
  the update targeted the `production` channel.
- **Bad native assumption**: if an OTA update crashes because it needs a
  native module, ship a new build — OTA cannot fix missing native code.
