import { useState, type FormEvent } from "react";
import { Eye, PackagePlus, Store, Trash2 } from "lucide-react";
import { CartButton } from "@/components/commerce-overlay";
import { Field, PageChrome, SectionHeading, selectClass, textareaClass } from "@/components/marketplace-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatNpr, type PartnerShopCategory } from "@/lib/marketplace";
import {
  deleteVendorProduct,
  postVendorProduct,
  registerVendorProfile,
  setActiveVendor,
  toggleVendorProductStock,
  useMultiVendorStore,
  VENDOR_IMAGE_PRESETS,
  type VendorStockStatus,
} from "@/lib/multivendor-store";
import { asset, SHOP } from "@/lib/shop";
import { cn } from "@/lib/utils";

const CATEGORIES: PartnerShopCategory[] = [
  "Snacks & Wholesale",
  "Commercial Pantry",
  "Beverages & Chiya",
  "Packaging & Retail",
  "Corporate Gifting",
];

const STOCK_LABEL: Record<VendorStockStatus, string> = {
  in_stock: "In stock",
  made_to_order: "Made to order",
  out_of_stock: "Hidden · out of stock",
};

export function VendorPortalPage({
  onHome,
  onMarketplace,
}: {
  onHome: () => void;
  onMarketplace: () => void;
}) {
  const store = useMultiVendorStore();
  const vendor = store.activeVendor;
  const [registerError, setRegisterError] = useState("");
  const [postError, setPostError] = useState("");
  const [image, setImage] = useState(VENDOR_IMAGE_PRESETS[0].value);
  const [showRegister, setShowRegister] = useState(false);

  const myProducts = vendor ? store.vendorProducts.filter((p) => p.shopId === vendor.id) : [];

  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRegisterError("");
    const data = new FormData(event.currentTarget);
    try {
      registerVendorProfile({
        shopName: String(data.get("shopName") ?? ""),
        ownerName: String(data.get("ownerName") ?? ""),
        phone: String(data.get("phone") ?? ""),
        category: (String(data.get("category")) as PartnerShopCategory) || "Snacks & Wholesale",
        location: String(data.get("location") ?? ""),
        tagline: String(data.get("tagline") ?? ""),
        image: String(data.get("image") ?? VENDOR_IMAGE_PRESETS[0].value),
      });
      setShowRegister(false);
      event.currentTarget.reset();
    } catch (err) {
      setRegisterError(err instanceof Error ? err.message : "Could not create the shop.");
    }
  }

  function post(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!vendor) return;
    setPostError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      postVendorProduct({
        vendorId: vendor.id,
        name: String(data.get("name") ?? ""),
        category: (String(data.get("category")) as PartnerShopCategory) || vendor.category,
        priceNpr: Number(data.get("price") ?? 0),
        unit: String(data.get("unit") ?? ""),
        moq: String(data.get("moq") ?? ""),
        stockStatus: (String(data.get("stock")) as VendorStockStatus) || "in_stock",
        description: String(data.get("description") ?? ""),
        image,
      });
      form.reset();
    } catch (err) {
      setPostError(err instanceof Error ? err.message : "Could not post the product.");
    }
  }

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <PageChrome
        title="Seller Portal"
        onHome={onHome}
        links={[
          { label: "Marketplace", onClick: onMarketplace },
          { label: "Seller Portal", onClick: () => window.scrollTo(0, 0), active: true },
        ]}
        action={<CartButton />}
      />

      <main>
        <section className="mx-auto max-w-4xl px-4 pt-16 pb-10 text-center sm:px-6 sm:pt-20">
          <h1 className="apple-display font-medium text-fg">Sell your products on {SHOP.name}.</h1>
          <p className="mx-auto mt-5 max-w-xl text-[1.05rem] leading-relaxed text-muted">
            Open your own shop, post products with your price, and customers add them to their cart
            next to Dhungro. We handle checkout and delivery inside Chitwan.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-24 sm:px-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          {/* Left: Shop profile */}
          <div className="grid content-start gap-5">
            {store.vendors.length > 0 && !showRegister ? (
              <div className="apple-card overflow-hidden">
                <div className="aspect-[16/7] overflow-hidden bg-surface-muted">
                  {vendor && (
                    <img src={asset(vendor.image)} alt="" className="apple-card-media size-full object-cover" />
                  )}
                </div>
                <div className="grid gap-4 p-6">
                  <div>
                    <p className="text-[0.75rem] font-semibold tracking-[0.1em] text-[var(--color-primary-text)] uppercase">
                      Your shop
                    </p>
                    <h2 className="mt-1 text-xl font-semibold tracking-[-0.01em]">{vendor?.shopName}</h2>
                    <p className="mt-1 text-sm text-muted">
                      {vendor?.ownerName} · {vendor?.phone} · {vendor?.location}
                    </p>
                    <p className="mt-2 text-sm text-muted">{vendor?.tagline}</p>
                  </div>
                  {store.vendors.length > 1 && (
                    <Field id="vp-switch" label="Switch shop">
                      <select
                        id="vp-switch"
                        className={selectClass}
                        value={vendor?.id}
                        onChange={(e) => setActiveVendor(e.target.value)}
                      >
                        {store.vendors.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.shopName}
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={onMarketplace}>
                      <Eye />
                      See it in Marketplace
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setShowRegister(true)}>
                      <Store />
                      Add another shop
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={register} className="apple-card grid gap-4 p-6">
                <div>
                  <h2 className="text-xl font-semibold tracking-[-0.01em]">Open your shop</h2>
                  <p className="mt-1 text-sm text-muted">Takes a minute. You can post right after.</p>
                </div>
                <Field id="vr-shop" label="Shop or brand name">
                  <Input id="vr-shop" name="shopName" required maxLength={80} />
                </Field>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="vr-owner" label="Your name">
                    <Input id="vr-owner" name="ownerName" required maxLength={80} />
                  </Field>
                  <Field id="vr-phone" label="Phone">
                    <Input id="vr-phone" name="phone" type="tel" inputMode="tel" required maxLength={24} />
                  </Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field id="vr-cat" label="What you sell">
                    <select id="vr-cat" name="category" className={selectClass} defaultValue="Snacks & Wholesale">
                      {CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field id="vr-loc" label="Location">
                    <Input id="vr-loc" name="location" placeholder="Bharatpur, Chitwan" maxLength={80} />
                  </Field>
                </div>
                <Field id="vr-tag" label="One line about your shop (optional)">
                  <Input id="vr-tag" name="tagline" maxLength={140} />
                </Field>
                <Field id="vr-img" label="Cover photo">
                  <select id="vr-img" name="image" className={selectClass} defaultValue={VENDOR_IMAGE_PRESETS[0].value}>
                    {VENDOR_IMAGE_PRESETS.map((p) => (
                      <option key={p.value} value={p.value}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Field>
                {registerError && <p className="text-sm text-red-700" role="alert">{registerError}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" variant="walnut">
                    Create shop
                  </Button>
                  {store.vendors.length > 0 && (
                    <Button type="button" variant="ghost" onClick={() => setShowRegister(false)}>
                      Cancel
                    </Button>
                  )}
                </div>
              </form>
            )}
          </div>

          {/* Right: Post product + listings */}
          <div className="grid content-start gap-6">
            <form
              onSubmit={post}
              className={cn("apple-card grid gap-4 p-6", !vendor && "pointer-events-none opacity-50")}
              aria-disabled={!vendor}
            >
              <div className="flex items-center gap-2">
                <PackagePlus className="size-5 text-[var(--color-primary-text)]" />
                <h2 className="text-xl font-semibold tracking-[-0.01em]">Post a product</h2>
              </div>
              {!vendor && <p className="text-sm text-muted">Create your shop first.</p>}
              <Field id="pp-name" label="Product name">
                <Input id="pp-name" name="name" required maxLength={100} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field id="pp-price" label="Price (Rs.)">
                  <Input id="pp-price" name="price" type="number" inputMode="numeric" min={10} step={1} required />
                </Field>
                <Field id="pp-unit" label="Pack / unit">
                  <Input id="pp-unit" name="unit" placeholder="500g pack" required maxLength={80} />
                </Field>
                <Field id="pp-moq" label="Minimum order">
                  <Input id="pp-moq" name="moq" placeholder="1 pack" maxLength={40} />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="pp-cat" label="Category">
                  <select id="pp-cat" name="category" className={selectClass} defaultValue={vendor?.category}>
                    {CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </Field>
                <Field id="pp-stock" label="Availability">
                  <select id="pp-stock" name="stock" className={selectClass} defaultValue="in_stock">
                    <option value="in_stock">In stock</option>
                    <option value="made_to_order">Made to order</option>
                  </select>
                </Field>
              </div>
              <Field id="pp-desc" label="Description">
                <textarea id="pp-desc" name="description" maxLength={240} className={textareaClass} />
              </Field>
              <div className="grid gap-1.5">
                <span className="text-[0.8125rem] text-muted">Photo</span>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {VENDOR_IMAGE_PRESETS.map((p) => (
                    <button
                      key={p.value}
                      type="button"
                      onClick={() => setImage(p.value)}
                      aria-pressed={image === p.value}
                      aria-label={p.label}
                      className={cn(
                        "overflow-hidden rounded-xl bg-surface-muted",
                        image === p.value ? "ring-2 ring-fg" : "opacity-80 hover:opacity-100",
                      )}
                    >
                      <img src={asset(p.value)} alt="" className="aspect-square w-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
              {postError && <p className="text-sm text-red-700" role="alert">{postError}</p>}
              <Button type="submit" variant="walnut" disabled={!vendor}>
                Publish to Marketplace
              </Button>
            </form>

            <div>
              <SectionHeading
                title="Your listings"
                sub={myProducts.length ? `${myProducts.length} posted` : "Nothing posted yet."}
              />
              <ul className="grid gap-3">
                {myProducts.map((p) => (
                  <li key={p.id} className="apple-card flex items-center gap-4 p-3">
                    <img src={asset(p.image)} alt="" className="size-16 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{p.name}</p>
                      <p className="truncate text-[0.8125rem] text-muted">
                        {formatNpr(p.priceNpr)} · {p.unit}
                      </p>
                      <button
                        type="button"
                        onClick={() => toggleVendorProductStock(p.id)}
                        className={cn(
                          "mt-1 rounded-full px-2.5 py-0.5 text-[0.7rem] font-semibold",
                          p.stockStatus === "out_of_stock"
                            ? "bg-surface-muted text-subtle"
                            : "bg-accent/15 text-fg",
                        )}
                        title="Tap to change availability"
                      >
                        {STOCK_LABEL[p.stockStatus]}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteVendorProduct(p.id)}
                      aria-label={`Delete ${p.name}`}
                      className="rounded-full p-2 text-subtle hover:bg-surface-muted hover:text-fg"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
