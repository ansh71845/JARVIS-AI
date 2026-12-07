# Gemini server setup

## Hosting and security

J.A.R.V.I.S. now sends Gemini requests to the Supabase Edge Function:

\`https://hweqbajbyavvtlrllatv.supabase.co/functions/v1/jarvis-gemini\`

The browser and Android app never receive the Google Gemini API key. The Edge Function reads \`GEMINI_API_KEY\` from Supabase Function Secrets, validates the user's Supabase session, and consumes the authenticated account's daily quota before calling Google.

## Add the Gemini API key

1. Open the [JARVIS-AI Supabase project](https://supabase.com/dashboard/project/hweqbajbyavvtlrllatv).
2. Open **Edge Functions → Secrets**.
3. Add a secret named \`GEMINI_API_KEY\` and paste your Google AI Studio key into its value.
4. Save it. Supabase makes function secrets available to deployed Edge Functions without a code redeploy.
5. Open J.A.R.V.I.S., sign in to your J.A.R.V.I.S. account, and check the Gemini Server Bridge status.

Do not paste the key into J.A.R.V.I.S., GitHub, a browser console, a screenshot, or this chat. If a key was previously entered into a client-side field or committed to a repository, rotate it in Google AI Studio before using it.

## Authentication and usage limits

- A valid Supabase Auth Bearer session is required for every Gemini request.
- The function verifies the token against Supabase Auth before calling the quota RPC.
- The quota RPC derives the account UUID from \`auth.uid()\`; the client cannot choose another user's account ID.
- The current limit is 25 requests per account per UTC day.
- The function bounds prompt/history size, request size, provider timeouts, and retries.
- Provider credentials and raw upstream error bodies are never returned to the client.

The daily quota RPC is versioned in `supabase/migrations`. Its database function must use the INSERT target alias in its `RETURNING` clause. The Edge Function logs a request ID and sanitized quota HTTP/database error code if the preflight check fails; it never sends a Gemini request when quota verification fails.

## Supported origins

The function permits the Embarko app, the configured Vercel app domains, and the Capacitor localhost origins. Other browser origins are rejected. The Edge Function gateway JWT check is disabled only because the function explicitly validates the Bearer token itself; do not remove that validation.

## Local development

The deployed Edge Function uses Supabase's hosted project environment. For local development, use the Supabase CLI and a local \`supabase/functions/.env\` file containing a development-only \`GEMINI_API_KEY\`. Never commit that file.

## Troubleshooting

- **SERVER READY** means the Edge Function responds and the server-side key exists. It does not prove the provider key can generate a response.
- **SECRET REQUIRED** means \`GEMINI_API_KEY\` is missing from Supabase Edge Function Secrets.
- **SIGN-IN REQUIRED** means the current Supabase session is missing, invalid, or expired. Sign in again.
- **Daily limit reached** means the account has used 25 requests in the current UTC day.
- **429 from Google** means the Google project has a quota or rate limit; check Google AI Studio usage and rate limits.
- **Credential rejected** means Google rejected the server-side key or project permissions. Rotate or correct the key in Google AI Studio, then update the Supabase secret.

The account deletion function is also deployed on Supabase and has an explicit origin allowlist. Do not disable origin checks or expose a service-role key in the client.
