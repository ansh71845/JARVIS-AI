# J.A.R.V.I.S. Mark VII — Android installation and build guide

This guide covers the current Capacitor Android workflow. The generated APK is a **debug build for testing**, not a Play Store release.

## Option A — Download the GitHub Actions APK

1. Open the [J.A.R.V.I.S. Android APK workflow](https://github.com/ansh71845/JARVIS-AI/actions/workflows/build-android-apk.yml).
2. Select a successful run for branch `integration/jarvis-mark-vii-snapshot`, which carries the current changes in [Draft PR #3](https://github.com/ansh71845/JARVIS-AI/pull/3).
3. Confirm the run completed successfully. Do not use an artifact from a failed, cancelled, or older run.
4. Open the run's **Artifacts** section and download `JARVIS-Mark-VII-Android-APK`.
5. Extract the ZIP and locate `app-debug.apk`.
6. Transfer the APK to the Android device and install it. Android may ask you to allow installation from the app used to open the APK. Grant that permission only to the trusted app you used for this install, then revoke it when finished if it is no longer needed.

Do not treat a passing CI build as proof that account migration, encryption, or Gemini works on a physical phone. Those still require device testing.

## Option B — Build locally

### Requirements

- Node.js 20 or newer
- JDK 17
- Android SDK with the platform/build tools required by the Capacitor Android project
- Android Studio is optional for command-line compilation, but useful for inspecting and debugging the native project

### Commands

Run from the repository root:

```bash
npm install
npx cap add android
cp android-template/AndroidManifest.xml android/app/src/main/AndroidManifest.xml
mkdir -p android/app/src/main/java/com/stark/jarvis/os
cp android-template/src/main/java/com/stark/jarvis/os/*.java android/app/src/main/java/com/stark/jarvis/os/
npx cap sync android
cd android
./gradlew assembleDebug
```

The APK is generated at `android/app/build/outputs/apk/debug/app-debug.apk`. On Windows, use PowerShell's `Copy-Item` and create the destination directory before copying the manifest and Java sources.

## Option C — Use the web/PWA preview

Use the Vercel preview associated with [Draft PR #3](https://github.com/ansh71845/JARVIS-AI/pull/3). A preview is a test environment, not production.

For local development, serve the `www/` directory over localhost or HTTPS. Browser permissions such as microphone and geolocation depend on the browser and secure-context requirements. Some native Android actions are available only inside the Capacitor APK.

## First-run checks

- Test sign-in and sign-out with a test account. Confirm the account workspace opens only after Supabase returns a verified user identity.
- Test account switching. Confirm the previous workspace, chat transcript, contact directory, command history, notes, and location display are cleared before the next workspace opens.
- Test migration from an older build with existing workspace data. Confirm legacy data is migrated into the separate guest workspace and the plaintext source is removed only after encrypted storage succeeds.
- Test Android Keystore storage and restore on a physical device. Verify that missing or corrupted secure storage fails closed and does not overwrite the previous encrypted copy.
- Test web/PWA storage in a supported browser. Confirm encrypted workspace records and refresh-token ciphertext are stored separately from the non-extractable IndexedDB key.
- Test encrypted backup export/import, including wrong passphrase, and verify that legacy plaintext imports show a warning.
- Test voice input and speech output separately. Browser speech recognition support differs by device.
- Test app launch with an installed app and with an app that is not installed.
- Test GPS only after choosing **Request GPS** and reviewing the location disclosure.
- Use the network panel's public IP and speed-test controls only after reviewing the provider/data-transfer confirmation.
- Verify offline launch and online update after the PWA service worker has been installed.

## Privacy and security notes

- Account workspaces are namespaced by Supabase account ID; guest data is stored separately and is never automatically assigned to the first account that signs in.
- Android workspace records and refresh tokens use AES-GCM with an Android Keystore-backed key. Supported web/PWA builds use AES-GCM with a non-extractable WebCrypto key persisted in IndexedDB. The ciphertext is stored locally.
- Local workspaces do **not** sync across devices. Losing the device/browser encryption key can make local data unrecoverable.
- Encryption at rest does not protect data while the app is unlocked, against malicious same-origin JavaScript, or on a compromised device.
- Workspace backup exports are encrypted with a passphrase-derived AES-GCM key. The passphrase is processed locally and is not sent to a server. Keep it separate; it cannot be recovered.
- Standalone HTML exports clear live messages, notes, contacts, memories, tasks, account fields, and location labels before creating the file.
- Gemini requires a Supabase Auth session. The submitted question and up to eight recent text turns are sent to the J.A.R.V.I.S. server and forwarded to Google Gemini. Workspace notes, contacts, files, and memories are not attached automatically. Do not paste passwords, API keys, or highly sensitive information into chat.
- GPS coordinates are sent to disclosed geocoding and weather providers after a user-approved GPS request. A GPS fix is session-only; manually selected location is stored in the encrypted workspace.
- The debug APK is for testing. Do not treat it as a signed production release.
- PR #3 remains draft. No production deployment, database migration, merge, APK distribution, or public release is authorized by that PR.

Read the [Privacy Policy](www/privacy.html), [Terms](www/terms.html), and [Security Notes](SECURITY.md) before distributing builds.
