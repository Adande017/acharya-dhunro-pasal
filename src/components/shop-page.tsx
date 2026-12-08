import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Coins,
  Download,
  Gamepad2,
  Menu,
  MessageCircle,
  Package,
  Phone,
  QrCode,
  ShoppingBag,
  Smartphone,
  UserRound,
  Users,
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
    q: "Do I have to pay online when I place an order?",
    a: "No. Your order stays pending until we call you to confirm stock and pickup or delivery. You only pay after that confirmation via Global IME QR or in person.",
  },
  {
    q: "Can kirana shops or events order in bulk?",
    a: "Yes. Pick Bulk order on the order page or call +977 984-5044572 directly for wholesale sack quantities and Kathmandu delivery details.",
  },
  {
    q: "What maize do you use?",
    a: "We use traditional non-hybrid local maize and puff it in small batches in Kathmandu so every bag stays light and crisp.",
  },
  {
    q: "How do Dhunro Inferno vouchers work?",
    a: "Sign in with Google or email before playing so your points save to your account. Once you reach a reward tier, redeem a single-use shop voucher and share the code when ordering.",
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
  onOrder: (pack?: PackId) => void;
  onSignOut?: () => void;
  onInventory?: () => void;
  onStaffLogin?: () => void;
  accountNotice?: string;
  arcadePoints?: number;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const { availability, loading, error } = useInventoryAvailability();
  const { products } = useProductCatalog();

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
              Order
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
              Order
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

        {/* Section 1: Hero */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-12 sm:px-6 sm:pt-20 sm:pb-16">
          <div className="mx-auto max-w-3xl text-center">
            <p className="rise-in text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              {SHOP.city}, {SHOP.country}
            </p>
            <h1 className="apple-display rise-in-2 mt-3.5 font-medium text-fg">
              Handmade Corn Puff Pipes from local maize.
            </h1>
            <p className="rise-in-3 mx-auto mt-5 max-w-[50ch] text-base leading-relaxed text-muted sm:text-[1.125rem]">
              We puff traditional non-hybrid maize in small batches at our Kathmandu pasal. Order a
              bag for afternoon tea, a pack for family gatherings, or sacks for your shop.
            </p>

            {/* Primary Actions */}
            <div className="rise-in-4 mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button
                type="button"
                variant="walnut"
                size="lg"
                className="px-7"
                onClick={() => onOrder()}
              >
                <span>Order Dhungro</span>
                <ArrowRight />
              </Button>
              {onProducts && (
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  className="px-6"
                  onClick={onProducts}
                >
                  See Packs
                </Button>
              )}
            </div>

            {/* Quiet Zero-Risk Ordering Trust Bar (CRO) */}
            <ul className="rise-in-4 mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-muted">
              <li className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" />
                <span>No upfront online payment</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" />
                <span>Confirmed by phone first</span>
              </li>
              <li className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-primary" />
                <span>Kathmandu pickup &amp; delivery</span>
              </li>
            </ul>
          </div>

          {/* Product Photo Frame */}
          <figure className="rise-in-4 mx-auto mt-10 max-w-5xl sm:mt-14">
            <div className="relative overflow-hidden rounded-[28px] bg-surface shadow-[var(--shadow-elevated)] sm:rounded-[34px]">
              <img
                src={asset("product/basket-bright.jpg")}
                alt="Woven basket filled with freshly puffed golden Corn Puff Pipes"
                width={1200}
                height={720}
                fetchPriority="high"
                className="aspect-[16/10] w-full object-cover sm:aspect-[16/9]"
              />
              <figcaption className="apple-eased-scrim pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 px-6 pt-20 pb-6 text-white sm:px-8 sm:pb-7">
                <div className="text-left">
                  <p className="text-[0.6875rem] font-semibold tracking-[0.12em] text-white/75 uppercase">
                    Traditional Maize
                  </p>
                  <p className="mt-0.5 font-display text-lg font-medium tracking-[-0.015em] sm:text-xl">
                    Puffed fresh in small batches in {SHOP.city}.
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md">
                  Call {SHOP.phoneDisplay}
                </span>
              </figcaption>
            </div>
          </figure>
        </section>

        {/* Section 2: Product Packs */}
        <section
          className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
          aria-labelledby="collection-heading"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
                Packs we make
              </p>
              <h2
                id="collection-heading"
                className="apple-heading mt-1.5 text-3xl font-medium text-fg sm:text-[2.25rem]"
              >
                Pick a size for home or shop.
              </h2>
            </div>
            {onProducts && (
              <button
                type="button"
                onClick={onProducts}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                <span>View all packs</span>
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
                  <span className="absolute top-3 left-3 rounded-full bg-surface/92 px-3 py-1 text-[0.7rem] font-semibold tracking-[0.04em] text-fg backdrop-blur-md">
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
                      className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline underline-offset-4"
                    >
                      <span>Order</span>
                      <ArrowRight className="size-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Section 2.5: Remotion-ready Pasal Video Reel Showcase */}
        <VideoReelSection onOrder={onOrder} />

        {/* Section 3: Arcade & Android App */}
        <section className="mx-auto max-w-6xl px-4 pt-4 pb-12 sm:px-6 sm:pb-16">
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
              Game &amp; Phone App
            </p>
            <h2 className="apple-heading mt-1.5 text-3xl font-medium text-fg sm:text-[2.25rem]">
              Play Dhunro Inferno or install our Android app.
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
                  <span className="mt-6 block text-[0.7rem] font-semibold tracking-[0.12em] text-amber-300/90 uppercase">
                    Full-Screen Game
                  </span>
                  <span className="apple-heading mt-1.5 block text-2xl font-medium text-white sm:text-3xl">
                    Dhunro Inferno
                  </span>
                  <span className="mt-2.5 block max-w-[44ch] text-sm leading-relaxed text-white/75">
                    Catch falling Dhungro pipes, dodge chillies, and trade your account points for
                    shop vouchers.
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
                  <span className="mt-6 block text-[0.7rem] font-semibold tracking-[0.12em] text-subtle uppercase">
                    Android App
                  </span>
                  <span className="apple-heading mt-1.5 block text-2xl font-medium text-fg sm:text-3xl">
                    {SHOP.name} for Android
                  </span>
                  <span className="mt-2.5 block max-w-[44ch] text-sm leading-relaxed text-muted">
                    Download our signed APK to order Dhungro, play Dhunro Inferno, and open your
                    account right from your phone.
                  </span>
                </span>

                <span className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  <span>Get the APK</span>
                  <ArrowRight className="size-4" />
                </span>
              </button>
            )}
          </div>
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
                Order in under a minute.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Pick a pack online, send a message on WhatsApp, or call our Kathmandu number
                directly. We confirm availability before you pay anything.
              </p>
              <div className="mt-6 flex flex-wrap gap-2.5">
                <Button type="button" variant="walnut" onClick={() => onOrder()}>
                  <span>Order online</span>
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
          <Button type="button" variant="walnut" size="sm" className="h-9 px-4" onClick={() => onOrder()}>
            <ShoppingBag className="size-3.5" />
            <span>Order</span>
          </Button>
          {onGames && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 rounded-full px-3.5 text-fg"
              onClick={onGames}
            >
              <Gamepad2 className="size-3.5 text-primary" />
              <span>Arcade</span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 rounded-full px-3.5 text-fg"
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
