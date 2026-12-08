import { PACKS, SHOP, type PackId } from "./shop";

export type GameRank = "S+" | "S" | "A" | "B" | "C";

export type GameRun = {
  id: string;
  score: number;
  date: string;
  durationSec: number;
  maxCombo: number;
  tierReached: number;
  rank: GameRank;
  puffsCaught: number;
  grazes: number;
};

export type DhungroPurchase = {
  id: string;
  rewardId: string;
  packId: PackId;
  qty: number;
  rewardName: string;
  pointsCost: number;
  code: string;
  date: string;
  status?: "active" | "redeemed" | "expired" | "revoked";
  isMasked?: boolean;
};

export type SavedArcadeState = {
  points: number;
  lifetimePoints: number;
  best: number;
  bestCombo: number;
  bestTime: number;
  totalRuns: number;
  history: GameRun[];
  purchases: DhungroPurchase[];
};

export type DhungroReward = {
  id: string;
  packId: PackId;
  qty: number;
  name: string;
  tagline: string;
  description: string;
  pointsCost: number;
  image: string;
  badge: string;
};

export const DHUNGRO_REWARDS: readonly DhungroReward[] = [
  {
    id: "snack-bag",
    packId: "snack",
    qty: 1,
    name: "Dhungro Snack Bag",
    tagline: "Everyday Crunch",
    description: "Trade 250 points for one regular Dhungro snack bag from the shop.",
    pointsCost: 250,
    image: PACKS[0].image,
    badge: "POPULAR",
  },
  {
    id: "double-crunch",
    packId: "snack",
    qty: 2,
    name: "Double Crunch Duo",
    tagline: "2x Snack Bags",
    description: "Two regular Corn Puff Pipe bags. Keep one at home and share the other.",
    pointsCost: 450,
    image: PACKS[0].image,
    badge: "SAVE 50 PTS",
  },
  {
    id: "party-pack",
    packId: "party",
    qty: 1,
    name: "Dhungro Party Pack",
    tagline: "Gatherings Basket",
    description: "One large share pack for birthdays, puja, or family evenings.",
    pointsCost: 900,
    image: PACKS[1].image,
    badge: "PARTY SIZE",
  },
  {
    id: "bulk-sack",
    packId: "bulk",
    qty: 1,
    name: "Wholesale Bulk Sack",
    tagline: "Bulk Voucher",
    description: "Redeem for a wholesale sack voucher for events or your kirana.",
    pointsCost: 2200,
    image: PACKS[2].image,
    badge: "BULK",
  },
] as const;

export const ARCADE_STORAGE_KEY = "dhunro-arcade-v2";
const LEGACY_STORAGE_KEY = "dhunro-arcade-v1";
export const ARCADE_UPDATE_EVENT = "dhunro-arcade-updated";

export function roundPoints(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.round(value * 10) / 10);
}

export function formatPoints(value: number, fixedDecimal = false): string {
  const rounded = roundPoints(value);
  if (fixedDecimal) {
    return rounded.toLocaleString(undefined, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  return Number.isInteger(rounded)
    ? rounded.toLocaleString()
    : rounded.toLocaleString(undefined, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      });
}

export function computeRank(score: number, tierReached: number): GameRank {
  if (score >= 12 || tierReached >= 5) return "S+";
  if (score >= 7.5 || tierReached >= 4) return "S";
  if (score >= 4 || tierReached >= 3) return "A";
  if (score >= 1.8 || tierReached >= 2) return "B";
  return "C";
}

export function tierLabel(tier: number): string {
  if (tier <= 1) return "BRUTAL";
  if (tier === 2) return "INFERNO";
  if (tier === 3) return "OVERDRIVE";
  if (tier === 4) return "APOCALYPSE";
  return `APOCALYPSE +${tier - 4}`;
}

export function emptyArcadeState(): SavedArcadeState {
  return {
    points: 0,
    lifetimePoints: 0,
    best: 0,
    bestCombo: 0,
    bestTime: 0,
    totalRuns: 0,
    history: [],
    purchases: [],
  };
}

function normalizeRun(raw: unknown, idx: number): GameRun | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<GameRun>;
  if (!Number.isFinite(r.score) || typeof r.date !== "string") return null;
  const score = roundPoints(Number(r.score));
  const tierReached = Number.isFinite(r.tierReached) ? Math.max(1, Math.floor(Number(r.tierReached))) : 1;
  return {
    id: typeof r.id === "string" && r.id ? r.id : `run-${r.date}-${idx}`,
    score,
    date: r.date,
    durationSec: Number.isFinite(r.durationSec) ? Math.max(0, Math.floor(Number(r.durationSec))) : 0,
    maxCombo: Number.isFinite(r.maxCombo) ? Math.max(1, Math.floor(Number(r.maxCombo))) : 1,
    tierReached,
    rank:
      r.rank === "S+" || r.rank === "S" || r.rank === "A" || r.rank === "B" || r.rank === "C"
        ? r.rank
        : computeRank(score, tierReached),
    puffsCaught: Number.isFinite(r.puffsCaught) ? Math.max(0, Math.floor(Number(r.puffsCaught))) : 0,
    grazes: Number.isFinite(r.grazes) ? Math.max(0, Math.floor(Number(r.grazes))) : 0,
  };
}

