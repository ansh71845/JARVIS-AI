# Validation and release status

This page separates automated checks from behaviour that requires a real device.

## Automated CI coverage

The Android workflow currently runs:

- JavaScript syntax checks for `www/app.js` and `www/network-diagnostics.js`.
- Six Node built-in tests for IP validation, throughput calculations, browser network estimates, provider-response validation, transfer measurement, and failure handling.
- Static HTML ID duplicate detection and a check that canvas initializers reference existing canvas elements.
- Capacitor Android project creation and sync.
- Android debug APK compilation and artifact upload.

The latest successful run is [#46225828927](https://github.com/ansh71845/JARVIS-AI/actions/runs/46225828927) on commit `86a2fb6aef43ed1b068982257f6df16dba226d72`. It completed syntax checks, Gemini and network-diagnostics tests, security scanning, static HTML checks, Capacitor sync, Android debug APK compilation, and artifact upload.

## Not covered by CI

A green cloud build does not prove:

- GPS permission grant, denial, timeout, and accuracy on a physical phone.
- Native app launching and dialer handoff on the target Android version.
- Voice recognition, text-to-speech quality, and app lifecycle behaviour on a real device.
- Public IP lookup or Cloudflare transfer requests on the target browser/network.
- PWA install, offline first launch, service-worker update, and recovery after connectivity returns.
- Accessibility and correct behaviour of every legacy control.

## Release rule

Keep the current hardening PR in draft until the device checks, full control audit, and production security review are complete. A debug APK is a test artifact, not a production-signed Android release.


## Gemini bridge validation

Tests in tests/gemini-api.test.cjs exercise the Vercel handler with mocked upstream responses. They cover server-only credential handling, origin rejection, request validation, response redaction, quota/rate-limit classification, and a bounded retry for temporary 503 failures. tests/gemini-client-security.test.cjs verifies that browser assets no longer contain provider-key plumbing. scripts/security-scan.cjs scans tracked repository files for credential patterns, environment files, signing keys, and personal CV/document paths. The Android workflow runs npm test and npm run security:scan before building the debug APK.

A CI pass does not prove that the Google project has remaining quota or that the server Secret is configured. The current audit preview GET endpoint returns HTTP 200 with `configured:false`, so the route is deployed but no Gemini Secret exists in Vercel. Add a fresh `GEMINI_API_KEY` Secret to Preview, redeploy, and use the preview's Gemini status panel to confirm SERVER READY. The production domain still returns 404 for `/api/gemini` because `main` has not received the backend. The Android app targets that production host, so native Gemini testing must wait until the function is deployed to Production and the Production Secret is configured.
