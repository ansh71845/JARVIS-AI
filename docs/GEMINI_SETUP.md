# External AI provider status

External generative-AI providers are intentionally disabled in the current J.A.R.V.I.S. build. The Access Desk does not accept API keys, the browser does not send prompts to a generative-AI provider, and the legacy Vercel and Supabase Gemini endpoints return HTTP 410 without contacting an upstream service.

This is a product and policy boundary, not a missing configuration step. Do not add a provider API key to Vercel, Supabase, a local environment file, or the Android bundle for this build. Do not re-enable the browser key field or restore upstream proxy calls in the current youth-accessible app.

The sign-in shown at startup is only for J.A.R.V.I.S. account identity and access to an account-isolated encrypted local workspace. It is not a provider identity, developer credential, or entitlement to use an external AI service.

Local workspace features, voice controls, entertainment, and user-initiated non-AI lookups continue to work. Non-AI searches send the search terms to the external search provider selected by the app.
