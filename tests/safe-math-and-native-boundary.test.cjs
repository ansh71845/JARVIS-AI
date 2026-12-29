'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { evaluate } = require('../www/safe-math.js');

test('safe math evaluates arithmetic with standard precedence', () => {
  assert.equal(evaluate('(120 + 340 + 580) / 2'), 520);
  assert.equal(evaluate('2 + 3 * 4'), 14);
  assert.equal(evaluate('(2 + 3) * 4'), 20);
  assert.equal(evaluate('2 ^ 3 ^ 2'), 512);
  assert.equal(evaluate('-2 ^ 2'), -4);
  assert.equal(evaluate('2^-2'), 0.25);
  assert.equal(evaluate('10 % 3'), 1);
});

test('safe math supports only the pi and e constants', () => {
  assert.ok(Math.abs(evaluate('pi * 2') - Math.PI * 2) < 1e-12);
  assert.ok(Math.abs(evaluate('e') - Math.E) < 1e-12);
  assert.throws(() => evaluate('Math.random()'));
  assert.throws(() => evaluate('process'));
});

test('safe math rejects code, unknown syntax, empty input and division by zero', () => {
  for (const input of [
    '',
    'fetch("https://example.com")',
    'globalThis',
    'window.localStorage',
    '1; alert(1)',
    '1 / 0',
    '4 % 0',
    '2 ** 4',
    '2 +',
    '(2 + 3',
    '1, 2',
    '"hello"',
    '1e1000'
  ]) {
    assert.throws(() => evaluate(input), undefined, 'must reject: ' + input);
  }
});

test('safe math enforces input, token, nesting and numeric-result bounds', () => {
  assert.throws(() => evaluate('1'.repeat(257)), /256 characters/);
  assert.throws(() => evaluate('('.repeat(26) + '1' + ')'.repeat(26)), /nested too deeply/);
  assert.throws(() => evaluate('9 ^ 120'), /numeric range/);
  assert.throws(() => evaluate(Array(70).fill('1').join('+')), /too many parts/);
});

test('the former arbitrary-code sandbox is gone and the app loads the restricted evaluator', () => {
  const app = fs.readFileSync('www/app.js', 'utf8');
  const html = fs.readFileSync('www/index.html', 'utf8');
  const sw = fs.readFileSync('www/sw.js', 'utf8');
  assert.doesNotMatch(app, /new Function\s*\(/);
  assert.doesNotMatch(app, /new Worker\s*\(/);
  assert.match(app, /window\.JarvisSafeMath/);
  assert.match(html, /STARK SAFE MATH PLAYGROUND/);
  assert.match(html, /safe-math\.js/);
  assert.match(html, /Arithmetic only/);
  assert.match(sw, /const CACHE_NAME = ['"]jarvis-mark8-os-v\\d+['"]/);
  assert.match(sw, /\.\/safe-math\.js/);
});

test('Android native plugin no longer exposes arbitrary package-name launching', () => {
  const plugin = fs.readFileSync(
    'android-template/src/main/java/com/stark/jarvis/os/NativeAssistantPlugin.java',
    'utf8'
  );
  const app = fs.readFileSync('www/app.js', 'utf8');
  assert.doesNotMatch(plugin, /void launchApp\s*\(/);
  assert.match(plugin, /void openExternalApp\s*\(/);
  assert.match(plugin, /isSupportedNativeScheme\(scheme\)/);
  assert.match(plugin, /equalsIgnoreCase\("whatsapp"\)/);
  assert.match(plugin, /equalsIgnoreCase\("vnd\.youtube"\)/);
  assert.match(plugin, /equalsIgnoreCase\("instagram"\)/);
  assert.match(plugin, /Only HTTPS web destinations are allowed/);
  assert.match(app, /openExternalApp\(\{ appName, webUrl, nativeUri:/);
});

test('Content Security Policy blocks inline scripts and dynamically evaluated scripts on all builds', () => {
  const html = fs.readFileSync('www/index.html', 'utf8');
  const pwa = fs.readFileSync('www/pwa-runtime.js', 'utf8');
  const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const firebase = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
  const meta = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
  assert.ok(meta, 'Android WebView must receive a CSP meta policy');
  const metaPolicy = meta[1];
  const vercelPolicy = vercel.headers[0].headers.find(h => h.key === 'Content-Security-Policy')?.value;
  const firebasePolicy = firebase.hosting.headers[0].headers.find(h => h.key === 'Content-Security-Policy')?.value;
  assert.equal(vercelPolicy, metaPolicy);
  assert.equal(firebasePolicy, metaPolicy);
  assert.match(metaPolicy, /script-src 'self'/);
  assert.doesNotMatch(metaPolicy, /script-src[^;]*(?:unsafe-inline|unsafe-eval)/);
  assert.match(metaPolicy, /object-src 'none'/);
  assert.match(metaPolicy, /frame-ancestors 'none'/);
  assert.match(metaPolicy, /connect-src[^;]*hweqbajbyavvtlrllatv\.supabase\.co/);
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi)];
  assert.equal(inlineScripts.length, 0, 'no inline scripts should remain');
  assert.match(pwa, /navigator\.serviceWorker\.register\('\.\/sw\.js'/);
});

test('direct Capacitor dependencies are pinned to exact tested versions', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  for (const [name, version] of Object.entries({
    ...pkg.dependencies,
    ...pkg.devDependencies
  })) {
    if (name.startsWith('@capacitor/')) {
      assert.match(version, /^\d+\.\d+\.\d+$/, name + ' must use an exact version');
    }
  }
  const build = fs.readFileSync('.github/workflows/build-android-apk.yml', 'utf8');
  const audit = fs.readFileSync('.github/workflows/audit-checks.yml', 'utf8');
  assert.match(build, /node-version: 22/);
  assert.match(audit, /node-version: 22/);
  assert.match(build, /permissions:\s*\n\s*contents: read/);
  assert.doesNotMatch(build, /release:\s*[\r\n]+\s*types:\s*\[published\]/);
  assert.doesNotMatch(build, /softprops\/action-gh-release/);
  for (const workflow of [build, audit]) {
    assert.doesNotMatch(workflow, /uses: (?:actions|supabase)\/[^\n]+@v\d/);
  }
});
