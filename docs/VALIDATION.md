# Validation and release status

This page separates automated checks from behavior that still requires a real Android device.

## Latest verified audit-branch build

- Branch: `audit/jarvis-mark-vii-hardening`
- Commit: `ab80440594cb199c3bd4aaff2baf0ac334e66556`
- GitHub Actions run: [#146](https://github.com/ansh71845/JARVIS-AI/actions/runs/47077937662)
- Automated tests: **33 passed, 0 failed**
- Security scan: passed across 41 tracked paths
- Android manifest: parsed as valid XML; AdMob application metadata verified as a child of `application`
- Capacitor sync: passed
- Android build: `./gradlew assembleDebug` completed with `BUILD SUCCESSFUL`
- APK artifact: `JARVIS-Mark-VII-Android-APK`, artifact ID `15705506434`
- Artifact ZIP SHA-256: `c07c5bf01bc12d0876e3ddbc9ab1ef3528741d8a1b2569ff089cef0ff8fe1b48`
- Extracted debug APK SHA-256: `329d3e8def46dd674d5d9205dbfd0e78c6daea5d56871ebe923d1551bfeba3c6`

The APK is a debug/test build and uses Google's official test ad IDs by default. It is not signed as a Play Store release package.

## Chat performance regression guard

- The live transcript DOM now retains at most 80 visible messages; older rendered nodes are pruned as new messages arrive.
- Gemini request context remains separately bounded to the latest eight turns. Pruning the visible transcript does not change the server conversation context.
- `tests/chat-performance.test.cjs` guards both limits against accidental removal.

## Fixes included in the audited Android build

- Google Mobile Ads load callbacks dispatch Android view operations to the UI thread.
- The WebView bottom margin is adjusted only after an actual banner is loaded. A failed or timed-out ad request removes the banner view and restores the original layout.
- The WebView bottom margin is adjusted only after an ad has actually loaded. No-fill or timeout removes the banner and restores the original layout. Banner loads have a 15-second timeout, and stale requests are invalidated when the placement closes.
- System & Privacy tab buttons and the workspace close button are explicit `type="button"` controls.
- Gemini status diagnostics distinguish a missing Production API route (HTTP 404) from a Vercel-protected Preview endpoint.
- The audit Preview Gemini status route returned HTTP 200 with `configured:true` when checked through the Vercel account connection.

## Not covered by CI

A green build does not prove runtime behavior on a physical phone. Still required:

- Install the latest debug APK on a physical Android device.
- Install the debug APK and confirm the home-screen banner appears only after boot and consent, with a visible ad label supplied by the ad creative. Confirm no empty strip remains when no test ad loads.
- Complete the UMP consent form if Google presents it. Verify the banner hides during active AI conversations, System & Privacy, private communication workflows, and the power overlay.
- Close the System & Privacy modal and return to the home screen; verify the banner returns only after consent remains valid. Do not tap test ads.
- Re-test Android app launching, dialer handoff, microphone permission, voice recognition, and text-to-speech on the target Android version.
- Test the Gemini status panel on the installed APK and confirm it reports the actual backend limitation clearly.

## Gemini authentication and account controls

The audit branch now includes:
- Supabase email sign-up and sign-in controls. The access token is held in app memory and sent as a Bearer token to the Gemini API.
- Server-side Supabase Auth user verification before any Gemini provider request.
- An atomic per-account limit of 25 Gemini requests per UTC day. The quota RPC derives the account UUID from `auth.uid()`; clients cannot submit another user's UUID.
- A server-side Supabase Edge Function, `jarvis-delete-account`, that validates the caller's current session and deletes only that authenticated Supabase Auth user. The function is deployed with gateway JWT verification disabled because it performs its own explicit `auth.getUser(token)` verification; it does not trust a user ID supplied by the client.
- A confirmed DELETE ACCOUNT control in the account panel. Account deletion does not erase local workspace data on the device or records held by external providers.

The active Vercel firewall configuration also has an existing rule limiting POST requests to `/api/gemini` to 12 requests per minute per client IP. This helps constrain bursts and multiple accounts sharing an IP, but it is not a global daily provider budget and distributed IPs can bypass the per-IP bucket. Do not describe this as complete abuse protection.

## Gemini Android release blocker

The current Android build still targets `https://jarvis-ai-five-nu.vercel.app/api/gemini`. The Production API route has not been deployed with the new authenticated handler; only the audit Preview has it. The Preview is protected by Vercel SSO, which a standalone APK cannot use. Do not embed a Vercel bypass link/token or disable Preview protection to work around this.

Therefore, the latest APK is a build-validation artifact, not a release-ready Gemini client. Do not distribute it as a working authenticated Gemini release until the API is safely deployed to Production, the app endpoint configuration is switched in a controlled release, global usage controls are finalized, and end-to-end testing passes.

## Voice command safety fix

The voice audit found two command-dispatch defects and corrected them on the audit branch:
- A microphone recognition error previously launched `runSimulatedVoiceDemo()`, which automatically submitted sample commands such as opening WhatsApp or YouTube. Recognition errors now stop the capture, show the specific error, and explicitly send no command.
- Continuous wake mode previously executed every recognized transcript and even fell back to the raw transcript when the wake phrase was absent. It now accepts only final transcripts beginning with an explicit `Hey Jarvis`, `OK Jarvis`, or `Jarvis` phrase followed by a non-empty command.
- Starting one-shot Speak capture stops continuous wake mode first, preventing competing recognizers.
- The one-shot listener executes only non-empty final recognition results. Interim text is preview-only.
- The simulated voice demo remains available only through its separate, explicit demo button.

Regression tests cover these conditions. CI reports 43 tests passed, 0 failed; security scan passed across 45 tracked paths. Static HTML inspection found no duplicate IDs; all 98 ID-bearing buttons have corresponding JavaScript references. The 74 buttons without explicit `type` are outside forms, so they are not accidental form-submit triggers.

Physical Android microphone testing remains required. Browser SpeechRecognition behavior can vary by Android WebView, permission state, and speech service; automated tests cannot prove the actual device microphone works.

## Latest account-control verification

- Preview deployment for the audit branch: READY at `https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app`.
- Preview `/api/gemini` status returned HTTP 200 with `authenticationRequired:true` and `configured:true`.
- Preview home page, Privacy Policy, and Terms returned HTTP 200; the account deletion control and updated deletion notices were present.
- The audit checks workflow and Android debug build workflow both passed for the latest verified commit at the time of this update.
- Android APK artifact: `JARVIS-Mark-VII-Android-APK`, artifact ID `15837047103`; SHA-256 of extracted APK: `983fef22175244c1a38e6effd87aefaad3ba566ec3b5a424a51165f1bb2c331b`.
- No physical-device test has been performed.

## Release rule

Keep PR #1 in draft. The audit branch is currently divergent from `main` (149 commits ahead and 1 behind); rebase/synchronize and verify mergeability before any merge. Do not force-merge. Production has not been changed by this audit work.
