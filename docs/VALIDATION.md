# J.A.R.V.I.S. validation and release status

This file separates repository checks from deployed-service checks and physical-device behavior.

## Current Gemini integration branch

- Branch: \`fix/embarko-supabase-gemini-edge\`
- Latest commit at this validation update: \`c37d878c0e3a112aa12b0f263c4c1271a53325f0\`
- GitHub audit checks: [passed](https://github.com/ansh71845/JARVIS-AI/actions/runs/47781740991). The workflow runs the automated Node test suite and repository security scan.
- Android debug build: [running](https://github.com/ansh71845/JARVIS-AI/actions/runs/47781740914) at the time of this update.
- Supabase project: JARVIS-AI, region ap-south-1, status ACTIVE_HEALTHY.
- Supabase Edge Function \`jarvis-gemini\`: deployed and ACTIVE, version 1.
- Supabase Edge Function \`jarvis-delete-account\`: updated and ACTIVE, version 2; Embarko origin added to its explicit CORS allowlist.
- Embarko frontend: \`https://jarvis-ai.embarko.app\`; the app now targets the Supabase Gemini Edge Function rather than a same-origin path that does not exist on the static host.

## Gemini request path

The browser and Android clients call:

\`https://hweqbajbyavvtlrllatv.supabase.co/functions/v1/jarvis-gemini\`

The function:
- Handles status checks without requiring a user session.
- Requires a Supabase Auth Bearer token for POST requests and verifies it with Supabase Auth.
- Calls \`public.consume_jarvis_daily_quota()\`, which derives the user ID from \`auth.uid()\`; clients cannot pass another user's ID.
- Enforces 25 requests per authenticated account per UTC day.
- Bounds request body size, prompt/history length, provider timeout, and fallback attempts.
- Reads \`GEMINI_API_KEY\` only from Supabase Edge Function Secrets.
- Allows only the Embarko, configured Vercel, and Capacitor localhost origins.

The Edge Function gateway's JWT check is disabled because the function performs its own explicit token validation. Do not remove the Bearer-token validation. The public quota RPC is a SECURITY DEFINER function by design; its body uses \`auth.uid()\` and accepts no caller-supplied user ID. Supabase's security advisor reports its authenticated EXECUTE grant as a warning; keep reviewing this function if its implementation changes.

## Required configuration before live Gemini responses

Add \`GEMINI_API_KEY\` as a Supabase Edge Function secret in the JARVIS-AI project. Do not place it in frontend code, GitHub, a public issue, a screenshot, or this chat. The current tool connection cannot create Supabase Function Secrets. See [Gemini setup](GEMINI_SETUP.md).

A successful Edge Function deployment or status response does not prove that the Google credential is valid. A real authenticated request is still required to verify the full Auth → quota → Gemini path.

## Remaining release checks

- Complete one authenticated Gemini request after the secret is configured.
- Confirm daily quota denial after the 25-request limit without exposing provider error bodies.
- Confirm account sign-up, sign-in, sign-out, and account deletion from the Embarko origin.
- Install the new debug APK on a physical Android device and test microphone permission, speech recognition, text-to-speech, GPS permission, native app handoff, and service-worker/PWA behavior.
- Check that a fresh install and an existing PWA installation both receive service-worker cache v8.
- Add an independent provider-level spend cap or abuse controls before broad public distribution. The current per-account daily limit does not prevent a person from creating multiple accounts.
- Keep the broader audit PR in draft until the repository branch divergence and remaining release review are resolved. Do not force-merge.

## Release boundary

The latest frontend and the Supabase Gemini function are deployed, but the app is **not yet verified as a working end-to-end AI service**. The Gemini secret and authenticated provider test remain outstanding. CI success is not a substitute for real-device testing.
