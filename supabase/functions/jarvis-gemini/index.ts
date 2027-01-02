// This legacy Edge Function is intentionally disabled in the current build.
Deno.serve((_req: Request) => {
  return new Response(JSON.stringify({
    error: {
      code: 'AI_PROVIDER_DISABLED',
      message: 'External generative-AI services are not enabled in this build.'
    }
  }), {
    status: 410,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, max-age=0',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer'
    }
  });
});
