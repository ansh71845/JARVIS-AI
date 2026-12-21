# J.A.R.V.I.S. Mark VII

<p align="center"><img src="assets/jarvis-mark-vii-concept.svg" alt="J.A.R.V.I.S. Mark VII concept artwork: a cyan and amber reactor-inspired command centre" width="100%" /></p>
<p align="center"><strong>A personal AI assistant and productivity command centre for web and Android.</strong></p>
<p align="center">
<a href="https://github.com/ansh71845/JARVIS-AI/actions/workflows/build-android-apk.yml"><img alt="Android build workflow" src="https://github.com/ansh71845/JARVIS-AI/actions/workflows/build-android-apk.yml/badge.svg?branch=audit/jarvis-mark-vii-hardening" /></a>
<a href="https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app">Open current preview</a> · <a href="README_ANDROID_INSTALL.md">Android installation guide</a> · <a href="www/privacy.html">Privacy policy</a>
</p>

> **Visual note:** Images in this README are concept illustrations for the J.A.R.V.I.S. visual direction, not screenshots of the running application.

## Overview

J.A.R.V.I.S. Mark VII is a client-side assistant interface that brings AI chat, voice interaction, personal workspace tools, device handoff, and live information into one application. The web experience is packaged for Android with Capacitor and can also run as a Progressive Web App.

