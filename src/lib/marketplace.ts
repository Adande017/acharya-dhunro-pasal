import { sanitizeLine, SHOP } from "./shop";

export type PartnerShopCategory =
  | "Snacks & Wholesale"
  | "Commercial Pantry"
  | "Beverages & Chiya"
  | "Packaging & Retail"
  | "Corporate Gifting";

export type PartnerShop = {
  id: string;
  name: string;
  category: PartnerShopCategory;
  location: string;
  tagline: string;
  description: string;
  badge: string;
  fulfillment: string;
  minOrder: string;
  image: string;
  flagship?: boolean;
};

export type CommercialProduct = {
  id: string;
  shopId: string;
  shopName: string;
  name: string;
  category: PartnerShopCategory;
  priceNpr: number;
  unit: string;
  moq: string;
  channel: "Wholesale" | "Retail & B2B" | "Commercial" | "Custom Print" | "Signature";
  description: string;
  highlights: string[];
  image: string;
  imageAlt: string;
};

export type ShopListingPlan = {
  id: string;
  name: string;
  price: string;
  cadence: string;
  tagline: string;
  popular?: boolean;
  features: string[];
};

export type DesignerMember = {
  id: string;
  name: string;
  initials: string;
  role: string;
  experience: string;
  specialty: string;
  bio: string;
  deliverables: string[];
  accentClass: string;
  availability: string;
};

export type DesignPackage = {
  id: string;
  name: string;
  price: string;
  turnaround: string;
  summary: string;
  popular?: boolean;
  deliverables: string[];
};

export const PARTNER_SHOPS: PartnerShop[] = [
  {
    id: "acharya-dhunro-pasal",
    name: "Acharya Dhungro Pasal",
    category: "Snacks & Wholesale",
    location: "Kathmandu, Nepal",
    tagline: "Flagship handmade Corn Puff Pipes & wholesale kirana counter bundles.",
    description:
      "Our founding small-batch maize snack maker — now powering wholesale retail counter kits and multi-shop festival hampers across the valley.",
    badge: "Flagship Shop",
    fulfillment: "Same-day Kathmandu pickup & valley delivery",
    minOrder: "1 pack retail · 1 bundle wholesale",
    image: "product/basket-bright.jpg",
    flagship: true,
  },
  {
    id: "himalayan-pantry",
    name: "Himalayan Pantry & Spices",
    category: "Commercial Pantry",
    location: "Ason, Kathmandu",
    tagline: "Stone-ground Nepali masalas, Timur pepper & dry goods for shops and kitchens.",
    description:
      "Commercial-grade sealed spice jars and retail pouches packed for kirana shelves, restaurants, and export gifting.",
    badge: "Verified Partner",
    fulfillment: "24 hr valley wholesale dispatch",
    minOrder: "1 carton (24 jars) or 2 retail combos",
    image: "marketplace/spices-commercial.svg",
  },
  {
    id: "kathmandu-roasters",
    name: "Kathmandu Roasters & Chiya House",
    category: "Beverages & Chiya",
    location: "Jhamsikhel, Lalitpur",
    tagline: "Ilam Orthodox leaf tins & commercial café masala chiya blends.",
    description:
      "Direct-from-garden eastern Nepal tea tins and high-yield commercial tea/coffee bags built for cafes, offices, and specialty grocers.",
    badge: "Verified Partner",
    fulfillment: "Next-day Kathmandu & Lalitpur delivery",
    minOrder: "1 brass tin or 2 kg café bag",
    image: "marketplace/tea-roasters.svg",
  },
  {
    id: "patan-packaging",
    name: "Patan Craft & Packaging Co.",
    category: "Packaging & Retail",
    location: "Patan Industrial Estate",
    tagline: "Food-grade kraft pouches, retail display cartons & commercial shop supplies.",
    description:
      "Everything a local shop needs to look shelf-ready — zip-lock stand-up pouches, corrugated cartons, and custom print runs designed with our studio.",
    badge: "B2B Supplier",
    fulfillment: "2–3 day custom print & bulk delivery",
    minOrder: "1 bundle (250 pouches) or 50 cartons",
    image: "marketplace/packaging-craft.svg",
  },
];

