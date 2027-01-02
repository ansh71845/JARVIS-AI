'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const h=fs.readFileSync('www/index.html','utf8');
const a=fs.readFileSync('www/app.js','utf8');
const c=fs.readFileSync('www/mark-ix.css','utf8');

test('mobile drawer backdrop is click-through and nav slot can shrink',()=>{
 assert.ok(c.includes('body.mk9-nav-open::after{pointer-events:none!important}'));
 assert.ok(c.includes('#mk9-sidebar .mk9-nav-slot'));
 assert.ok(c.includes('z-index:121!important'));
});

test('quick launch badges identify external app handoffs',()=>{
 for(const n of ['whatsapp','youtube','chrome']){
  const i=h.indexOf('data-inapp="'+n+'"'),j=h.indexOf('</button>',i);
  assert.ok(i>=0&&j>i);
  const block=h.slice(i,j);
  assert.ok(block.includes('OPEN EXTERNAL'));
  assert.ok(!block.includes('IN-APP'));
 }
 assert.ok(a.includes("dispatchRealExternalApp('WhatsApp'"));
 assert.ok(a.includes("dispatchRealExternalApp('YouTube'"));
 assert.ok(a.includes("dispatchRealExternalApp('Google Chrome'"));
});

test('visual controls describe actual lock, restart, feed and privacy scope',()=>{
 for(const x of ['VISUAL LOCK DEMO','does not authenticate identity or lock the workspace','does not reboot Android','CLEAR FEED','Saved calendar, tasks and notes remain','VISUAL PARTY DEMO','LOCAL PRIVACY MODE']) assert.ok(h.includes(x),x);
 assert.ok(a.includes('does not create a network firewall, change Android security settings'));
});

test('OpenClaw, agent and website features disclose local-only operation',()=>{
 for(const x of ['OPENCLAW-STYLE HUD','No live OpenClaw server, remote agent runtime, or background scheduler is connected','This build does not run AI agents','This panel does not call an AI service or deploy a website']) assert.ok(h.includes(x),x);
 assert.ok(a.includes('No AI service was called and nothing was deployed'));
});

test('all home hubs and internal tabs map to panels',()=>{
 const hubs=[...new Set([...h.matchAll(/data-hub="([^"]+)"/g)].map(x=>x[1]))];
 const panels=new Set([...h.matchAll(/id="hub-panel-([^"]+)"/g)].map(x=>x[1]));
 assert.equal(hubs.length,17);
 for(const x of hubs) assert.ok(panels.has(x),x);
 for(const x of [...new Set([...h.matchAll(/data-tab="([^"]+)"/g)].map(x=>x[1]))]) assert.ok(panels.has(x),x);
});

test('local data forms have persistence handlers',()=>{
 for(const x of ['add-cal-form','add-mail-form','add-task-form']) assert.ok(a.includes("getElementById('"+x+"').addEventListener('submit'"));
 assert.ok(a.includes("getElementById('lab-notes-area').addEventListener('input'"));
 assert.ok(h.includes('Personal schedule stored locally on this device'));
});
