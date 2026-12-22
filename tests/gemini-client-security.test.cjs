'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('provider key code is absent from browser assets',()=>{const a=fs.readFileSync('www/app.js','utf8'),h=fs.readFileSync('www/index.html','utf8');assert.equal(a.includes('ramApiKey'),false);assert.equal(a.includes('x-goog-api-key'),false);assert.equal(a.includes('generativelanguage.googleapis.com'),false);assert.equal(h.includes('api-key-input'),false);assert.equal((a.match(/credentials: 'same-origin'/g)||[]).length,2);assert.match(a,/body: JSON.stringify\(\{ prompt: q, history \}\)/);assert.match(a,/data\?\.model/);assert.match(a,/servedModel/);});
test('chat history is bounded and not stored in local storage',()=>{const a=fs.readFileSync('www/app.js','utf8');assert.match(a,/GEMINI_HISTORY_LIMIT = 8/);assert.match(a,/geminiSessionTurns = \[\]/);});

test('Gemini status distinguishes missing production API from protected Preview access',()=>{
  const a=fs.readFileSync('www/app.js','utf8');
  assert.match(a,/GEMINI: API ROUTE NOT DEPLOYED/);
  assert.match(a,/GEMINI: DEPLOYMENT ACCESS BLOCKED/);
  assert.match(a,/configured Production domain returned HTTP 404/);
  assert.match(a,/public, authenticated production API is required/);
});

test('Android refresh tokens use Keystore-backed AES-GCM storage with legacy migration',()=>{
  const a=fs.readFileSync('www/app.js','utf8');
  const p=fs.readFileSync('android-template/src/main/java/com/stark/jarvis/os/SecureStoragePlugin.java','utf8');
  const m=fs.readFileSync('android-template/src/main/java/com/stark/jarvis/os/MainActivity.java','utf8');
  assert.match(a,/window\.Capacitor\?\.Plugins\?\.SecureStorage/);
  assert.match(a,/readJarvisRefreshToken\(\)/);
  assert.match(a,/localStorage\.removeItem\(SUPABASE_REFRESH_STORAGE_KEY\)/);
  assert.match(a,/await nativeStorage\.set\(\{ key: SUPABASE_REFRESH_STORAGE_KEY, value: legacy \}\)/);
  assert.match(a,/persistJarvisRefreshToken\(session\.refresh_token\)/);
  assert.match(a,/grant_type=refresh_token/);
  assert.match(a,/restoreJarvisSession\(\);/);
  assert.match(a,/await clearJarvisSession\(\)/);
  assert.match(p,/AndroidKeyStore/);
  assert.match(p,/AES\/GCM\/NoPadding/);
  assert.match(p,/setRandomizedEncryptionRequired\(true\)/);
  assert.match(p,/Base64\.encodeToString\(packed\.array\(\), Base64\.NO_WRAP\)/);
  assert.match(m,/registerPlugin\(SecureStoragePlugin\.class\)/);
  assert.doesNotMatch(a,/localStorage\.setItem\([^\n]*access_token/);
});
test('Gemini refreshes an expired session and retries one rejected bearer token',()=>{const a=fs.readFileSync('www/app.js','utf8');assert.match(a,/ensureJarvisSession\(\)/);assert.match(a,/if \(res\.status === 401\)/);assert.match(a,/if \(refreshed\) res = await sendGeminiRequest\(\)/);});
test('Gemini bridge status distinguishes configured primary from actual per-reply model',()=>{const a=fs.readFileSync('www/app.js','utf8');assert.match(a,/Configured primary:/);assert.match(a,/Each chat reply identifies the model that actually generated it/);});

test('privacy disclosures accurately describe local storage and the persistent refresh token',()=>{
  const p=fs.readFileSync('www/privacy.html','utf8');
  const h=fs.readFileSync('www/index.html','utf8');
  assert.match(p,/on Android, the rotating Supabase refresh token is encrypted with AES-GCM/i);
  assert.match(p,/on web\/PWA, it is encrypted with AES-GCM using a non-extractable WebCrypto key stored in IndexedDB/i);
  assert.match(p,/malicious same-origin scripts/i);
  assert.match(p,/up to eight recent conversation messages/i);
  assert.match(h,/refresh token is encrypted with Android Keystore/i);
});
test('Vercel and Firebase send baseline browser security headers',()=>{
  const v=JSON.parse(fs.readFileSync('vercel.json','utf8'));
  const f=JSON.parse(fs.readFileSync('firebase.json','utf8'));
  const required=['X-Content-Type-Options','X-Frame-Options','Referrer-Policy','Permissions-Policy','Strict-Transport-Security'];
  const vh=v.headers?.flatMap(x=>x.headers||[])||[];
  const fh=f.hosting?.headers?.flatMap(x=>x.headers||[])||[];
  for(const key of required){
    assert.ok(vh.some(x=>x.key===key), 'Vercel missing '+key);
    assert.ok(fh.some(x=>x.key===key), 'Firebase missing '+key);
  }
});
test('server Gemini logs contain diagnostics only, not prompt or bearer-token fields',()=>{
  const a=fs.readFileSync('api/gemini.mjs','utf8');
  const edge=fs.readFileSync('supabase/functions/jarvis-gemini/index.ts','utf8');
  for(const source of [a,edge]){
    assert.match(source,/requestId/);
    assert.doesNotMatch(source,/prompt:\s*(?:prompt|body\.prompt|checked\.contents)/);
    assert.doesNotMatch(source,/authorization:\s*match\[1\]/);
  }
});

test('dynamic desktop app labels are escaped before HTML insertion',()=>{
  const a=fs.readFileSync('www/app.js','utf8');
  assert.match(a,/noticeText\.innerHTML = ` <strong>\$\{escapeHTML\(appTitle\)\} Desktop App<\/strong>/);
  assert.match(a,/click to install \$\{escapeHTML\(appTitle\)\} \/ open in Chrome/);
});
test('privacy policy identifies the live market data providers used by the app',()=>{
  const a=fs.readFileSync('www/app.js','utf8');
  const p=fs.readFileSync('www/privacy.html','utf8');
  assert.match(a,/https:\/\/api\.coingecko\.com\/api\/v3\/simple\/price/);
  assert.match(a,/https:\/\/open\.er-api\.com\/v6\/latest\/USD/);
  assert.match(p,/<strong>CoinGecko:<\/strong>/);
  assert.match(p,/<strong>ExchangeRate-API \(open\.er-api\.com\):<\/strong>/);
});
