const MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const UPSTREAM_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const PER_MODEL_TIMEOUT_MS = 20000;
const TOTAL_UPSTREAM_BUDGET_MS = 45000;
const RETRYABLE_PROVIDER_STATUSES = new Set([500, 502, 503, 504]);

const ALLOWED_ORIGINS = new Set([
  'https://jarvis-ai.embarko.app',
  'https://jarvis-ai-five-nu.vercel.app',
  'https://jarvis-ai-ansh-0328.vercel.app',
  'https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app',
  'capacitor://localhost',
  'http://localhost',
  'https://localhost'
]);

function headersFor(origin, requestId) {
  const headers = new Headers({
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store, max-age=0',
    'Pragma': 'no-cache',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Request-Id': requestId
  });
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Headers', 'authorization, apikey, content-type, x-client-info');
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    headers.set('Access-Control-Max-Age', '600');
  }
  return headers;
}

function reply(status, body, headers) {
  return new Response(JSON.stringify(body), { status, headers });
}

function fail(status, code, message, requestId, headers, retryAfterSeconds = 0, diagnostics = undefined) {
  if (retryAfterSeconds > 0) headers.set('Retry-After', String(retryAfterSeconds));
  const error = { code, message, requestId };
  if (retryAfterSeconds > 0) error.retryAfterSeconds = retryAfterSeconds;
  if (diagnostics) error.diagnostics = diagnostics;
  return reply(status, { error }, headers);
}

function validate(body) {
  if (!body || typeof body.prompt !== 'string') return { error: 'A text prompt is required.' };
  const prompt = body.prompt.trim();
  if (!prompt || prompt.length > 4000) return { error: 'The prompt must contain between 1 and 4000 characters.' };
  const history = body.history === undefined ? [] : body.history;
  if (!Array.isArray(history) || history.length > 8) return { error: 'Conversation history is invalid or too long. Clear the AI session and retry.' };
  let total = prompt.length;
  const contents = [];
  for (const entry of history) {
    if (!entry || !['user', 'model'].includes(entry.role) || typeof entry.text !== 'string') {
      return { error: 'Conversation history contains an invalid message.' };
    }
    const text = entry.text.trim();
    if (!text || text.length > 4000) return { error: 'A conversation message is too long or empty.' };
    total += text.length;
    contents.push({ role: entry.role, parts: [{ text }] });
  }
  if (total > 12000) return { error: 'Conversation context is too large. Clear the AI session and retry.' };
  contents.push({ role: 'user', parts: [{ text: prompt }] });
  return { contents };
}

function getSupabaseApiKey() {
  const legacy = Deno.env.get('SUPABASE_ANON_KEY') || '';
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS') || '{}');
    return typeof keys.default === 'string' ? keys.default : '';
  } catch (_) {
    return '';
  }
}

async function authenticateAndConsumeQuota(token, supabaseUrl, apiKey) {
  const authResponse = await fetch(supabaseUrl + '/auth/v1/user', {
    method: 'GET',
    headers: { apikey: apiKey, Authorization: 'Bearer ' + token },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(7000)
  }).catch(() => null);

  if (!authResponse) return { error: 'AUTH_SERVICE_UNAVAILABLE', status: 503 };
  if (authResponse.status === 401 || authResponse.status === 403) return { error: 'INVALID_OR_EXPIRED_SESSION', status: 401 };
  if (!authResponse.ok) return { error: 'AUTH_SERVICE_UNAVAILABLE', status: 503 };

  const user = await authResponse.json().catch(() => null);
  if (!user || typeof user.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(user.id)) {
    return { error: 'INVALID_AUTH_RESPONSE', status: 503 };
  }

  const quotaResponse = await fetch(supabaseUrl + '/rest/v1/rpc/consume_jarvis_daily_quota', {
    method: 'POST',
    headers: {
      apikey: apiKey,
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json'
    },
    body: '{}',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(7000)
  }).catch(() => null);

  if (!quotaResponse) {
    return { error: 'QUOTA_SERVICE_UNAVAILABLE', status: 503, quotaHttpStatus: 0, quotaDatabaseCode: '' };
  }
  if (!quotaResponse.ok) {
    const failure = await quotaResponse.json().catch(() => null);
    const databaseCode = typeof failure?.code === 'string' && /^[A-Z0-9]{5}$/.test(failure.code)
      ? failure.code
      : '';
    return {
      error: 'QUOTA_SERVICE_UNAVAILABLE',
      status: 503,
      quotaHttpStatus: quotaResponse.status,
      quotaDatabaseCode: databaseCode
    };
  }
  const rows = await quotaResponse.json().catch(() => null);
  const quota = Array.isArray(rows) ? rows[0] : null;
  if (!quota || typeof quota.allowed !== 'boolean') return { error: 'INVALID_QUOTA_RESPONSE', status: 503 };
  if (!quota.allowed) {
    return {
      error: 'DAILY_LIMIT_REACHED',
      status: 429,
      requestsUsed: Number(quota.requests_used) || 25
    };
  }
  return {
    userId: user.id,
    requestsUsed: Number(quota.requests_used) || 1,
    requestsRemaining: Number(quota.requests_remaining) || 0
  };
}

