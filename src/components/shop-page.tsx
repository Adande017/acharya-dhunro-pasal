import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Coins,
  Download,
  Flame,
  Gamepad2,
  Menu,
  Package,
  Phone,
  QrCode,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  UserRound,
  Users,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/availability-badge";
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
  type PackId,
} from "@/lib/shop";
import { resetTilt, updateTilt } from "@/lib/tilt";
import { useInventoryAvailability } from "@/lib/use-inventory-availability";
import { useProductCatalog } from "@/lib/use-product-catalog";
import { cn } from "@/lib/utils";

function BrandMark({ className }: { className?: string }) {
  return (
    <img
      src={asset("brand/acharya-dhunro-pasal-logo.png")}
      alt=""
      width={40}
      height={40}
      decoding="async"
      className={cn("media block rounded-lg object-cover", className)}
    />
  );
}

export function ShopPage({
  onAccount,
  onProducts,
  onAbout,
  onCommunity,
  onGames,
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
  onOrder: (pack?: PackId) => void;
  onSignOut?: () => void;
  onInventory?: () => void;
  onStaffLogin?: () => void;
  accountNotice?: string;
  arcadePoints?: number;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);

  const { availability, loading, error } = useInventoryAvailability();
  const { products } = useProductCatalog();

  function runAndClose(action?: () => void) {
    setMenuOpen(false);
    action?.();
  }

  return (
    <div className="page-transition pasal-watermark relative min-h-dvh bg-bg text-fg">
      <div
        className="watermark-layer"
        aria-hidden="true"
        style={{
          backgroundImage: `linear-gradient(rgba(243, 238, 228, 0.95), rgba(243, 238, 228, 0.96)), url("${asset("product/basket-bright.jpg")}")`,
        }}
      />
      <a
        href="#top"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>

      {/* Clean, Uncluttered Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-bg/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:h-[4.5rem] sm:px-6">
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

          {/* Single Calm Center Nav (Desktop) */}
          <nav
            className="hidden items-center gap-1 rounded-full border border-border/80 bg-surface/80 p-1 shadow-xs md:flex"
            aria-label="Primary"
          >
            {onProducts && (
              <button
                type="button"
                onClick={onProducts}
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-bg hover:text-fg"
              >
                Products
              </button>
            )}
            <button
              type="button"
              onClick={() => onOrder()}
              className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-bg hover:text-fg"
            >
              Order
            </button>
            {onAbout && (
              <button
                type="button"
                onClick={onAbout}
                className="rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-bg hover:text-fg"
              >
                About
              </button>
            )}
            {onGames && (
              <button
                type="button"
                onClick={onGames}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#5d1b79] via-[#c8334e] to-[#eb8a2f] px-3.5 py-1.5 text-sm font-semibold text-white shadow-xs transition-all hover:brightness-110"
              >
                <Gamepad2 className="size-4" />
                <span>Games</span>
              </button>
            )}
          </nav>

          {/* Just 2 Clean Right Controls: Primary Order CTA + Slide-Out Menu */}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => onOrder()}
            >
              <ShoppingBag />
              <span>Order now</span>
            </Button>

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Open menu"
                  className="gap-1.5"
                >
                  <Menu className="size-4" />
                  <span className="hidden sm:inline">Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right">
                <SheetHeader>
                  <SheetTitle>{SHOP.name}</SheetTitle>
                  <SheetDescription>{SHOP.product} · {SHOP.city}</SheetDescription>
                </SheetHeader>

                <div className="flex flex-col gap-1.5">
                  <p className="px-2 text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">
                    Explore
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
                      <span>Products &amp; Packs</span>
                    </button>
                  )}
                  {onGames && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onGames)}
                      className="flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-[#5d1b79]/12 via-[#c8334e]/12 to-[#eb8a2f]/15 px-3 py-2.5 text-left text-sm font-semibold text-fg hover:brightness-95"
                    >
                      <span className="flex items-center gap-3">
                        <Gamepad2 className="size-4 text-[#b72d4d]" />
                        <span>Games · Dhunro Inferno</span>
                      </span>
                      {arcadePoints > 0 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                          {arcadePoints} pts
                        </span>
                      )}
                    </button>
                  )}
                  {onAbout && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onAbout)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <BookOpen className="size-4 text-muted" />
                      <span>About the Pasal</span>
                    </button>
                  )}
                  {onCommunity && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onCommunity)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <Users className="size-4 text-muted" />
                      <span>Community</span>
                    </button>
                  )}
                </div>

                <Separator />

                <div className="flex flex-col gap-1.5">
                  <p className="px-2 text-[11px] font-semibold tracking-[0.14em] text-subtle uppercase">
                    Quick Actions
                  </p>
                  <button
                    type="button"
                    onClick={() => runAndClose(() => setDownloadOpen(true))}
                    className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-emerald-800 hover:bg-emerald-50"
                  >
                    <Download className="size-4" />
                    <span>Download Android App (.apk)</span>
                  </button>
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

                <div className="mt-auto flex flex-col gap-1.5">
                  {onInventory && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onInventory)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-muted hover:bg-bg hover:text-fg"
                    >
                      <Package className="size-4" />
                      <span>Staff Inventory</span>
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

      <main id="top" className="relative z-10">
        {accountNotice && (
          <p className="mx-auto max-w-6xl px-4 pt-4 text-sm text-primary sm:px-6" role="status">
            {accountNotice}
          </p>
        )}

        {/* Calm, Airy Editorial Hero */}
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
            <div>
              <p className="rise-in text-xs font-medium tracking-[0.2em] text-muted uppercase">
                Small-Batch · {SHOP.city}, {SHOP.country}
              </p>
              <h1 className="rise-in-2 mt-4 font-display text-4xl leading-[1.08] font-medium tracking-tight sm:text-5xl lg:text-[3.5rem]">
                Corn Puff Pipes from traditional maize.
              </h1>
              <p className="rise-in-3 mt-5 max-w-lg text-base leading-relaxed text-muted sm:text-lg">
                Light, golden handmade Dhungro puffed from traditional non-hybrid maize — crisp for teatime, gatherings, and local shops.
              </p>

              {/* Just 2 Crisp Primary Actions */}
              <div className="rise-in-4 mt-8 flex flex-wrap items-center gap-3">
                <Button type="button" size="lg" onClick={() => onOrder()}>
                  <ShoppingBag />
                  <span>Order Dhungro</span>
                  <ArrowRight />
                </Button>
                {onProducts && (
                  <Button type="button" variant="outline" size="lg" onClick={onProducts}>
                    Browse Packs
                  </Button>
                )}
              </div>

              {/* Clean Quiet Quick-Links Row */}
              <div className="rise-in-4 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2.5 text-sm">
                {onGames && (
                  <button
                    type="button"
                    onClick={onGames}
                    className="inline-flex items-center gap-2 font-semibold text-[#8c204d] transition-colors hover:text-[#c8334e]"
                  >
                    <span className="inline-grid size-7 place-items-center rounded-lg bg-gradient-to-br from-[#ffe27a] to-[#ff983d] text-[#29113b] shadow-xs">
                      <Gamepad2 className="size-4" />
                    </span>
                    <span>Play Games</span>
                    {arcadePoints > 0 && (
                      <span className="rounded-full bg-amber-100/90 px-2 py-0.5 text-xs font-bold text-amber-900">
                        {arcadePoints.toLocaleString()} pts
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDownloadOpen(true)}
                  className="inline-flex items-center gap-2 font-medium text-emerald-800 transition-colors hover:text-emerald-600"
                >
                  <Download className="size-4" />
                  <span>Download Android App (.apk)</span>
                </button>
              </div>
            </div>

            {/* Clean Visual Showcase */}
            <div
              className="rise-in-3 depth-card-3d overflow-hidden rounded-[28px] bg-surface p-2.5 shadow-[0_20px_50px_rgba(28,22,16,0.1)]"
              data-tilt-strength="3"
              onPointerMove={updateTilt}
              onPointerLeave={resetTilt}
            >
              <div className="relative overflow-hidden rounded-[22px]">
                <img
                  src={asset("product/basket-bright.jpg")}
                  alt="Woven basket overflowing with freshly puffed golden Corn Puff Pipes"
                  width={680}
                  height={540}
                  className="aspect-[5/4] w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/68 via-black/20 to-transparent px-5 pt-12 pb-5 text-white">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-3 py-1 text-[11px] font-medium backdrop-blur-md">
                    <Sparkles className="size-3 text-amber-300" />
                    100% Traditional Maize · Handmade Small Batches
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Airy 3-Pack Showcase (Clicking opens the dedicated Order page!) */}
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14" aria-labelledby="shelf-heading">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium tracking-[0.2em] text-muted uppercase">The Shelf</p>
              <h2 id="shelf-heading" className="mt-1.5 font-display text-3xl font-medium tracking-tight">
                Three ways to take them home.
              </h2>
            </div>
            {onProducts && (
              <button
                type="button"
                onClick={onProducts}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline underline-offset-4"
              >
                See all details <ArrowUpRight className="size-4" />
              </button>
            )}
          </div>

          <div className="grid gap-6 sm:grid-cols-3">
            {products.map((item) => (
              <article
                key={item.product_id}
                className="group flex flex-col overflow-hidden rounded-3xl bg-surface p-3 shadow-[var(--shadow-border)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_36px_rgba(28,22,16,0.09)]"
              >
                <div className="relative overflow-hidden rounded-2xl bg-surface-muted">
                  <img
                    src={asset(item.image)}
                    alt={item.image_alt}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-bg/92 px-3 py-1 text-[11px] font-semibold tracking-wide text-fg backdrop-blur-sm">
                    {item.kicker}
                  </span>
                </div>
                <div className="flex flex-1 flex-col px-2 pt-4 pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-medium tracking-tight">{item.name}</h3>
                    <AvailabilityBadge
                      status={availability[item.product_id]}
                      loading={loading}
                      error={error}
                    />
                  </div>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{item.description}</p>
                  <button
                    type="button"
                    onClick={() => onOrder(item.product_id)}
                    className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary transition-all hover:gap-2.5"
                  >
                    <span>Order {item.name}</span>
                    <ArrowRight className="size-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Clean 2-Card Feature Section: Arcade Games + Android App */}
        <section className="mx-auto max-w-6xl px-4 pt-6 pb-20 sm:px-6 sm:pb-24">
          <div className="grid gap-6 lg:grid-cols-2">
            {onGames && (
              <button
                type="button"
                onClick={onGames}
                className="hero-games-card group w-full text-left"
                aria-label="Open Games — Play Dhunro Inferno and buy Dhungro with your points"
              >
                <span className="hero-games-sheen" aria-hidden="true" />
                <span className="hero-games-logo" aria-hidden="true">
                  <Gamepad2 className="size-7" />
                </span>
                <span className="hero-games-body">
                  <span className="hero-games-eyebrow">
                    <Flame className="size-3.5" />
                    BRUTAL ARCADE · EARN POINTS &amp; BUY DHUNGRO
                  </span>
                  <span className="hero-games-title">
                    Games
                    <span className="hero-games-pill">Dhunro Inferno</span>
                  </span>
                  <span className="hero-games-sub">
                    High difficulty from second zero. Collect points, track your run history, and redeem real Dhungro packs.
                  </span>
                </span>
                <span className="hero-games-cta">
                  <span className="hero-games-points">
                    <Coins className="size-3.5" />
                    {arcadePoints.toLocaleString()} pts
                  </span>
                  <span className="hero-games-play">
                    Play <ArrowUpRight className="size-4" />
                  </span>
                </span>
              </button>
            )}

            <div className="app-download-card rounded-3xl p-6">
              <div className="flex items-start gap-4">
                <span className="app-download-icon" aria-hidden="true">
                  <Smartphone className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold tracking-[0.16em] text-emerald-700 uppercase">
                    Android App
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-medium tracking-tight text-fg">
                    Acharya Dhunro Pasal on your phone.
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">
                    Smooth one-tap ordering and full-screen Dhunro Inferno gameplay in our official Android APK.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <a
                  href={APP_DOWNLOAD.apkUrl}
                  download={APP_DOWNLOAD.fileName}
                  className="download-apk-btn"
                >
                  <Download className="size-4" />
                  <span>Download APK</span>
                </a>
                <button
                  type="button"
                  onClick={() => setDownloadOpen(true)}
                  className="text-sm font-medium text-emerald-800 underline-offset-4 hover:underline"
                >
                  Install guide
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Calm Minimal Footer */}
      <footer className="relative z-10 border-t border-border bg-accent text-accent-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <BrandMark className="size-11" />
            <div>
              <p className="font-display text-lg font-medium tracking-tight">{SHOP.name}</p>
              <p className="text-xs text-accent-foreground/70">
                {SHOP.product} · Traditional Maize · {SHOP.city}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-accent-foreground/85">
            <button type="button" className="hover:text-white hover:underline" onClick={() => onOrder()}>
              Order
            </button>
            {onProducts && (
              <button type="button" className="hover:text-white hover:underline" onClick={onProducts}>
                Products
              </button>
            )}
            {onGames && (
              <button type="button" className="hover:text-white hover:underline" onClick={onGames}>
                Games
              </button>
            )}
            {onAbout && (
              <button type="button" className="hover:text-white hover:underline" onClick={onAbout}>
                About
              </button>
            )}
            <button type="button" className="text-amber-300 hover:underline" onClick={() => setDownloadOpen(true)}>
              Download APK
            </button>
            <button type="button" className="hover:text-white hover:underline" onClick={() => setPayOpen(true)}>
              Pay QR
            </button>
          </div>
        </div>
        <Separator className="bg-accent-foreground/10" />
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-accent-foreground/55 sm:px-6">
          <span>Handmade snacks · {SHOP.phoneDisplay}</span>
          <a href={mailHref} className="hover:text-accent-foreground/85 hover:underline">
            {SHOP.email}
          </a>
        </div>
      </footer>

      {/* Clean Minimal 3-Tab Mobile Bottom Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border/80 bg-bg/95 px-4 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:hidden">
        <div className="grid grid-cols-3 gap-2">
          <Button type="button" size="sm" onClick={() => onOrder()}>
            <ShoppingBag />
            <span>Order</span>
          </Button>
          {onGames && (
            <button
              type="button"
              onClick={onGames}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#5d1b79] via-[#c8334e] to-[#eb8a2f] text-xs font-bold text-white shadow-xs"
            >
              <Gamepad2 className="size-4" />
              <span>Games</span>
            </button>
          )}
          <Button type="button" variant="outline" size="sm" onClick={() => setMenuOpen(true)}>
            <Menu />
            <span>More</span>
          </Button>
        </div>
      </div>
      <div className="h-16 sm:hidden" aria-hidden="true" />

      {/* Android APK Download & Install Modal */}
      <Dialog open={downloadOpen} onOpenChange={setDownloadOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Smartphone className="size-5 text-emerald-700" />
              Download Acharya Dhunro Pasal App
            </DialogTitle>
            <DialogDescription>
              Install the official Android APK for fast ordering and full-screen Dhunro Inferno arcade gameplay.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 rounded-2xl bg-bg p-4 text-sm">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">1</span>
              <p className="text-xs leading-relaxed text-fg">
                Tap <strong>Download {APP_DOWNLOAD.fileName}</strong> below.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">2</span>
              <p className="text-xs leading-relaxed text-fg">
                Open the file from your notification bar or <strong>Downloads</strong> folder.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-grid size-5 shrink-0 place-items-center rounded-full bg-emerald-600 text-[11px] font-bold text-white">3</span>
              <p className="text-xs leading-relaxed text-fg">
                Allow <strong>Install unknown apps</strong> if prompted, then tap <strong>Install</strong>.
              </p>
            </div>
          </div>
          <p className="flex items-center gap-2 text-xs text-muted">
            <ShieldCheck className="size-4 shrink-0 text-emerald-700" />
            Official signed build from {SHOP.name}.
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
                View release on GitHub
                <ArrowUpRight />
              </a>
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Global IME QR Pay Modal */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Scan to pay</DialogTitle>
            <DialogDescription>
              {SHOP.payNetwork} · {SHOP.payName}. Confirm your order with us first before sending payment.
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
