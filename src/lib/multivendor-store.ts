import { useEffect, useState } from "react";
import {
  COMMERCIAL_PRODUCTS,
  formatNpr,
  PARTNER_SHOPS,
  type CommercialProduct,
  type PartnerShop,
  type PartnerShopCategory,
} from "./marketplace";
import { clampQty, sanitizeLine, SHOP } from "./shop";
import { supabase } from "./supabase";

export type VendorStockStatus = "in_stock" | "made_to_order" | "out_of_stock";

export interface VendorProfile {
  id: string;
  shopName: string;
  ownerName: string;
  phone: string;
  category: PartnerShopCategory;
  location: string;
  tagline: string;
  image: string;
  ownerEmail?: string;
  createdAt: string;
}

export interface VendorProduct extends CommercialProduct {
  isVendorPosted: true;
  vendorPhone: string;
  vendorLocation: string;
  stockStatus: VendorStockStatus;
  createdAt: string;
}

export interface PasalMembership {
  memberCode: string;
  fullName: string;
  phone: string;
  deliveryAddress: string;
  tier: "Pasal Member" | "Wholesale Member";
  userEmail?: string;
  joinedAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  shopId: string;
  shopName: string;
  priceNpr: number;
  unit: string;
  qty: number;
  image: string;
  itemNote?: string;
  isVendorPosted?: boolean;
}

export type CheckoutPaymentMethod = "cod" | "upfront_qr" | "esewa";

export interface PlacedMultiVendorOrder {
  orderCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  note: string;
  items: CartItem[];
  totalNpr: number;
  isMember: boolean;
  memberCode: string | null;
  paymentMethod: CheckoutPaymentMethod;
  paymentReference: string | null;
  paymentStatusLabel: string;
  verificationPin: string;
  verifiedAt: string;
  createdAt: string;
  whatsAppUrl: string;
}

interface StoreSnapshot {
  vendors: VendorProfile[];
  activeVendorId: string | null;
  vendorProducts: VendorProduct[];
  cart: CartItem[];
  membership: PasalMembership | null;
  recentOrders: PlacedMultiVendorOrder[];
  cartOpen: boolean;
  memberModalOpen: boolean;
  vendorModalOpen: boolean;
  toastMessage: string;
}

const STORAGE_KEYS = {
  vendors: "adp_mv_vendors_v1",
  activeVendor: "adp_mv_active_vendor_v1",
  products: "adp_mv_products_v1",
  cart: "adp_mv_cart_v1",
  membership: "adp_pasal_membership_v1",
  orders: "adp_mv_orders_v1",
} as const;

export const VENDOR_IMAGE_PRESETS: Array<{ label: string; value: string }> = [
  { label: "Golden Dhungro Basket", value: "product/basket-bright.jpg" },
  { label: "Crisp Snack Close-up", value: "product/closeup-bright.jpg" },
  { label: "Wholesale Bulk Sack", value: "product/bulk-bright.jpg" },
  { label: "Pantry & Nepali Spices", value: "marketplace/spices-commercial.svg" },
  { label: "Chiya & Tea Roasters", value: "marketplace/tea-roasters.svg" },
  { label: "Craft Pouches & Boxes", value: "marketplace/packaging-craft.svg" },
];

const DHUNGRO_PACK_PRICING: Record<string, { priceNpr: number; unit: string }> = {
  snack: { priceNpr: 180, unit: "Fresh Snack Bag (Everyday)" },
  party: { priceNpr: 450, unit: "Family & Gathering Party Pack" },
  bulk: { priceNpr: 2400, unit: "Wholesale Kirana / Event Sack" },
  coffee: { priceNpr: 320, unit: "250g Roasted Coffee Pack" },
  "chiya-patti": { priceNpr: 240, unit: "250g Ilam Chiya Patti" },
  "veg-momo": { priceNpr: 160, unit: "10 pcs Veg Momo + Achar" },
};