function retryDelay(response, data) {
  const header = Number(response.headers.get('retry-after'));
  if (Number.isFinite(header) && header > 0) return Math.min(60, Math.ceil(header));
  const details = data && data.error && Array.isArray(data.error.details) ? data.error.details : [];
  for (const detail of details) {
    const match = String(detail && (detail.retryDelay || detail.retry_delay) || '').match(/^(\d+(?:\.\d+)?)s$/);
    if (match) return Math.min(60, Math.max(1, Math.ceil(Number(match[1]))));
  }
  return 15;
}

function diagnostics(startedAt, attemptedModels, upstreamStatus, outcome, primaryFailureStatus = null, primaryFailureKind = null) {
  return {
    model: attemptedModels[attemptedModels.length - 1] || MODEL,
    primaryModel: MODEL,
    fallbackModel: FALLBACK_MODEL,
    modelsTried: attemptedModels.slice(),
    attempts: attemptedModels.length,
    fallbackAttempted: attemptedModels.includes(FALLBACK_MODEL),
    elapsedMs: Date.now() - startedAt,
    upstreamStatus,
    primaryFailureStatus,
    primaryFailureKind,
    outcome
  };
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
  const models = [MODEL, FALLBACK_MODEL];
  const attemptedModels = [];
  let upstreamStatus = null;
  let primaryFailureStatus = null;
  let primaryFailureKind = null;

  for (let index = 0; index < models.length; index += 1) {
    const model = models[index];
    const remaining = TOTAL_UPSTREAM_BUDGET_MS - (Date.now() - startedAt);
    if (remaining < 1000) {
      return {
        status: 504,
        code: 'UPSTREAM_TIMEOUT',
        message: 'The Gemini request reached its total time limit. Please retry.',
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'total_budget_exhausted', primaryFailureStatus, primaryFailureKind)
      };
    }
    attemptedModels.push(model);
    let response;
    try {
      response = await fetch(UPSTREAM_BASE + model + ':generateContent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(Math.min(PER_MODEL_TIMEOUT_MS, remaining))
      });
      upstreamStatus = response.status;
    } catch (error) {
      const timedOut = error && ['AbortError', 'TimeoutError'].includes(error.name);
      if (index === 0) {
        primaryFailureKind = timedOut ? 'timeout' : 'network_error';
        continue;
      }
      return {
        status: timedOut ? 504 : 503,
        code: timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_CONNECTION_FAILED',
        message: timedOut
          ? 'Google Gemini did not respond within the bounded time budget. Please retry.'
          : 'The J.A.R.V.I.S. server could not connect to Google Gemini using either model.',
        diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, timedOut ? 'upstream_timeout' : 'network_error', primaryFailureStatus, primaryFailureKind)
      };
    }

    const data = await response.json().catch(() => null);
    if (response.ok) {
      if (!data || typeof data !== 'object') {
        return { status: 502, code: 'UPSTREAM_INVALID_RESPONSE', message: 'Google Gemini returned an unreadable response. Retry the request.', diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'invalid_upstream_response', primaryFailureStatus, primaryFailureKind) };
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
          message: blocked ? 'Gemini could not answer this prompt under its safety rules. Rephrase the request.' : 'Gemini returned no text. Try a shorter or more specific prompt.',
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
    if (RETRYABLE_PROVIDER_STATUSES.has(response.status) && index === 0) {
      primaryFailureStatus = response.status;
      primaryFailureKind = 'provider_5xx';
      continue;
    }
    return {
      status: response.status >= 500 ? 503 : 502,
      code: response.status >= 500 ? 'GEMINI_TEMPORARILY_UNAVAILABLE' : 'GEMINI_REQUEST_REJECTED',
      message: response.status >= 500
        ? 'Google Gemini is temporarily unavailable on both the primary and backup model. Try again shortly.'
        : 'Google Gemini rejected this request. Check the request format, model availability, and project permissions.',
      diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, response.status >= 500 ? 'provider_unavailable' : 'request_rejected', primaryFailureStatus, primaryFailureKind)
    };
  }

  return {
    status: 504,
    code: 'UPSTREAM_TIMEOUT',
    message: 'The Gemini request reached its total time limit. Please retry.',
    diagnostics: diagnostics(startedAt, attemptedModels, upstreamStatus, 'total_budget_exhausted', primaryFailureStatus, primaryFailureKind)
  };
}

