'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const h=fs.readFileSync('www/index.html','utf8');
const a=fs.readFileSync('www/app.js','utf8');
const c=fs.readFileSync('www/mark-ix.css','utf8');

test('mobile menu backdrop does not intercept navigation taps',()=>{
 assert.match(c,/body\.mk9-nav-open::after[^}]*pointer-events:none!important/);
 assert.match(c,/#mk9-sidebar \.mk9-nav-slot\s*\{[^}]*min-height:0!important/s);
});

test('quick-launch tiles identify external app handoffs accurately',()=>{
 for(const name of ['whatsapp','youtube','chrome']){
  const m=h.match(new RegExp('<button[^>]*data-inapp="'+name+'"[^>]*>[\\s\\S]*?</button>','i'));
  assert.ok(m,name+' launcher exists');
  assert.match(m[0],/OPEN EXTERNAL/);
  assert.doesNotMatch(m[0],/IN-APP/);
 }
 assert.match(a,/dispatchRealExternalApp\('WhatsApp'/);
 assert.match(a,/dispatchRealExternalApp\('YouTube'/);
 assert.match(a,/dispatchRealExternalApp\('Google Chrome'/);
});

test('visual controls do not claim device authentication, reboot or network privacy',()=>{
 for(const phrase of ['VISUAL LOCK DEMO','does not authenticate identity or lock the workspace','does not reboot Android','CLEAR FEED','Saved calendar, tasks and notes remain','HOUSE PARTY VISUAL DEMO','LOCAL PRIVACY MODE']) assert.ok(h.includes(phrase),phrase);
 assert.match(a,/This does not create a network firewall, change Android security settings/);
});

test('agent, OpenClaw and website builder scope is disclosed honestly',()=>{
 assert.match(h,/OPENCLAW-STYLE HUD/);
 assert.match(h,/No live OpenClaw server, remote agent runtime, or background scheduler is connected/);
 assert.match(h,/This build does not run AI agents/);
 assert.match(h,/This panel does not call an AI service or deploy a website/);
 assert.match(a,/No AI service was called and nothing was deployed/);
 assert.doesNotMatch(a,/Opening Autonomous AI Web Development Studio and generating a live interactive website/);
});

test('all home module destinations and internal tabs have matching panels',()=>{
 const hubs=[...new Set([...h.matchAll(/data-hub="([^"]+)"/g)].map(x=>x[1]))];
 const panels=new Set([...h.matchAll(/id="hub-panel-([^"]+)"/g)].map(x=>x[1]));
 assert.equal(hubs.length,17);
 for(const x of hubs) assert.ok(panels.has(x),'Missing hub panel '+x);
 for(const x of [...new Set([...h.matchAll(/data-tab="([^"]+)"/g)].map(x=>x[1]))]) assert.ok(panels.has(x),'Missing tab panel '+x);
});

test('local data forms have save handlers and accurately labelled storage',()=>{
 for(const id of ['add-cal-form','add-mail-form','add-task-form']) assert.ok(a.includes("getElementById('"+id+"').addEventListener('submit'"));
 assert.ok(a.includes("getElementById('lab-notes-area').addEventListener('input'"));
 assert.match(h,/Personal schedule stored locally on this device/);
 assert.match(h,/LOCAL MESSAGE NOTES/);
 assert.match(h,/LOCAL SCRATCHPAD \(ENCRYPTED & AUTO-SAVED; THIS DEVICE ONLY\)/);
 assert.doesNotMatch(h,/LOCAL SCRATCHPAD[^\n]*NOT ENCRYPTED/);
});

test('target reticle and privacy modes do not claim unavailable detection or network protection',()=>{
 assert.match(h,/SIMULATE RETICLE/);
 assert.match(h,/SIMULATION IDLE \/\/ OBJECT DETECTION OFF/);
 assert.doesNotMatch(h,/ACQUIRE TARGET/);
 assert.match(h,/No object recognition, person detection, threat scoring, or range measurement is active/);
 assert.match(a,/SIMULATED VECTOR: X:/);
 assert.match(a,/OBJECT DETECTION OFF/);
 assert.match(a,/Synthetic reticle moved\. No object recognition is active\./);
 assert.doesNotMatch(a,/THREAT: 0%|DIST:.*m/);
 assert.doesNotMatch(h,/Masks host IP|seals the vault/i);
});

test('market refresh has bounded public requests and reports source failures without stale values',()=>{
 assert.match(h,/id="mkt-status"[^>]*role="status"/);
 assert.match(a,/new AbortController\(\)/);
 assert.match(a,/Promise\.allSettled\(urls\.map\(url\\s*=>\\s*fetchMarketJson\(url\)\)\)/);
 assert.match(a,/request timed out/);
 assert.match(a,/button\.disabled = true/);
 assert.match(a,/button\.disabled = false/);
 assert.match(a,/No live values received/);
 assert.match(a,/NOT AVAILABLE/);
});

test('external messaging and PWA labels describe their real handoff or export',()=>{
 assert.match(h,/OPEN WHATSAPP DRAFT/);
 assert.match(h,/draft notes only\. Nothing is sent or synced to Gmail/i);
 assert.match(h,/EXPORT HTML/);
 assert.match(h,/INSTALL PWA IF AVAILABLE/);
 assert.match(h,/A downloaded standalone HTML file is not the same as a native APK or installed PWA/);
 assert.match(a,/wa\.me\/\?text=/);
});