export function getDhungroPackPricing(productId: string, kicker?: string): { priceNpr: number; unit: string } {
  const known = DHUNGRO_PACK_PRICING[productId];
  if (known) return known;
  const k = (kicker || "").toLowerCase();
  if (k.includes("wholesale") || k.includes("bulk")) {
    return { priceNpr: 2400, unit: "Wholesale Sack" };
  }
  if (k.includes("gather") || k.includes("party")) {
    return { priceNpr: 450, unit: "Party Share Pack" };
  }
  return { priceNpr: 220, unit: "Fresh Handmade Pack" };
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function makeShortCode(prefix: string): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  const stamp = Date.now().toString(36).slice(-3).toUpperCase();
  return `${prefix}-${digits}${stamp}`;
}

type LooseTable = {
  upsert: (v: unknown) => PromiseLike<unknown>;
  insert: (v: unknown) => PromiseLike<unknown>;
};

/**
 * Best-effort background sync to Supabase. Tables come from the
 * 20261217000001 migration; if it isn't applied yet, the call fails quietly
 * and the local copy stays the source of truth.
 */
function syncToSupabase(
  table: "vendor_profiles" | "vendor_products" | "pasal_memberships" | "multivendor_orders",
  op: "upsert" | "insert",
  build: (userId: string | null) => Record<string, unknown> | null,
) {
  if (!supabase) return;
  const client = supabase;
  void (async () => {
    try {
      const { data } = await client.auth.getUser();
      const payload = build(data.user?.id ?? null);
      if (!payload) return;
      const tbl = (client as unknown as { from: (t: string) => LooseTable }).from(table);
      await Promise.resolve(op === "upsert" ? tbl.upsert(payload) : tbl.insert(payload));
    } catch {
      // Table not migrated yet or offline: keep local data
    }
  })();
}

let toastTimer: number | null = null;

let snapshot: StoreSnapshot = {
  vendors: readJson<VendorProfile[]>(STORAGE_KEYS.vendors, []),
  activeVendorId: readJson<string | null>(STORAGE_KEYS.activeVendor, null),
  vendorProducts: readJson<VendorProduct[]>(STORAGE_KEYS.products, []),
  cart: readJson<CartItem[]>(STORAGE_KEYS.cart, []),
  membership: readJson<PasalMembership | null>(STORAGE_KEYS.membership, null),
  recentOrders: readJson<PlacedMultiVendorOrder[]>(STORAGE_KEYS.orders, []),
  cartOpen: false,
  memberModalOpen: false,
  vendorModalOpen: false,
  toastMessage: "",
};

const listeners = new Set<() => void>();

function emit() {
  for (const fn of listeners) fn();
}

function updateSnapshot(patch: Partial<StoreSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  emit();
}

export function showStoreToast(message: string, durationMs = 3600) {
  if (toastTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(toastTimer);
  }
  updateSnapshot({ toastMessage: message });
  if (typeof window !== "undefined" && durationMs > 0) {
    toastTimer = window.setTimeout(() => {
      updateSnapshot({ toastMessage: "" });
    }, durationMs);
  }
}

export function dismissStoreToast() {
  if (toastTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(toastTimer);
  }
  updateSnapshot({ toastMessage: "" });
}

export function openCartDrawer(open = true) {
  updateSnapshot({ cartOpen: open });
}

export function openMemberModal(open = true) {
  updateSnapshot({ memberModalOpen: open });
}

export function openVendorModal(open = true) {
  updateSnapshot({ vendorModalOpen: open });
}

/* ---------------- Multi-Vendor Registration & Product Posting ---------------- */