Deno.serve(async (req: Request) => {
  const requestId = crypto.randomUUID();
  const origin = req.headers.get('origin') || '';
  const headers = headersFor(origin, requestId);
  const respond = (status: number, body: Record<string, unknown>) => reply(status, body, headers);

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return fail(403, 'ORIGIN_NOT_ALLOWED', 'This app origin is not allowed to use the Gemini service.', requestId, headers);
  }
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (req.method === 'GET') {
    return respond(200, {
      configured: Boolean(Deno.env.get('GEMINI_API_KEY')),
      authenticationRequired: true,
      model: MODEL,
      fallbackModel: FALLBACK_MODEL,
      requestId
    });
  }
  if (req.method !== 'POST') {
    return fail(405, 'METHOD_NOT_ALLOWED', 'Use GET for status or POST to send a question.', requestId, headers);
  }

  const contentLength = Number(req.headers.get('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > 20000) {
    return fail(413, 'REQUEST_TOO_LARGE', 'The Gemini request exceeded the server size limit.', requestId, headers);
  }
  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).length > 20000) {
    return fail(413, 'REQUEST_TOO_LARGE', 'The Gemini request exceeded the server size limit.', requestId, headers);
  }
  let body;
  try { body = JSON.parse(rawBody); } catch (_) { body = null; }
  const checked = validate(body);
  if (checked.error) return fail(400, 'INVALID_REQUEST', checked.error, requestId, headers);

  const key = Deno.env.get('GEMINI_API_KEY') || '';
  if (!key) {
    return fail(503, 'AI_NOT_CONFIGURED', 'Gemini is not configured on the server. Add GEMINI_API_KEY as a Supabase Edge Function secret, then retry.', requestId, headers);
  }

  const authorization = req.headers.get('authorization') || '';
  const match = authorization.match(/^Bearer ([A-Za-z0-9._~-]{20,8192})$/);
  if (!match) return fail(401, 'AUTH_REQUIRED', 'Sign in to use J.A.R.V.I.S. AI.', requestId, headers);

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') || '').replace(/\/$/, '');
  const apiKey = getSupabaseApiKey();
  if (!supabaseUrl || !apiKey) {
    return fail(503, 'AUTH_NOT_CONFIGURED', 'J.A.R.V.I.S. authentication is not configured on the server.', requestId, headers);
  }

  let auth;
  try {
    auth = await authenticateAndConsumeQuota(match[1], supabaseUrl, apiKey);
  } catch (_) {
    auth = { error: 'AUTH_SERVICE_UNAVAILABLE', status: 503 };
  }
  if (auth.error) {
    const quotaFailure = auth.error === 'QUOTA_SERVICE_UNAVAILABLE' || auth.error === 'INVALID_QUOTA_RESPONSE';
    const preflightDiagnostics = quotaFailure ? {
      stage: 'quota_rpc',
      httpStatus: Number(auth.quotaHttpStatus) || 0,
      databaseCode: String(auth.quotaDatabaseCode || '')
    } : undefined;
    console.error(JSON.stringify({
      event: 'gemini_preflight_failure',
      requestId,
      stage: quotaFailure ? 'quota_rpc' : 'authentication',
      code: auth.error,
      httpStatus: Number(auth.quotaHttpStatus) || 0,
      databaseCode: String(auth.quotaDatabaseCode || '')
    }));
    const messages: Record<string, string> = {
      AUTH_REQUIRED: 'Sign in to use J.A.R.V.I.S. AI.',
      INVALID_OR_EXPIRED_SESSION: 'Your session is invalid or expired. Sign in again.',
      AUTH_SERVICE_UNAVAILABLE: 'Authentication is temporarily unavailable. Retry shortly.',
      INVALID_AUTH_RESPONSE: 'Authentication could not verify this session.',
      QUOTA_SERVICE_UNAVAILABLE: 'Usage limits could not be checked. No Gemini request was sent.',
      INVALID_QUOTA_RESPONSE: 'Usage limits returned an invalid response. No Gemini request was sent.',
      DAILY_LIMIT_REACHED: 'You have reached the daily AI request limit. Try again after the UTC day resets.'
    };
    return fail(auth.status, auth.error, messages[auth.error] || 'Authentication failed.', requestId, headers,
      auth.error === 'DAILY_LIMIT_REACHED' ? 86400 : 0,
      auth.error === 'DAILY_LIMIT_REACHED'
        ? { requestsUsed: auth.requestsUsed, requestsRemaining: 0 }
        : preflightDiagnostics);
  }

  const result = await callGoogle(key, checked.contents);
  const details = result.diagnostics || {};
  const log = {
    event: 'gemini_request',
    requestId,
    model: details.model || result.model || MODEL,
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
  if (result.status === 200) console.info(JSON.stringify(log));
  else console.error(JSON.stringify(log));

  if (result.status !== 200) {
    return fail(result.status, result.code, result.message, requestId, headers, result.retry || 0, result.diagnostics);
  }
  return respond(200, {
    text: result.text,
    model: result.model,
    requestId,
    diagnostics: result.diagnostics
  });
});