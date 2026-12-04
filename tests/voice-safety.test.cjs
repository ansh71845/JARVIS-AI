'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'www', 'app.js'), 'utf8');

test('microphone errors never start the simulated command demo', () => {
  const start = app.indexOf('activeRecognition.onerror = (err) => {');
  const end = app.indexOf('activeRecognition.onend =', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const handler = app.slice(start, end);
  assert.match(handler, /No command was executed/);
  assert.doesNotMatch(handler, /runSimulatedVoiceDemo|processCommand\s*\(/);
});

test('wake mode dispatches only final transcripts with an explicit wake phrase', () => {
  const start = app.indexOf('instance.onresult = (ev) => {', app.indexOf('EXPLICIT WAKE-WORD LISTENER'));
  const end = app.indexOf('instance.onerror =', start);
  assert.notEqual(start, -1);
  assert.notEqual(end, -1);
  const handler = app.slice(start, end);
  assert.match(handler, /if \(!result\.isFinal\) continue/);
  assert.match(handler, /transcript\.match\(\/\^\(\?:hey\\s\+jarvis\|ok\\s\+jarvis\|jarvis\)/);
  assert.match(handler, /if \(!command\) continue/);
  assert.doesNotMatch(handler, /processCommand\(cleaned \|\| last\)/);
});

test('one-shot speech executes only a non-empty final transcript', () => {
  const start = app.indexOf('activeRecognition.onresult = (ev) => {');
  const end = app.indexOf('activeRecognition.onerror =', start);
  const handler = app.slice(start, end);
  assert.match(handler, /if \(finalText\.trim\(\)\)/);
  assert.match(handler, /if \(!cleanCmd\)/);
  assert.match(handler, /processCommand\(cleanCmd\)/);
});

test('starting one-shot capture stops continuous wake mode first', () => {
  const start = app.indexOf('function startVoiceCapture()');
  assert.notEqual(start, -1);
  assert.match(app.slice(start, start + 180), /if \(wakeActive\) stopWakeListener\(\)/);
});