export function registerVendorProfile(input: {
  shopName: string;
  ownerName: string;
  phone: string;
  category: PartnerShopCategory;
  location: string;
  tagline?: string;
  image?: string;
  ownerEmail?: string;
}): VendorProfile {
  const shopName = sanitizeLine(input.shopName, 80);
  const ownerName = sanitizeLine(input.ownerName, 80);
  const phone = sanitizeLine(input.phone, 24);
  const location = sanitizeLine(input.location, 80) || SHOP.city;
  const tagline =
    sanitizeLine(input.tagline || "", 140) ||
    `Independent partner seller in ${location} posting fresh items on ${SHOP.name}.`;

  if (shopName.length < 2) throw new Error("Please enter your shop or stall name.");
  if (ownerName.length < 2) throw new Error("Please enter the seller's full name.");
  if (phone.replace(/\D/g, "").length < 7) throw new Error("Please enter a valid contact phone number.");

  const slug = shopName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  const id = `vendor-${slug || "shop"}-${Date.now().toString(36).slice(-4)}`;

  const vendor: VendorProfile = {
    id,
    shopName,
    ownerName,
    phone,
    category: input.category,
    location,
    tagline,
    image: input.image || "product/basket-bright.jpg",
    ownerEmail: input.ownerEmail,
    createdAt: new Date().toISOString(),
  };

  const nextVendors = [vendor, ...snapshot.vendors];
  writeJson(STORAGE_KEYS.vendors, nextVendors);
  writeJson(STORAGE_KEYS.activeVendor, vendor.id);
  updateSnapshot({ vendors: nextVendors, activeVendorId: vendor.id });

  syncToSupabase("vendor_profiles", "upsert", (userId) =>
    userId
      ? {
          id: vendor.id,
          owner_user_id: userId,
          shop_name: vendor.shopName,
          owner_name: vendor.ownerName,
          phone: vendor.phone,
          category: vendor.category,
          location: vendor.location,
          tagline: vendor.tagline,
          image: vendor.image,
        }
      : null,
  );

  showStoreToast(`Vendor profile "${vendor.shopName}" created. You can post products right away.`);
  return vendor;
}

export function setActiveVendor(vendorId: string) {
  writeJson(STORAGE_KEYS.activeVendor, vendorId);
  updateSnapshot({ activeVendorId: vendorId });
}

export function postVendorProduct(input: {
  vendorId: string;
  name: string;
  category: PartnerShopCategory;
  priceNpr: number;
  unit: string;
  moq?: string;
  channel?: CommercialProduct["channel"];
  stockStatus?: VendorStockStatus;
  description: string;
  image?: string;
}): VendorProduct {
  const vendor = snapshot.vendors.find((v) => v.id === input.vendorId);
  if (!vendor) throw new Error("Select or register your vendor shop first.");

  const name = sanitizeLine(input.name, 100);
  const unit = sanitizeLine(input.unit, 80);
  const moq = sanitizeLine(input.moq || "1 unit", 40) || "1 unit";
  const description =
    sanitizeLine(input.description, 240) ||
    `Posted directly by ${vendor.shopName} (${vendor.location}).`;
  const priceNpr = Math.round(Number(input.priceNpr));

  if (name.length < 2) throw new Error("Please enter the product name.");
  if (!Number.isFinite(priceNpr) || priceNpr < 10) {
    throw new Error("Please enter a valid price in NPR (at least Rs. 10).");
  }
  if (unit.length < 2) throw new Error("Please specify the pack or unit size (e.g., 500g pack).");

  const image = sanitizeLine(input.image || vendor.image || "product/closeup-bright.jpg", 300);

  const product: VendorProduct = {
    id: `vp-${Date.now().toString(36)}-${Math.floor(100 + Math.random() * 900)}`,
    shopId: vendor.id,
    shopName: vendor.shopName,
    name,
    category: input.category,
    priceNpr,
    unit,
    moq,
    channel: input.channel || "Retail & B2B",
    description,
    highlights: [
      `Seller: ${vendor.shopName}`,
      `Dispatch: ${vendor.location}`,
      input.stockStatus === "made_to_order" ? "Fresh made-to-order" : "Ready in vendor stock",
    ],
    image,
    imageAlt: `${name} posted by ${vendor.shopName}`,
    isVendorPosted: true,
    vendorPhone: vendor.phone,
    vendorLocation: vendor.location,
    stockStatus: input.stockStatus || "in_stock",
    createdAt: new Date().toISOString(),
  };

  const nextProducts = [product, ...snapshot.vendorProducts];
  writeJson(STORAGE_KEYS.products, nextProducts);
  updateSnapshot({ vendorProducts: nextProducts });

  syncToSupabase("vendor_products", "upsert", (userId) =>
    userId
      ? {
          id: product.id,
          vendor_id: vendor.id,
          owner_user_id: userId,
          shop_name: vendor.shopName,
          name: product.name,
          category: product.category,
          price_npr: product.priceNpr,
          unit: product.unit,
          moq: product.moq,
          channel: product.channel,
          stock_status: product.stockStatus,
          description: product.description,
          image: product.image,
        }
      : null,
  );

  showStoreToast(`Published "${product.name}" (${formatNpr(product.priceNpr)}) to the Marketplace.`);
  return product;
}

