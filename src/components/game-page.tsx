import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Coins,
  Flame,
  Gamepad2,
  History,
  Pause,
  Play,
  RotateCw,
  Shield,
  ShoppingBag,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  Zap,
} from "lucide-react";
import { asset, SHOP, type PackId } from "@/lib/shop";
import {
  buildPurchaseNote,
  buildPurchaseWhatsAppUrl,
  computeRank,
  DHUNGRO_REWARDS,
  generateVoucherCode,
  readArcadeState,
  saveArcadeState,
  tierLabel,
  type DhungroPurchase,
  type DhungroReward,
  type GameRun,
  type SavedArcadeState,
} from "@/lib/arcade";
import { arcadeSound } from "@/lib/arcade-sound";

type ItemKind = "puff" | "royal" | "shield" | "chili" | "zigzag" | "meteor" | "crossfire";

type Entity = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: ItemKind;
  radius: number;
  angle: number;
  spin: number;
  phase: number;
  baseX: number;
  grazed?: boolean;
};

type Telegraph = {
  id: number;
  x: number;
  ttl: number;
  maxTtl: number;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

type FloatingText = {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
};

type Afterimage = {
  x: number;
  alpha: number;
};

type RunSummary = {
  score: number;
  durationSec: number;
  maxCombo: number;
  tierReached: number;
  rank: ReturnType<typeof computeRank>;
  puffsCaught: number;
  grazes: number;
  isNewBest: boolean;
};

export type OrderClaimPayload = {
  packId: PackId;
  qty: number;
  note: string;
  rewardName: string;
  code: string;
};

const ARENA_W = 920;
const ARENA_H = 540;
const PLAYER_Y = 472;
const PLAYER_RADIUS = 38;
const DASH_DURATION = 0.21;
const DASH_COOLDOWN = 1.6;
const WAVE_INTERVAL = 12; // Escalate danger tier every 12 seconds

const STARS = Array.from({ length: 48 }, (_, i) => ({
  x: (i * 193 + 47) % ARENA_W,
  y: (i * 109 + 19) % (ARENA_H - 90),
  r: i % 5 === 0 ? 2.1 : i % 3 === 0 ? 1.4 : 0.9,
  speed: 25 + (i % 6) * 18,
  gold: i % 3 === 0,
}));

function isHazard(kind: ItemKind): boolean {
  return kind === "chili" || kind === "zigzag" || kind === "meteor" || kind === "crossfire";
}

function drawDhungroPipe(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  royal: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  if (royal) {
    // Radiant golden aura for Royal Crown Dhungro
    const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 32);
    halo.addColorStop(0, "rgba(255, 232, 120, 0.7)");
    halo.addColorStop(1, "rgba(255, 190, 60, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  const w = royal ? 42 : 34;
  const h = royal ? 19 : 15;
  const grad = ctx.createLinearGradient(-w / 2, -h / 2, -w / 2, h / 2);
  if (royal) {
    grad.addColorStop(0, "#fff8c7");
    grad.addColorStop(0.45, "#ffd447");
    grad.addColorStop(1, "#e07a14");
  } else {
    grad.addColorStop(0, "#ffe896");
    grad.addColorStop(0.5, "#f5ae3d");
    grad.addColorStop(1, "#c46214");
  }

  ctx.shadowColor = royal ? "#ffe875" : "#ffb940";
  ctx.shadowBlur = royal ? 22 : 12;
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, h / 2);
  ctx.fill();

  // Crispy puff ridges
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(130, 52, 8, 0.35)";
  ctx.lineWidth = 1.6;
  for (let rx = -w / 2 + 8; rx < w / 2 - 6; rx += 6.5) {
    ctx.beginPath();
    ctx.moveTo(rx, -h / 2 + 2);
    ctx.lineTo(rx - 1.5, h / 2 - 2);
    ctx.stroke();
  }

  // Hollow pipe opening at the right end (signature Dhungro pipe look!)
  ctx.fillStyle = "#5c2708";
  ctx.beginPath();
  ctx.ellipse(w / 2 - 4, 0, 3.3, h / 2 - 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Specular highlight
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 5, -h / 2 + 2.2, w - 14, 3, 2);
  ctx.fill();

  ctx.restore();
}

function drawShieldCore(ctx: CanvasRenderingContext2D, x: number, y: number, elapsed: number) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(elapsed * 8) * 0.1;
  ctx.scale(pulse, pulse);

  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 26);
  glow.addColorStop(0, "rgba(120, 245, 255, 0.85)");
  glow.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#e0f9ff";
  ctx.fillStyle = "#22d3ee";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(12, -8);
  ctx.lineTo(10, 5);
  ctx.quadraticCurveTo(0, 15, 0, 15);
  ctx.quadraticCurveTo(0, 15, -10, 5);
  ctx.lineTo(-12, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawBlazingChili(
  ctx: CanvasRenderingContext2D,
  item: Entity,
  elapsed: number,
) {
  ctx.save();
  ctx.translate(item.x, item.y);

  if (item.kind === "meteor") {
    // Supersonic meteor fireball
    const trail = ctx.createLinearGradient(0, -52, 0, 18);
    trail.addColorStop(0, "rgba(255, 68, 34, 0)");
    trail.addColorStop(0.6, "rgba(255, 115, 36, 0.7)");
    trail.addColorStop(1, "#fff0a8");
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(0, -56);
    ctx.lineTo(13, 0);
    ctx.closePath();
    ctx.fill();

    ctx.shadowColor = "#ff3b2f";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#ff4136";
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe580";
    ctx.beginPath();
    ctx.arc(0, 2, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (item.kind === "crossfire") {
    ctx.rotate(Math.atan2(item.vy, item.vx));
    ctx.shadowColor = "#ff512f";
    ctx.shadowBlur = 20;
    const flame = ctx.createLinearGradient(-34, 0, 14, 0);
    flame.addColorStop(0, "rgba(255, 60, 40, 0)");
    flame.addColorStop(1, "#ffae36");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-36, 0);
    ctx.lineTo(8, -11);
    ctx.lineTo(14, 0);
    ctx.lineTo(8, 11);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ff2e4c";
    ctx.beginPath();
    ctx.arc(4, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff1a8";
    ctx.beginPath();
    ctx.arc(6, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Stylized blazing Naga Chili (straight or zigzag)
  ctx.rotate(item.angle);
  const flicker = 0.85 + Math.sin(elapsed * 28 + item.phase) * 0.2;

  // Flame halo
  ctx.shadowColor = item.kind === "zigzag" ? "#ff2674" : "#ff4526";
  ctx.shadowBlur = 18 * flicker;

  // Green stem
  ctx.strokeStyle = "#4ade80";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(5, -21, 9, -18);
  ctx.stroke();

  // Curved fiery chili body
  const chiliGrad = ctx.createLinearGradient(0, -14, 0, 18);
  if (item.kind === "zigzag") {
    chiliGrad.addColorStop(0, "#ff2a6d");
    chiliGrad.addColorStop(0.55, "#ff5522");
    chiliGrad.addColorStop(1, "#ffd042");
  } else {
    chiliGrad.addColorStop(0, "#d9142b");
    chiliGrad.addColorStop(0.6, "#ff4824");
    chiliGrad.addColorStop(1, "#ff9e2c");
  }
  ctx.fillStyle = chiliGrad;
  ctx.beginPath();
  ctx.moveTo(-6, -12);
  ctx.quadraticCurveTo(10, -10, 10, 4);
  ctx.quadraticCurveTo(8, 17, -6, 20);
  ctx.quadraticCurveTo(0, 8, -8, -4);
  ctx.closePath();
  ctx.fill();

  // Gloss highlight
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.48)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(2, -8);
  ctx.quadraticCurveTo(6, 1, 3, 9);
  ctx.stroke();

  ctx.restore();
}

function drawPlayerBasket(
  ctx: CanvasRenderingContext2D,
  x: number,
  vx: number,
  dashing: boolean,
  hasShield: boolean,
  invuln: boolean,
  dashRatio: number,
  elapsed: number,
) {
  ctx.save();
  ctx.translate(x, PLAYER_Y);

  // Subtle blink during post-hit invulnerability
  if (invuln && !dashing && Math.floor(elapsed * 20) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  // Slight tilt into movement direction
  const tilt = Math.max(-0.22, Math.min(0.22, vx * 0.00028));
  ctx.rotate(tilt);

  // Dash flame jet glow underneath
  if (dashing) {
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 62);
    aura.addColorStop(0, "rgba(255, 232, 120, 0.72)");
    aura.addColorStop(0.6, "rgba(255, 118, 42, 0.35)");
    aura.addColorStop(1, "rgba(255, 118, 42, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, Math.PI * 2);
    ctx.fill();
  }

  // Energy Shield Dome
  if (hasShield) {
    ctx.save();
    ctx.strokeStyle = "rgba(103, 232, 249, 0.92)";
    ctx.fillStyle = "rgba(34, 211, 238, 0.14)";
    ctx.lineWidth = 2.6;
    ctx.shadowColor = "#22d3ee";
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.arc(0, -4, 48 + Math.sin(elapsed * 8) * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Woven Golden Dhungro Basket body
  ctx.shadowColor = dashing ? "#ffdd66" : "rgba(255, 192, 74, 0.55)";
  ctx.shadowBlur = dashing ? 26 : 14;

  const basketGrad = ctx.createLinearGradient(0, -18, 0, 26);
  basketGrad.addColorStop(0, "#ffd470");
  basketGrad.addColorStop(0.5, "#d8832c");
  basketGrad.addColorStop(1, "#874011");

  ctx.fillStyle = basketGrad;
  ctx.beginPath();
  ctx.moveTo(-36, -12);
  ctx.lineTo(36, -12);
  ctx.lineTo(26, 22);
  ctx.quadraticCurveTo(0, 28, -26, 22);
  ctx.closePath();
  ctx.fill();

  // Woven criss-cross stripes
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(75, 29, 6, 0.42)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-32, 0);
  ctx.lineTo(32, 0);
  ctx.moveTo(-29, 11);
  ctx.lineTo(29, 11);
  for (let bx = -20; bx <= 20; bx += 10) {
    ctx.moveTo(bx, -12);
    ctx.lineTo(bx * 0.78, 22);
  }
  ctx.stroke();

  // Rim highlight
  ctx.fillStyle = "#fff1b8";
  ctx.beginPath();
  ctx.roundRect(-39, -18, 78, 9, 5);
  ctx.fill();

  // Mini Dash Cooldown bar underneath basket
  ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
  ctx.beginPath();
  ctx.roundRect(-24, 31, 48, 4.5, 3);
  ctx.fill();
  ctx.fillStyle = dashRatio >= 1 ? "#ffd858" : "#fb923c";
  ctx.beginPath();
  ctx.roundRect(-24, 31, 48 * Math.min(1, Math.max(0, dashRatio)), 4.5, 3);
  ctx.fill();

  ctx.restore();
}

export function GamePage({
  onHome,
  onShop,
  onClaimOrder,
}: {
  onHome: () => void;
  onShop: () => void;
  onClaimOrder: (payload: OrderClaimPayload) => void;
}) {
  const [saved, setSaved] = useState<SavedArcadeState>(readArcadeState);
  const [phase, setPhase] = useState<"idle" | "playing" | "paused" | "over">("idle");
  const [muted, setMuted] = useState(false);
  const [historyTab, setHistoryTab] = useState<"runs" | "purchases">("runs");
  const [pendingReward, setPendingReward] = useState<DhungroReward | null>(null);
  const [recentPurchase, setRecentPurchase] = useState<DhungroPurchase | null>(null);
  const [lastSummary, setLastSummary] = useState<RunSummary | null>(null);

  // Live HUD state synced smoothly
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    combo: 0,
    tier: 1,
    elapsed: 0,
    shield: false,
    dashReady: true,
    wind: 0,
  });

  const arenaRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef(new Set<string>());
  const pointerTargetXRef = useRef<number | null>(null);
  const dashRequestedRef = useRef(false);
  const pausedRef = useRef(false);

  // Mutable high-frequency game simulation refs
  const simRef = useRef({
    playerX: ARENA_W / 2,
    playerVx: 0,
    lives: 3,
    score: 0,
    combo: 0,
    maxCombo: 0,
    puffsCaught: 0,
    grazes: 0,
    elapsed: 0,
    tier: 1,
    shield: false,
    slowMoTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDir: 1,
    invulnTimer: 0,
    shake: 0,
    hitFlash: 0,
    tierFlash: 0,
    wind: 0,
    windTarget: 0,
    windTimer: 2.2,
    spawnTimer: 0,
    meteorTimer: 2.8,
    crossfireTimer: 4.5,
    nextId: 1,
    items: [] as Entity[],
    telegraphs: [] as Telegraph[],
    particles: [] as Particle[],
    popups: [] as FloatingText[],
    afterimages: [] as Afterimage[],
  });

  useEffect(() => {
    saveArcadeState(saved);
  }, [saved]);

  useEffect(() => {
    arcadeSound.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    pausedRef.current = phase === "paused";
  }, [phase]);

  function addParticles(x: number, y: number, color: string, count: number, speed = 220) {
    const list = simRef.current.particles;
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.9) * speed;
      list.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        size: 2.2 + Math.random() * 4.2,
        color,
      });
    }
    if (list.length > 180) list.splice(0, list.length - 180);
  }

  function addPopup(x: number, y: number, text: string, color: string, scale = 1) {
    simRef.current.popups.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
      scale,
    });
  }

  function triggerDash() {
    if (phase !== "playing") return;
    dashRequestedRef.current = true;
  }

  function startGame() {
    const s = simRef.current;
    s.playerX = ARENA_W / 2;
    s.playerVx = 0;
    s.lives = 3;
    s.score = 0;
    s.combo = 0;
    s.maxCombo = 0;
    s.puffsCaught = 0;
    s.grazes = 0;
    s.elapsed = 0;
    s.tier = 1;
    s.shield = false;
    s.slowMoTimer = 0;
    s.dashTimer = 0;
    s.dashCooldown = 0;
    s.dashDir = 1;
    s.invulnTimer = 0.6;
    s.shake = 0;
    s.hitFlash = 0;
    s.tierFlash = 0.8;
    s.wind = 0;
    s.windTarget = (Math.random() < 0.5 ? -1 : 1) * 70;
    s.windTimer = 3.2;
    s.spawnTimer = 0;
    s.meteorTimer = 1.9; // Sniper meteor strikes VERY EARLY!
    s.crossfireTimer = 3.8; // Crossfire barrage early!
    s.items = [];
    s.telegraphs = [];
    s.particles = [];
    s.popups = [];
    s.afterimages = [];
    pointerTargetXRef.current = null;
    dashRequestedRef.current = false;

    // Immediate opening volley so second 0 is already intense!
    for (let i = 0; i < 4; i += 1) {
      const isChili = i !== 1;
      const x = 110 + i * 225 + (Math.random() * 50 - 25);
      s.items.push({
        id: s.nextId++,
        x,
        y: -25 - i * 48,
        vx: 0,
        vy: isChili ? 560 + Math.random() * 140 : 480,
        kind: isChili ? (i === 2 ? "zigzag" : "chili") : "puff",
        radius: isChili ? 18 : 22,
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 6,
        phase: Math.random() * Math.PI * 2,
        baseX: x,
      });
    }

    setLastSummary(null);
    setHud({
      score: 0,
      lives: 3,
      combo: 0,
      tier: 1,
      elapsed: 0,
      shield: false,
      dashReady: true,
      wind: 0,
    });
    setPhase("playing");
    arcadeSound.playTierUp();
    requestAnimationFrame(() => arenaRef.current?.focus());
  }

  // Render helper used both in live loop & idle preview
  function renderCanvas(canvas: HTMLCanvasElement, s: typeof simRef.current) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== ARENA_W * ratio || canvas.height !== ARENA_H * ratio) {
      canvas.width = ARENA_W * ratio;
      canvas.height = ARENA_H * ratio;
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    // Screen shake transform
    const shakeMag = s.shake > 0 ? s.shake * 12 : 0;
    const ox = shakeMag ? (Math.random() - 0.5) * shakeMag : 0;
    const oy = shakeMag ? (Math.random() - 0.5) * shakeMag : 0;
    ctx.save();
    ctx.translate(ox, oy);

    // Dynamic volcano-night arcade sky shifts hotter with higher danger tier
    const sky = ctx.createLinearGradient(0, 0, 0, ARENA_H);
    if (s.tier >= 4) {
      sky.addColorStop(0, "#170517");
      sky.addColorStop(0.55, "#590b2a");
      sky.addColorStop(1, "#c42818");
    } else if (s.tier === 3) {
      sky.addColorStop(0, "#1c0929");
      sky.addColorStop(0.58, "#631444");
      sky.addColorStop(1, "#d94126");
    } else if (s.tier === 2) {
      sky.addColorStop(0, "#1e0c33");
      sky.addColorStop(0.58, "#58174f");
      sky.addColorStop(1, "#cf482d");
    } else {
      sky.addColorStop(0, "#1d0e36");
      sky.addColorStop(0.58, "#4b1852");
      sky.addColorStop(1, "#bd4934");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, ARENA_W + 40, ARENA_H + 40);

    // Slow-motion frost tint when Frost Shield slows hazards
    if (s.slowMoTimer > 0) {
      ctx.fillStyle = `rgba(34, 211, 238, ${Math.min(0.18, s.slowMoTimer * 0.1)})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // Parallax stars & rising embers
    const speedFactor = 1 + (s.tier - 1) * 0.65;
    for (const st of STARS) {
      const sy = (st.y + s.elapsed * st.speed * speedFactor) % (ARENA_H - 60);
      ctx.globalAlpha = st.gold ? 0.45 : 0.28;
      ctx.fillStyle = st.gold ? "#ffdf78" : "#ffffff";
      ctx.beginPath();
      ctx.arc(st.x, sy, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Speed lines on sides at Tier 2+
    if (s.tier >= 2) {
      ctx.strokeStyle = "rgba(255, 200, 120, 0.12)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const lx = i < 4 ? 14 + i * 16 : ARENA_W - 14 - (i - 4) * 16;
        const ly = ((s.elapsed * (460 + i * 55) + i * 90) % (ARENA_H + 120)) - 100;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 65);
        ctx.stroke();
      }
    }

    // Wind streaks when cross-wind is active
    if (Math.abs(s.wind) > 25) {
      ctx.strokeStyle = "rgba(255, 240, 210, 0.14)";
      ctx.lineWidth = 1.5;
      const dir = Math.sign(s.wind);
      for (let i = 0; i < 6; i += 1) {
        const wy = 90 + i * 68;
        const wx = ((s.elapsed * s.wind * 2.8 + i * 170) % (ARENA_W + 180) + (ARENA_W + 180)) % (ARENA_W + 180) - 90;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + dir * 64, wy);
        ctx.stroke();
      }
    }

    // Horizon glow & player lane track
    ctx.fillStyle = "rgba(255, 186, 82, 0.15)";
    ctx.beginPath();
    ctx.ellipse(ARENA_W / 2, ARENA_H - 25, 560, 96, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 232, 180, 0.24)";
    ctx.setLineDash([10, 12]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(28, PLAYER_Y - 22);
    ctx.lineTo(ARENA_W - 28, PLAYER_Y - 22);
    ctx.stroke();
    ctx.setLineDash([]);

    // Laser targeting telegraphs for incoming Meteor Chillies!
    for (const tel of s.telegraphs) {
      const progress = 1 - tel.ttl / tel.maxTtl;
      const blink = 0.45 + 0.55 * Math.abs(Math.sin(progress * Math.PI * 6));
      ctx.save();
      const beam = ctx.createLinearGradient(tel.x, 0, tel.x, ARENA_H);
      beam.addColorStop(0, `rgba(255, 48, 72, ${0.55 * blink})`);
      beam.addColorStop(1, `rgba(255, 48, 72, ${0.06 * blink})`);
      ctx.fillStyle = beam;
      ctx.fillRect(tel.x - 16, 0, 32, ARENA_H);

      ctx.strokeStyle = `rgba(255, 110, 110, ${0.9 * blink})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(tel.x, 0);
      ctx.lineTo(tel.x, ARENA_H);
      ctx.stroke();
      ctx.setLineDash([]);

      // Warning reticle at top
      ctx.fillStyle = "#ff2e4c";
      ctx.beginPath();
      ctx.arc(tel.x, 28, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff8e8";
      ctx.font = "900 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", tel.x, 29);
      ctx.restore();
    }

    // Dash afterimages
    for (const ghost of s.afterimages) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.42;
      ctx.fillStyle = "#ffd966";
      ctx.beginPath();
      ctx.roundRect(ghost.x - 32, PLAYER_Y - 14, 64, 34, 10);
      ctx.fill();
      ctx.restore();
    }

    // Falling entities
    for (const item of s.items) {
      if (item.kind === "puff") {
        drawDhungroPipe(ctx, item.x, item.y, item.angle, false);
      } else if (item.kind === "royal") {
        drawDhungroPipe(ctx, item.x, item.y, item.angle, true);
      } else if (item.kind === "shield") {
        drawShieldCore(ctx, item.x, item.y, s.elapsed);
      } else {
        drawBlazingChili(ctx, item, s.elapsed);
      }
    }

    // Player basket
    const dashRatio = s.dashCooldown <= 0 ? 1 : 1 - s.dashCooldown / DASH_COOLDOWN;
    drawPlayerBasket(
      ctx,
      s.playerX,
      s.playerVx,
      s.dashTimer > 0,
      s.shield,
      s.invulnTimer > 0,
      dashRatio,
      s.elapsed,
    );

    // Particles
    for (const p of s.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating combat text popups
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of s.popups) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(18 * pop.scale)}px system-ui, sans-serif`;
      ctx.shadowColor = "rgba(0,0,0,0.65)";
      ctx.shadowBlur = 8;
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // Damage flash & Critical low-health pulse vignette
    if (s.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 36, 48, ${s.hitFlash * 0.42})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    } else if (s.lives === 1) {
      const pulse = 0.14 + 0.1 * Math.sin(s.elapsed * 9);
      const vig = ctx.createRadialGradient(ARENA_W / 2, ARENA_H / 2, 180, ARENA_W / 2, ARENA_H / 2, 520);
      vig.addColorStop(0, "rgba(255, 0, 0, 0)");
      vig.addColorStop(1, `rgba(220, 20, 40, ${pulse})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // Tier-up golden flare
    if (s.tierFlash > 0) {
      ctx.fillStyle = `rgba(255, 212, 92, ${s.tierFlash * 0.22})`;
      ctx.fillRect(0, 0, ARENA_W, ARENA_H);
    }

    // In-canvas arcade HUD
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "800 18px system-ui, sans-serif";
    ctx.fillStyle = "#fff8df";
    const hearts = `${"♥".repeat(Math.max(0, s.lives))}${"♡".repeat(Math.max(0, 3 - s.lives))}`;
    ctx.fillStyle = s.lives === 1 ? "#ff5b6e" : "#ff7b8a";
    ctx.fillText(hearts, 22, 18);

    // Tier pill in top-left next to hearts
    const tierTxt = `LV.${s.tier} ${tierLabel(s.tier)}`;
    ctx.font = "900 12px system-ui, sans-serif";
    const pillW = ctx.measureText(tierTxt).width + 18;
    ctx.fillStyle = s.tier >= 4 ? "rgba(239, 68, 68, 0.85)" : "rgba(255, 166, 43, 0.26)";
    ctx.beginPath();
    ctx.roundRect(96, 17, pillW, 23, 999);
    ctx.fill();
    ctx.fillStyle = "#fff5d6";
    ctx.fillText(tierTxt, 105, 22);

    // Combo badge in center top
    if (s.combo >= 2) {
      const mult = Math.min(5, 1 + Math.floor(s.combo / 4));
      ctx.textAlign = "center";
      ctx.font = "900 16px system-ui, sans-serif";
      ctx.fillStyle = "#ffe066";
      ctx.fillText(`${s.combo} COMBO · ×${mult}`, ARENA_W / 2, 18);
    }

    // Score & survival time top-right
    ctx.textAlign = "right";
    ctx.font = "800 17px system-ui, sans-serif";
    ctx.fillStyle = "#fff8df";
    ctx.fillText(`${Math.floor(s.elapsed)}s   ·   ${s.score.toLocaleString()} PTS`, ARENA_W - 22, 18);

    ctx.restore();
  }

  // Initial static canvas paint when idle
  useEffect(() => {
    if (phase === "idle" && canvasRef.current) {
      renderCanvas(canvasRef.current, simRef.current);
    }
  }, [phase]);

  // Main 60 FPS high-difficulty game loop
  useEffect(() => {
    if (phase !== "playing" && phase !== "paused") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase();
      if (k === "p" || k === "escape") {
        event.preventDefault();
        setPhase((cur) => (cur === "playing" ? "paused" : cur === "paused" ? "playing" : cur));
        return;
      }
      if (pausedRef.current) return;
      if (["arrowleft", "arrowright", "a", "d", " ", "shift"].includes(k)) {
        // Only intercept if user isn't typing in an input
        const tag = (document.activeElement?.tagName ?? "").toLowerCase();
        if (tag === "input" || tag === "textarea") return;
        event.preventDefault();
        if (k === " " || k === "shift") {
          dashRequestedRef.current = true;
        } else {
          keysRef.current.add(k);
          pointerTargetXRef.current = null;
        }
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      keysRef.current.delete(event.key.toLowerCase());
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    let animId = 0;
    let lastTime = performance.now();
    let lastHudSync = lastTime;

    const tick = (now: number) => {
      const rawDt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (pausedRef.current) {
        if (canvasRef.current) renderCanvas(canvasRef.current, simRef.current);
        animId = window.requestAnimationFrame(tick);
        return;
      }

      const s = simRef.current;
      s.elapsed += rawDt;

      // Danger Tier escalation every 12 seconds!
      const nextTier = 1 + Math.floor(s.elapsed / WAVE_INTERVAL);
      if (nextTier > s.tier) {
        s.tier = nextTier;
        const waveBonus = 75 * s.tier;
        s.score += waveBonus;
        s.tierFlash = 1;
        s.shake = Math.max(s.shake, 0.65);
        addPopup(ARENA_W / 2, 165, `TIER ${s.tier}: ${tierLabel(s.tier)}! +${waveBonus}`, "#ffd858", 1.45);
        arcadeSound.playTierUp();
      }

      // Timers decay
      if (s.slowMoTimer > 0) s.slowMoTimer = Math.max(0, s.slowMoTimer - rawDt);
      if (s.dashCooldown > 0) s.dashCooldown = Math.max(0, s.dashCooldown - rawDt);
      if (s.dashTimer > 0) s.dashTimer = Math.max(0, s.dashTimer - rawDt);
      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - rawDt);
      if (s.shake > 0) s.shake = Math.max(0, s.shake - rawDt * 2.8);
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - rawDt * 2.5);
      if (s.tierFlash > 0) s.tierFlash = Math.max(0, s.tierFlash - rawDt * 1.6);

      // Dynamic cross-wind shifts (intensifies at higher tiers!)
      s.windTimer -= rawDt;
      if (s.windTimer <= 0) {
        s.windTimer = Math.max(2.0, 4.2 - s.tier * 0.35);
        const maxWind = 65 + s.tier * 42;
        s.windTarget = (Math.random() * 2 - 1) * maxWind;
      }
      s.wind += (s.windTarget - s.wind) * Math.min(1, rawDt * 2.2);

      // Movement (Keyboard or direct Pointer/Touch tracking)
      const moveDir =
        Number(keysRef.current.has("arrowright") || keysRef.current.has("d")) -
        Number(keysRef.current.has("arrowleft") || keysRef.current.has("a"));

      if (moveDir !== 0) {
        s.dashDir = moveDir;
      } else if (pointerTargetXRef.current !== null) {
        const diff = pointerTargetXRef.current - s.playerX;
        if (Math.abs(diff) > 4) s.dashDir = Math.sign(diff);
      }

      // Trigger Hyper-Dash
      if (dashRequestedRef.current) {
        dashRequestedRef.current = false;
        if (s.dashCooldown <= 0) {
          s.dashTimer = DASH_DURATION;
          s.dashCooldown = DASH_COOLDOWN;
          s.invulnTimer = Math.max(s.invulnTimer, DASH_DURATION + 0.06);
          addParticles(s.playerX, PLAYER_Y, "#ffe066", 14, 240);
          addPopup(s.playerX, PLAYER_Y - 40, "HYPER DASH!", "#ffe066", 0.95);
          arcadeSound.playDash();
        }
      }

      const prevX = s.playerX;
      if (s.dashTimer > 0) {
        s.playerX += s.dashDir * 1420 * rawDt;
        s.afterimages.push({ x: s.playerX, alpha: 0.9 });
      } else if (moveDir !== 0) {
        s.playerX += moveDir * 720 * rawDt;
      } else if (pointerTargetXRef.current !== null) {
        const diff = pointerTargetXRef.current - s.playerX;
        const maxStep = 940 * rawDt;
        s.playerX += Math.max(-maxStep, Math.min(maxStep, diff * 16 * rawDt));
      }

      s.playerX = Math.max(44, Math.min(ARENA_W - 44, s.playerX));
      s.playerVx = (s.playerX - prevX) / Math.max(rawDt, 0.001);

      // Update afterimages
      for (let i = s.afterimages.length - 1; i >= 0; i -= 1) {
        s.afterimages[i].alpha -= rawDt * 5.2;
        if (s.afterimages[i].alpha <= 0) s.afterimages.splice(i, 1);
      }

      // VERY HIGH DIFFICULTY SPAWNING RIGHT FROM SECOND 0!
      const hazardTimeScale = s.slowMoTimer > 0 ? 0.5 : 1;
      const baseSpawnInterval = Math.max(0.105, 0.205 - (s.tier - 1) * 0.022 - s.elapsed * 0.0012);
      s.spawnTimer -= rawDt * hazardTimeScale;

      while (s.spawnTimer <= 0) {
        s.spawnTimer += baseSpawnInterval;

        // Burst spawn chance increases with tier (starts at 22% right from Tier 1!)
        const burstCount = Math.random() < Math.min(0.55, 0.22 + (s.tier - 1) * 0.08) ? 2 : 1;
        for (let b = 0; b < burstCount; b += 1) {
          const roll = Math.random();
          let kind: ItemKind = "puff";
          // ~53% hazards right from the start, scaling up to ~64% at high tiers!
          const hazardRatio = Math.min(0.64, 0.52 + (s.tier - 1) * 0.03);
          if (roll < hazardRatio) {
            kind = Math.random() < 0.38 + s.tier * 0.04 ? "zigzag" : "chili";
          } else if (roll < hazardRatio + 0.075) {
            kind = "royal";
          } else if (roll < hazardRatio + 0.098 && !s.shield) {
            kind = "shield";
          } else {
            kind = "puff";
          }

          const x = 48 + Math.random() * (ARENA_W - 96);
          const baseSpeed = isHazard(kind)
            ? 560 + Math.random() * 250 + (s.tier - 1) * 95 + s.elapsed * 3.8
            : 430 + Math.random() * 170 + (s.tier - 1) * 55;

          s.items.push({
            id: s.nextId++,
            x,
            y: -28 - b * 36,
            vx: 0,
            vy: baseSpeed,
            kind,
            radius: kind === "royal" ? 24 : isHazard(kind) ? 17 : 21,
            angle: Math.random() * Math.PI * 2,
            spin: (Math.random() - 0.5) * 6.5,
            phase: Math.random() * Math.PI * 2,
            baseX: x,
          });
        }
      }

      // Laser-telegraphed Sniper Ember Meteors (targets player's current lane!)
      s.meteorTimer -= rawDt * hazardTimeScale;
      if (s.meteorTimer <= 0) {
        s.meteorTimer = Math.max(0.85, 2.5 - (s.tier - 1) * 0.35);
        const lockX = Math.max(54, Math.min(ARENA_W - 54, s.playerX + (Math.random() - 0.5) * 34));
        const ttl = Math.max(0.45, 0.68 - (s.tier - 1) * 0.04);
        s.telegraphs.push({ id: s.nextId++, x: lockX, ttl, maxTtl: ttl });
        arcadeSound.playWarning();
      }

      // Crossfire sweeping diagonal spice orbs from arena edges!
      s.crossfireTimer -= rawDt * hazardTimeScale;
      if (s.crossfireTimer <= 0) {
        s.crossfireTimer = Math.max(1.25, 3.4 - (s.tier - 1) * 0.42);
        const fromLeft = Math.random() < 0.5;
        const startX = fromLeft ? -16 : ARENA_W + 16;
        const startY = 90 + Math.random() * 180;
        const targetX = Math.max(80, Math.min(ARENA_W - 80, s.playerX));
        const dx = targetX - startX;
        const dy = PLAYER_Y - startY;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = 610 + s.tier * 75;
        s.items.push({
          id: s.nextId++,
          x: startX,
          y: startY,
          vx: (dx / dist) * spd,
          vy: (dy / dist) * spd,
          kind: "crossfire",
          radius: 14,
          angle: 0,
          spin: 0,
          phase: 0,
          baseX: startX,
        });
      }

      // Update laser telegraphs -> spawn supersonic meteors
      for (let i = s.telegraphs.length - 1; i >= 0; i -= 1) {
        const tel = s.telegraphs[i];
        tel.ttl -= rawDt * hazardTimeScale;
        if (tel.ttl <= 0) {
          s.items.push({
            id: s.nextId++,
            x: tel.x,
            y: -20,
            vx: 0,
            vy: 1080 + s.tier * 110,
            kind: "meteor",
            radius: 17,
            angle: 0,
            spin: 0,
            phase: 0,
            baseX: tel.x,
          });
          s.telegraphs.splice(i, 1);
        }
      }

      // Update entities & check collisions + graze near-misses
      const nextItems: Entity[] = [];
      for (const item of s.items) {
        const itemDt = isHazard(item.kind) ? rawDt * hazardTimeScale : rawDt;
        item.y += item.vy * itemDt;
        item.angle += item.spin * itemDt;

        if (item.kind === "zigzag") {
          item.phase += itemDt * (6.2 + s.tier * 0.5);
          item.baseX += s.wind * 0.45 * itemDt;
          item.x = Math.max(32, Math.min(ARENA_W - 32, item.baseX + Math.sin(item.phase) * (54 + s.tier * 7)));
        } else if (item.kind === "crossfire") {
          item.x += item.vx * itemDt;
        } else if (item.kind !== "meteor") {
          item.x = Math.max(28, Math.min(ARENA_W - 28, item.x + s.wind * 0.4 * itemDt));
        }

        const dx = item.x - s.playerX;
        const dy = item.y - PLAYER_Y;
        const dist = Math.hypot(dx, dy);
        const hitRadius = isHazard(item.kind) ? PLAYER_RADIUS * 0.68 + item.radius : PLAYER_RADIUS + item.radius;

        if (dist < hitRadius) {
          if (!isHazard(item.kind)) {
            if (item.kind === "shield") {
              s.shield = true;
              s.slowMoTimer = 2.2;
              s.score += 30;
              addParticles(item.x, item.y, "#38bdf8", 20, 260);
              addPopup(item.x, item.y - 16, "SHIELD + FREEZE!", "#67e8f9", 1.15);
              arcadeSound.playShield();
            } else {
              s.combo += 1;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.puffsCaught += 1;
              const comboMult = Math.min(5, 1 + Math.floor(s.combo / 4));
              const tierMult = s.tier >= 4 ? 2 : s.tier >= 3 ? 1.5 : 1;
              const basePts = item.kind === "royal" ? 45 : 15;
              const gained = Math.round(basePts * comboMult * tierMult);
              s.score += gained;
              if (item.kind === "royal") {
                addParticles(item.x, item.y, "#fff099", 24, 300);
                addPopup(item.x, item.y - 14, `ROYAL +${gained}!`, "#ffe46b", 1.3);
                arcadeSound.playGoldenCatch();
              } else {
                addParticles(item.x, item.y, "#ffbf47", 11, 200);
                addPopup(item.x, item.y - 12, `+${gained}`, "#ffdf78", 1);
                arcadeSound.playCatch(s.combo);
              }
            }
            continue;
          }

          // Hazard hit!
          if (s.invulnTimer <= 0) {
            if (s.shield) {
              s.shield = false;
              s.invulnTimer = 0.9;
              s.shake = 0.7;
              addParticles(s.playerX, PLAYER_Y, "#67e8f9", 26, 320);
              addPopup(s.playerX, PLAYER_Y - 34, "SHIELD BLOCKED!", "#67e8f9", 1.2);
              arcadeSound.playShieldBreak();
            } else {
              s.lives -= 1;
              s.combo = 0;
              s.invulnTimer = 1.05;
              s.shake = 1.15;
              s.hitFlash = 1;
              addParticles(s.playerX, PLAYER_Y, "#ff3b2f", 30, 340);
              addPopup(s.playerX, PLAYER_Y - 34, "-1 HEART!", "#ff6b7a", 1.25);
              arcadeSound.playHit();
            }
            continue;
          }
        } else if (isHazard(item.kind) && !item.grazed && dist < hitRadius + 36) {
          // Exciting Near-Miss / Graze reward!
          item.grazed = true;
          s.grazes += 1;
          s.combo += 1;
          s.maxCombo = Math.max(s.maxCombo, s.combo);
          s.dashCooldown = Math.max(0, s.dashCooldown - 0.35);
          s.score += 15;
          addParticles(
            (item.x + s.playerX) / 2,
            (item.y + PLAYER_Y) / 2,
            "#38bdf8",
            7,
            160,
          );
          addPopup(s.playerX, PLAYER_Y - 52, "GRAZE +15", "#7dd3fc", 0.88);
          arcadeSound.playGraze();
        }

        // Remove offscreen items
        if (item.y < ARENA_H + 50 && item.x > -70 && item.x < ARENA_W + 70) {
          nextItems.push(item);
        } else if (item.kind === "royal" && item.y >= ARENA_H + 50) {
          // Missing a Royal Dhungro cools down combo slightly
          s.combo = Math.max(0, Math.floor(s.combo / 2));
        }
      }
      s.items = nextItems;

      // Update particles
      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const p = s.particles[i];
        p.life -= rawDt;
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        p.vy += 420 * rawDt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }

      // Update floating popups
      for (let i = s.popups.length - 1; i >= 0; i -= 1) {
        const pop = s.popups[i];
        pop.life -= rawDt;
        pop.y -= 56 * rawDt;
        if (pop.life <= 0) s.popups.splice(i, 1);
      }

      // Render smooth 60fps frame
      if (canvasRef.current) {
        renderCanvas(canvasRef.current, s);
      }

      // Sync React HUD at ~15fps to avoid unnecessary React re-renders
      if (now - lastHudSync > 65) {
        lastHudSync = now;
        setHud({
          score: s.score,
          lives: s.lives,
          combo: s.combo,
          tier: s.tier,
          elapsed: Math.floor(s.elapsed),
          shield: s.shield,
          dashReady: s.dashCooldown <= 0,
          wind: Math.round(s.wind),
        });
      }

      // Game Over check
      if (s.lives <= 0) {
        const finalScore = s.score;
        const durationSec = Math.floor(s.elapsed);
        const rank = computeRank(finalScore, s.tier);
        const runEntry: GameRun = {
          id: `run-${Date.now()}`,
          score: finalScore,
          date: new Date().toISOString(),
          durationSec,
          maxCombo: Math.max(1, s.maxCombo),
          tierReached: s.tier,
          rank,
          puffsCaught: s.puffsCaught,
          grazes: s.grazes,
        };

        setSaved((current) => {
          const isNewBest = finalScore > current.best && finalScore > 0;
          setLastSummary({
            score: finalScore,
            durationSec,
            maxCombo: runEntry.maxCombo,
            tierReached: s.tier,
            rank,
            puffsCaught: s.puffsCaught,
            grazes: s.grazes,
            isNewBest,
          });
          return {
            ...current,
            points: current.points + finalScore,
            lifetimePoints: current.lifetimePoints + finalScore,
            best: Math.max(current.best, finalScore),
            bestCombo: Math.max(current.bestCombo, runEntry.maxCombo),
            bestTime: Math.max(current.bestTime, durationSec),
            totalRuns: current.totalRuns + 1,
            history: [runEntry, ...current.history].slice(0, 25),
          };
        });

        setHud({
          score: finalScore,
          lives: 0,
          combo: 0,
          tier: s.tier,
          elapsed: durationSec,
          shield: false,
          dashReady: false,
          wind: 0,
        });
        setPhase("over");
        arcadeSound.playGameOver();
        return;
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      keysRef.current.clear();
    };
  }, [phase]);

  function handleCanvasPointer(event: React.PointerEvent<HTMLCanvasElement>) {
    if (phase !== "playing") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * ARENA_W;
    pointerTargetXRef.current = Math.max(44, Math.min(ARENA_W - 44, x));
  }

  function confirmRedeem(reward: DhungroReward) {
    if (saved.points < reward.pointsCost) return;
    const purchase: DhungroPurchase = {
      id: `buy-${Date.now()}`,
      rewardId: reward.id,
      packId: reward.packId,
      qty: reward.qty,
      rewardName: reward.name,
      pointsCost: reward.pointsCost,
      code: generateVoucherCode(reward.id),
      date: new Date().toISOString(),
    };
    setSaved((cur) => {
      if (cur.points < reward.pointsCost) return cur;
      return {
        ...cur,
        points: cur.points - reward.pointsCost,
        purchases: [purchase, ...cur.purchases].slice(0, 25),
      };
    });
    arcadeSound.playPurchase();
    setPendingReward(null);
    setRecentPurchase(purchase);
    setHistoryTab("purchases");
  }

  function sendPurchaseToWebsiteOrder(purchase: DhungroPurchase) {
    onClaimOrder({
      packId: purchase.packId,
      qty: purchase.qty,
      note: buildPurchaseNote(purchase),
      rewardName: purchase.rewardName,
      code: purchase.code,
    });
  }

  const nextUnlockReward = DHUNGRO_REWARDS.find((r) => r.pointsCost > saved.points) ?? DHUNGRO_REWARDS[DHUNGRO_REWARDS.length - 1];
  const progressPct = Math.min(100, Math.round((saved.points / nextUnlockReward.pointsCost) * 100));

  return (
    <main className="game-page min-h-dvh" ref={arenaRef} tabIndex={-1} aria-label="Dhunro Inferno arcade game">
      <div className="game-shell">
        <header className="game-header">
          <button type="button" className="game-back" onClick={onHome}>
            <ArrowLeft size={18} />
            <span>Back to pasal</span>
          </button>

          <div className="game-brand">
            <span className="game-brand-icon">
              <Gamepad2 size={19} />
            </span>
            <span>ACHARYA ARCADE</span>
          </div>

          <div className="game-header-actions">
            <button
              type="button"
              className="game-icon-btn"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute game audio" : "Mute game audio"}
              title={muted ? "Unmute sound" : "Mute sound"}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            </button>
            <button type="button" className="game-shop-link" onClick={onShop}>
              <ShoppingBag size={16} />
              <span>Order Dhungro</span>
            </button>
          </div>
        </header>

        <section className="game-intro">
          <p className="game-eyebrow">
            <Flame size={15} />
            VERY HIGH DIFFICULTY FROM SECOND ZERO · ENDLESS SURVIVAL
          </p>
          <h1>
            Dhunro <span>Inferno</span>
          </h1>
          <p>
            No warm-up. No mercy. Catch golden Corn Puff Pipes, graze blazing Naga chillies, hyper-dash through laser meteors, and turn your points into real Dhungro from {SHOP.name}.
          </p>
        </section>

        {/* Live Telemetry & Wallet */}
        <section className="game-scoreboard" aria-label="Game statistics and points wallet">
          <div className="score-card-gold">
            <span><Coins size={12} /> SPENDABLE POINTS</span>
            <strong>{saved.points.toLocaleString()}</strong>
            <small>{saved.points >= DHUNGRO_REWARDS[0].pointsCost ? "Ready to buy Dhungro!" : `${DHUNGRO_REWARDS[0].pointsCost - saved.points} pts to Snack Bag`}</small>
          </div>
          <div>
            <span><Trophy size={12} /> PERSONAL BEST</span>
            <strong>{saved.best.toLocaleString()}</strong>
            <small>{saved.bestTime ? `Longest run: ${saved.bestTime}s` : "Set your first record"}</small>
          </div>
          <div>
            <span><Zap size={12} /> LIVE RUN</span>
            <strong>{hud.score.toLocaleString()}</strong>
            <small>LV.{hud.tier} {tierLabel(hud.tier)} · {hud.elapsed}s</small>
          </div>
          <div>
            <span><Flame size={12} /> LIFETIME EARNED</span>
            <strong>{saved.lifetimePoints.toLocaleString()}</strong>
            <small>{saved.totalRuns} runs · {saved.purchases.length} redeemed</small>
          </div>
        </section>

        {/* Main 60FPS Game Arena */}
        <section className="game-arena-card" aria-label="Game arena">
          <div className="game-arena-topline">
            <span className="arena-status-pill">
              <Flame size={14} />
              TIER {hud.tier}: {tierLabel(hud.tier)}
              {hud.shield && <em className="shield-pill"><Shield size={12} /> SHIELD ON</em>}
              {Math.abs(hud.wind) > 25 && (
                <em className="wind-pill">
                  <Wind size={12} /> {hud.wind > 0 ? "WIND →" : "← WIND"}
                </em>
              )}
            </span>
            <div className="arena-topline-right">
              <span className="controls-hint">Mouse / Touch Drag · ← → / A D · Space = Hyper-Dash</span>
              {(phase === "playing" || phase === "paused") && (
                <button
                  type="button"
                  className="game-pause-btn"
                  onClick={() => setPhase((p) => (p === "playing" ? "paused" : "playing"))}
                >
                  {phase === "paused" ? <Play size={13} /> : <Pause size={13} />}
                  {phase === "paused" ? "Resume" : "Pause"}
                </button>
              )}
            </div>
          </div>

          <div className="game-canvas-wrap">
            <canvas
              ref={canvasRef}
              className="game-canvas"
              onPointerDown={(e) => {
                if (e.button === 2) {
                  triggerDash();
                } else {
                  handleCanvasPointer(e);
                }
              }}
              onPointerMove={(e) => {
                if (e.buttons > 0 || e.pointerType === "mouse") {
                  handleCanvasPointer(e);
                }
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                triggerDash();
              }}
              aria-label="Dhunro Inferno game canvas"
            />

            {phase === "idle" && (
              <div className="game-overlay">
                <span className="game-overlay-badge">EXTREME START · LV.1 BRUTAL</span>
                <h2>Enter the Puff Storm</h2>
                <p>
                  High-speed blazing chillies, swaying flames, cross-wind gusts, and laser-locked meteors launch at full intensity on second 0. Use <b>Hyper-Dash (Space)</b> and <b>Near-Miss Grazes</b> to survive!
                </p>
                <button className="game-start" type="button" onClick={startGame}>
                  <Flame size={18} /> Launch Brutal Run
                </button>
              </div>
            )}

            {phase === "paused" && (
              <div className="game-overlay">
                <span className="game-overlay-badge">PAUSED</span>
                <h2>Catch your breath</h2>
                <p>Tier {hud.tier} ({tierLabel(hud.tier)}) · {hud.score.toLocaleString()} pts so far.</p>
                <div className="game-overlay-actions">
                  <button className="game-start" type="button" onClick={() => setPhase("playing")}>
                    <Play size={18} /> Resume Inferno
                  </button>
                  <button className="game-secondary-btn" type="button" onClick={startGame}>
                    <RotateCw size={16} /> Restart
                  </button>
                </div>
              </div>
            )}

            {phase === "over" && lastSummary && (
              <div className="game-overlay">
                <div className="game-rank-seal" data-rank={lastSummary.rank}>
                  {lastSummary.rank}
                </div>
                {lastSummary.isNewBest && (
                  <span className="game-overlay-badge new-best">NEW PERSONAL BEST!</span>
                )}
                <h2>{lastSummary.score >= 250 ? "Legendary Crunch!" : "Scorched by the Chillies!"}</h2>
                <p>
                  Added <b>+{lastSummary.score.toLocaleString()} points</b> to your Dhungro wallet · Survived <b>{lastSummary.durationSec}s</b> · Peak <b>LV.{lastSummary.tierReached} {tierLabel(lastSummary.tierReached)}</b> · Max <b>×{lastSummary.maxCombo}</b> combo ({lastSummary.grazes} grazes).
                </p>
                <div className="game-overlay-actions">
                  <button className="game-start" type="button" onClick={startGame}>
                    <Zap size={18} /> Run It Back
                  </button>
                  <a className="game-secondary-btn" href="#dhungro-points-store">
                    <ShoppingBag size={16} /> Buy Dhungro ({saved.points.toLocaleString()} pts)
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Touch + Dash Controls */}
          <div className="game-controls" aria-label="Game controls">
            <button
              type="button"
              onPointerDown={() => {
                pointerTargetXRef.current = null;
                keysRef.current.add("arrowleft");
              }}
              onPointerUp={() => keysRef.current.delete("arrowleft")}
              onPointerLeave={() => keysRef.current.delete("arrowleft")}
              onPointerCancel={() => keysRef.current.delete("arrowleft")}
              aria-label="Move left"
            >
              ←
            </button>
            <button
              type="button"
              className={`game-dash-btn ${hud.dashReady ? "ready" : "cooling"}`}
              onClick={triggerDash}
              disabled={phase !== "playing" || !hud.dashReady}
            >
              <Zap size={15} />
              <span>{hud.dashReady ? "HYPER-DASH (SPACE)" : "RECHARGING…"}</span>
            </button>
            <button
              type="button"
              onPointerDown={() => {
                pointerTargetXRef.current = null;
                keysRef.current.add("arrowright");
              }}
              onPointerUp={() => keysRef.current.delete("arrowright")}
              onPointerLeave={() => keysRef.current.delete("arrowright")}
              onPointerCancel={() => keysRef.current.delete("arrowright")}
              aria-label="Move right"
            >
              →
            </button>
          </div>

          <div className="game-rules">
            <span><Sparkles size={13} /> Golden Dhungro: <b>+15 × Combo</b></span>
            <span><Trophy size={13} /> Royal Crown Pipe: <b>+45 × Combo</b></span>
            <span><Shield size={13} /> Frost Shield: <b>1-Hit Armor + Slow-Mo</b></span>
            <span><Zap size={13} /> Near-Miss Graze: <b>+15 & Faster Dash</b></span>
            <span><Flame size={13} /> Laser Meteor / Chillies: <b>−1 Heart</b></span>
          </div>
        </section>

        {/* BUY DHUNGRO WITH POINTS STOREFRONT */}
        <section id="dhungro-points-store" className="game-store-section" aria-labelledby="points-store-heading">
          <div className="game-store-header">
            <div>
              <p className="game-eyebrow"><ShoppingBag size={14} /> REDEEM POINTS FOR REAL DHUNGRO</p>
              <h2 id="points-store-heading">Buy Dhungro with your Arcade Points</h2>
              <p>
                Every point you collect goes straight into your wallet. Unlock a Dhungro pack below, generate your voucher code, and complete your order directly on {SHOP.name}.
              </p>
            </div>
            <div className="game-wallet-pill">
              <span className="wallet-label">AVAILABLE BALANCE</span>
              <strong><Coins size={19} /> {saved.points.toLocaleString()} pts</strong>
              <div className="wallet-progress">
                <div className="wallet-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <small>
                {saved.points >= nextUnlockReward.pointsCost
                  ? "All Dhungro tiers unlocked!"
                  : `${progressPct}% toward ${nextUnlockReward.name}`}
              </small>
            </div>
          </div>

          <div className="game-rewards-grid">
            {DHUNGRO_REWARDS.map((reward) => {
              const canBuy = saved.points >= reward.pointsCost;
              const pct = Math.min(100, Math.round((saved.points / reward.pointsCost) * 100));
              const needed = Math.max(0, reward.pointsCost - saved.points);
              return (
                <article key={reward.id} className={`reward-card ${canBuy ? "unlocked" : ""}`}>
                  <div className="reward-card-media">
                    <img src={asset(reward.image)} alt={reward.name} loading="lazy" />
                    <span className="reward-badge">{reward.badge}</span>
                    <span className="reward-cost-chip">
                      <Coins size={13} /> {reward.pointsCost.toLocaleString()} pts
                    </span>
                  </div>
                  <div className="reward-card-body">
                    <span className="reward-tagline">{reward.tagline}</span>
                    <h3>{reward.name}</h3>
                    <p>{reward.description}</p>
                    <div className="reward-progress-bar" aria-hidden="true">
                      <div style={{ width: `${pct}%` }} />
                    </div>
                    <div className="reward-card-footer">
                      <span className="reward-status-text">
                        {canBuy ? "Unlocked · Ready to redeem" : `Need ${needed.toLocaleString()} more pts`}
                      </span>
                      <button
                        type="button"
                        className={`reward-buy-btn ${canBuy ? "ready" : ""}`}
                        disabled={!canBuy}
                        onClick={() => setPendingReward(reward)}
                      >
                        <ShoppingBag size={15} />
                        {canBuy ? "Buy with Points" : "Locked"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="game-store-disclaimer">
            Redeeming points generates a verified arcade voucher code saved in your history. Present or submit it via our website order form or WhatsApp so {SHOP.name} can confirm fulfillment.
          </p>
        </section>

        {/* HISTORY & REDEMPTIONS DASHBOARD */}
        <section className="game-panel game-history-panel game-history-full" aria-label="Arcade history and purchases">
          <div className="game-history-heading">
            <div>
              <p className="game-eyebrow"><History size={14} /> ARCADE LOGBOOK</p>
              <h2>Collected Points, Run History & Dhungro Orders</h2>
            </div>
            <div className="game-history-tabs" role="tablist" aria-label="History views">
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === "runs"}
                className={historyTab === "runs" ? "active" : ""}
                onClick={() => setHistoryTab("runs")}
              >
                <Trophy size={14} /> Run History ({saved.history.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={historyTab === "purchases"}
                className={historyTab === "purchases" ? "active" : ""}
                onClick={() => setHistoryTab("purchases")}
              >
                <ShoppingBag size={14} /> Dhungro Bought ({saved.purchases.length})
              </button>
            </div>
          </div>

          {historyTab === "runs" ? (
            saved.history.length ? (
              <ol className="game-history-list">
                {saved.history.map((run, index) => (
                  <li key={run.id}>
                    <span className="game-history-place">{String(index + 1).padStart(2, "0")}</span>
                    <span className="history-rank-pill" data-rank={run.rank}>{run.rank}</span>
                    <span className="history-main-col">
                      <b>+{run.score.toLocaleString()} pts</b>
                      <small>
                        Survived {run.durationSec}s · LV.{run.tierReached} {tierLabel(run.tierReached)} · Max ×{run.maxCombo} combo · {run.puffsCaught} puffs · {run.grazes} grazes
                      </small>
                    </span>
                    <span className="history-date">
                      {new Date(run.date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="game-empty-history">No runs recorded yet. Launch your first brutal run above to start stacking points!</p>
            )
          ) : saved.purchases.length ? (
            <ol className="game-history-list purchase-list">
              {saved.purchases.map((purchase) => (
                <li key={purchase.id}>
                  <span className="purchase-icon-badge"><ShoppingBag size={16} /></span>
                  <span className="history-main-col">
                    <b>
                      {purchase.rewardName} <span className="voucher-code-chip">{purchase.code}</span>
                    </b>
                    <small>
                      −{purchase.pointsCost.toLocaleString()} pts redeemed · {new Date(purchase.date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    </small>
                  </span>
                  <div className="purchase-row-actions">
                    <button
                      type="button"
                      className="purchase-action-primary"
                      onClick={() => sendPurchaseToWebsiteOrder(purchase)}
                    >
                      Order on Site <ArrowUpRight size={14} />
                    </button>
                    <a
                      className="purchase-action-secondary"
                      href={buildPurchaseWhatsAppUrl(purchase, saved.points)}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      WhatsApp
                    </a>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="game-empty-history">
              You haven’t bought any Dhungro with points yet. Collect 250+ points and redeem your first Snack Bag above!
            </p>
          )}

          <div className="game-history-footer">
            <span><Coins size={14} /> {saved.points.toLocaleString()} spendable · {saved.lifetimePoints.toLocaleString()} lifetime pts</span>
            <span><Trophy size={14} /> Best combo: ×{saved.bestCombo || 0} · Longest survival: {saved.bestTime || 0}s</span>
            <span><RotateCw size={14} /> Auto-saved on this device</span>
          </div>
        </section>

        <footer className="game-footer">
          <span>{SHOP.name.toUpperCase()} · {SHOP.city.toUpperCase()} ARCADE</span>
          <button type="button" onClick={onHome}>Back to the pasal homepage</button>
        </footer>
      </div>

      {/* Confirm Points Purchase Modal */}
      {pendingReward && (
        <div className="arcade-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm Dhungro redemption">
          <div className="arcade-modal">
            <span className="game-overlay-badge">CONFIRM POINTS PURCHASE</span>
            <h3>Buy {pendingReward.name}?</h3>
            <p>
              You are spending <b>{pendingReward.pointsCost.toLocaleString()} points</b> to unlock a voucher for <b>{pendingReward.name}</b> from {SHOP.name}.
            </p>
            <div className="arcade-modal-summary">
              <div><span>Current Balance</span><b>{saved.points.toLocaleString()} pts</b></div>
              <div><span>Cost</span><b className="cost-highlight">−{pendingReward.pointsCost.toLocaleString()} pts</b></div>
              <div><span>Remaining After</span><b>{(saved.points - pendingReward.pointsCost).toLocaleString()} pts</b></div>
            </div>
            <div className="arcade-modal-actions">
              <button type="button" className="game-start" onClick={() => confirmRedeem(pendingReward)}>
                <Check size={17} /> Confirm & Generate Voucher
              </button>
              <button type="button" className="game-secondary-btn" onClick={() => setPendingReward(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Purchase Success & Instant Order Modal */}
      {recentPurchase && (
        <div className="arcade-modal-backdrop" role="dialog" aria-modal="true" aria-label="Dhungro voucher ready">
          <div className="arcade-modal success">
            <span className="game-overlay-badge new-best">DHUNGRO UNLOCKED!</span>
            <h3>{recentPurchase.rewardName}</h3>
            <p>
              Your arcade voucher has been saved to your purchase history. Complete your order on the website now or send it directly on WhatsApp!
            </p>
            <div className="voucher-ticket">
              <span>YOUR VOUCHER CODE</span>
              <strong>{recentPurchase.code}</strong>
              <small>{recentPurchase.pointsCost.toLocaleString()} pts redeemed · Qty: {recentPurchase.qty}</small>
            </div>
            <div className="arcade-modal-actions">
              <button
                type="button"
                className="game-start"
                onClick={() => {
                  const p = recentPurchase;
                  setRecentPurchase(null);
                  sendPurchaseToWebsiteOrder(p);
                }}
              >
                <ShoppingBag size={17} /> Complete Order on Website
              </button>
              <a
                className="game-secondary-btn"
                href={buildPurchaseWhatsAppUrl(recentPurchase, saved.points)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Claim via WhatsApp <ArrowUpRight size={15} />
              </a>
              <button type="button" className="arcade-modal-dismiss" onClick={() => setRecentPurchase(null)}>
                Keep playing
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
