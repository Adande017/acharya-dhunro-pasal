import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Copy,
  Gamepad2,
  Minus,
  Package,
  Phone,
  Plus,
  QrCode,
  Store,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { DeliveryQrCard } from "@/components/delivery-qr-card";
import type { OrderClaimPayload } from "@/components/game-page";
import {
  buildCommercialOrderWhatsAppUrl,
  formatNpr,
  type CommercialProduct,
} from "@/lib/marketplace";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  asset,
  buildMailtoUrl,
  buildWhatsAppUrl,
  clampQty,
  createIdempotencyKey,
  mailHref,
  sanitizeInputDraft,
  sanitizeLine,
  SHOP,
  telHref,
  type PackId,
} from "@/lib/shop";
import { getSupabaseAnonKey, getSupabaseFunctionsUrl, supabase } from "@/lib/supabase";
import { resetTilt, updateTilt } from "@/lib/tilt";
import { useInventoryAvailability } from "@/lib/use-inventory-availability";
import { useProductCatalog } from "@/lib/use-product-catalog";
import { cn } from "@/lib/utils";

type CustomerOrderReceipt = {
  order_id: string;
  product_id: string;
  quantity: number;
  status?: "pending" | "confirmed" | "cancelled";
  created_at: string;
  delivery_qr_token?: string | null;
  delivery_qr_payload?: string | null;
  delivery_qr_hint?: string | null;
  deduplicated?: boolean;
};

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || "";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
          theme?: "light" | "dark" | "auto";
        },
      ) => string;
      remove?: (widgetId: string) => void;
      reset?: (widgetId: string) => void;
    };
  }
}

function messageOf(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.15 6.37 2.15 11.75c0 1.72.45 3.4 1.32 4.88L2 22l5.54-1.43a10.1 10.1 0 0 0 4.5 1.05h.04c5.46 0 9.89-4.37 9.89-9.75C21.97 6.37 17.5 2 12.04 2Zm0 17.85h-.03a8.3 8.3 0 0 1-4.22-1.16l-.3-.18-3.28.85.88-3.15-.2-.32a8.17 8.17 0 0 1-1.27-4.39c0-4.52 3.73-8.2 8.32-8.2 4.58 0 8.32 3.68 8.32 8.2 0 4.52-3.74 8.2-8.22 8.2Zm4.55-6.14c-.25-.12-1.47-.72-1.7-.8-.23-.08-.4-.12-.56.12-.17.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.04-.38-1.98-1.2-.73-.64-1.22-1.44-1.37-1.68-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.77-1.84-.2-.48-.4-.41-.56-.42h-.48c-.16 0-.43.06-.65.31-.23.25-.86.83-.86 2.03s.88 2.36 1 2.52c.12.17 1.73 2.63 4.19 3.69.59.25 1.04.4 1.4.52.59.19 1.12.16 1.54.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29Z" />
    </svg>
  );
}

