'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const app = fs.readFileSync('www/app.js', 'utf8');
const html = fs.readFileSync('www/index.html', 'utf8');

test('arcade animation starts only when its panel and parent hub are visible', () => {
  assert.match(app, /function syncEnjoyGameLoop\(\)/);
  assert.match(app, /!panel\.classList\.contains\('hidden'\)/);
  assert.match(app, /!appHubModal\.classList\.contains\('hidden'\)/);
  assert.match(app, /!document\.hidden/);
  assert.match(app, /if \(visible && !enjoyLoopRunning\)\s*\{\s*enjoyLoopRunning = true;\s*lastEnjoyFrameAt = 0;\s*enjoyAnimationFrame = requestAnimationFrame\(renderEnjoyGameLoop\);/);
  assert.match(app, /cancelAnimationFrame\(enjoyAnimationFrame\)/);
  assert.match(app, /const frameDeltaMs = lastEnjoyFrameAt[\s\S]*?frameTime - lastEnjoyFrameAt/);
  assert.match(app, /const frameScale = frameDeltaMs \/ \(1000 \/ 60\)/);
  assert.match(app, /d\.y \+= d\.vy \* frameScale/);
  assert.match(app, /lastEnjoyFrameAt = 0/);
  assert.doesNotMatch(app, /\n\s*renderEnjoyGameLoop\(\);/);
});

test('arcade animation pauses when changing hub tabs or closing the hub', () => {
  assert.match(app, /syncJarvisAdPlacement\(tabName\);\s*syncEnjoyGameLoop\(\);/);
  assert.match(app, /syncJarvisAdPlacement\('home'\);\s*syncEnjoyGameLoop\(\);/);
  assert.match(app, /document\.addEventListener\('visibilitychange', syncEnjoyGameLoop\)/);
  assert.match(app, /window\.addEventListener\('pagehide'/);
  assert.match(app, /window\.addEventListener\('pageshow', syncEnjoyGameLoop\)/);
});

test('mobile arcade input uses bounded pointer coordinates and canvas-local touch handling', () => {
  assert.match(app, /function moveRepulsorShip\(clientX\)/);
  assert.match(app, /Math\.max\(14, Math\.min\(enjoyCanvas\.width - 14/);
  assert.match(app, /enjoyCanvas\.addEventListener\('pointermove'/);
  assert.match(app, /enjoyCanvas\.addEventListener\('pointerdown'/);
  assert.doesNotMatch(app, /enjoyCanvas\.addEventListener\('touchmove'/);
  assert.match(html, /#enjoyGameCanvas \{ touch-action:none; overscroll-behavior:contain; \}/);
});

test('arcade canvas provides focused keyboard steering and an accessible instruction', () => {
  assert.match(app, /enjoyCanvas\.addEventListener\('keydown'/);
  assert.match(app, /event\.key === 'ArrowLeft' \|\| event\.key === 'ArrowRight'/);
  assert.match(html, /id="enjoyGameCanvas"[^>]*tabindex="0"[^>]*role="application"/);
  assert.match(html, /aria-label="Repulsor drone dodger\. Move a finger or pointer horizontally to steer; use the left and right arrow keys when focused\."/);
});

test('entertainment panel includes an interactive game, soundboard, and local trivia', () => {
  assert.match(html, /id="hub-panel-enjoy"/);
  assert.match(html, /id="enjoyGameCanvas"/);
  assert.match(html, /id="game-best-score-val"/);
  assert.match(app, /let repulsorBestScore = 0/);
  assert.match(app, /repulsorBestScore = repulsorScore/);
  assert.match(html, /class="dj-pad-btn/);
  assert.match(html, /id="tell-joke-btn"/);
  assert.match(app, /function tellJarvisJokeOrTrivia\(\)/);
  assert.match(app, /osc\.start\(now\)/);
});
