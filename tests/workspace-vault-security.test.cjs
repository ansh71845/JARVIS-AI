'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('workspace starts locked and does not synchronously load shared plaintext state', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.match(app, /let workspaceReady = false/);
  assert.match(app, /connectedApps: emptyWorkspace\(\)/);
  assert.doesNotMatch(app, /connectedApps: loadSavedApps\(\)/);
  assert.match(app, /function lockWorkspace\(\)/);
  assert.match(app, /if \(!workspaceReady \|\| !workspaceNamespace\)/);
});

test('account workspace opens only after a verified Supabase user identity is present', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.match(app, /session\.user\?\.id/);
  assert.match(app, /openAccountWorkspace\(supabaseUserId\)/);
  assert.ok(app.includes("return openWorkspace('user_' + userId);"));
  assert.match(app, /await workspaceWriteQueue;[\s\S]*?lockWorkspace\(\);[\s\S]*?await persistJarvisRefreshToken/);
  assert.match(app, /async function clearJarvisSession\(\) \{\s*await workspaceWriteQueue;\s*lockWorkspace\(\)/);
});

test('Android workspace values use the native Keystore-backed encrypted storage bridge', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const plugin = fs.readFileSync('android-template/src/main/java/com/stark/jarvis/os/SecureStoragePlugin.java', 'utf8');
  assert.match(app, /nativeStorage\.set\(\{ key: nativeWorkspaceStorageKey\(namespace\), value: serialized \}\)/);
  assert.match(app, /nativeStorage\.get\(\{ key: nativeWorkspaceStorageKey\(namespace\) \}\)/);
  assert.match(plugin, /AndroidKeyStore/);
  assert.match(plugin, /AES\/GCM\/NoPadding/);
  assert.match(plugin, /setRandomizedEncryptionRequired\(true\)/);
});

test('web workspace uses AES-GCM with a non-extractable IndexedDB key and namespace-bound AAD', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.match(app, /generateKey\(\{ name: 'AES-GCM', length: 256 \}, false, \['encrypt', 'decrypt'\]\)/);
  assert.match(app, /indexedDB\.open\(WORKSPACE_DB_NAME, 1\)/);
  assert.match(app, /additionalData: new TextEncoder\(\)\.encode\(namespace\)/);
  assert.match(app, /WORKSPACE_CIPHER_PREFIX \+ namespace/);
});

test('legacy plaintext workspace migrates to guest only after encrypted write succeeds', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const migrationStart = app.indexOf("async function migrateLegacyDeviceDataToGuest()");
  const migrationEnd = app.indexOf("function lockWorkspace()", migrationStart);
  const migration = app.slice(migrationStart, migrationEnd);
  assert.match(migration, /localStorage\.getItem\(LEGACY_WORKSPACE_KEY\)/);
  assert.match(migration, /localStorage\.getItem\(LEGACY_LOCATION_KEY\)/);
  assert.match(migration, /localStorage\.getItem\(LEGACY_COMMAND_HISTORY_KEY\)/);
  assert.match(migration, /await writeEncryptedWorkspace\('guest', merged\)/);
  assert.ok(migration.indexOf("await writeEncryptedWorkspace('guest', merged)") < migration.indexOf('localStorage.removeItem(LEGACY_WORKSPACE_KEY)'));
  assert.match(app, /original unencrypted records remain on this device/);
});

test('sign-out locks account workspace before opening the separate guest workspace', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const signOut = app.slice(app.indexOf("signOutButton?.addEventListener"), app.indexOf("restoreJarvisSession();"));
  assert.match(signOut, /await clearJarvisSession\(\)/);
  assert.match(signOut, /await openGuestWorkspace\(\)/);
  assert.match(app, /Account data is locked/);
  assert.match(app, /messagesContainer\.replaceChildren\(\)/);
  assert.match(app, /state\.location = \{ city: '', lat: null, lon: null, country: '' \}/);
  assert.match(app, /Object\.keys\(contactDirectory\)\.forEach\(name => delete contactDirectory\[name\]\)/);
  assert.match(app, /renderNeuralMemories\(\)/);
  assert.match(app, /renderCustomMacros\(\)/);
  assert.match(app, /renderUserContactsList\(\)/);
  assert.match(app, /const notesArea = document\.getElementById\('lab-notes-area'\)/);
});

test('web refresh tokens are encrypted and cleanup failures are not silently ignored', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.match(app, /await writeEncryptedWorkspace\('auth_refresh_token', nextToken\)/);
  assert.match(app, /await readEncryptedWorkspace\('auth_refresh_token'\)/);
  assert.match(app, /await persistJarvisRefreshToken\(''\)/);
  assert.doesNotMatch(app, /localStorage\.setItem\(SUPABASE_REFRESH_STORAGE_KEY/);
  assert.match(app, /legacy plaintext sign-in token could not be removed/i);
});

test('manual location and command history no longer persist in plaintext local storage', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.doesNotMatch(app, /localStorage\.(?:getItem|setItem)\(['"]jarvis_manual_location_v2/);
  assert.doesNotMatch(app, /localStorage\.(?:getItem|setItem)\(['"]jarvis_cmd_history_v1/);
  assert.match(app, /state\.connectedApps\.location = \{ \.\.\.state\.location \}/);
  assert.match(app, /state\.connectedApps\.commandHistory = archerCmdHistory\.slice\(-100\)/);
  assert.match(app, /migrateLegacyDeviceDataToGuest/);
  assert.match(app, /localStorage\.removeItem\(LEGACY_LOCATION_KEY\)/);
  assert.match(app, /localStorage\.removeItem\(LEGACY_COMMAND_HISTORY_KEY\)/);
  assert.match(app, /syncCommandHistoryFromWorkspace\(\)/);
});

test('standalone HTML exports strip live personal DOM content', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.doesNotMatch(app, /document\.documentElement\.outerHTML/);
  assert.match(app, /function buildPrivacySafeStandaloneHtml\(\)/);
  for (const selector of ['#messages-container', '#neural-memory-list', '#user-contacts-list', '#custom-macros-list', '#lab-notes-area', '#command-input']) {
    assert.ok(app.includes(selector), 'standalone export must clear ' + selector);
  }
  assert.match(app, /clone\.querySelectorAll\('textarea'\)/);
  assert.match(app, /NOT SIGNED IN/);
});

test('workspace backups are encrypted and legacy plaintext imports require explicit confirmation', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const policy = fs.readFileSync('www/privacy.html', 'utf8');
  assert.match(app, /PBKDF2-SHA256/);
  assert.match(app, /iterations: BACKUP_KDF_ITERATIONS/);
  assert.match(app, /name: 'AES-GCM'/);
  assert.match(app, /This is an unencrypted legacy backup/);
  assert.doesNotMatch(app, /jarvis_workspace_backup\.json', jsonStr/);
  assert.match(policy, /Workspace backup exports are encrypted with AES-GCM/i);
  assert.match(policy, /passphrase is processed locally/i);
});

test('privacy policy documents local-only encryption boundaries and no cross-device sync', () => {
  const policy = fs.readFileSync('www/privacy.html', 'utf8');
  assert.match(policy, /Android Keystore-backed key/i);
  assert.match(policy, /non-extractable WebCrypto key stored in IndexedDB/i);
  assert.match(policy, /do not sync between devices/i);
  assert.match(policy, /malicious same-origin scripts/i);
});
