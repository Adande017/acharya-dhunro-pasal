// Cozy Keep — Miniature Village, Farming, Builder AI & Physics Combat Engine

export type CropId = "carrot" | "potato" | "pumpkin" | "maize";

export type CropDef = {
  id: CropId;
  name: string;
  emoji: string;
  growthSec: number;
  seedCost: number;
  sellPrice: number;
  color: string;
};

export type PlotState = {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  weeded: boolean;
  cropId: CropId | null;
  progressSec: number;
  watered: boolean;
};

export type BuildingId = "townhall" | "builder_hut" | "barracks" | "mortar" | "windmill" | "market";

export type BuildingState = {
  id: BuildingId;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  level: number; // 0 = not built yet
  maxLevel: number;
  hp: number;
  maxHp: number;
  buildCost: number;
  upgradeBaseCost: number;
  cooldownSec: number;
  description: string;
};

export type UnitKind = "worker" | "archer" | "goblin" | "enemy_goblin" | "enemy_brute";

export type UnitAgent = {
  id: number;
  kind: UnitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  targetX: number;
  targetY: number;
  state: "idle" | "walk" | "work" | "attack";
  workTimer: number;
  attackCooldown: number;
  targetPlotId?: number;
  targetBuildingId?: string;
  carrying?: string;
  bobPhase: number;
  facing: 1 | -1;
};

export type Projectile = {
  id: number;
  kind: "arrow" | "mortar";
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  damage: number;
  splashRadius: number;
  fromEnemy: boolean;
  life: number;
};

export type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
};

export type FloatingText = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
};

export type CozyVillageSave = {
  version: 2;
  coins: number;
  wood: number;
  xp: number;
  level: number;
  wave: number;
  archers: number;
  goblins: number;
  weaponLevel: number;
  armorLevel: number;
  goldenCan: boolean;
  richCompost: boolean;
  totalHarvested: number;
  totalRaidsWon: number;
  plots: PlotState[];
  buildings: Record<BuildingId, BuildingState>;
};

export type RaidBuilding = {
  id: string;
  name: string;
  kind: "keep" | "tower" | "storage" | "hut";
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  lootCoins: number;
  lootWood: number;
  cooldownSec: number;
  destroyed: boolean;
};

export const WORLD_W = 860;
export const WORLD_H = 520;
export const SAVE_KEY = "cozy_keep_village_v2";

export const CROPS: Record<CropId, CropDef> = {
  carrot: {
    id: "carrot",
    name: "Carrot",
    emoji: "🥕",
    growthSec: 12,
    seedCost: 4,
    sellPrice: 12,
    color: "#f97316",
  },
  maize: {
    id: "maize",
    name: "Dhungro Maize",
    emoji: "🌽",
    growthSec: 18,
    seedCost: 7,
    sellPrice: 22,
    color: "#eab308",
  },
  potato: {
    id: "potato",
    name: "Potato",
    emoji: "🥔",
    growthSec: 25,
    seedCost: 10,
    sellPrice: 32,
    color: "#ca8a04",
  },
  pumpkin: {
    id: "pumpkin",
    name: "Royal Pumpkin",
    emoji: "🎃",
    growthSec: 36,
    seedCost: 16,
    sellPrice: 54,
    color: "#ea580c",
  },
};

export function createInitialPlots(): PlotState[] {
  // 9 sub-plots in a 3x3 fenced farm yard on the left side of the village
  const startX = 68;
  const startY = 178;
  const w = 78;
  const h = 68;
  const gap = 12;
  const plots: PlotState[] = [];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const id = row * 3 + col;
      plots.push({
        id,
        x: startX + col * (w + gap),
        y: startY + row * (h + gap),
        w,
        h,
        weeded: id >= 6, // bottom row starts overgrown with grass/weeds for workers to clear
        cropId: id === 0 ? "carrot" : null,
        progressSec: id === 0 ? 6 : 0,
        watered: id === 0,
      });
    }
  }
  return plots;
}

