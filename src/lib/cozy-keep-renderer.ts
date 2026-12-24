// Cozy Keep — 2D Miniature Village & Physics Renderer

import {
  CROPS,
  WORLD_H,
  WORLD_W,
  type BuildingState,
  type FloatingText,
  type Particle,
  type PlotState,
  type Projectile,
  type RaidBuilding,
  type UnitAgent,
} from "./cozy-keep-engine";

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

export function drawVillageBackground(
  ctx: CanvasRenderingContext2D,
  isRaidMode: boolean,
  timeSec: number,
) {
  // Lush grass base (or dusk goblin camp ground in Raid Mode)
  const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  if (isRaidMode) {
    bg.addColorStop(0, "#243025");
    bg.addColorStop(1, "#19221a");
  } else {
    bg.addColorStop(0, "#3b6e38");
    bg.addColorStop(1, "#2c542b");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Subtle grass tufts
  ctx.fillStyle = isRaidMode ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)";
  for (let i = 0; i < 48; i++) {
    const gx = ((i * 137) % (WORLD_W - 60)) + 30;
    const gy = ((i * 97) % (WORLD_H - 60)) + 30;
    ctx.fillRect(gx, gy, 5, 2);
    ctx.fillRect(gx + 3, gy - 3, 2, 4);
  }

  // Outer Village Yard Fence Box
  ctx.strokeStyle = isRaidMode ? "#5c3b28" : "#8b5a2b";
  ctx.lineWidth = 6;
  roundRect(ctx, 20, 20, WORLD_W - 40, WORLD_H - 40, 18);
  ctx.stroke();

  // Fence posts around yard
  ctx.fillStyle = isRaidMode ? "#4a2e1f" : "#6b4226";
  for (let fx = 36; fx < WORLD_W - 36; fx += 48) {
    ctx.fillRect(fx - 3, 14, 6, 12);
    ctx.fillRect(fx - 3, WORLD_H - 26, 6, 12);
  }
  for (let fy = 40; fy < WORLD_H - 40; fy += 48) {
    ctx.fillRect(14, fy - 3, 12, 6);
    ctx.fillRect(WORLD_W - 26, fy - 3, 12, 6);
  }

  // Dirt road connecting Yard Gate (bottom/left) to Village Plaza
  ctx.fillStyle = isRaidMode ? "#43342a" : "#8c6d46";
  roundRect(ctx, 352, 165, 34, WORLD_H - 190, 10);
  ctx.fill();
  roundRect(ctx, 64, 134, 690, 30, 10);
  ctx.fill();

  // Farm Yard Sub-Box (Left Zone)
  if (!isRaidMode) {
    ctx.fillStyle = "rgba(30, 22, 14, 0.25)";
    roundRect(ctx, 48, 152, 294, 276, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(217, 179, 108, 0.45)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#fde68a";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText("FARM YARD (9 SUB-PLOTS)", 60, 168);

    // Village Plaza Label
    ctx.fillStyle = "#bbf7d0";
    ctx.fillText("VILLAGE & DEFENSES", 410, 62);
  } else {
    // Deployment zone on left for Raid Mode
    const pulse = 0.22 + Math.sin(timeSec * 4) * 0.06;
    ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
    roundRect(ctx, 42, 60, 240, WORLD_H - 120, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.65)";
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.fillText("TAP HERE TO DEPLOY TROOPS", 68, 86);
  }
}

export function drawPlot(
  ctx: CanvasRenderingContext2D,
  plot: PlotState,
  isSelected: boolean,
  timeSec: number,
  richCompost: boolean,
) {
  const { x, y, w, h } = plot;
  // Plot soil box
  ctx.fillStyle = plot.weeded ? "#3f5e2a" : plot.watered ? "#4b321d" : "#6b4728";
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();

  // Soil furrows
  if (!plot.weeded) {
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    for (let fy = y + 14; fy < y + h - 10; fy += 12) {
      ctx.fillRect(x + 8, fy, w - 16, 3);
    }
  }

  // Border
  ctx.strokeStyle = isSelected ? "#facc15" : plot.weeded ? "#84cc16" : "#a17548";
  ctx.lineWidth = isSelected ? 3 : 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();

  if (plot.weeded) {
    // Wild grass / weeds
    ctx.fillStyle = "#84cc16";
    for (let i = 0; i < 4; i++) {
      const wx = x + 14 + i * 15;
      const wy = y + 36 + (i % 2) * 8;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx - 4, wy - 14);
      ctx.lineTo(wx + 4, wy - 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#ecfccb";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("WEEDS", x + w / 2, y + h - 9);
    ctx.textAlign = "left";
    return;
  }

  if (!plot.cropId) {
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Empty Plot", x + w / 2, y + h / 2 + 4);
    ctx.textAlign = "left";
    return;
  }

  const crop = CROPS[plot.cropId];
  const effectiveGrow = richCompost ? crop.growthSec * 0.72 : crop.growthSec;
  const pct = Math.min(1, plot.progressSec / effectiveGrow);
  const ready = pct >= 1;

  // Crop visual
  ctx.textAlign = "center";
  if (ready) {
    const bounce = Math.sin(timeSec * 5 + plot.id) * 2.5;
    ctx.font = "26px system-ui, sans-serif";
    ctx.fillText(crop.emoji, x + w / 2, y + 38 + bounce);
    ctx.fillStyle = "#4ade80";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText("HARVEST!", x + w / 2, y + h - 8);
  } else {
    ctx.font = pct < 0.45 ? "16px system-ui, sans-serif" : "21px system-ui, sans-serif";
    ctx.fillText(pct < 0.45 ? "🌱" : "🌿", x + w / 2, y + 35);

    // Progress bar + remaining seconds
    const barW = w - 16;
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    roundRect(ctx, x + 8, y + h - 18, barW, 7, 3);
    ctx.fill();
    ctx.fillStyle = plot.watered ? "#38bdf8" : "#f59e0b";
    roundRect(ctx, x + 8, y + h - 18, Math.max(4, barW * pct), 7, 3);
    ctx.fill();

    const rem = Math.max(1, Math.ceil(effectiveGrow - plot.progressSec));
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 9px system-ui, sans-serif";
    ctx.fillText(`${rem}s`, x + w / 2, y + h - 22);
  }
  ctx.textAlign = "left";
}

export function drawBuilding(
  ctx: CanvasRenderingContext2D,
  b: BuildingState,
  isSelected: boolean,
  timeSec: number,
) {
  const { x, y, w, h } = b;
  const built = b.level > 0;

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  roundRect(ctx, x + 4, y + 6, w, h, 12);
  ctx.fill();

  if (!built) {
    // Construction blueprint pad
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = isSelected ? "#facc15" : "rgba(255,255,255,0.35)";
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = isSelected ? 2.5 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#e2e8f0";
    ctx.textAlign = "center";
    ctx.font = "bold 11px system-ui, sans-serif";
    ctx.fillText(b.name, x + w / 2, y + h / 2 - 4);
    ctx.fillStyle = "#fde047";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.fillText(`Build: ${b.buildCost}c`, x + w / 2, y + h / 2 + 12);
    ctx.textAlign = "left";
    return;
  }

  // Building base walls
  const wallColors: Record<BuildingState["id"], string> = {
    townhall: "#d6b88d",
    builder_hut: "#b48356",
    barracks: "#7f8c9a",
    mortar: "#64748b",
    windmill: "#e7d3b0",
    market: "#f3e2c7",
  };
  const roofColors: Record<BuildingState["id"], string> = {
    townhall: "#b91c1c",
    builder_hut: "#92400e",
    barracks: "#1d4ed8",
    mortar: "#334155",
    windmill: "#0f766e",
    market: "#15803d",
  };

  ctx.fillStyle = wallColors[b.id];
  roundRect(ctx, x, y + 14, w, h - 14, 10);
  ctx.fill();

  // Roof
  ctx.fillStyle = roofColors[b.id];
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 20);
  ctx.lineTo(x + w / 2, y - 4);
  ctx.lineTo(x + w + 4, y + 20);
  ctx.closePath();
  ctx.fill();

  // Special details per building
  if (b.id === "windmill") {
    ctx.save();
    ctx.translate(x + w / 2, y + 32);
    ctx.rotate(timeSec * 1.4);
    ctx.strokeStyle = "#fef3c7";
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -22);
      ctx.stroke();
    }
    ctx.restore();
  } else if (b.id === "mortar") {
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2 + 4, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.fillRect(x + w / 2 - 5, y + h / 2 - 14, 10, 16);
  } else if (b.id === "townhall") {
    // Flag
    ctx.fillStyle = "#facc15";
    ctx.fillRect(x + w / 2 - 1, y - 16, 2, 14);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(x + w / 2 + 1, y - 16, 12, 7);
  }

  // Selection ring
  if (isSelected) {
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 3;
    roundRect(ctx, x - 2, y + 12, w + 4, h - 10, 11);
    ctx.stroke();
  }

  // Label + Level badge
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  roundRect(ctx, x + 4, y + h - 16, w - 8, 15, 5);
  ctx.fill();
  ctx.fillStyle = "#f8fafc";
  ctx.font = "bold 9.5px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`${b.name} Lv.${b.level}`, x + w / 2, y + h - 5);
  ctx.textAlign = "left";

  // HP bar if damaged
  if (b.hp < b.maxHp) {
    const pct = Math.max(0, b.hp / b.maxHp);
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    roundRect(ctx, x + 8, y - 10, w - 16, 6, 3);
    ctx.fill();
    ctx.fillStyle = pct > 0.5 ? "#22c55e" : pct > 0.25 ? "#f59e0b" : "#ef4444";
    roundRect(ctx, x + 8, y - 10, (w - 16) * pct, 6, 3);
    ctx.fill();
  }
}

