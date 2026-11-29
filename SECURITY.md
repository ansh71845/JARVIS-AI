# Security policy

## Scope

J.A.R.V.I.S. Mark VII is an experimental client-side application. It is not a security product and has not completed a full security audit.

## Known limitations

- Workspace information is stored in browser/app local storage and is not encrypted by the app.
- Gemini requests are proxied through api/gemini.mjs. The provider key is read only from the server-side GEMINI_API_KEY environment variable and is never returned to the browser. Set it as a Vercel Secret; do not put it in frontend source, committed environment files, or public build artifacts.
- The endpoint restricts browser origins, validates request size and conversation roles, avoids logging prompts or credentials, and retries temporary upstream failures once. Keep Vercel Firewall rate limiting enabled for POST /api/gemini.
- The app has no user authentication today. Origin checks are not authentication and can be spoofed by non-browser clients. A shared public deployment can still be abused to consume the project's Gemini quota; add authenticated sessions and per-user quotas before public multi-user distribution.
- The custom Web Worker code runner has a time limit and reduced application context, but it is not a hardened sandbox for arbitrary untrusted code.
- Network diagnostics and location features contact third-party providers when the user explicitly enables them.
- A debug APK is not a release-signed production package.
- Workspace data remains in browser/app local storage and is not encrypted by this app. Files selected by the local inspector are not sent automatically to Gemini; only the prompt and bounded text conversation history are sent.

## Reporting a vulnerability

Do not publish credentials, private keys, exploit details, or personal data in a public issue. If GitHub private vulnerability reporting is enabled for this repository, use the repository's **Security → Report a vulnerability** flow. Otherwise, contact the repository owner through the private contact method listed on their GitHub profile.

Please include the affected version or commit, the impacted component, reproducible steps, and the security impact. Avoid testing against other people's devices or accounts.

## Response expectations

This is a personal project and does not currently publish a guaranteed response time or service-level agreement. A report is not a promise that a fix or release will be available by a particular date.