export function OrderPage({
  initialPack = "snack",
  claimedOrder = null,
  onClearClaimedOrder,
  commercialProduct = null,
  onClearCommercialProduct,
  onHome,
  onProducts,
  onMarketplace,
  onGames,
}: {
  initialPack?: PackId;
  claimedOrder?: OrderClaimPayload | null;
  onClearClaimedOrder?: () => void;
  commercialProduct?: CommercialProduct | null;
  onClearCommercialProduct?: () => void;
  onHome: () => void;
  onProducts?: () => void;
  onMarketplace?: () => void;
  onGames?: () => void;
}) {
  const [pack, setPack] = useState<PackId>(claimedOrder?.packId ?? initialPack);
  const [qty, setQty] = useState(claimedOrder?.qty ?? 1);
  const [qtyText, setQtyText] = useState(String(claimedOrder?.qty ?? 1));
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState(claimedOrder?.note ?? "");
  const [payOpen, setPayOpen] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [orderReviewOpen, setOrderReviewOpen] = useState(false);
  const [orderAcknowledged, setOrderAcknowledged] = useState(false);
  const [orderPending, setOrderPending] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderReceipt, setOrderReceipt] = useState<CustomerOrderReceipt | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() => createIdempotencyKey());
  const [turnstileToken, setTurnstileToken] = useState<string>("");
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  function updateQty(nextQty: number) {
    const clamped = clampQty(nextQty);
    setQty(clamped);
    setQtyText(String(clamped));
  }

  const formId = useId();
  const { availability, loading, error, refresh } = useInventoryAvailability();
  const { products, error: catalogError } = useProductCatalog();

  useEffect(() => {
    window.scrollTo(0, 0);
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (claimedOrder) {
      setPack(claimedOrder.packId);
      updateQty(claimedOrder.qty);
      setNote(sanitizeLine(claimedOrder.note, 200));
    }
  }, [claimedOrder]);

  useEffect(() => {
    if (commercialProduct) {
      setNote(
        sanitizeLine(
          `Partner Shop: ${commercialProduct.shopName} — ${commercialProduct.name} (${formatNpr(commercialProduct.priceNpr)} / ${commercialProduct.unit})`,
          200,
        ),
      );
    }
  }, [commercialProduct]);

  useEffect(() => {
    if (!products.some((product) => product.product_id === pack) && products.length) {
      setPack(products[0].product_id);
    }
  }, [pack, products]);

  const selectedProduct = products.find((product) => product.product_id === pack);
  const order = {
    name,
    phone,
    pack,
    qty,
    note,
    packName: commercialProduct
      ? `${commercialProduct.name} (${commercialProduct.shopName})`
      : selectedProduct?.name,
  };
  const whatsAppOrderUrl = commercialProduct
    ? buildCommercialOrderWhatsAppUrl({
        shopName: commercialProduct.shopName,
        productName: commercialProduct.name,
        priceNpr: commercialProduct.priceNpr,
        unit: commercialProduct.unit,
        qty,
        customerName: name,
        phone,
        note,
      })
    : buildWhatsAppUrl(order);

  function copyPhoneNumber() {
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard
      .writeText(SHOP.phoneDisplay)
      .then(() => {
        setCopiedPhone(true);
        if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
        copyTimerRef.current = window.setTimeout(() => {
          setCopiedPhone(false);
          copyTimerRef.current = null;
        }, 2000);
      })
      .catch(() => {});
  }

  function reviewOrder(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const clamped = clampQty(Number(qtyText || qty));
    setQty(clamped);
    setQtyText(String(clamped));
    setOrderError("");
    setOrderAcknowledged(false);
    setOrderReviewOpen(true);
  }

  useEffect(() => {
    setIdempotencyKey(createIdempotencyKey());
  }, [name, phone, pack, qty, note]);

  // Mount Cloudflare Turnstile challenge only when configured via VITE_TURNSTILE_SITE_KEY
  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !orderReviewOpen) {
      setTurnstileToken("");
      return;
    }

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !turnstileContainerRef.current || !window.turnstile) return;
      if (turnstileWidgetIdRef.current && window.turnstile.remove) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: "light",
        callback: (token: string) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(""),
        "error-callback": () => setTurnstileToken(""),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      let script = document.querySelector<HTMLScriptElement>(
        'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]',
      );
      if (!script) {
        script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", renderWidget, { once: true });
    }

    return () => {
      cancelled = true;
      if (turnstileWidgetIdRef.current && window.turnstile?.remove) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, [orderReviewOpen]);

  async function confirmOrder(): Promise<void> {
    if (!supabase) {
      setOrderError("Online ordering is unavailable. Please contact us by phone or WhatsApp.");
      return;
    }

    if (TURNSTILE_SITE_KEY && !turnstileToken) {
      setOrderError("Please complete the human verification check before submitting.");
      return;
    }

    setOrderPending(true);
    setOrderError("");
    const cleanName = sanitizeLine(name, 80);
    const cleanPhone = sanitizeLine(phone, 24);
    const cleanNote = sanitizeLine(note, 200);
    try {
      let receipt: CustomerOrderReceipt | null = null;
      const fnUrl = TURNSTILE_SITE_KEY ? getSupabaseFunctionsUrl("submit-order") : null;

      if (TURNSTILE_SITE_KEY && fnUrl) {
        const resp = await fetch(fnUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: getSupabaseAnonKey(),
            Authorization: `Bearer ${getSupabaseAnonKey()}`,
          },
          body: JSON.stringify({
            customer_name: cleanName,
            customer_phone: cleanPhone,
            note: cleanNote,
            items: [{ product_id: pack, quantity: qty }],
            idempotency_key: idempotencyKey,
            turnstile_token: turnstileToken,
          }),
        });
        const rawBody = await resp.text();
        let payload: { data?: CustomerOrderReceipt; error?: string } = {};
        if (rawBody) {
          try {
            payload = JSON.parse(rawBody) as { data?: CustomerOrderReceipt; error?: string };
          } catch {
            // Non-JSON gateway response (e.g. 502/504 HTML)
          }
        }
        if (!resp.ok || payload.error || !payload.data) {
          throw new Error(payload.error || "Could not verify and submit your order.");
        }
        receipt = payload.data;
      } else {
        const { data, error: orderErrorResult } = await supabase.rpc("place_customer_order", {
          p_customer_name: cleanName,
          p_customer_phone: cleanPhone,
          p_note: cleanNote,
          p_items: [{ product_id: pack, quantity: qty }],
          p_idempotency_key: idempotencyKey,
        });
        if (orderErrorResult) throw orderErrorResult;
        if (!data) throw new Error("The shop did not return an order confirmation.");
        receipt = data;
      }

      setOrderReceipt(receipt);
      setOrderReviewOpen(false);
      setIdempotencyKey(createIdempotencyKey());
      setTurnstileToken("");
      onClearClaimedOrder?.();
      void refresh();
    } catch (err: unknown) {
      setTurnstileToken("");
      if (turnstileWidgetIdRef.current && window.turnstile?.reset) {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      }
      setOrderError(`Your order was not placed: ${messageOf(err)}`);
    } finally {
      setOrderPending(false);
    }
  }

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <header className="apple-chrome sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <Button type="button" variant="ghost" size="sm" onClick={onHome}>
            <ArrowLeft />
            <span>Home</span>
          </Button>
          <div className="flex items-center gap-2">
            {onProducts && (
              <Button type="button" variant="ghost" size="sm" onClick={onProducts}>
                <Package />
                <span className="hidden sm:inline">Packs</span>
              </Button>
            )}
            {onMarketplace && (
              <Button type="button" variant="ghost" size="sm" onClick={onMarketplace}>
                <Store />
                <span className="hidden sm:inline">Shops</span>
              </Button>
            )}
            {onGames && (
              <Button type="button" variant="ghost" size="sm" onClick={onGames}>
                <Gamepad2 />
                <span className="hidden sm:inline">Arcade</span>
              </Button>
            )}
            <Button type="button" variant="walnut" size="sm" onClick={() => setPayOpen(true)}>
              <QrCode />
              <span>Pay QR</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,0.88fr)_minmax(0,1.12fr)]">
          {/* Left Column: Contact & How it works */}
          <div className="space-y-6">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-primary uppercase">
                Pre-Order Only · {SHOP.city}
              </p>
              <h1 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">
                Reserve your batch. We puff it fresh and call you.
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted sm:text-base">
                We are currently taking pre-orders only from {SHOP.city}, delivering within minutes
                inside Chitwan once your batch is ready. Send your pack below and wait for our
                confirmation call before scanning the {SHOP.payNetwork} QR to pay {SHOP.payName}.
              </p>
            </div>

            <div className="grid gap-3">
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface px-4 py-3.5 shadow-[var(--shadow-border)]">
                <a href={telHref} className="min-w-0 flex-1">
                  <span className="block text-xs text-subtle">Call directly</span>
                  <span className="font-medium text-fg">{SHOP.phoneDisplay}</span>
                </a>
                <button
                  type="button"
                  onClick={copyPhoneNumber}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-surface-muted"
                >
                  {copiedPhone ? <Check className="size-3.5 text-emerald-700" /> : <Copy className="size-3.5 text-muted" />}
                  <span>{copiedPhone ? "Copied!" : "Copy"}</span>
                </button>
              </div>

              <a
                href={mailHref}
                className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3.5 shadow-[var(--shadow-border)] hover:shadow-[var(--shadow-border-hover)]"
              >
                <span>
                  <span className="block text-xs text-subtle">Email</span>
                  <span className="font-medium text-fg">{SHOP.email}</span>
                </span>
                <ArrowUpRight className="size-4 text-muted" />
              </a>
            </div>

            <div className="rounded-2xl bg-surface/85 p-5 shadow-[var(--shadow-border)]">
              <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">How it works</p>
              <ol className="mt-3 space-y-2.5 text-sm text-muted">
                <li className="flex gap-2.5">
                  <span className="inline-grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">1</span>
                  <span>Choose your Dhungro pack and quantity on the right.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="inline-grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">2</span>
                  <span>Submit your pre-order online or send it straight to WhatsApp.</span>
                </li>
                <li className="flex gap-2.5">
                  <span className="inline-grid size-5 shrink-0 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">3</span>
                  <span>We call to confirm your fresh batch, then deliver within minutes inside Chitwan (or arrange pickup in {SHOP.city}) before you pay.</span>
                </li>
              </ol>
            </div>
          </div>

          {/* Right Column: Clean Order Form */}
          <form
            className="rounded-3xl bg-surface p-5 shadow-[var(--shadow-border)] sm:p-7"
            onSubmit={reviewOrder}
          >
            {commercialProduct && (
              <div
                className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/35 bg-primary/8 px-4 py-3 text-fg"
                role="status"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
                    <Store className="size-4" />
                    Partner Shop Commercial Order: {commercialProduct.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {commercialProduct.shopName} · {formatNpr(commercialProduct.priceNpr)} (
                    {commercialProduct.unit}) · MOQ: {commercialProduct.moq}
                  </p>
                </div>
                {onClearCommercialProduct && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearCommercialProduct();
                      setNote("");
                    }}
                    className="text-xs font-medium text-primary underline underline-offset-2 hover:opacity-80"
                  >
                    Switch to Dhungro packs
                  </button>
                )}
              </div>
            )}

            {claimedOrder && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/70 bg-amber-50 px-4 py-3 text-amber-950" role="status">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <Gamepad2 className="size-4 text-amber-700" />
                    Arcade Points Reward Applied: {claimedOrder.rewardName}
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    Voucher <span className="font-mono font-bold">{claimedOrder.code}</span> is pre-filled in your order note below.
                  </p>
                </div>
                {onClearClaimedOrder && (
                  <button
                    type="button"
                    onClick={onClearClaimedOrder}
                    className="text-xs font-medium text-amber-900 underline underline-offset-2 hover:text-amber-700"
                  >
                    Dismiss
                  </button>
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-2">
                <Label htmlFor={`${formId}-name`}>Your Name</Label>
                <Input
                  id={`${formId}-name`}
                  name="name"
                  autoComplete="name"
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(sanitizeInputDraft(e.target.value, 80))}
                  placeholder="Full name"
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor={`${formId}-phone`}>Phone Number</Label>
                <Input
                  id={`${formId}-phone`}
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength={24}
                  value={phone}
                  onChange={(e) => setPhone(sanitizeInputDraft(e.target.value, 24))}
                  placeholder="98XXXXXXXX"
                  required
                />
              </div>
            </div>

            <fieldset className="mt-5">
              <legend className="text-sm font-medium">Choose Pack</legend>
              <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
                {products.map((item) => {
                  const selected = pack === item.product_id;
                  return (
                    <label
                      key={item.product_id}
                      className={cn(
                        "depth-card-3d cursor-pointer rounded-2xl bg-bg px-3.5 py-3 text-sm shadow-[var(--shadow-border)] transition-[box-shadow] duration-180 ease-out has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2",
                        selected && "bg-surface shadow-[var(--shadow-border-hover)] ring-2 ring-ring",
                      )}
                      data-tilt-strength="3"
                      onPointerMove={updateTilt}
                      onPointerLeave={resetTilt}
                    >
                      <input
                        type="radio"
                        name="pack"
                        value={item.product_id}
                        checked={selected}
                        onChange={() => setPack(item.product_id)}
                        className="sr-only"
                      />
                      <span className="block font-medium">{item.name}</span>
                      <span className="text-xs text-muted">{item.kicker}</span>
                      <AvailabilityBadge
                        status={availability[item.product_id]}
                        loading={loading}
                        error={error}
                      />
                    </label>
                  );
                })}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {availability[pack] === "unavailable"
                  ? "This pack is currently out of stock. You can still message us on WhatsApp or email to ask when the next batch is ready."
                  : "Online orders stay pending until we call you to confirm. Stock is set aside after that call."}
              </p>
              {(error || catalogError) && (
                <p className="mt-2 text-xs text-muted" role="status">
                  {error || catalogError}
                </p>
              )}
            </fieldset>

            <div className="mt-5 grid gap-2">
              <Label htmlFor={`${formId}-qty`}>Quantity</Label>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Decrease quantity"
                  onClick={() => updateQty(qty - 1)}
                >
                  <Minus />
                </Button>
                <Input
                  id={`${formId}-qty`}
                  name="qty"
                  type="number"
                  min={1}
                  max={99}
                  inputMode="numeric"
                  className="w-20 text-center tabular-nums"
                  value={qtyText}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === "") {
                      setQtyText("");
                      return;
                    }
                    const parsed = Number(raw);
                    if (Number.isFinite(parsed)) {
                      const clamped = clampQty(parsed);
                      setQty(clamped);
                      setQtyText(String(clamped));
                    }
                  }}
                  onBlur={() => updateQty(Number(qtyText || 1))}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Increase quantity"
                  onClick={() => updateQty(qty + 1)}
                >
                  <Plus />
                </Button>
                <div className="flex items-center gap-1.5 pl-1" role="group" aria-label="Quick quantity presets">
                  {[1, 2, 5, 10].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateQty(preset)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors",
                        qty === preset
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-bg text-muted hover:text-fg",
                      )}
                    >
                      ×{preset}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-bg px-4 py-2.5 text-xs">
              <span className="text-muted">Order summary</span>
              <span className="font-semibold text-fg">
                {commercialProduct
                  ? `${commercialProduct.name} × ${qty} (${formatNpr(commercialProduct.priceNpr * qty)})`
                  : `${selectedProduct?.name ?? pack} × ${qty} ${qty === 1 ? "unit" : "units"}`}
              </span>
            </div>

            <div className="mt-5 grid gap-2">
              <Label htmlFor={`${formId}-note`}>Delivery Note (optional)</Label>
              <textarea
                id={`${formId}-note`}
                name="note"
                rows={3}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(sanitizeInputDraft(e.target.value, 200))}
                placeholder="Delivery area, preferred time, or shop name"
                className="w-full resize-y rounded-xl bg-bg px-3.5 py-3 text-sm text-fg shadow-[var(--shadow-border)] outline-none transition-[box-shadow] duration-180 ease-out placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            {orderReceipt && (
              <div className="mt-5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950" role="status" aria-live="polite">
                <p className="flex items-center gap-2 font-semibold">
                  <Check className="size-4" />
                  Order received (pending confirmation): {products.find((item) => item.product_id === orderReceipt.product_id)?.name ?? orderReceipt.product_id}, {orderReceipt.quantity} {orderReceipt.quantity === 1 ? "unit" : "units"}.
                </p>
                <p className="mt-1 break-all text-xs">
                  Reference: <span className="font-mono">{orderReceipt.order_id}</span>
                </p>
                <p className="mt-2 text-xs leading-relaxed">
                  We’ll call you to confirm fulfillment and reserve your stock. No payment was collected online.
                </p>
                {orderReceipt.delivery_qr_payload && (
                  <DeliveryQrCard
                    payload={orderReceipt.delivery_qr_payload}
                    secretCode={orderReceipt.delivery_qr_token ?? undefined}
                    orderId={orderReceipt.order_id}
                  />
                )}
              </div>
            )}

            {orderError && (
              <p className="mt-4 rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm text-primary" role="alert">
                {orderError}
              </p>
            )}

            <div className="mt-6 grid gap-2.5">
              <Button type="submit" size="lg" className="w-full">
                Review and place order
              </Button>
              <div className="grid grid-cols-2 gap-2.5">
                <Button asChild variant="outline" className="w-full">
                  <a href={whatsAppOrderUrl} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon className="size-4" />
                    WhatsApp
                  </a>
                </Button>
                <Button asChild variant="outline" className="w-full">
                  <a href={buildMailtoUrl(order)}>Email order</a>
                </Button>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => setPayOpen(true)}
              >
                <QrCode />
                Scan Global IME QR after confirmation
              </Button>
            </div>
          </form>
        </div>
      </main>

      <Dialog
        open={orderReviewOpen}
        onOpenChange={(open) => {
          if (!orderPending) setOrderReviewOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Review your order</DialogTitle>
            <DialogDescription>
              Your order will be sent as pending confirmation. Stock is reserved only after our staff confirms with you by phone; no payment is collected online.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-2xl bg-bg p-4 text-sm">
            <p><span className="text-muted">Customer:</span> {name}</p>
            <p><span className="text-muted">Phone:</span> {phone}</p>
            <p><span className="text-muted">Product:</span> {selectedProduct?.name ?? pack}</p>
            <p><span className="text-muted">Quantity:</span> {qty}</p>
            {note && <p className="break-words"><span className="text-muted">Note:</span> {note}</p>}
          </div>
          {TURNSTILE_SITE_KEY && (
            <div className="flex justify-center py-1">
              <div ref={turnstileContainerRef} />
            </div>
          )}
          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={orderAcknowledged}
              onChange={(event) => setOrderAcknowledged(event.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span>I have reviewed these order details and understand that staff will call to confirm before reserving stock.</span>
          </label>
          {orderError && (
            <p className="rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm text-primary" role="alert">
              {orderError}
            </p>
          )}
          <Button
            type="button"
            onClick={() => void confirmOrder()}
            disabled={!orderAcknowledged || orderPending || (Boolean(TURNSTILE_SITE_KEY) && !turnstileToken)}
          >
            {orderPending ? "Submitting order…" : "Submit pending order"}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Scan to pay</DialogTitle>
            <DialogDescription>
              {SHOP.payNetwork} · {SHOP.payName}. The shop will contact you to confirm fulfillment.
              Do not send payment before the shop confirms your order.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl bg-bg p-4">
            <img
              src={asset("product/payment-qr.png")}
              alt={`Payment QR for ${SHOP.payName} on ${SHOP.payNetwork}`}
              width={220}
              height={220}
              decoding="async"
              className="mx-auto h-auto w-full max-w-[220px] rounded-lg bg-surface p-2"
            />
          </div>
          <p className="text-xs leading-relaxed text-subtle">
            This code is only for confirmed orders of {SHOP.product}. If the name on the
            scanner is not {SHOP.payName}, do not pay.
          </p>
          <Button asChild>
            <a href={telHref}>
              <Phone />
              Confirm by phone
            </a>
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
