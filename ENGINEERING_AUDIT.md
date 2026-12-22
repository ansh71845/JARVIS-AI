# J.A.R.V.I.S. Mark VII — Engineering Audit

**Audit branch:** `audit/jarvis-mark-vii-hardening`  
**Baseline:** `main` at `c32302d97ba913831e646afa5a633323582c266b`  
**Scope:** Repository structure, Capacitor configuration, Android bridge, PWA service worker, and initial frontend source review.

## Confirmed repository facts
- The web application is concentrated in `www/index.html`; the PWA has `www/manifest.json` and `www/sw.js`.
- Android native source is held in `android-template/`; the GitHub Actions workflow generates/syncs a Capacitor Android project.
- The latest observed APK workflow run on the baseline commit completed successfully. This verifies build automation only, not on-device behavior.
- The native plugin exposes app launching and text-to-speech. Its `speak` method resolves when speech is queued, not when playback has completed.

## Confirmed risks / defects to address
1. **Debug and transport hardening:** baseline Capacitor config enables WebView debugging and mixed HTTP content. These should be disabled for release builds; all remote resources should use HTTPS.
2. **PWA cache lifecycle:** baseline service worker never deletes obsolete caches and can reject fetches when both network and cache miss. This branch replaces it with versioned cache cleanup, same-origin caching, and an explicit offline response.
3. **Capability honesty:** the PWA install fallback downloads a standalone HTML file; it is not an app installation. UI copy should distinguish export from installation.
4. **Native speech queue:** pending speech is replayed with `QUEUE_FLUSH`, so a multi-item queue may discard earlier items. The plugin also lacks lifecycle cleanup for TextToSpeech. Requires a focused native patch and device tests.
5. **Android permissions:** baseline manifest requests microphone, camera, and precise/coarse location. Each permission must be justified by a user-facing feature and requested at runtime only when needed.
6. **Code execution surface:** the UI advertises a JavaScript sandbox. Verify isolation, execution limits, and whether it is a genuine isolated worker/iframe before enabling untrusted input. Never use page-context `eval` for untrusted code.
7. **Large single-file frontend:** a single large HTML file increases regression risk. Avoid broad rewrites until handlers and dependencies are inventoried.

## Work completed on this branch
- Replaced the PWA service worker with cache-version cleanup, same-origin-only runtime caching, safe offline fallback, and cache population for successful basic responses.

## Required validation before release
- Run syntax checks and a clean Android CI build.
- Test offline first load, offline navigation, online update, and service-worker upgrade.
- Test Android app launch for installed and missing packages, speech queue ordering, stop speech, background/foreground transitions, and permission denial.
- Audit every interactive element against a real action; label unsupported actions honestly.
- Scan frontend and repository history for embedded API keys and secrets.
- Verify Gemini requests, rate/error handling, and user-visible failure states without exposing credentials.

## Not yet verified
No claim is made that all controls, Gemini flows, native permissions, or phone-specific behaviors have passed runtime tests. Those require full handler inspection and physical/emulated device validation.


## Follow-up changes committed
- **Gemini model:** replaced the retired `gemini-1.5-flash` endpoint with `gemini-3.8-flash`; API keys are sent in the `x-goog-api-key` header instead of the URL; added a 20-second timeout and visible API/network errors. When the user has configured Gemini, failures no longer silently switch to an unrelated provider.
- **Native speech:** fixed pending TextToSpeech queue playback so subsequent queued utterances use `QUEUE_ADD` rather than repeatedly flushing the queue.
- **Phone dialer:** removed the fabricated "connected" call transcript/timer. The action now validates the number and hands off to Android's real `tel:` dialer. Ending the JARVIS panel no longer claims to hang up a real call.
- **Biometric UI:** removed the fake PIN form and relabeled the scanner as a visual demo; it does not authenticate identity.
- **JavaScript sandbox:** moved execution into a disposable Web Worker, passed only a minimal city context, removed direct access to app functions/state, and added a two-second termination limit. This is an execution-isolation improvement, not a promise that arbitrary code is safe to run.
- **Capacitor defaults:** disabled mixed-content loading and WebView debugging in the real config and the embedded project-template copy.
- **CI:** added inline JavaScript syntax and duplicate static-ID checks before the Android build. One audit-branch build completed successfully, including those checks and APK artifact upload.

