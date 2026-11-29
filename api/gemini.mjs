'use strict';
import { randomUUID } from 'node:crypto';

const MODEL = 'gemini-3.8-flash';
const UPSTREAM = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent';
const UPSTREAM_TIMEOUT_MS = 20000;
const MAX_ATTEMPTS = 2;
const ORIGINS = [
  'https://jarvis-ai-five-nu.vercel.app',
  'https://jarvis-ai-ansh-0328.vercel.app',
  'https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app',
  'https://localhost',
  'http://localhost',
  'capacitor://localhost'
];

function allowed() {
  const values = [
    ...ORIGINS,
    ...String(process.env.JARVIS_ALLOWED_ORIGINS || '').split(',').map(x => x.trim()).filter(Boolean)
  ];
  for (const name of ['VERCEL_URL', 'VERCEL_BRANCH_URL', 'VERCEL_PROJECT_PRODUCTION_URL']) {
    const host = String(process.env[name] || '').trim();
    if (host && !host.includes('/') && !host.includes('@')) values.push('https://' + host);
  }
  return new Set(values.map(value => {
    if (value === 'capacitor://localhost') return value;
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) ? url.origin : null;
    } catch (_) {
      return null;
    }
  }).filter(Boolean));
}

function send(res, status, payload) {
  res.status(status);
  return res.json(payload);
}

function setHeaders(res, requestId) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Vary', 'Origin');
  res.setHeader('X-Request-Id', requestId);
}

function cors(req, res, required) {
  const origin = String(req.headers.origin || '').trim();
  if (!origin) return !required;
  if (!allowed().has(origin)) return false;
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Max-Age', '600');
  return true;
}

function fail(res, status, code, message, retry, requestId, diagnostics) {
  if (retry > 0) res.setHeader('Retry-After', String(retry));
  const error = { code, message };
  if (requestId) error.requestId = requestId;
  if (diagnostics) error.diagnostics = diagnostics;
  if (retry > 0) error.retryAfterSeconds = retry;
  return send(res, status, { error });
}

function bodyOf(req) {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (_) { return null; }
  }
  return null;
}

function validate(body) {
  if (!body || typeof body.prompt !== 'string') return { error: 'A text prompt is required.' };
  const prompt = body.prompt.trim();
  if (!prompt || prompt.length > 4000) {
    return { error: 'The prompt must contain between 1 and 4000 characters.' };
  }
  const history = body.history === undefined ? [] : body.history;
  if (!Array.isArray(history) || history.length > 8) {
    return { error: 'Conversation history is invalid or too long. Clear the AI session and retry.' };
  }
  let size = prompt.length;
  const contents = [];
  for (const entry of history) {
    if (!entry || !['user', 'model'].includes(entry.role) || typeof entry.text !== 'string') {
      return { error: 'Conversation history contains an invalid message.' };
    }
    const text = entry.text.trim();
    if (!text || text.length > 4000) return { error: 'A conversation message is too long or empty.' };
    size += text.length;
    contents.push({ role: entry.role, parts: [{ text }] });
  }
  if (size > 12000) return { error: 'Conversation context is too large. Clear the AI session and retry.' };
  contents.push({ role: 'user', parts: [{ text: prompt }] });
  return { contents };
}

function retryDelay(response, data) {
  const headerValue = Number(response.headers && response.headers.get && response.headers.get('retry-after'));
  if (Number.isFinite(headerValue) && headerValue > 0) return Math.min(60, Math.ceil(headerValue));
  const details = data && data.error && Array.isArray(data.error.details) ? data.error.details : [];
  for (const detail of details) {
    const match = String(detail && (detail.retryDelay || detail.retry_delay) || '').match(/^(\d+(?:\.\d+)?)s$/);
    if (match) return Math.min(60, Math.max(1, Math.ceil(Number(match[1]))));
  }
  return 15;
}

const sleep = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

function diagnostics(startedAt, attempts, upstreamStatus, outcome) {
  return {
    model: MODEL,
    attempts,
    elapsedMs: Date.now() - startedAt,
    upstreamStatus,
    outcome
  };
}

function logOutcome(requestId, result) {
  const details = result.diagnostics || {};
  const entry = {
    event: 'gemini_request',
    requestId,
    model: MODEL,
    outcome: details.outcome || (result.status === 200 ? 'success' : 'request_error'),
    code: result.code || 'OK',
    durationMs: details.elapsedMs || 0,
    attempts: details.attempts || 0,
    upstreamStatus: details.upstreamStatus || null
  };
  if (result.status === 200) console.info(JSON.stringify(entry));
  else console.error(JSON.stringify(entry));
}

