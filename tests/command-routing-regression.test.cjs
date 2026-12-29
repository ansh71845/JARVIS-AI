'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'www/app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
const sw = fs.readFileSync(path.join(root, 'www/sw.js'), 'utf8');
const routing = require('../www/command-routing.js');

test('workspace history bindings initialize before the workspace can open or lock', () => {
  const declarations = [...app.matchAll(/\blet\s+archerCmdHistory\b/g)];
  assert.equal(declarations.length, 1, 'command history must have one lexical declaration');
  const declaration = declarations[0].index;
  const lockFunction = app.indexOf('function lockWorkspace()');
  const openFunction = app.indexOf('async function openWorkspace(namespace)');
  assert.ok(declaration >= 0 && declaration < lockFunction, 'history binding must be initialized before lockWorkspace');
  assert.ok(declaration < openFunction, 'history binding must be initialized before openWorkspace');
});

test('command processing always recovers from thrown command and memory errors', () => {
  const start = app.indexOf('const origProcessCommandOpenClaw = processCommand;');
  const end = app.indexOf('// <!-- OPENCLAW_ARCHER_INTEGRATION_END -->', start);
  assert.ok(start >= 0 && end > start, 'expected wrapped command processor');
  const wrapper = app.slice(start, end);
  assert.match(wrapper, /if\s*\(state\.isProcessing\)\s*\{\s*await origProcessCommandOpenClaw\(rawInput\);\s*return;/);
  assert.match(wrapper, /catch\s*\(error\)/);
  assert.match(wrapper, /finally\s*\{\s*state\.isProcessing = false;/);
  assert.match(wrapper, /waveformMode\.textContent = 'STANDBY'/);
});

test('rejected Android native app handoff leaves a real HTTPS browser fallback', () => {
  const start = app.indexOf('function setExternalAppWebFallback(');
  const end = app.indexOf('// Pure External Link & Share Handlers', start);
  assert.ok(start >= 0 && end > start);
  const bridge = app.slice(start, end);
  assert.match(bridge, /linkEl\.href = webUrl/);
  assert.match(bridge, /linkEl\.target = '_blank'/);
  assert.match(bridge, /linkEl\.rel = 'noopener noreferrer'/);
  assert.match(bridge, /linkEl\.onclick = null/);
  assert.match(bridge, /nativeBridgeReady/);
  assert.doesNotMatch(bridge, /linkEl\.href = isAndroid \? '#launch-native-app' : webUrl/);
});

test('command routing helper is loaded before the app and included in the PWA cache', () => {
  const routerScript = html.indexOf('./command-routing.js');
  const appScript = html.indexOf('./app.js');
  assert.ok(routerScript >= 0 && appScript > routerScript);
  assert.match(sw, /const CACHE_NAME = ['"]jarvis-mark8-os-v\\d+['"]/);
  assert.match(sw, /\.\/command-routing\.js/);
});

test('account and high-use controls have explicit event handlers', () => {
  const expected = [
    "document.getElementById('jarvis-signin-btn')?.addEventListener('click'",
    "document.getElementById('jarvis-signup-btn')?.addEventListener('click'",
    "signOutButton?.addEventListener('click'",
    "deleteAccountButton?.addEventListener('click'",
    "continueAccessButton?.addEventListener('click'",
    "toggleWakeBtn?.addEventListener('click'",
    "micBtn.addEventListener('click'",
    "clearFeedBtn.addEventListener('click'"
  ];
  for (const source of expected) assert.ok(app.includes(source), 'missing event route: ' + source);
});

test('shared button groups have delegated or class-based event handlers', () => {
  for (const selector of [
    '.open-hub-tab', '.hub-tab-btn', '.subapp-tab-btn', '.preset-btn',
    '.world-node-btn', '.core-mode-btn', '.viz-layer-btn', '.yt-direct-pick',
    '.yt-channel-btn', '.dj-pad-btn', '.tunes-track-btn', '.cap-file-btn'
  ]) {
    assert.ok(app.includes("querySelectorAll('" + selector + "')") ||
      app.includes('querySelectorAll("' + selector + '")'), 'missing delegated group handler: ' + selector);
  }
});

test('native speech capture cannot create concurrent recognition sessions', () => {
  assert.match(app, /let nativeSpeechCapturePending = false/);
  assert.match(app, /if \(nativeSpeechCapturePending \|\| isMicListening\)/);
  assert.match(app, /if \(captureId !== nativeSpeechCaptureId\) return/);
  assert.match(app, /finally \{\s*if \(captureId === nativeSpeechCaptureId\) nativeSpeechCapturePending = false;/);
});

test('browser speech capture stops and invalidates the prior session before starting another', () => {
  assert.match(app, /if \(activeRecognition\) \{\s*const previousRecognition = activeRecognition;\s*activeRecognition = null;\s*try \{ previousRecognition\.stop\(\); \}/);
  assert.match(app, /recognition\.onresult = \(ev\) => \{\s*if \(activeRecognition !== recognition\) return;/);
  assert.match(app, /recognition\.onend = \(\) => \{\s*if \(activeRecognition !== recognition\) return;\s*activeRecognition = null;/);
});
test('YouTube open-only commands do not search for the word YouTube', () => {
  assert.equal(routing.extractYouTubeQuery('open YouTube'), '');
  assert.equal(routing.extractYouTubeQuery('Hey Jarvis, open YouTube'), '');
  assert.equal(routing.extractYouTubeQuery('YouTube'), '');
});

test('YouTube search and media commands preserve only the requested search text', () => {
  assert.equal(routing.extractYouTubeQuery('search YouTube for lofi music'), 'lofi music');
  assert.equal(routing.extractYouTubeQuery('open YouTube and search for weather radar'), 'weather radar');
  assert.equal(routing.extractYouTubeQuery('play jazz on YouTube'), 'jazz');
  assert.equal(routing.extractYouTubeQuery('play jazz'), 'jazz');
});

test('Chrome open-only commands launch the browser without searching its app name', () => {
  assert.equal(routing.extractChromeQuery('open Chrome'), '');
  assert.equal(routing.extractChromeQuery('open Google Chrome'), '');
  assert.equal(routing.extractChromeQuery('open browser'), '');
});

test('explicit Spotify launch commands are separated from YouTube commands', () => {
  assert.equal(routing.extractSpotifyQuery('open Spotify'), '');
  assert.equal(routing.extractSpotifyQuery('open music'), '');
  assert.equal(routing.extractSpotifyQuery('search Spotify for ambient focus'), 'ambient focus');
  assert.equal(routing.extractSpotifyQuery('open Spotify and search for jazz'), 'jazz');
  assert.equal(routing.extractSpotifyQuery('play jazz on Spotify'), 'jazz');
});

test('app routes Spotify explicitly and never launches a default unrelated media search', () => {
  assert.match(app, /lower\.includes\('youtube'\)[\s\S]{0,180}?!lower\.includes\('spotify'\)/);
  assert.match(app, /extractSpotifyQuery\(q\)/);
  assert.match(app, /if \(q\) fetchAndRenderLiveMediaResults\(q, appName\)/);
  assert.doesNotMatch(app, /fetchAndRenderLiveMediaResults\(q \|\| 'Synthwave'/);
});
test('Chrome search commands extract the actual user query', () => {
  assert.equal(routing.extractChromeQuery('search Google for weather Surat'), 'weather Surat');
  assert.equal(routing.extractChromeQuery('open Chrome and search for school timetable'), 'school timetable');
  assert.equal(routing.extractChromeQuery('browse robotics projects'), 'robotics projects');
});
