'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'www', 'app.js'), 'utf8');

test('live chat transcript has a bounded DOM node count', () => {
  assert.match(app, /const MAX_VISIBLE_CHAT_MESSAGES = 80;/);
  assert.match(
    app,
    /messagesContainer\.appendChild\(item\);\s*while \(messagesContainer\.children\.length > MAX_VISIBLE_CHAT_MESSAGES\)\s*\{\s*messagesContainer\.firstElementChild\?\.remove\(\);\s*\}/
  );
});

test('Gemini context remains separately bounded', () => {
  assert.match(app, /const GEMINI_HISTORY_LIMIT = 8;/);
  assert.match(app, /geminiSessionTurns\.slice\(-GEMINI_HISTORY_LIMIT\)/);
});
