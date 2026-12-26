'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('Gemini client keys are entered explicitly and verified against Google before storage', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const html = fs.readFileSync('www/index.html', 'utf8');
  assert.match(html, /id="client-api-key-form"/);
  assert.match(html, /id="client-api-client-name"/);
  assert.match(html, /id="client-api-key-input" type="password"/);
  assert.match(html, /id="jarvis-auth-email"/);
  assert.match(html, /id="jarvis-auth-password"/);
  assert.match(app, /fetch\('https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\?pageSize=100'/);
  assert.match(app, /'x-goog-api-key': apiKey/);
  assert.match(app, /supportedGenerationMethods\.includes\('generateContent'\)/);
  assert.match(app, /Verified with Google and saved to your encrypted account workspace/);
  assert.match(app, /apiKeyProfiles/);
  assert.match(app, /profile\.ownerId === supabaseUserId/);
  assert.match(app, /workspaceNamespace !== 'user_' \+ supabaseUserId/);
  assert.match(app, /No key was saved/);
  assert.doesNotMatch(html, /AIza[0-9A-Za-z_-]{20,}/);
});

test('Gemini chat uses only the selected account-owned client key and sends requests directly to Google', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const start = app.indexOf('async function queryExactWorldIntelligence(');
  const end = app.indexOf('// Do not forward user prompts', start);
  assert.ok(start >= 0 && end > start, 'Gemini request function should be identifiable');
  const flow = app.slice(start, end);
  assert.match(flow, /getActiveClientApiProfile\(\)/);
  assert.match(flow, /generativelanguage\.googleapis\.com\/v1beta\/models/);
  assert.match(flow, /'x-goog-api-key': clientProfile\.key/);
  assert.match(flow, /credentials: 'omit'/);
  assert.match(flow, /ensureJarvisSession\(\)/);
  assert.doesNotMatch(flow, /GEMINI_API_ENDPOINT/);
  assert.doesNotMatch(flow, /Authorization:\s*['"]Bearer/);
  assert.match(flow, /There is deliberately no silent fallback to a shared J\.A\.R\.V\.I\.S\. server key/);
  assert.match(flow, /GEMINI \/\/ CLIENT KEY REQUIRED/);
});

test('client key data is saved only into the authenticated encrypted workspace, not a plain browser key slot', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.match(app, /state\.connectedApps\.apiKeyProfiles = nextProfiles\.slice\(0, 5\)/);
  assert.match(app, /await writeEncryptedWorkspace\(saveNamespace, encryptedSnapshot\)/);
  assert.match(app, /snapshot\.apiKeyProfiles = \[\]/);
  assert.match(app, /snapshot\.activeApiKeyProfileId = ''/);
  assert.match(app, /Keep existing device-local credentials; ignore API keys contained in imported files/);
  assert.match(app, /saveNamespace !== 'user_' \+ supabaseUserId/);
  assert.match(app, /state\.connectedApps\.activeApiKeyProfileId = profile\.id/);
  assert.match(app, /previousProfiles/);
  assert.match(app, /could not be saved to encrypted storage/);
  assert.doesNotMatch(app, /localStorage\.setItem\([^\n]*(?:api.?key|gemini.?key)/i);
});

test('startup opens the authentication and client-key access desk before workspace entry', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const html = fs.readFileSync('www/index.html', 'utf8');
  assert.match(app, /openAccessDesk\(\);\s*restoreJarvisSession\(\);/);
  assert.match(html, /id="vault-modal"[^>]*hidden/);
  assert.match(html, /CONTINUE AS GUEST/);
  assert.match(app, /continueAccessButton\.textContent = signedIn \? 'ENTER WORKSPACE' : 'CONTINUE AS GUEST'/);
});

test('chat history is bounded and remains in page memory rather than local storage', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.match(app, /GEMINI_HISTORY_LIMIT = 8/);
  assert.match(app, /geminiSessionTurns = \[\]/);
  assert.doesNotMatch(app, /localStorage\.(?:getItem|setItem)\([^\n]*(?:gemini.*history|chat.*history)/i);
});

test('Android refresh tokens use Keystore-backed AES-GCM storage with legacy migration', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const plugin = fs.readFileSync('android-template/src/main/java/com/stark/jarvis/os/SecureStoragePlugin.java', 'utf8');
  const main = fs.readFileSync('android-template/src/main/java/com/stark/jarvis/os/MainActivity.java', 'utf8');
  assert.match(app, /window\.Capacitor\?\.Plugins\?\.SecureStorage/);
  assert.match(app, /readJarvisRefreshToken\(\)/);
  assert.match(app, /localStorage\.removeItem\(SUPABASE_REFRESH_STORAGE_KEY\)/);
  assert.match(app, /await nativeStorage\.set\(\{ key: SUPABASE_REFRESH_STORAGE_KEY, value: legacy \}\)/);
  assert.match(app, /persistJarvisRefreshToken\(session\.refresh_token\)/);
  assert.match(app, /grant_type=refresh_token/);
  assert.match(app, /restoreJarvisSession\(\);/);
  assert.match(app, /await clearJarvisSession\(\)/);
  assert.match(plugin, /AndroidKeyStore/);
  assert.match(plugin, /AES\/GCM\/NoPadding/);
  assert.match(plugin, /setRandomizedEncryptionRequired\(true\)/);
  assert.match(plugin, /Base64\.encodeToString\(packed\.array\(\), Base64\.NO_WRAP\)/);
  assert.match(main, /registerPlugin\(SecureStoragePlugin\.class\)/);
  assert.doesNotMatch(app, /localStorage\.setItem\([^\n]*access_token/);
});

