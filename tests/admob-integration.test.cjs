'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  buildConfig,
  configure,
  TEST_APP_ID,
  TEST_BANNER_ID
} = require('../scripts/configure-admob.cjs');

const ROOT = path.resolve(__dirname, '..');

test('missing or empty GitHub Actions variables produce test-only IDs', () => {
  for (const env of [{}, {
    ADMOB_APP_ID: '',
    ADMOB_BANNER_AD_UNIT_ID: '',
    ADMOB_TEST_MODE: ''
  }]) {
    const config = buildConfig(env);
    assert.deepEqual(config, {
      appId: TEST_APP_ID,
      bannerAdUnitId: TEST_BANNER_ID,
      isTesting: true
    });
  }
});

test('test mode never accepts a live banner unit ID', () => {
  assert.throws(() => buildConfig({
    ADMOB_TEST_MODE: 'true',
    ADMOB_APP_ID: 'ca-app-pub-1234567890123456~1234567890',
    ADMOB_BANNER_AD_UNIT_ID: 'ca-app-pub-1234567890123456/1234567890'
  }), /Test mode/);
});

test('live mode requires valid publisher-owned IDs and refuses sample IDs', () => {
  const config = buildConfig({
    ADMOB_TEST_MODE: 'false',
    ADMOB_APP_ID: 'ca-app-pub-1234567890123456~1234567890',
    ADMOB_BANNER_AD_UNIT_ID: 'ca-app-pub-1234567890123456/1234567890'
  });
  assert.equal(config.isTesting, false);
  assert.notEqual(config.appId, TEST_APP_ID);
  assert.notEqual(config.bannerAdUnitId, TEST_BANNER_ID);

  assert.throws(() => buildConfig({
    ADMOB_TEST_MODE: 'false',
    ADMOB_APP_ID: 'ca-app-pub-1234567890123456~1234567890'
  }), /banner ad unit ID/);

  assert.throws(() => buildConfig({
    ADMOB_TEST_MODE: 'false',
    ADMOB_APP_ID: TEST_APP_ID,
    ADMOB_BANNER_AD_UNIT_ID: 'ca-app-pub-1234567890123456/1234567890'
  }), /publisher-owned/);

  assert.throws(() => buildConfig({
    ADMOB_TEST_MODE: 'sometimes'
  }), /ADMOB_TEST_MODE/);
});