export function toggleVendorProductStock(productId: string) {
  const nextProducts = snapshot.vendorProducts.map((item) => {
    if (item.id !== productId) return item;
    const nextStatus: VendorStockStatus =
      item.stockStatus === "in_stock"
        ? "made_to_order"
        : item.stockStatus === "made_to_order"
          ? "out_of_stock"
          : "in_stock";
    return { ...item, stockStatus: nextStatus };
  });
  writeJson(STORAGE_KEYS.products, nextProducts);
  updateSnapshot({ vendorProducts: nextProducts });
}

export function deleteVendorProduct(productId: string) {
  const nextProducts = snapshot.vendorProducts.filter((item) => item.id !== productId);
  const nextCart = snapshot.cart.filter((c) => c.productId !== productId);
  writeJson(STORAGE_KEYS.products, nextProducts);
  writeJson(STORAGE_KEYS.cart, nextCart);
  updateSnapshot({ vendorProducts: nextProducts, cart: nextCart });
  showStoreToast("Listing removed from Marketplace.");
}

export function getMergedPartnerShops(vendors: VendorProfile[]): PartnerShop[] {
  const dynamicShops: PartnerShop[] = vendors.map((v) => ({
    id: v.id,
    name: v.shopName,
    category: v.category,
    location: v.location,
    tagline: v.tagline,
    description: v.tagline,
    badge: "Community Vendor",
    fulfillment: `Direct vendor dispatch · ${v.location}`,
    minOrder: "1 unit",
    image: v.image,
  }));
  return [...dynamicShops, ...PARTNER_SHOPS];
}

export function getMergedMarketplaceProducts(
  vendorProducts: VendorProduct[],
): Array<CommercialProduct & { isVendorPosted?: boolean; stockStatus?: VendorStockStatus; vendorLocation?: string }> {
  const activeVendorItems = vendorProducts.filter((p) => p.stockStatus !== "out_of_stock");
  return [...activeVendorItems, ...COMMERCIAL_PRODUCTS];
}

/* ---------------- Pasal Membership System (Unlocks COD) ---------------- */

export function enrollPasalMember(input: {
  fullName: string;
  phone: string;
  deliveryAddress: string;
  tier?: PasalMembership["tier"];
  userEmail?: string;
}): PasalMembership {
  const fullName = sanitizeLine(input.fullName, 80);
  const phone = sanitizeLine(input.phone, 24);
  const deliveryAddress = sanitizeLine(input.deliveryAddress, 180);

  if (fullName.length < 2) throw new Error("Please enter your full name for your Member Card.");
  if (phone.replace(/\D/g, "").length < 7) {
    throw new Error("Please enter a valid 10-digit mobile number for delivery verification.");
  }
  if (deliveryAddress.length < 4) {
    throw new Error("Please enter your default delivery address or landmark.");
  }

  const membership: PasalMembership = {
    memberCode: makeShortCode("ADP-MEM"),
    fullName,
    phone,
    deliveryAddress,
    tier: input.tier || "Pasal Member",
    userEmail: input.userEmail,
    joinedAt: new Date().toISOString(),
  };

  writeJson(STORAGE_KEYS.membership, membership);
  updateSnapshot({ membership });

  syncToSupabase("pasal_memberships", "insert", (userId) =>
    userId
      ? {
          user_id: userId,
          member_code: membership.memberCode,
          full_name: membership.fullName,
          phone: membership.phone,
          delivery_address: membership.deliveryAddress,
          tier: membership.tier,
        }
      : null,
  );

  showStoreToast(`Welcome, ${membership.fullName}! Cash on Delivery is now unlocked (${membership.memberCode}).`);
  return membership;
}

export function clearPasalMembership() {
  if (typeof window !== "undefined") {
    localStorage.removeItem(STORAGE_KEYS.membership);
  }
  updateSnapshot({ membership: null });
  showStoreToast("Switched back to Non-Member guest mode (upfront payment required at checkout).");
}

/* ---------------- Multi-Vendor Shopping Cart ---------------- */

