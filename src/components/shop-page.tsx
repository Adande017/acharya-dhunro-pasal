import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Bike,
  BookOpen,
  Check,
  ChevronDown,
  Coins,
  Download,
  Gamepad2,
  Menu,
  MessageCircle,
  Package,
  PackagePlus,
  Palette,
  Phone,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Timer,
  Store,
  UserRound,
  Users,
} from "lucide-react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { CartButton } from "@/components/commerce-overlay";
import { VideoReelSection } from "@/components/video-reel-section";
import { isMobileAppSurface, openUpdatePrompt, useAppUpdater } from "@/lib/app-updater";
import { formatPoints } from "@/lib/arcade";
import { COMMERCIAL_PRODUCTS, DESIGNER_TEAM, formatNpr } from "@/lib/marketplace";
import {
  addToCart,
  getDhungroPackPricing,
  getMergedMarketplaceProducts,
  openMemberModal,
  useMultiVendorStore,
} from "@/lib/multivendor-store";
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
import {
  getActivePalette,
  PALETTE_CHANGE_EVENT,
  shufflePalette,
  type SitePalette,
} from "@/lib/theme";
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
    q: "How do Dhungro Inferno vouchers work?",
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
  onMarketplace,
  onDesignStudio,
  onSellerPortal,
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
  onMarketplace?: () => void;
  onDesignStudio?: () => void;
  onSellerPortal?: () => void;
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
  const updater = useAppUpdater();
  const showMobileUpdater = isMobileAppSurface();
  const mvStore = useMultiVendorStore();
  const allMarketplaceProducts = getMergedMarketplaceProducts(mvStore.vendorProducts);
  const [palette, setPalette] = useState<SitePalette>(() => getActivePalette());

  useEffect(() => {
    const syncPalette = () => setPalette(getActivePalette());
    window.addEventListener(PALETTE_CHANGE_EVENT, syncPalette);
    return () => window.removeEventListener(PALETTE_CHANGE_EVENT, syncPalette);
  }, []);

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
            {onMarketplace && (
              <button
                type="button"
                onClick={onMarketplace}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-primary transition-colors hover:bg-primary/10"
              >
                <Store className="size-3.5" />
                <span>Shops</span>
              </button>
            )}
            {onDesignStudio && (
              <button
                type="button"
                onClick={onDesignStudio}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-bg hover:text-fg"
              >
                <Palette className="size-3.5" />
                <span>Designers</span>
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
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-[var(--color-primary-text)] transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
                >
                  <Bike className="size-3.5" />
                  <span>Riders</span>
                </button>
              )}
              {onSellerPortal && (
                <button
                  type="button"
                  onClick={onSellerPortal}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-muted transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
                >
                  <PackagePlus className="size-3.5" />
                  <span>Sell</span>
                </button>
              )}
            {onDownload && (
              <button
                type="button"
                onClick={onDownload}
                className="whitespace-nowrap rounded-full px-3 py-1.5 text-[0.875rem] font-medium text-muted transition-[color,background-color] duration-150 hover:bg-surface/80 hover:text-fg"
              >
                <span className="hidden lg:inline">iOS &amp; Android</span>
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

          {/* Restrained Right Controls: 6:3:1 Palette Shuffle + Primary CTA + Slide-Over Menu */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPalette(shufflePalette())}
              title={`Randomize 6:3:1 theme (${palette.ratioLabel})`}
              aria-label={`Shuffle 6:3:1 color theme, current: ${palette.ratioLabel}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-surface/90 px-2.5 text-xs font-medium text-fg shadow-xs hover:bg-surface-muted"
            >
              <Palette className="size-3.5 text-[var(--color-primary-text)]" />
              <span className="flex items-center gap-0.5" aria-hidden="true">
                {palette.swatches.map((hex, i) => (
                  <span
                    key={`${palette.id}-${i}`}
                    className="size-2.5 rounded-full ring-1 ring-black/15"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
            </button>
            <CartButton />
            <button
              type="button"
              onClick={() => openMemberModal(true)}
              className="hidden h-9 items-center gap-1.5 rounded-full border border-border bg-surface/90 px-3 text-[0.8125rem] font-medium text-fg shadow-xs hover:bg-surface-muted lg:inline-flex"
            >
              <BadgeCheck className="size-3.5 text-[var(--color-primary-text)]" />
              <span>{mvStore.isMember ? "Member · COD" : "Member"}</span>
            </button>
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
                  className="relative h-9 gap-1.5 rounded-full px-3 text-fg hover:bg-surface/80"
                >
                  <Menu className="size-4" />
                  <span className="hidden text-[0.8125rem] sm:inline">Menu</span>
                  {showMobileUpdater && updater.updateAvailable && (
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full bg-primary"
                    />
                  )}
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
                  {onMarketplace && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onMarketplace)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-primary hover:bg-primary/8"
                    >
                      <Store className="size-4" />
                      <span>Partner Shops &amp; Commercial</span>
                    </button>
                  )}
                  {onSellerPortal && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onSellerPortal)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <PackagePlus className="size-4 text-primary" />
                      <span>Seller Portal · Post Products</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => runAndClose(() => openMemberModal(true))}
                    className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                  >
                    <span className="flex items-center gap-3">
                      <BadgeCheck className="size-4 text-primary" />
                      <span>Pasal Membership (COD)</span>
                    </span>
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-fg">
                      {mvStore.isMember ? "Active" : "Join Free"}
                    </span>
                  </button>
                  {onDesignStudio && (
                    <button
                      type="button"
                      onClick={() => runAndClose(onDesignStudio)}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <Palette className="size-4 text-primary" />
                      <span>Designer Team · Studio</span>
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
                        <span>Dhungro Inferno Arcade</span>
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
                      <span>iOS &amp; Android App ({APP_DOWNLOAD.version})</span>
                    </button>
                  )}
                  {showMobileUpdater && (
                    <button
                      type="button"
                      onClick={() => runAndClose(() => openUpdatePrompt())}
                      className="flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-fg hover:bg-bg"
                    >
                      <span className="flex items-center gap-3">
                        <RefreshCw
                          className={cn(
                            "size-4 text-primary",
                            updater.checking && "animate-spin",
                          )}
                        />
                        <span>
                          {updater.updateAvailable
                            ? `Update Ready (${updater.remote?.version ?? "New"})`
                            : "Check for Updates"}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                          updater.updateAvailable
                            ? "bg-accent text-accent-foreground"
                            : "bg-surface-muted text-muted",
                        )}
                      >
                        {updater.updateAvailable ? "Update" : updater.installedVersion}
                      </span>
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

        {/* Section 1: Harmonized 60-30-10 Hero (Background Picture + Foreground Blend) */}
        <section className="relative isolate overflow-hidden">
          {/* Soft velvety hero backdrop blended gently into the 60% canvas */}
          <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
            <img
              src={asset("product/basket-bright.jpg")}
              alt=""
              width={1200}
              height={720}
              className="h-full w-full scale-105 object-cover object-center opacity-[0.15] saturate-[0.78] contrast-[0.95] blur-[4px]"
            />
            <div className="hero-backdrop-veil absolute inset-0" />
          </div>

          <div className="mx-auto max-w-6xl px-4 pt-10 pb-10 sm:px-6 sm:pt-14 sm:pb-14">
            <div className="mx-auto max-w-3xl text-center">
              <p className="rise-in inline-flex items-center gap-2 rounded-full border border-border bg-surface/90 px-4 py-1.5 text-xs font-semibold tracking-[0.12em] text-[var(--color-primary-text)] uppercase shadow-xs backdrop-blur-sm">
                Pre-Order Only · {SHOP.city}
              </p>
              <h1 className="apple-display rise-in-2 mt-4 font-medium text-fg">
                Hollow, golden, and gone before the chiya cools.
              </h1>
              <p className="rise-in-3 mx-auto mt-4 max-w-[52ch] text-base leading-relaxed text-muted sm:text-[1.125rem]">
                Puffed fresh on pre-order from traditional local maize in {SHOP.city}. Delivered
                within minutes inside Chitwan, and you pay only after we call.
              </p>

              {/* Primary Actions: 10% Accent CTA + 60% Dominant Secondary */}
              <div className="rise-in-4 mt-7 flex flex-wrap items-center justify-center gap-3">
                <Button
                  type="button"
                  variant="default"
                  size="lg"
                  className="px-7 shadow-md"
                  onClick={() => onOrder()}
                >
                  <span>Pre-Order Dhungro</span>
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

              {/* Quiet Zero-Risk Ordering Trust Bar */}
              <ul className="rise-in-4 mt-5 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-muted">
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[var(--color-primary-text)]" />
                  <span>Pre-order batches only</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[var(--color-primary-text)]" />
                  <span>Pay after phone confirmation</span>
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <Check className="size-3.5 text-[var(--color-primary-text)]" />
                  <span>Inside Chitwan · within-minutes delivery</span>
                </li>
              </ul>
            </div>

            {/* Harmonized Product Photo Frame with soft studio tone */}
            <figure className="rise-in-4 mx-auto mt-8 max-w-5xl sm:mt-10">
              <div className="relative overflow-hidden rounded-[28px] border border-border/90 bg-[#f7f2df] shadow-[var(--shadow-elevated)] sm:rounded-[34px]">
                <img
                  src={asset("product/basket-bright.jpg")}
                  alt="Woven basket filled with freshly puffed golden Corn Puff Pipes"
                  width={1200}
                  height={720}
                  fetchPriority="high"
                  className="aspect-[16/10] w-full object-cover brightness-[0.96] saturate-[0.86] contrast-[1.03] sm:aspect-[16/9]"
                />
                <figcaption className="apple-eased-scrim pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 px-6 pt-20 pb-6 text-[#fcf8ec] sm:px-8 sm:pb-7">
                  <div className="text-left">
                    <p className="text-[0.6875rem] font-semibold tracking-[0.12em] text-amber-200 uppercase">
                      Fresh Batch · Non-Hybrid Maize
                    </p>
                    <p className="mt-0.5 font-display text-lg font-medium tracking-[-0.015em] sm:text-xl">
                      Hot off the puffer in {SHOP.city}.
                    </p>
                  </div>
                  <span className="inline-flex items-center rounded-full bg-surface/18 px-3.5 py-1.5 text-xs font-medium text-[#fcf8ec] ring-1 ring-white/20 backdrop-blur-md">
                    Call {SHOP.phoneDisplay}
                  </span>
                </figcaption>
              </div>
            </figure>
          </div>
        </section>

        {/* Section 2: Product Packs */}
        <section
          className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
          aria-labelledby="collection-heading"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-10">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
                Pick your crunch
              </p>
              <h2
                id="collection-heading"
                className="apple-heading mt-1.5 text-3xl font-medium text-fg sm:text-[2.25rem]"
              >
                One bag for tea, or sacks for your whole tol.
              </h2>
            </div>
            {onProducts && (
              <button
                type="button"
                onClick={onProducts}
                className="inline-flex items-center gap-1 text-sm font-medium text-[var(--color-primary-text)] hover:underline underline-offset-4"
              >
                <span>View all packs</span>
                <ArrowUpRight className="size-4" />
              </button>
            )}
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {products.map((item) => (
              <article key={item.product_id} className="apple-card flex flex-col overflow-hidden p-3">
                <div className="relative overflow-hidden rounded-[20px] bg-[#fffdf3]">
                  <img
                    src={asset(item.image)}
                    alt={item.image_alt}
                    loading="lazy"
                    decoding="async"
                    className="apple-card-media aspect-[4/3] w-full object-cover brightness-[0.97] saturate-[0.88] contrast-[1.02]"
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
                  {(() => {
                    const packPricing = getDhungroPackPricing(item.product_id, item.kicker);
                    return (
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-4">
                        <div>
                          <p className="text-sm font-semibold text-fg">{formatNpr(packPricing.priceNpr)}</p>
                          <span className="text-xs text-subtle">{item.suited}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              addToCart({
                                productId: `dhungro-${item.product_id}`,
                                name: item.name,
                                shopId: "acharya-dhunro-pasal",
                                shopName: SHOP.name,
                                priceNpr: packPricing.priceNpr,
                                unit: packPricing.unit,
                                qty: 1,
                                image: item.image,
                              })
                            }
                          >
                            <ShoppingBag className="size-3.5" />
                            <span>Add to Cart</span>
                          </Button>
                          <button
                            type="button"
                            onClick={() => onOrder(item.product_id)}
                            className="inline-flex shrink-0 items-center gap-1 px-1 text-sm font-semibold text-[var(--color-primary-text)] hover:underline underline-offset-4"
                          >
                            <span>Order</span>
                            <ArrowRight className="size-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Marketplace & Design Studio */}
        {(onMarketplace || onDesignStudio) && (
          <section className="mx-auto grid max-w-6xl gap-5 px-4 py-10 sm:grid-cols-2 sm:px-6 sm:py-14">
            {onMarketplace && (
              <button
                type="button"
                onClick={onMarketplace}
                className="apple-bento-light group flex flex-col overflow-hidden rounded-[28px] text-left"
              >
                <div className="p-7 pb-5 sm:p-8 sm:pb-6">
                  <h2 className="apple-heading text-[1.75rem] font-medium sm:text-[2rem]">Marketplace</h2>
                  <p className="mt-2 max-w-sm text-[0.95rem] leading-relaxed text-muted">
                    Spices, chiya, packaging and gift boxes from shops we work with.
                  </p>
                  <span className="mt-4 inline-block text-sm font-medium text-primary-text group-hover:underline">
                    Browse {allMarketplaceProducts.length} products
                  </span>
                </div>
                <div className="mt-auto grid grid-cols-3 gap-2 px-7 pb-7 sm:px-8 sm:pb-8">
                  {(allMarketplaceProducts.length > 0 ? allMarketplaceProducts : COMMERCIAL_PRODUCTS).slice(0, 3).map((item) => (
                    <img
                      key={item.id}
                      src={asset(item.image)}
                      alt=""
                      loading="lazy"
                      className="aspect-square w-full rounded-2xl object-cover"
                    />
                  ))}
                </div>
              </button>
            )}
            {onDesignStudio && (
              <button
                type="button"
                onClick={onDesignStudio}
                className="apple-bento-dark group flex flex-col overflow-hidden rounded-[28px] text-left"
              >
                <div className="p-7 pb-5 sm:p-8 sm:pb-6">
                  <h2 className="apple-heading text-[1.75rem] font-medium sm:text-[2rem]">Design Studio</h2>
                  <p className="mt-2 max-w-sm text-[0.95rem] leading-relaxed text-[#faf5e6]/75">
                    Packaging, product photos and shop pages for small food makers.
                  </p>
                  <span className="mt-4 inline-block text-sm font-medium text-[#f3c969] group-hover:underline">
                    Meet the team
                  </span>
                </div>
                <div className="mt-auto flex gap-2 px-7 pb-7 sm:px-8 sm:pb-8" aria-hidden="true">
                  {DESIGNER_TEAM.map((member) => (
                    <span
                      key={member.id}
                      className={cn(
                        "grid size-12 place-items-center rounded-full bg-gradient-to-br text-sm font-semibold text-white ring-2 ring-[#faf5e6]/15",
                        member.accentClass,
                      )}
                    >
                      {member.initials}
                    </span>
                  ))}
                </div>
              </button>
            )}
          </section>
        )}

        {/* Section 2.5: Remotion-ready Pasal Video Reel Showcase */}
        <VideoReelSection onOrder={onOrder} />

        {/* Section 3: Arcade, Android App & Rider Fleet */}
        <section className="mx-auto max-w-6xl px-4 pt-4 pb-12 sm:px-6 sm:pb-16">
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
              Play · Install · Deliver
            </p>
            <h2 className="apple-heading mt-1.5 text-3xl font-medium text-fg sm:text-[2.25rem]">
              Win Dhungro vouchers, order in one tap, or ride with us.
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
                    Dhungro Inferno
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
                      iOS &amp; Android {APP_DOWNLOAD.version}
                    </span>
                  </span>
                  <span className="mt-6 block text-[0.7rem] font-semibold tracking-[0.12em] text-subtle uppercase">
                    iPhone &amp; Android App
                  </span>
                  <span className="apple-heading mt-1.5 block text-2xl font-medium text-fg sm:text-3xl">
                    {SHOP.name} Mobile App
                  </span>
                  <span className="mt-2.5 block max-w-[44ch] text-sm leading-relaxed text-muted">
                    Install on iPhone straight from Safari or download our signed Android APK for
                    instant Chitwan pre-orders, Dhungro Inferno, and your QR receipt.
                  </span>
                </span>

                <span className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary-text)]">
                  <span>Install iOS / Android</span>
                  <ArrowRight className="size-4" />
                </span>
              </button>
            )}
          </div>

          {onRider && (
            <div className="mt-6 rounded-[28px] bg-surface p-6 shadow-[var(--shadow-border)] sm:p-9">
              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-primary/15 text-[var(--color-primary-text)]">
                      <Bike className="size-5" />
                    </span>
                    <span className="rounded-full bg-surface-muted px-3 py-1 text-[0.7rem] font-semibold tracking-[0.06em] text-fg uppercase">
                      Safety-First Delivery Fleet
                    </span>
                    <span className="rounded-full bg-primary/15 px-3 py-1 text-[0.7rem] font-semibold text-[var(--color-primary-text)]">
                      Rider Registration Open
                    </span>
                  </div>
                  <h3 className="apple-heading mt-4 text-2xl font-medium text-fg sm:text-3xl">
                    Ride for {SHOP.name}.
                  </h3>
                  <p className="mt-2.5 max-w-[54ch] text-sm leading-relaxed text-muted">
                    Deliver fresh batches within minutes across Chitwan from {SHOP.city} with live
                    crash-alert sensors, QR-verified handoffs, and clear response-time targets.
                  </p>

                  <div className="mt-5 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl bg-surface-muted/65 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                        <ShieldCheck className="size-4 text-[var(--color-primary-text)]" />
                        Safety Sensors
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        GPS, &gt;3.2G crash check (15s auto-SOS) &amp; 1-tap dispatch alert.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-surface-muted/65 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                        <QrCode className="size-4 text-[var(--color-primary-text)]" />
                        Compulsory QR Proof
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        Order QR scan + customer agreement signature + photo proof.
                      </p>
                    </div>
                    <div className="rounded-2xl bg-surface-muted/65 p-3.5">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-fg">
                        <Timer className="size-4 text-[var(--color-primary-text)]" />
                        Measured SLAs
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        ≤60s accept, ≤15m pickup, within-minutes Chitwan drop.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-3 rounded-2xl bg-bg p-5 shadow-[var(--shadow-border)]">
                  <p className="text-xs font-semibold tracking-[0.12em] text-subtle uppercase">
                    Become a verified rider
                  </p>
                  <p className="text-sm font-medium text-fg">
                    Create your rider account, submit your vehicle &amp; emergency contact, and get
                    approved by shop dispatch.
                  </p>
                  <Button
                    type="button"
                    variant="default"
                    size="lg"
                    className="w-full"
                    onClick={onRider}
                  >
                    <Bike className="size-4" />
                    <span>Register as Rider</span>
                    <ArrowRight className="size-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={onRider}
                  >
                    <span>Rider Portal, Status &amp; SLAs</span>
                    <ArrowUpRight className="size-4" />
                  </Button>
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
                <Button type="button" variant="default" onClick={() => onOrder()}>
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
            {onMarketplace && (
              <button type="button" className="hover:text-white hover:underline" onClick={onMarketplace}>
                Partner Shops
              </button>
            )}
            {onDesignStudio && (
              <button type="button" className="hover:text-white hover:underline" onClick={onDesignStudio}>
                Designer Team
              </button>
            )}
            {onGames && (
              <button type="button" className="hover:text-fg" onClick={onGames}>
                Arcade
              </button>
            )}
            {onRider && (
              <button type="button" className="font-medium text-[var(--color-primary-text)] hover:underline underline-offset-4" onClick={onRider}>
                Rider Portal
              </button>
            )}
            {onDownload && (
              <button type="button" className="hover:text-fg" onClick={onDownload}>
                iOS &amp; Android App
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
