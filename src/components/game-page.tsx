import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  Coins,
  Flame,
  Gamepad2,
  History,
  Lock,
  Leaf,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCw,
  Shield,
  ShoppingBag,
  Sparkles,
  Sprout,
  Trophy,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from "lucide-react";
import { CozyKeepGame } from "./cozy-keep-game";
import { asset, createIdempotencyKey, SHOP, type PackId } from "@/lib/shop";
import {
  ARCADE_UPDATE_EVENT,
  buildPurchaseNote,
  buildPurchaseWhatsAppUrl,
  computeRank,
  DHUNGRO_REWARDS,
  emptyArcadeState,
  formatPoints,
  readArcadeState,
  roundPoints,
  saveArcadeState,
  tierLabel,
  type DhungroPurchase,
  type DhungroReward,
  type GameRun,
  type SavedArcadeState,
} from "@/lib/arcade";
import { arcadeSound } from "@/lib/arcade-sound";
import { CozyKeepGame } from "@/components/cozy-keep-game";
import { supabase } from "@/lib/supabase";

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

const PLAYER_RADIUS = 38;
const DASH_DURATION = 0.21;
const DASH_COOLDOWN = 1.6;
const WAVE_INTERVAL = 12;

const STARS = Array.from({ length: 64 }, (_, i) => ({
  u: ((i * 193 + 47) % 1000) / 1000,
  v: ((i * 109 + 19) % 1000) / 1000,
  r: i % 5 === 0 ? 2.2 : i % 3 === 0 ? 1.5 : 0.9,
  speed: 26 + (i % 6) * 20,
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
    const halo = ctx.createRadialGradient(0, 0, 6, 0, 0, 34);
    halo.addColorStop(0, "rgba(255, 232, 120, 0.75)");
    halo.addColorStop(1, "rgba(255, 190, 60, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  const w = royal ? 44 : 36;
  const h = royal ? 20 : 16;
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

  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(130, 52, 8, 0.35)";
  ctx.lineWidth = 1.6;
  for (let rx = -w / 2 + 8; rx < w / 2 - 6; rx += 6.5) {
    ctx.beginPath();
    ctx.moveTo(rx, -h / 2 + 2);
    ctx.lineTo(rx - 1.5, h / 2 - 2);
    ctx.stroke();
  }

  ctx.fillStyle = "#5c2708";
  ctx.beginPath();
  ctx.ellipse(w / 2 - 4, 0, 3.3, h / 2 - 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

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

function drawBlazingChili(ctx: CanvasRenderingContext2D, item: Entity, elapsed: number) {
  ctx.save();
  ctx.translate(item.x, item.y);

  if (item.kind === "meteor") {
    const trail = ctx.createLinearGradient(0, -56, 0, 18);
    trail.addColorStop(0, "rgba(255, 68, 34, 0)");
    trail.addColorStop(0.6, "rgba(255, 115, 36, 0.72)");
    trail.addColorStop(1, "#fff0a8");
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(0, -60);
    ctx.lineTo(14, 0);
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

  ctx.rotate(item.angle);
  const flicker = 0.85 + Math.sin(elapsed * 28 + item.phase) * 0.2;
  ctx.shadowColor = item.kind === "zigzag" ? "#ff2674" : "#ff4526";
  ctx.shadowBlur = 18 * flicker;

  ctx.strokeStyle = "#4ade80";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(5, -21, 9, -18);
  ctx.stroke();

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
  y: number,
  vx: number,
  dashing: boolean,
  hasShield: boolean,
  invuln: boolean,
  dashRatio: number,
  elapsed: number,
) {
  ctx.save();
  ctx.translate(x, y);

  if (invuln && !dashing && Math.floor(elapsed * 20) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }

  const tilt = Math.max(-0.22, Math.min(0.22, vx * 0.00028));
  ctx.rotate(tilt);

  if (dashing) {
    const aura = ctx.createRadialGradient(0, 0, 10, 0, 0, 64);
    aura.addColorStop(0, "rgba(255, 232, 120, 0.72)");
    aura.addColorStop(0.6, "rgba(255, 118, 42, 0.35)");
    aura.addColorStop(1, "rgba(255, 118, 42, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 64, 0, Math.PI * 2);
    ctx.fill();
  }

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

  ctx.fillStyle = "#fff1b8";
  ctx.beginPath();
  ctx.roundRect(-39, -18, 78, 9, 5);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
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
  user = null,
  onSignIn,
  onHome,
  onShop,
  onClaimOrder,
}: {
  user?: User | null;
  onSignIn?: () => void;
  onHome: () => void;
  onShop: () => void;
  onClaimOrder: (payload: OrderClaimPayload) => void;
}) {
  const isAuthenticated = Boolean(user && supabase);
  const [saved, setSaved] = useState<SavedArcadeState>(() =>
    isAuthenticated ? emptyArcadeState() : readArcadeState(),
  );
  const [walletLoaded, setWalletLoaded] = useState(!isAuthenticated);
  const [serverSyncNotice, setServerSyncNotice] = useState("");
  const [runSyncState, setRunSyncState] = useState<"idle" | "syncing" | "saved" | "error">("idle");
  const [redeemPending, setRedeemPending] = useState(false);
  const [redeemError, setRedeemError] = useState("");
  const [phase, setPhase] = useState<"idle" | "playing" | "paused" | "over">("idle");
  const [activeGame, setActiveGame] = useState<"cozy" | "inferno">("cozy");
  const [confirmExitPrompt, setConfirmExitPrompt] = useState(false);
  const [activePanel, setActivePanel] = useState<"none" | "store" | "history">("none");
  const [historyTab, setHistoryTab] = useState<"runs" | "purchases">("runs");
  const [muted, setMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [pendingReward, setPendingReward] = useState<DhungroReward | null>(null);
  const [recentPurchase, setRecentPurchase] = useState<DhungroPurchase | null>(null);
  const [lastSummary, setLastSummary] = useState<RunSummary | null>(null);
  const userRef = useRef(user);
  const isAuthenticatedRef = useRef(isAuthenticated);
  const savedRef = useRef(saved);
  const sessionVoucherCodesRef = useRef<Map<string, string>>(new Map());
  userRef.current = user;
  isAuthenticatedRef.current = isAuthenticated;
  savedRef.current = saved;

  const [selectedGame, setSelectedGame] = useState<"inferno" | "cozy-keep">("cozy-keep");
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

  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef(new Set<string>());
  const pointerTargetXRef = useRef<number | null>(null);
  const dashRequestedRef = useRef(false);
  const pausedRef = useRef(false);

  const dimsRef = useRef({
    w: typeof window !== "undefined" ? window.innerWidth : 1024,
    h: typeof window !== "undefined" ? window.innerHeight : 720,
  });

  const simRef = useRef({
    playerX: (typeof window !== "undefined" ? window.innerWidth : 1024) / 2,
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
    meteorTimer: 2.0,
    crossfireTimer: 3.6,
    nextId: 1,
    items: [] as Entity[],
    telegraphs: [] as Telegraph[],
    particles: [] as Particle[],
    popups: [] as FloatingText[],
    afterimages: [] as Afterimage[],
  });

  // Load server-authoritative arcade wallet, run history, and vouchers when signed in;
  // restore local guest state cleanly on sign-out without leaking signed-in server data into localStorage
  useEffect(() => {
    if (!user || !supabase) {
      sessionVoucherCodesRef.current.clear();
      setSaved(readArcadeState());
      setWalletLoaded(true);
      setServerSyncNotice("");
      return;
    }
    const client = supabase;
    let active = true;
    setSaved(emptyArcadeState());
    setWalletLoaded(false);

    void (async () => {
      try {
        const [walletRes, runsRes, vouchersRes] = await Promise.all([
          client.from("arcade_wallets").select("*").eq("user_id", user.id).maybeSingle(),
          client
            .from("arcade_runs")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(25),
          client
            .from("arcade_vouchers")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false })
            .limit(25),
        ]);
        if (!active) return;
        if (walletRes.error || runsRes.error || vouchersRes.error) {
          setServerSyncNotice("Server arcade ledger could not be loaded right now.");
          setWalletLoaded(false);
          return;
        }
        const wallet = walletRes.data;
        const serverHistory: GameRun[] = (runsRes.data ?? []).map((row) => ({
          id: row.id,
          score: roundPoints(Number(row.score)),
          date: row.created_at,
          durationSec: row.duration_sec,
          maxCombo: row.max_combo,
          tierReached: row.tier_reached,
          rank: row.rank,
          puffsCaught: row.puffs_caught,
          grazes: row.grazes,
        }));
        const nowMs = Date.now();
        const serverPurchases: DhungroPurchase[] = (vouchersRes.data ?? []).map((row) => {
          const effectiveStatus =
            row.status === "active" && new Date(row.expires_at).getTime() < nowMs
              ? "expired"
              : row.status;
          const fullCode = sessionVoucherCodesRef.current.get(row.id);
          return {
            id: row.id,
            rewardId: row.reward_id,
            packId: row.pack_id as PackId,
            qty: row.qty,
            rewardName: row.reward_name,
            pointsCost: roundPoints(Number(row.points_cost)),
            code: fullCode ?? row.code_hint,
            date: row.created_at,
            status: effectiveStatus,
            isMasked: !fullCode,
          };
        });
        setSaved({
          points: roundPoints(Number(wallet?.points_balance ?? 0)),
          lifetimePoints: roundPoints(Number(wallet?.lifetime_points ?? 0)),
          best: roundPoints(Number(wallet?.best_score ?? 0)),
          bestCombo: wallet?.best_combo ?? 0,
          bestTime: wallet?.best_time_sec ?? 0,
          totalRuns: wallet?.total_runs ?? serverHistory.length,
          history: serverHistory,
          purchases: serverPurchases,
        });
        setWalletLoaded(true);
        setServerSyncNotice("");
      } catch {
        if (active) {
          setServerSyncNotice("Could not sync with server arcade wallet.");
          setWalletLoaded(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    arcadeSound.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    pausedRef.current = phase === "paused" || activePanel !== "none";
  }, [phase, activePanel]);

  useEffect(() => {
    const syncFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", syncFs);
    return () => document.removeEventListener("fullscreenchange", syncFs);
  }, []);

  // Track full viewport size cleanly on resize / orientation change
  useEffect(() => {
    const updateDims = () => {
      const w = Math.max(320, window.innerWidth);
      const h = Math.max(420, window.innerHeight);
      dimsRef.current = { w, h };
      simRef.current.playerX = Math.max(44, Math.min(w - 44, simRef.current.playerX));
      if (canvasRef.current) {
        renderCanvas(canvasRef.current, simRef.current);
      }
    };
    updateDims();
    window.addEventListener("resize", updateDims);
    return () => window.removeEventListener("resize", updateDims);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    } else {
      void rootRef.current?.requestFullscreen?.().catch(() => {});
    }
  }

  function exitGamePage() {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }
    onHome();
  }

  function openPanel(panel: "store" | "history") {
    if (phase === "playing") setPhase("paused");
    setActivePanel(panel);
  }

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
        size: 2.4 + Math.random() * 4.2,
        color,
      });
    }
    if (list.length > 200) list.splice(0, list.length - 200);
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
    if (phase !== "playing" || activePanel !== "none") return;
    dashRequestedRef.current = true;
  }

  function startGame() {
    // Enter native fullscreen seamlessly if supported by browser
    if (!document.fullscreenElement) {
      void rootRef.current?.requestFullscreen?.().catch(() => {});
    }

    const { w } = dimsRef.current;
    const s = simRef.current;
    s.playerX = w / 2;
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
    s.windTarget = (Math.random() < 0.5 ? -1 : 1) * 75;
    s.windTimer = 3.2;
    s.spawnTimer = 0;
    s.meteorTimer = 1.8;
    s.crossfireTimer = 3.4;
    s.items = [];
    s.telegraphs = [];
    s.particles = [];
    s.popups = [];
    s.afterimages = [];
    pointerTargetXRef.current = null;
    dashRequestedRef.current = false;

    // Brutal opening volley right from second 0 across full screen width!
    const cols = Math.max(4, Math.min(7, Math.floor(w / 180)));
    for (let i = 0; i < cols; i += 1) {
      const isChili = i !== Math.floor(cols / 2);
      const x = ((i + 0.5) / cols) * (w - 80) + 40;
      s.items.push({
        id: s.nextId++,
        x,
        y: -25 - i * 44,
        vx: 0,
        vy: isChili ? 560 + Math.random() * 150 : 480,
        kind: isChili ? (i % 2 === 0 ? "zigzag" : "chili") : "puff",
        radius: isChili ? 18 : 22,
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 6,
        phase: Math.random() * Math.PI * 2,
        baseX: x,
      });
    }

    setActivePanel("none");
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
    requestAnimationFrame(() => rootRef.current?.focus());
  }

  function renderCanvas(canvas: HTMLCanvasElement, s: typeof simRef.current) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const { w, h } = dimsRef.current;
    const playerY = h - 108;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

    const shakeMag = s.shake > 0 ? s.shake * 13 : 0;
    const ox = shakeMag ? (Math.random() - 0.5) * shakeMag : 0;
    const oy = shakeMag ? (Math.random() - 0.5) * shakeMag : 0;
    ctx.save();
    ctx.translate(ox, oy);

    // Dynamic full-screen volcanic sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (s.tier >= 4) {
      sky.addColorStop(0, "#140416");
      sky.addColorStop(0.55, "#590b2a");
      sky.addColorStop(1, "#c42818");
    } else if (s.tier === 3) {
      sky.addColorStop(0, "#1a0828");
      sky.addColorStop(0.58, "#631444");
      sky.addColorStop(1, "#d94126");
    } else if (s.tier === 2) {
      sky.addColorStop(0, "#1c0b31");
      sky.addColorStop(0.58, "#58174f");
      sky.addColorStop(1, "#cf482d");
    } else {
      sky.addColorStop(0, "#160a2c");
      sky.addColorStop(0.58, "#45154d");
      sky.addColorStop(1, "#b84531");
    }
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, w + 40, h + 40);

    if (s.slowMoTimer > 0) {
      ctx.fillStyle = `rgba(34, 211, 238, ${Math.min(0.18, s.slowMoTimer * 0.1)})`;
      ctx.fillRect(0, 0, w, h);
    }

    const speedFactor = 1 + (s.tier - 1) * 0.65;
    for (const st of STARS) {
      const sx = st.u * w;
      const sy = (st.v * h + s.elapsed * st.speed * speedFactor) % h;
      ctx.globalAlpha = st.gold ? 0.45 : 0.28;
      ctx.fillStyle = st.gold ? "#ffdf78" : "#ffffff";
      ctx.beginPath();
      ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (s.tier >= 2) {
      ctx.strokeStyle = "rgba(255, 200, 120, 0.12)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i += 1) {
        const lx = i < 4 ? 14 + i * 16 : w - 14 - (i - 4) * 16;
        const ly = ((s.elapsed * (460 + i * 55) + i * 90) % (h + 120)) - 100;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx, ly + 65);
        ctx.stroke();
      }
    }

    if (Math.abs(s.wind) > 25) {
      ctx.strokeStyle = "rgba(255, 240, 210, 0.14)";
      ctx.lineWidth = 1.5;
      const dir = Math.sign(s.wind);
      for (let i = 0; i < 6; i += 1) {
        const wy = 110 + i * ((h - 220) / 6);
        const wx = ((s.elapsed * s.wind * 2.8 + i * 190) % (w + 180) + (w + 180)) % (w + 180) - 90;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + dir * 68, wy);
        ctx.stroke();
      }
    }

    // Horizon glow & player lane line
    ctx.fillStyle = "rgba(255, 186, 82, 0.14)";
    ctx.beginPath();
    ctx.ellipse(w / 2, h - 15, w * 0.65, 110, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 232, 180, 0.22)";
    ctx.setLineDash([10, 12]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, playerY - 22);
    ctx.lineTo(w - 20, playerY - 22);
    ctx.stroke();
    ctx.setLineDash([]);

    // Laser meteor warnings
    for (const tel of s.telegraphs) {
      const progress = 1 - tel.ttl / tel.maxTtl;
      const blink = 0.45 + 0.55 * Math.abs(Math.sin(progress * Math.PI * 6));
      ctx.save();
      const beam = ctx.createLinearGradient(tel.x, 0, tel.x, h);
      beam.addColorStop(0, `rgba(255, 48, 72, ${0.55 * blink})`);
      beam.addColorStop(1, `rgba(255, 48, 72, ${0.06 * blink})`);
      ctx.fillStyle = beam;
      ctx.fillRect(tel.x - 16, 0, 32, h);

      ctx.strokeStyle = `rgba(255, 110, 110, ${0.9 * blink})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(tel.x, 0);
      ctx.lineTo(tel.x, h);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#ff2e4c";
      ctx.beginPath();
      ctx.arc(tel.x, 78, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff8e8";
      ctx.font = "900 15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("!", tel.x, 79);
      ctx.restore();
    }

    for (const ghost of s.afterimages) {
      ctx.save();
      ctx.globalAlpha = ghost.alpha * 0.42;
      ctx.fillStyle = "#ffd966";
      ctx.beginPath();
      ctx.roundRect(ghost.x - 32, playerY - 14, 64, 34, 10);
      ctx.fill();
      ctx.restore();
    }

    for (const item of s.items) {
      if (item.kind === "puff") drawDhungroPipe(ctx, item.x, item.y, item.angle, false);
      else if (item.kind === "royal") drawDhungroPipe(ctx, item.x, item.y, item.angle, true);
      else if (item.kind === "shield") drawShieldCore(ctx, item.x, item.y, s.elapsed);
      else drawBlazingChili(ctx, item, s.elapsed);
    }

    const dashRatio = s.dashCooldown <= 0 ? 1 : 1 - s.dashCooldown / DASH_COOLDOWN;
    drawPlayerBasket(
      ctx,
      s.playerX,
      playerY,
      s.playerVx,
      s.dashTimer > 0,
      s.shield,
      s.invulnTimer > 0,
      dashRatio,
      s.elapsed,
    );

    for (const p of s.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const pop of s.popups) {
      const alpha = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 ${Math.round(19 * pop.scale)}px system-ui, sans-serif`;
      ctx.shadowColor = "rgba(0,0,0,0.68)";
      ctx.shadowBlur = 8;
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    if (s.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 36, 48, ${s.hitFlash * 0.42})`;
      ctx.fillRect(0, 0, w, h);
    } else if (s.lives === 1) {
      const pulse = 0.14 + 0.1 * Math.sin(s.elapsed * 9);
      const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.25, w / 2, h / 2, Math.max(w, h) * 0.65);
      vig.addColorStop(0, "rgba(255, 0, 0, 0)");
      vig.addColorStop(1, `rgba(220, 20, 40, ${pulse})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
    }

    if (s.tierFlash > 0) {
      ctx.fillStyle = `rgba(255, 212, 92, ${s.tierFlash * 0.22})`;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  useEffect(() => {
    if (phase === "idle" && canvasRef.current) {
      renderCanvas(canvasRef.current, simRef.current);
    }
  }, [phase]);

  // Always-active Escape / Pause layer dismissal + focus-loss key release
  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase();
      const tag = (document.activeElement?.tagName ?? "").toLowerCase();
      if (tag === "input" || tag === "textarea") return;

      if (k === "escape") {
        if (recentPurchase) {
          event.preventDefault();
          setRecentPurchase(null);
        } else if (pendingReward && !redeemPending) {
          event.preventDefault();
          setPendingReward(null);
        } else if (activePanel !== "none") {
          event.preventDefault();
          setActivePanel("none");
        } else if (phase === "playing" || phase === "paused") {
          event.preventDefault();
          setPhase((cur) => (cur === "playing" ? "paused" : cur === "paused" ? "playing" : cur));
        }
        return;
      }

      if (k === "p" && activePanel === "none" && !pendingReward && !recentPurchase && (phase === "playing" || phase === "paused")) {
        event.preventDefault();
        setPhase((cur) => (cur === "playing" ? "paused" : cur === "paused" ? "playing" : cur));
      }
    };

    const handleBlur = () => {
      keysRef.current.clear();
    };
    const handleVisibility = () => {
      keysRef.current.clear();
      if (document.visibilityState !== "visible") {
        setPhase((cur) => (cur === "playing" ? "paused" : cur));
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [phase, activePanel, pendingReward, recentPurchase, redeemPending]);

  // Draw a single static frame whenever paused or drawer overlays open (avoids 60FPS idle burn)
  useEffect(() => {
    if ((phase === "paused" || (phase === "playing" && activePanel !== "none")) && canvasRef.current) {
      renderCanvas(canvasRef.current, simRef.current);
    }
  }, [phase, activePanel]);

  // 60FPS full-screen simulation loop (only runs during active unpaused gameplay)
  useEffect(() => {
    if (phase !== "playing" || activePanel !== "none") return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const k = event.key.toLowerCase();
      if (pausedRef.current) return;
      if (["arrowleft", "arrowright", "a", "d", " ", "shift"].includes(k)) {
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
        return;
      }

      const { w, h } = dimsRef.current;
      const playerY = h - 108;
      const s = simRef.current;
      s.elapsed += rawDt;

      const nextTier = 1 + Math.floor(s.elapsed / WAVE_INTERVAL);
      if (nextTier > s.tier) {
        s.tier = nextTier;
        const waveBonus = roundPoints(0.3 * s.tier);
        s.score = roundPoints(s.score + waveBonus);
        s.tierFlash = 1;
        s.shake = Math.max(s.shake, 0.65);
        addPopup(w / 2, h * 0.32, `TIER ${s.tier}: ${tierLabel(s.tier)}! +${formatPoints(waveBonus, true)}`, "#ffd858", 1.5);
        arcadeSound.playTierUp();
      }

      if (s.slowMoTimer > 0) s.slowMoTimer = Math.max(0, s.slowMoTimer - rawDt);
      if (s.dashCooldown > 0) s.dashCooldown = Math.max(0, s.dashCooldown - rawDt);
      if (s.dashTimer > 0) s.dashTimer = Math.max(0, s.dashTimer - rawDt);
      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - rawDt);
      if (s.shake > 0) s.shake = Math.max(0, s.shake - rawDt * 2.8);
      if (s.hitFlash > 0) s.hitFlash = Math.max(0, s.hitFlash - rawDt * 2.5);
      if (s.tierFlash > 0) s.tierFlash = Math.max(0, s.tierFlash - rawDt * 1.6);

      s.windTimer -= rawDt;
      if (s.windTimer <= 0) {
        s.windTimer = Math.max(2.0, 4.2 - s.tier * 0.35);
        const maxWind = 65 + s.tier * 44;
        s.windTarget = (Math.random() * 2 - 1) * maxWind;
      }
      s.wind += (s.windTarget - s.wind) * Math.min(1, rawDt * 2.2);

      const moveDir =
        Number(keysRef.current.has("arrowright") || keysRef.current.has("d")) -
        Number(keysRef.current.has("arrowleft") || keysRef.current.has("a"));

      if (moveDir !== 0) {
        s.dashDir = moveDir;
      } else if (pointerTargetXRef.current !== null) {
        const diff = pointerTargetXRef.current - s.playerX;
        if (Math.abs(diff) > 4) s.dashDir = Math.sign(diff);
      }

      if (dashRequestedRef.current) {
        dashRequestedRef.current = false;
        if (s.dashCooldown <= 0) {
          s.dashTimer = DASH_DURATION;
          s.dashCooldown = DASH_COOLDOWN;
          s.invulnTimer = Math.max(s.invulnTimer, DASH_DURATION + 0.06);
          addParticles(s.playerX, playerY, "#ffe066", 14, 250);
          addPopup(s.playerX, playerY - 42, "HYPER DASH!", "#ffe066", 0.95);
          arcadeSound.playDash();
        }
      }

      const prevX = s.playerX;
      const speedScale = Math.max(0.85, Math.min(1.45, w / 920));
      if (s.dashTimer > 0) {
        s.playerX += s.dashDir * 1450 * speedScale * rawDt;
        s.afterimages.push({ x: s.playerX, alpha: 0.9 });
      } else if (moveDir !== 0) {
        s.playerX += moveDir * 740 * speedScale * rawDt;
      } else if (pointerTargetXRef.current !== null) {
        const diff = pointerTargetXRef.current - s.playerX;
        const maxStep = 1050 * speedScale * rawDt;
        s.playerX += Math.max(-maxStep, Math.min(maxStep, diff * 18 * rawDt));
      }

      s.playerX = Math.max(44, Math.min(w - 44, s.playerX));
      s.playerVx = (s.playerX - prevX) / Math.max(rawDt, 0.001);

      for (let i = s.afterimages.length - 1; i >= 0; i -= 1) {
        s.afterimages[i].alpha -= rawDt * 5.2;
        if (s.afterimages[i].alpha <= 0) s.afterimages.splice(i, 1);
      }

      // Scale spawn density smoothly to full screen width so wide screens stay intensely packed!
      const hazardTimeScale = s.slowMoTimer > 0 ? 0.5 : 1;
      const widthDensity = Math.max(0.75, Math.min(1.5, w / 860));
      const baseSpawnInterval = Math.max(0.085, (0.205 - (s.tier - 1) * 0.022 - s.elapsed * 0.0012) / widthDensity);
      s.spawnTimer -= rawDt * hazardTimeScale;

      while (s.spawnTimer <= 0) {
        s.spawnTimer += baseSpawnInterval;
        const burstCount = Math.random() < Math.min(0.55, 0.24 + (s.tier - 1) * 0.08) ? 2 : 1;
        for (let b = 0; b < burstCount; b += 1) {
          const roll = Math.random();
          let kind: ItemKind = "puff";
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

          const x = 44 + Math.random() * (w - 88);
          const heightScale = Math.max(0.95, Math.min(1.45, h / 600));
          const baseSpeed = isHazard(kind)
            ? (560 + Math.random() * 250 + (s.tier - 1) * 95 + s.elapsed * 3.8) * heightScale
            : (430 + Math.random() * 170 + (s.tier - 1) * 55) * heightScale;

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

      // Laser-telegraphed Sniper Ember Meteors
      s.meteorTimer -= rawDt * hazardTimeScale;
      if (s.meteorTimer <= 0) {
        s.meteorTimer = Math.max(0.85, 2.4 - (s.tier - 1) * 0.34);
        const lockX = Math.max(50, Math.min(w - 50, s.playerX + (Math.random() - 0.5) * 34));
        const ttl = Math.max(0.45, 0.68 - (s.tier - 1) * 0.04);
        s.telegraphs.push({ id: s.nextId++, x: lockX, ttl, maxTtl: ttl });
        arcadeSound.playWarning();
      }

      // Sweeping diagonal crossfire orbs
      s.crossfireTimer -= rawDt * hazardTimeScale;
      if (s.crossfireTimer <= 0) {
        s.crossfireTimer = Math.max(1.2, 3.3 - (s.tier - 1) * 0.4);
        const fromLeft = Math.random() < 0.5;
        const startX = fromLeft ? -16 : w + 16;
        const startY = 100 + Math.random() * Math.max(140, h * 0.35);
        const targetX = Math.max(60, Math.min(w - 60, s.playerX));
        const dx = targetX - startX;
        const dy = playerY - startY;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = 630 + s.tier * 78;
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

      for (let i = s.telegraphs.length - 1; i >= 0; i -= 1) {
        const tel = s.telegraphs[i];
        tel.ttl -= rawDt * hazardTimeScale;
        if (tel.ttl <= 0) {
          s.items.push({
            id: s.nextId++,
            x: tel.x,
            y: -20,
            vx: 0,
            vy: (1100 + s.tier * 115) * Math.max(1, h / 620),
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

      const nextItems: Entity[] = [];
      for (const item of s.items) {
        const itemDt = isHazard(item.kind) ? rawDt * hazardTimeScale : rawDt;
        item.y += item.vy * itemDt;
        item.angle += item.spin * itemDt;

        if (item.kind === "zigzag") {
          item.phase += itemDt * (6.2 + s.tier * 0.5);
          item.baseX += s.wind * 0.45 * itemDt;
          item.x = Math.max(30, Math.min(w - 30, item.baseX + Math.sin(item.phase) * (54 + s.tier * 7)));
        } else if (item.kind === "crossfire") {
          item.x += item.vx * itemDt;
        } else if (item.kind !== "meteor") {
          item.x = Math.max(28, Math.min(w - 28, item.x + s.wind * 0.4 * itemDt));
        }

        const dx = item.x - s.playerX;
        const dy = item.y - playerY;
        const dist = Math.hypot(dx, dy);
        const hitRadius = isHazard(item.kind) ? PLAYER_RADIUS * 0.68 + item.radius : PLAYER_RADIUS + item.radius;

        if (dist < hitRadius) {
          if (!isHazard(item.kind)) {
            if (item.kind === "shield") {
              s.shield = true;
              s.slowMoTimer = 2.2;
              s.score = roundPoints(s.score + 0.2);
              addParticles(item.x, item.y, "#38bdf8", 20, 260);
              addPopup(item.x, item.y - 16, "SHIELD +0.2", "#67e8f9", 1.15);
              arcadeSound.playShield();
            } else {
              s.combo += 1;
              s.maxCombo = Math.max(s.maxCombo, s.combo);
              s.puffsCaught += 1;
              const gained = item.kind === "royal" ? 0.3 : 0.1;
              s.score = roundPoints(s.score + gained);
              if (item.kind === "royal") {
                addParticles(item.x, item.y, "#fff099", 24, 300);
                addPopup(item.x, item.y - 14, `ROYAL +${gained.toFixed(1)}`, "#ffe46b", 1.3);
                arcadeSound.playGoldenCatch();
              } else {
                addParticles(item.x, item.y, "#ffbf47", 11, 200);
                addPopup(item.x, item.y - 12, `+${gained.toFixed(1)}`, "#ffdf78", 1);
                arcadeSound.playCatch(s.combo);
              }
            }
            continue;
          }

          if (s.invulnTimer <= 0) {
            if (s.shield) {
              s.shield = false;
              s.invulnTimer = 0.9;
              s.shake = 0.7;
              addParticles(s.playerX, playerY, "#67e8f9", 26, 320);
              addPopup(s.playerX, playerY - 34, "SHIELD BLOCKED!", "#67e8f9", 1.2);
              arcadeSound.playShieldBreak();
            } else {
              s.lives -= 1;
              s.combo = 0;
              s.invulnTimer = 1.05;
              s.shake = 1.15;
              s.hitFlash = 1;
              addParticles(s.playerX, playerY, "#ff3b2f", 30, 340);
              addPopup(s.playerX, playerY - 34, "-1 HEART!", "#ff6b7a", 1.25);
              arcadeSound.playHit();
            }
            continue;
          }
        } else if (isHazard(item.kind) && !item.grazed && dist < hitRadius + 36) {
          item.grazed = true;
          s.grazes += 1;
          s.combo += 1;
          s.maxCombo = Math.max(s.maxCombo, s.combo);
          s.dashCooldown = Math.max(0, s.dashCooldown - 0.35);
          const grazePts = s.grazes % 3 === 0 ? 0.1 : 0;
          s.score = roundPoints(s.score + grazePts);
          addParticles((item.x + s.playerX) / 2, (item.y + playerY) / 2, "#38bdf8", 7, 160);
          addPopup(s.playerX, playerY - 52, grazePts > 0 ? "GRAZE +0.1" : "GRAZE · DASH+", "#7dd3fc", 0.88);
          arcadeSound.playGraze();
        }

        if (item.y < h + 50 && item.x > -70 && item.x < w + 70) {
          nextItems.push(item);
        } else if (item.kind === "royal" && item.y >= h + 50) {
          s.combo = Math.max(0, Math.floor(s.combo / 2));
        }
      }
      s.items = nextItems;

      for (let i = s.particles.length - 1; i >= 0; i -= 1) {
        const p = s.particles[i];
        p.life -= rawDt;
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        p.vy += 420 * rawDt;
        if (p.life <= 0) s.particles.splice(i, 1);
      }

      for (let i = s.popups.length - 1; i >= 0; i -= 1) {
        const pop = s.popups[i];
        pop.life -= rawDt;
        pop.y -= 56 * rawDt;
        if (pop.life <= 0) s.popups.splice(i, 1);
      }

      if (canvasRef.current) {
        renderCanvas(canvasRef.current, s);
      }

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

        const authed = isAuthenticatedRef.current;
        const activeUser = userRef.current;
        const isNewBest = finalScore > savedRef.current.best && finalScore > 0;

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

        if (!authed) {
          setRunSyncState("saved");
          setSaved((current) => {
            const nextState: SavedArcadeState = {
              ...current,
              points: roundPoints(current.points + finalScore),
              lifetimePoints: roundPoints(current.lifetimePoints + finalScore),
              best: roundPoints(Math.max(current.best, finalScore)),
              bestCombo: Math.max(current.bestCombo, runEntry.maxCombo),
              bestTime: Math.max(current.bestTime, durationSec),
              totalRuns: current.totalRuns + 1,
              history: [runEntry, ...current.history].slice(0, 25),
            };
            saveArcadeState(nextState);
            return nextState;
          });
        } else if (activeUser && supabase) {
          // Submit run to server-authoritative arcade ledger when signed in
          const client = supabase;
          setRunSyncState("syncing");
          setServerSyncNotice("");
          void (async () => {
            try {
              const { data, error } = await client.rpc("record_arcade_run", {
                p_run_nonce: createIdempotencyKey(),
                p_score: roundPoints(finalScore),
                p_duration_sec: Math.max(1, durationSec),
                p_max_combo: runEntry.maxCombo,
                p_tier_reached: s.tier,
                p_puffs_caught: s.puffsCaught,
                p_grazes: s.grazes,
              });
              if (error || !data) {
                setRunSyncState("error");
                setServerSyncNotice(error?.message ?? "Run could not be recorded on the server.");
                return;
              }
              setRunSyncState("saved");
              setServerSyncNotice("");
              setWalletLoaded(true);
              setSaved((cur) => ({
                ...cur,
                points: roundPoints(Number(data.points_balance)),
                lifetimePoints: roundPoints(Number(data.lifetime_points)),
                best: roundPoints(Number(data.best_score)),
                bestCombo: data.best_combo,
                bestTime: data.best_time_sec,
                totalRuns: data.total_runs,
                history: [runEntry, ...cur.history].slice(0, 25),
              }));
            } catch (err: unknown) {
              setRunSyncState("error");
              setServerSyncNotice(
                err instanceof Error ? err.message : "Run could not be recorded on the server.",
              );
            }
          })();
        }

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
  }, [phase, activePanel]);

  function handleCanvasPointer(event: React.PointerEvent<HTMLCanvasElement>) {
    if (phase !== "playing" || activePanel !== "none") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * dimsRef.current.w;
    pointerTargetXRef.current = Math.max(44, Math.min(dimsRef.current.w - 44, x));
  }

  async function confirmRedeem(reward: DhungroReward) {
    if (!user || !supabase) {
      setRedeemError("Sign in to redeem server-verified Dhungro vouchers.");
      return;
    }
    if (saved.points < reward.pointsCost || redeemPending) return;

    setRedeemPending(true);
    setRedeemError("");
    try {
      const { data, error } = await supabase.rpc("issue_arcade_voucher", {
        p_reward_id: reward.id,
        p_idempotency_key: createIdempotencyKey(),
      });
      if (error || !data) {
        throw new Error(error?.message ?? "Could not issue voucher on server.");
      }

      const purchase: DhungroPurchase = {
        id: data.voucher_id,
        rewardId: data.reward_id,
        packId: data.pack_id as PackId,
        qty: data.qty,
        rewardName: data.reward_name,
        pointsCost: roundPoints(Number(data.points_cost)),
        code: data.code,
        date: new Date().toISOString(),
        status: "active",
        isMasked: false,
      };
      sessionVoucherCodesRef.current.set(data.voucher_id, data.code);

      setSaved((cur) => ({
        ...cur,
        points: roundPoints(Number(data.points_balance)),
        purchases: [purchase, ...cur.purchases].slice(0, 25),
      }));
      arcadeSound.playPurchase();
      setPendingReward(null);
      setRecentPurchase(purchase);
      setHistoryTab("purchases");
    } catch (err: unknown) {
      setRedeemError(err instanceof Error ? err.message : "Could not issue voucher. Please try again.");
    } finally {
      setRedeemPending(false);
    }
  }

  function sendPurchaseToWebsiteOrder(purchase: DhungroPurchase) {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }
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

  if (activeGame === "cozy") {
    return (
      <CozyKeepGame
        onExit={exitGamePage}
        onSwitchToInferno={() => setActiveGame("inferno")}
      />
    );
  }

  return (
    <main
      ref={rootRef}
      tabIndex={-1}
      className="game-fs-stage"
      aria-label="Dhungro Inferno full-screen arcade"
    >
      {/* Full-Viewport Edge-to-Edge Canvas */}
      <canvas
        ref={canvasRef}
        className="game-fs-canvas"
        onPointerDown={(e) => {
          if (e.button === 2) triggerDash();
          else handleCanvasPointer(e);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === "mouse") handleCanvasPointer(e);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          triggerDash();
        }}
        aria-label="Dhungro Inferno full-screen game arena"
      />

      {/* Sleek Translucent Floating Top HUD */}
      <header className="game-fs-hud">
        <div className="game-fs-hud-left">
          <button type="button" className="game-fs-chip" onClick={() => setConfirmExitPrompt(true)}>
            <ArrowLeft size={16} />
            <span>Exit</span>
          </button>
          <span className="game-fs-hearts" aria-label={`${hud.lives} hearts left`}>
            {"♥".repeat(Math.max(0, hud.lives))}
            <span className="lost">{"♡".repeat(Math.max(0, 3 - hud.lives))}</span>
          </span>
          <span className="game-fs-tier">
            <Flame size={13} /> LV.{hud.tier} {tierLabel(hud.tier)}
          </span>
          {hud.shield && (
            <span className="shield-pill">
              <Shield size={12} /> SHIELD
            </span>
          )}
          {Math.abs(hud.wind) > 25 && (
            <span className="wind-pill">
              <Wind size={12} /> {hud.wind > 0 ? "→" : "←"}
            </span>
          )}
        </div>

        <div className="game-fs-hud-center">
          <span className="game-fs-live-score">
            <strong>{formatPoints(hud.score, true)}</strong>
            <small>PTS · {hud.elapsed}s</small>
          </span>
          {hud.combo >= 2 && (
            <span className="game-fs-combo">
              {hud.combo}× COMBO
            </span>
          )}
        </div>

        <div className="game-fs-hud-right">
          <button
            type="button"
            className="game-fs-chip gold"
            onClick={() => openPanel("store")}
          >
            <Coins size={15} />
            <span>{formatPoints(saved.points)} pts</span>
            <small className="hidden sm:inline">· Buy Dhungro</small>
          </button>
          <button
            type="button"
            className="game-fs-chip"
            onClick={() => openPanel("history")}
            aria-label="Open run and purchase history"
          >
            <History size={15} />
            <span className="hidden md:inline">History</span>
          </button>
          {(phase === "playing" || phase === "paused") && (
            <button
              type="button"
              className="game-fs-icon"
              onClick={() => setPhase((p) => (p === "playing" ? "paused" : "playing"))}
              aria-label={phase === "paused" ? "Resume game" : "Pause game"}
            >
              {phase === "paused" ? <Play size={16} /> : <Pause size={16} />}
            </button>
          )}
          <button
            type="button"
            className="game-fs-icon"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            type="button"
            className="game-fs-icon hidden sm:inline-flex"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            title={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </header>

      {/* Bottom Edge Touch & Hyper-Dash Controls */}
      {phase === "playing" && activePanel === "none" && (
        <div className="game-fs-controls" aria-label="Arcade controls">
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
            disabled={!hud.dashReady}
          >
            <Zap size={15} />
            <span>{hud.dashReady ? "HYPER-DASH" : "RECHARGING…"}</span>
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
      )}

      {/* Full-Screen Start Overlay */}
      {phase === "idle" && activePanel === "none" && (
        <div className="game-fs-overlay">
          <div className="game-fs-card">
            <span className="game-overlay-badge">
              <Gamepad2 size={14} />{" "}
              {isAuthenticated
                ? "SERVER-VERIFIED ARCADE · OFFICIAL VOUCHERS"
                : "GUEST PRACTICE MODE · SIGN IN FOR OFFICIAL VOUCHERS"}
            </span>
            <h1>
              Dhunro <span>Inferno</span>
            </h1>
            <p>
              Catch golden Corn Puff Pipes, dodge chillies and meteors, and trade your verified
              account points for Dhungro packs from {SHOP.name}.
            </p>
            {serverSyncNotice && (
              <p className="mt-2 text-xs text-amber-300" role="status">
                {serverSyncNotice}
              </p>
            )}
            <div className="game-fs-mini-stats">
              <div><span>POINTS WALLET</span><strong>{formatPoints(saved.points)}</strong></div>
              <div><span>PERSONAL BEST</span><strong>{formatPoints(saved.best)}</strong></div>
              <div><span>RUNS PLAYED</span><strong>{saved.totalRuns}</strong></div>
            </div>
            <div className="game-overlay-actions">
              <button type="button" className="game-start" onClick={startGame}>
                <Flame size={18} /> Play Full-Screen
              </button>
              <button type="button" className="game-secondary-btn" onClick={() => openPanel("store")}>
                <ShoppingBag size={16} /> Buy Dhungro ({formatPoints(saved.points)} pts)
              </button>
              <button type="button" className="game-secondary-btn" onClick={() => openPanel("history")}>
                <History size={16} /> History
              </button>
              <button type="button" className="game-secondary-btn" onClick={() => setActiveGame("cozy")}>
                <Sprout size={16} /> Play Cozy Keep
              </button>
              <button
                type="button"
                className="game-secondary-btn"
                style={{ borderColor: "rgba(244,63,94,0.45)", color: "#fecdd3" }}
                onClick={exitGamePage}
              >
                <ArrowLeft size={16} /> Exit Game
              </button>
            </div>
            <p className="game-fs-hint">
              Drag anywhere on screen or use <b>← → / A D</b> · <b>Space</b> = Hyper-Dash
            </p>
          </div>
        </div>
      )}

      {/* Pause Overlay */}
      {phase === "paused" && activePanel === "none" && (
        <div className="game-fs-overlay">
          <div className="game-fs-card">
            <span className="game-overlay-badge">PAUSED</span>
            <h2>Take a breather</h2>
            <p>
              LV.{hud.tier} {tierLabel(hud.tier)} · <b>{formatPoints(hud.score, true)} pts</b> · {hud.elapsed}s survived
            </p>
            <div className="game-overlay-actions">
              <button type="button" className="game-start" onClick={() => setPhase("playing")}>
                <Play size={18} /> Resume
              </button>
              <button type="button" className="game-secondary-btn" onClick={startGame}>
                <RotateCw size={16} /> Restart
              </button>
              <button type="button" className="game-secondary-btn" onClick={() => openPanel("store")}>
                <ShoppingBag size={16} /> Buy Dhungro
              </button>
              <button
                type="button"
                className="game-secondary-btn"
                style={{ borderColor: "rgba(244,63,94,0.45)", color: "#fecdd3" }}
                onClick={exitGamePage}
              >
                <ArrowLeft size={16} /> Exit Game
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Game Over Overlay */}
      {phase === "over" && activePanel === "none" && lastSummary && (
        <div className="game-fs-overlay">
          <div className="game-fs-card">
            <div className="game-rank-seal" data-rank={lastSummary.rank}>
              {lastSummary.rank}
            </div>
            {lastSummary.isNewBest && (
              <span className="game-overlay-badge new-best">NEW PERSONAL BEST!</span>
            )}
            <h2>{lastSummary.score >= 4.5 ? "Legendary Crunch!" : "Scorched by the Chillies!"}</h2>
            <p>
              {isAuthenticated
                ? runSyncState === "syncing"
                  ? <>Saving <b>+{formatPoints(lastSummary.score, true)} pts</b> to your verified wallet…</>
                  : runSyncState === "error"
                    ? <>Run scored <b>{formatPoints(lastSummary.score, true)} pts</b> (not synced to server).</>
                    : <>Added <b>+{formatPoints(lastSummary.score, true)} pts</b> to your verified wallet</>
                : <>Scored <b>+{formatPoints(lastSummary.score, true)} practice pts</b></>}
              {" "}· Survived <b>{lastSummary.durationSec}s</b> · Peak <b>LV.{lastSummary.tierReached} {tierLabel(lastSummary.tierReached)}</b> · Max <b>×{lastSummary.maxCombo}</b> combo ({lastSummary.grazes} grazes).
            </p>
            {serverSyncNotice && (
              <p className="mt-2 text-xs text-amber-300" role="alert">
                {serverSyncNotice}
              </p>
            )}
            <div className="game-overlay-actions">
              <button type="button" className="game-start" onClick={startGame}>
                <Zap size={18} /> Play Again
              </button>
              <button type="button" className="game-secondary-btn" onClick={() => openPanel("store")}>
                <ShoppingBag size={16} /> Buy Dhungro ({formatPoints(saved.points)} pts)
              </button>
              <button type="button" className="game-secondary-btn" onClick={() => openPanel("history")}>
                <History size={16} /> Run History
              </button>
              <button
                type="button"
                className="game-secondary-btn"
                style={{ borderColor: "rgba(244,63,94,0.45)", color: "#fecdd3" }}
                onClick={exitGamePage}
              >
                <ArrowLeft size={16} /> Exit Game
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmExitPrompt && (
        <div className="game-fs-overlay" style={{ zIndex: 70 }}>
          <div className="game-fs-card" style={{ maxWidth: 380 }}>
            <span className="game-overlay-badge">EXIT GAME</span>
            <h2>Exit Dhungro Inferno?</h2>
            <p>Return to Acharya Dhungro Pasal or keep playing?</p>
            <div className="game-overlay-actions">
              <button
                type="button"
                className="game-start"
                style={{ background: "#e11d48", color: "#fff" }}
                onClick={exitGamePage}
              >
                <ArrowLeft size={16} /> Yes, Exit to Shop
              </button>
              <button
                type="button"
                className="game-secondary-btn"
                onClick={() => setConfirmExitPrompt(false)}
              >
                Keep Playing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Slide-Over Panel: BUY DHUNGRO STORE */}
      {activePanel === "store" && (
        <div className="game-fs-drawer" role="dialog" aria-modal="true" aria-label="Buy Dhungro with Points">
          <div className="game-fs-drawer-inner">
            <div className="game-fs-drawer-top">
              <div>
                <p className="game-eyebrow"><ShoppingBag size={14} /> REDEEM POINTS FOR REAL DHUNGRO</p>
                <h2>Buy Dhungro with your Points</h2>
              </div>
              <button type="button" className="game-fs-close" onClick={() => setActivePanel("none")} aria-label="Close store">
                <X size={20} />
              </button>
            </div>

            <div className="game-wallet-pill mb-5">
              <span className="wallet-label">
                {isAuthenticated ? "VERIFIED SERVER BALANCE" : "GUEST PRACTICE POINTS (NOT REDEEMABLE)"}
              </span>
              <strong><Coins size={19} /> {formatPoints(saved.points)} pts</strong>
              <div className="wallet-progress">
                <div className="wallet-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <small>
                {!isAuthenticated
                  ? "Sign in with Google or email to earn server-verified points and official vouchers."
                  : saved.points >= nextUnlockReward.pointsCost
                    ? "All Dhungro tiers unlocked!"
                    : `${progressPct}% toward ${nextUnlockReward.name}`}
              </small>
            </div>

            {!isAuthenticated && onSignIn && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-sm text-amber-100">
                <span className="flex items-center gap-2">
                  <Lock size={16} />
                  Official Dhungro vouchers are server-issued and require a signed-in account.
                </span>
                <button
                  type="button"
                  className="game-start"
                  onClick={() => {
                    if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
                    onSignIn();
                  }}
                >
                  Sign in to redeem
                </button>
              </div>
            )}

            {serverSyncNotice && (
              <p className="mb-4 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100" role="status">
                {serverSyncNotice}
              </p>
            )}
            <div className="game-rewards-grid">
              {DHUNGRO_REWARDS.map((reward) => {
                const canBuy = walletLoaded && saved.points >= reward.pointsCost;
                const pct = Math.min(100, Math.round((saved.points / reward.pointsCost) * 100));
                const needed = roundPoints(Math.max(0, reward.pointsCost - saved.points));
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
                          {isAuthenticated && !walletLoaded
                            ? "Syncing server balance…"
                            : canBuy
                              ? "Unlocked · Ready to redeem"
                              : `Need ${formatPoints(needed)} more pts`}
                        </span>
                        <button
                          type="button"
                          className={`reward-buy-btn ${canBuy && isAuthenticated ? "ready" : ""}`}
                          disabled={!canBuy || !isAuthenticated}
                          onClick={() => {
                            setRedeemError("");
                            setPendingReward(reward);
                          }}
                        >
                          {isAuthenticated ? <ShoppingBag size={15} /> : <Lock size={15} />}
                          {!isAuthenticated
                            ? "Sign in required"
                            : !walletLoaded
                              ? "Syncing…"
                              : canBuy
                                ? "Buy with Points"
                                : "Locked"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button type="button" className="game-secondary-btn" onClick={() => setActivePanel("none")}>
                <Gamepad2 size={16} /> Back to Game
              </button>
              <button type="button" className="game-shop-button" onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen?.().catch(() => {});
                onShop();
              }}>
                Open Direct Order Page <ArrowUpRight size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Slide-Over Panel: RUN & PURCHASE HISTORY */}
      {activePanel === "history" && (
        <div className="game-fs-drawer" role="dialog" aria-modal="true" aria-label="Arcade history">
          <div className="game-fs-drawer-inner">
            <div className="game-fs-drawer-top">
              <div>
                <p className="game-eyebrow"><History size={14} /> ARCADE LOGBOOK</p>
                <h2>Points, Run History &amp; Dhungro Bought</h2>
              </div>
              <button type="button" className="game-fs-close" onClick={() => setActivePanel("none")} aria-label="Close history">
                <X size={20} />
              </button>
            </div>

            <div className="game-history-tabs mb-4" role="tablist">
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

            {historyTab === "runs" ? (
              saved.history.length ? (
                <ol className="game-history-list game-history-list-tall">
                  {saved.history.map((run, index) => (
                    <li key={run.id}>
                      <span className="game-history-place">{String(index + 1).padStart(2, "0")}</span>
                      <span className="history-rank-pill" data-rank={run.rank}>{run.rank}</span>
                      <span className="history-main-col">
                        <b>+{formatPoints(run.score, true)} pts</b>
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
                <p className="game-empty-history">No runs recorded yet. Launch your first brutal run to stack points!</p>
              )
            ) : saved.purchases.length ? (
              <ol className="game-history-list game-history-list-tall purchase-list">
                {saved.purchases.map((purchase) => {
                  const status = purchase.status ?? "active";
                  const isActiveVoucher = status === "active";
                  const canAutoClaim = isActiveVoucher && !purchase.isMasked;
                  return (
                    <li key={purchase.id}>
                      <span className="purchase-icon-badge"><ShoppingBag size={16} /></span>
                      <span className="history-main-col">
                        <b>
                          {purchase.rewardName}{" "}
                          <span className="voucher-code-chip">{purchase.code}</span>{" "}
                          <span className="voucher-code-chip">{status}</span>
                        </b>
                        <small>
                          −{purchase.pointsCost.toLocaleString()} pts redeemed · {new Date(purchase.date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                        </small>
                      </span>
                      <div className="purchase-row-actions">
                        {canAutoClaim ? (
                          <>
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
                          </>
                        ) : isActiveVoucher ? (
                          <span className="text-xs text-amber-200/80">
                            Enter your saved one-time code on Order page
                          </span>
                        ) : (
                          <span className="text-xs text-white/50 capitalize">
                            {status}
                          </span>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="game-empty-history">
                No Dhungro redeemed yet. Earn 250+ points and unlock your first Snack Bag in the store!
              </p>
            )}

            <div className="game-history-footer">
              <span><Coins size={14} /> {formatPoints(saved.points)} spendable · {formatPoints(saved.lifetimePoints)} lifetime pts</span>
              <span><Sparkles size={14} /> Best combo: ×{saved.bestCombo || 0} · Longest survival: {saved.bestTime || 0}s</span>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Points Purchase Modal */}
      {pendingReward && (
        <div className="arcade-modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm Dhungro redemption">
          <div className="arcade-modal">
            <span className="game-overlay-badge">CONFIRM POINTS PURCHASE</span>
            <h3>Buy {pendingReward.name}?</h3>
            <p>
              Spend <b>{pendingReward.pointsCost.toLocaleString()} points</b> to unlock a voucher for <b>{pendingReward.name}</b>.
            </p>
            <div className="arcade-modal-summary">
              <div><span>Current Balance</span><b>{formatPoints(saved.points)} pts</b></div>
              <div><span>Cost</span><b className="cost-highlight">−{formatPoints(pendingReward.pointsCost)} pts</b></div>
              <div><span>Remaining After</span><b>{formatPoints(roundPoints(saved.points - pendingReward.pointsCost))} pts</b></div>
            </div>
            {redeemError && (
              <p className="mt-3 rounded-xl border border-red-400/50 bg-red-500/20 px-3 py-2 text-xs text-red-100" role="alert">
                {redeemError}
              </p>
            )}
            <div className="arcade-modal-actions">
              <button
                type="button"
                className="game-start"
                disabled={redeemPending}
                onClick={() => void confirmRedeem(pendingReward)}
              >
                <Check size={17} /> {redeemPending ? "Issuing verified voucher…" : "Confirm & Generate Voucher"}
              </button>
              <button
                type="button"
                className="game-secondary-btn"
                disabled={redeemPending}
                onClick={() => setPendingReward(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Voucher Unlocked Modal */}
      {recentPurchase && (
        <div className="arcade-modal-backdrop" role="dialog" aria-modal="true" aria-label="Dhungro voucher ready">
          <div className="arcade-modal success">
            <span className="game-overlay-badge new-best">DHUNGRO UNLOCKED!</span>
            <h3>{recentPurchase.rewardName}</h3>
            <p>
              Save this voucher code now. For security, the full code is shown only once and verified by shop staff at checkout.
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
      )}
    </>
  );
}
