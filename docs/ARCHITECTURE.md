# Architecture overview

J.A.R.V.I.S. Mark VII is a client-side web application with a Capacitor Android wrapper and a Progressive Web App service worker. The audit branch now includes a narrowly scoped Vercel serverless function for Gemini requests, but the repository still has no general application backend, account database, or user authentication.

## Runtime layers

1. **Web interface — `www/index.html`** defines the primary application shell, panels, dialogs, and controls.
2. **Frontend logic — `www/app.js`** coordinates the interface, local workspace state, assistant interactions, voice paths, manual location, weather, and external-app handoff.
3. **Network diagnostics — `www/network-diagnostics.js`** provides opt-in public IP lookup, Network Information API estimates, and quick transfer measurements. It deliberately does not probe private/LAN IP addresses.
4. **PWA — `www/manifest.json` and `www/sw.js`** provide install metadata, versioned app-shell caching, cache cleanup, and an offline fallback. Remote AI, weather, search, and diagnostic services still require network access.
5. **Android wrapper — `capacitor.config.json` and `android-template/`** package the web experience. The Java `NativeAssistantPlugin` provides native Android app-launch, external-intent, and text-to-speech methods. Device behaviour still requires physical-device verification.
6. **Validation — `tests/` and `.github/workflows/build-android-apk.yml`** cover deterministic diagnostics logic, syntax/static checks, Capacitor sync, debug APK compilation, and artifact upload.

## Data boundaries

- Workspace items are stored in browser/app local storage. This is not an encrypted vault.
- Gemini requests use `api/gemini.mjs`. The provider key is read only from the Vercel server environment; there is no browser-side key field or direct browser-to-Google request. The current app still has no user authentication or per-user quota system.
- Public IP lookup contacts ipify only after user action and confirmation.
- The quick transfer test sends about 1 MiB down and 256 KiB up through Cloudflare after confirmation.
- A GPS fix is requested only after a user action and permission. Coordinates are sent to disclosed reverse-geocoding and weather providers.
- Manual city selection can be stored locally; a GPS fix is session-only in the current implementation.

## Design principles

- Report measured results as measurements and browser-provided values as estimates.
- Never display fabricated location, speed, battery, weather, delivery, or integration states.
- Request sensitive permissions only in response to a clear user action.
- Make provider data transfers and limitations visible.
- Keep the default branch stable until the draft engineering PR passes review and device testing.


## Gemini request boundary

The browser calls GET /api/gemini for non-secret service status and POST /api/gemini for text generation. The Vercel function reads GEMINI_API_KEY from server environment only, validates the allowed Origin, request size, prompt length, message roles, and bounded history, then forwards the request to the fixed Google Gemini endpoint. The provider key is never included in browser JavaScript, HTML, response JSON, query parameters, cookies, or repository configuration. Preview-session cookies are sent only to the same-origin Vercel endpoint when needed for preview protection; they are not forwarded to Google. Cross-origin Android API calls omit cookies. Prompts and provider errors are not written to application logs; responses are normalized into safe error codes. Temporary 5xx/network errors receive at most one retry. Quota/rate-limit responses are returned without retry storms.

Conversation history is an in-memory client array with a small fixed limit. It is not written to local storage and does not include workspace notes, contacts, files, CVs, or clipboard data. The user can clear this context from the Gemini status panel or command-feed clear action.

Origin allowlists and Vercel Firewall are abuse-reduction controls, not authentication. Because the current app has no user login, a public endpoint may still be abused to consume shared project quota. Add authenticated sessions and per-user quotas before unrestricted multi-user distribution. Local file inspection remains client-only and is not uploaded by the Gemini route.