export const COMMERCIAL_PRODUCTS: CommercialProduct[] = [
  {
    id: "comm-dhunro-counter",
    shopId: "acharya-dhunro-pasal",
    shopName: "Acharya Dhungro Pasal",
    name: "Dhungro Commercial Counter Bundle",
    category: "Snacks & Wholesale",
    priceNpr: 4800,
    unit: "40 Snack Bags + Counter Display",
    moq: "1 bundle",
    channel: "Wholesale",
    description:
      "Ready-to-sell retail display kit stocked with 40 crisp Corn Puff Pipe bags for kirana stores, canteens, and cafes.",
    highlights: ["High-margin retail pack", "Printed tabletop display box", "Fresh Kathmandu batch"],
    image: "product/bulk-bright.jpg",
    imageAlt: "Wholesale commercial bundle of Acharya Dhungro Pasal Corn Puff Pipes",
  },
  {
    id: "comm-timur-case",
    shopId: "himalayan-pantry",
    shopName: "Himalayan Pantry & Spices",
    name: "Timur & Himalayan Masala Retail Case",
    category: "Commercial Pantry",
    priceNpr: 3600,
    unit: "Carton of 24 × 100g sealed jars",
    moq: "1 carton",
    channel: "Wholesale",
    description:
      "Aromatic mountain Timur pepper and house garam masala packed in tamper-evident retail jars ready for supermarket shelves.",
    highlights: ["24-jar wholesale case", "12-month sealed freshness", "Barcode-ready labels"],
    image: "marketplace/spices-commercial.svg",
    imageAlt: "Commercial Nepali spice jars and kraft pouches on a wooden shelf",
  },
  {
    id: "comm-ilam-tin",
    shopId: "kathmandu-roasters",
    shopName: "Kathmandu Roasters & Chiya House",
    name: "Ilam First-Flush Orthodox Tea Tin",
    category: "Beverages & Chiya",
    priceNpr: 1450,
    unit: "250g gold-lined retail tin",
    moq: "2 tins",
    channel: "Signature",
    description:
      "Single-origin Ilam leaf tea in reusable keepsake brass-finish tins — pairs naturally with warm teatime Dhungro.",
    highlights: ["Single-estate Ilam harvest", "Gift-ready metal tin", "Retail & corporate orders"],
    image: "marketplace/tea-roasters.svg",
    imageAlt: "Premium Ilam orthodox tea tin and ceramic cups on a sunlit wooden table",
  },
  {
    id: "comm-cafe-chiya",
    shopId: "kathmandu-roasters",
    shopName: "Kathmandu Roasters & Chiya House",
    name: "Café Masala Chiya Commercial Bag",
    category: "Beverages & Chiya",
    priceNpr: 4200,
    unit: "2 kg commercial café blend",
    moq: "1 bag",
    channel: "Commercial",
    description:
      "Strong CTC and whole-spice masala chiya formulated for tea shops, bakeries, offices, and event caterers (~400 cups per bag).",
    highlights: ["Yields ~400 cups", "Real cardamom & clove", "Moisture-locked kraft sack"],
    image: "marketplace/tea-roasters.svg",
    imageAlt: "Commercial masala chiya blend and teaware display",
  },
  {
    id: "comm-kraft-pouches",
    shopId: "patan-packaging",
    shopName: "Patan Craft & Packaging Co.",
    name: "Food-Grade Kraft Stand-Up Pouches",
    category: "Packaging & Retail",
    priceNpr: 2800,
    unit: "Pack of 250 zip-lock pouches",
    moq: "1 pack",
    channel: "Commercial",
    description:
      "Heat-sealable, grease-resistant kraft food pouches with clear front windows for snacks, spices, dry fruits, and tea brands.",
    highlights: ["Food-safe inner lining", "Resealable zip lock", "Fits Pasal Design Studio labels"],
    image: "marketplace/packaging-craft.svg",
    imageAlt: "Eco-friendly kraft stand-up food pouches and commercial packaging boxes",
  },
  {
    id: "comm-display-cartons",
    shopId: "patan-packaging",
    shopName: "Patan Craft & Packaging Co.",
    name: "Custom Branded Retail Display Cartons",
    category: "Packaging & Retail",
    priceNpr: 5500,
    unit: "50 die-cut counter boxes",
    moq: "50 boxes",
    channel: "Custom Print",
    description:
      "Sturdy corrugated retail display boxes printed with your shop logo and colors — engineered alongside our in-house designer team.",
    highlights: ["Includes dieline prep", "Matte terracotta or kraft finish", "Flat-packed for easy storage"],
    image: "marketplace/packaging-craft.svg",
    imageAlt: "Corrugated custom retail display boxes in packaging studio",
  },
  {
    id: "comm-festival-hamper",
    shopId: "acharya-dhunro-pasal",
    shopName: "Acharya Dhungro Pasal",
    name: "Kathmandu Pasal Corporate Gift Hamper",
    category: "Corporate Gifting",
    priceNpr: 2200,
    unit: "Multi-shop curated gift box",
    moq: "5 boxes",
    channel: "Retail & B2B",
    description:
      "Combines Acharya Dhungro Party Pack, Ilam Orthodox Tea Tin, and Himalayan Masala jar in a custom sleeve for offices & festivals.",
    highlights: ["3 partner shops in one box", "Custom company sleeve option", "Ideal for Dashain & Tihar"],
    image: "product/basket-bright.jpg",
    imageAlt: "Curated multi-shop Nepali snack and gift basket",
  },
  {
    id: "comm-haldi-combo",
    shopId: "himalayan-pantry",
    shopName: "Himalayan Pantry & Spices",
    name: "Organic Haldi & Dry Gundruk Value Case",
    category: "Commercial Pantry",
    priceNpr: 2950,
    unit: "12 × 250g retail pouches",
    moq: "1 case",
    channel: "Retail & B2B",
    description:
      "Fast-moving local pantry staples packaged cleanly for modern marts, organic stores, and neighborhood pasal counters.",
    highlights: ["High repeat demand", "Clean kraft window pouch", "Ready for immediate shelving"],
    image: "marketplace/spices-commercial.svg",
    imageAlt: "Nepali turmeric and traditional dry pantry retail pouches",
  },
];

