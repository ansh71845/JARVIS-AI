'use strict';
import { randomUUID } from 'node:crypto';

const MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const UPSTREAM_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const PER_MODEL_TIMEOUT_MS = 20000;
const TOTAL_UPSTREAM_BUDGET_MS = 45000;
const RETRYABLE_PROVIDER_STATUSES = new Set([500, 502, 503, 504]);
const ORIGINS = [
  'https://jarvis-ai-five-nu.vercel.app',
  'https://jarvis-ai-ansh-0328.vercel.app',
  'https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app',
  'https://jarvis-ai-40550.web.app',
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
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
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


async function authenticateAndConsumeQuota(req) {
  const authorization = String(req.headers.authorization || '');
  const match = authorization.match(/^Bearer ([A-Za-z0-9._~-]{20,8192})$/);
  if (!match) return { error: 'AUTH_REQUIRED', status: 401 };

  const baseUrl = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const publishableKey = String(process.env.SUPABASE_PUBLISHABLE_KEY || '');
  if (!baseUrl || !publishableKey) {
    return { error: 'AUTH_NOT_CONFIGURED', status: 503 };
  }

  let parsedUrl;
  try { parsedUrl = new URL(baseUrl); } catch (_) {
    return { error: 'AUTH_NOT_CONFIGURED', status: 503 };
  }
  if (parsedUrl.protocol !== 'https:' && parsedUrl.hostname !== 'localhost') {
    return { error: 'AUTH_NOT_CONFIGURED', status: 503 };
  }

  const headers = {
    apikey: publishableKey,
    Authorization: 'Bearer ' + match[1]
  };

  let userResponse;
  try {
    userResponse = await fetch(baseUrl + '/auth/v1/user', {
      method: 'GET',
      headers,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(7000)
    });
  } catch (_) {
    return { error: 'AUTH_SERVICE_UNAVAILABLE', status: 503 };
  }
  if (userResponse.status === 401 || userResponse.status === 403) {
    return { error: 'INVALID_OR_EXPIRED_SESSION', status: 401 };
  }
  if (!userResponse.ok) {
    return { error: 'AUTH_SERVICE_UNAVAILABLE', status: 503 };
  }

  let user;
  try { user = await userResponse.json(); } catch (_) { user = null; }
  if (!user || typeof user.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(user.id)) {
    return { error: 'INVALID_AUTH_RESPONSE', status: 503 };
  }

  let quotaResponse;
  try {
    quotaResponse = await fetch(baseUrl + '/rest/v1/rpc/consume_jarvis_daily_quota', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: '{}',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(7000)
    });
  } catch (_) {
    return { error: 'QUOTA_SERVICE_UNAVAILABLE', status: 503 };
  }
  if (!quotaResponse.ok) {
    return { error: 'QUOTA_SERVICE_UNAVAILABLE', status: 503 };
  }

  let rows;
  try { rows = await quotaResponse.json(); } catch (_) { rows = null; }
  const quota = Array.isArray(rows) ? rows[0] : null;
  if (!quota || typeof quota.allowed !== 'boolean') {
    return { error: 'INVALID_QUOTA_RESPONSE', status: 503 };
  }
  if (!quota.allowed) {
    return {
      error: 'DAILY_LIMIT_REACHED',
      status: 429,
      requestsUsed: Number(quota.requests_used) || 25,
      requestsRemaining: 0
    };
  }
  return {
    userId: user.id,
    requestsUsed: Number(quota.requests_used) || 1,
    requestsRemaining: Number(quota.requests_remaining) || 0
  };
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

function diagnostics(startedAt, attemptedModels, upstreamStatus, outcome, primaryFailureStatus = null, primaryFailureKind = null) {
  const modelsTried = attemptedModels.slice();
  return {
    model: modelsTried[modelsTried.length - 1] || MODEL,
    primaryModel: MODEL,
    fallbackModel: FALLBACK_MODEL,
    modelsTried,
    attempts: modelsTried.length,
    fallbackAttempted: modelsTried.includes(FALLBACK_MODEL),
    elapsedMs: Date.now() - startedAt,
    upstreamStatus,
    primaryFailureStatus,
    primaryFailureKind,
    outcome
  };
}

function logOutcome(requestId, result) {
  const details = result.diagnostics || {};
  const entry = {
    event: 'gemini_request',
    requestId,
    model: result.model || details.model || MODEL,
    primaryModel: MODEL,
    fallbackModel: FALLBACK_MODEL,
    fallbackAttempted: Boolean(details.fallbackAttempted),
    modelsTried: Array.isArray(details.modelsTried) ? details.modelsTried : [],
    outcome: details.outcome || (result.status === 200 ? 'success' : 'request_error'),
    code: result.code || 'OK',
    durationMs: details.elapsedMs || 0,
    attempts: details.attempts || 0,
    upstreamStatus: details.upstreamStatus || null,
    primaryFailureStatus: details.primaryFailureStatus || null,
    primaryFailureKind: details.primaryFailureKind || null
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

  const models = MODEL === FALLBACK_MODEL ? [MODEL] : [MODEL, FALLBACK_MODEL];
  const attemptedModels = [];
  let upstreamStatus = null;
  let primaryFailureStatus = null;
  let primaryFailureKind = null;

  for (let index = 0; index < models.length; index += 1) {
    const model = models[index];
    const remainingBudgetMs = TOTAL_UPSTREAM_BUDGET_MS - (Date.now() - startedAt);
    if (remainingBudgetMs < 1000) {
      return {
        status: 504,
        code: 'UPSTREAM_TIMEOUT',
        message: 'The Gemini request reached its total time limit before another model could be tried. Please retry.',
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'total_budget_exhausted', primaryFailureStatus, primaryFailureKind)
      };
    }

    attemptedModels.push(model);
    let response;
    try {
      response = await fetch(UPSTREAM_BASE + model + ':generateContent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': key
        },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(Math.min(PER_MODEL_TIMEOUT_MS, remainingBudgetMs))
      });
      upstreamStatus = response.status;
    } catch (error) {
      const timedOut = error && ['AbortError', 'TimeoutError'].includes(error.name);
      if (index === 0 && models.length > 1) {
        primaryFailureKind = timedOut ? 'timeout' : 'network_error';
        continue;
      }
      return {
        status: timedOut ? 504 : 503,
        code: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_CONNECTION_FAILED',
        message: timedOut
          ? 'Google Gemini did not respond within the bounded time budget, including the backup model attempt. Please retry.'
          : 'The J.A.R.V.I.S. server could not connect to Google Gemini using either model. Check deployment and try again.',
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, timedOut ? 'upstream_timeout' : 'network_error', primaryFailureStatus, primaryFailureKind)
      };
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
          diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'invalid_upstream_response', primaryFailureStatus, primaryFailureKind)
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
          diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, blocked ? 'prompt_blocked' : 'empty_response', primaryFailureStatus, primaryFailureKind)
        };
      }
      return {
        status: 200,
        text,
        model,
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, index === 0 ? 'success' : 'fallback_success', primaryFailureStatus, primaryFailureKind)
      };
    }

    if (response.status === 429) {
      return {
        status: 429,
        code: 'GEMINI_QUOTA_OR_RATE_LIMIT',
        message: 'Google Gemini reported a quota or rate limit. Check project usage, request limits, billing, and spend caps in Google AI Studio.',
        retry: retryDelay(response, data),
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'quota_or_rate_limit', primaryFailureStatus, primaryFailureKind)
      };
    }
    if ([401, 403].includes(response.status)) {
      return {
        status: 502,
        code: 'GEMINI_CREDENTIAL_REJECTED',
        message: 'Google rejected the server credential or project permissions. Check key restrictions and project access in Google AI Studio.',
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'credential_rejected', primaryFailureStatus, primaryFailureKind)
      };
    }
    if (response.status === 404) {
      return {
        status: 502,
        code: 'GEMINI_MODEL_UNAVAILABLE',
        message: 'Google could not find this model for the configured API. Check model availability and API access for the Google project.',
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'model_unavailable', primaryFailureStatus, primaryFailureKind)
      };
    }

    if (RETRYABLE_PROVIDER_STATUSES.has(response.status) && index === 0 && models.length > 1) {
      primaryFailureStatus = response.status;
      primaryFailureKind = 'provider_5xx';
      continue;
    }

    if (response.status >= 500) {
      return {
        status: 503,
        code: 'GEMINI_TEMPORARILY_UNAVAILABLE',
        message: 'Google Gemini is temporarily unavailable on both the primary and backup model. Try again shortly.',
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'provider_unavailable', primaryFailureStatus, primaryFailureKind)
      };
    }
    return {
      status: 502,
      code: 'GEMINI_REQUEST_REJECTED',
      message: 'Google Gemini rejected this request. Check the request format, model availability, and project permissions.',
      diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'request_rejected', primaryFailureStatus, primaryFailureKind)
    };
  }

  return {
    status: 504,
    code: 'UPSTREAM_TIMEOUT',
    message: 'The Gemini request reached its total time limit. Please retry.',
    diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'total_budget_exhausted', primaryFailureStatus, primaryFailureKind)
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
    return send(res, 200, { configured: Boolean(process.env.GEMINI_API_KEY), authenticationRequired: true, model: MODEL, fallbackModel: FALLBACK_MODEL, requestId });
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

  const auth = await authenticateAndConsumeQuota(req);
  if (auth.error) {
    const messages = {
      AUTH_REQUIRED: 'Sign in to use J.A.R.V.I.S. AI.',
      INVALID_OR_EXPIRED_SESSION: 'Your session is invalid or expired. Sign in again.',
      AUTH_NOT_CONFIGURED: 'J.A.R.V.I.S. authentication is not configured on the server.',
      AUTH_SERVICE_UNAVAILABLE: 'Authentication is temporarily unavailable. Retry shortly.',
      INVALID_AUTH_RESPONSE: 'Authentication could not verify this session.',
      QUOTA_SERVICE_UNAVAILABLE: 'Usage limits could not be checked. No Gemini request was sent.',
      INVALID_QUOTA_RESPONSE: 'Usage limits returned an invalid response. No Gemini request was sent.',
      DAILY_LIMIT_REACHED: 'You have reached the daily AI request limit. Try again after the UTC day resets.'
    };
    return fail(res, auth.status, auth.error, messages[auth.error] || 'Authentication failed.', auth.error === 'DAILY_LIMIT_REACHED' ? 86400 : 0, requestId, auth.error === 'DAILY_LIMIT_REACHED' ? { requestsUsed: auth.requestsUsed, requestsRemaining: 0 } : undefined);
  }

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