test('privacy policy explains separate client API key, direct Google data flow, and local risk', () => {
  const privacy = fs.readFileSync('www/privacy.html', 'utf8');
  assert.match(privacy, /client-owned Google Gemini API key/i);
  assert.match(privacy, /sent directly from the device to Google/i);
  assert.match(privacy, /not routed through the J\.A\.R\.V\.I\.S\. server/i);
  assert.match(privacy, /device-local and do not sync between devices/i);
  assert.match(privacy, /malicious same-origin scripts/i);
  assert.match(privacy, /Supabase session verifies which local account workspace may be opened/i);
});

test('Vercel and Firebase policies allow only the required direct Gemini API origin in connect-src', () => {
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
  const html = fs.readFileSync('www/index.html', 'utf8');
  const vercelHeaders = vercel.headers?.flatMap(item => item.headers || []) || [];
  const firebaseHeaders = firebase.hosting?.headers?.flatMap(item => item.headers || []) || [];
  for (const header of [...vercelHeaders, ...firebaseHeaders]) {
    if (header.key === 'Content-Security-Policy') {
      assert.match(header.value, /connect-src[^;]*https:\/\/generativelanguage\.googleapis\.com/);
    }
  }
  assert.match(html, /connect-src[^;]*https:\/\/generativelanguage\.googleapis\.com/);
});

test('baseline browser security headers remain configured for both hosting targets', () => {
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
  const required = ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy', 'Strict-Transport-Security'];
  const vercelHeaders = vercel.headers?.flatMap(item => item.headers || []) || [];
  const firebaseHeaders = firebase.hosting?.headers?.flatMap(item => item.headers || []) || [];
  for (const key of required) {
    assert.ok(vercelHeaders.some(item => item.key === key), 'Vercel missing ' + key);
    assert.ok(firebaseHeaders.some(item => item.key === key), 'Firebase missing ' + key);
  }
});

test('server Gemini sources do not intentionally log prompts or bearer tokens', () => {
  const server = fs.readFileSync('api/gemini.mjs', 'utf8');
  const edge = fs.readFileSync('supabase/functions/jarvis-gemini/index.ts', 'utf8');
  for (const source of [server, edge]) {
    assert.match(source, /requestId/);
    assert.doesNotMatch(source, /prompt:\s*(?:prompt|body\.prompt|checked\.contents)/);
    assert.doesNotMatch(source, /authorization:\s*match\[1\]/);
  }
});

test('button motion and audio respond immediately and respect reduced-motion settings', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const html = fs.readFileSync('www/index.html', 'utf8');
  assert.match(app, /document\.addEventListener\('pointerdown'/);
  assert.match(app, /applyJarvisButtonFeedback/);
  assert.match(app, /playHudSound\('chirp'\)/);
  assert.match(html, /@keyframes jarvis-button-bounce/);
  assert.match(html, /jarvis-lightning-sweep/);
  assert.match(html, /prefers-reduced-motion:reduce/);
});

test('the exosuit illustration is interactive, keyboard-accessible, and has no remote stock-image dependency', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const html = fs.readFileSync('www/index.html', 'utf8');
  assert.match(app, /function renderIronManBustAndReactor\(\)/);
  assert.match(app, /function pulseCoreReactor\(\)/);
  assert.match(app, /coreCanvas\.addEventListener\('keydown'/);
  assert.match(html, /id="coreCanvas"[^>]*role="button"/);
  assert.match(html, /id="launch-enjoy-zone-btn"/);
});

test('dynamic desktop app labels are escaped before HTML insertion', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.match(app, /noticeText\.innerHTML = ` <strong>\$\{escapeHTML\(appTitle\)\} Desktop App<\/strong>/);
  assert.match(app, /click to install \$\{escapeHTML\(appTitle\)\} \/ open in Chrome/);
});

test('privacy policy identifies the live market data providers used by the app', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const privacy = fs.readFileSync('www/privacy.html', 'utf8');
  assert.match(app, /https:\/\/api\.coingecko\.com\/api\/v3\/simple\/price/);
  assert.match(app, /https:\/\/open\.er-api\.com\/v6\/latest\/USD/);
  assert.match(privacy, /<strong>CoinGecko:<\/strong>/);
  assert.match(privacy, /<strong>ExchangeRate-API \(open\.er-api\.com\):<\/strong>/);
});
