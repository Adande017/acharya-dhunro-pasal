// Supabase Edge Function: Send Official Acharya Dhunro Pasal Bill to Customer Email
// Secrets required:
//   RESEND_API_KEY (from resend.com)
//   BILL_FROM_EMAIL (optional; defaults to "Acharya Dhunro Pasal <onboarding@resend.dev>")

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

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const headers = { ...corsHeaders(origin), "Content-Type": "application/json" };

  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  try {
    const body = (await req.json()) as {
      orderCode?: string;
      customerName?: string;
      customerEmail?: string;
      customerPhone?: string;
      deliveryAddress?: string;
      paymentStatusLabel?: string;
      createdAt?: string;
      items?: Array<{ name: string; shopName?: string; qty: number; priceNpr: number }>;
      totalNpr?: number;
    };

    const email = String(body.customerEmail ?? "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: "Valid customer email is required." }), { status: 400, headers });
    }

    const resendKey = Deno.env.get("RESEND_API_KEY")?.trim();
    if (!resendKey) {
      return new Response(
        JSON.stringify({ sent: false, error: "RESEND_API_KEY is not configured on the server." }),
        { status: 503, headers },
      );
    }

    const orderCode = escapeHtml(String(body.orderCode ?? "ADP-ORD"));
    const customerName = escapeHtml(String(body.customerName ?? "Valued Customer"));
    const customerPhone = escapeHtml(String(body.customerPhone ?? ""));
    const deliveryAddress = escapeHtml(String(body.deliveryAddress ?? ""));
    const paymentStatus = escapeHtml(String(body.paymentStatusLabel ?? ""));
    const items = Array.isArray(body.items) ? body.items : [];
    const computedTotal = items.reduce((sum, i) => sum + Number(i.priceNpr) * Number(i.qty), 0);

    const rowsHtml = items
      .map(
        (i) => `<tr>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(i.name)}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center;">${Number(i.qty)}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;">Rs. ${Number(i.priceNpr).toFixed(2)}</td>
          <td style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:right;"><strong>Rs. ${(Number(i.priceNpr) * Number(i.qty)).toFixed(2)}</strong></td>
        </tr>`,
      )
      .join("");

    const html = `
      <div style="font-family:Segoe UI,Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
        <h2 style="margin:0 0 4px;color:#3d2b1f;">Acharya Dhungro Pasal — Official Bill</h2>
        <p style="margin:0 0 16px;color:#6b7280;font-size:13px;">Bharatpur-15, Mangalpur, Chitwan · +977 984-5044572</p>
        <p style="font-size:14px;"><strong>Order ID:</strong> ${orderCode}<br/>
        <strong>Customer:</strong> ${customerName} (${customerPhone})<br/>
        <strong>Delivery Address:</strong> ${deliveryAddress}<br/>
        <strong>Payment Status:</strong> ${paymentStatus}</p>
        <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
          <thead>
            <tr style="background:#f9fafb;text-align:left;">
              <th style="padding:8px;border-bottom:2px solid #d1d5db;">Item</th>
              <th style="padding:8px;border-bottom:2px solid #d1d5db;text-align:center;">Qty</th>
              <th style="padding:8px;border-bottom:2px solid #d1d5db;text-align:right;">Unit Price</th>
              <th style="padding:8px;border-bottom:2px solid #d1d5db;text-align:right;">Line Total</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <p style="text-align:right;font-size:18px;margin:12px 0 0;"><strong>Grand Total: Rs. ${computedTotal.toFixed(2)}</strong></p>
        <p style="margin-top:20px;font-size:12px;color:#6b7280;">Thank you for ordering from Acharya Dhungro Pasal!</p>
      </div>
    `;

    const fromEmail = Deno.env.get("BILL_FROM_EMAIL")?.trim() || "Acharya Dhunro Pasal <onboarding@resend.dev>";
    const mailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [email],
        subject: `Bill for Order ${body.orderCode ?? ""} — Acharya Dhungro Pasal (Rs. ${computedTotal.toFixed(2)})`,
        html,
      }),
    });

    if (!mailRes.ok) {
      const errTxt = await mailRes.text();
      return new Response(JSON.stringify({ sent: false, error: errTxt }), { status: 502, headers });
    }

    return new Response(JSON.stringify({ sent: true, to: email, totalNpr: computedTotal }), { status: 200, headers });
  } catch (err) {
    return new Response(
      JSON.stringify({ sent: false, error: err instanceof Error ? err.message : "Email failed" }),
      { status: 500, headers },
    );
  }
});
