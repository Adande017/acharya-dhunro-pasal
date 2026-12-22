export const SHOP = {
  name: "Acharya Dhungro Pasal",
  product: "Corn Puff Pipes",
  tagline: "Pipe-shaped puffs from traditional maize.",
  city: "Bharatpur-15, Mangalpur",
  country: "Nepal",
  phoneTel: "+9779845044572",
  phoneDisplay: "+977 984-5044572",
  email: "roms7291@gmail.com",
  whatsapp: "9779845044572",
  payNetwork: "Global IME",
  payName: "Roman Acharya",
} as const;

export function asset(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = import.meta.env.BASE_URL || "/";
  const prefix = base.endsWith("/") ? base : `${base}/`;
  return `${prefix}${path.replace(/^\//, "")}`;
}

export const PACKS = [
  {
    id: "snack",
    name: "Snack bag",
    kicker: "Everyday",
    description:
      "A light bag for home and teatime. Crisp maize pipes, ready to share.",
    image: "product/closeup-bright.jpg",
    imageAlt: "Close-up of golden Corn Puff Pipes spilling from a bowl",
    suited: "Home, office, after-school",
  },
  {
    id: "party",
    name: "Party pack",
    kicker: "Gatherings",
    description:
      "A larger share for birthdays, puja, and gifting. Same handmade batch.",
    image: "product/basket-bright.jpg",
    imageAlt: "Woven basket filled with Corn Puff Pipes on a wooden table",
    suited: "Celebrations and gifting",
  },
  {
    id: "bulk",
    name: "Bulk order",
    kicker: "Wholesale",
    description:
      "Sacks for shops and events. Call to arrange pickup or delivery.",
    image: "product/bulk-bright.jpg",
    imageAlt: "Large sack of Corn Puff Pipes, bulk wholesale pack",
    suited: "Kirana, events, resale",
  },
  {
    id: "coffee",
    name: "Coffee",
    kicker: "Hot Brew",
    description:
      "Freshly roasted Nepali highland coffee beans and ground pack for warm mornings.",
    image: "product/coffee-pack.svg",
    imageAlt: "Steaming cup and roasted Nepali coffee pack",
    suited: "Morning brew, café & home",
  },
  {
    id: "chiya-patti",
    name: "Chiya Patti",
    kicker: "Tea Leaves",
    description:
      "Aromatic Ilam CTC and orthodox chiya patti for rich milk tea or black chiya.",
    image: "marketplace/tea-roasters.svg",
    imageAlt: "Fresh Ilam chiya patti tea leaves pack",
    suited: "Daily chiya, family & guests",
  },
  {
    id: "veg-momo",
    name: "Veg Momo",
    kicker: "Steamed Snacks",
    description:
      "Fresh handmade Veg Momo served hot with house-roasted tomato achar.",
    image: "product/veg-momo.svg",
    imageAlt: "Steaming plate of Veg Momo with red tomato achar",
    suited: "100% Veg Momo · Evening snack & tiffin",
  },
] as const;

export type PackId = string;

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function sanitizeInputDraft(value: string, max = 120): string {
  return value.replace(CONTROL_CHARS, "").slice(0, max);
}

export function sanitizeLine(value: string, max = 120): string {
  return value.replace(CONTROL_CHARS, "").replace(/\s+/g, " ").trim().slice(0, max);
}

export function createIdempotencyKey(): string {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === "function") {
    return c.randomUUID();
  }
  if (c && typeof c.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function clampQty(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(99, Math.max(1, Math.floor(n)));
}

export function buildWhatsAppUrl(input: {
  name: string;
  phone: string;
  pack: PackId;
  packName?: string;
  qty: number;
  note: string;
}): string {
  const pack = input.packName ?? PACKS.find((p) => p.id === input.pack)?.name ?? input.pack;
  const lines = [
    `Namaste, I would like to order ${SHOP.product} from ${SHOP.name}.`,
    `Name: ${sanitizeLine(input.name, 80) || "—"}`,
    `Phone: ${sanitizeLine(input.phone, 24) || "—"}`,
    `Pack: ${pack}`,
    `Quantity: ${clampQty(input.qty)}`,
  ];
  const note = sanitizeLine(input.note, 200);
  if (note) lines.push(`Note: ${note}`);
  return `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildMailtoUrl(input: {
  name: string;
  phone: string;
  pack: PackId;
  packName?: string;
  qty: number;
  note: string;
}): string {
  const pack = input.packName ?? PACKS.find((p) => p.id === input.pack)?.name ?? input.pack;
  const subject = `${SHOP.product} order — ${pack}`;
  const body = [
    `Namaste,`,
    ``,
    `I would like to order ${SHOP.product} from ${SHOP.name}.`,
    `Name: ${sanitizeLine(input.name, 80) || "—"}`,
    `Phone: ${sanitizeLine(input.phone, 24) || "—"}`,
    `Pack: ${pack}`,
    `Quantity: ${clampQty(input.qty)}`,
    sanitizeLine(input.note, 200) ? `Note: ${sanitizeLine(input.note, 200)}` : "",
  ]
    .filter((line, i, arr) => line !== "" || arr[i - 1] !== "")
    .join("\n");
  return `mailto:${SHOP.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const telHref = `tel:${SHOP.phoneTel}`;
export const mailHref = `mailto:${SHOP.email}`;
export const waHref = `https://wa.me/${SHOP.whatsapp}`;

export const APP_DOWNLOAD = {
  version: "v1.7",
  versionCode: 8,
  apkUrl:
    "https://github.com/Adande017/acharya-dhunro-pasal/releases/download/apk-latest/acharya-dhunro-pasal.apk",
  releasesUrl:
    "https://github.com/Adande017/acharya-dhunro-pasal/releases/tag/apk-latest",
  fileName: "acharya-dhunro-pasal-v1.7.apk",
} as const;