function normalizePurchase(raw: unknown, idx: number): DhungroPurchase | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Partial<DhungroPurchase>;
  if (typeof p.rewardName !== "string" || !Number.isFinite(p.pointsCost) || typeof p.date !== "string") {
    return null;
  }
  return {
    id: typeof p.id === "string" && p.id ? p.id : `buy-${p.date}-${idx}`,
    rewardId: typeof p.rewardId === "string" ? p.rewardId : "snack-bag",
    packId: typeof p.packId === "string" ? p.packId : "snack",
    qty: Number.isFinite(p.qty) ? Math.max(1, Math.floor(Number(p.qty))) : 1,
    rewardName: p.rewardName,
    pointsCost: roundPoints(Number(p.pointsCost)),
    code: typeof p.code === "string" && p.code ? p.code : "ADP-DHUNRO",
    date: p.date,
  };
}

export function readArcadeState(): SavedArcadeState {
  try {
    const rawV2 = localStorage.getItem(ARCADE_STORAGE_KEY);
    if (rawV2) {
      const parsed: unknown = JSON.parse(rawV2);
      if (parsed && typeof parsed === "object") {
        const v = parsed as Partial<SavedArcadeState>;
        const history = Array.isArray(v.history)
          ? v.history.map(normalizeRun).filter((item): item is GameRun => item !== null).slice(0, 25)
          : [];
        const purchases = Array.isArray(v.purchases)
          ? v.purchases.map(normalizePurchase).filter((item): item is DhungroPurchase => item !== null).slice(0, 25)
          : [];
        const points = Number.isFinite(v.points) ? roundPoints(Number(v.points)) : 0;
        const lifetimePoints = Number.isFinite(v.lifetimePoints)
          ? Math.max(points, roundPoints(Number(v.lifetimePoints)))
          : points;
        return {
          points,
          lifetimePoints,
          best: Number.isFinite(v.best) ? roundPoints(Number(v.best)) : 0,
          bestCombo: Number.isFinite(v.bestCombo) ? Math.max(0, Math.floor(Number(v.bestCombo))) : 0,
          bestTime: Number.isFinite(v.bestTime) ? Math.max(0, Math.floor(Number(v.bestTime))) : 0,
          totalRuns: Number.isFinite(v.totalRuns) ? Math.max(history.length, Math.floor(Number(v.totalRuns))) : history.length,
          history,
          purchases,
        };
      }
    }

    // Migrate legacy v1 data seamlessly
    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const parsed: unknown = JSON.parse(rawV1);
      if (parsed && typeof parsed === "object") {
        const v = parsed as { points?: number; best?: number; history?: unknown[] };
        const points = Number.isFinite(v.points) ? roundPoints(Number(v.points)) : 0;
        const best = Number.isFinite(v.best) ? roundPoints(Number(v.best)) : 0;
        const history = Array.isArray(v.history)
          ? v.history.map(normalizeRun).filter((item): item is GameRun => item !== null).slice(0, 25)
          : [];
        return {
          points,
          lifetimePoints: points,
          best,
          bestCombo: 1,
          bestTime: 0,
          totalRuns: history.length,
          history,
          purchases: [],
        };
      }
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return emptyArcadeState();
}

export function saveArcadeState(state: SavedArcadeState): void {
  try {
    localStorage.setItem(ARCADE_STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(ARCADE_UPDATE_EVENT));
  } catch {
    // Keep playing even if storage is unavailable
  }
}

export function generateVoucherCode(rewardId: string): string {
  const prefix = rewardId.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, "D");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let suffix = "";
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `ADP-${prefix}-${suffix}`;
}

export function buildPurchaseNote(purchase: DhungroPurchase): string {
  return `Arcade Points Order: ${purchase.rewardName} (${formatPoints(purchase.pointsCost)} pts redeemed) · Code: ${purchase.code}`;
}

export function buildPurchaseWhatsAppUrl(purchase: DhungroPurchase, remainingPoints: number): string {
  const lines = [
    `Namaste ${SHOP.name}!`,
    `I redeemed my Dhunro Inferno arcade points to buy Dhungro:`,
    `Item: ${purchase.rewardName} (Qty: ${purchase.qty})`,
    `Points Redeemed: ${formatPoints(purchase.pointsCost)} pts`,
    `Voucher Code: ${purchase.code}`,
    `Remaining Points Balance: ${formatPoints(remainingPoints)} pts`,
    `Please confirm availability and delivery/pickup details.`,
  ];
  return `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
}