export function createInitialBuildings(): Record<BuildingId, BuildingState> {
  return {
    townhall: {
      id: "townhall",
      name: "Town Keep",
      x: 410,
      y: 78,
      w: 112,
      h: 92,
      level: 1,
      maxLevel: 5,
      hp: 400,
      maxHp: 400,
      buildCost: 0,
      upgradeBaseCost: 90,
      cooldownSec: 0,
      description: "Main village heart. Upgrading unlocks stronger defenses & boosts income.",
    },
    builder_hut: {
      id: "builder_hut",
      name: "Builder Hut",
      x: 560,
      y: 94,
      w: 84,
      h: 74,
      level: 1,
      maxLevel: 4,
      hp: 200,
      maxHp: 200,
      buildCost: 60,
      upgradeBaseCost: 75,
      cooldownSec: 0,
      description: "Each level adds +1 miniature builder/farmer working in your yard!",
    },
    mortar: {
      id: "mortar",
      name: "Mortar Tower",
      x: 682,
      y: 120,
      w: 84,
      h: 82,
      level: 1,
      maxLevel: 5,
      hp: 260,
      maxHp: 260,
      buildCost: 70,
      upgradeBaseCost: 85,
      cooldownSec: 0,
      description: "Fires physics-simulated parabolic shells with splash damage at raiders.",
    },
    barracks: {
      id: "barracks",
      name: "Barracks & Armory",
      x: 415,
      y: 235,
      w: 102,
      h: 84,
      level: 1,
      maxLevel: 5,
      hp: 280,
      maxHp: 280,
      buildCost: 65,
      upgradeBaseCost: 80,
      cooldownSec: 0,
      description: "Trains Archers & Goblins and crafts better weapons & outfits.",
    },
    windmill: {
      id: "windmill",
      name: "Dhungro Mill",
      x: 562,
      y: 245,
      w: 88,
      h: 86,
      level: 0,
      maxLevel: 5,
      hp: 220,
      maxHp: 220,
      buildCost: 55,
      upgradeBaseCost: 70,
      cooldownSec: 0,
      description: "Generates passive coins and boosts crop harvest value by +20%/lv.",
    },
    market: {
      id: "market",
      name: "Village Stall",
      x: 685,
      y: 262,
      w: 88,
      h: 76,
      level: 0,
      maxLevel: 5,
      hp: 200,
      maxHp: 200,
      buildCost: 45,
      upgradeBaseCost: 60,
      cooldownSec: 0,
      description: "Attracts traders for passive gold & extra raid loot.",
    },
  };
}

export function createInitialSave(): CozyVillageSave {
  return {
    version: 2,
    coins: 120,
    wood: 45,
    xp: 0,
    level: 1,
    wave: 1,
    archers: 3,
    goblins: 2,
    weaponLevel: 1,
    armorLevel: 1,
    goldenCan: false,
    richCompost: false,
    totalHarvested: 0,
    totalRaidsWon: 0,
    plots: createInitialPlots(),
    buildings: createInitialBuildings(),
  };
}

export function loadVillageSave(): CozyVillageSave {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialSave();
    const parsed = JSON.parse(raw) as Partial<CozyVillageSave>;
    if (parsed.version !== 2 || !Array.isArray(parsed.plots) || !parsed.buildings) {
      return createInitialSave();
    }
    return {
      ...createInitialSave(),
      ...parsed,
      buildings: { ...createInitialBuildings(), ...parsed.buildings },
    };
  } catch {
    return createInitialSave();
  }
}

export function getUpgradeCost(b: BuildingState): number {
  if (b.level === 0) return b.buildCost;
  return Math.round(b.upgradeBaseCost * Math.pow(1.45, b.level - 1));
}

export function createRivalCamp(wave: number): RaidBuilding[] {
  const scale = 1 + (wave - 1) * 0.25;
  return [
    {
      id: "rival_keep",
      name: "Goblin Chief Keep",
      kind: "keep",
      x: 560,
      y: 195,
      w: 112,
      h: 96,
      hp: Math.round(320 * scale),
      maxHp: Math.round(320 * scale),
      lootCoins: Math.round(75 * scale),
      lootWood: Math.round(25 * scale),
      cooldownSec: 0,
      destroyed: false,
    },
    {
      id: "rival_tower_top",
      name: "Goblin Watchtower",
      kind: "tower",
      x: 420,
      y: 96,
      w: 76,
      h: 78,
      hp: Math.round(180 * scale),
      maxHp: Math.round(180 * scale),
      lootCoins: Math.round(40 * scale),
      lootWood: Math.round(15 * scale),
      cooldownSec: 0.8,
      destroyed: false,
    },
    {
      id: "rival_tower_bot",
      name: "Mortar Outpost",
      kind: "tower",
      x: 430,
      y: 335,
      w: 76,
      h: 78,
      hp: Math.round(180 * scale),
      maxHp: Math.round(180 * scale),
      lootCoins: Math.round(40 * scale),
      lootWood: Math.round(15 * scale),
      cooldownSec: 1.4,
      destroyed: false,
    },
    {
      id: "rival_storage",
      name: "Loot Vault",
      kind: "storage",
      x: 705,
      y: 130,
      w: 84,
      h: 74,
      hp: Math.round(150 * scale),
      maxHp: Math.round(150 * scale),
      lootCoins: Math.round(65 * scale),
      lootWood: Math.round(20 * scale),
      cooldownSec: 0,
      destroyed: false,
    },
    {
      id: "rival_hut",
      name: "Raider Hut",
      kind: "hut",
      x: 700,
      y: 320,
      w: 82,
      h: 72,
      hp: Math.round(140 * scale),
      maxHp: Math.round(140 * scale),
      lootCoins: Math.round(45 * scale),
      lootWood: Math.round(20 * scale),
      cooldownSec: 0,
      destroyed: false,
    },
  ];
}

export function playSfx(muted: boolean, freq: number, duration = 0.08, type: OscillatorType = "triangle") {
  if (muted || typeof window === "undefined") return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.05, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => ctx.close().catch(() => {}), duration * 1000 + 60);
  } catch {
    // ignore audio block
  }
}
