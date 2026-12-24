import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { Field, textareaClass } from "@/components/marketplace-ui";
import { OrderBillForm } from "@/components/order-bill";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { formatNpr } from "@/lib/marketplace";
import {
  clearCart,
  clearPasalMembership,
  dismissStoreToast,
  enrollPasalMember,
  openCartDrawer,
  openMemberModal,
  removeFromCart,
  submitDoubleVerifiedCartOrder,
  updateCartItemNote,
  updateCartQty,
  useMultiVendorStore,
  type CheckoutPaymentMethod,
  type PlacedMultiVendorOrder,
} from "@/lib/multivendor-store";
import { asset } from "@/lib/shop";
import { getSupabaseAnonKey, getSupabaseFunctionsUrl } from "@/lib/supabase";
import { cn } from "@/lib/utils";

function makePin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

async function buildEsewaSandboxForm(
  orderCode: string,
  totalNpr: number,
  returnUrl: string,
): Promise<{ gatewayUrl: string; fields: Record<string, string>; transactionUuid: string }> {
  const productCode = "EPAYTEST";
  const sandboxSecret = "8gBm/:&EnhH.1/q";
  const transactionUuid = `${orderCode}-${Date.now()}`;
  const totalStr = totalNpr.toFixed(2);
  const message = `total_amount=${totalStr},transaction_uuid=${transactionUuid},product_code=${productCode}`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(sandboxSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  const signature = btoa(String.fromCharCode(...new Uint8Array(sig)));
  const sep = returnUrl.includes("?") ? "&" : "?";
  return {
    gatewayUrl: "https://rc-epay.esewa.com.np/api/epay/main/v2/form",
    transactionUuid,
    fields: {
      amount: totalStr,
      tax_amount: "0",
      total_amount: totalStr,
      transaction_uuid: transactionUuid,
      product_code: productCode,
      product_service_charge: "0",
      product_delivery_charge: "0",
      success_url: `${returnUrl}${sep}esewa=success&order=${encodeURIComponent(orderCode)}`,
      failure_url: `${returnUrl}${sep}esewa=failed&order=${encodeURIComponent(orderCode)}`,
      signed_field_names: "total_amount,transaction_uuid,product_code",
      signature,
    },
  };
}

function submitPostForm(actionUrl: string, fields: Record<string, string>): void {
  const form = document.createElement("form");
  form.method = "POST";
  form.action = actionUrl;
  for (const [k, v] of Object.entries(fields)) {
    const inp = document.createElement("input");
    inp.type = "hidden";
    inp.name = k;
    inp.value = String(v);
    form.appendChild(inp);
  }
  document.body.appendChild(form);
  form.submit();
}

/* ---------------- Cart Drawer ---------------- */

function CartDrawer({ onCheckout }: { onCheckout: () => void }) {
  const store = useMultiVendorStore();

  const groups = useMemo(() => {
    const map = new Map<string, { shopName: string; items: typeof store.cart }>();
    for (const item of store.cart) {
      const g = map.get(item.shopId) ?? { shopName: item.shopName, items: [] };
      g.items.push(item);
      map.set(item.shopId, g);
    }
    return Array.from(map.entries());
  }, [store.cart]);

  return (
    <Sheet open={store.cartOpen} onOpenChange={(open) => openCartDrawer(open)}>
      <SheetContent side="right" className="w-[min(26rem,calc(100vw-1rem))] gap-5">
        <SheetHeader>
          <SheetTitle>Your cart</SheetTitle>
          <SheetDescription>
            {store.cartCount > 0
              ? `${store.cartCount} item${store.cartCount === 1 ? "" : "s"} from ${groups.length} shop${groups.length === 1 ? "" : "s"}`
              : "Nothing here yet."}
          </SheetDescription>
        </SheetHeader>

        <div
          className={cn(
            "flex items-center gap-3 rounded-2xl px-4 py-3 text-[0.8125rem]",
            store.isMember ? "bg-surface-muted text-fg" : "bg-bg text-muted shadow-[var(--shadow-border)]",
          )}
        >
          {store.isMember ? (
            <>
              <BadgeCheck className="size-4 shrink-0 text-[var(--color-primary-text)]" />
              <span>
                Member <strong className="font-semibold">{store.membership?.memberCode}</strong> · Cash on
                Delivery available
              </span>
            </>
          ) : (
            <>
              <CreditCard className="size-4 shrink-0" />
              <span className="flex-1">Guests pay first, then we deliver.</span>
              <button
                type="button"
                onClick={() => openMemberModal(true)}
                className="shrink-0 font-semibold text-[var(--color-primary-text)] underline-offset-4 hover:underline"
              >
                Get COD
              </button>
            </>
          )}
        </div>

        {store.cart.length === 0 ? (
          <div className="grid flex-1 place-items-center rounded-[22px] bg-surface-muted px-6 py-14 text-center">
            <div>
              <ShoppingBag className="mx-auto size-7 text-subtle" />
              <p className="mt-3 font-semibold">Your cart is empty</p>
              <p className="mt-1 text-sm text-muted">Add Dhungro or partner products to get started.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-5">
            {groups.map(([shopId, group]) => (
              <section key={shopId} aria-label={group.shopName}>
                <p className="mb-2 flex items-center gap-1.5 text-[0.75rem] font-semibold tracking-[0.08em] text-subtle uppercase">
                  <Store className="size-3.5" />
                  {group.shopName}
                </p>
                <ul className="grid gap-2.5">
                  {group.items.map((item) => (
                    <li key={item.id} className="flex gap-3 rounded-2xl bg-bg p-2.5 shadow-[var(--shadow-border)]">
                      <img
                        src={asset(item.image)}
                        alt=""
                        className="size-16 shrink-0 rounded-xl object-cover"
                        loading="lazy"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-semibold">{item.name}</p>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId)}
                            aria-label={`Remove ${item.name}`}
                            className="-mt-1 -mr-1 rounded-full p-1.5 text-subtle hover:bg-surface-muted hover:text-fg"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        </div>
                        <p className="truncate text-[0.75rem] text-muted">{item.unit}</p>
                        <div className="mt-1.5 flex items-center justify-between">
                          <div className="flex items-center gap-0.5 rounded-full bg-surface-muted p-0.5">
                            <button
                              type="button"
                              aria-label="Less"
                              onClick={() => updateCartQty(item.productId, item.qty - 1)}
                              className="grid size-7 place-items-center rounded-full hover:bg-surface"
                            >
                              <Minus className="size-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-semibold tabular-nums">{item.qty}</span>
                            <button
                              type="button"
                              aria-label="More"
                              onClick={() => updateCartQty(item.productId, item.qty + 1)}
                              className="grid size-7 place-items-center rounded-full hover:bg-surface"
                            >
                              <Plus className="size-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold tabular-nums">
                            {formatNpr(item.priceNpr * item.qty)}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={item.itemNote ?? ""}
                          onChange={(e) => updateCartItemNote(item.productId, e.target.value)}
                          maxLength={120}
                          placeholder="Edit item note (spice, pack size, etc.)"
                          aria-label={`Note for ${item.name}`}
                          className="mt-2 w-full rounded-lg border border-border/60 bg-surface-muted px-2.5 py-1 text-[11px] text-fg placeholder:text-subtle"
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}

        {store.cart.length > 0 && (
          <div className="sticky bottom-0 -mx-6 mt-auto border-t border-border/70 bg-surface px-6 pt-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">Subtotal</span>
              <span className="text-xl font-semibold tabular-nums">{formatNpr(store.cartTotalNpr)}</span>
            </div>
            <div className="mt-3 flex gap-2">
              <Button type="button" variant="outline" size="lg" onClick={() => clearCart()}>
                Clear
              </Button>
              <Button type="button" variant="walnut" size="lg" className="flex-1" onClick={onCheckout}>
                <ShieldCheck />
                Review &amp; verify order
              </Button>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/* ---------------- Double-Verified Checkout ---------------- */

function CheckoutDialog({
  open,
  onOpenChange,
  esewaReturnOrder,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  esewaReturnOrder: PlacedMultiVendorOrder | null;
}) {
  const store = useMultiVendorStore();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [itemsOk, setItemsOk] = useState(false);
  const [addressOk, setAddressOk] = useState(false);
  const [pin, setPin] = useState(makePin);
  const [enteredPin, setEnteredPin] = useState("");
  const [payment, setPayment] = useState<CheckoutPaymentMethod>("esewa");
  const [esewaPending, setEsewaPending] = useState(false);
  const [error, setError] = useState("");
  const [placed, setPlaced] = useState<PlacedMultiVendorOrder | null>(null);

  useEffect(() => {
    if (!open) return;
    if (esewaReturnOrder) {
      setPlaced(esewaReturnOrder);
      setStep(3);
      setError("");
      return;
    }
    setStep(1);
    setItemsOk(false);
    setAddressOk(false);
    setEnteredPin("");
    setError("");
    setPlaced(null);
    setPin(makePin());
    setPayment(store.isMember ? "cod" : "esewa");
    if (store.membership) {
      setName((v) => v || store.membership!.fullName);
      setEmail((v) => v || store.membership!.userEmail || "");
      setPhone((v) => v || store.membership!.phone);
      setAddress((v) => v || store.membership!.deliveryAddress);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function goToStep2(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!itemsOk) {
      setError("Please confirm the items, quantities and total are correct.");
      return;
    }
    if (name.trim().length < 2 || phone.replace(/\D/g, "").length < 7 || address.trim().length < 4) {
      setError("Please fill in your name, a valid phone number and delivery address.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address so we can send your order bill.");
      return;
    }
    setStep(2);
  }

  async function placeOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    try {
      if (payment === "esewa") {
        setEsewaPending(true);
        const fnUrl = getSupabaseFunctionsUrl("esewa-checkout");
        const anonKey = getSupabaseAnonKey();
        const tempCode = `ADP-${Date.now().toString().slice(-6)}`;
        const returnUrl = window.location.href.split("#")[0].split("?")[0];
        let gatewayUrl = "";
        let fields: Record<string, string> | null = null;
        let txUuid = `${tempCode}-${Date.now()}`;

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
                action: "init",
                orderCode: tempCode,
                items: store.cart.map((c) => ({ productId: c.productId, qty: c.qty })),
                returnUrl,
              }),
            });
            const payload = (await res.json()) as {
              gatewayUrl?: string;
              fields?: Record<string, string>;
              transactionUuid?: string;
            };
            if (res.ok && payload.gatewayUrl && payload.fields) {
              gatewayUrl = payload.gatewayUrl;
              fields = payload.fields;
              txUuid = payload.transactionUuid ?? txUuid;
            }
          } catch {
            // Fall through to official eSewa sandbox redirect below when edge secrets are not configured
          }
        }

        if (!gatewayUrl || !fields) {
          const sandbox = await buildEsewaSandboxForm(tempCode, store.cartTotalNpr, returnUrl);
          gatewayUrl = sandbox.gatewayUrl;
          fields = sandbox.fields;
          txUuid = sandbox.transactionUuid;
        }

        const order = submitDoubleVerifiedCartOrder({
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          deliveryAddress: address,
          note,
          verifiedItemsCheck: itemsOk,
          verifiedAddressAndPinCheck: addressOk,
          expectedPin: pin,
          enteredPin,
          paymentMethod: "esewa",
          paymentReference: txUuid,
        });
        setPlaced(order);
        submitPostForm(gatewayUrl, fields);
        return;
      }

      const order = submitDoubleVerifiedCartOrder({
        customerName: name,
        customerEmail: email,
        customerPhone: phone,
        deliveryAddress: address,
        note,
        verifiedItemsCheck: itemsOk,
        verifiedAddressAndPinCheck: addressOk,
        expectedPin: pin,
        enteredPin,
        paymentMethod: payment,
      });
      setPlaced(order);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place the order.");
    } finally {
      setEsewaPending(false);
    }
  }

  const items = placed?.items ?? store.cart;
  const total = placed?.totalNpr ?? store.cartTotalNpr;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[min(34rem,calc(100vw-1.5rem))] overflow-y-auto">
        <DialogHeader>
          <p className="text-[0.7rem] font-semibold tracking-[0.14em] text-[var(--color-primary-text)] uppercase">
            {step === 3 ? "Order placed" : `Step ${step} of 2 · Double verification`}
          </p>
          <DialogTitle className="text-xl font-semibold tracking-[-0.01em]">
            {step === 1 ? "Check your order" : step === 2 ? "Verify & pay" : "Thank you!"}
          </DialogTitle>
          <DialogDescription>
            {step === 1
              ? "Make sure every item and your delivery details are right."
              : step === 2
                ? "Confirm once more with your PIN, then choose how to pay."
                : "Your verified order has been recorded. Send it to us on WhatsApp so we can dispatch."}
          </DialogDescription>
        </DialogHeader>

        {/* Progress */}
        <div className="grid grid-cols-2 gap-1.5" aria-hidden="true">
          <span className={cn("h-1 rounded-full", step >= 1 ? "bg-accent" : "bg-surface-muted")} />
          <span className={cn("h-1 rounded-full", step >= 2 ? "bg-accent" : "bg-surface-muted")} />
        </div>

        {/* Order summary (shown in every step) */}
        <div className="rounded-2xl bg-surface-muted p-4">
          <ul className="grid gap-1.5 text-sm">
            {items.map((item) => (
              <li key={item.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {item.name} <span className="text-muted">× {item.qty}</span>
                  <span className="block truncate text-[0.75rem] text-subtle">{item.shopName}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums">{formatNpr(item.priceNpr * item.qty)}</span>
              </li>
            ))}
          </ul>
          <Separator className="my-3" />
          <div className="flex justify-between font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{formatNpr(total)}</span>
          </div>
        </div>

        {step === 1 && (
          <form onSubmit={goToStep2} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="co-name" label="Full name">
                <Input id="co-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required />
              </Field>
              <Field id="co-phone" label="Phone">
                <Input
                  id="co-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  maxLength={24}
                  required
                />
              </Field>
            </div>
            <Field id="co-email" label="Email (for your official order bill)">
              <Input
                id="co-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                maxLength={120}
                placeholder="customer@example.com"
                required
              />
            </Field>
            <Field id="co-address" label="Delivery address or landmark (inside Chitwan)">
              <Input
                id="co-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={180}
                required
              />
            </Field>
            <Field id="co-note" label="Note (optional)">
              <textarea
                id="co-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={200}
                className={cn(textareaClass, "min-h-16")}
              />
            </Field>
            <label className="flex items-start gap-2.5 rounded-2xl bg-bg p-3.5 text-sm shadow-[var(--shadow-border)]">
              <input
                type="checkbox"
                checked={itemsOk}
                onChange={(e) => setItemsOk(e.target.checked)}
                className="mt-0.5 size-4 accent-[var(--color-accent)]"
              />
              <span>
                <strong className="font-semibold">Verification 1:</strong> I checked the items, quantities and
                total of {formatNpr(store.cartTotalNpr)}.
              </span>
            </label>
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <Button type="submit" variant="walnut" size="lg">
              Continue to verification
            </Button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={placeOrder} className="grid gap-4">
            <div className="rounded-2xl bg-bg p-4 text-sm shadow-[var(--shadow-border)]">
              <p className="text-muted">Delivering to</p>
              <p className="mt-0.5 font-semibold">
                {name} · {phone}
              </p>
              <p className="text-muted">{address}</p>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="mt-2 text-[0.8125rem] font-medium text-[var(--color-primary-text)] underline-offset-4 hover:underline"
              >
                Edit details
              </button>
            </div>

            <div className="grid gap-2 rounded-2xl bg-surface-muted p-4">
              <p className="text-sm">
                <strong className="font-semibold">Verification 2:</strong> type your one-time PIN{" "}
                <span className="rounded-lg bg-surface px-2 py-0.5 font-mono text-base font-semibold tracking-[0.3em] shadow-[var(--shadow-border)]">
                  {pin}
                </span>
              </p>
              <Input
                aria-label="Verification PIN"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                value={enteredPin}
                onChange={(e) => setEnteredPin(e.target.value.replace(/\D/g, ""))}
                className="h-12 text-center font-mono text-lg tracking-[0.4em]"
                placeholder="••••"
              />
              <label className="flex items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  checked={addressOk}
                  onChange={(e) => setAddressOk(e.target.checked)}
                  className="mt-0.5 size-4 accent-[var(--color-accent)]"
                />
                <span>My phone and address are correct. Please deliver this order.</span>
              </label>
            </div>

            <fieldset className="grid gap-2">
              <legend className="mb-1 text-[0.8125rem] text-muted">Payment</legend>
              <button
                type="button"
                onClick={() => (store.isMember ? setPayment("cod") : openMemberModal(true))}
                aria-pressed={payment === "cod"}
                className={cn(
                  "flex items-start gap-3 rounded-2xl p-4 text-left transition-shadow",
                  payment === "cod"
                    ? "bg-surface shadow-[0_0_0_2px_var(--color-accent)]"
                    : "bg-bg shadow-[var(--shadow-border)]",
                )}
              >
                <Truck className={cn("mt-0.5 size-4 shrink-0", !store.isMember && "text-subtle")} />
                <span className="flex-1">
                  <span className={cn("block text-sm font-semibold", !store.isMember && "text-muted")}>
                    Cash on Delivery
                  </span>
                  <span className="block text-[0.8125rem] text-muted">
                    {store.isMember
                      ? "Members pay the rider when the order arrives."
                      : "Members only. Joining is free and takes 30 seconds."}
                  </span>
                </span>
                {!store.isMember && (
                  <span className="shrink-0 text-[0.8125rem] font-semibold text-[var(--color-primary-text)]">
                    Become a member
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setPayment("esewa")}
                aria-pressed={payment === "esewa"}
                className={cn(
                  "flex items-start gap-3 rounded-2xl p-4 text-left transition-shadow",
                  payment === "esewa"
                    ? "bg-surface shadow-[0_0_0_2px_var(--color-accent)]"
                    : "bg-bg shadow-[var(--shadow-border)]",
                )}
              >
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                <span>
                  <span className="block text-sm font-semibold">eSewa (Login &amp; Pay)</span>
                  <span className="block text-[0.8125rem] text-muted">
                    Opens eSewa login with locked bill amount {formatNpr(store.cartTotalNpr)}. Only Pay or Cancel — no amount editing, no transaction ID typing.
                  </span>
                </span>
              </button>
            </fieldset>

            {payment === "esewa" && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-sm">
                <p className="font-semibold text-emerald-800 dark:text-emerald-300">
                  Locked eSewa Bill Amount: {formatNpr(store.cartTotalNpr)}
                </p>
                <p className="mt-1 text-xs text-muted">
                  You will be redirected straight to eSewa to log in and either Pay or Cancel. The bill amount cannot be changed.
                </p>
              </div>
            )}

            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
              <Button type="button" variant="outline" onClick={() => setStep(1)}>
                Back
              </Button>
              <Button type="submit" variant="walnut" size="lg" disabled={esewaPending}>
                <ShieldCheck />
                {esewaPending ? "Opening eSewa…" : payment === "esewa" ? "Continue to eSewa" : "Place verified order"}
              </Button>
            </div>
          </form>
        )}

        {step === 3 && placed && (
          <div className="grid gap-4">
            <div className="flex items-start gap-3 rounded-2xl bg-surface-muted p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[var(--color-primary-text)]" />
              <div className="text-sm">
                <p className="font-semibold">Order {placed.orderCode}</p>
                <p className="text-muted">{placed.paymentStatusLabel}</p>
                <p className="text-muted">Double-verified with PIN {placed.verificationPin}</p>
              </div>
            </div>
            <OrderBillForm order={placed} />
            <Button asChild variant="walnut" size="lg">
              <a href={placed.whatsAppUrl} target="_blank" rel="noopener noreferrer">
                Send order on WhatsApp
              </a>
            </Button>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Membership Enrollment ---------------- */

function MembershipDialog() {
  const store = useMultiVendorStore();
  const [error, setError] = useState("");

  function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const data = new FormData(event.currentTarget);
    try {
      enrollPasalMember({
        fullName: String(data.get("fullName") ?? ""),
        phone: String(data.get("phone") ?? ""),
        deliveryAddress: String(data.get("address") ?? ""),
        tier: data.get("tier") === "Wholesale Member" ? "Wholesale Member" : "Pasal Member",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create membership.");
    }
  }

  return (
    <Dialog open={store.memberModalOpen} onOpenChange={(o) => openMemberModal(o)}>
      <DialogContent className="w-[min(30rem,calc(100vw-1.5rem))]">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            {store.membership ? "Your Pasal membership" : "Become a Pasal Member"}
          </DialogTitle>
          <DialogDescription>
            {store.membership
              ? "Show this card to the rider when paying cash on delivery."
              : "Free to join. Members can pay with Cash on Delivery; guests pay first."}
          </DialogDescription>
        </DialogHeader>

        {store.membership ? (
          <div className="grid gap-4">
            <div className="apple-bento-dark rounded-[24px] p-6">
              <p className="text-[0.7rem] font-semibold tracking-[0.14em] text-[#f3c969] uppercase">
                {store.membership.tier}
              </p>
              <p className="mt-3 text-2xl font-semibold tracking-[-0.01em]">{store.membership.fullName}</p>
              <p className="mt-1 font-mono text-sm tracking-[0.12em] text-[#faf5e6]/80">
                {store.membership.memberCode}
              </p>
              <p className="mt-4 text-[0.8125rem] text-[#faf5e6]/70">
                {store.membership.phone} · {store.membership.deliveryAddress}
              </p>
            </div>
            <ul className="grid gap-2 text-sm">
              <li className="flex gap-2">
                <BadgeCheck className="size-4 shrink-0 text-[var(--color-primary-text)]" />
                Cash on Delivery on every order
              </li>
              <li className="flex gap-2">
                <BadgeCheck className="size-4 shrink-0 text-[var(--color-primary-text)]" />
                Saved delivery details at checkout
              </li>
            </ul>
            <button
              type="button"
              onClick={clearPasalMembership}
              className="justify-self-start text-[0.8125rem] text-muted underline-offset-4 hover:text-fg hover:underline"
            >
              Sign out of membership on this device
            </button>
          </div>
        ) : (
          <form onSubmit={enroll} className="grid gap-4">
            <Field id="mem-name" label="Full name">
              <Input id="mem-name" name="fullName" required maxLength={80} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="mem-phone" label="Mobile number">
                <Input id="mem-phone" name="phone" type="tel" inputMode="tel" required maxLength={24} />
              </Field>
              <Field id="mem-tier" label="Membership">
                <select
                  id="mem-tier"
                  name="tier"
                  defaultValue="Pasal Member"
                  className="h-11 w-full rounded-xl bg-surface-muted px-3 text-sm text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option>Pasal Member</option>
                  <option>Wholesale Member</option>
                </select>
              </Field>
            </div>
            <Field id="mem-address" label="Default delivery address (inside Chitwan)">
              <Input id="mem-address" name="address" required maxLength={180} />
            </Field>
            {error && <p className="text-sm text-red-700" role="alert">{error}</p>}
            <Button type="submit" variant="walnut" size="lg">
              <BadgeCheck />
              Join free &amp; unlock COD
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Root Overlay ---------------- */

export function CommerceOverlay() {
  const store = useMultiVendorStore();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [esewaReturnOrder, setEsewaReturnOrder] = useState<PlacedMultiVendorOrder | null>(null);
  const [esewaBanner, setEsewaBanner] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get("esewa");
    if (!status) return;

    if (status === "success") {
      let refCode = "";
      const rawData = params.get("data");
      if (rawData) {
        try {
          const decoded = JSON.parse(atob(rawData)) as { transaction_code?: string; status?: string };
          if (decoded.transaction_code) refCode = decoded.transaction_code;
        } catch {
          // ignore malformed data param
        }
      }
      const latest = store.recentOrders[0] ?? null;
      if (latest) {
        setEsewaReturnOrder({
          ...latest,
          paymentStatusLabel: `eSewa Paid (Locked Rs. ${latest.totalNpr.toFixed(2)}${refCode ? ` · Ref: ${refCode}` : ""})`,
          paymentReference: refCode || latest.paymentReference,
        });
        setCheckoutOpen(true);
      } else {
        setEsewaBanner("eSewa payment completed successfully.");
      }
    } else if (status === "failed") {
      setEsewaBanner("eSewa payment was cancelled. No payment was charged.");
    }

    params.delete("esewa");
    params.delete("order");
    params.delete("data");
    const cleanSearch = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ""}${window.location.hash}`;
    window.history.replaceState({}, "", cleanUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <CartDrawer
        onCheckout={() => {
          setEsewaReturnOrder(null);
          openCartDrawer(false);
          setCheckoutOpen(true);
        }}
      />
      <CheckoutDialog
        open={checkoutOpen}
        onOpenChange={(o) => {
          setCheckoutOpen(o);
          if (!o) setEsewaReturnOrder(null);
        }}
        esewaReturnOrder={esewaReturnOrder}
      />
      <MembershipDialog />

      {esewaBanner && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 left-4 right-4 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-surface/95 px-4 py-3 text-[0.8125rem] font-medium text-fg shadow-lg ring-1 ring-border backdrop-blur-md"
        >
          <span>{esewaBanner}</span>
          <button
            type="button"
            onClick={() => setEsewaBanner("")}
            aria-label="Dismiss"
            className="shrink-0 rounded-full p-1 text-muted hover:bg-bg hover:text-fg"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {store.toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 left-4 right-4 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-surface/95 px-4 py-3 text-[0.8125rem] font-medium text-fg shadow-lg ring-1 ring-border backdrop-blur-md"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-[var(--color-primary-text)]" />
            {store.toastMessage}
          </span>
          {store.cartCount > 0 && (
            <button
              type="button"
              onClick={() => {
                dismissStoreToast();
                openCartDrawer(true);
              }}
              className="shrink-0 font-semibold text-[var(--color-primary-text)] underline-offset-4 hover:underline"
            >
              View cart
            </button>
          )}
          <button
            type="button"
            onClick={dismissStoreToast}
            aria-label="Dismiss"
            className="shrink-0 rounded-full p-1 text-muted hover:bg-bg hover:text-fg"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}
    </>
  );
}

/** Small pill button used in page headers to open the cart. */
export function CartButton({ className }: { className?: string }) {
  const store = useMultiVendorStore();
  return (
    <button
      type="button"
      onClick={() => openCartDrawer(true)}
      aria-label={`Open cart, ${store.cartCount} items`}
      className={cn(
        "relative inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-medium text-fg hover:bg-surface/80",
        className,
      )}
    >
      <ShoppingBag className="size-4" />
      <span className="hidden sm:inline">Cart</span>
      {store.cartCount > 0 && (
        <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[0.6875rem] font-semibold tabular-nums text-accent-foreground">
          {store.cartCount}
        </span>
      )}
    </button>
  );
}
