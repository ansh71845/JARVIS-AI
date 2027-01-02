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
const locationRuntime = fs.readFileSync(path.join(root, 'www/location-runtime.js'), 'utf8');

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
  assert.match(app, /JarvisLocationRuntime\.getCurrentPosition/);
  assert.match(html, /location-runtime\.js/);
  assert.match(locationRuntime, /nativeGeolocation\.checkPermissions\(\)/);
  assert.match(locationRuntime, /nativeGeolocation\.requestPermissions\(\)/);
  assert.match(locationRuntime, /nativeGeolocation\.getCurrentPosition\(/);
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

test('browser GPS fallback does not call the Capacitor permission API', () => {
  const browserStart = locationRuntime.indexOf('if (!isNative)');
  const browserEnd = locationRuntime.indexOf('return getBrowserPosition', browserStart);
  const permissionCheck = locationRuntime.indexOf('nativeGeolocation.checkPermissions()');
  assert.ok(browserStart >= 0 && browserEnd > browserStart);
  assert.ok(permissionCheck > browserEnd);
  assert.match(locationRuntime, /navigatorLike\?\.geolocation/);
  assert.match(locationRuntime, /geolocation\.getCurrentPosition/);
});

test('daily briefing helper loads before the main app and its shortcut is wired', () => {
  const helperScript = html.indexOf('daily-briefing.js');
  const appScript = html.indexOf('./app.js');
  assert.ok(helperScript >= 0 && appScript > helperScript);
  assert.match(html, /id="quick-briefing-btn"/);
  assert.match(app, /quick-briefing-btn/);
  assert.match(app, /JarvisDailyBriefing\.buildDailyBriefing/);
});

test('calendar entries require an explicit local date and time', () => {
  assert.match(html, /type="date" id="cal-date-input" required/);
  assert.match(html, /type="time" id="cal-time-input" required/);
  assert.match(app, /date, time, title, status: 'SCHEDULED'/);
  assert.match(app, /getUpcomingEvents\(calendar, new Date\(\), 30\)/);
});

test('static telemetry never starts from invented CPU, RAM, ping or temperature readings', () => {
  assert.match(html, /id="cpu-metric"[^>]*>NOT EXPOSED</);
  assert.match(html, /id="ram-metric"[^>]*>NOT EXPOSED</);
  assert.match(html, /id="ping-metric">NOT MEASURED</);
  assert.match(html, /id="mini-temp-badge"[^>]*>NOT SET</);
  assert.doesNotMatch(html, /Global Defense Satellite Sync \(15:00\)/);
});

test('phone control is accurately labelled as a device Phone app handoff', () => {
  assert.match(html, /DEVICE PHONE APP HANDOFF/);
  assert.match(html, /OPEN PHONE APP/);
  assert.match(html, /does not host or record calls/);
  assert.match(app, /Phone app is being opened/);
  assert.match(app, /realTelLink\.click\(\)/);
});

test('power control is labelled as a JARVIS interface action, not phone shutdown', () => {
  assert.match(html, /id="power-off-btn"[^>]*title="Hide the J\.A\.R\.V\.I\.S\. interface; does not power off the phone"/);
  assert.match(app, /does not power off the phone, stop Android services/);
});

test('system diagnostics check local capabilities without prompting for permissions', () => {
  const start = app.indexOf('async function runLocalDiagnostics');
  const end = app.indexOf('// STEP 8: MULTI-API', start);
  assert.ok(start >= 0 && end > start);
  const diagnostics = app.slice(start, end);
  assert.match(diagnostics, /navigator\.onLine/);
  assert.match(diagnostics, /speech\.available\(\)/);
  assert.match(diagnostics, /speech\.checkPermissions\(\)/);
  assert.match(diagnostics, /geolocation\.checkPermissions\(\)/);
  assert.match(diagnostics, /plugins\.LocalNotifications/);
  assert.match(diagnostics, /localNotifications\.checkPermissions\(\)/);
  assert.match(diagnostics, /Notification\.permission/);
  assert.match(diagnostics, /localStorage\.setItem/);
  assert.match(diagnostics, /External generative AI: disabled in this build/);
  assert.doesNotMatch(diagnostics, /fetch\(|generativelanguage\.googleapis\.com/);
  assert.doesNotMatch(diagnostics, /requestPermissions|getUserMedia/);
});

test('voice-created calendar events require a valid future date and time', () => {
  const start = app.indexOf("// 7. Add Event / Add Task");
  const end = app.indexOf("if (lower.startsWith('add task')", start);
  assert.ok(start >= 0 && end > start);
  const route = app.slice(start, end);
  assert.match(route, /dateTime = body\.match/);
  assert.match(route, /eventDateTime/);
  assert.match(route, /getTime\(\) <= Date\.now\(\)/);
  assert.match(route, /Nothing was saved/);
  assert.doesNotMatch(route, /"18:00"/);
});

test('static HTML buttons and forms have JavaScript wiring references', () => {
  const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
  const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  assert.deepEqual(duplicates, []);

  const buttons = [...html.matchAll(/<button\b[^>]*>/gi)].map(match => match[0]);
  const buttonIds = buttons.map(button => (button.match(/\bid=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
  const unreferencedButtons = buttonIds.filter(id => !app.includes(id));
  assert.deepEqual(unreferencedButtons, []);

  const forms = [...html.matchAll(/<form\b[^>]*>/gi)].map(match => match[0]);
  const formIds = forms.map(form => (form.match(/\bid=["']([^"']+)["']/i) || [])[1]).filter(Boolean);
  const unreferencedForms = formIds.filter(id => !app.includes(id));
  assert.deepEqual(unreferencedForms, []);
});


test('generative AI endpoints are disabled in the current source build', () => {
  assert.doesNotMatch(app, /GEMINI_API_ENDPOINT|GEMINI_NATIVE_API_BASE|generativelanguage\.googleapis\.com|\/api\/gemini/);
  const route = fs.readFileSync(path.join(root, 'api/gemini.mjs'), 'utf8');
  assert.match(route, /AI_PROVIDER_DISABLED/);
  assert.match(route, /status\(410\)/);
});

test('Android manifest declares camera permission for the live camera feature without requiring camera hardware', () => {
  assert.match(manifest, /android\.permission\.CAMERA/);
  assert.ok(manifest.includes('android.hardware.camera" android:required="false"'));
  assert.match(app, /getUserMedia\(\{ video: true \}\)/);
});

test('native camera capture requests runtime permission before opening the live stream', () => {
  const native = fs.readFileSync(path.join(root, 'android-template/src/main/java/com/stark/jarvis/os/NativeAssistantPlugin.java'), 'utf8');
  assert.match(native, /@Permission\(alias = "camera"/);
  assert.match(native, /requestPermissionForAlias\("camera", call, "cameraPermissionCallback"\)/);
  assert.match(native, /getPermissionState\("camera"\) == PermissionState\.GRANTED/);
  const cameraHandler = app.slice(app.indexOf("document.getElementById('start-cam-btn')"), app.indexOf('let lastVisionFrame'));
  assert.ok(cameraHandler.indexOf('requestCameraPermission') < cameraHandler.indexOf('getUserMedia'));
});

test('Android secure storage binds ciphertext to its storage key and migrates legacy payloads', () => {
  const secure = fs.readFileSync(path.join(root, 'android-template/src/main/java/com/stark/jarvis/os/SecureStoragePlugin.java'), 'utf8');
  assert.match(secure, /cipher\.updateAAD\(key\.getBytes\(StandardCharsets\.UTF_8\)\)/);
  assert.match(secure, /decryptPayload\(key, packed, true\)/);
  assert.match(secure, /decryptPayload\(key, packed, false\)/);
  assert.match(secure, /One-time migration for values encrypted before key-bound AAD was introduced/);
});
