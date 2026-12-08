import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Bike,
  BookOpen,
  Check,
  ChevronDown,
  Coins,
  Download,
  Flame,
  Gamepad2,
  MapPin,
  Menu,
  MessageCircle,
  Package,
  Phone,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Timer,
  UserRound,
  Users,
  Zap,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { VideoReelSection } from "@/components/video-reel-section";
import { formatPoints } from "@/lib/arcade";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  APP_DOWNLOAD,
  asset,
  mailHref,
  SHOP,
  telHref,
  waHref,
  type PackId,
} from "@/lib/shop";
import { useInventoryAvailability } from "@/lib/use-inventory-availability";
import { useProductCatalog } from "@/lib/use-product-catalog";
import { cn } from "@/lib/utils";

const BUYER_FAQS = [
  {
    q: "Where do you deliver and how fast?",
    a: "Right now we deliver inside Chitwan from our Bharatpur-15, Mangalpur pasal. Once your pre-order batch is ready and confirmed by phone, our rider delivers within minutes.",
  },
  {
    q: "Are you taking walk-in orders or pre-orders right now?",
    a: "Right now we take pre-orders only while we stabilize our fresh batch schedule in Bharatpur-15, Mangalpur. Reserve your pack online, and we call you once your batch is ready for pickup or within-minutes Chitwan delivery.",
  },
  {
    q: "Do I have to pay online when I place a pre-order?",
    a: "No. Your pre-order stays pending until we call you to confirm batch timing and pickup or delivery. You only pay after that confirmation via Global IME QR or in person.",
  },
  {
    q: "Can kirana shops or events pre-order in bulk?",
    a: "Yes. Pick Bulk order on the pre-order page or call +977 984-5044572 directly for wholesale sack quantities and Bharatpur-15, Mangalpur pickup or local delivery details.",
  },
  {
    q: "What maize do you use?",
    a: "We use traditional non-hybrid local maize and puff it in small fresh batches in Bharatpur-15, Mangalpur so every bag stays light and crisp.",
  },
  {
    q: "How do Dhunro Inferno vouchers work?",
    a: "Sign in with Google or email before playing so your points save to your account. Once you reach a reward tier, redeem a single-use shop voucher and share the code when pre-ordering.",
  },
] as const;

function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={asset("brand/acharya-dhunro-pasal-logo.png")}
      alt=""
      width={38}
      height={38}
      decoding="async"
      className={cn("media block shrink-0 rounded-full object-cover", className)}
    />
  );
}

