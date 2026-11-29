# Gemini server setup

## Never paste the provider key into J.A.R.V.I.S.

The browser key-entry field has been removed. The app sends questions to a Vercel function; only that function reads GEMINI_API_KEY.

## Vercel Preview

1. Open the Vercel dashboard and select the jarvis-ai project.
2. Open Settings → Environment Variables.
3. Create GEMINI_API_KEY, paste the key into the value field, select Preview as the target, and set its type/visibility to Secret (not Config/plain).
4. Save the variable and redeploy the audit branch. Environment-variable changes apply to new deployments.
5. Open the branch preview and open the Gemini status panel. It should report SERVER READY.

The branch preview endpoint currently reports `configured:false` until this secret is added. The preview is a pre-release environment and may require Vercel sign-in to access.

Do not place the value in GitHub, app code, a browser console, a screenshot, a chat message, or a committed .env file. Use a restricted Gemini API key scoped to the Gemini API. Rotate any key previously entered into the client-side vault before using it as the server secret.

## Android and Production boundary

The audit-branch Android APK targets the production API hostname, while the new Gemini function currently exists only on the audit preview. The production hostname returns 404 for `/api/gemini` until the backend is promoted. Therefore, do not expect Gemini to work inside the audit APK yet. Before a production release, deploy the function to the production domain and add a Production-scoped `GEMINI_API_KEY` Secret in Vercel, then redeploy. Do not disable Vercel preview protection merely to make the preview backend publicly callable.

## Local development

Copy .env.example to .env.local and set a development key in that ignored file. Run the project through vercel dev so /api/gemini is available. Never commit .env.local.

## Quota errors

The route distinguishes key/project permission failures, quota/rate limits, timeouts, and temporary upstream failures. A 429 is not repaired by generating another key in the same Google project: check the project's Usage, Rate Limits, billing state, and spend caps. The server retries temporary upstream/network failures once, but intentionally does not repeatedly retry 429 responses.

## Security scope

The Vercel secret keeps the provider key out of browser code and public Git history. Origin checks and WAF rate limits reduce casual abuse, but are not authentication. This app does not yet have user accounts or per-user quotas; a public shared backend remains vulnerable to quota abuse. Do not launch unrestricted multi-user access until authentication, per-user quotas, usage monitoring, and an independent security review are added.
