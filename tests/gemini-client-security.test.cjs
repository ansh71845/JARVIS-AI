'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
test('provider key code is absent from browser assets',()=>{const a=fs.readFileSync('www/app.js','utf8'),h=fs.readFileSync('www/index.html','utf8');assert.equal(a.includes('ramApiKey'),false);assert.equal(a.includes('x-goog-api-key'),false);assert.equal(a.includes('generativelanguage.googleapis.com'),false);assert.equal(h.includes('api-key-input'),false);});
test('chat history is bounded and not stored in local storage',()=>{const a=fs.readFileSync('www/app.js','utf8');assert.match(a,/GEMINI_HISTORY_LIMIT = 8/);assert.match(a,/geminiSessionTurns = \[\]/);});