export function addToCart(item: {
  productId: string;
  name: string;
  shopId: string;
  shopName: string;
  priceNpr: number;
  unit: string;
  qty?: number;
  image: string;
  isVendorPosted?: boolean;
  openDrawerAfter?: boolean;
}) {
  const addQty = clampQty(item.qty ?? 1);
  const existingIdx = snapshot.cart.findIndex((c) => c.productId === item.productId);
  let nextCart: CartItem[];

  if (existingIdx >= 0) {
    nextCart = snapshot.cart.map((c, idx) =>
      idx === existingIdx ? { ...c, qty: clampQty(c.qty + addQty) } : c,
    );
  } else {
    nextCart = [
      ...snapshot.cart,
      {
        id: `ci-${item.productId}`,
        productId: item.productId,
        name: item.name,
        shopId: item.shopId,
        shopName: item.shopName,
        priceNpr: item.priceNpr,
        unit: item.unit,
        qty: addQty,
        image: item.image,
        isVendorPosted: item.isVendorPosted,
      },
    ];
  }

  writeJson(STORAGE_KEYS.cart, nextCart);
  updateSnapshot({
    cart: nextCart,
    cartOpen: item.openDrawerAfter ? true : snapshot.cartOpen,
  });

  if (!item.openDrawerAfter) {
    showStoreToast(`Added "${item.name}" × ${addQty} to cart.`);
  }
}

export function updateCartQty(productId: string, nextQty: number) {
  if (nextQty <= 0) {
    removeFromCart(productId);
    return;
  }
  const clamped = clampQty(nextQty);
  const nextCart = snapshot.cart.map((c) => (c.productId === productId ? { ...c, qty: clamped } : c));
  writeJson(STORAGE_KEYS.cart, nextCart);
  updateSnapshot({ cart: nextCart });
}

export function updateCartItemNote(productId: string, itemNote: string) {
  const clean = sanitizeLine(itemNote, 120);
  const nextCart = snapshot.cart.map((c) => (c.productId === productId ? { ...c, itemNote: clean } : c));
  writeJson(STORAGE_KEYS.cart, nextCart);
  updateSnapshot({ cart: nextCart });
}

export function removeFromCart(productId: string) {
  const nextCart = snapshot.cart.filter((c) => c.productId !== productId);
  writeJson(STORAGE_KEYS.cart, nextCart);
  updateSnapshot({ cart: nextCart });
}

export function clearCart() {
  writeJson(STORAGE_KEYS.cart, []);
  updateSnapshot({ cart: [] });
}

/* ---------------- Double-Verified Order Submission ---------------- */

