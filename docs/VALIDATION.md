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

## Gemini Android release blocker

The installed Android app currently targets `https://jarvis-ai-five-nu.vercel.app/api/gemini`, where the Production route returns HTTP 404 because the new function is deployed only on the audit Preview. The Preview is protected by Vercel SSO, which a standalone APK cannot use as a browser session. Do not embed a Vercel bypass link/token or disable Preview protection to work around this.

Before Gemini can be enabled in a distributed Android build, deploy the API safely to Production and implement real user authentication, per-user quotas, and usage monitoring. The current app has no user accounts, so origin validation and IP-based rate limiting are not authentication and are not sufficient for unrestricted public distribution.

## Release rule

Keep PR #1 in draft. The audit branch is currently divergent from `main` (149 commits ahead and 1 behind); rebase/synchronize and verify mergeability before any merge. Do not force-merge. Production has not been changed by this audit work.
