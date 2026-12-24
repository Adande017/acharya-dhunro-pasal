// Supabase Edge Function: Server-side Cloudflare Turnstile CAPTCHA verification + pending order submission
// Deploy with: supabase functions deploy submit-order
// Required Supabase Function Secrets:
//   TURNSTILE_SECRET_KEY (from Cloudflare Turnstile dashboard)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY (provided automatically by Supabase)

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://greyskull.me",
  "https://www.greyskull.me",
  "https://adande017.github.io",
  "https://localhost",
  "http://localhost:5173",
  "http://localhost:4179",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4179",
]);

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://adande017.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = { ...corsHeaders(origin), "Content-Type": "application/json" };

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  try {
    let body: Record<string, unknown> | null = null;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON request body." }), {
        status: 400,
        headers,
      });
    }
    const {
      customer_name,
      customer_phone,
      note = "",
      items,
      idempotency_key,
      turnstile_token,
    } = body ?? {};

    const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY")?.trim();
    if (!turnstileSecret) {
      return new Response(
        JSON.stringify({ error: "Server CAPTCHA verification is not configured." }),
        { status: 503, headers },
      );
    }

    if (!turnstile_token || typeof turnstile_token !== "string") {
      return new Response(
        JSON.stringify({ error: "Please complete the human verification challenge before ordering." }),
        { status: 400, headers },
      );
    }

    // Verify Cloudflare Turnstile token strictly server-side
    const verifyForm = new URLSearchParams();
    verifyForm.set("secret", turnstileSecret);
    verifyForm.set("response", turnstile_token);
    const remoteIp = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    if (remoteIp) verifyForm.set("remoteip", remoteIp);

    const verifyResp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: verifyForm,
    });
    if (!verifyResp.ok) {
      return new Response(
        JSON.stringify({ error: "Could not reach human verification service. Please retry." }),
        { status: 502, headers },
      );
    }
    const verifyData = (await verifyResp.json()) as { success?: boolean };

    if (!verifyData.success) {
      return new Response(
        JSON.stringify({ error: "Human verification failed. Please retry the CAPTCHA." }),
        { status: 403, headers },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    const { data, error } = await adminClient.rpc("place_customer_order", {
      p_customer_name: customer_name,
      p_customer_phone: customer_phone,
      p_note: note,
      p_items: items,
      p_idempotency_key: idempotency_key ?? null,
      p_captcha_verified: true,
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400, headers });
    }

    return new Response(JSON.stringify({ data }), { status: 200, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Order submission failed";
    return new Response(JSON.stringify({ error: message }), { status: 500, headers });
  }
});