## Remaining high-priority work
- Audit the full 243-button surface and classify controls as real, local simulation, or unsupported. Some existing features (e.g. smart-home controls and visual lock) are local simulations and must not be marketed as physical-device integrations or security.
- Review the Web Dev preview iframe and template interpolation for injection risks.
- Add a secure backend/proxy if this will be distributed beyond personal use; client-side API keys are recoverable by anyone who can inspect the app.
- Complete Android device tests for the dialer handoff, TTS queue, permission prompts, lifecycle, and Web Worker support.
- Validate the newest commit's CI run before opening a PR. Do not merge this branch into `main` until the final CI run and review pass.

- **Website preview:** added an opaque-origin iframe sandbox (`sandbox="allow-scripts"`) and escaped prompt text before inserting it into generated HTML.
- **Smart-home panel:** relabeled the local state-only controls as a simulator rather than implying connected physical devices.
- **Android transport:** disabled cleartext HTTP traffic in the native manifest and its embedded template copy.

## Follow-up: startup and HTML-injection fixes (28 November 2026)
- **Confirmed startup blocker:** the performance pass removed the network sparkline canvas, but stale JavaScript still called `getContext('2d')` on the missing element. Removed the unused canvas initialization. The network throughput widget remains explicitly unavailable rather than fabricating telemetry.
- **HTML injection hardening:** escaped user-controlled WhatsApp preview text, uploaded document filenames, and timer labels before inserting them into HTML.
- **CI regression guard:** added a static check that every canvas initialized through `getElementById(...).getContext('2d')` exists in the page markup.
- **Validation status:** JavaScript/HTML ID validation passed on commit `af9a0fe`; the Android build for the later security-fix commit `03fa128` was still running at audit time. The newest workflow after the CI regression guard must complete before this pass is called green.
- **Remaining:** no physical Android runtime test, no exhaustive end-to-end verification of all 224 currently declared buttons, no Lighthouse run, and no production backend proxy for Gemini credentials. The Worker-based code runner is isolated from the page DOM and receives no API key, but it is not a hardened security boundary against all network-capable code.

## Network, privacy, and location diagnostics pass — 28 November 2026
- Added a separate, testable network diagnostics module. Public WAN IP lookup is opt-in through ipify, validated as IPv4/IPv6, not stored, and hidden again on user action. The app does not attempt WebRTC-based private/LAN IP discovery.
- Added an opt-in quick transfer test using Cloudflare's documented download/upload endpoints: about 1 MiB downloaded and 256 KiB uploaded. The app reports measured bytes and elapsed time as approximate Mbps; it does not persist results. Browser/API/CORS failures remain visible as failures.
- Added Network Information API readouts only as estimates (effective connection type, estimated downlink, and estimated RTT); unsupported browser fields remain NOT REPORTED.
- Removed the hardcoded Surat GPS fallback. Page load restores only a previously selected manual city; GPS is requested only after a button tap and an explicit disclosure. Denial, timeout, and unavailable GPS no longer report a false successful location.
- Fixed latitude/longitude hemisphere display (N/S and E/W), displays GPS accuracy where supplied, and keeps GPS coordinates session-only. Updated Open-Meteo reads for current temperature, humidity, wind, and weather code; removed static weather values that were not being fetched.
- Added Node built-in tests for address validation, throughput math, Network Information API estimates, IP-provider response validation, transfer measurement, and request failure. CI now runs the tests and syntax-checks the new module.
- Privacy disclosure covers the IP lookup provider, Cloudflare measurement traffic, location permissions, and third-party coordinate processing.

