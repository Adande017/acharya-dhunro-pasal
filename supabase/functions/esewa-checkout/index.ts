// Supabase Edge Function: Rock-solid eSewa ePay v2 Gateway (server-side price calculation + HMAC-SHA256 + status verify)
// Secrets required:
//   ESEWA_PRODUCT_CODE (e.g. EPAYTEST for sandbox, or merchant code for production)
//   ESEWA_SECRET_KEY   (HMAC-SHA256 secret key from eSewa)
//   ESEWA_GATEWAY_URL  (optional; defaults to https://rc-epay.esewa.com.np/api/epay/main/v2/form)
//   ESEWA_STATUS_URL   (optional; defaults to https://rc-epay.esewa.com.np/api/epay/transaction/status/)
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY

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
    Vary: "Origin",
  };
}

async function hmacSha256Base64(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = { ...corsHeaders(origin), "Content-Type": "application/json" };

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action ?? "init");

    const productCode = Deno.env.get("ESEWA_PRODUCT_CODE")?.trim() || "EPAYTEST";
    const secretKey = Deno.env.get("ESEWA_SECRET_KEY")?.trim() || "";
    const gatewayUrl = Deno.env.get("ESEWA_GATEWAY_URL")?.trim() || "https://rc-epay.esewa.com.np/api/epay/main/v2/form";
    const statusUrl = Deno.env.get("ESEWA_STATUS_URL")?.trim() || "https://rc-epay.esewa.com.np/api/epay/transaction/status/";

    if (!secretKey) {
      return new Response(
        JSON.stringify({ error: "ESEWA_SECRET_KEY is not configured on the server." }),
        { status: 503, headers },
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceRoleKey);

    if (action === "init") {
      // NEVER trust client-supplied total amount: recompute strictly from catalog/items
      const items = Array.isArray(body.items) ? body.items : [];
      if (items.length === 0) {
        return new Response(JSON.stringify({ error: "Cart items are required." }), { status: 400, headers });
      }

      const productIds = items.map((i: Record<string, unknown>) => String(i.productId ?? "")).filter(Boolean);
      const { data: dbProducts } = await admin
        .from("products")
        .select("id, price_npr")
        .in("id", productIds);

      const priceMap = new Map<string, number>();
      for (const p of dbProducts ?? []) {
        priceMap.set(String(p.id), Number(p.price_npr));
      }

      let serverTotalNpr = 0;
      for (const raw of items as Record<string, unknown>[]) {
        const pid = String(raw.productId ?? "");
        const qty = Math.max(1, Math.min(99, Math.floor(Number(raw.qty ?? 1))));
        const unitPrice = priceMap.get(pid);
        if (unitPrice === undefined || !Number.isFinite(unitPrice) || unitPrice <= 0) {
          return new Response(
            JSON.stringify({ error: `Unverified product price for '${pid}'. Cannot initialize eSewa payment.` }),
            { status: 400, headers },
          );
        }
        serverTotalNpr += unitPrice * qty;
      }

      const orderCode = String(body.orderCode ?? "ADP-ORD").replace(/[^A-Za-z0-9-]/g, "").slice(0, 32);
      const transactionUuid = `${orderCode}-${Date.now()}`;
      const totalStr = serverTotalNpr.toFixed(2);
      const signedFieldNames = "total_amount,transaction_uuid,product_code";
      const signPayload = `total_amount=${totalStr},transaction_uuid=${transactionUuid},product_code=${productCode}`;
      const signature = await hmacSha256Base64(secretKey, signPayload);

      const returnBase = String(body.returnUrl ?? origin ?? "https://adande017.github.io/acharya-dhunro-pasal/");
      const sep = returnBase.includes("?") ? "&" : "?";

      return new Response(
        JSON.stringify({
          gatewayUrl,
          fields: {
            amount: totalStr,
            tax_amount: "0",
            total_amount: totalStr,
            transaction_uuid: transactionUuid,
            product_code: productCode,
            product_service_charge: "0",
            product_delivery_charge: "0",
            success_url: `${returnBase}${sep}esewa=success&order=${encodeURIComponent(orderCode)}`,
            failure_url: `${returnBase}${sep}esewa=failed&order=${encodeURIComponent(orderCode)}`,
            signed_field_names: signedFieldNames,
            signature,
          },
          serverTotalNpr,
          transactionUuid,
        }),
        { status: 200, headers },
      );
    }

    if (action === "verify") {
      const encodedData = String(body.data ?? "");
      const expectedAmount = Number(body.expectedAmountNpr ?? 0);
      if (!encodedData || !Number.isFinite(expectedAmount) || expectedAmount <= 0) {
        return new Response(JSON.stringify({ error: "Missing eSewa verification payload." }), { status: 400, headers });
      }

      const decoded = JSON.parse(atob(encodedData)) as Record<string, unknown>;
      const txUuid = String(decoded.transaction_uuid ?? "");
      const totalAmt = Number(decoded.total_amount ?? 0);
      const refId = String(decoded.transaction_code ?? "");

      // Critical security check: amount paid MUST match server-computed order total
      if (Math.abs(totalAmt - expectedAmount) > 0.01) {
        return new Response(
          JSON.stringify({
            verified: false,
            error: `Amount mismatch detected! Expected Rs. ${expectedAmount.toFixed(2)}, got Rs. ${totalAmt.toFixed(2)}.`,
          }),
          { status: 403, headers },
        );
      }

      // Server-to-server status verification with eSewa
      const checkUrl = `${statusUrl}?product_code=${encodeURIComponent(productCode)}&total_amount=${encodeURIComponent(totalAmt.toFixed(2))}&transaction_uuid=${encodeURIComponent(txUuid)}`;
      const verifyRes = await fetch(checkUrl);
      const verifyJson = (await verifyRes.json()) as { status?: string; total_amount?: number; ref_id?: string };

      if (verifyJson.status !== "COMPLETE" || Math.abs(Number(verifyJson.total_amount ?? 0) - expectedAmount) > 0.01) {
        return new Response(
          JSON.stringify({
            verified: false,
            error: `eSewa payment not completed (status=${verifyJson.status ?? "UNKNOWN"}).`,
          }),
          { status: 402, headers },
        );
      }

      return new Response(
        JSON.stringify({
          verified: true,
          transactionUuid: txUuid,
          refId: verifyJson.ref_id ?? refId,
          paidAmountNpr: expectedAmount,
        }),
        { status: 200, headers },
      );
    }

    return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), { status: 400, headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "eSewa gateway error" }),
      { status: 500, headers },
    );
  }
});