export function drawRaidBuilding(ctx: CanvasRenderingContext2D, b: RaidBuilding, timeSec: number) {
  const { x, y, w, h } = b;
  if (b.destroyed) {
    ctx.fillStyle = "rgba(24, 24, 27, 0.55)";
    roundRect(ctx, x + 6, y + 12, w - 12, h - 16, 8);
    ctx.fill();
    ctx.fillStyle = "#71717a";
    ctx.font = "bold 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LOOTED", x + w / 2, y + h / 2 + 4);
    ctx.textAlign = "left";
    return;
  }

  ctx.fillStyle = "rgba(0,0,0,0.35)";
  roundRect(ctx, x + 4, y + 6, w, h, 10);
  ctx.fill();

  ctx.fillStyle = b.kind === "storage" ? "#ca8a04" : b.kind === "tower" ? "#475569" : "#7c2d12";
  roundRect(ctx, x, y + 12, w, h - 12, 10);
  ctx.fill();

  ctx.fillStyle = b.kind === "keep" ? "#991b1b" : "#57534e";
  ctx.beginPath();
  ctx.moveTo(x - 4, y + 18);
  ctx.lineTo(x + w / 2, y - 4 + Math.sin(timeSec * 3) * 0.5);
  ctx.lineTo(x + w + 4, y + 18);
  ctx.closePath();
  ctx.fill();

  // HP Bar
  const pct = Math.max(0, b.hp / b.maxHp);
  ctx.fillStyle = "rgba(0,0,0,0.7)";
  roundRect(ctx, x + 6, y - 10, w - 12, 6, 3);
  ctx.fill();
  ctx.fillStyle = pct > 0.5 ? "#ef4444" : "#f97316";
  roundRect(ctx, x + 6, y - 10, (w - 12) * pct, 6, 3);
  ctx.fill();

  ctx.fillStyle = "#fef2f2";
  ctx.font = "bold 9.5px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(b.name, x + w / 2, y + h - 5);
  ctx.textAlign = "left";
}