### Coordinated workstreams
1. Network engineering — public WAN lookup, real transfer measurement, and estimate labeling.
2. Geolocation engineering — consent, permission errors, manual-city restore, and coordinate formatting.
3. Privacy/security review — no background lookups, no LAN-IP probing, no persistent IP/speed results, provider disclosures.
4. Frontend/product — opt-in controls, honest status messages, and removal of unverified weather readouts.
5. QA/release — Node unit tests, source checks, GitHub Actions Android build, and explicit remaining device-test gates.

### Remaining release gates
- CI can validate syntax, deterministic logic, and Android APK compilation; it cannot confirm Android GPS permission behavior or the device's real network/CORS path.
- Run public IP lookup and the quick speed test on the target Android browser/device after deployment; verify mobile-data consent, slow-network timeout, offline state, IPv4, and IPv6 behavior.
- Continue to keep PR #1 in draft until physical-device testing, control-by-control audit, and production API-key proxy/security review are complete.
- Follow-up validation improvement: replaced the static Tomorrow/Sunday weather placeholders with two actual Open-Meteo daily forecast slots; forecasts show NOT REPORTED/UNAVAILABLE when the provider does not return the data.
- The wireframe globe now plots the selected latitude/longitude on the visible hemisphere instead of drawing a fixed Surat marker. Its callout is explicitly described in code as approximate and not a street map.
- **PWA offline shell:** added `network-diagnostics.js` to the service worker app-shell precache and bumped the cache version so existing installs fetch the new module before offline startup.

## Re-audit update — 22 December 2026

**Reviewed integration baseline:** 1b72c156728f8117c08b9b090b256ab10b3ade81. Subsequent commits on the same integration branch remove the unused Android camera permission, add a regression test for that permission, and correct the stale SECURITY.md claims.

### CI evidence at the reviewed baseline
- Security workflow: 103 tests passed, 0 failed; static scan passed across 66 tracked paths.
- Android workflow: npm audit reported 0 vulnerabilities at the configured high-severity threshold; Capacitor sync and Gradle debug APK build passed; APK artifact upload passed.
- Downloaded APK SHA-256: 0dea333289985f83caec909d5be0131cfc56d0b39e701ac1c746ef8088d29978. This is an artifact integrity check, not proof of correct runtime behavior.

### Confirmed follow-up findings
- The Android manifest requested CAMERA despite no confirmed camera feature. This unused permission was removed and a regression assertion was added.
- SECURITY.md incorrectly described the app as unauthenticated and plaintext-only. It now describes verified Supabase sessions, separate account/guest vault namespaces, Android Keystore and WebCrypto encryption, and explicit threat-model limitations.
- Capacitor CLI is 8.7.1 while Capacitor Android/Core remain 6.x. The build passes, but the cross-major combination remains a compatibility blocker until aligned or independently verified.
- CI generates a package-lock.json artifact but the lockfile is not committed; npm install still resolves dependencies at build time. Reproducible npm ci builds remain blocked.
- The application hardcodes the canonical Vercel production endpoint for Gemini. Production availability and a signed-in request must be verified after the backend is safely deployed; CI mocks do not establish live provider connectivity.
- Supabase migrations and function source are versioned, but repository inspection cannot prove the live project's secrets, RLS state, password-protection setting, or deployment version.

### Outstanding acceptance gates
- Run the latest CI after the camera-permission change.
- Commit the generated lockfile and change CI to npm ci.
- Align Capacitor major versions and rerun the full Android build.
- Verify production Gemini route and a real authenticated request without exposing tokens or prompts.
- Confirm Supabase dashboard security settings and live migration/function state.
- Obtain an independent Antigravity review of the latest commit.
- Complete physical Realme device testing and UI control-by-control QA.
- Keep this PR draft and do not merge, deploy production, apply migrations, or publish an APK without explicit authorization.

## Live Supabase and Vercel inspection — 22 December 2026

