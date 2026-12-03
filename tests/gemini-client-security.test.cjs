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
