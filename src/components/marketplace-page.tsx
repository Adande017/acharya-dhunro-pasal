import { useState, type FormEvent } from "react";
import { Check, MapPin, Minus, Plus, Search, ShoppingBag } from "lucide-react";
import { CartButton } from "@/components/commerce-overlay";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, PageChrome, SectionHeading, selectClass, textareaClass } from "@/components/marketplace-ui";
import {
  buildCommercialOrderWhatsAppUrl,
  buildPartnerShopWhatsAppUrl,
  formatNpr,
  SHOP_LISTING_PLANS,
  type CommercialProduct,
  type PartnerShopCategory,
} from "@/lib/marketplace";
import {
  addToCart,
  getMergedMarketplaceProducts,
  getMergedPartnerShops,
  useMultiVendorStore,
} from "@/lib/multivendor-store";
import { asset } from "@/lib/shop";
import { cn } from "@/lib/utils";

const CATEGORIES: Array<"all" | PartnerShopCategory> = [
  "all",
  "Snacks & Wholesale",
  "Commercial Pantry",
  "Beverages & Chiya",
  "Packaging & Retail",
  "Corporate Gifting",
];

export function MarketplacePage({
  onHome,
  onDesignStudio,
  onOrderDhungro,
  onOrderCommercialProduct,
  onSellerPortal,
}: {
  onHome: () => void;
  onDesignStudio: () => void;
  onOrderDhungro: () => void;
  onOrderCommercialProduct?: (product: CommercialProduct) => void;
  onSellerPortal?: () => void;
}) {
  const store = useMultiVendorStore();
  const PARTNER_SHOPS = getMergedPartnerShops(store.vendors);
  const COMMERCIAL_PRODUCTS = getMergedMarketplaceProducts(store.vendorProducts);
  const [shopId, setShopId] = useState("all");
  const [category, setCategory] = useState<"all" | PartnerShopCategory>("all");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<CommercialProduct | null>(null);
  const [qty, setQty] = useState(1);
  const [applyOpen, setApplyOpen] = useState(false);
  const [planId, setPlanId] = useState(SHOP_LISTING_PLANS.find((p) => p.popular)?.id ?? SHOP_LISTING_PLANS[0].id);
  const [applySent, setApplySent] = useState<string | null>(null);

  const q = search.trim().toLowerCase();
  const products = COMMERCIAL_PRODUCTS.filter(
    (p) =>
      (shopId === "all" || p.shopId === shopId) &&
      (category === "all" || p.category === category) &&
      (!q || `${p.name} ${p.shopName} ${p.category} ${p.description}`.toLowerCase().includes(q)),
  );

  function openProduct(product: CommercialProduct) {
    setQty(1);
    setActive(product);
  }

  function addProductToCart(product: CommercialProduct, count: number, openDrawerAfter = false) {
    addToCart({
      productId: product.id,
      name: product.name,
      shopId: product.shopId,
      shopName: product.shopName,
      priceNpr: product.priceNpr,
      unit: product.unit,
      qty: count,
      image: product.image,
      isVendorPosted: "isVendorPosted" in product ? Boolean(product.isVendorPosted) : false,
      openDrawerAfter,
    });
  }

  function openApply(id?: string) {
    if (id) setPlanId(id);
    setApplySent(null);
    setApplyOpen(true);
  }

  function submitApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const plan = SHOP_LISTING_PLANS.find((p) => p.id === planId) ?? SHOP_LISTING_PLANS[0];
    setApplySent(
      buildPartnerShopWhatsAppUrl({
        shopName: String(data.get("shop") ?? ""),
        ownerName: String(data.get("owner") ?? ""),
        phone: String(data.get("phone") ?? ""),
        category: String(data.get("category") ?? ""),
        planName: plan.name,
        productsSummary: String(data.get("products") ?? ""),
        needsDesignTeam: data.get("design") === "on",
      }),
    );
  }

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <PageChrome
        title="Marketplace"
        onHome={onHome}
        links={[
          { label: "Marketplace", onClick: () => window.scrollTo(0, 0), active: true },
          { label: "Design Studio", onClick: onDesignStudio },
        ]}
        action={
          <div className="flex items-center gap-1">
            <CartButton />
            <Button type="button" size="sm" onClick={() => (onSellerPortal ? onSellerPortal() : openApply())}>
              Sell with us
            </Button>
          </div>
        }
      />

      <main>
        <section className="mx-auto max-w-4xl px-4 pt-16 pb-12 text-center sm:px-6 sm:pt-24 sm:pb-16">
          <h1 className="apple-display font-medium text-fg">More from Kathmandu&rsquo;s small makers.</h1>
          <p className="mx-auto mt-5 max-w-xl text-[1.05rem] leading-relaxed text-muted sm:text-lg">
            Spices, chiya, packaging and gift boxes from shops we work with. Order through us and we
            confirm every order by phone before you pay.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button type="button" size="lg" onClick={() => document.getElementById("products")?.scrollIntoView({ behavior: "smooth" })}>
              Browse products
            </Button>
            <Button type="button" size="lg" variant="outline" onClick={onOrderDhungro}>
              Order Dhungro
            </Button>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6" aria-labelledby="shops-heading">
          <h2 id="shops-heading" className="mb-4 text-[0.95rem] font-semibold">Shops</h2>
          <div className="-mx-4 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0">
            {PARTNER_SHOPS.map((shop) => {
              const selected = shopId === shop.id;
              return (
                <button
                  key={shop.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setShopId(selected ? "all" : shop.id)}
                  className={cn(
                    "apple-card flex w-64 shrink-0 snap-start flex-col overflow-hidden text-left sm:w-auto",
                    selected && "ring-2 ring-fg",
                  )}
                >
                  <div className="aspect-[16/10] overflow-hidden bg-surface-muted">
                    <img src={asset(shop.image)} alt="" loading="lazy" className="apple-card-media size-full object-cover" />
                  </div>
                  <div className="p-4">
                    <p className="font-semibold leading-snug">{shop.name}</p>
                    <p className="mt-1 flex items-center gap-1 text-[0.8125rem] text-muted">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {shop.location}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section id="products" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-24 sm:px-6">
          <SectionHeading
            title={shopId === "all" ? "All products" : (PARTNER_SHOPS.find((s) => s.id === shopId)?.name ?? "Products")}
            sub="Wholesale and retail prices. Minimum order is shown on each product."
          >
            <label className="relative w-full sm:w-72">
              <span className="sr-only">Search products</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" aria-hidden="true" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search"
                className="h-11 rounded-full bg-surface-muted pl-10 shadow-none"
              />
            </label>
          </SectionHeading>

          <div className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Category">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={category === c}
                onClick={() => setCategory(c)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-[0.8125rem] font-medium transition-colors duration-150",
                  category === c ? "bg-fg text-bg" : "bg-surface-muted text-muted hover:text-fg",
                )}
              >
                {c === "all" ? "All" : c}
              </button>
            ))}
          </div>

          {products.length === 0 ? (
            <div className="rounded-[26px] bg-surface-muted px-6 py-16 text-center">
              <p className="font-semibold">No products match.</p>
              <button
                type="button"
                className="mt-2 text-sm text-primary-text underline-offset-4 hover:underline"
                onClick={() => {
                  setSearch("");
                  setCategory("all");
                  setShopId("all");
                }}
              >
                Show all products
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((p) => (
                <article key={p.id} className="apple-card group flex flex-col overflow-hidden text-left">
                  <button type="button" onClick={() => openProduct(p)} className="block text-left">
                    <div className="relative aspect-[4/3] overflow-hidden bg-surface-muted">
                      <img src={asset(p.image)} alt={p.imageAlt} loading="lazy" className="apple-card-media size-full object-cover" />
                      {"isVendorPosted" in p && p.isVendorPosted && (
                        <span className="absolute top-3 left-3 rounded-full bg-surface/92 px-3 py-1 text-[0.7rem] font-semibold text-fg backdrop-blur-md">
                          New seller
                        </span>
                      )}
                    </div>
                  </button>
                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-[0.8125rem] text-muted">{p.shopName}</p>
                    <button type="button" onClick={() => openProduct(p)} className="mt-1 text-left">
                      <h3 className="text-[1.1rem] font-semibold leading-snug tracking-[-0.01em]">{p.name}</h3>
                    </button>
                    <p className="mt-1 text-[0.8125rem] text-muted">{p.unit}</p>
                    <div className="mt-auto flex items-center justify-between gap-2 pt-4">
                      <span className="text-[1.05rem] font-semibold">{formatNpr(p.priceNpr)}</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => addProductToCart(p, 1)}
                        aria-label={`Add ${p.name} to cart`}
                      >
                        <ShoppingBag />
                        Add
                      </Button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="apple-bento-dark rounded-[32px] px-6 py-12 sm:px-12 sm:py-16">
            <h2 className="apple-heading max-w-lg text-[2rem] font-medium sm:text-[2.75rem]">Sell your products here.</h2>
            <p className="mt-3 max-w-lg text-[0.95rem] leading-relaxed text-[#faf5e6]/75">
              We list your shop, take orders on WhatsApp and phone, and help with delivery in the valley.
            </p>
            <div className="mt-10 grid gap-8 sm:grid-cols-3">
              {SHOP_LISTING_PLANS.map((plan) => (
                <div key={plan.id} className="border-t border-[#faf5e6]/20 pt-5">
                  <p className="font-semibold">{plan.name}</p>
                  <p className="mt-1 text-2xl font-semibold tracking-[-0.02em]">
                    {plan.price}
                    <span className="text-sm font-normal text-[#faf5e6]/60"> {plan.cadence}</span>
                  </p>
                  <ul className="mt-4 grid gap-2 text-[0.875rem] text-[#faf5e6]/80">
                    {plan.features.map((f) => (
                      <li key={f} className="flex gap-2">
                        <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={() => openApply(plan.id)}
                    className="mt-5 text-sm font-semibold text-[#f3c969] underline-offset-4 hover:underline"
                  >
                    Apply for {plan.name}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onDesignStudio}
            className="apple-card mt-5 flex w-full items-center justify-between gap-4 p-6 text-left sm:p-8"
          >
            <div>
              <p className="text-lg font-semibold">Need packaging or product photos?</p>
              <p className="mt-1 text-[0.9rem] text-muted">Our design studio makes them for partner shops.</p>
            </div>
            <span className="shrink-0 text-sm font-medium text-primary-text">Open Design Studio</span>
          </button>
        </section>
      </main>

      <Dialog open={active !== null} onOpenChange={(open) => !open && setActive(null)}>
        {active && (
          <DialogContent className="w-[min(32rem,calc(100vw-2rem))] p-0">
            <img src={asset(active.image)} alt={active.imageAlt} className="aspect-[16/10] w-full object-cover" />
            <div className="grid gap-5 p-6 pt-2">
              <DialogHeader>
                <p className="text-[0.8125rem] text-muted">{active.shopName}</p>
                <DialogTitle className="text-xl font-semibold tracking-[-0.01em]">{active.name}</DialogTitle>
                <DialogDescription className="leading-relaxed">{active.description}</DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-surface-muted p-4 text-sm">
                <div>
                  <dt className="text-muted">Price</dt>
                  <dd className="mt-0.5 font-semibold">{formatNpr(active.priceNpr)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Minimum order</dt>
                  <dd className="mt-0.5 font-semibold">{active.moq}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-muted">Pack</dt>
                  <dd className="mt-0.5">{active.unit}</dd>
                </div>
              </dl>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted">Quantity</span>
                <div className="flex items-center gap-1 rounded-full bg-surface-muted p-1">
                  <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="Less" onClick={() => setQty((n) => Math.max(1, n - 1))}>
                    <Minus />
                  </Button>
                  <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">{qty}</span>
                  <Button type="button" variant="ghost" size="icon" className="size-9" aria-label="More" onClick={() => setQty((n) => Math.min(99, n + 1))}>
                    <Plus />
                  </Button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="walnut"
                  onClick={() => {
                    addProductToCart(active, qty);
                    setActive(null);
                  }}
                >
                  <ShoppingBag />
                  Add to cart
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    addProductToCart(active, qty, true);
                    setActive(null);
                  }}
                >
                  Buy now
                </Button>
                {onOrderCommercialProduct && (
                  <Button type="button" variant="outline" onClick={() => onOrderCommercialProduct(active)}>
                    Pre-order form
                  </Button>
                )}
                <Button asChild variant="outline">
                  <a
                    href={buildCommercialOrderWhatsAppUrl({
                      shopName: active.shopName,
                      productName: active.name,
                      priceNpr: active.priceNpr,
                      unit: active.unit,
                      qty,
                    })}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ask on WhatsApp
                  </a>
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>

      <Dialog open={applyOpen} onOpenChange={setApplyOpen}>
        <DialogContent className="w-[min(30rem,calc(100vw-2rem))]">
          <DialogHeader>
            <DialogTitle className="text-xl font-semibold">Sell with us</DialogTitle>
            <DialogDescription>We reply on WhatsApp within a day.</DialogDescription>
          </DialogHeader>
          {applySent ? (
            <div className="grid gap-4 text-center">
              <p className="text-sm text-muted">Your application is ready. Send it on WhatsApp to finish.</p>
              <Button asChild>
                <a href={applySent} target="_blank" rel="noopener noreferrer">
                  Send on WhatsApp
                </a>
              </Button>
            </div>
          ) : (
            <form onSubmit={submitApplication} className="grid gap-4">
              <Field id="apply-shop" label="Shop name">
                <Input id="apply-shop" name="shop" required maxLength={80} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="apply-owner" label="Your name">
                  <Input id="apply-owner" name="owner" required maxLength={80} />
                </Field>
                <Field id="apply-phone" label="Phone">
                  <Input id="apply-phone" name="phone" type="tel" inputMode="tel" required maxLength={24} />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="apply-category" label="What you sell">
                  <select id="apply-category" name="category" className={selectClass} defaultValue="Commercial Pantry">
                    {CATEGORIES.filter((c) => c !== "all").map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field id="apply-plan" label="Plan">
                  <select id="apply-plan" className={selectClass} value={planId} onChange={(e) => setPlanId(e.target.value)}>
                    {SHOP_LISTING_PLANS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.price})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <Field id="apply-products" label="Products you want to list">
                <textarea id="apply-products" name="products" maxLength={200} className={textareaClass} />
              </Field>
              <label className="flex items-center gap-2.5 text-sm">
                <input type="checkbox" name="design" className="size-4 accent-[var(--color-accent)]" />
                I also want help from the design studio
              </label>
              <Button type="submit">Continue</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
