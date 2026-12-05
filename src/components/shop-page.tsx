import { useEffect, useId, useState, type FormEvent } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  Coins,
  Copy,
  Download,
  Flame,
  Gamepad2,
  Minus,
  Package,
  Phone,
  Plus,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import type { OrderClaimPayload } from "@/components/game-page";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { AvailabilityBadge } from "@/components/availability-badge";
import {
  APP_DOWNLOAD,
  asset,
  buildMailtoUrl,
  buildWhatsAppUrl,
  clampQty,
  mailHref,
  sanitizeLine,
  SHOP,
  telHref,
  waHref,
  type PackId,
} from "@/lib/shop";
import { resetTilt, updateTilt } from "@/lib/tilt";
import { useInventoryAvailability } from "@/lib/use-inventory-availability";
import { useProductCatalog } from "@/lib/use-product-catalog";
import { cn } from "@/lib/utils";
import { supabase } from "@/lib/supabase";

type CustomerOrderReceipt = {
  order_id: string;
  product_id: string;
  quantity: number;
  created_at: string;
};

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

function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={asset("brand/acharya-dhunro-pasal-logo.png")}
      alt=""
      width={40}
      height={40}
      decoding="async"
      className={cn("media block rounded-md object-cover", className)}
    />
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" fill="currentColor">
      <path d="M12.04 2C6.58 2 2.15 6.37 2.15 11.75c0 1.72.45 3.4 1.32 4.88L2 22l5.54-1.43a10.1 10.1 0 0 0 4.5 1.05h.04c5.46 0 9.89-4.37 9.89-9.75C21.97 6.37 17.5 2 12.04 2Zm0 17.85h-.03a8.3 8.3 0 0 1-4.22-1.16l-.3-.18-3.28.85.88-3.15-.2-.32a8.17 8.17 0 0 1-1.27-4.39c0-4.52 3.73-8.2 8.32-8.2 4.58 0 8.32 3.68 8.32 8.2 0 4.52-3.74 8.2-8.22 8.2Zm4.55-6.14c-.25-.12-1.47-.72-1.7-.8-.23-.08-.4-.12-.56.12-.17.25-.64.8-.79.97-.14.16-.29.18-.54.06-.25-.12-1.04-.38-1.98-1.2-.73-.64-1.22-1.44-1.37-1.68-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.77-1.84-.2-.48-.4-.41-.56-.42h-.48c-.16 0-.43.06-.65.31-.23.25-.86.83-.86 2.03s.88 2.36 1 2.52c.12.17 1.73 2.63 4.19 3.69.59.25 1.04.4 1.4.52.59.19 1.12.16 1.54.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.14-1.18-.06-.1-.23-.17-.48-.29Z" />
    </svg>
  );
}

