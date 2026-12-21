# Architecture overview

J.A.R.V.I.S. Mark VII is a client-side web application with a Capacitor Android wrapper and a Progressive Web App service worker. Gemini generation is routed through a Vercel server function. Supabase Auth verifies account sessions and the quota service enforces per-account usage limits.

## Runtime layers

1. **Web interface — `www/index.html`** defines the primary application shell, panels, dialogs, and controls.
2. **Frontend logic — `www/app.js`** coordinates the interface, workspace lifecycle, assistant interactions, voice paths, manual location, weather, and external-app handoff.
3. **Workspace vault — `www/app.js` and Android `SecureStoragePlugin.java`** encrypt local workspace records and session credentials before persistence.
4. **Gemini API — `api/gemini.mjs`** validates the request origin, bearer token, prompt shape, and bounded conversation history before forwarding the user-submitted text to Google Gemini.
5. **Supabase — Auth and Edge Functions** provide account identity, quota enforcement, and authenticated account deletion. Workspace records are not stored in Supabase.
6. **PWA — `www/manifest.json` and `www/sw.js`** provide install metadata, versioned app-shell caching, cache cleanup, and an offline fallback.
7. **Android wrapper — `capacitor.config.json` and `android-template/`** package the web experience. Java native plugins provide app-launch, external-intent, speech, and encrypted-storage methods.
8. **Validation — `tests/` and `.github/workflows/build-android-apk.yml`** cover deterministic tests, security scans, static checks, Capacitor sync, debug APK compilation, and artifact upload.

## Workspace lifecycle

- The application starts with an empty, locked workspace. It does not synchronously load the old shared plaintext workspace before authentication.
- The guest namespace is `guest`. Account namespaces are `user_<Supabase user id>` and are opened only after Supabase returns a valid session containing a user ID.
- Sign-out and account switching flush queued writes, lock the active namespace, clear in-memory workspace and chat content, clear contact/command-history state, and then open the separate guest namespace.
- Legacy workspace records, manually selected location, and command history are migrated to the guest namespace. Plaintext source keys are removed only after the encrypted guest write succeeds.
- Account and guest workspaces are local to each device/browser profile. They do not sync between devices and are not backed up to a server.

## Encryption and storage boundaries

- **Android:** workspace records and the rotating Supabase refresh token are encrypted with AES-GCM in app-private storage. The key is non-exportable and managed by Android Keystore. Android backup is disabled for the app.
- **Web/PWA:** workspace records and the refresh token are encrypted with AES-GCM. Each namespace uses a non-extractable WebCrypto key persisted in IndexedDB; ciphertext is stored in local storage.
- **Access tokens and Gemini conversation history:** held in memory. Chat transcript content is removed from the screen when the workspace locks.
- **Backups:** explicit workspace backup exports use PBKDF2-SHA256 (310,000 iterations) to derive an AES-GCM key. The passphrase is not sent to a server. Legacy plaintext JSON imports require explicit warning confirmation.
- **Standalone HTML downloads:** clone the current document only after clearing live messages, notes, contacts, memories, tasks, account fields, location labels, and other personal DOM content.
- **Threat-model limit:** encryption at rest does not protect against malicious JavaScript running on the same origin, an unlocked or compromised device, or someone operating an active app session. A lost local key can make the corresponding workspace unrecoverable.

## Gemini request boundary

The browser sends only the submitted question and up to eight recent text turns to `/api/gemini`, with a Supabase bearer token. Workspace notes, contacts, files, memories, saved location, and command history are not attached automatically. The Vercel function validates the user session and request, reads the provider key from server environment only, and forwards the submitted prompt/context to Google Gemini. The server does not intentionally log prompts, conversation text, passwords, or bearer tokens.

The Gemini provider receives the prompt and bounded conversation history the user submits. Do not enter passwords, API keys, or highly sensitive information into chat.

## Location and external services

- Public IP lookup contacts ipify only after user action and confirmation.
- The quick transfer test sends traffic to Cloudflare after confirmation.
- A GPS fix is requested only after a user action and permission. Coordinates are sent to disclosed reverse-geocoding and weather providers and are kept in memory for that session.
- A manually selected city and its coordinates are stored in the active encrypted workspace.

## Release boundary

The current security work is in [Draft PR #3](https://github.com/ansh71845/JARVIS-AI/pull/3), based on `integration/jarvis-mark-vii-snapshot`. It must remain draft until code review and real-device tests are complete. No merge, production deployment, database migration, APK distribution, or public release is authorized by this PR.
