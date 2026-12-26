'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'www', 'app.js'), 'utf8');

test('live command transcript has a bounded DOM node count', () => {
  assert.match(app, /const MAX_VISIBLE_CHAT_MESSAGES = 80;/);
  assert.match(
    app,
    /messagesContainer\.appendChild\(item\);\s*while \(messagesContainer\.children\.length > MAX_VISIBLE_CHAT_MESSAGES\)\s*\{\s*messagesContainer\.firstElementChild\?\.remove\(\);\s*\}/
  );
});

test('chat transcript is page-memory only and no external generative-AI conversation buffer exists', () => {
  assert.doesNotMatch(app, /geminiSessionTurns|GEMINI_HISTORY_LIMIT|GEMINI_API_ENDPOINT/);
  assert.match(app, /state\.lastQueryContext = ''/);
  assert.doesNotMatch(app, /localStorage\.(?:getItem|setItem)\([^\n]*(?:chat.*history|conversation.*history)/i);
});