export function submitDoubleVerifiedCartOrder(input: {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  note?: string;
  verifiedItemsCheck: boolean;
  verifiedAddressAndPinCheck: boolean;
  expectedPin: string;
  enteredPin: string;
  paymentMethod: CheckoutPaymentMethod;
  paymentReference?: string;
}): PlacedMultiVendorOrder {
  if (snapshot.cart.length === 0) {
    throw new Error("Your cart is empty. Add at least one item first.");
  }

  const customerName = sanitizeLine(input.customerName, 80);
  const customerEmail = sanitizeLine(input.customerEmail, 120);
  const customerPhone = sanitizeLine(input.customerPhone, 24);
  const deliveryAddress = sanitizeLine(input.deliveryAddress, 180);
  const note = sanitizeLine(input.note || "", 200);

  if (customerName.length < 2) throw new Error("Please enter your full name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    throw new Error("Please enter a valid email address to receive your order bill.");
  }
  if (customerPhone.replace(/\D/g, "").length < 7) {
    throw new Error("Please enter a valid contact phone number.");
  }
  if (deliveryAddress.length < 4) {
    throw new Error("Please enter your delivery address or landmark.");
  }

  // Enforce Mandatory Double Verification
  if (!input.verifiedItemsCheck || !input.verifiedAddressAndPinCheck) {
    throw new Error("Both double-verification checks must be confirmed before checkout.");
  }
  if (input.enteredPin.trim() !== input.expectedPin.trim()) {
    throw new Error("The 4-digit double-verification PIN does not match.");
  }

  const membership = snapshot.membership;
  const isMember = membership !== null;

  // Enforce Member COD vs. Non-Member Upfront Payment Policy
  if (input.paymentMethod === "cod" && !isMember) {
    throw new Error(
      "Cash on Delivery is available exclusively to Pasal Members. Non-members must complete upfront QR payment first or enroll as a Member.",
    );
  }

  const paymentRef = sanitizeLine(input.paymentReference || "", 60);
  if (input.paymentMethod === "upfront_qr" && paymentRef.length < 4) {
    throw new Error(
      "Please complete the Global IME QR payment first and enter your payment transaction / reference ID (at least 4 characters).",
    );
  }

  const totalNpr = snapshot.cart.reduce((sum, item) => sum + item.priceNpr * item.qty, 0);
  const orderCode = makeShortCode("ADP-ORD");
  const nowIso = new Date().toISOString();
  const paymentStatusLabel =
    input.paymentMethod === "cod"
      ? `Cash on Delivery (Verified Member ${membership?.memberCode})`
      : input.paymentMethod === "esewa"
        ? `eSewa Locked Gateway (Rs. ${totalNpr.toFixed(2)}${paymentRef ? ` · Ref: ${paymentRef}` : ""})`
        : `Upfront Paid via ${SHOP.payNetwork} QR (Ref: ${paymentRef})`;

  const itemLines = snapshot.cart.map(
    (c, idx) =>
      `${idx + 1}. ${c.name} [${c.shopName}] — ${c.qty} × ${formatNpr(c.priceNpr)} = ${formatNpr(c.priceNpr * c.qty)}${c.itemNote ? ` (${c.itemNote})` : ""}`,
  );

  const waLines = [
    `Namaste ${SHOP.name}, Double-Verified Multi-Vendor Cart Order:`,
    `Order ID: ${orderCode}`,
    `Customer: ${customerName} (${customerPhone})`,
    `Email (Bill): ${customerEmail}`,
    `Delivery Address: ${deliveryAddress}`,
    `Member Status: ${isMember ? `ACTIVE (${membership?.memberCode})` : "Non-Member (Pre-Paid Before Delivery)"}`,
    `Payment: ${paymentStatusLabel}`,
    `Double-Verified PIN: ${input.expectedPin} ✓`,
    `--- Items ---`,
    ...itemLines,
    `Total: ${formatNpr(totalNpr)}`,
  ];
  if (note) waLines.push(`Note: ${note}`);

  const order: PlacedMultiVendorOrder = {
    orderCode,
    customerName,
    customerEmail,
    customerPhone,
    deliveryAddress,
    note,
    items: [...snapshot.cart],
    totalNpr,
    isMember,
    memberCode: membership?.memberCode ?? null,
    paymentMethod: input.paymentMethod,
    paymentReference: paymentRef || null,
    paymentStatusLabel,
    verificationPin: input.expectedPin,
    verifiedAt: nowIso,
    createdAt: nowIso,
    whatsAppUrl: `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(waLines.join("\n"))}`,
  };

  const nextOrders = [order, ...snapshot.recentOrders].slice(0, 25);
  writeJson(STORAGE_KEYS.orders, nextOrders);
  writeJson(STORAGE_KEYS.cart, []);
  updateSnapshot({ recentOrders: nextOrders, cart: [] });

  syncToSupabase("multivendor_orders", "insert", (userId) => ({
          order_code: order.orderCode,
          user_id: userId,
          member_code: order.memberCode,
          is_member: order.isMember,
          customer_name: order.customerName,
          customer_phone: order.customerPhone,
          delivery_address: order.deliveryAddress,
          note: order.note,
          items: order.items,
          total_npr: order.totalNpr,
          double_verified: true,
          verification_pin: order.verificationPin,
          verified_at: order.verifiedAt,
          payment_method: order.paymentMethod,
          payment_reference: order.paymentReference,
          payment_status:
            order.paymentMethod === "cod" ? "cod_member_approved" : "upfront_paid_pending_verify",
  }));

  return order;
}

export function useMultiVendorStore() {
  const [state, setState] = useState<StoreSnapshot>(snapshot);

  useEffect(() => {
    const sync = () => setState(snapshot);
    listeners.add(sync);
    return () => {
      listeners.delete(sync);
    };
  }, []);

  const cartCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const cartTotalNpr = state.cart.reduce((sum, item) => sum + item.priceNpr * item.qty, 0);
  const activeVendor =
    state.vendors.find((v) => v.id === state.activeVendorId) ?? state.vendors[0] ?? null;

  return {
    ...state,
    cartCount,
    cartTotalNpr,
    activeVendor,
    isMember: state.membership !== null,
  };
}
