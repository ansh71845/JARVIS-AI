# J.A.R.V.I.S. Mark VII — Android installation and build guide

This guide covers the current Capacitor Android workflow. The published v7.0.0-beta.1 APK is a **debug prerelease for testing**, not a release-signed Play Store build.

## Option A — Download the published GitHub Release APK

1. Open the [J.A.R.V.I.S. Mark VII v7.0.0-beta.1 release](https://github.com/ansh71845/JARVIS-AI/releases/tag/v7.0.0-beta.1).
2. Under **Assets**, download `JARVIS-Mark-VII-e01a890-debug.apk`. Use the direct [APK download link](https://github.com/ansh71845/JARVIS-AI/releases/download/v7.0.0-beta.1/JARVIS-Mark-VII-e01a890-debug.apk) if preferred.
3. Confirm the downloaded file name and size (approximately 11.1 MB).
4. Open the APK on the Android device and follow Android's installation prompt. Android may ask you to allow installation from the app used to open the APK. Grant that permission only to the trusted app used for this install, then revoke it when no longer needed.
5. Launch J.A.R.V.I.S. and follow the on-screen Access Desk options.

This is a beta debug build. Install it for testing only. Do not treat a passing CI build as proof that account migration, encryption, voice capture, or native app handoff works on a physical phone.

## Option B — Download a GitHub Actions artifact

Use this only if the published Release asset is unavailable or you need an artifact from a newer successful workflow run.

1. Open the [J.A.R.V.I.S. Android APK workflow](https://github.com/ansh71845/JARVIS-AI/actions/workflows/build-android-apk.yml).
2. Select a successful run for the intended branch and commit. The current development snapshot is tracked in [Draft PR #3](https://github.com/ansh71845/JARVIS-AI/pull/3).
3. Confirm the run completed successfully. Do not use an artifact from a failed, cancelled, or older run.
4. Open the run's **Artifacts** section and download `JARVIS-Mark-VII-Android-APK`.
5. Extract the ZIP and locate `app-debug.apk`.
6. Transfer the APK to the Android device and install it.

## Option C — Build locally

### Requirements

- Node.js 20 or newer
- JDK 17
- Android SDK with the platform/build tools required by the Capacitor Android project
- Android Studio is optional for command-line compilation, but useful for inspecting and debugging the native project

### Commands

Run from the repository root:

```bash
npm ci
npx cap add android
cp android-template/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
mkdir -p android/app/src/main/java/com/stark/jarvis/os
cp android-template/src/main/java/com/stark/jarvis/os/*.java android/app/src/main/java/com/stark/jarvis/os/
npx cap sync android
cd android
./gradlew assembleDebug
```

The APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`. On Windows, use PowerShell's `Copy-Item` and create the destination directory before copying the manifest and Java sources.

## Option D — Use the web/PWA preview

Use the Vercel preview associated with [Draft PR #3](https://github.com/ansh71845/JARVIS-AI/pull/3). A preview is a test environment, not production.

For local development, serve the `www/` directory over localhost or HTTPS. Browser permissions such as microphone and geolocation depend on the browser and secure-context requirements. Some native Android actions are available only inside the Capacitor APK.

## First-run checks

- Test sign-in and sign-out with a test account. Confirm the account workspace opens only after Supabase returns a verified user identity.
- Test account switching. Confirm the previous workspace, chat transcript, contact directory, command history, notes, and location display are cleared before the next workspace opens.
- Test migration from an older build with existing workspace data. Confirm legacy data is migrated into the separate guest workspace and the plaintext source is removed only after encrypted storage succeeds.
- Test Android Keystore storage and restore on a physical device. Verify that missing or corrupted secure storage fails closed and does not overwrite the previous encrypted copy.
- Test web/PWA storage in a supported browser. Confirm encrypted workspace records and refresh-token ciphertext are stored separately from the non-extractable IndexedDB key.
- Test encrypted backup export/import, including wrong-passphrase handling.
- Test voice capture, speech output, command routing, native app handoff, touch controls, background/foreground transitions, and offline behavior.
- External generative-AI providers are disabled in this build. Do not configure provider API keys or expect generative-AI prompts to be sent.

## Release status

The current public download is a debug prerelease. A stable release requires physical-device acceptance testing, completion of the remaining security and compatibility review, a release-signed build, and separate approval before production distribution.
