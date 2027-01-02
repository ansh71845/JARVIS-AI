# Security policy and current security posture

**Project:** J.A.R.V.I.S. Mark VII  
**Reviewed branch:** `integration/jarvis-mark-vii-snapshot`  
**Reviewed commit:** `e01a8905487541cf4a49dfca9940a8a458deb7eb`  
**Status:** Public beta prerelease for testing only. Not approved as a stable public release.

## Current controls

- External generative-AI providers are disabled in this build. The app does not accept provider API keys or send prompts to a generative-AI provider.
- The legacy Vercel `/api/gemini` route and Supabase `jarvis-gemini` Edge Function return HTTP 410 (`AI_PROVIDER_DISABLED`) and do not contact an upstream provider.
- The J.A.R.V.I.S. sign-in is for account identity and access to an account-isolated local workspace. It is not an external AI-provider credential.
- Guest and account workspaces use separate namespaces. An account workspace is opened only after Supabase verifies the signed-in user identity.
- Android workspace data uses AES-GCM with a non-exportable Android Keystore key. Web/PWA workspace data uses AES-GCM with a non-extractable WebCrypto key held in IndexedDB.
- Refresh-token persistence is encrypted on supported platforms. The app clears the active in-memory account workspace when signing out; encrypted local workspace records are not automatically erased by sign-out.
- Android cleartext traffic and WebView debugging are disabled in the checked-in Capacitor configuration.
- The service worker uses versioned caches, removes obsolete caches, restricts runtime caching to same-origin app resources, and excludes API routes.
- The arithmetic utility uses a bounded expression parser rather than evaluating arbitrary JavaScript.
- The JavaScript utility runs in a disposable Web Worker with a time limit. This is not a hardened sandbox for hostile code.

## Important limitations and release blockers

- Encryption at rest does not protect data from malicious same-origin JavaScript, XSS, a compromised device, malware with sufficient privileges, or someone using an already-unlocked app session.
- Android Keystore hardware-backed protection is device-dependent and is not asserted for every device.
- WebCrypto/IndexedDB availability and key persistence vary by browser. Clearing site data or losing the key may make encrypted data unrecoverable.
- Workspaces are device-local. Cross-device synchronization and server-side workspace backup are not implemented.
- Signing out locks and clears the active workspace from the app session, but does not erase the encrypted local workspace records. Account deletion does not automatically erase local workspace data or information retained by external providers.
- Supabase access JWTs already issued may remain valid until expiry even after refresh-token revocation. Do not describe refresh-token revocation as instant access-token revocation.
- User-initiated non-AI lookups send the requested search term to the selected external search provider. Other optional integrations are described in the Privacy Policy.
- Supabase leaked-password protection was previously reported as disabled. Its current dashboard setting has not been independently verified; check it before stable release.
- The package manifest uses Capacitor CLI 8.7.1 with Capacitor Android/Core 6.x. CI currently compiles, but this cross-major combination needs compatibility review and should be resolved or formally validated before stable release.
- The Supabase Edge Function dependency graph still needs a committed Deno lockfile for fully reproducible function bundles.
- The current downloadable Android package is a debug APK, not a release-signed production package. The published GitHub release is explicitly a prerelease.
- CI tests and static scans are not a penetration test, device acceptance test, or proof that every UI control, backend setting, database policy, provider configuration, or deployment is correct.

## Reporting

Do not publish credentials, private keys, session tokens, personal data, or exploit details in public issues. Use GitHub's private vulnerability reporting flow if enabled. Include the affected commit, component, reproducible steps, and impact. Test only systems and accounts you own or are authorized to assess.