export const SHOP_LISTING_PLANS: ShopListingPlan[] = [
  {
    id: "starter-stall",
    name: "Starter Stall",
    price: "Rs. 1,500",
    cadence: "/ month",
    tagline: "For neighborhood makers testing online commercial orders inside Dhungro Pasal.",
    features: [
      "Verified shop storefront inside Dhungro Pasal",
      "Up to 10 commercial or retail products",
      "Direct WhatsApp & phone order routing",
      "Shared Kathmandu delivery coordination",
    ],
  },
  {
    id: "commercial-storefront",
    name: "Commercial Storefront",
    price: "Rs. 3,500",
    cadence: "/ month",
    tagline: "Best for growing local brands selling wholesale cases and retail packs.",
    popular: true,
    features: [
      "Unlimited commercial & B2B product listings",
      "Featured spotlight on the Dhungro Pasal Home page",
      "MOQ, wholesale pricing & barcode inventory support",
      "2 seasonal promo banners from our Designer Team",
    ],
  },
  {
    id: "flagship-design-partner",
    name: "Storefront + Design Partner",
    price: "Rs. 7,500",
    cadence: "/ month",
    tagline: "Full marketplace distribution paired with our in-house Designer Team.",
    features: [
      "Everything in Commercial Storefront",
      "Quarterly packaging & studio photography refresh",
      "Priority placement in Corporate Gift Hampers",
      "Dedicated creative lead for festival campaigns",
    ],
  },
];

export const DESIGNER_TEAM: DesignerMember[] = [
  {
    id: "aarav-shrestha",
    name: "Aarav Shrestha",
    initials: "AS",
    role: "Lead Brand & Packaging Designer",
    experience: "7+ yrs",
    specialty: "Food Pouches, Logos & Print Die-Lines",
    bio: "Designs tactile, shelf-ready packaging for Nepali food makers — from kraft snack pouches and wholesale cartons to bilingual Devanagari-English brand marks.",
    deliverables: ["Logo & brand identity", "Print-ready pouch die-lines", "Barcode & nutrition layouts"],
    accentClass: "from-[#b5522a] to-[#d97c43]",
    availability: "Accepting 2 new shops this week",
  },
  {
    id: "prakriti-gurung",
    name: "Prakriti Gurung",
    initials: "PG",
    role: "Storefront & UI/UX Designer",
    experience: "5+ yrs",
    specialty: "Shop Storefronts & Mobile Catalogs",
    bio: "Crafts clean, high-converting digital storefronts inside Dhungro Pasal so partner shops look polished on mobile phones and Android APK screens.",
    deliverables: ["Partner storefront layouts", "Product card hierarchy", "Order flow & catalog UX"],
    accentClass: "from-[#2c2118] to-[#5e4634]",
    availability: "Available for storefront launches",
  },
  {
    id: "bikash-tamang",
    name: "Bikash Tamang",
    initials: "BT",
    role: "Commercial Photographer & 3D Mockup Artist",
    experience: "6+ yrs",
    specialty: "Studio Product Shots & 3D Packaging",
    bio: "Shoots bright, natural-daylight product photography and builds photorealistic 3D carton/pouch renders so commercial products sell before printing even finishes.",
    deliverables: ["Bright studio product shoots", "3D pouch & box mockups", "Retail counter visuals"],
    accentClass: "from-[#0d7a52] to-[#1ca372]",
    availability: "Studio slots open Thu–Sun",
  },
  {
    id: "srijana-karki",
    name: "Srijana Karki",
    initials: "SK",
    role: "Commercial Campaigns & Social Designer",
    experience: "4+ yrs",
    specialty: "Festival Campaigns, Reels & Shop Signage",
    bio: "Builds Dashain/Tihar sales creatives, WhatsApp price-list brochures, QR payment counter standees, and social launch kits for partner shops.",
    deliverables: ["WhatsApp wholesale catalogs", "Festival & promo ads", "QR standees & shop boards"],
    accentClass: "from-[#7a2854] to-[#c84655]",
    availability: "Fast 48 hr promo turnaround",
  },
];

