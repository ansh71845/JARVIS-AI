'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const www = path.join(root, 'www');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

function pngDimensions(relative) {
  const bytes = fs.readFileSync(path.join(root, relative));
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', relative + ' must be a PNG');
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test('PWA manifest has valid identity, install metadata, and fetchable icon variants', () => {
  const manifest = JSON.parse(read('www/manifest.json'));
  assert.ok(manifest.name);
  assert.ok(manifest.short_name);
  assert.ok(manifest.description);
  assert.ok(manifest.start_url);
  assert.ok(manifest.scope);
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.dir, 'ltr');
  assert.ok(Array.isArray(manifest.categories) && manifest.categories.length > 0);

  const anyIcons = manifest.icons.filter(icon => (icon.purpose || 'any').split(/\s+/).includes('any'));
  const maskableIcons = manifest.icons.filter(icon => (icon.purpose || '').split(/\s+/).includes('maskable'));
  assert.ok(anyIcons.some(icon => icon.sizes.split(/\s+/).includes('192x192')), '192px any-purpose PNG is required');
  assert.ok(anyIcons.some(icon => icon.sizes.split(/\s+/).includes('512x512')), '512px any-purpose PNG is recommended');
  assert.ok(maskableIcons.some(icon => icon.sizes.split(/\s+/).includes('512x512')), '512px maskable icon is required for a maskable presentation');

  for (const icon of manifest.icons) {
    assert.equal(icon.type, 'image/png');
    assert.ok(icon.src.startsWith('./'), 'icons must remain same-origin relative paths');
    const file = path.join('www', icon.src.replace(/^\.\//, ''));
    const actual = pngDimensions(file);
    const declared = icon.sizes.split(/\s+/).filter(size => size !== 'any');
    assert.ok(declared.includes(actual.width + 'x' + actual.height), icon.src + ' size must match its PNG dimensions');
  }
});

test('PWA shortcuts launch real JARVIS controls and use fetchable icons', () => {
  const manifest = JSON.parse(read('www/manifest.json'));
  assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 2);
  const urls = manifest.shortcuts.map(item => item.url);
  assert.ok(urls.some(url => url.includes('pwa_action=briefing')));
  assert.ok(urls.some(url => url.includes('pwa_action=diagnostics')));

  for (const shortcut of manifest.shortcuts) {
    assert.ok(shortcut.name && shortcut.url);
    assert.ok(Array.isArray(shortcut.icons) && shortcut.icons.length > 0);
    for (const icon of shortcut.icons) {
      const file = path.join('www', icon.src.replace(/^\.\//, ''));
      assert.ok(fs.existsSync(file), 'shortcut icon must be fetchable: ' + icon.src);
      const actual = pngDimensions(file);
      assert.ok(icon.sizes.split(/\s+/).includes(actual.width + 'x' + actual.height));
    }
  }

  const runtime = read('www/pwa-runtime.js');
  assert.match(runtime, /quick-briefing-btn/);
  assert.match(runtime, /quick-diag-btn/);
});

test('share target uses POST and one-time service-worker storage, never automatic AI upload', () => {
  const manifest = JSON.parse(read('www/manifest.json'));
  assert.equal(manifest.share_target.method, 'POST');
  assert.equal(manifest.share_target.enctype, 'application/x-www-form-urlencoded');
  assert.equal(manifest.share_target.action, './share-target');

  const worker = read('www/sw.js');
  const runtime = read('www/pwa-runtime.js');
  assert.match(worker, /request\.method === 'POST'/);
  assert.match(worker, /request\.formData\(\)/);
  assert.match(worker, /JARVIS_READ_SHARED_CONTENT/);
  assert.match(worker, /cache\.delete\(key\)/);
  assert.match(runtime, /JARVIS_READ_SHARED_CONTENT/);
  assert.match(runtime, /textContent = value/);
  assert.doesNotMatch(runtime, /localStorage\.setItem/);
  assert.doesNotMatch(runtime, /api\/gemini/);
});

test('service worker is registered and caches every local deferred script', () => {
  const html = read('www/index.html');
  const worker = read('www/sw.js');
  assert.match(html, /<link[^>]+rel="manifest"[^>]+href="\.\/manifest\.json"/);
  const runtime = read('www/pwa-runtime.js');
  assert.match(runtime, /navigator\.serviceWorker\.register\('\.\/sw\.js'/);

  const scriptSources = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)]
    .map(match => match[1])
    .filter(src => src.startsWith('./'));
  for (const src of scriptSources) {
    const normalized = src.replace(/^\.\//, '');
    assert.ok(worker.includes("'./" + normalized + "'"), 'service worker app shell must cache ' + src);
    assert.ok(fs.existsSync(path.join(www, normalized)), 'script must exist: ' + src);
  }

  assert.match(worker, /const CACHE_NAME = 'jarvis-mark9-aurora-v1'/);
  assert.match(worker, /'\.\/mark-ix\.css'/);
  assert.match(worker, /'\.\/mark-ix\.js'/);
  assert.match(worker, /cache\.addAll\(APP_SHELL\)/);
  assert.match(worker, /request\.mode === 'navigate'/);
  assert.match(worker, /caches\.match\(request\)/);
  assert.match(worker, /url\.pathname\.startsWith\('\/api\/'\)/);
});


test('PWA manifest includes a real mobile screenshot and Mark VIII mobile visual layer', () => {
  const manifest = JSON.parse(read('www/manifest.json'));
  assert.ok(Array.isArray(manifest.screenshots) && manifest.screenshots.length > 0);
  const mobile = manifest.screenshots.find(item => item.form_factor === 'narrow');
  assert.ok(mobile, 'a narrow mobile screenshot is required');
  assert.equal(mobile.src, './screenshots/jarvis-home-mobile.webp');
  assert.equal(mobile.sizes, '320x635');
  assert.equal(mobile.type, 'image/webp');
  assert.ok(fs.existsSync(path.join(www, mobile.src.replace(/^\.\//, ''))), 'manifest screenshot must be fetchable');

  const html = read('www/index.html');
  assert.match(html, /id="mark-viii-style"/);
  assert.match(html, /radial-gradient/);
  assert.match(html, /@media \(max-width:1023px\)/);
  assert.doesNotMatch(html.slice(html.indexOf('<style id="mark-viii-style">'), html.indexOf('</style>', html.indexOf('<style id="mark-viii-style">'))), /purple|violet|#a99af7|rgba\(102,82,170/i, 'Mark VIII styling must not use purple gradients');
  assert.match(html, /id="mobile-menu-toggle"/);
  assert.match(html, /id="io-drawer-data-link" aria-disabled="true" tabindex="-1"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /family=Saira\+Condensed/);
  assert.match(html, /family=Teko/);
  assert.match(html, /font-family:'Saira Condensed'/);
  assert.match(html, /font-family:'Teko'/);
  assert.match(html, /justify-content:flex-start !important/);
  assert.match(html, /main \.stark-launcher > span:first-child/);
  const worker = read('www/sw.js');
  assert.match(worker, /jarvis-mark8-os-v[0-9]+/);
  assert.match(worker, /\.\/safe-math\.js/);
  assert.match(worker, /\.\/exosuit-3d\.js/);
  assert.match(worker, /\.\/screenshots\/jarvis-home-mobile\.webp/);
});

test('PWA JavaScript assets parse without syntax errors', () => {
  for (const relative of ['www/sw.js', 'www/pwa-runtime.js', 'www/exosuit-3d.js']) {
    assert.doesNotThrow(() => new vm.Script(read(relative), { filename: relative }), relative);
  }
});
