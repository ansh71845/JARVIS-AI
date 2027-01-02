'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('JARVIS visual refresh keeps motion purposeful and responsive', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
  assert.match(html, /JARVIS MOTION SYSTEM: restrained ambient depth/);
  assert.match(html, /#coreSceneStage::after/);
  assert.match(html, /#messages-container\s*>\s*div/);
  assert.match(html, /#primary-dock:not\(\.hidden\)/);
  assert.match(html, /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(html, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.match(html, /animation:jarvis-atmosphere 14s ease-in-out 1 both/);
  assert.match(html, /animation:jarvis-core-scan 3\.8s ease-in-out 1 both/);
});


test('Mark VIII command deck promotes the live command and voice controls', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
  assert.match(html, /id="jarvis-command-deck"/);
  assert.match(html, /id="jarvis-command-mount"/);
  const controller = fs.readFileSync(path.join(__dirname, '..', 'www', 'mark-viii-command-deck.js'), 'utf8');
  assert.match(html, /src="\\.\\/mark-viii-command-deck\\.js" defer/);
  assert.match(controller, /appendChild\\(node\\)/);
  assert.match(html, /id="jarvis-quick-diagnostic"/);
  assert.match(controller, /form\.requestSubmit\(\)/);
});

test('Mark VIII overrides legacy motion suppression while respecting reduced motion', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8');
  const finalStyle = html.slice(html.lastIndexOf('id="mark-viii-command-deck-fix"'));
  assert.match(finalStyle, /body::before\{display:block!important/);
  assert.match(finalStyle, /body \.laser-scanner\{display:block!important/);
  assert.match(finalStyle, /#primary-dock:not\(\.hidden\)\{display:grid!important/);
  assert.match(finalStyle, /@media\(prefers-reduced-motion:reduce\)/);
});
