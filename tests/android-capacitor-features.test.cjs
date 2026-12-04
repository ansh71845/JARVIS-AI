'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'www/app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const manifest = fs.readFileSync(path.join(root, 'android-template/AndroidManifest.xml'), 'utf8');

test('Android build includes a Capacitor 6-compatible native speech recognizer', () => {
  assert.equal(pkg.dependencies['@capacitor-community/speech-recognition'], '6.0.0');
  assert.match(app, /Plugins\?\.SpeechRecognition/);
  assert.match(app, /nativeSpeech\.checkPermissions\(\)/);
  assert.match(app, /nativeSpeech\.requestPermissions\(\)/);
  assert.match(app, /nativeSpeech\.start\(/);
  assert.match(app, /partialResults:\s*false/);
  assert.match(app, /popup:\s*true/);
  assert.match(manifest, /android\.permission\.RECORD_AUDIO/);
  assert.match(manifest, /android\.speech\.RecognitionService/);
});

test('microphone errors never ask for notification permission or execute a sample command', () => {
  const voiceStart = app.indexOf('async function startNativeSpeechCapture');
  const voiceEnd = app.indexOf("micBtn.addEventListener('click', startVoiceCapture)", voiceStart);
  assert.ok(voiceStart >= 0 && voiceEnd > voiceStart);
  const voiceCode = app.slice(voiceStart, voiceEnd);
  assert.doesNotMatch(voiceCode, /POST_NOTIFICATIONS|enable notifications permission/i);
  assert.match(voiceCode, /No command was executed|NO COMMAND SENT/);
  assert.match(voiceCode, /processCommand\(cleanCmd\)/);
  assert.doesNotMatch(voiceCode, /runSimulatedVoiceDemo/);
});

test('native location checks and requests location permissions before getting a fix', () => {
  assert.match(app, /Plugins\?\.Geolocation/);
  assert.match(app, /nativeGeolocation\.checkPermissions\(\)/);
  assert.match(app, /nativeGeolocation\.requestPermissions\(\)/);
  assert.match(app, /nativeGeolocation\.getCurrentPosition\(/);
  assert.match(manifest, /android\.permission\.ACCESS_COARSE_LOCATION/);
  assert.match(manifest, /android\.permission\.ACCESS_FINE_LOCATION/);
});

test('location is rendered in the footer and can be refreshed there', () => {
  assert.match(html, /id="footer-location-readout"/);
  assert.match(html, /id="footer-location-meta"/);
  assert.match(html, /id="footer-gps-btn"/);
  assert.match(app, /footerLocation\.textContent\s*=\s*labelStr/);
  assert.match(app, /footer-gps-btn/);
});

test('the Web Speech API remains a fallback for supported browsers', () => {
  assert.match(app, /window\.SpeechRecognition\s*\|\|\s*window\.webkitSpeechRecognition/);
});

test('Android wake mode does not pretend to support an always-on background microphone', () => {
  assert.match(app, /Always-on wake-word listening is not enabled in this Android build/);
  assert.match(app, /Use SPEAK for a one-shot command/);
});

test('automatic GPS refresh requires prior in-app consent', () => {
  assert.match(app, /jarvis_gps_consent_v1/);
  assert.match(app, /localStorage\.setItem\('jarvis_gps_consent_v1', 'true'\)/);
  assert.match(app, /Location consent needed/);
});

test('static HTML buttons and forms have JavaScript wiring references', () => {
  const ids = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map(match => match[1]);
  const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  assert.deepEqual(duplicates, []);

  const buttons = [...html.matchAll(/<button\\b[^>]*>/gi)].map(match => match[0]);
  const buttonIds = buttons.map(button => (button.match(/\\bid=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
  const unreferencedButtons = buttonIds.filter(id => !app.includes(id));
  assert.deepEqual(unreferencedButtons, []);

  const forms = [...html.matchAll(/<form\\b[^>]*>/gi)].map(match => match[0]);
  const formIds = forms.map(form => (form.match(/\\bid=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
  const unreferencedForms = formIds.filter(id => !app.includes(id));
  assert.deepEqual(unreferencedForms, []);
});
