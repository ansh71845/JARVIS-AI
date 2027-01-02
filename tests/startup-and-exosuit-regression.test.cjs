'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('startup access is a fixed first-run screen with real account and guest controls', () => {
 const html=read('www/index.html'),css=read('www/mark-ix.css'),app=read('www/app.js');
 assert.match(html,/id="vault-modal"[^>]*role="dialog"/);
 assert.match(html,/id="jarvis-auth-form"/);
 assert.match(html,/id="jarvis-auth-email"/);
 assert.match(html,/id="jarvis-auth-password"/);
 assert.match(html,/id="jarvis-signin-btn"/);
 assert.match(html,/id="jarvis-signup-btn"/);
 assert.match(html,/id="continue-as-guest-btn"/);
 assert.match(css,/#vault-modal\{[^}]*position:fixed!important/s);
 assert.match(app,/requestSupabaseAuth\(/);
 assert.match(app,/setJarvisSession\(result\)/);
 assert.match(app,/getElementById\('jarvis-auth-form'\)/);
 assert.match(app,/if \(workspaceReady\) closeAccessDesk\(\)/);
 assert.match(html,/No third-party API keys are collected/);
 assert.doesNotMatch(html,/id="(?:provider-api-key|ai-api-key|gemini-api-key)"/i);
});

test('a verified saved session bypasses the first-run access screen',()=>{
 const app=read('www/app.js');
 assert.match(app,/const restored = await refreshJarvisSession\(true\);\s*if \(restored && workspaceReady\)\s*\{\s*closeAccessDesk\(\);/);
});

test('home exosuit builds pelvis, thighs, articulated knees, shins and boots',()=>{
 const exo=read('www/exosuit-3d.js');
 assert.match(exo,/function buildLowerBody\(\)/);
 assert.match(exo,/buildTorso\(\);\s*buildLowerBody\(\);\s*buildNeck\(\);/);
 assert.match(exo,/knee/);
 assert.match(exo,/ankle/);
 assert.match(exo,/PerspectiveCamera\(36, 440 \/ 540/);
});

test('2D fallback and WebGL canvas use the full-body stage and align as overlays',()=>{
 const app=read('www/app.js'),html=read('www/index.html'),css=read('www/mark-ix.css');
 assert.match(app,/Full-length fallback: waist, articulated thighs, knee joints, greaves and boots/);
 assert.match(html,/id="coreSceneStage"[^>]*aspect-ratio:440 \/ 540/);
 assert.match(html,/id="coreCanvas" width="440" height="540"/);
 assert.match(html,/id="coreSceneCanvas" width="440" height="540"/);
 assert.match(css,/#mk9-dashboard-grid #coreSceneStage>#coreCanvas,\s*#mk9-dashboard-grid #coreSceneStage>#coreSceneCanvas\s*\{[^}]*position:absolute!important/s);
});