### Supabase production state (read-only inspection)
- Project JARVIS-AI is ACTIVE_HEALTHY in ap-south-1; Postgres reports 17.12.0.002.
- The live migration ledger contains the same three quota migrations tracked in this branch: 20261204100252, 20261204100558, and 20261207095003.
- Both jarvis-gemini and jarvis-delete-account Edge Functions are ACTIVE at version 3, with verify_jwt=false. Their code performs explicit bearer-token validation; the Gemini function validates through Supabase Auth before calling the quota RPC.
- The live public quota RPC is SECURITY DEFINER, owned by postgres, and uses an empty search_path. It has EXECUTE for authenticated and service_role, not anon. Its body derives the user ID from auth.uid(), rejects null identities, and has no caller-supplied user ID parameter.
- The private usage table has RLS enabled, no policies, and no SELECT/INSERT privileges for anon or authenticated. This is intentional: clients cannot read or write it directly; the authenticated RPC performs the limited quota update.
- Supabase's security advisor reports: leaked-password protection disabled (real warning); authenticated SECURITY DEFINER RPC executable (intentional design, manually inspected); private usage table RLS enabled with no policies (informational and consistent with the no-direct-access design).
- Do not remove the quota RPC's authenticated EXECUTE grant without replacing the backend quota path. The current function only increments the caller's own quota and is required by the Vercel and Edge Function server flows.
- The live dashboard still requires an administrator to enable leaked-password protection. No Supabase production setting or database migration was changed during this inspection.

### Vercel production/preview state
- Production deployment is READY on branch fix/firebase-gemini-api-routing at commit ccd23f36403f6a873b9f81105b3aad261f269a58.
- The latest integration preview is READY at commit 1018d558258f2d452965c252eff92140653c2eb8.
- The production runtime-log query for /api/gemini over the last 30 minutes returned no records. This is not a successful endpoint smoke test. The Hobby plan did not retain the requested 24-hour runtime-log window.
- The live HTTP behavior of /api/gemini and an authenticated Gemini request remain unverified. Do not infer backend health from a READY deployment card.

### Current CI after least-privilege manifest change
- The new audit run 51045851260 passed: 104 tests, 0 failures; security scan passed across 66 tracked paths.
- Android build run 51045851253 has passed dependency installation, npm audit, manifest validation, Capacitor sync, and is currently executing the Gradle debug APK build. Final status must be checked before this audit is marked complete.

### Supabase advisor remediation decision
- Leaked-password protection is a required release action in Supabase Dashboard → Authentication → Settings → Password Security.
- The authenticated SECURITY DEFINER warning is not an arbitrary privilege escalation: the function has no user-id input, uses auth.uid(), rejects unauthenticated callers, sets an empty search_path, and accesses only the private usage table. The live ACL confirms anon cannot execute it and ordinary authenticated clients cannot access the table directly. Keep the RPC only while this exact contract remains true.
- The RLS/no-policy info finding is deliberate for the private quota table; adding a permissive policy would weaken the intended boundary.

## Account-deletion and dependency hardening follow-up — 22 December 2026

- Identified that deleting a Supabase Auth user does not itself revoke existing access JWTs. The account-deletion Edge Function now revokes refresh-token sessions globally before deleting the user and fails closed if revocation fails. Already-issued access JWTs remain valid until expiry; the code and security policy explicitly state this limitation.
- The Gemini quota RPC's foreign key to auth.users prevents a deleted user's stale access JWT from consuming quota after the user row is removed; the quota preflight fails before any Google request.
- Pinned the account-deletion Edge Function's direct Supabase JS SDK dependency to 2.121.0 and pinned the deployment workflow's Supabase CLI to 2.122.1. The Edge Function's transitive npm dependency graph still needs a committed Deno lockfile for fully reproducible bundling.
- Added regression tests for refresh-session revocation ordering, fail-closed behavior, JWT expiry disclosure, and exact Supabase dependency pins.
- These are source-branch changes only. The deployed Supabase Edge Function remains at its previously observed version 3 until a separately approved deployment occurs.

### Re-audit caveats
- A GitHub Actions run that was building the Android APK was cancelled by a newer PR update before Gradle completed. Do not reuse the earlier successful APK as proof that the latest source commit built.
- The newest security audit/build runs must complete after the account-deletion and dependency-pin changes. The current PR remains draft and unmerged.
