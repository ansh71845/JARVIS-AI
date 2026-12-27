'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('www/app.js', 'utf8');
const html = fs.readFileSync('www/index.html', 'utf8');
const privacy = fs.readFileSync('www/privacy.html', 'utf8');

test('startup Access Desk presents sign-in and guest choices before restoring the workspace', () => {
  const open = app.indexOf('openAccessDesk();');
  const restore = app.indexOf('restoreJarvisSession();');
  assert.ok(open >= 0 && restore > open);
  assert.match(html, /id="vault-modal"/);
  assert.match(html, /id="jarvis-auth-email"/);
  assert.match(html, /id="jarvis-auth-password"/);
  assert.match(html, /id="jarvis-signin-btn"/);
  assert.match(html, /id="jarvis-signup-btn"/);
  assert.match(html, /id="continue-as-guest-btn"/);
  assert.match(app, /continueAccessButton\.textContent = signedIn \? 'ENTER WORKSPACE' : 'CONTINUE AS GUEST'/);
});

test('no external generative-AI key field, AI Studio bridge, or browser provider request remains', () => {
  for (const source of [app, html]) {
    assert.doesNotMatch(source, /client-api-key|clientApiKey|GEMINI_API_KEY|x-goog-api-key|generativelanguage\.googleapis\.com|aistudio\.google\.com/i);
  }
  assert.doesNotMatch(app, /GEMINI_API_ENDPOINT|GEMINI_NATIVE_API_BASE|api\/gemini|jarvis-gemini/i);
  assert.doesNotMatch(html, /Google AI Studio|Gemini Developer Bridge|PASTE KEY/i);
  assert.match(html, /id="ai-provider-status"/);
  assert.match(html, /External generative AI services.*disabled in this build/);
  assert.match(app, /External generative AI: disabled in this build/);
});

test('legacy provider-key fields are discarded when opening or importing an encrypted workspace', () => {
  assert.match(app, /const safeValue = \{ \.\.\.value \}/);
  assert.match(app, /delete safeValue\.apiKeyProfiles/);
  assert.match(app, /delete safeValue\.activeApiKeyProfileId/);
  assert.match(app, /containsLegacyProviderKeys/);
  assert.match(app, /await writeEncryptedWorkspace\(namespace, JSON\.parse\(JSON\.stringify\(state\.connectedApps\)\)\)/);
  assert.match(app, /state\.connectedApps = normalizeWorkspace\(restored\)/);
  assert.doesNotMatch(app, /state\.connectedApps\.apiKeyProfiles\s*=/);
});

test('assistant lookup uses user-initiated non-AI search and has no generative model upstream', () => {
  const start = app.indexOf('async function queryExactWorldIntelligence(');
  const end = app.indexOf('// Do not forward user prompts or saved-memory context to an unconfigured AI provider.', start);
  assert.ok(start >= 0 && end > start);
  const lookup = app.slice(start, start + 15000);
  assert.match(lookup, /api\.duckduckgo\.com/);
  assert.match(lookup, /wikipedia\.org/);
  assert.doesNotMatch(lookup, /generativelanguage\.googleapis\.com|api\/gemini|x-goog-api-key|OpenAI|Anthropic/i);
});

