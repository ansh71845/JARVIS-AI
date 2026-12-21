# Validation and release status

## Current security-workspace implementation

- Branch: `integration/jarvis-mark-vii-snapshot`
- Draft PR: [#3](https://github.com/ansh71845/JARVIS-AI/pull/3)
- Current code commit at the time of this update: `3a38116944920811b45d9b33656a942af114b6a8`
- Automated tests: **93 passed, 0 failed**
- Repository security scan: **passed**
- Android workflow: JavaScript asset/HTML-ID validation and Capacitor sync passed; the debug APK build was still running when this document was updated.
- No physical-device test has been performed.
- No merge, production deployment, database migration, APK distribution, or public release has been performed.

The latest run is visible in [GitHub Actions](https://github.com/ansh71845/JARVIS-AI/actions). Use only a successful artifact built from the intended branch and commit.

## What the automated checks cover

- Workspace starts locked instead of loading the old shared plaintext data synchronously.
- Supabase user identity is required before opening an account namespace.
- Guest and account namespaces are separate.
- Android workspace values use the Android Keystore-backed AES-GCM plugin.
- Web/PWA workspace data and refresh tokens use AES-GCM with non-extractable WebCrypto keys persisted in IndexedDB.
- Legacy workspace, location, command-history, and refresh-token data is migrated only after encrypted persistence succeeds.
- Sign-out clears chat transcript, notes, contacts, memories, macros, command history, location display, and the active workspace from memory.
- Manual location and command history no longer use plaintext local-storage keys.
- Standalone HTML exports clear live personal DOM content.
- Workspace backup exports use PBKDF2-SHA256 and AES-GCM; legacy plaintext imports require explicit warning confirmation.
- Gemini browser requests send only the user's question and up to eight recent text turns; workspace records are not attached automatically.
- Existing server tests cover token verification, origin restrictions, bounded requests, and prompt/token logging patterns.

## Important limitations

- Workspace data is encrypted locally but is **not synchronized across devices**. A user signing into the same account on another device will not automatically see the first device's local workspace.
- WebCrypto keys are stored in the browser's IndexedDB. This protects ciphertext at rest but does not protect against malicious same-origin JavaScript or an active compromised browser session.
- Android Keystore encryption protects data at rest, not while the app is unlocked or compromised.
- If a local encryption key is lost or corrupted, its workspace may be unrecoverable.
- Encrypted backup passphrases are not recoverable. Keep them separate from the backup file.
- A passing CI build does not prove Android runtime behavior. Migration, account switching, sign-out, secure storage, and Gemini still need a physical-device test.
- Supabase leaked-password protection was previously reported as disabled; verify and enable it in Supabase Auth settings before public release.
- A restrictive CSP remains pending a complete audit of external scripts, fonts, and runtime dependencies.

## Required physical-device checks

1. Install the debug APK on a test device.
2. Verify first-run guest workspace creation and migration of legacy plaintext data.
3. Sign in and confirm the account workspace opens only after the session is verified.
4. Add test-only notes, contacts, memories, macros, and a manual city. Restart and verify they remain available.
5. Sign out and verify all account content disappears from the screen, the contact directory and command history are cleared, and the guest workspace remains separate.
6. Sign into a different test account and verify it cannot see the first account's local workspace.
7. Test Android Keystore read/write, key-loss failure behavior, and legacy refresh-token migration.
8. Export an encrypted backup, import it with the correct passphrase, then try a wrong passphrase and confirm no data is overwritten.
9. Test web/PWA encrypted storage in a supported browser, including IndexedDB unavailable and corrupted-key failure cases.
10. Test Gemini with a real signed-in test account and verify the model identifier and error handling. Do not use personal data in the test prompt.

## Release rule

Keep PR #3 in draft. Do not merge, deploy to production, apply database migrations, distribute APKs, or publish a release without separate explicit approval. A successful CI run is not production authorization.