export function ShopPage({
  onAccount,
  onProducts,
  onAbout,
  onCommunity,
  onGames,
  onSignOut,
  onInventory,
  onStaffLogin,
  accountNotice = "",
  initialPack = "snack",
  claimedOrder = null,
  onClearClaimedOrder,
  arcadePoints = 0,
}: {
  onAccount?: () => void;
  onProducts?: () => void;
  onAbout?: () => void;
  onCommunity?: () => void;
  onGames?: () => void;
  onSignOut?: () => void;
  onInventory?: () => void;
  onStaffLogin?: () => void;
  accountNotice?: string;
  initialPack?: PackId;
  claimedOrder?: OrderClaimPayload | null;
  onClearClaimedOrder?: () => void;
  arcadePoints?: number;
}) {
  const [payOpen, setPayOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [pack, setPack] = useState<PackId>(claimedOrder?.packId ?? initialPack);
  const [qty, setQty] = useState(claimedOrder?.qty ?? 1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState(claimedOrder?.note ?? "");
  const [orderReviewOpen, setOrderReviewOpen] = useState(false);
  const [orderAcknowledged, setOrderAcknowledged] = useState(false);
  const [orderPending, setOrderPending] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderReceipt, setOrderReceipt] = useState<CustomerOrderReceipt | null>(null);
  const formId = useId();
  const { availability, loading, error, refresh } = useInventoryAvailability();
  const { products, error: catalogError } = useProductCatalog();

  useEffect(() => {
    if (claimedOrder) {
      setPack(claimedOrder.packId);
      setQty(clampQty(claimedOrder.qty));
      setNote(sanitizeLine(claimedOrder.note, 200));
    }
  }, [claimedOrder]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 420);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function copyPhoneNumber() {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(SHOP.phoneDisplay).catch(() => {});
    }
    setCopiedPhone(true);
    window.setTimeout(() => setCopiedPhone(false), 2000);
  }

  function quickPickPack(packId: PackId) {
    setPack(packId);
    document.getElementById("order")?.scrollIntoView({ behavior: "smooth" });
  }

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
    packName: selectedProduct?.name,
  };

  function reviewOrder(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setOrderError("");
    setOrderAcknowledged(false);
    setOrderReviewOpen(true);
  }

  async function confirmOrder(): Promise<void> {
    if (!supabase) {
      setOrderError("Online ordering is unavailable. Please contact us by phone or WhatsApp.");
      return;
    }

    setOrderPending(true);
    setOrderError("");
    try {
      const { data, error: orderErrorResult } = await supabase.rpc("place_customer_order", {
        p_customer_name: name,
        p_customer_phone: phone,
        p_note: note,
        p_items: [{ product_id: pack, quantity: qty }],
      });
      if (orderErrorResult) throw orderErrorResult;
      if (!data) throw new Error("The shop did not return an order confirmation.");

      setOrderReceipt(data);
      setOrderReviewOpen(false);
      void refresh();
    } catch (error: unknown) {
      setOrderError(`Your order was not placed: ${messageOf(error)}`);
    } finally {
      setOrderPending(false);
    }
  }

  return (
    <div className="page-transition pasal-watermark relative min-h-dvh bg-bg text-fg">
      <div
        className="watermark-layer"
        aria-hidden="true"
        style={{
          backgroundImage: `linear-gradient(rgba(243, 238, 228, 0.94), rgba(243, 238, 228, 0.94)), url("${asset("product/basket-bright.jpg")}")`,
        }}
      />
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border/80 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:h-[4.5rem] sm:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-3">
            <BrandMark className="size-10" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate font-display text-base font-medium tracking-tight sm:text-lg">
                {SHOP.name}
              </span>
              <span className="hidden truncate text-xs text-muted sm:block">
                {SHOP.product} · {SHOP.city}
              </span>
            </span>
          </a>

          <div className="flex items-center gap-2">
            {onStaffLogin && (
              <Button type="button" variant="outline" size="sm" onClick={onStaffLogin}>
                <Package />
                <span>Staff sign-in</span>
              </Button>
            )}
            {onInventory && (
              <Button type="button" variant="outline" size="sm" onClick={onInventory}>
                <Package />
                <span className="hidden sm:inline">Inventory</span>
              </Button>
            )}
            {onCommunity && (
              <Button type="button" variant="ghost" size="sm" onClick={onCommunity}>
                <Users />
                Community
              </Button>
            )}
            {onSignOut ? (
              <Button type="button" variant="ghost" size="sm" onClick={onSignOut}>
                <UserRound />
                Sign out
              </Button>
            ) : onAccount ? (
              <Button type="button" variant="ghost" size="sm" onClick={onAccount}>
                <UserRound />
                Account
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="download-app-pill hidden md:inline-flex"
              onClick={() => setDownloadOpen(true)}
            >
              <Download />
              <span>Get APK</span>
            </Button>
            <Button asChild size="sm" className="hidden sm:inline-flex">
              <a href={telHref}>
                <Phone />
                Call to order
              </a>
            </Button>
            <Button
              type="button"
              variant="walnut"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => setPayOpen(true)}
            >
              <QrCode />
              Pay
            </Button>
          </div>
        </div>
        <nav
          className="glass-nav mx-4 mb-2 grid max-w-md grid-cols-4 gap-1.5 p-1.5 sm:mx-auto"
          aria-label="Primary"
        >
          <button type="button" onClick={onProducts} className="glass-nav-card">
            <Package className="size-4" />
            Products
          </button>
          <button type="button" onClick={onAbout} className="glass-nav-card">
            <BookOpen className="size-4" />
            About
          </button>
          {onGames && (
            <button
              type="button"
              onClick={onGames}
              className="glass-nav-card glass-nav-games"
              aria-label="Play Games and earn Dhungro points"
            >
              <span className="glass-nav-games-badge" aria-hidden="true">HOT</span>
              <Gamepad2 className="size-4" />
              <span>Games</span>
            </button>
          )}
          <a href="#order" className="glass-nav-card">
            <Phone className="size-4" />
            Order
          </a>
        </nav>
      </header>

      <main id="top" className="relative z-10">
        {accountNotice && (
          <p className="mx-auto max-w-6xl px-4 pt-4 text-sm text-primary sm:px-6" role="status">
            {accountNotice}
          </p>
        )}
        <section className="relative overflow-hidden">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16 lg:py-20">
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div>
                <p className="rise-in inline-flex items-center gap-2 rounded-full border border-border bg-surface/85 px-3.5 py-1 text-xs font-medium tracking-[0.14em] text-muted uppercase shadow-xs">
                  <Sparkles className="size-3.5 text-primary" />
                  Pasal · {SHOP.city}, {SHOP.country}
                </p>
                <h1 className="rise-in-2 mt-4 font-display text-4xl leading-[1.08] font-medium tracking-tight sm:text-5xl lg:text-6xl">
                  Corn Puff Pipes from traditional maize.
                </h1>
                <p className="rise-in-3 mt-4 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                  Airy, golden pipe-shaped Dhungro puffed in small handmade batches. Light crispness for teatime bowls, family gatherings, and kirana shelves.
                </p>
                <div className="rise-in-4 mt-7 flex flex-wrap items-center gap-3">
                  <Button asChild size="lg">
                    <a href="#order">
                      <Package />
                      Place an order
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <a href={telHref}>
                      <Phone />
                      Call to order
                    </a>
                  </Button>
                  <button
                    type="button"
                    onClick={() => setDownloadOpen(true)}
                    className="download-apk-btn"
                  >
                    <Download className="size-4" />
                    <span>Download App (.apk)</span>
                  </button>
                  {onProducts && (
                    <Button type="button" variant="ghost" size="lg" onClick={onProducts}>
                      All products
                      <ArrowUpRight />
                    </Button>
                  )}
                </div>

                {onGames && (
                  <button
                    type="button"
                    onClick={onGames}
                    className="rise-in-4 hero-games-card group mt-7 w-full text-left"
                    aria-label="Open Games — Play Dhunro Inferno and buy Dhungro with your points"
                  >
                    <span className="hero-games-sheen" aria-hidden="true" />
                    <span className="hero-games-logo" aria-hidden="true">
                      <Gamepad2 className="size-7" />
                    </span>
                    <span className="hero-games-body">
                      <span className="hero-games-eyebrow">
                        <Flame className="size-3.5" />
                        EXTREME ARCADE · EARN POINTS &amp; BUY DHUNGRO
                      </span>
                      <span className="hero-games-title">
                        Games
                        <span className="hero-games-pill">
                          <Sparkles className="size-3" />
                          Dhunro Inferno
                        </span>
                      </span>
                      <span className="hero-games-sub">
                        Very high difficulty from second zero. Collect points, track your run history, and redeem real Dhungro packs right here.
                      </span>
                    </span>
                    <span className="hero-games-cta">
                      <span className="hero-games-points">
                        <Coins className="size-3.5" />
                        {arcadePoints.toLocaleString()} pts
                      </span>
                      <span className="hero-games-play">
                        Play now <ArrowUpRight className="size-4" />
                      </span>
                    </span>
                  </button>
                )}
              </div>

              {/* Hero Visual Showcase Card */}
              <div
                className="rise-in-3 depth-card-3d glass-card overflow-hidden rounded-3xl p-3"
                data-tilt-strength="4"
                onPointerMove={updateTilt}
                onPointerLeave={resetTilt}
              >
                <div className="relative overflow-hidden rounded-2xl">
                  <img
                    src={asset("product/basket-bright.jpg")}
                    alt="Woven basket overflowing with freshly puffed golden Corn Puff Pipes"
                    width={640}
                    height={520}
                    className="aspect-[5/4] w-full object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent p-4 text-white">
                    <p className="text-xs font-semibold tracking-wider text-amber-200 uppercase">
                      Fresh Small-Batch Crunch
                    </p>
                    <p className="mt-0.5 font-display text-xl font-medium">
                      Traditional non-hybrid maize pipes
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl bg-bg/85 px-2 py-2.5">
                    <p className="text-xs font-semibold text-fg">100% Maize</p>
                    <p className="text-[11px] text-muted">Traditional grain</p>
                  </div>
                  <div className="rounded-2xl bg-bg/85 px-2 py-2.5">
                    <p className="text-xs font-semibold text-fg">Small Batch</p>
                    <p className="text-[11px] text-muted">Handmade daily</p>
                  </div>
                  <div className="rounded-2xl bg-bg/85 px-2 py-2.5">
                    <p className="text-xs font-semibold text-fg">Easy Order</p>
                    <p className="text-[11px] text-muted">Call · WhatsApp</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Quick-Pick Product Showcase Strip */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16" aria-labelledby="quick-packs-heading">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">The shelf</p>
              <h2 id="quick-packs-heading" className="mt-1.5 font-display text-2xl font-medium tracking-tight sm:text-3xl">
                Pick a pack in one tap.
              </h2>
            </div>
            {onProducts && (
              <Button type="button" variant="outline" size="sm" onClick={onProducts}>
                View full catalog
                <ArrowUpRight />
              </Button>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {products.map((item) => {
              const isSelected = pack === item.product_id;
              return (
                <article
                  key={item.product_id}
                  className={cn(
                    "pack-card-3d glass-card flex flex-col overflow-hidden rounded-3xl p-3 transition-shadow",
                    isSelected && "ring-2 ring-primary/80",
                  )}
                  data-tilt-strength="3"
                  onPointerMove={updateTilt}
                  onPointerLeave={resetTilt}
                >
                  <div className="pack-card-visual relative overflow-hidden rounded-2xl bg-surface-muted">
                    <img
                      src={asset(item.image)}
                      alt={item.image_alt}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover"
                    />
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-accent/85 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-accent-foreground backdrop-blur-sm">
                      {item.kicker}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col px-1.5 pt-3.5 pb-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-xl font-medium tracking-tight">{item.name}</h3>
                      <AvailabilityBadge
                        status={availability[item.product_id]}
                        loading={loading}
                        error={error}
                      />
                    </div>
                    <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted">{item.description}</p>
                    <p className="mt-2 text-xs font-medium text-subtle">Best for: {item.suited}</p>
                    <Button
                      type="button"
                      variant={isSelected ? "default" : "outline"}
                      size="sm"
                      className="mt-3.5 w-full"
                      onClick={() => quickPickPack(item.product_id)}
                    >
                      {isSelected ? (
                        <>
                          <Check /> Selected — Go to order
                        </>
                      ) : (
                        <>Select {item.name}</>
                      )}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Smooth 3-Step Ordering Guide & Android App Promo */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6 sm:pb-16">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
            <div className="glass-card rounded-3xl p-5 sm:p-6">
              <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">How ordering works</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl bg-bg/85 p-3.5">
                  <span className="inline-grid size-7 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">1</span>
                  <h3 className="mt-2 text-sm font-semibold">Pick your pack</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">Choose Snack bag, Party pack, or Wholesale Bulk order.</p>
                </div>
                <div className="rounded-2xl bg-bg/85 p-3.5">
                  <span className="inline-grid size-7 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">2</span>
                  <h3 className="mt-2 text-sm font-semibold">Reserve or WhatsApp</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">Send your order online, via WhatsApp, or with a quick call.</p>
                </div>
                <div className="rounded-2xl bg-bg/85 p-3.5">
                  <span className="inline-grid size-7 place-items-center rounded-full bg-primary/15 text-xs font-bold text-primary">3</span>
                  <h3 className="mt-2 text-sm font-semibold">Confirm &amp; scan to pay</h3>
                  <p className="mt-1 text-xs leading-relaxed text-muted">We confirm stock &amp; delivery first — then scan Global IME QR.</p>
                </div>
              </div>
            </div>

            <div className="app-download-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-start gap-3.5">
                <span className="app-download-icon" aria-hidden="true">
                  <Smartphone className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold tracking-[0.16em] text-emerald-700 uppercase">
                    Android App Ready
                  </p>
                  <h3 className="mt-1 font-display text-xl font-medium tracking-tight text-fg">
                    Take the pasal &amp; arcade on your phone.
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    One-tap ordering, instant Dhunro Inferno arcade play, and offline-ready speed in our official Android APK.
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <a
                  href={APP_DOWNLOAD.apkUrl}
                  download={APP_DOWNLOAD.fileName}
                  className="download-apk-btn flex-1 justify-center"
                >
                  <Download className="size-4" />
                  <span>Download APK</span>
                </a>
                <Button type="button" variant="outline" size="sm" onClick={() => setDownloadOpen(true)}>
                  Install guide
                </Button>
              </div>
            </div>
          </div>
        </section>

        <section id="order" className="scroll-mt-24 bg-surface/80 px-4 py-16 backdrop-blur-sm sm:px-6 sm:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div>
              <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">Order</p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">
                Tell us the pack. We’ll confirm on the call.
              </h2>
              <p className="mt-4 max-w-sm text-muted">
                No cart, no account. Send the order on WhatsApp, email, or just ring.
                Confirm first — then scan the Global IME code to pay {SHOP.payName}.
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <div className="depth-card-3d flex items-center justify-between gap-2 rounded-2xl bg-bg px-4 py-3 shadow-[var(--shadow-border)]">
                  <a href={telHref} className="min-w-0 flex-1">
                    <span className="block text-xs text-subtle">Call</span>
                    <span className="font-medium">{SHOP.phoneDisplay}</span>
                  </a>
                  <button
                    type="button"
                    onClick={copyPhoneNumber}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-fg hover:bg-surface-muted"
                    aria-label="Copy shop phone number"
                  >
                    {copiedPhone ? <Check className="size-3.5 text-emerald-700" /> : <Copy className="size-3.5 text-muted" />}
                    <span>{copiedPhone ? "Copied!" : "Copy"}</span>
                  </button>
                </div>
                <a
                  href={mailHref}
                  className="depth-card-3d flex items-center justify-between rounded-2xl bg-bg px-4 py-3 shadow-[var(--shadow-border)]"
                  data-tilt-strength="3"
                  onPointerMove={updateTilt}
                  onPointerLeave={resetTilt}
                >
                  <span>
                    <span className="block text-xs text-subtle">Email</span>
                    <span className="font-medium">{SHOP.email}</span>
                  </span>
                  <ArrowUpRight className="size-4 text-muted" />
                </a>
              </div>
            </div>

            <form
              className="rounded-3xl bg-bg p-5 shadow-[var(--shadow-border)] sm:p-7"
              onSubmit={reviewOrder}
            >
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
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor={`${formId}-name`}>Name</Label>
                  <Input
                    id={`${formId}-name`}
                    name="name"
                    autoComplete="name"
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(sanitizeLine(e.target.value, 80))}
                    placeholder="Your name"
                    required
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`${formId}-phone`}>Phone</Label>
                  <Input
                    id={`${formId}-phone`}
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    inputMode="tel"
                    maxLength={24}
                    value={phone}
                    onChange={(e) => setPhone(sanitizeLine(e.target.value, 24))}
                    placeholder="98XXXXXXXX"
                    required
                  />
                </div>
              </div>

              <fieldset className="mt-5">
                <legend className="text-sm font-medium">Pack</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {products.map((item) => {
                    const selected = pack === item.product_id;
                    return (
                      <label
                        key={item.product_id}
                        className={cn(
                          "depth-card-3d cursor-pointer rounded-2xl bg-surface px-3 py-3 text-sm shadow-[var(--shadow-border)] transition-[box-shadow] duration-180 ease-out",
                          selected && "shadow-[var(--shadow-border-hover)] ring-2 ring-ring",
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
                          ? "This pack is currently unavailable. You can still send an inquiry by WhatsApp or email."
                          : "Confirming an online order reserves available stock immediately; we’ll contact you about fulfillment and payment."}
                </p>
                {error && (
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
                    onClick={() => setQty((n) => clampQty(n - 1))}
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
                    value={qty}
                    onChange={(e) => setQty(clampQty(Number(e.target.value)))}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Increase quantity"
                    onClick={() => setQty((n) => clampQty(n + 1))}
                  >
                    <Plus />
                  </Button>
                  <div className="flex items-center gap-1.5 pl-1" role="group" aria-label="Quick quantity presets">
                    {[1, 2, 5, 10].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setQty(preset)}
                        className={cn(
                          "rounded-lg border px-2.5 py-1.5 text-xs font-semibold tabular-nums transition-colors",
                          qty === preset
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-surface text-muted hover:text-fg",
                        )}
                      >
                        ×{preset}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/80 bg-surface/90 px-4 py-2.5 text-xs">
                <span className="text-muted">Order summary:</span>
                <span className="font-semibold text-fg">
                  {selectedProduct?.name ?? pack} × {qty} {qty === 1 ? "unit" : "units"}
                </span>
              </div>

              <div className="mt-5 grid gap-2">
                <Label htmlFor={`${formId}-note`}>Note</Label>
                <textarea
                  id={`${formId}-note`}
                  name="note"
                  rows={3}
                  maxLength={200}
                  value={note}
                  onChange={(e) => setNote(sanitizeLine(e.target.value, 200))}
                  placeholder="Delivery area, preferred time, or shop name"
                  className="w-full resize-y rounded-xl bg-surface px-3.5 py-3 text-sm text-fg shadow-[var(--shadow-border)] outline-none transition-[box-shadow] duration-180 ease-out placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>

              {orderReceipt && (
                <div className="mt-5 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950" role="status" aria-live="polite">
                  <p className="flex items-center gap-2 font-semibold">
                    <Check className="size-4" />
                    Order confirmed — {products.find((item) => item.product_id === orderReceipt.product_id)?.name ?? orderReceipt.product_id}, {orderReceipt.quantity} {orderReceipt.quantity === 1 ? "unit" : "units"} reserved.
                  </p>
                  <p className="mt-1 break-all text-xs">
                    Reference: <span className="font-mono">{orderReceipt.order_id}</span>
                  </p>
                  <p className="mt-2 text-xs leading-relaxed">
                    We’ll contact you to confirm fulfillment and payment. No payment was collected online.
                  </p>
                </div>
              )}
              {orderError && (
                <p className="mt-4 rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm text-primary" role="alert">
                  {orderError}
                </p>
              )}
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Button type="submit" className="flex-1">
                  Review and place order
                </Button>
                <Button asChild variant="outline" className="flex-1">
                  <a href={buildWhatsAppUrl(order)} target="_blank" rel="noopener noreferrer">
                    <WhatsAppIcon className="size-4" />
                    WhatsApp inquiry
                  </a>
                </Button>
                <Button asChild variant="outline" className="flex-1">
                  <a href={buildMailtoUrl(order)}>Email the order</a>
                </Button>
              </div>
              <Button
                type="button"
                variant="ghost"
                className="mt-2 w-full"
                onClick={() => setPayOpen(true)}
              >
                <QrCode />
                Scan to pay after the shop confirms
              </Button>
            </form>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border bg-accent text-accent-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 sm:py-14 md:flex-row md:items-start md:justify-between">
          <div className="flex items-start gap-3">
            <BrandMark className="size-11" />
            <div>
              <p className="font-display text-xl font-medium tracking-tight">{SHOP.name}</p>
              <p className="mt-1 max-w-xs text-sm text-accent-foreground/70">
                {SHOP.product} · traditional maize · {SHOP.city}
              </p>
            </div>
          </div>
          <div className="grid gap-1 text-sm">
            <a className="hover:underline" href={telHref}>
              {SHOP.phoneDisplay}
            </a>
            <a className="hover:underline" href={mailHref}>
              {SHOP.email}
            </a>
            <button type="button" className="text-left hover:underline" onClick={() => setPayOpen(true)}>
              Scan to pay · {SHOP.payNetwork}
            </button>
            <button type="button" className="inline-flex items-center gap-1.5 text-left font-medium text-amber-300 hover:underline" onClick={() => setDownloadOpen(true)}>
              <Download className="size-3.5" />
              Download Android App (.apk)
            </button>
          </div>
        </div>
        <Separator className="bg-accent-foreground/10" />
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-accent-foreground/55 sm:px-6">
          Handmade snacks. Placing an online order reserves stock; we’ll contact you to confirm fulfillment and payment.
        </p>
      </footer>

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="back-to-top-btn"
          aria-label="Scroll back to top"
        >
          <ArrowUp className="size-4" />
          <span>Top</span>
        </button>
      )}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
        <div className="grid grid-cols-4 gap-2">
          <a href={telHref} className={cn(buttonVariants({ size: "sm" }), "px-2")}>
            <Phone />
            Call
          </a>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "px-2")}
          >
            Chat
          </a>
          <Button type="button" variant="outline" size="sm" className="px-2" onClick={() => setDownloadOpen(true)}>
            <Download />
            APK
          </Button>
          <Button type="button" variant="walnut" size="sm" className="px-2" onClick={() => setPayOpen(true)}>
            Pay
          </Button>
        </div>
      </div>
      <div className="h-20 sm:hidden" aria-hidden="true" />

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
              Confirming reserves this quantity from available stock. No payment is collected online; the shop will contact you about fulfillment and payment.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 rounded-2xl bg-bg p-4 text-sm">
            <p><span className="text-muted">Customer:</span> {name}</p>
            <p><span className="text-muted">Phone:</span> {phone}</p>
            <p><span className="text-muted">Product:</span> {selectedProduct?.name ?? pack}</p>
            <p><span className="text-muted">Quantity:</span> {qty}</p>
            {note && <p className="break-words"><span className="text-muted">Note:</span> {note}</p>}
          </div>
          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input
              type="checkbox"
              checked={orderAcknowledged}
              onChange={(event) => setOrderAcknowledged(event.target.checked)}
              className="mt-1 size-4 accent-primary"
            />
            <span>I have reviewed these order details and acknowledge that placing this order reserves the selected stock.</span>
          </label>
          {orderError && (
            <p className="rounded-2xl border border-primary/20 bg-primary/5 p-3 text-sm text-primary" role="alert">
              {orderError}
            </p>
          )}
          <Button type="button" onClick={() => void confirmOrder()} disabled={!orderAcknowledged || orderPending}>
            {orderPending ? "Placing order…" : "Confirm and reserve stock"}
          </Button>
        </DialogContent>
      </Dialog>

      <Dialog open={downloadOpen} onOpenChange={setDownloadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="size-5 text-emerald-700" />
              Download Acharya Dhunro Pasal App
            </DialogTitle>
            <DialogDescription>
              Install the official Android APK for faster ordering, one-tap WhatsApp checkout, and smooth full-screen Dhunro Inferno arcade gameplay.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 rounded-2xl bg-bg p-4 text-sm">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">1</span>
              <p className="text-xs leading-relaxed text-fg">
                Tap <strong>Download APK ({APP_DOWNLOAD.fileName})</strong> below to save the installer to your Android device.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">2</span>
              <p className="text-xs leading-relaxed text-fg">
                Open the downloaded file from your notification bar or <strong>Downloads</strong> app.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">3</span>
              <p className="text-xs leading-relaxed text-fg">
                If Android asks, enable <strong>Install unknown apps</strong> for your browser, then tap <strong>Install</strong>.
              </p>
            </div>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted">
            <ShieldCheck className="size-4 shrink-0 text-emerald-700" />
            Built directly from the official GitHub repository of {SHOP.name}.
          </p>
          <div className="flex flex-col gap-2">
            <a
              href={APP_DOWNLOAD.apkUrl}
              download={APP_DOWNLOAD.fileName}
              className="download-apk-btn w-full justify-center py-3 text-sm"
            >
              <Download className="size-4" />
              <span>Download {APP_DOWNLOAD.fileName}</span>
            </a>
            <Button asChild variant="outline" size="sm">
              <a href={APP_DOWNLOAD.releasesUrl} target="_blank" rel="noopener noreferrer">
                View release page on GitHub
                <ArrowUpRight />
              </a>
            </Button>
          </div>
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