test('legacy server endpoints fail closed and cannot contact a model provider', () => {
  const vercelRoute = fs.readFileSync('api/gemini.mjs', 'utf8');
  const edgeRoute = fs.readFileSync('supabase/functions/jarvis-gemini/index.ts', 'utf8');
  for (const source of [vercelRoute, edgeRoute]) {
    assert.match(source, /AI_PROVIDER_DISABLED/);
    assert.match(source, /410/);
    assert.doesNotMatch(source, /GEMINI_API_KEY|generativelanguage\.googleapis\.com|x-goog-api-key|fetch\(/);
  }
});

test('hosting CSP does not grant a connection path to disabled AI provider routes', () => {
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
  const vercelHeaders = vercel.headers?.flatMap(item => item.headers || []) || [];
  const firebaseHeaders = firebase.hosting?.headers?.flatMap(item => item.headers || []) || [];
  const policies = [...vercelHeaders, ...firebaseHeaders]
    .filter(header => header.key === 'Content-Security-Policy')
    .map(header => header.value);
  assert.ok(policies.length >= 2);
  for (const policy of policies) {
    assert.doesNotMatch(policy, /generativelanguage\.googleapis\.com|jarvis-ai-five-nu\.vercel\.app/);
  }
  assert.doesNotMatch(html, /generativelanguage\.googleapis\.com|jarvis-ai-five-nu\.vercel\.app/);
});

test('privacy policy matches disabled provider behaviour and explains account workspace separation', () => {
  assert.match(privacy, /does not activate an external generative-AI provider/i);
  assert.match(privacy, /does not collect or accept provider API keys/i);
  assert.match(privacy, /separate guest workspace/i);
  assert.match(privacy, /do not sync between devices/i);
  assert.doesNotMatch(privacy, /client-owned Google Gemini API key|Gemini API key|aistudio\.google\.com/i);
});

test('Android refresh tokens use Keystore-backed AES-GCM storage with legacy migration', () => {
  const plugin = fs.readFileSync('android-template/src/main/java/com/stark/jarvis/os/SecureStoragePlugin.java', 'utf8');
  const main = fs.readFileSync('android-template/src/main/java/com/stark/jarvis/os/MainActivity.java', 'utf8');
  assert.match(app, /window\.Capacitor\?\.Plugins\?\.SecureStorage/);
  assert.match(app, /readJarvisRefreshToken\(\)/);
  assert.match(app, /localStorage\.removeItem\(SUPABASE_REFRESH_STORAGE_KEY\)/);
  assert.match(app, /await nativeStorage\.set\(\{ key: SUPABASE_REFRESH_STORAGE_KEY, value: legacy \}\)/);
  assert.match(app, /persistJarvisRefreshToken\(session\.refresh_token\)/);
  assert.match(app, /grant_type=refresh_token/);
  assert.match(app, /restoreJarvisSession\(\);/);
  assert.match(plugin, /AndroidKeyStore/);
  assert.match(plugin, /AES\/GCM\/NoPadding/);
  assert.match(plugin, /setRandomizedEncryptionRequired\(true\)/);
  assert.match(main, /registerPlugin\(SecureStoragePlugin\.class\)/);
});

test('button interactions have immediate lightning/bounce feedback, optional sound, and reduced-motion support', () => {
  assert.match(app, /document\.addEventListener\('pointerdown'/);
  assert.match(app, /applyJarvisButtonFeedback/);
  assert.match(app, /playHudSound\('chirp'\)/);
  assert.match(html, /@keyframes jarvis-button-bounce/);
  assert.match(html, /jarvis-lightning-sweep/);
  assert.match(html, /prefers-reduced-motion:reduce/);
});

test('the original 3D exosuit sculpture is detailed, accessible, reactive, and local-only', () => {
  const sculpture = fs.readFileSync('www/exosuit-3d.js', 'utf8');
  assert.match(app, /function renderAutonomousExosuitCore\(\)/);
  assert.match(app, /function pulseCoreReactor\(\)/);
  assert.match(app, /coreSceneStage\.addEventListener\('keydown'/);
  assert.match(app, /window\.JarvisExosuit3D\.update\(state\.isSpeaking, state\.isProcessing\)/);
  assert.match(html, /id="coreSceneStage"[^>]*role="button"[^>]*tabindex="0"/);
  assert.match(html, /id="coreSceneCanvas"/);
  assert.match(html, /src="\.\/exosuit-3d\.js" defer/);
  assert.match(sculpture, /new THREE\.ExtrudeGeometry/);
  assert.match(sculpture, /function buildHelmet\(\)/);
  assert.match(sculpture, /function buildTorso\(\)/);
  assert.match(sculpture, /function buildShoulderAndArm\(side\)/);
  assert.match(sculpture, /function buildBackpack\(\)/);
  assert.match(sculpture, /corePowerMaterial/);
  assert.doesNotMatch(sculpture, /fetch\s*\(|XMLHttpRequest|WebSocket|new Worker/);
  assert.match(html, /id="launch-enjoy-zone-btn"/);
  assert.match(app, /openHubModal\('enjoy'\)/);
});


test('sign-in status does not advertise removed client API key functionality', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.doesNotMatch(app, /Sign in to attach a client key/i);
  assert.match(app, /Sign in to access your private account workspace/);
});
