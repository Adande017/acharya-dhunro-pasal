import { ArrowLeft, ArrowUpRight, Palette, ShoppingBag, Store } from "lucide-react";
import { useState } from "react";
import { AvailabilityBadge } from "@/components/availability-badge";
import { CartButton } from "@/components/commerce-overlay";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatNpr } from "@/lib/marketplace";
import { addToCart, getDhungroPackPricing } from "@/lib/multivendor-store";
import { asset, SHOP, telHref, type PackId } from "@/lib/shop";
import { useInventoryAvailability } from "@/lib/use-inventory-availability";
import { useProductCatalog } from "@/lib/use-product-catalog";

export function ProductsPage({
  onHome,
  onOrder,
  onMarketplace,
  onDesignStudio,
}: {
  onHome: () => void;
  onOrder: (pack: PackId) => void;
  onMarketplace?: () => void;
  onDesignStudio?: () => void;
}) {
  const [productFilter, setProductFilter] = useState<"all" | PackId>("all");
  const [productSearch, setProductSearch] = useState("");
  const { availability, loading, error } = useInventoryAvailability();
  const { products, error: catalogError } = useProductCatalog();
  const productFilters = [
    { id: "all", label: "All products" },
    ...Array.from(new Set(products.map((product) => product.kicker).filter(Boolean))).map((kicker) => ({
      id: kicker,
      label: kicker,
    })),
  ];
  const activeFilter = productFilters.some((filter) => filter.id === productFilter)
    ? productFilter
    : "all";
  const search = productSearch.trim().toLocaleLowerCase();
  const visiblePacks = products.filter((item) => {
    const matchesFilter = activeFilter === "all" || item.kicker === activeFilter;
    const matchesSearch =
      !search ||
      `${item.name} ${item.kicker} ${item.description} ${item.suited}`
        .toLocaleLowerCase()
        .includes(search);
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <header className="apple-chrome sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <button
            type="button"
            onClick={onHome}
            className="flex min-w-0 items-center gap-2.5 text-left"
          >
            <img
              src={asset("brand/acharya-dhunro-pasal-logo.png")}
              alt=""
              width={36}
              height={36}
              className="media size-8 shrink-0 rounded-full object-cover sm:size-9"
            />
            <span className="truncate font-display text-[1.02rem] font-medium tracking-[-0.02em] sm:text-lg">
              {SHOP.name}
            </span>
          </button>
          <div className="flex items-center gap-2">
            <CartButton />
            <Button type="button" variant="ghost" size="sm" onClick={onHome}>
              <ArrowLeft />
              Home
            </Button>
            <Button asChild variant="walnut" size="sm" className="hidden sm:inline-flex">
              <a href={telHref}>
                Call to order
                <ArrowUpRight />
              </a>
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        <section className="px-4 py-12 sm:px-6 sm:py-16">
          <div className="mx-auto max-w-6xl">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">
                  Product library
                </p>
                <h1 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">
                  Find your perfect pack.
                </h1>
                <p className="mt-3 max-w-xl text-muted">
                  Browse every product in one place. Choose a pack and we’ll help you complete
                  your order.
                </p>
              </div>
              <div className="w-full lg:max-w-xs">
                <Label htmlFor="product-search" className="sr-only">
                  Search products
                </Label>
                <Input
                  id="product-search"
                  type="search"
                  value={productSearch}
                  onChange={(event) => setProductSearch(event.target.value)}
                  placeholder="Search products…"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="mt-7 flex flex-wrap gap-2" role="group" aria-label="Filter products">
              {productFilters.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  aria-pressed={activeFilter === filter.id}
                  onClick={() => setProductFilter(filter.id)}
                  className={`rounded-full border px-4 py-2 text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-180 ${
                    activeFilter === filter.id
                      ? "border-accent bg-accent text-accent-foreground shadow-[var(--shadow-border)]"
                      : "border-border bg-surface/90 text-muted hover:-translate-y-0.5 hover:bg-surface hover:text-fg"
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-4">
              <p className="text-sm text-muted" aria-live="polite">
                {visiblePacks.length} {visiblePacks.length === 1 ? "product" : "products"}
              </p>
              {(activeFilter !== "all" || search) && (
                <button
                  type="button"
                  onClick={() => {
                    setProductFilter("all");
                    setProductSearch("");
                  }}
                  className="text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>

            {error && (
              <p className="mt-3 rounded-xl border border-border bg-surface/90 px-4 py-3 text-sm text-muted" role="status">
                {error}
              </p>
            )}
            {catalogError && (
              <p className="mt-3 rounded-xl border border-border bg-surface/90 px-4 py-3 text-sm text-muted" role="status">
                {catalogError}
              </p>
            )}

            {visiblePacks.length > 0 ? (
              <div className="mt-5 grid gap-5 md:grid-cols-2">
                {visiblePacks.map((item) => (
                  <article
                    key={item.product_id}
                    className="apple-card flex items-start gap-4 p-4 sm:gap-5 sm:p-5"
                  >
                    <img
                      src={asset(item.image)}
                      alt={item.image_alt}
                      width={112}
                      height={112}
                      loading="lazy"
                      decoding="async"
                      className="apple-card-media size-20 shrink-0 rounded-2xl object-cover sm:size-24"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium tracking-[0.14em] text-muted uppercase">
                        {item.kicker}
                      </p>
                      <h2 className="mt-1 font-display text-xl font-medium tracking-tight sm:text-2xl">
                        {item.name}
                      </h2>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{item.description}</p>
                      <p className="mt-2 text-xs text-subtle">{item.suited}</p>
                      <AvailabilityBadge
                        status={availability[item.product_id]}
                        loading={loading}
                        error={error}
                      />
                      {availability[item.product_id] === "unavailable" && (
                        <p className="mt-2 text-xs text-muted">
                          You can still ask us when this pack will be available.
                        </p>
                      )}
                      {(() => {
                        const packPricing = getDhungroPackPricing(item.product_id, item.kicker);
                        return (
                          <>
                            <p className="mt-2 text-sm font-semibold text-fg">
                              {formatNpr(packPricing.priceNpr)}{" "}
                              <span className="text-xs font-normal text-muted">· {packPricing.unit}</span>
                            </p>
                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                variant="walnut"
                                size="sm"
                                disabled={availability[item.product_id] === "unavailable"}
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
                                <ShoppingBag />
                                Add to Cart
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => onOrder(item.product_id)}
                              >
                                {availability[item.product_id] === "unavailable"
                                  ? "Ask about this pack"
                                  : "Pre-order form"}
                                <ArrowUpRight />
                              </Button>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="mt-4 rounded-3xl bg-surface/90 p-8 text-center shadow-[var(--shadow-border)]">
                <p className="font-display text-xl font-medium">No products match that search.</p>
                <p className="mt-2 text-sm text-muted">Try another name or clear the filters.</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-5"
                  onClick={() => {
                    setProductFilter("all");
                    setProductSearch("");
                  }}
                >
                  Show all products
                </Button>
              </div>
            )}

            {(onMarketplace || onDesignStudio) && (
              <div className="mt-10 grid gap-4 md:grid-cols-2">
                {onMarketplace && (
                  <div className="flex flex-col justify-between rounded-3xl bg-surface/95 p-6 shadow-[var(--shadow-border)]">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-primary uppercase">
                        <Store className="size-3.5" />
                        Partner Shops Marketplace
                      </p>
                      <h2 className="mt-2 font-display text-2xl font-medium">
                        Shop commercial products from other Kathmandu shops.
                      </h2>
                      <p className="mt-2 text-sm text-muted">
                        Browse wholesale spice cases, Ilam tea tins, retail kraft packaging, or open
                        your own shop inside Dhungro Pasal.
                      </p>
                    </div>
                    <Button type="button" className="mt-5 w-fit" onClick={onMarketplace}>
                      <Store />
                      Open Partner Shops
                      <ArrowUpRight />
                    </Button>
                  </div>
                )}
                {onDesignStudio && (
                  <div className="flex flex-col justify-between rounded-3xl bg-accent p-6 text-accent-foreground shadow-sm">
                    <div>
                      <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.14em] text-amber-200 uppercase">
                        <Palette className="size-3.5" />
                        Pasal Design Studio
                      </p>
                      <h2 className="mt-2 font-display text-2xl font-medium">
                        Need packaging or storefront design for your shop?
                      </h2>
                      <p className="mt-2 text-sm text-accent-foreground/80">
                        Work with our in-house designer team on pouch die-lines, bright studio
                        photos, and commercial launch kits.
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={onDesignStudio}
                      className="mt-5 w-fit bg-amber-300 text-accent hover:bg-amber-200"
                    >
                      <Palette />
                      Meet Designer Team
                      <ArrowUpRight />
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border bg-accent text-accent-foreground">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm sm:px-6 sm:py-10">
          <p className="font-display text-lg font-medium">{SHOP.name}</p>
          <p className="text-accent-foreground/70">
            {SHOP.product} · traditional maize · {SHOP.city}
          </p>
        </div>
      </footer>
    </div>
  );
}