The project is actively being hardened. The current engineering work is tracked in [Draft Pull Request #3](https://github.com/ansh71845/JARVIS-AI/pull/3). It remains unmerged while physical-device checks and the remaining security review are completed.

## Visual direction

<p align="center"><img src="assets/jarvis-interface-concept.svg" alt="J.A.R.V.I.S. mobile interface concept illustration" width="72%" /></p>

The interface direction uses a dark graphite base, restrained cyan highlights, amber accents, clear technical typography, and compact controls. Consult the live preview for the actual current interface.

## Current capabilities

| Area | What is implemented | Important limitation |
|---|---|---|
| AI assistant | Gemini-powered chat through a Vercel server function, protected by Supabase Auth bearer-token verification and per-account quota enforcement | The submitted question and up to eight recent text turns are forwarded to Google Gemini. Workspace records are not attached automatically. |
| Voice | Browser voice input where supported, plus Android text-to-speech through the native bridge | Recognition and playback vary by browser and device. |
| Workspace | Separate guest and account workspaces for tasks, notes, calendar entries, saved memories, contacts, macros, command history, and manually selected location | Records are encrypted at rest with Android Keystore-backed AES-GCM on Android and WebCrypto AES-GCM with a non-extractable IndexedDB key on supported web/PWA browsers. Local workspaces do not sync across devices. |
| Android handoff | Native app-launch and phone-dialer handoff paths | Test installed-app resolution on the target Android device. |
| Network diagnostics | User-triggered public IP lookup and quick upload/download measurement | Public IP lookup contacts ipify; the quick test transfers about 1 MiB down and 256 KiB up through Cloudflare. |
| Location | Manual city selection and GPS only after an explicit user request and permission | GPS coordinates are sent to the disclosed geocoding/weather providers. |
| Weather | Current conditions and short daily forecasts from Open-Meteo | Requires a selected city or an approved GPS fix and an internet connection. |
| PWA | Service-worker app-shell caching and offline fallback | Offline mode does not make third-party AI, weather, search, or network tests available. |
| Code runner | Disposable Web Worker with a time limit and reduced application context | This is not a hardened security boundary for untrusted code. |

### Network and privacy behaviour

- Public IP lookup is off by default and requires an explicit action and confirmation.
- J.A.R.V.I.S. does not attempt WebRTC-based private/LAN IP discovery.
- Upload/download results are measured estimates, not guaranteed line-rate measurements, and are not persisted by the app.
- GPS is not requested automatically on page load. A denied or unavailable GPS request is shown as a failure, not a guessed location.
- The privacy policy lists third-party providers and the information sent to them.
- Sign-out clears the active workspace from memory and removes account-scoped chat history from the screen.
- Workspace backup exports are passphrase-encrypted with PBKDF2-SHA256 and AES-GCM. Legacy plaintext backup imports require explicit warning confirmation.
- Standalone HTML exports clear live personal content before generating a file.
- Encryption at rest does not protect against malicious same-origin JavaScript, an unlocked/compromised device, or a user who can operate the active app session.

Read [Privacy Policy](www/privacy.html) and [Terms](www/terms.html) before enabling network, AI, or location features.

## Technology

- **Web:** HTML, CSS, and JavaScript
- **Android:** Capacitor 6 with a small Java native bridge
- **PWA:** Web App Manifest and Service Worker
- **AI:** Optional Google Gemini API integration
- **Information services:** Open-Meteo, OpenStreetMap Nominatim, BigDataCloud, and ipify
- **Transfer test:** Cloudflare speed-test endpoints
- **Automation:** GitHub Actions for validation and Android debug APK builds
- **Preview hosting:** Vercel

## Run locally

### Requirements

- Node.js 20 or newer
- JDK 17 for the Android build
- Android SDK and platform tools for local APK compilation

### Web/PWA preview

```bash
git clone https://github.com/ansh71845/JARVIS-AI.git
cd JARVIS-AI
npm install
```

Serve the `www/` directory through localhost or HTTPS. Open `www/index.html` through a local server rather than relying on a `file://` URL. Browser microphone and geolocation features require browser support and a secure context.

### Build an Android debug APK

From a clean checkout:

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

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

The generated APK is a **debug build**, not a Play Store release-signed package. See [README_ANDROID_INSTALL.md](README_ANDROID_INSTALL.md).

## Build and preview links

- [GitHub Actions workflow](.github/workflows/build-android-apk.yml)
- [Draft engineering PR #3](https://github.com/ansh71845/JARVIS-AI/pull/3)

The PR remains draft. Its latest CI run is tracked in GitHub Actions; passing automated tests and a debug APK build do not replace on-device validation. No production deployment or public release is authorized by this PR.

## Repository map

```text
www/
  index.html                 Application interface
  app.js                     Frontend application logic
  network-diagnostics.js     Public IP and transfer diagnostics
  sw.js                      PWA caching and offline fallback
  privacy.html               Privacy policy
  terms.html                 Terms and limitations
android-template/
  AndroidManifest.xml        Android permissions and package visibility
  src/main/java/...          Native Android bridge
.github/workflows/
  build-android-apk.yml      Validation and Android APK workflow
tests/
  network-diagnostics.test.cjs
assets/
  jarvis-mark-vii-concept.svg
  jarvis-interface-concept.svg
docs/
  ARCHITECTURE.md
  VALIDATION.md
```

## Roadmap and release gates

- Complete the control-by-control interaction and accessibility audit.
- Test GPS permission grant/denial, native app launch, speech, and lifecycle behaviour on a physical Android device.
- Test public IP lookup and upload/download measurement on mobile data and Wi-Fi, including offline and timeout cases.
- Complete offline first-load and service-worker upgrade testing on an installed PWA.
- Complete a real-device test of Android Keystore storage, account switching, sign-out, and legacy data migration.
- Design end-to-end encrypted cloud sync if account workspaces must appear on multiple devices; current encrypted workspaces are local-only.
- Complete a CSP and third-party script audit before enforcing a restrictive Content Security Policy.
- Continue splitting the large frontend file into smaller testable modules.

**Release policy:** The current hardening PR remains a draft. A passing CI build is not a substitute for real-device testing or a complete security review.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Report security concerns through the route described in [SECURITY.md](SECURITY.md), where available.

<p align="center"><strong>Build with purpose. Ship with evidence. Improve continuously.</strong></p>


## Gemini server configuration

Set GEMINI_API_KEY as a Secret in Vercel Project Settings → Environment Variables, scoped to Preview while testing. Redeploy after saving the Secret. The browser does not accept or store the provider key. For local Vercel development, copy .env.example to .env.local and set a private test key there; never commit .env.local. See [Gemini setup and limits](docs/GEMINI_SETUP.md).

Only the submitted question and up to eight recent text turns are sent to the Gemini server function and forwarded to Google Gemini. Selected files, CVs, notes, contacts, and workspace records are not attached automatically. Gemini access requires a Supabase Auth session; the server validates the bearer token and enforces the configured per-account quota. Do not paste passwords, API keys, or highly sensitive information into the AI chat.


**Release boundary:** The security and workspace changes in PR #3 are draft-only. No production deployment, database migration, merge, APK distribution, or public release has been performed as part of this work. Treat any PR preview as a test environment, not production.
<img width="1147" height="860" alt="d8667af2c90cbe824d7accb7fb0bc348a81b4d6677561e1d5b593dbc90959d2b" src="https://github.com/user-attachments/assets/f9137b25-4509-419d-88b0-7bb8d4879b84" />


## Android credential storage

On Android, J.A.R.V.I.S. stores the Supabase refresh token and account/guest workspace records using AES-GCM in app-private storage with a non-exportable Android Keystore key. On supported web/PWA browsers, workspace records and the refresh token use AES-GCM with non-extractable WebCrypto keys persisted in IndexedDB; ciphertext is stored in browser local storage. Legacy plaintext workspace, location, command-history, and refresh-token data is migrated only after encrypted storage succeeds. Workspace data remains local to each device/browser profile and does not sync across devices. Encrypted backup files use a separate passphrase-derived key. These controls protect data at rest, not data while the app is unlocked, a same-origin script is compromised, or an attacker can operate the active session. The app has not yet passed a real-device migration test.
