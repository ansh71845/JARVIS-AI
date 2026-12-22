# Security policy and current security posture

**Project:** J.A.R.V.I.S. Mark VII  
**Reviewed branch:** integration/jarvis-mark-vii-snapshot  
**Reviewed commit:** 1b72c156728f8117c08b9b090b256ab10b3ade81  
**Status:** Experimental preview. Not approved for public release.

## Current controls

- Gemini requests are sent to the Vercel server function at /api/gemini. The Google API key is read from the server-side GEMINI_API_KEY environment variable and must never be placed in frontend code or the Android package.
- The Gemini endpoint verifies the Supabase access token against Supabase Auth and consumes a per-user daily quota before contacting Google. Browser Origin checks are an additional browser control, not authentication.
- The prompt and up to eight bounded recent conversation messages are sent to the server and Google Gemini when the user submits a request. Workspace files, notes, contacts, and attachments are not automatically included.
- Account workspaces are keyed by the verified Supabase user ID. Guest data is stored in a separate namespace. Switching/signing out is designed to lock and clear active account data from the page before opening the guest workspace.
- Android workspace and refresh-token values use AES-GCM with an Android Keystore key and app-private storage. Android backup is disabled. Web/PWA values use AES-GCM with a non-extractable WebCrypto key stored in IndexedDB; ciphertext is stored in browser local storage.
- Android cleartext traffic and WebView debugging are disabled in the checked-in native template. The web response policy includes CSP and standard security headers.
- The service worker caches same-origin app resources, skips API routes, and uses a short-lived one-time share handoff. Shared content is shown for review and is not automatically sent to Gemini.
- The arithmetic playground no longer evaluates arbitrary JavaScript. The supported expression parser has bounded input, token count, nesting, and numeric range.

## Important limitations

- Encryption at rest does not protect against malicious same-origin JavaScript, an XSS flaw, a compromised device, malware with sufficient privileges, or someone using an already-unlocked app session.
- Android Keystore keys are non-exportable through the app API, but hardware-backed protection is device-dependent and is not asserted here.
- WebCrypto/IndexedDB availability and key persistence vary by browser. Clearing site data or losing the key may make encrypted data unrecoverable.
- Workspaces are device-local; cross-device synchronization and server-side workspace backup are not implemented.
- Signing out does not erase local workspace data. Account deletion removes the Supabase Auth account but does not automatically erase local workspace records or data held by Google and other providers.
- The account-deletion server flow now revokes refresh-token sessions globally before deleting the Auth user. Supabase access JWTs already issued remain valid until their expiry; refresh-token revocation is not instant access-token revocation. The quota RPC's foreign key to auth.users prevents deleted-user quota consumption after deletion.
- Gemini prompt/context is processed by Google under the API project's applicable settings. Do not submit passwords, API keys, government identifiers, or confidential records.
- The Vercel endpoint has a daily per-user quota, but this is not a complete abuse-prevention system. Provider/project-level quotas and platform protections remain relevant.
- The Web Worker used by any remaining developer utility is not claimed to be a hardened sandbox for arbitrary hostile code.
- The current Android artifact is a debug APK. It is not release-signed, has not passed a physical-device acceptance test, and must not be distributed publicly.
- CI tests and static scans are not a penetration test or proof that every UI control, backend setting, database policy, provider secret, or deployment is correct.
- Supabase leaked-password protection was previously observed disabled and must be enabled in the Supabase Auth dashboard before release.
- The package manifest combines Capacitor CLI 8.7.1 with Capacitor Android/Core 6.x. CI compiles, but this cross-major combination remains a compatibility review item and a release blocker until versions are aligned or officially verified.
- The account-deletion Edge Function now pins @supabase/supabase-js to 2.121.0, and the Supabase deployment workflow pins the CLI to 2.122.1. The Deno/npm dependency graph still needs a committed lockfile for fully reproducible Edge Function bundles.
- A generated package-lock.json was produced by CI but is not yet committed. Builds currently regenerate dependencies with npm install; reproducible npm ci builds remain a release blocker.

## Reporting

Do not publish credentials, private keys, session tokens, personal data, or exploit details in public issues. Use GitHub's private vulnerability reporting flow if enabled. Include the affected commit, component, reproducible steps, and impact. Test only systems and accounts you own or are authorized to assess.
