import { createClient } from "npm:@supabase/supabase-js@2.121.0";

const corsOrigins = new Set([
  "https://jarvis-ai-five-nu.vercel.app",
  "https://jarvis-ai-ansh-0328.vercel.app",
  "https://jarvis-ai-git-audit-jarvis-mark-vii-hardening-ansh-0328.vercel.app",
  "https://jarvis-ai.embarko.app",
  "capacitor://localhost",
  "http://localhost",
  "https://localhost"
]);

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") || "";
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff"
  });

  if (corsOrigins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type");
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Max-Age", "600");
  }

  const reply = (status: number, body: Record<string, unknown>) =>
    new Response(JSON.stringify(body), { status, headers });

  if (req.method === "OPTIONS") {
    if (origin && !corsOrigins.has(origin)) return reply(403, { error: "ORIGIN_NOT_ALLOWED" });
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") return reply(405, { error: "METHOD_NOT_ALLOWED" });
  if (origin && !corsOrigins.has(origin)) return reply(403, { error: "ORIGIN_NOT_ALLOWED" });

  const authorization = req.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer ([A-Za-z0-9._~-]{20,8192})$/);
  if (!match) return reply(401, { error: "AUTH_REQUIRED" });

  const supabaseUrl = Deno.env.get("SUPABASE_URL") || "";
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return reply(503, { error: "ACCOUNT_DELETION_NOT_CONFIGURED" });
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  const { data: userData, error: authError } = await authClient.auth.getUser(match[1]);
  if (authError || !userData.user?.id) return reply(401, { error: "INVALID_OR_EXPIRED_SESSION" });

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });
  // Revoke refresh tokens across every device before deleting the account.
  // Already-issued access JWTs remain valid until their exp claim; this is not instant JWT revocation.
  const { error: revokeError } = await adminClient.auth.admin.signOut(match[1], 'global');
  if (revokeError) {
    return reply(503, { error: "ACCOUNT_SESSION_REVOCATION_FAILED", message: "The account could not be securely signed out. No deletion was performed; retry later." });
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(userData.user.id);
  if (deleteError) {
    return reply(503, { error: "ACCOUNT_DELETION_FAILED", message: "The account could not be deleted. Refresh sessions were revoked, but an already-issued access token may remain valid until expiry. Retry later or contact support." });
  }

  return reply(200, { deleted: true, message: "The authenticated J.A.R.V.I.S. account was deleted." });
});
