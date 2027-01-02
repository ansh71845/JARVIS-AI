# Architecture overview

J.A.R.V.I.S. Mark VII is a client-side web application with a Capacitor Android wrapper and a Progressive Web App service worker. The current build provides local workspace features, voice controls, entertainment, device handoff, and explicitly user-initiated non-AI lookups. External generative-AI providers are disabled.

## Runtime layers

1. **Web interface — `www/index.html`** defines the application shell, startup Access Desk, panels, dialogs, interactive exosuit canvas, and controls.
2. **Frontend logic — `www/app.js`** coordinates the interface, account workspace lifecycle, local command handling, voice paths, entertainment, manual location, weather, and external-app handoff.
3. **Workspace vault — `www/app.js` and Android `SecureStoragePlugin.java`** encrypt local workspace records and session credentials before persistence.
4. **Account identity — Supabase Auth** verifies account sessions and isolates account workspaces. Workspace records are not stored in Supabase.
5. **Disabled provider endpoints — `api/gemini.mjs` and `supabase/functions/jarvis-gemini/index.ts`** return HTTP 410 and do not contact an upstream model provider.
6. **PWA — `www/manifest.json` and `www/sw.js`** provide install metadata, versioned app-shell caching, cache cleanup, and an offline fallback.
7. **Android wrapper — `capacitor.config.json` and `android-template/`** package the web experience. Java native plugins provide app-launch, external-intent, speech, and encrypted-storage methods.
8. **Validation — `tests/` and `.github/workflows/build-android-apk.yml`** cover deterministic tests, security scans, static checks, Capacitor sync, debug APK compilation, and artifact upload.

## Startup and workspace lifecycle

- The application opens the Access Desk on startup. The user can sign in or continue in the separate guest workspace.
- The guest namespace is `guest`. Account namespaces are `user_<Supabase user id>` and are opened only after Supabase returns a valid session containing a user ID.
- Sign-out and account switching flush queued writes, lock the active namespace, clear in-memory workspace and chat content, clear contact/command-history state, and then open the separate guest namespace.
- Legacy workspace records, manually selected location, and command history are migrated to the guest namespace. Plaintext source keys are removed only after the encrypted guest write succeeds.
- Old experimental provider-key fields are discarded by workspace normalization and purged from the encrypted record when encountered.
- Account and guest workspaces are local to each device/browser profile. They do not sync between devices and are not backed up to a server.

## Encryption and storage boundaries

- **Android:** workspace records and the rotating Supabase refresh token are encrypted with AES-GCM in app-private storage. The key is non-exportable and managed by Android Keystore. Android backup is disabled for the app.
- **Web/PWA:** workspace records and the refresh token are encrypted with AES-GCM. Each namespace uses a non-extractable WebCrypto key persisted in IndexedDB; ciphertext is stored in local storage.
- **Access tokens and live chat transcript:** held in memory. Chat transcript content is removed from the screen when the workspace locks.
- **Backups:** explicit workspace backup exports use PBKDF2-SHA256 to derive an AES-GCM key. The passphrase is not sent to a server. Legacy plaintext JSON imports require explicit warning confirmation.
- **Standalone HTML downloads:** clone the current document only after clearing live messages, notes, contacts, memories, tasks, account fields, location labels, and other personal DOM content.
- **Threat-model limit:** encryption at rest does not protect against malicious JavaScript running on the same origin, an unlocked or compromised device, or someone operating an active app session. A lost local key can make the corresponding workspace unrecoverable.

## External service boundary

- External generative-AI requests are not enabled. No provider API keys are accepted by the Access Desk, stored in the workspace, or sent to a model endpoint.
- The legacy Vercel and Supabase Gemini endpoints fail closed with HTTP 410 and do not read provider secrets or contact Google.
- Search terms are sent to DuckDuckGo or Wikipedia only when the user explicitly initiates a non-AI search.
- Public IP lookup contacts ipify only after user action and confirmation.
- The quick transfer test sends traffic to Cloudflare after confirmation.
- A GPS fix is requested only after a user action and permission. Coordinates are sent to disclosed reverse-geocoding and weather providers and are kept in memory for that session.
- A manually selected city and its coordinates are stored in the active encrypted workspace.

## Interaction and accessibility

- Buttons use immediate pointer feedback, a brief motion response, and optional synthesized sound effects.
- The sound-effects toggle controls the audio response. Reduced-motion settings suppress the animated bounce/sweep.
- The exosuit is drawn locally on canvas. Its core pulse responds to pointer and keyboard activation; it does not load remote stock imagery.
- The entertainment area contains local interface mini-games and sound controls. These do not connect to physical hardware.

## Release boundary

The current security work is in [Draft PR #3](https://github.com/ansh71845/JARVIS-AI/pull/3), based on `integration/jarvis-mark-vii-snapshot`. It must remain draft until code review and real-device tests are complete. No merge, production deployment, database migration, APK distribution, or public release is authorized by this PR.
