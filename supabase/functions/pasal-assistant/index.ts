// Optional Future Upgrade: Supabase Edge Function for AI-Powered Pasal Assistant (Gemini)
// Currently the website runs on the free $0 built-in assistant engine.
// Whenever you are ready to enable real AI answers:
//   1. supabase secrets set GEMINI_API_KEY="your-gemini-api-key"
//   2. supabase functions deploy pasal-assistant --no-verify-jwt
//   3. Set VITE_ASSISTANT_AI_ENABLED=true in your frontend build environment.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ALLOWED_ORIGINS = new Set([
  "https://adande017.github.io",
  "https://localhost",
  "http://localhost:5173",
  "http://localhost:4179",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4179",
]);

const RATE_WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  if (ipHits.size > 2000) {
    for (const [key, list] of ipHits.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) ipHits.delete(key);
    }
  }
  return false;
}

function corsHeaders(origin: string | null): Record<string, string> {
  const allowed = origin && ALLOWED_ORIGINS.has(origin) ? origin : "https://adande017.github.io";
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const SYSTEM_PROMPT = `You are the friendly shop helper for Acharya Dhunro Pasal in Kathmandu, Nepal.
Facts you must stick to strictly (never invent prices, discounts, or policies):
- Product: Handmade Corn Puff Pipes (Dhungro) puffed in small batches from traditional non-hybrid maize.
- Packs: Snack bag (home & teatime), Party pack (birthdays, puja, gatherings), Bulk order (wholesale sacks for kirana shops & events).
- Ordering: Zero upfront online payment. Customers place a pending order online, on WhatsApp, or by phone (+977 984-5044572). Staff call to confirm stock & delivery/pickup first. Payment is via Global IME QR (Roman Acharya) or in person only after confirmation.
- Android app: Official signed APK available on the Android App page.
- Game: Dhunro Inferno full-screen game; signed-in accounts earn server-verified points and single-use vouchers verified by staff.
- Human handoff: If the customer asks for custom wholesale pricing, bulk delivery timing, complaints, or wants to speak/meet a real person, politely suggest booking a callback/appointment in the chat box or calling +977 984-5044572.
- Language: Reply in the same language the customer uses (Nepali, Roman Nepali, or English). Keep replies concise (2 to 4 short sentences), plain, and natural. Never use em dashes.`;

async function fetchTrustedStockSummary(): Promise<string> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();
  if (!supabaseUrl || !serviceRoleKey) return "";

  try {
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const [productsRes, availRes] = await Promise.all([
      admin.from("inventory_products").select("product_id, name").eq("active", true).order("sort_order"),
      admin.from("inventory_availability").select("product_id, status"),
    ]);
    if (productsRes.error || availRes.error || !productsRes.data?.length) return "";

    const byId = new Map<string, string>();
    for (const row of availRes.data ?? []) {
      byId.set(String(row.product_id), String(row.status));
    }
    const parts = productsRes.data.map((p) => {
      const st = byId.get(String(p.product_id));
      const label =
        st === "in_stock"
          ? "In stock"
          : st === "low_stock"
            ? "Low stock"
            : st === "unavailable"
              ? "Currently out of stock"
              : "Confirm by phone";
      return `${String(p.name)}: ${label}`;
    });
    return `\nCurrent live stock status: ${parts.join(" | ")}`;
  } catch {
    return "";
  }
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

  const clientIp =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ error: "Too many assistant requests. Please wait a moment." }),
      { status: 429, headers },
    );
  }

  try {
    const apiKey = Deno.env.get("GEMINI_API_KEY")?.trim();
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "AI assistant not configured" }), { status: 503, headers });
    }

    let body: { message?: string } = {};
    try {
      body = (await req.json()) as { message?: string };
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON body" }), { status: 400, headers });
    }
    const userMessage = String(body?.message ?? "").trim().slice(0, 500);
    if (!userMessage) {
      return new Response(JSON.stringify({ error: "Empty message" }), { status: 400, headers });
    }

    // Fetch live stock server-side rather than trusting client-provided system prompt text
    const stockNote = await fetchTrustedStockSummary();

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT + stockNote }] },
          contents: [{ role: "user", parts: [{ text: userMessage }] }],
          generationConfig: {
            maxOutputTokens: 384,
            temperature: 0.3,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      },
    );

    if (!geminiResp.ok) {
      return new Response(JSON.stringify({ error: "Upstream AI error" }), { status: 502, headers });
    }

    const payload = (await geminiResp.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
    };
    const reply = (payload.candidates?.[0]?.content?.parts ?? [])
      .filter((part) => !part.thought && typeof part.text === "string")
      .map((part) => part.text)
      .join("")
      .trim();
    if (!reply) {
      return new Response(JSON.stringify({ error: "Empty AI response" }), { status: 502, headers });
    }

    const lower = `${userMessage} ${reply}`.toLowerCase();
    const suggestAppointment =
      /(?:\b(?:appoint\w*|callback|call me|meet|human|person|wholesale|bulk|price|rate|kati|bhau|complaint|problem)\b|भेट|अपोइन्टमेन्ट|कुरा|भाउ)/i.test(
        lower,
      );

    return new Response(JSON.stringify({ reply, suggestAppointment }), { status: 200, headers });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Assistant error";
    return new Response(JSON.stringify({ error: message }), { status: 500, headers });
  }
});
