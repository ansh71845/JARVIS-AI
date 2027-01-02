# Validation and release status

## Current snapshot

- Branch: `integration/jarvis-mark-vii-snapshot`
- Draft PR: [#3](https://github.com/ansh71845/JARVIS-AI/pull/3)
- Reviewed commit: `e01a8905487541cf4a49dfca9940a8a458deb7eb`
- Automated tests: **113 passed, 0 failed**
- Repository security scan: **passed across 73 tracked paths**
- Android workflow: **completed successfully** and produced the Mark VII debug APK.
- GitHub prerelease: [`v7.0.0-beta.1`](https://github.com/ansh71845/JARVIS-AI/releases/tag/v7.0.0-beta.1) is published with the APK as a formal release asset.
- Physical-device acceptance testing: **not yet performed**.
- PR #3 remains open and in draft. The snapshot has not been merged into `main`.
- Production deployment and stable, release-signed APK publication have not been completed.

The passing CI results apply to the exact commit above. Re-check CI after any later source change; do not treat an earlier green run as validation of a newer commit.

## What the automated checks cover

- Workspace initialization and account namespace access are gated on verified Supabase identity.
- Guest and account namespaces remain separate.
- Android workspace storage uses the native Keystore-backed encrypted storage bridge.
- Web/PWA workspace storage uses AES-GCM with a non-extractable IndexedDB key and namespace-bound additional authenticated data.
- Legacy workspace data is migrated only after encrypted persistence succeeds.
- Sign-out locks the account workspace before opening the separate guest workspace.
- Refresh-token persistence is encrypted, and cleanup failures are not silently ignored.
- Manual location and command history are not persisted in plaintext local-storage keys.
- Standalone HTML exports strip live personal DOM content.
- Workspace backups are encrypted; legacy plaintext imports require explicit confirmation.
- The privacy policy documents local encryption boundaries and the lack of cross-device synchronization.
- Provider-disabled regression coverage checks that external generative-AI routes remain disabled.

## Important limitations

- Workspace data is device-local. Signing into the same account on another device does not automatically synchronize the first device's local workspace.
- Encryption at rest does not protect data while the app is unlocked or against malicious same-origin JavaScript.
- If a local encryption key is lost or corrupted, the corresponding workspace may be unrecoverable.
- Encrypted backup passphrases are not recoverable. Keep them separate from the backup file.
- A passing CI build does not prove Android runtime behavior. Authentication, session restoration, account switching, secure storage, voice capture, app handoff, touch controls, sound, lifecycle transitions, and offline behavior still need physical-device testing.
- Supabase leaked-password protection was previously reported as disabled. Verify its current setting before stable release.
- The Capacitor CLI 8.x and Android/Core 6.x version combination needs compatibility review before stable release.
- The published APK is a debug prerelease, not a release-signed stable build.

## Required physical-device checks

1. Install the exact prerelease APK on the target Android device and record the installed version.
2. Verify first-run guest workspace creation and any legacy-data migration.
3. Sign in with a test account; restart the app and verify session restoration.
4. Add test-only notes, contacts, memories, and macros; restart and verify persistence.
5. Sign out and verify account content is cleared from the active screen and the guest workspace remains separate.
6. Sign into a second test account and verify it cannot access the first account's local workspace.
7. Verify Android Keystore read/write and fail-closed behavior if secure storage is unavailable.
8. Export an encrypted backup, import it with the correct passphrase, then test a wrong passphrase and confirm existing data is not overwritten.
9. Test voice capture, speech output, command routing, and native app handoff, including permission denial and unavailable target apps.
10. Test every visible primary control, entertainment interactions, sound controls, touch responsiveness, background/foreground transitions, and 3D-to-2D fallback.
11. Test offline first load, offline navigation, reconnection, and service-worker update behavior.
12. Verify the privacy, terms, account deletion, and error states using test data only.

## Release rule

Keep PR #3 in draft until the remaining review and device acceptance checks pass. Do not merge, deploy to production, apply database migrations, or publish a stable release without separate explicit approval. The existing public prerelease is a testing distribution only; a successful CI run is not production authorization.
