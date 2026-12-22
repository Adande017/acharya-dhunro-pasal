import { useState } from "react";
import { Mail, Printer, ReceiptText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatNpr } from "@/lib/marketplace";
import type { PlacedMultiVendorOrder } from "@/lib/multivendor-store";
import { SHOP } from "@/lib/shop";
import { getSupabaseAnonKey, getSupabaseFunctionsUrl } from "@/lib/supabase";

export function OrderBillForm({ order }: { order: PlacedMultiVendorOrder }) {
  const [mailStatus, setMailStatus] = useState<"idle" | "sending" | "sent" | "fallback">("idle");
  const [mailMsg, setMailMsg] = useState("");

  const computedTotal = order.items.reduce((sum, item) => sum + item.priceNpr * item.qty, 0);

  async function sendBillEmail() {
    if (!order.customerEmail) {
      setMailMsg("No customer email provided for this order.");
      return;
    }
    setMailStatus("sending");
    setMailMsg("");
    const fnUrl = getSupabaseFunctionsUrl("send-order-bill");
    const anonKey = getSupabaseAnonKey();

    if (fnUrl && anonKey) {
      try {
        const res = await fetch(fnUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: anonKey,
            Authorization: `Bearer ${anonKey}`,
          },
          body: JSON.stringify({
            orderCode: order.orderCode,
            customerName: order.customerName,
            customerEmail: order.customerEmail,
            customerPhone: order.customerPhone,
            deliveryAddress: order.deliveryAddress,
            paymentStatusLabel: order.paymentStatusLabel,
            createdAt: order.createdAt,
            items: order.items,
            totalNpr: computedTotal,
          }),
        });
        const data = (await res.json()) as { sent?: boolean; error?: string };
        if (res.ok && data.sent) {
          setMailStatus("sent");
          setMailMsg(`Official bill emailed to ${order.customerEmail}.`);
          return;
        }
      } catch {
        // Fall through to mailto fallback
      }
    }

    // Fallback: open pre-filled email client with full itemized bill
    const lines = [
      `${SHOP.name} — Official Order Bill`,
      `Order ID: ${order.orderCode}`,
      `Date: ${new Date(order.createdAt).toLocaleString()}`,
      `Customer: ${order.customerName} (${order.customerPhone})`,
      `Address: ${order.deliveryAddress}`,
      `Payment: ${order.paymentStatusLabel}`,
      "",
      "Items:",
      ...order.items.map(
        (i, idx) =>
          `${idx + 1}. ${i.name} (${i.qty} x ${formatNpr(i.priceNpr)}) = ${formatNpr(i.priceNpr * i.qty)}`,
      ),
      "",
      `Grand Total: ${formatNpr(computedTotal)}`,
    ];
    window.location.href = `mailto:${encodeURIComponent(order.customerEmail)}?subject=${encodeURIComponent(
      `Bill for Order ${order.orderCode} — ${SHOP.name}`,
    )}&body=${encodeURIComponent(lines.join("\n"))}`;
    setMailStatus("fallback");
    setMailMsg(`Opened email draft for ${order.customerEmail}.`);
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-4 text-xs shadow-sm print:border-black print:shadow-none">
      <div className="flex items-start justify-between gap-2 border-b border-border pb-3">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-fg">
            <ReceiptText className="size-4 text-[var(--color-primary-text)]" />
            {SHOP.name} — Order Bill
          </p>
          <p className="text-[11px] text-muted">{SHOP.city} · {SHOP.phoneDisplay}</p>
        </div>
        <div className="text-right">
          <p className="font-mono font-bold text-fg">{order.orderCode}</p>
          <p className="text-[11px] text-muted">{new Date(order.createdAt).toLocaleString()}</p>
        </div>
      </div>

      <div className="mt-3 grid gap-1 text-[12px]">
        <p><strong>Customer:</strong> {order.customerName} · {order.customerPhone}</p>
        {order.customerEmail && <p><strong>Email:</strong> {order.customerEmail}</p>}
        <p><strong>Delivery:</strong> {order.deliveryAddress}</p>
        <p><strong>Payment:</strong> {order.paymentStatusLabel}</p>
      </div>

      <table className="mt-3 w-full border-collapse text-[12px]">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="py-1.5">Item</th>
            <th className="py-1.5 text-center">Qty</th>
            <th className="py-1.5 text-right">Rate</th>
            <th className="py-1.5 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.id} className="border-b border-border/50">
              <td className="py-1.5 pr-2">
                <span className="font-medium text-fg">{item.name}</span>
                {item.itemNote && <span className="block text-[11px] text-muted">Note: {item.itemNote}</span>}
              </td>
              <td className="py-1.5 text-center tabular-nums">{item.qty}</td>
              <td className="py-1.5 text-right tabular-nums">{formatNpr(item.priceNpr)}</td>
              <td className="py-1.5 text-right font-semibold tabular-nums">{formatNpr(item.priceNpr * item.qty)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-3 flex items-center justify-between text-sm font-bold">
        <span>Grand Total (Locked)</span>
        <span className="tabular-nums text-[var(--color-primary-text)]">{formatNpr(computedTotal)}</span>
      </div>

      {mailMsg && (
        <p className="mt-2 rounded-lg bg-surface-muted px-2.5 py-1.5 text-[11px] text-fg" role="status">
          {mailMsg}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-2 print:hidden">
        <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
          <Printer className="size-3.5" /> Print / PDF Bill
        </Button>
        {order.customerEmail && (
          <Button
            type="button"
            variant="walnut"
            size="sm"
            disabled={mailStatus === "sending"}
            onClick={sendBillEmail}
          >
            <Mail className="size-3.5" />
            {mailStatus === "sending" ? "Sending Bill…" : mailStatus === "sent" ? "Bill Emailed ✓" : "Email Bill"}
          </Button>
        )}
      </div>
    </div>
  );
}