test('configuration writes only the selected IDs and test-mode flag', () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-admob-'));
  try {
    const config = configure(tempRoot, {});
    const xmlPath = path.join(tempRoot, 'android', 'app', 'src', 'main', 'res', 'values', 'admob.xml');
    const jsPath = path.join(tempRoot, 'www', 'ad-config.js');
    const xml = fs.readFileSync(xmlPath, 'utf8');
    const js = fs.readFileSync(jsPath, 'utf8');

    assert.equal(config.isTesting, true);
    assert.ok(xml.includes(TEST_APP_ID));
    assert.match(js, /isTesting: true/);
    assert.ok(js.includes(TEST_BANNER_ID));
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('Android banner is integrated into the home screen without a dedicated ads section', () => {
  const html = fs.readFileSync(path.join(ROOT, 'www', 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'www', 'app.js'), 'utf8');

  assert.match(html, /id="ad-consent-status"/);
  assert.match(html, /id="ad-privacy-options-btn"/);
  assert.match(html, /SYSTEM PRIVACY \/\/ CONSENT/);
  assert.doesNotMatch(html, /SPONSORED \/\/ ADVERTISEMENT/);
  assert.doesNotMatch(html, /SYSTEM PRIVACY \/\/ AD CONTROLS/);
  assert.ok(html.indexOf('ad-config.js') < html.indexOf('app.js'));

  assert.match(app, /surface === 'home'/);
  assert.match(app, /void syncJarvisAdPlacement\('home'\)/);
  assert.match(app, /syncJarvisAdPlacement\('home'\);\s*showToast\("J\.A\.R\.V\.I\.S\. OS Online"\)/);
  assert.match(app, /syncJarvisAdPlacement\('closed'\)/);
  assert.match(app, /await ads\.hideBanner\(\)/);
  assert.match(app, /await ads\.showBanner\(/);
  assert.match(app, /!appHubModal\.classList\.contains\('flex'\)/);
  assert.match(app, /!powerOverlay\?\.classList\.contains\('flex'\)/);
  assert.match(app, /messagesContainer\.children\.length <= 1/);
  assert.match(app, /homeAdConversationObserver\.observe\(messagesContainer, \{ childList: true \}\)/);
  assert.match(app, /jarvisAdsConsentPromise/);
});
test('native bridge uses Next-Gen SDK, UMP, non-personalized ads, and no coarse location', () => {
  const plugin = fs.readFileSync(
    path.join(ROOT, 'android-template', 'src', 'main', 'java', 'com', 'stark', 'jarvis', 'os', 'JarvisAdsPlugin.java'),
    'utf8'
  );
  const mainActivity = fs.readFileSync(
    path.join(ROOT, 'android-template', 'src', 'main', 'java', 'com', 'stark', 'jarvis', 'os', 'MainActivity.java'),
    'utf8'
  );
  const manifest = fs.readFileSync(
    path.join(ROOT, 'android-template', 'AndroidManifest.xml'),
    'utf8'
  );

  assert.match(plugin, /com\.google\.android\.libraries\.ads\.mobile\.sdk/);
  assert.match(plugin, /getCurrentOrientationAnchoredAdaptiveBannerAdSize/);
  assert.doesNotMatch(plugin, /getLargeAnchoredAdaptiveBannerAdSize/);
  assert.match(plugin, /AgeRestrictedTreatment\.TEEN/);
  assert.match(plugin, /PublisherPrivacyPersonalizationState\.DISABLED/);
  assert.match(plugin, /setCoarseLocationCollectionEnabled\(false\)/);
  assert.match(plugin, /MAX_AD_CONTENT_RATING_G/);
  assert.match(plugin, /UserMessagingPlatform\.loadAndShowConsentFormIfRequired/);
  assert.match(plugin, /UserMessagingPlatform\.showPrivacyOptionsForm/);
  assert.match(plugin, /TEST_BANNER_ID/);
  assert.match(plugin, /isTesting && !TEST_BANNER_ID\.equals\(adUnitId\)/);
  assert.match(plugin, /params\.bottomMargin = originalWebViewBottomMargin \+ bannerHeightPx/);
  const bannerLoadBlock = plugin.slice(
    plugin.indexOf('private void createAndLoadBanner'),
    plugin.indexOf('private boolean reserveWebViewSpace')
  );
  assert.match(bannerLoadBlock, /startBannerLoadTimeout\(adView, 15000\)/);
  assert.match(bannerLoadBlock, /activity\.runOnUiThread\(\(\) -> \{/);
  assert.ok(
    bannerLoadBlock.indexOf('reserveWebViewSpace()') >
    bannerLoadBlock.indexOf('onAdLoaded')
  );
  assert.match(plugin, /mainHandler\.postDelayed\(bannerLoadTimeout, timeoutMs\)/);
  assert.match(plugin, /resolvePendingBannerCall\(false, "ad_load_failed", String\.valueOf\(error\.getCode\(\)\)\)/);
  assert.match(plugin, /AtomicInteger placementGeneration/);
  assert.match(plugin, /requestGeneration !==? placementGeneration\.get\(\)/);
  assert.match(plugin, /placementGeneration\.incrementAndGet\(\);\s*bannerRequested = false/);
  assert.match(plugin, /bannerRequested = false;\s*clearBannerLoadTimeout\(\);\s*removeBanner\(\)/);
  assert.match(plugin, /if \(!bannerRequested\) return/);
  assert.match(plugin, /result\.put\("reason", "placement_closed"\)/);
  assert.doesNotMatch(plugin, /com\.google\.android\.gms\.ads\./);

  assert.match(mainActivity, /registerPlugin\(NativeAssistantPlugin\.class\)/);
  assert.match(mainActivity, /registerPlugin\(JarvisAdsPlugin\.class\)/);
  assert.match(manifest, /com\.google\.android\.gms\.ads\.APPLICATION_ID/);
  assert.match(manifest, /@string\/admob_app_id/);
  const applicationTag = manifest.match(/<application\b[\s\S]*?>/)?.[0] || '';
  assert.doesNotMatch(applicationTag, /<meta-data\b/);
  assert.match(manifest, /<application\b[^>]*>\s*<meta-data\b/);
});

test('Android CI uses current GMA Next-Gen and UMP SDKs with tests enabled', () => {
  const workflow = fs.readFileSync(
    path.join(ROOT, '.github', 'workflows', 'build-android-apk.yml'),
    'utf8'
  );
  assert.match(workflow, /ads-mobile-sdk:1\.7\.0/);
  assert.match(workflow, /user-messaging-platform:4\.0\.0/);
  assert.match(workflow, /node scripts\/configure-admob\.cjs/);
  assert.match(workflow, /npm test/);
  assert.ok(workflow.includes('ADMOB_TEST_MODE'));
  assert.ok(workflow.includes('minSdkVersion'));
  assert.ok(workflow.includes('compileSdkVersion'));
  assert.ok(workflow.includes('android/variables.gradle'));
});
