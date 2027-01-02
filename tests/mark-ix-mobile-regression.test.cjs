'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', 'www');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('Mark IX keeps its command station outside the dashboard grid', () => {
  assert.match(read('mark-ix.js'), /node !== commandStation/);
});

test('mobile header is compact and keeps controls horizontal', () => {
  const css = read('mark-ix.css');
  assert.match(css, /body>header\.cad-frame/);
  assert.match(css, /grid-template-columns:36px minmax\(0,1fr\) 132px/);
  assert.match(css, /white-space:nowrap!important/);
});

test('literal newline artifact is removed and Tailwind is locally compiled', () => {
  const html = read('index.html');
  assert.ok(!html.includes('\\n<!-- JARVIS MOTION SYSTEM'));
  assert.doesNotMatch(html, /cdn\.tailwindcss\.com/);
  assert.match(html, /href="\.\/tailwind\.generated\.css"/);
  assert.ok(fs.existsSync(path.join(root, 'tailwind.generated.css')));
});

test('hidden browser iframes do not contact external sites during startup', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.match(html, /id="chrome-direct-iframe" src="about:blank" loading="lazy"/);
  assert.match(html, /id="inapp-browser-iframe" src="about:blank" loading="lazy"/);
  assert.match(app, /iframe\.getAttribute\('src'\) === 'about:blank'/);
  assert.doesNotMatch(app, /cdn\.tailwindcss\.com/);
});

test('app startup has no dangling copy control and cache v4 includes local CSS', () => {
  const app = read('app.js');
  const sw = read('sw.js');
  assert.doesNotMatch(app, /copyFullHtmlBtn/);
  assert.match(sw, /jarvis-mark9-aurora-v5/);
  assert.match(sw, /tailwind\.generated\.css/);
});