async function callGoogle(key, contents) {
  const startedAt = Date.now();
  const request = {
    systemInstruction: {
      parts: [{
        text: 'You are J.A.R.V.I.S., a precise and useful personal assistant. Answer clearly, distinguish verified facts from uncertainty, and never claim to perform actions you have not performed.'
      }]
    },
    contents,
    generationConfig: {
      temperature: 0.6,
      maxOutputTokens: 900,
      thinkingConfig: { thinkingLevel: 'LOW' }
    }
  };

  let attempts = 0;
  let upstreamStatus = null;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    attempts += 1;
    let response;
    try {
      response = await fetch(UPSTREAM, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS)
      });
      upstreamStatus = response.status;
    } catch (error) {
      const timedOut = error && ['AbortError', 'TimeoutError'].includes(error.name);
      if (attempt + 1 < MAX_ATTEMPTS) {
        await sleep(500 * (attempt + 1));
        continue;
      }
      const result = {
        status: timedOut ? 504 : 503,
        code: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_CONNECTION_FAILED',
        message: timedOut
          ? 'Google Gemini did not respond within the per-attempt time limit after a retry. Try again shortly.'
          : 'The J.A.R.V.I.S. server could not connect to Google Gemini after a retry. Check deployment and try again.',
        diagnostics: diagnostics(startedAt, attempts, upstreamStatus, timedOut ? 'upstream_timeout' : 'network_error')
      };
      return result;
    }

    let data = null;
    let validJson = true;
    try { data = await response.json(); } catch (_) { validJson = false; }

    if (response.ok) {
      if (!validJson || !data || typeof data !== 'object') {
        return {
          status: 502,
          code: 'UPSTREAM_INVALID_RESPONSE',
          message: 'Google Gemini returned an unreadable response. Retry the request.',
          diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'invalid_upstream_response')
        };
      }
      const candidate = Array.isArray(data.candidates) ? data.candidates[0] : null;
      const text = candidate && candidate.content && Array.isArray(candidate.content.parts)
        ? candidate.content.parts.map(part => typeof part.text === 'string' ? part.text : '').join('').trim()
        : '';
      if (!text) {
        const blocked = data.promptFeedback && data.promptFeedback.blockReason;
        return {
          status: 502,
          code: blocked ? 'PROMPT_BLOCKED' : 'EMPTY_MODEL_RESPONSE',
          message: blocked
            ? 'Gemini could not answer this prompt under its safety rules. Rephrase the request.'
            : 'Gemini returned no text. Try a shorter or more specific prompt.',
          diagnostics: diagnostics(startedAt, attempts, upstreamStatus, blocked ? 'prompt_blocked' : 'empty_response')
        };
      }
      return {
        status: 200,
        text,
        model: MODEL,
        diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'success')
      };
    }

    if (response.status === 429) {
      return {
        status: 429,
        code: 'GEMINI_QUOTA_OR_RATE_LIMIT',
        message: 'Google Gemini reported a quota or rate limit. Check project usage, request limits, billing, and spend caps in Google AI Studio.',
        retry: retryDelay(response, data),
        diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'quota_or_rate_limit')
      };
    }
    if ([401, 403].includes(response.status)) {
      return {
        status: 502,
        code: 'GEMINI_CREDENTIAL_REJECTED',
        message: 'Google rejected the server credential or project permissions. Check key restrictions and project access in Google AI Studio.',
        diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'credential_rejected')
      };
    }
    if (response.status === 404) {
      return {
        status: 502,
        code: 'GEMINI_MODEL_UNAVAILABLE',
        message: 'Google could not find this model for the configured API. Check model availability and API access for the Google project.',
        diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'model_unavailable')
      };
    }
    if ([500, 502, 503, 504].includes(response.status) && attempt + 1 < MAX_ATTEMPTS) {
      await sleep(500 * (attempt + 1));
      continue;
    }
    if (response.status >= 500) {
      return {
        status: 503,
        code: 'GEMINI_TEMPORARILY_UNAVAILABLE',
        message: 'Google Gemini is temporarily unavailable after a retry. Try again shortly.',
        diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'provider_unavailable')
      };
    }
    return {
      status: 502,
      code: 'GEMINI_REQUEST_REJECTED',
      message: 'Google Gemini rejected this request. Check the request format, model availability, and project permissions.',
      diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'request_rejected')
    };
  }

  return {
    status: 503,
    code: 'GEMINI_TEMPORARILY_UNAVAILABLE',
    message: 'Google Gemini is temporarily unavailable. Try again shortly.',
    diagnostics: diagnostics(startedAt, attempts, upstreamStatus, 'provider_unavailable')
  };
}

export default async function handler(req, res) {
  const requestId = randomUUID();
  setHeaders(res, requestId);

  const method = String(req.method || 'GET').toUpperCase();
  if (method === 'OPTIONS') {
    if (!cors(req, res, true)) {
      return fail(res, 403, 'ORIGIN_NOT_ALLOWED', 'This app origin is not allowed to use the Gemini bridge.', 0, requestId);
    }
    res.status(204);
    return res.end();
  }
  if (method === 'GET') {
    if (!cors(req, res, false)) {
      return fail(res, 403, 'ORIGIN_NOT_ALLOWED', 'This app origin is not allowed to query bridge status.', 0, requestId);
    }
    return send(res, 200, { configured: Boolean(process.env.GEMINI_API_KEY), model: MODEL, requestId });
  }
  if (method !== 'POST') {
    return fail(res, 405, 'METHOD_NOT_ALLOWED', 'Use GET for status or POST to send a question.', 0, requestId);
  }
  if (!cors(req, res, true)) {
    return fail(res, 403, 'ORIGIN_NOT_ALLOWED', 'This app origin is not allowed to use the Gemini bridge.', 0, requestId);
  }

  const length = Number(req.headers['content-length'] || 0);
  if (Number.isFinite(length) && length > 20000) {
    return fail(res, 413, 'REQUEST_TOO_LARGE', 'The Gemini request exceeded the server size limit.', 0, requestId);
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return fail(
      res, 503, 'AI_NOT_CONFIGURED',
      'Gemini is not configured on the server. Add GEMINI_API_KEY as a Secret in Vercel Project Settings, then redeploy.',
      0, requestId
    );
  }

  const checked = validate(bodyOf(req));
  if (checked.error) return fail(res, 400, 'INVALID_REQUEST', checked.error, 0, requestId);

  const result = await callGoogle(key, checked.contents);
  logOutcome(requestId, result);

  if (result.status !== 200) {
    return fail(
      res, result.status, result.code, result.message, result.retry || 0, requestId, result.diagnostics
    );
  }

  return send(res, 200, {
    text: result.text,
    model: result.model,
    requestId,
    diagnostics: result.diagnostics
  });
}
