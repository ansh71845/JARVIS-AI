'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const app = fs.readFileSync(path.join(__dirname, '..', 'www', 'app.js'), 'utf8');
const edge = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'jarvis-gemini', 'index.ts'), 'utf8');
const deleteAccount = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'functions', 'jarvis-delete-account', 'index.ts'), 'utf8');
const quotaMigration = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'migrations', '20261207000000_fix_jarvis_quota_returning_alias.sql'), 'utf8');

test('all hosted and native clients use the Supabase Gemini Edge Function', () => {
  assert.match(app, /functions\/v1\/jarvis-gemini/);
  assert.match(app, /apikey: SUPABASE_PUBLISHABLE_KEY/);
  assert.doesNotMatch(app, /GEMINI_NATIVE_API_BASE/);
  assert.doesNotMatch(app, /origin\.replace\([^)]*\)\s*\+\s*'\/api\/gemini'/);
});

test('Embarko and Capacitor origins are explicitly allowed by both server functions', () => {
  assert.match(edge, /https:\/\/jarvis-ai\.embarko\.app/);
  assert.match(deleteAccount, /https:\/\/jarvis-ai\.embarko\.app/);
  assert.match(edge, /capacitor:\/\/localhost/);
  assert.match(deleteAccount, /capacitor:\/\/localhost/);
});

test('Gemini key is read only from server-side Edge Function secrets', () => {
  assert.match(edge, /Deno\.env\.get\('GEMINI_API_KEY'\)/);
  assert.doesNotMatch(app, /GEMINI_API_KEY\s*=/);
  assert.doesNotMatch(app, /AIza[0-9A-Za-z_-]{20,}/);
});

test('Gemini requests validate a Bearer session and consume quota derived by auth.uid()', () => {
  assert.match(edge, /Bearer \(\[A-Za-z0-9\._~-\]\{20,8192\}\)/);
  assert.match(edge, /\/auth\/v1\/user/);
  assert.match(edge, /\/rest\/v1\/rpc\/consume_jarvis_daily_quota/);
  assert.match(edge, /DAILY_LIMIT_REACHED/);
  assert.match(edge, /quotaHttpStatus/);
  assert.match(edge, /gemini_preflight_failure/);
});

test('Supabase account sessions refresh access tokens without persisting credentials', () => {
  assert.ok(app.includes('token?grant_type=refresh_token'));
  assert.match(app, /refreshSupabaseAccessToken/);
  assert.match(app, /refresh_token/);
  assert.ok(!app.includes("localStorage.setItem('jarvis_supabase_auth"));
  assert.ok(!app.includes("localStorage.getItem('jarvis_supabase_auth"));
});

test('daily quota SQL uses the INSERT target alias in RETURNING and keeps RPC access authenticated-only', () => {
  assert.ok(quotaMigration.includes('RETURNING usage.request_count INTO v_count;'));
  assert.ok(!quotaMigration.includes('RETURNING private.jarvis_daily_usage.request_count'));
  assert.ok(quotaMigration.includes('REVOKE ALL ON FUNCTION public.consume_jarvis_daily_quota() FROM PUBLIC, anon;'));
  assert.ok(quotaMigration.includes('GRANT EXECUTE ON FUNCTION public.consume_jarvis_daily_quota() TO authenticated;'));
});

test('Gemini bridge has explicit CORS, request-size, prompt, history and timeout bounds', () => {
  assert.match(edge, /ORIGIN_NOT_ALLOWED/);
  assert.match(edge, /20000/);
  assert.match(edge, /prompt\.length > 4000/);
  assert.match(edge, /history\.length > 8/);
  assert.match(edge, /TOTAL_UPSTREAM_BUDGET_MS/);
  assert.match(edge, /AbortSignal\.timeout/);
});

test('status message directs the user to Supabase secrets, not Vercel Preview', () => {
  assert.match(app, /Supabase Edge Function secret/);
  assert.doesNotMatch(app, /Add it in Project Settings → Environment Variables/);
});