export const DESIGN_PACKAGES: DesignPackage[] = [
  {
    id: "storefront-launch",
    name: "Storefront Launch Kit",
    price: "Rs. 6,500",
    turnaround: "3–4 days",
    summary: "Get your shop visually polished and ready to sell inside Dhungro Pasal.",
    deliverables: [
      "Shop logo cleanup & color palette",
      "Storefront hero banner & verified badge framing",
      "8 product photos retouched to match Pasal lighting",
      "Ready-to-publish commercial product listing setup",
    ],
  },
  {
    id: "commercial-packaging",
    name: "Commercial Packaging Suite",
    price: "Rs. 12,000",
    turnaround: "5–7 days",
    summary: "Turn homemade or wholesale goods into retail-ready commercial products.",
    popular: true,
    deliverables: [
      "Custom pouch, jar, or box packaging design (2 SKUs)",
      "Print-ready CMYK die-lines for Kathmandu presses",
      "Barcode, weight, ingredients & batch-code layout",
      "4 photorealistic 3D packaging mockups for wholesale pitching",
    ],
  },
  {
    id: "full-brand-studio",
    name: "Full Brand & Launch Studio",
    price: "Rs. 22,000",
    turnaround: "10–12 days",
    summary: "Complete creative team backing for commercial brands scaling across Nepal.",
    deliverables: [
      "Complete brand identity + packaging for 3 SKUs",
      "Half-day commercial studio photography session",
      "Dhungro Pasal storefront + WhatsApp PDF price catalog",
      "Global IME QR counter standee & 6 launch social creatives",
    ],
  },
];

export function formatNpr(amount: number): string {
  return `Rs. ${amount.toLocaleString("en-IN")}`;
}

export function buildCommercialOrderWhatsAppUrl(input: {
  shopName: string;
  productName: string;
  priceNpr: number;
  unit: string;
  qty: number;
  customerName?: string;
  phone?: string;
  note?: string;
}): string {
  const lines = [
    `Namaste ${SHOP.name}, I would like to place a commercial marketplace order:`,
    `Partner Shop: ${sanitizeLine(input.shopName, 80)}`,
    `Product: ${sanitizeLine(input.productName, 100)}`,
    `Price / Unit: ${formatNpr(input.priceNpr)} (${sanitizeLine(input.unit, 80)})`,
    `Quantity: ${Math.max(1, Math.floor(input.qty))}`,
  ];
  if (input.customerName) lines.push(`Name: ${sanitizeLine(input.customerName, 80)}`);
  if (input.phone) lines.push(`Phone: ${sanitizeLine(input.phone, 24)}`);
  if (input.note) lines.push(`Note: ${sanitizeLine(input.note, 200)}`);
  return `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildPartnerShopWhatsAppUrl(input: {
  shopName: string;
  ownerName: string;
  phone: string;
  category: string;
  planName: string;
  productsSummary: string;
  needsDesignTeam: boolean;
}): string {
  const lines = [
    `Namaste ${SHOP.name}, I want to open/sell my shop inside Dhungro Pasal!`,
    `Shop Name: ${sanitizeLine(input.shopName, 80)}`,
    `Owner: ${sanitizeLine(input.ownerName, 80)}`,
    `Phone: ${sanitizeLine(input.phone, 24)}`,
    `Category: ${sanitizeLine(input.category, 60)}`,
    `Plan: ${sanitizeLine(input.planName, 60)}`,
    `Designer Team Needed: ${input.needsDesignTeam ? "Yes — include Pasal Design Studio" : "No, just storefront listing"}`,
    `Commercial Products: ${sanitizeLine(input.productsSummary, 200)}`,
  ];
  return `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
}

export function buildDesignBriefWhatsAppUrl(input: {
  shopName: string;
  contactName: string;
  phone: string;
  packageName: string;
  preferredDesigner: string;
  brief: string;
}): string {
  const lines = [
    `Namaste ${SHOP.name} Design Studio! I'd like to book the Designer Team:`,
    `Shop / Brand: ${sanitizeLine(input.shopName, 80)}`,
    `Name: ${sanitizeLine(input.contactName, 80)}`,
    `Phone: ${sanitizeLine(input.phone, 24)}`,
    `Package: ${sanitizeLine(input.packageName, 80)}`,
    `Preferred Designer: ${sanitizeLine(input.preferredDesigner, 80)}`,
    `Project Brief: ${sanitizeLine(input.brief, 220)}`,
  ];
  return `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
}
