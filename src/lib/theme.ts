export type PaletteId =
  | "cream-green-yellow"
  | "cream-yellow-green"
  | "yellow-green-cream"
  | "green-cream-yellow";

export interface SitePalette {
  id: PaletteId;
  name: string;
  ratioLabel: string;
  themeColor: string;
  swatches: readonly [string, string, string]; // 60%, 30%, 10%
}

export const SITE_PALETTES: readonly SitePalette[] = [
  {
    id: "cream-green-yellow",
    name: "Cream · Green · Yellow",
    ratioLabel: "60% Soft Cream · 30% Cypress Green · 10% Maize Gold",
    themeColor: "#f6f2e8",
    swatches: ["#f6f2e8", "#223526", "#c5922b"],
  },
  {
    id: "cream-yellow-green",
    name: "Cream · Yellow · Green",
    ratioLabel: "60% Soft Cream · 30% Warm Oat Yellow · 10% Olive Green",
    themeColor: "#f7f4eb",
    swatches: ["#f7f4eb", "#efe6cc", "#2f5734"],
  },
  {
    id: "yellow-green-cream",
    name: "Yellow · Green · Cream",
    ratioLabel: "60% Soft Butter Yellow · 30% Sage Green · 10% Cream",
    themeColor: "#f3ead0",
    swatches: ["#f3ead0", "#2c5231", "#faf5e6"],
  },
  {
    id: "green-cream-yellow",
    name: "Green · Cream · Yellow",
    ratioLabel: "60% Matte Forest Green · 30% Warm Cream · 10% Ochre Gold",
    themeColor: "#1c2a20",
    swatches: ["#1c2a20", "#f3ede0", "#d4a43c"],
  },
] as const;

const LAST_PALETTE_KEY = "adp_last_palette_v1";
export const PALETTE_CHANGE_EVENT = "adp:palette-change";

function pickRandomPalette(excludeId?: string | null): SitePalette {
  const pool = excludeId
    ? SITE_PALETTES.filter((item) => item.id !== excludeId)
    : SITE_PALETTES;
  const source = pool.length > 0 ? pool : SITE_PALETTES;
  const idx = Math.floor(Math.random() * source.length);
  return source[idx] ?? SITE_PALETTES[0];
}

export function applyPalette(palette: SitePalette): SitePalette {
  if (typeof document !== "undefined") {
    document.documentElement.dataset.palette = palette.id;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = palette.themeColor;
  }
  try {
    window.localStorage.setItem(LAST_PALETTE_KEY, palette.id);
  } catch {
    // Ignore private-mode storage restrictions
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<SitePalette>(PALETTE_CHANGE_EVENT, { detail: palette }));
  }
  return palette;
}

export function getActivePalette(): SitePalette {
  if (typeof document !== "undefined") {
    const id = document.documentElement.dataset.palette;
    const found = SITE_PALETTES.find((item) => item.id === id);
    if (found) return found;
  }
  return SITE_PALETTES[0];
}

/**
 * Picks a random 6:3:1 Yellow / Green / Cream palette on every page load,
 * avoiding repeating the exact previous visit's theme.
 */
export function initRandomPalette(): SitePalette {
  let prevId: string | null = null;
  try {
    prevId = window.localStorage.getItem(LAST_PALETTE_KEY);
  } catch {
    prevId = null;
  }
  const chosen = pickRandomPalette(prevId);
  return applyPalette(chosen);
}

export function shufflePalette(): SitePalette {
  const current = getActivePalette();
  const next = pickRandomPalette(current.id);
  return applyPalette(next);
}