export function ShopPage({
  onAccount,
  onProducts,
  onAbout,
  onCommunity,
  onGames,
  onDownload,
  onRider,
  onOrder,
  onSignOut,
  onInventory,
  onStaffLogin,
  accountNotice = "",
  arcadePoints = 0,
}: {
  onAccount?: () => void;
  onProducts?: () => void;
  onAbout?: () => void;
  onCommunity?: () => void;
  onGames?: () => void;
  onDownload?: () => void;
  onRider?: () => void;
  onOrder: (pack?: PackId) => void;
  onSignOut?: () => void;
  onInventory?: () => void;
  onStaffLogin?: () => void;
  accountNotice?: string;
  arcadePoints?: number;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [heroPackId, setHeroPackId] = useState<PackId>("snack");

  const { availability, loading, error } = useInventoryAvailability();
  const { products } = useProductCatalog();
  const activeHeroPack = products.find((p) => p.product_id === heroPackId) ?? products[0];

  function runAndClose(action?: () => void) {
    setMenuOpen(false);
    action?.();
  }

  return (
    <div className="page-transition min-h-dvh overflow-x-clip bg-bg text-fg">
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:shadow-md"
      >
        Skip to content
      </a>

      {/* Apple-style Translucent Floating Navigation Bar */}
      <header className="apple-chrome sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:h-16 sm:px-6">
          <a href="#top" className="flex min-w-0 items-center gap-2.5">
            <BrandMark className="size-8 sm:size-9" />
            <span className="truncate font-display text-[1.02rem] font-medium tracking-[-0.02em] sm:text-lg">
              {SHOP.name}
            </span>
          </a>

          {/* Quiet, Uniform Single-Row Navigation (Desktop) */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {onProducts && (
              <button
                type="button"
                onClick={onProducts}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-muted transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
              >
                Packs
              </button>
            )}
            <button
              type="button"
              onClick={() => onOrder()}
              className="whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-muted transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
            >
              Pre-Order
            </button>
            {onGames && (
              <button
                type="button"
                onClick={onGames}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-muted transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
              >
                <span>Games</span>
                {arcadePoints > 0 && (
                  <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[0.7rem] font-semibold tabular-nums text-fg">
                    {arcadePoints.toLocaleString()}
                  </span>
                )}
              </button>
            )}
            {onRider && (
              <button
                type="button"
                onClick={onRider}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-primary transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
              >
                <Bike className="size-3.5" />
                <span>Riders</span>
              </button>
            )}
            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-muted transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
              >
                <span className="hidden lg:inline">Android App</span>
                <span className="lg:hidden">App</span>
              </button>
            )}
            {onAbout && (
              <button
                type="button"
                onClick={onAbout}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-muted transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
              >
                About
              </button>
            )}
          </nav>

          {/* Two Restrained Right Controls: Primary CTA + Slide-Over Menu */}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="walnut"
              size="sm"
              className="hidden h-9 px-4 sm:inline-flex"
              onClick={() => onOrder()}
            >
              Pre-Order
            </Button>

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label="Open menu"
                  className="h-9 gap-1.5 rounded-full px-3 text-fg hover:bg-surface/80"
                >
                  <Menu className="size-4" />
                  <span className="hidden text-[0.8125rem] sm:inline">Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetHeader>
                  <SheetTitle>{SHOP.name}</SheetTitle>
                  <SheetDescription>
                    {SHOP.product} · {SHOP.city}
                  </SheetDescription>
                </SheetHeader>

                <div className="flex flex-col gap-1">
                  <p className="px-3 pb-1 text-[0.6875rem] font-semibold tracking-[0.12em] text-subtle uppercase">
                    Shop
                  </p>
                  <button
                    type="button"
                    onClick={() => runAndClose(() => onOrder())}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                  >
                    <ShoppingBag className="size-4 text-primary" />
                    <span>Order Dhungro</span>
                  </button>
                  {onProducts && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onProducts)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <Package className="size-4 text-muted" />
                      <span>All Packs</span>
                    </button>
                  )}
                  {onGames && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onGames)}
                      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <span className="flex items-center gap-3">
                        <Gamepad2 className="size-4 text-primary" />
                        <span>Dhunro Inferno Arcade</span>
                      </span>
                      {arcadePoints > 0 && (
                        <span className="rounded-full bg-surface-muted px-2 py-0.5 text-xs font-semibold tabular-nums text-fg">
                          {arcadePoints.toLocaleString()} pts
                        </span>
                      )}
                    </button>
                  )}
                  {onDownload && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onDownload)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <Download className="size-4 text-muted" />
                      <span>Android App ({APP_DOWNLOAD.version})</span>
                    </button>
                  )}
                  {onAbout && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onAbout)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <BookOpen className="size-4 text-muted" />
                      <span>Our Story</span>
                    </button>
                  )}
                  {onCommunity && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onCommunity)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <Users className="size-4 text-muted" />
                      <span>Pasal Community</span>
                    </button>
                  )}
                  {onRider && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onRider)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <Bike className="size-4 text-muted" />
                      <span>Rider Portal &amp; SLAs</span>
                    </button>
                  )}
                </div>

                <Separator />

                <div className="flex flex-col gap-1">
                  <p className="px-3 pb-1 text-[0.6875rem] font-semibold tracking-[0.12em] text-subtle uppercase">
                    Direct Contact
                  </p>
                  <button
                    type="button"
                    onClick={() => runAndClose(() => setPayOpen(true))}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                  >
                    <QrCode className="size-4 text-muted" />
                    <span>Scan to Pay ({SHOP.payNetwork})</span>
                  </button>
                  <a
                    href={telHref}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-fg hover:bg-bg"
                  >
                    <Phone className="size-4 text-muted" />
                    <span>Call {SHOP.phoneDisplay}</span>
                  </a>
                </div>

                <Separator />

                <div className="mt-auto flex flex-col gap-1">
                  {onInventory && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onInventory)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-muted hover:bg-bg hover:text-fg"
                    >
                      <Package className="size-4" />
                      <span>Staff Stock Desk</span>
                    </button>
                  )}
                  {onStaffLogin && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onStaffLogin)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-muted hover:bg-bg hover:text-fg"
                    >
                      <Package className="size-4" />
                      <span>Staff Sign-in</span>
                    </button>
                  )}
                  {onSignOut ? (
                    <button
                      type="button"
                      onClick={() => runAndClose(onSignOut)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-muted hover:bg-bg hover:text-fg"
                    >
                      <UserRound className="size-4" />
                      <span>Sign out</span>
                    </button>
                  ) : onAccount ? (
                    <button
                      type="button"
                      onClick={() => runAndClose(onAccount)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-muted hover:bg-bg hover:text-fg"
                    >
                      <UserRound className="size-4" />
                      <span>Sign in / Account</span>
                    </button>
                  ) : null}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      <main id="top">
        {accountNotice && (
          <div className="mx-auto max-w-6xl px-4 pt-5 sm:px-6">
            <p
              className="rounded-2xl bg-surface px-4 py-3 text-sm text-primary shadow-[var(--shadow-border)]"
              role="status"
            >
              {accountNotice}
            </p>
          </div>
        )}

        {/* Section 1: Asymmetric Editorial Food-First Hero */}
        <section className="relative overflow-hidden border-b border-border/70 bg-gradient-to-b from-[#faf6ec] via-[#f6f4ef] to-[#f6f4ef]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 pt-6 pb-10 sm:px-6 sm:pt-10 sm:pb-14 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-center lg:gap-12">
            {/* Left: Hook + Instant Interactive Pack Pre-Order */}
            <div className="text-left">
              <div className="rise-in inline-flex flex-wrap items-center gap-2 rounded-full border border-amber-900/15 bg-surface px-3.5 py-1.5 text-xs font-medium text-fg shadow-xs">
                <span className="size-2 rounded-full bg-emerald-600" aria-hidden="true" />
                <span>Pre-order open</span>
                <span className="text-border">|</span>
                <span className="inline-flex items-center gap-1 text-muted">
                  <MapPin className="size-3.5 text-primary" />
                  {SHOP.city}
                </span>
              </div>

              <h1 className="apple-display rise-in-2 mt-4 font-medium text-fg">
                Hollow, golden, and gone before the chiya cools.
              </h1>

              <p className="rise-in-3 mt-4 max-w-[46ch] text-base leading-relaxed text-muted sm:text-[1.125rem]">
                Puffed fresh on pre-order from traditional non-hybrid maize. Delivered within
                minutes inside Chitwan, and you pay only after we call.
              </p>

              {/* Interactive Quick-Pick Pack Selector */}
              <div className="rise-in-4 mt-6 rounded-3xl border border-border/80 bg-surface p-4 shadow-[var(--shadow-border)] sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-muted">
                    Choose a pack to reserve
                  </span>
                  {activeHeroPack && (
                    <AvailabilityBadge
                      status={availability[activeHeroPack.product_id]}
                      loading={loading}
                      error={error}
                    />
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2" role="tablist" aria-label="Quick pack picker">
                  {products.map((item) => {
                    const selected = activeHeroPack?.product_id === item.product_id;
                    return (
                      <button
                        key={item.product_id}
                        type="button"
                        role="tab"
                        aria-selected={selected}
                        onClick={() => setHeroPackId(item.product_id)}
                        className={cn(
                          "rounded-2xl border px-3 py-2.5 text-left transition",
                          selected
                            ? "border-fg bg-fg text-white shadow-sm"
                            : "border-border bg-bg text-fg hover:border-fg/30 hover:bg-surface-muted",
                        )}
                      >
                        <span className="block truncate text-xs font-semibold sm:text-sm">
                          {item.name}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 block truncate text-[11px]",
                            selected ? "text-white/75" : "text-muted",
                          )}
                        >
                          {item.kicker}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeHeroPack && (
                  <p className="mt-3 text-xs leading-relaxed text-muted">
                    {activeHeroPack.description}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <Button
                    type="button"
                    variant="walnut"
                    size="lg"
                    className="flex-1 px-6 sm:flex-none"
                    onClick={() => onOrder(activeHeroPack?.product_id)}
                  >
                    <span>Pre-order {activeHeroPack?.name ?? "Dhungro"}</span>
                    <ArrowRight />
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <a href={waHref} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="size-4" />
                      <span>WhatsApp</span>
                    </a>
                  </Button>
                  <Button asChild variant="ghost" size="sm" className="px-2.5 text-muted hover:text-fg">
                    <a href={telHref}>
                      <Phone className="size-3.5" />
                      <span>{SHOP.phoneDisplay}</span>
                    </a>
                  </Button>
                </div>
              </div>
            </div>

            {/* Right: Immediate Above-the-Fold Golden Dhungro Photography */}
            <figure className="rise-in-3 relative">
              <div className="relative overflow-hidden rounded-[30px] bg-[#1a1511] shadow-[var(--shadow-elevated)]">
                <img
                  src={asset(activeHeroPack?.image ?? "product/basket-bright.jpg")}
                  alt={
                    activeHeroPack?.image_alt ??
                    "Woven basket filled with freshly puffed golden Corn Puff Pipes"
                  }
                  width={1200}
                  height={900}
                  fetchPriority="high"
                  className="aspect-[4/3] w-full object-cover transition-opacity duration-200 sm:aspect-[5/4] lg:aspect-[4/4.3]"
                />
                <figcaption className="apple-eased-scrim absolute inset-x-0 bottom-0 flex flex-col gap-3 p-5 pt-24 text-white sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-semibold text-amber-200 backdrop-blur-md">
                      <Zap className="size-3.5" />
                      Within-minutes Chitwan delivery
                    </span>
                    <span className="rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur-md">
                      {activeHeroPack?.suited ?? "Fresh small batch"}
                    </span>
                  </div>
                  <p className="font-display text-xl font-medium tracking-[-0.015em] sm:text-2xl">
                    Hot off the puffer in {SHOP.city}.
                  </p>
                </figcaption>
              </div>

              {/* Floating Detail Stamp on Desktop */}
              <div className="mt-3 flex items-center gap-3 rounded-2xl border border-border/80 bg-surface p-2.5 shadow-[var(--shadow-border)] sm:absolute sm:-bottom-5 sm:-left-5 sm:mt-0 sm:max-w-[270px]">
                <img
                  src={asset("product/closeup-bright.jpg")}
                  alt="Close-up of crisp golden Dhungro pipes"
                  width={72}
                  height={72}
                  decoding="async"
                  className="size-14 shrink-0 rounded-xl object-cover"
                />
                <div className="min-w-0 pr-1">
                  <p className="text-xs font-semibold text-fg">Traditional non-hybrid maize</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted">
                    Zero upfront payment. Confirm on the call first.
                  </p>
                </div>
              </div>
            </figure>
          </div>
        </section>

        {/* Full-Width Roasted Charcoal Proof Ribbon */}
        <section className="bg-[#1a1511] text-[#faf8f4]" aria-label="Why pre-order from us">
          <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 sm:grid-cols-3 sm:px-6 sm:py-7">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
                <Flame className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Puffed fresh to pre-order</p>
                <p className="mt-0.5 text-xs text-white/70">
                  Small batches from traditional local maize in {SHOP.city}.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-400/15 text-emerald-300">
                <Zap className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Within-minutes Chitwan drop</p>
                <p className="mt-0.5 text-xs text-white/70">
                  Serving inside Chitwan with QR-verified rider handoffs.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-amber-200">
                <Check className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Pay only after we call</p>
                <p className="mt-0.5 text-xs text-white/70">
                  Settle via Global IME QR or cash once your batch is confirmed.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Product Packs */}
        <section
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16"
          aria-labelledby="collection-heading"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
            <div>
              <h2
                id="collection-heading"
                className="apple-heading text-3xl font-medium text-fg sm:text-[2.35rem]"
              >
                One bag for tea, or sacks for your whole tol.
              </h2>
              <p className="mt-2 text-sm text-muted">
                Every pack is puffed to pre-order in {SHOP.city}. Tap any size to reserve.
              </p>
            </div>
            {onProducts && (
              <button
                type="button"
                onClick={onProducts}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                <span>Compare all packs</span>
                <ArrowUpRight className="size-4" />
              </button>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {products.map((item) => (
              <article key={item.product_id} className="apple-card flex flex-col overflow-hidden p-3">
                <div className="relative overflow-hidden rounded-[20px] bg-surface-muted">
                  <img
                    src={asset(item.image)}
                    alt={item.image_alt}
                    loading="lazy"
                    decoding="async"
                    className="apple-card-media aspect-[4/3] w-full object-cover"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-surface/92 px-3 py-1 text-xs font-semibold text-fg backdrop-blur-md">
                    {item.kicker}
                  </span>
                </div>

                <div className="flex flex-1 flex-col px-3 pt-5 pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="apple-heading text-xl font-medium text-fg">{item.name}</h3>
                    <AvailabilityBadge
                      status={availability[item.product_id]}
                      loading={loading}
                      error={error}
                    />
                  </div>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-muted">
                    {item.description}
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
                    <span className="text-xs text-subtle">{item.suited}</span>
                    <button
                      type="button"
                      onClick={() => onOrder(item.product_id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-fg px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-fg/85"
                    >
                      <span>Pre-order</span>
                      <ArrowRight className="size-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {/* Honest 3-Step Pre-Order Sequence */}
          <div className="mt-10 rounded-[28px] border border-border/80 bg-surface p-6 shadow-[var(--shadow-border)] sm:p-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="apple-heading text-xl font-medium text-fg sm:text-2xl">
                How our Chitwan pre-order works
              </h3>
              <span className="text-xs font-medium text-muted">
                Currently pre-order only while we scale steadily
              </span>
            </div>
            <ol className="mt-6 grid gap-5 md:grid-cols-3">
              <li className="flex gap-3.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-100 text-xs font-bold text-amber-950">
                  01
                </span>
                <div>
                  <p className="text-sm font-semibold text-fg">Reserve your pack</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Pick Snack bag, Party pack, or Bulk sacks online or on WhatsApp in 30 seconds.
                  </p>
                </div>
              </li>
              <li className="flex gap-3.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-amber-100 text-xs font-bold text-amber-950">
                  02
                </span>
                <div>
                  <p className="text-sm font-semibold text-fg">We puff fresh &amp; call you</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    We schedule your fresh batch in {SHOP.city} and call to confirm before you pay.
                  </p>
                </div>
              </li>
              <li className="flex gap-3.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-950">
                  03
                </span>
                <div>
                  <p className="text-sm font-semibold text-fg">Dropped in minutes inside Chitwan</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Delivered with compulsory QR + agreement verification, or ready for pasal pickup.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        {/* Section 2.5: Remotion-ready Pasal Video Reel Showcase */}
        <VideoReelSection onOrder={onOrder} />

        {/* Section 3: Arcade, Android App & Rider Fleet */}
        <section className="mx-auto max-w-6xl px-4 pt-4 pb-12 sm:px-6 sm:pb-16">
          <div className="mb-8">
            <h2 className="apple-heading text-3xl font-medium text-fg sm:text-[2.35rem]">
              Win Dhungro vouchers, install the app, or ride with us.
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {onGames && (
              <button
                type="button"
                onClick={onGames}
                className="apple-bento-dark flex flex-col justify-between rounded-[28px] p-7 text-left sm:p-9"
              >
                <span className="block">
                  <span className="flex items-center justify-between gap-3">
                    <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-white/10 text-amber-300">
                      <Gamepad2 className="size-5" />
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tabular-nums text-amber-200">
                      <Coins className="size-3.5" />
                      {formatPoints(arcadePoints)} pts
                    </span>
                  </span>
                  <span className="apple-heading mt-6 block text-2xl font-medium text-white sm:text-3xl">
                    Dhunro Inferno
                  </span>
                  <span className="mt-2.5 block max-w-[44ch] text-sm leading-relaxed text-white/75">
                    Catch falling Dhungro pipes, dodge chillies, and trade your account points for
                    real shop vouchers.
                  </span>
                </span>

                <span className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-amber-300">
                  <span>Open game</span>
                  <ArrowUpRight className="size-4" />
                </span>
              </button>
            )}

            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                className="apple-bento-light flex flex-col justify-between rounded-[28px] p-7 text-left sm:p-9"
              >
                <span className="block">
                  <span className="flex items-center justify-between gap-3">
                    <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-bg text-fg shadow-[var(--shadow-border)]">
                      <Smartphone className="size-5" />
                    </span>
                    <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold tabular-nums text-fg">
                      Android {APP_DOWNLOAD.version}
                    </span>
                  </span>
                  <span className="apple-heading mt-6 block text-2xl font-medium text-fg sm:text-3xl">
                    {SHOP.name} for Android
                  </span>
                  <span className="mt-2.5 block max-w-[44ch] text-sm leading-relaxed text-muted">
                    Skip the browser. Pre-order fresh batches, play Dhunro Inferno, and keep your
                    delivery QR receipt on your phone.
                  </span>
                </span>

                <span className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  <span>Get the APK</span>
                  <ArrowRight className="size-4" />
                </span>
              </button>
            )}
          </div>

          {onRider && (
            <div className="mt-6 overflow-hidden rounded-[28px] bg-[#14221b] p-6 text-white shadow-[var(--shadow-elevated)] sm:p-9">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-emerald-400/15 text-emerald-300">
                      <Bike className="size-5" />
                    </span>
                    <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                      Chitwan Rider Fleet · Registration Open
                    </span>
                  </div>
                  <h3 className="apple-heading mt-4 text-2xl font-medium text-white sm:text-3xl">
                    Ride for {SHOP.name}.
                  </h3>
                  <p className="mt-2.5 max-w-[54ch] text-sm leading-relaxed text-white/75">
                    Deliver fresh batches within minutes across Chitwan from {SHOP.city} with live
                    crash-alert sensors, QR-verified handoffs, and clear response-time targets.
                  </p>

                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-white/8 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <ShieldCheck className="size-4 text-emerald-300" />
                        Safety Sensors
                      </p>
                      <p className="mt-1 text-xs text-white/70">
                        GPS, &gt;3.2G crash check (15s auto-SOS) &amp; 1-tap dispatch alert.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/8 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <QrCode className="size-4 text-amber-300" />
                        Compulsory QR Proof
                      </p>
                      <p className="mt-1 text-xs text-white/70">
                        Order QR scan + customer agreement signature + photo proof.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/8 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Timer className="size-4 text-sky-300" />
                        Measured SLAs
                      </p>
                      <p className="mt-1 text-xs text-white/70">
                        ≤60s accept, ≤15m pickup, within-minutes Chitwan drop.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur-sm">
                  <p className="text-sm font-semibold text-white">Become a verified rider</p>
                  <p className="text-xs leading-relaxed text-white/75">
                    Create your rider account, submit your vehicle, license &amp; emergency contact,
                    and get approved by our {SHOP.city} dispatch team.
                  </p>
                  <button
                    type="button"
                    onClick={onRider}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber-400 px-5 py-3 text-sm font-bold text-[#181410] hover:bg-amber-300"
                  >
                    <Bike className="size-4" />
                    <span>Register as Rider</span>
                    <ArrowRight className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onRider}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-white/25 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    <span>Rider Portal, Status &amp; SLAs</span>
                    <ArrowUpRight className="size-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Section 4: Common Questions & Direct Order Conversion Strip (CRO) */}
        <section
          className="mx-auto max-w-6xl px-4 pt-4 pb-20 sm:px-6 sm:pb-28"
          aria-labelledby="faq-heading"
        >
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-start">
            <div className="apple-card p-6 sm:p-8">
              <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
                Ready when you are
              </p>
              <h2
                id="faq-heading"
                className="apple-heading mt-1.5 text-2xl font-medium text-fg sm:text-3xl"
              >
                Pre-order in under a minute.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                We are currently taking pre-orders only from our {SHOP.city} pasal, with
                within-minutes delivery inside Chitwan once your batch is ready. We confirm on the
                call before you pay anything.
              </p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <Button type="button" variant="walnut" onClick={() => onOrder()}>
                  <span>Pre-order online</span>
                  <ArrowRight className="size-4" />
                </Button>
                <Button asChild variant="outline">
                  <a href={waHref} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="size-4" />
                    <span>WhatsApp</span>
                  </a>
                </Button>
                <Button asChild variant="ghost">
                  <a href={telHref}>
                    <Phone className="size-4" />
                    <span>{SHOP.phoneDisplay}</span>
                  </a>
                </Button>
              </div>
            </div>

            <div className="space-y-3">
              {BUYER_FAQS.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-[22px] bg-surface px-5 py-4 shadow-[var(--shadow-border)]"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-fg">
                    <span>{item.q}</span>
                    <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 max-w-[60ch] text-sm leading-relaxed text-muted">{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet, Refined Apple-Style Footer */}
      <footer className="border-t border-border/80 bg-surface text-fg">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <BrandMark className="size-9" />
            <div>
              <p className="font-display text-base font-medium tracking-[-0.015em]">{SHOP.name}</p>
              <p className="text-xs text-muted">
                {SHOP.product} · {SHOP.city}, {SHOP.country}
              </p>
            </div>
          </div>

          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted" aria-label="Footer">
            <button type="button" className="hover:text-fg" onClick={() => onOrder()}>
              Order
            </button>
            {onProducts && (
              <button type="button" className="hover:text-fg" onClick={onProducts}>
                Packs
              </button>
            )}
            {onGames && (
              <button type="button" className="hover:text-fg" onClick={onGames}>
                Arcade
              </button>
            )}
            {onRider && (
              <button type="button" className="font-medium text-primary hover:underline underline-offset-4" onClick={onRider}>
                Rider Portal
              </button>
            )}
            {onDownload && (
              <button type="button" className="hover:text-fg" onClick={onDownload}>
                Android App
              </button>
            )}
            {onAbout && (
              <button type="button" className="hover:text-fg" onClick={onAbout}>
                Story
              </button>
            )}
            <button type="button" className="hover:text-fg" onClick={() => setPayOpen(true)}>
              Pay QR
            </button>
          </nav>
        </div>

        <div className="border-t border-border/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-subtle sm:px-6">
            <span>{SHOP.phoneDisplay}</span>
            <a href={mailHref} className="hover:text-fg hover:underline underline-offset-4">
              {SHOP.email}
            </a>
          </div>
        </div>
      </footer>

      {/* Floating Translucent Apple-Style Mobile Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:hidden">
        <div className="apple-dock pointer-events-auto flex items-center gap-1.5 rounded-full p-1.5">
          <Button type="button" variant="walnut" size="sm" className="h-9 px-3.5" onClick={() => onOrder()}>
            <ShoppingBag className="size-3.5" />
            <span>Pre-Order</span>
          </Button>
          {onGames && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 rounded-full px-3 text-fg"
              onClick={onGames}
            >
              <Gamepad2 className="size-3.5 text-primary" />
              <span>Arcade</span>
            </Button>
          )}
          {onRider && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 rounded-full px-3 text-fg"
              onClick={onRider}
            >
              <Bike className="size-3.5 text-primary" />
              <span>Riders</span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 rounded-full px-3 text-fg"
            onClick={() => setMenuOpen(true)}
          >
            <Menu className="size-3.5" />
            <span>Menu</span>
          </Button>
        </div>
      </div>
      <div className="h-20 sm:hidden" aria-hidden="true" />

      {/* Global IME QR Pay Modal */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Scan to pay</DialogTitle>
            <DialogDescription>
              {SHOP.payNetwork} · {SHOP.payName}. Confirm your order with us by phone before
              sending payment.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-2xl bg-bg p-4">
            <img
              src={asset("product/payment-qr.png")}
              alt={`Payment QR for ${SHOP.payName} on ${SHOP.payNetwork}`}
              width={220}
              height={220}
              decoding="async"
              className="mx-auto h-auto w-full max-w-[220px] rounded-xl bg-surface p-2 shadow-[var(--shadow-border)]"
            />
          </div>
          <Button asChild variant="walnut">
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
