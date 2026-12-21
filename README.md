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

The project is actively being hardened. The current engineering work is tracked in [Pull Request #1](https://github.com/ansh71845/JARVIS-AI/pull/1). The PR is intentionally kept in draft while physical-device checks and the remaining security review are completed.

## Visual direction

<p align="center"><img src="assets/jarvis-interface-concept.svg" alt="J.A.R.V.I.S. mobile interface concept illustration" width="72%" /></p>

The interface direction uses a dark graphite base, restrained cyan highlights, amber accents, clear technical typography, and compact controls. Consult the live preview for the actual current interface.

## Current capabilities

| Area | What is implemented | Important limitation |
|---|---|---|
| AI assistant | Gemini-powered chat through a Vercel server function | The API key is a server-side Secret. The app is not authenticated; add per-user quotas before public multi-user use. |
| Voice | Browser voice input where supported, plus Android text-to-speech through the native bridge | Recognition and playback vary by browser and device. |
| Workspace | Local tasks, notes, calendar entries, saved memories, and macros | Data is stored in browser/app storage and is not encrypted by this app. |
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
cp android-template/src/main/java/com/stark/jarvis/os/NativeAssistantPlugin.java android/app/src/main/java/com/stark/jarvis/os/
npx cap sync android
cd android
./gradlew assembleDebug
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

The generated APK is a **debug build**, not a Play Store release-signed package. See [README_ANDROID_INSTALL.md](README_ANDROID_INSTALL.md).

## Build and preview links

- [GitHub Actions workflow](.github/workflows/build-android-apk.yml)
- [Latest successful Android build #81](https://github.com/ansh71845/JARVIS-AI/actions/runs/46226821390)
- [Current Vercel audit preview](https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app)
- [Draft engineering PR #1](https://github.com/ansh71845/JARVIS-AI/pull/1)

Build #81 passed on commit `dc392e7a522b6124a54556b4f350ece3300fffa7`. It verified JavaScript syntax, Gemini and network-diagnostics tests, the fail-closed missing-secret test, the repository secret/CV scan, static HTML IDs, canvas references, Capacitor sync, Android debug APK compilation, and artifact upload. The artifact is named `JARVIS-Mark-VII-Android-APK` (4,159,010 bytes).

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
- Add authenticated sessions, per-user quotas, and abuse monitoring before public multi-user distribution of the shared Gemini backend.
- Continue splitting the large frontend file into smaller testable modules.

**Release policy:** The current hardening PR remains a draft. A passing CI build is not a substitute for real-device testing or a complete security review.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request. Report security concerns through the route described in [SECURITY.md](SECURITY.md), where available.

<p align="center"><strong>Build with purpose. Ship with evidence. Improve continuously.</strong></p>


## Gemini server configuration

Set GEMINI_API_KEY as a Secret in Vercel Project Settings → Environment Variables, scoped to Preview while testing. Redeploy after saving the Secret. The browser does not accept or store the provider key. For local Vercel development, copy .env.example to .env.local and set a private test key there; never commit .env.local. See [Gemini setup and limits](docs/GEMINI_SETUP.md).

Only the submitted question and up to four recent text turns are sent to the Gemini server function. Selected files, CVs, notes, contacts, and workspace records are not attached automatically. The current app has no sign-in or per-user quota system, so do not expose a shared Gemini backend to unrestricted public traffic.


**Release boundary:** The audit preview contains the new Gemini function. The production domain still serves the unchanged `main` branch and currently does not expose `/api/gemini`. The Android app targets the production API domain, so Gemini inside the APK must not be considered tested or available until the server function is promoted and the Production `GEMINI_API_KEY` Secret is configured. The PR remains draft; do not treat the preview as production.
<img width="1147" height="860" alt="d8667af2c90cbe824d7accb7fb0bc348a81b4d6677561e1d5b593dbc90959d2b" src="https://github.com/user-attachments/assets/f9137b25-4509-419d-88b0-7bb8d4879b84" />


## Android credential storage

On Android, J.A.R.V.I.S. stores the Supabase refresh token using an AES-GCM encrypted app-private store. The encryption key is non-exportable and managed by Android Keystore. The app migrates the legacy WebView local-storage refresh token into this store on first launch after upgrade. Web/PWA builds continue to use browser local storage; workspace records are not yet encrypted at rest. This protects the Android refresh token at rest, not data while the app is unlocked or compromised.
