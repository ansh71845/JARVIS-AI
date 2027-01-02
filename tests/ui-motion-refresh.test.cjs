'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..', 'www');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('Mark IX replaces accumulated Mark VIII presentation overrides', () => {
  const html = read('index.html');
  const css = read('mark-ix.css');
  assert.match(html, /href="\.\/mark-ix\.css"/);
  assert.doesNotMatch(html, /id="jarvis-command-deck"/);
  assert.doesNotMatch(html, /mark-viii-command-deck/);
  assert.doesNotMatch(html, /Mark VIII restrained visual system|Workstation finish|Mark VIII Motion System/);
  assert.match(css, /--m9-canvas:#edf4f7/);
  assert.match(css, /--m9-sidebar:#102b3d/);
  assert.match(css, /--m9-muted:#536b7a/);
  assert.match(css, /--m9-cyan:#0b7188/);
  assert.match(css, /--m9-orange:#a84e2d/);
  assert.match(css, /#mk9-app-shell/);
  assert.match(css, /#mk9-dashboard-grid/);
});

test('Mark IX composes existing command, navigation and dashboard nodes without replacing feature IDs', () => {
  const html = read('index.html');
  const js = read('mark-ix.js');
  assert.match(html, /id="command-form"/);
  assert.match(html, /id="primary-dock"/);
  assert.match(html, /id="coreSceneStage"/);
  assert.match(html, /id="messages-container"/);
  assert.match(html, /src="\.\/app\.js" defer/);
  assert.match(html, /src="\.\/mark-ix\.js" defer/);
  assert.ok(html.indexOf('./mark-ix.js') < html.indexOf('./app.js'));
  assert.equal((html.match(/src="\.\/mark-ix\.js"/g) || []).length, 1);
  assert.match(html, /href="\\.\\/tailwind\\.generated\\.css"/);\n  assert.doesNotMatch(html, /cdn\\.tailwindcss\\.com/);
  assert.doesNotMatch(html, /cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/r128\/three\.min\.js/);
  assert.match(js, /document\.documentElement\.classList\.add\('mk9-ready'\)/);
  assert.match(js, /main\.id = 'mk9-workspace'/);
  assert.match(js, /navSlot\.appendChild\(nav\)/);
  assert.match(js, /commandStation\.querySelector\('#mk9-command-content'\)\.appendChild\(commandGroup\)/);
  assert.match(js, /dashboard\.appendChild\(section\)/);
  assert.match(js, /new Event\('resize'\)/);
});

test('Mark IX responsive layouts cover desktop, tablet, mobile and reduced motion', () => {
  const css = read('mark-ix.css');
  assert.match(css, /@media\(max-width:1240px\)/);
  assert.match(css, /@media\(max-width:920px\)/);
  assert.match(css, /@media\(max-width:620px\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css, /body\.mk9-nav-open #mk9-sidebar/);
  assert.match(css, /:focus-visible/);
  assert.match(css, /min-height:43px/);
});

test('Mark IX restyles file drawers, account access and system overlays', () => {
  const css = read('mark-ix.css');
  assert.match(css, /#real-io-drawer/);
  assert.match(css, /#biometric-lock-overlay/);
  assert.match(css, /#power-screen-overlay/);
  assert.match(css, /#vault-modal/);
  assert.match(css, /#app-hub-modal/);
});

test('Mark IX stylesheet has balanced CSS blocks', () => {
  const css = read('mark-ix.css').replace(/\/\*[\s\S]*?\*\//g, '');
  let depth = 0;
  for (const char of css) {
    if (char === '{') depth++;
    if (char === '}') depth--;
    assert.ok(depth >= 0, 'CSS closing brace must have a matching opening brace');
  }
  assert.equal(depth, 0, 'All CSS blocks must close');
});


test('3D exosuit library loads near its stage and pauses offscreen rendering', () => {
  const html = read('index.html');
  const exosuit = read('exosuit-3d.js');
  assert.doesNotMatch(html, /three\.js\/r128\/three\.min\.js/);
  assert.match(exosuit, /rootMargin: '260px 0px'/);
  assert.match(exosuit, /script\.async = true/);
  assert.match(exosuit, /visibilityObserver/);
  assert.match(exosuit, /!stageVisible/);
  assert.match(exosuit, /visibilityObserver\.disconnect\(\)/);
});

test('Mark IX first paint guard and dimensional interactions respect reduced motion', () => {
  const css = read('mark-ix.css');
  assert.match(css, /html:not\(\.mk9-ready\) body>main\{visibility:hidden\}/);
  assert.match(css, /perspective:1400px/);
  assert.match(css, /translateZ\(18px\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)/);
});
