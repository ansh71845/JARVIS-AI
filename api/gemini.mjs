// This legacy route is intentionally disabled in the current J.A.R.V.I.S. build.
// Do not restore provider calls or accept API keys through this endpoint.
export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  return res.status(410).json({
    error: {
      code: 'AI_PROVIDER_DISABLED',
      message: 'External generative-AI services are not enabled in this build.'
    }
  });
}
