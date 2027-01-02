'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'www/app.js'), 'utf8');

const unique = values => [...new Set(values)];

test('every menu destination resolves to an existing hub panel', () => {
  const destinations = unique([...html.matchAll(/data-hub=["']([^"']+)["']/g)].map(match => match[1]));
  const panels = unique([...html.matchAll(/id=["']hub-panel-([^"']+)["']/g)].map(match => match[1]));
  assert.ok(destinations.length >= 15, 'expected the full application menu');
  assert.deepEqual(destinations.filter(destination => !panels.includes(destination)), []);
});

test('every in-hub tab resolves to an existing hub panel', () => {
  const tabs = unique([...html.matchAll(/data-tab=["']([^"']+)["']/g)].map(match => match[1]));
  const panels = unique([...html.matchAll(/id=["']hub-panel-([^"']+)["']/g)].map(match => match[1]));
  assert.ok(tabs.length >= 15, 'expected all in-hub tabs');
  assert.deepEqual(tabs.filter(tab => !panels.includes(tab)), []);
});

test('menu buttons and tab buttons have delegated application handlers', () => {
  assert.match(app, /querySelectorAll\('\.open-hub-tab'\)[\s\S]{0,250}openHubModal\(btn\.getAttribute\('data-hub'\)/);
  assert.match(app, /querySelectorAll\('\.hub-tab-btn'\)[\s\S]{0,300}switchHubTab\(btn\.getAttribute\('data-tab'\)\)/);
  assert.match(app, /function openHubModal\(tabName = 'calendar'\)/);
  assert.match(app, /function switchHubTab\(tabName\)/);
  assert.match(app, /getElementById\(\`hub-panel-\$\{tabName\}\`\)/);
});

test('mobile menu control has an accessible toggle and a real target', () => {
  assert.match(html, /id="mobile-menu-toggle"/);
  assert.match(html, /id="primary-dock"/);
  assert.match(app, /mobile-menu-toggle/);
  assert.match(app, /primary-dock/);
  assert.match(app, /aria-expanded/);
});

test('quick-access shortcuts resolve to the same real hub destinations', () => {
  const quick = [...html.matchAll(/<button\b([^>]*data-hub=["']([^"']+)["'][^>]*)>([\s\S]*?)<\/button>/gi)];
  assert.ok(quick.length >= 25, 'primary menu and quick-access shortcuts should be present');
  const panels = new Set([...html.matchAll(/id=["']hub-panel-([^"']+)["']/g)].map(match => match[1]));
  for (const match of quick) assert.ok(panels.has(match[2]), 'missing panel for ' + match[2]);
});

test('AI-disabled build does not market local previews as autonomous AI or full-stack generation', () => {
  assert.match(html, /WEBSITE BUILDER/);
  assert.match(html, /LOCAL WORKFLOW PREVIEW/);
  assert.match(html, /FILE &amp; FINANCE LAB/);
  assert.doesNotMatch(html, /AI WEB DEV|AUTONOMOUS MULTI-AGENT AI SWARM|AI WEB DEVELOPMENT & FULL-STACK CODE GENERATOR/i);
  assert.match(app, /This build does not run independent AI agents/);
  assert.match(app, /LOCAL TEMPLATE PREVIEW READY/);
  assert.match(app, /It has not been published/);
});


test('file lab describes its local inspector accurately and has no dead demo instruction', () => {
  assert.match(html, /LOCAL DOCUMENT, CSV &amp; IMAGE INSPECTOR/);
  assert.match(html, /No AI model is used/);
  assert.match(html, /No file inspected yet/);
  assert.doesNotMatch(html, /RUN DEMO SCAN|AI structural analysis|AI FILE &amp; FINANCE LAB|AI Analytics Dashboard/i);
  assert.match(app, /source: 'LOCAL DOCUMENT INSPECTOR'/);
  assert.doesNotMatch(app, /source: 'AI DOCUMENT SCANNER'/);
  assert.match(app, /supportedTextExtensions/);
  assert.match(app, /Unsupported file type/);
  assert.match(app, /reader\.onerror/);
});

test('unconditional direct event-listener targets exist in the HTML', () => {
  const targets = [...app.matchAll(/getElementById\(['"]([^'"]+)['"]\)\.addEventListener\(['"]([^'"]+)['"]/g)];
  const htmlIds = new Set([...html.matchAll(/\bid=['"]([^'"]+)['"]/g)].map(match => match[1]));
  const missing = targets.map(match => match[1]).filter(id => !htmlIds.has(id));
  assert.deepEqual(missing, []);
});

test('external calendar and mail actions are staged, not falsely reported as synced', () => {
  assert.match(app, /status: 'LOCAL STAGED'/);
  assert.match(app, /Review and save it in Google Calendar/);
  assert.match(app, /Review and send it in Gmail/);
  assert.doesNotMatch(app, /Calendar Event .* Synced!/);
});

test('ICS event titles are escaped and filenames are sanitized', () => {
  assert.match(app, /const icsTitle = title/);
  assert.match(app, /const safeFilename = title/);
  assert.ok(app.includes('`SUMMARY:${icsTitle}`'));
  assert.ok(app.includes('a.download = `${safeFilename}.ics`;'));
});
test('camera and microphone streams are released when the app backgrounds or unloads', () => {
  assert.match(app, /function stopMediaCaptureOnBackground\(\)/);
  assert.match(app, /camStream\.getTracks\(\)\.forEach\(track => track\.stop\(\)\)/);
  assert.match(app, /micStream\.getTracks\(\)\.forEach\(track => track\.stop\(\)\)/);
  assert.match(app, /window\.addEventListener\('pagehide', stopMediaCaptureOnBackground\)/);
  assert.match(app, /if \(document\.hidden\) \{\s*stopMediaCaptureOnBackground\(\)/);
});

test('hub panel IDs are unique', () => {
  const ids = [...html.matchAll(/id=["']hub-panel-([^"']+)["']/g)].map(match => match[1]);
  const duplicates = unique(ids.filter((id, index) => ids.indexOf(id) !== index));
  assert.deepEqual(duplicates, []);
});

test('Mark IX Aurora system replaces the old dark workstation theme', () => {
  const css = fs.readFileSync(path.join(__dirname, '..', 'www', 'mark-ix.css'), 'utf8');
  assert.ok(html.includes('href="./mark-ix.css"'));
  assert.ok(css.includes('--m9-canvas:#edf4f7'));
  assert.ok(css.includes('--m9-sidebar:#102b3d'));
  assert.ok(css.includes('--m9-cyan:#08a9c7'));
  assert.ok(css.includes('--m9-orange:#ef7848'));
  assert.ok(css.includes('font-family:Inter,ui-sans-serif,system-ui'));
  assert.ok(css.includes('#mk9-dashboard-grid'));
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
  assert.doesNotMatch(html, /mark-viii-neutral-workspace|mark-viii-style/);
});

test('native text-to-speech validates input, bounds its startup queue and releases resources on destroy', () => {
  const native = fs.readFileSync(path.join(root, 'android-template/src/main/java/com/stark/jarvis/os/NativeAssistantPlugin.java'), 'utf8');
  assert.match(native, /text\.length\(\) > 4000/);
  assert.match(native, /pendingSpeech\.size\(\) >= 8/);
  assert.match(native, /protected void handleOnDestroy\(\)/);
  assert.match(native, /textToSpeech\.shutdown\(\)/);
  assert.match(native, /pendingSpeech\.clear\(\)/);
});

test('Android camera manifest permission is declared as optional hardware', () => {
  const manifest = fs.readFileSync(path.join(root, 'android-template/AndroidManifest.xml'), 'utf8');
  assert.match(manifest, /android\.permission\.CAMERA/);
  assert.match(manifest, /android\.hardware\.camera" android:required="false"/);
});

test('Capacitor native shell colors match the neutral graphite workspace', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'capacitor.config.json'), 'utf8'));
  assert.equal(config.backgroundColor, '#111820');
  assert.equal(config.plugins.StatusBar.backgroundColor, '#111820');
  assert.equal(config.plugins.SplashScreen.backgroundColor, '#111820');
  assert.equal(config.plugins.SplashScreen.spinnerColor, '#c4a477');
});


test('desktop module selection keeps the Mark IX sidebar visible', () => {
  assert.match(app, /event\.target\.closest\('\.open-hub-tab'\) && window\.matchMedia\('\(max-width: 920px\)'\)\.matches/);
});
