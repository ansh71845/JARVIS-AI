'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const html = fs.readFileSync('www/index.html', 'utf8');
const app = fs.readFileSync('www/app.js', 'utf8');

function buttonTags(source) {
  return [...source.matchAll(/<button\\b[^>]*>/gi)].map(match => match[0]);
}

test('every ID-addressable button is referenced by the application controller', () => {
  const buttons = buttonTags(html);
  const ids = buttons
    .map(button => button.match(/\\bid=["']([^"']+)["']/i)?.[1])
    .filter(Boolean);
  assert.ok(ids.length > 0, 'expected ID-addressable buttons');
  assert.equal(new Set(ids).size, ids.length, 'button IDs must be unique');

  const missing = ids.filter(id => !app.includes(id));
  assert.deepEqual(missing, [], 'buttons with no app-controller reference');
});

test('actionable data attributes are consumed by application logic', () => {
  const buttons = buttonTags(html);
  const attributes = new Set();
  for (const button of buttons) {
    for (const match of button.matchAll(/\\b(data-[\\w-]+)=/g)) {
      attributes.add(match[1]);
    }
  }

  // data-yt-name is display-only metadata; playback uses data-yt-vid.
  attributes.delete('data-yt-name');
  const missing = [...attributes].filter(attribute => !app.includes(attribute));
  assert.deepEqual(missing, [], 'button data attributes with no controller reference');
});

test('core controls retain explicit actions and platform-safe fallbacks', () => {
  for (const selector of [
    "clearFeedBtn.addEventListener('click'",
    "micBtn.addEventListener('click'",
    "attachBtn.addEventListener('click'",
    "powerOnBtn.addEventListener('click'",
    "sysRebootBtn.addEventListener('click'",
    "iotLightsBtn.addEventListener('click'",
    "iotDoorBtn.addEventListener('click'",
    "iotDndBtn.addEventListener('click'",
    "startCallBtn.addEventListener('click'",
    "endCallBtn.addEventListener('click'",
    "runCodeBtn.addEventListener('click'"
  ]) {
    assert.ok(app.includes(selector), 'missing action: ' + selector);
  }

  assert.match(app, /function startNativeSpeechCapture\\(/);
  assert.match(app, /function startJarvisPhoneCall\\(/);
  assert.match(app, /function buildPrivacySafeStandaloneHtml\\(/);
  assert.match(app, /function runSimulatedVoiceDemo\\(/);
  assert.match(html, /id="coreCanvas"/);
  assert.match(html, /id="coreSceneCanvas"/);
});

test('simulated device controls remain explicitly identified as simulations', () => {
  assert.match(html, /SMART ENVIRONMENT[\\s\\S]{0,100}SIMULATOR/i);
  assert.match(app, /VOICE SIMULATOR/);
  assert.match(app, /SYNTHETIC TACTICAL RADAR/);
});