export function drawUnit(
  ctx: CanvasRenderingContext2D,
  u: UnitAgent,
  weaponLevel: number,
  armorLevel: number,
) {
  const bob = u.state === "walk" ? Math.abs(Math.sin(u.bobPhase)) * 3.5 : 0;
  const cx = u.x;
  const cy = u.y - bob;

  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.32)";
  ctx.beginPath();
  ctx.ellipse(u.x, u.y + 8, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Outfit colors by role & armor level
  let bodyColor = "#2563eb";
  let headColor = "#fde68a";
  let hatColor = "#d97706";

  if (u.kind === "worker") {
    bodyColor = "#0284c7";
    hatColor = "#eab308"; // straw builder hat
  } else if (u.kind === "archer") {
    bodyColor = armorLevel >= 3 ? "#047857" : "#10b981";
    hatColor = "#065f46";
  } else if (u.kind === "goblin") {
    bodyColor = "#65a30d";
    headColor = "#84cc16";
    hatColor = "#facc15";
  } else if (u.kind === "enemy_goblin" || u.kind === "enemy_brute") {
    bodyColor = "#dc2626";
    headColor = "#65a30d";
    hatColor = "#7f1d1d";
  }

  const scale = u.kind === "enemy_brute" ? 1.25 : 1;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Body / tunic
  ctx.fillStyle = bodyColor;
  roundRect(ctx, -6, -4, 12, 12, 4);
  ctx.fill();

  // Head
  ctx.fillStyle = headColor;
  ctx.beginPath();
  ctx.arc(0, -9, 5.5, 0, Math.PI * 2);
  ctx.fill();

  // Hat / Hood
  ctx.fillStyle = hatColor;
  ctx.beginPath();
  ctx.arc(0, -11, 6, Math.PI, 0);
  ctx.fill();

  // Tool or Weapon
  if (u.kind === "worker") {
    const swing = u.state === "work" ? Math.sin(u.bobPhase * 2) * 0.6 : 0;
    ctx.save();
    ctx.translate(u.facing * 6, 0);
    ctx.rotate(swing);
    ctx.strokeStyle = "#78350f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(u.facing * 5, -7);
    ctx.stroke();
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(u.facing * 3, -9, 5, 4);
    ctx.restore();
  } else if (u.kind === "archer") {
    ctx.strokeStyle = weaponLevel >= 3 ? "#facc15" : "#92400e";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(u.facing * 5, -1, 6, -Math.PI / 2, Math.PI / 2, u.facing < 0);
    ctx.stroke();
  } else {
    // Dagger / Club
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(u.facing * 5, 2);
    ctx.lineTo(u.facing * 10, -5);
    ctx.stroke();
  }

  ctx.restore();

  // Carrying badge (crop/grass)
  if (u.carrying) {
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText(u.carrying, cx - 5, cy - 18);
  }

  // HP bar for combat units
  if (u.kind !== "worker" && u.hp < u.maxHp) {
    const pct = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(cx - 10, cy - 22, 20, 3.5);
    ctx.fillStyle = u.kind.startsWith("enemy") ? "#ef4444" : "#22c55e";
    ctx.fillRect(cx - 10, cy - 22, 20 * pct, 3.5);
  }
}

export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  if (p.kind === "mortar") {
    // Shadow on ground
    ctx.fillStyle = "rgba(0,0,0,0.3)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 7, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Parabolic shell
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.arc(p.x, p.y - p.z, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#f97316";
    ctx.beginPath();
    ctx.arc(p.x - 1, p.y - p.z - 1, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const angle = Math.atan2(p.vy, p.vx);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.strokeStyle = p.fromEnemy ? "#fca5a5" : "#fef08a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(7, 0);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawParticlesAndText(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  texts: FloatingText[],
) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.z - pt.size / 2, pt.size, pt.size);
  }
  ctx.globalAlpha = 1;

  for (const ft of texts) {
    ctx.globalAlpha = Math.min(1, ft.life * 1.4);
    ctx.fillStyle = ft.color;
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;
}
