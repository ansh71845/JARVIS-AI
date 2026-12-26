'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

const handlerModule = import('../api/gemini.mjs');

function responseStub() {
  return {
    statusCode: 200,
    headers: {},
    payload: null,
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
}

test('legacy Vercel AI route fails closed for all methods without calling a provider', async () => {
  const { default: handler } = await handlerModule;
  const originalFetch = global.fetch;
  let providerCalls = 0;
  global.fetch = async () => { providerCalls += 1; throw new Error('provider must not be called'); };
  try {
    for (const method of ['GET', 'POST', 'OPTIONS', 'DELETE']) {
      const response = responseStub();
      handler({ method, headers: {}, body: { prompt: 'test' } }, response);
      assert.equal(response.statusCode, 410);
      assert.equal(response.payload.error.code, 'AI_PROVIDER_DISABLED');
      assert.equal(response.headers['cache-control'], 'no-store, max-age=0');
    }
    assert.equal(providerCalls, 0);
  } finally {
    global.fetch = originalFetch;
  }
});

test('disabled Vercel route contains no provider key or upstream endpoint logic', () => {
  const source = fs.readFileSync('api/gemini.mjs', 'utf8');
  assert.doesNotMatch(source, /GEMINI_API_KEY|generativelanguage\.googleapis\.com|x-goog-api-key/);
  assert.match(source, /status\(410\)/);
  assert.match(source, /AI_PROVIDER_DISABLED/);
});

test('disabled Supabase Edge Function cannot contact an external generative-AI provider', () => {
  const source = fs.readFileSync('supabase/functions/jarvis-gemini/index.ts', 'utf8');
  assert.doesNotMatch(source, /GEMINI_API_KEY|generativelanguage\.googleapis\.com|x-goog-api-key/);
  assert.match(source, /status: 410/);
  assert.match(source, /AI_PROVIDER_DISABLED/);
});
