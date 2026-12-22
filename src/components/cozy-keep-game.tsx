import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Coins,
  Droplets,
  Menu,
  ShoppingBag,
  Sprout,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";

type CropId = "carrot" | "potato" | "pumpkin";

type CropDef = {
  id: CropId;
  name: string;
  emoji: string;
  sproutEmoji: string;
  growthSec: number;
  seedCost: number;
  sellPrice: number;
  accent: string;
};

type PlotState = {
  id: number;
  tilled: boolean;
  cropId: CropId | null;
  plantedAt: number | null;
  progressSec: number;
  watered: boolean;
};

type CozySave = {
  coins: number;
  day: number;
  seeds: Record<CropId, number>;
  harvested: Record<CropId, number>;
  totalHarvested: number;
  totalEarned: number;
  goldenCan: boolean;
  richCompost: boolean;
  plots: PlotState[];
};

const STORAGE_KEY = "cozy_keep_save_v1";

const CROPS: Record<CropId, CropDef> = {
  carrot: {
    id: "carrot",
    name: "Carrot",
    emoji: "🥕",
    sproutEmoji: "🌱",
    growthSec: 20,
    seedCost: 2,
    sellPrice: 8,
    accent: "from-orange-500/20 to-amber-500/10 border-orange-400/40",
  },
  potato: {
    id: "potato",
    name: "Potato",
    emoji: "🥔",
    sproutEmoji: "🌿",
    growthSec: 35,
    seedCost: 4,
    sellPrice: 15,
    accent: "from-amber-500/20 to-yellow-500/10 border-amber-400/40",
  },
  pumpkin: {
    id: "pumpkin",
    name: "Pumpkin",
    emoji: "🎃",
    sproutEmoji: "☘️",
    growthSec: 60,
    seedCost: 8,
    sellPrice: 35,
    accent: "from-orange-600/25 to-rose-500/10 border-orange-500/50",
  },
};

function createInitialState(): CozySave {
  return {
    coins: 20,
    day: 1,
    seeds: { carrot: 6, potato: 4, pumpkin: 2 },
    harvested: { carrot: 0, potato: 0, pumpkin: 0 },
    totalHarvested: 0,
    totalEarned: 0,
    goldenCan: false,
    richCompost: false,
    plots: Array.from({ length: 16 }, (_, i) => ({
      id: i,
      tilled: i < 4,
      cropId: null,
      plantedAt: null,
      progressSec: 0,
      watered: false,
    })),
  };
}

function loadSave(): CozySave {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<CozySave>;
    if (!Array.isArray(parsed.plots) || parsed.plots.length !== 16) {
      return createInitialState();
    }
    return { ...createInitialState(), ...parsed };
  } catch {
    return createInitialState();
  }
}

function playChime(muted: boolean, freq: number, duration = 0.09) {
  if (muted || typeof window === "undefined") return;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
    setTimeout(() => void ctx.close().catch(() => {}), 250);
  } catch {
    // ignore audio errors
  }
}

type CozyKeepGameProps = {
  onExit: () => void;
  onSwitchToInferno?: () => void;
};

export function CozyKeepGame({ onExit, onSwitchToInferno }: CozyKeepGameProps) {
  const [started, setStarted] = useState(false);
  const [state, setState] = useState<CozySave>(loadSave);
  const [selectedSeed, setSelectedSeed] = useState<CropId>("carrot");
  const [muted, setMuted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [toast, setToast] = useState<string>("");
  const toastTimerRef = useRef<number | null>(null);

  function notify(msg: string) {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2600);
  }

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Live growth ticker (1s) — no pause, always grows smoothly while playing
  useEffect(() => {
    if (!started) return;
    const id = window.setInterval(() => {
      setState((prev) => {
        const speedMult = prev.goldenCan ? 3 : 2;
        let changed = false;
        const nextPlots = prev.plots.map((p) => {
          if (!p.cropId) return p;
          const def = CROPS[p.cropId];
          if (p.progressSec >= def.growthSec) return p;
          changed = true;
          const step = p.watered ? speedMult : 1;
          return { ...p, progressSec: Math.min(def.growthSec, p.progressSec + step) };
        });
        if (!changed) return prev;
        return { ...prev, plots: nextPlots };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [started]);

  function handlePlotClick(plotId: number) {
    const plot = state.plots[plotId];
    if (!plot) return;

    // 1. Not tilled -> Till soil
    if (!plot.tilled) {
      playChime(muted, 260);
      setState((prev) => ({
        ...prev,
        plots: prev.plots.map((p) => (p.id === plotId ? { ...p, tilled: true } : p)),
      }));
      notify(`Plot #${plotId + 1} tilled! Click again to plant ${CROPS[selectedSeed].name}.`);
      return;
    }

    // 2. Tilled & empty -> Plant selected seed
    if (!plot.cropId) {
      if ((state.seeds[selectedSeed] ?? 0) <= 0) {
        notify(`No ${CROPS[selectedSeed].name} seeds left! Buy more in the Seed Shop below.`);
        return;
      }
      playChime(muted, 420);
      setState((prev) => ({
        ...prev,
        seeds: { ...prev.seeds, [selectedSeed]: Math.max(0, prev.seeds[selectedSeed] - 1) },
        plots: prev.plots.map((p) =>
          p.id === plotId
            ? { ...p, cropId: selectedSeed, plantedAt: Date.now(), progressSec: 0, watered: false }
            : p
        ),
      }));
      notify(`Planted ${CROPS[selectedSeed].emoji} ${CROPS[selectedSeed].name} (${CROPS[selectedSeed].growthSec}s)`);
      return;
    }

    // 3. Mature -> Harvest!
    const def = CROPS[plot.cropId];
    if (plot.progressSec >= def.growthSec) {
      const yieldQty = state.richCompost ? 2 : 1;
      playChime(muted, 660, 0.14);
      setState((prev) => ({
        ...prev,
        harvested: {
          ...prev.harvested,
          [def.id]: (prev.harvested[def.id] ?? 0) + yieldQty,
        },
        totalHarvested: prev.totalHarvested + yieldQty,
        plots: prev.plots.map((p) =>
          p.id === plotId
            ? { ...p, cropId: null, plantedAt: null, progressSec: 0, watered: false }
            : p
        ),
      }));
      notify(`Harvested +${yieldQty} ${def.emoji} ${def.name}!`);
      return;
    }

    // 4. Growing -> clicking waters it if not watered yet
    if (!plot.watered) {
      waterPlot(plotId);
    }
  }

  function waterPlot(plotId: number, e?: React.MouseEvent) {
    e?.stopPropagation();
    const plot = state.plots[plotId];
    if (!plot?.cropId || plot.watered) return;
    playChime(muted, 520, 0.08);
    setState((prev) => ({
      ...prev,
      plots: prev.plots.map((p) => (p.id === plotId ? { ...p, watered: true } : p)),
    }));
    notify(`Watered! Growing ${state.goldenCan ? "3×" : "2×"} faster.`);
  }

  function buySeed(cropId: CropId) {
    const def = CROPS[cropId];
    if (state.coins < def.seedCost) {
      notify(`Need ${def.seedCost} coins for ${def.name} seed.`);
      return;
    }
    playChime(muted, 500);
    setState((prev) => ({
      ...prev,
      coins: prev.coins - def.seedCost,
      seeds: { ...prev.seeds, [cropId]: (prev.seeds[cropId] ?? 0) + 1 },
    }));
    setSelectedSeed(cropId);
  }

  function sellAllHarvest() {
    let earned = 0;
    for (const id of Object.keys(CROPS) as CropId[]) {
      earned += (state.harvested[id] ?? 0) * CROPS[id].sellPrice;
    }
    if (earned <= 0) {
      notify("No harvested crops to sell yet!");
      return;
    }
    playChime(muted, 780, 0.16);
    setState((prev) => ({
      ...prev,
      coins: prev.coins + earned,
      totalEarned: prev.totalEarned + earned,
      harvested: { carrot: 0, potato: 0, pumpkin: 0 },
      day: prev.day + 1,
    }));
    notify(`Sold all crops for +${earned} coins!`);
  }

  function buyUpgrade(kind: "goldenCan" | "richCompost") {
    const cost = kind === "goldenCan" ? 50 : 80;
    if (state[kind]) return;
    if (state.coins < cost) {
      notify(`Need ${cost} coins for this upgrade.`);
      return;
    }
    playChime(muted, 840, 0.18);
    setState((prev) => ({ ...prev, coins: prev.coins - cost, [kind]: true }));
    notify(kind === "goldenCan" ? "Golden Watering Can unlocked (3× growth)!" : "Rich Compost unlocked (+1 bonus harvest)!");
  }

  function deleteGameDataOnly() {
    localStorage.removeItem(STORAGE_KEY);
    setState(createInitialState());
    setConfirmDelete(false);
    setMenuOpen(false);
    notify("Cozy Keep game data deleted. Your Dhungro Pasal account is untouched.");
  }

  const totalBasket = state.harvested.carrot + state.harvested.potato + state.harvested.pumpkin;
  const basketValue =
    state.harvested.carrot * CROPS.carrot.sellPrice +
    state.harvested.potato * CROPS.potato.sellPrice +
    state.harvested.pumpkin * CROPS.pumpkin.sellPrice;

  if (!started) {
    return (
      <main className="min-h-screen bg-gradient-to-b from-[#17231b] via-[#101914] to-[#0a100d] text-[#f4f7f2] flex items-center justify-center p-4">
        <div className="w-full max-w-lg rounded-3xl border border-emerald-400/25 bg-[#132018]/95 p-7 shadow-2xl text-center space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-4 py-1.5 text-xs font-semibold text-emerald-300">
            <Sprout size={15} /> COZY KEEP · FARMING MINI-GAME
          </div>
          <h1 className="text-4xl font-bold tracking-tight">Cozy Keep</h1>
          <p className="text-sm text-emerald-100/75 leading-relaxed">
            Till big garden plots, plant <b>Carrot</b>, <b>Potato</b>, and <b>Pumpkin</b>, water them for faster growth, watch live timers, and sell your harvest for coins.
          </p>
          <div className="grid grid-cols-3 gap-3 rounded-2xl bg-black/25 p-3.5 text-xs">
            <div><span className="text-emerald-200/60 block">COINS</span><strong className="text-base text-amber-300">{state.coins}</strong></div>
            <div><span className="text-emerald-200/60 block">DAY</span><strong className="text-base">{state.day}</strong></div>
            <div><span className="text-emerald-200/60 block">HARVESTED</span><strong className="text-base text-emerald-300">{state.totalHarvested}</strong></div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 justify-center pt-1">
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#05180e] font-bold px-6 py-3 text-sm transition cursor-pointer"
            >
              Start Farming
            </button>
            {onSwitchToInferno && (
              <button
                type="button"
                onClick={onSwitchToInferno}
                className="rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-5 py-3 text-sm font-semibold transition cursor-pointer"
              >
                Play Dhungro Inferno
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="rounded-xl border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 px-5 py-3 text-sm font-semibold transition cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <ArrowLeft size={16} /> Exit to Shop
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-b from-[#17231b] via-[#101914] to-[#0a100d] text-[#f4f7f2] p-4 sm:p-6">
      <div className="mx-auto max-w-5xl space-y-5">
        {/* Top Bar: NO Pause, ONE clear Exit button, Menu for settings/delete data */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-[#132018]/90 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
              <Sprout size={20} />
            </span>
            <div>
              <h1 className="text-lg font-bold leading-tight">Cozy Keep</h1>
              <p className="text-xs text-emerald-200/65">Day {state.day} · {state.goldenCan ? "Golden Can (3×)" : "Watering (2×)"}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500/15 border border-amber-400/30 px-3 py-1.5 text-sm font-bold text-amber-300">
              <Coins size={15} /> {state.coins} Coins
            </span>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-3.5 py-2 text-xs font-semibold cursor-pointer"
            >
              <Menu size={15} /> Menu
            </button>
            <button
              type="button"
              onClick={() => setConfirmExit(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/20 hover:bg-rose-500/30 text-rose-100 px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <ArrowLeft size={15} /> Exit Game
            </button>
          </div>
        </header>

        {toast && (
          <div role="status" className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-2.5 text-sm font-medium text-emerald-200">
            {toast}
          </div>
        )}

        {/* Seed Selector */}
        <section className="grid gap-3 sm:grid-cols-3">
          {(Object.keys(CROPS) as CropId[]).map((id) => {
            const def = CROPS[id];
            const active = selectedSeed === id;
            const count = state.seeds[id] ?? 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedSeed(id)}
                className={`flex items-center justify-between rounded-2xl border p-4 text-left transition cursor-pointer ${
                  active
                    ? `bg-gradient-to-br ${def.accent} ring-2 ring-emerald-400`
                    : "border-white/10 bg-[#142019] hover:bg-[#19281f]"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="text-3xl">{def.emoji}</span>
                  <div>
                    <div className="font-bold text-sm">{def.name}</div>
                    <div className="text-xs text-emerald-100/70">Grows in {def.growthSec}s · Sells {def.sellPrice}c</div>
                  </div>
                </div>
                <span className="rounded-lg bg-black/35 px-2.5 py-1 text-xs font-bold">
                  {count} seeds
                </span>
              </button>
            );
          })}
        </section>

        {/* Big 4x4 (16) Garden Plot Boxes with Live Growth Stages & Countdown Timers */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {state.plots.map((plot) => {
            const def = plot.cropId ? CROPS[plot.cropId] : null;
            const pct = def ? Math.min(100, Math.round((plot.progressSec / def.growthSec) * 100)) : 0;
            const remaining = def ? Math.max(0, Math.ceil((def.growthSec - plot.progressSec) / (plot.watered ? (state.goldenCan ? 3 : 2) : 1))) : 0;
            const ready = Boolean(def && plot.progressSec >= def.growthSec);

            let stageLabel = "Grass Patch";
            let visual = "🟩";
            if (plot.tilled && !def) {
              stageLabel = "Tilled Soil · Tap to Plant";
              visual = "🟫";
            } else if (def) {
              if (ready) {
                stageLabel = "Ready to Harvest!";
                visual = def.emoji;
              } else if (pct >= 60) {
                stageLabel = "Growing Lush";
                visual = "🪴";
              } else if (pct >= 25) {
                stageLabel = "Sprouting";
                visual = def.sproutEmoji;
              } else {
                stageLabel = "Planted Seeds";
                visual = "🌰";
              }
            }

            return (
              <div
                key={plot.id}
                role="button"
                tabIndex={0}
                onClick={() => handlePlotClick(plot.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handlePlotClick(plot.id);
                  }
                }}
                className={`relative flex min-h-[156px] shrink-0 flex-col justify-between rounded-2xl border-2 p-3.5 transition select-none cursor-pointer ${
                  ready
                    ? "border-amber-400 bg-gradient-to-b from-amber-500/20 to-[#2d2015] shadow-lg shadow-amber-500/10"
                    : plot.tilled
                      ? "border-amber-900/60 bg-gradient-to-b from-[#332419] to-[#241911] hover:border-amber-700"
                      : "border-emerald-800/60 bg-gradient-to-b from-[#1a2e22] to-[#132219] hover:border-emerald-500/70"
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white/70">Plot #{plot.id + 1}</span>
                  {def && !ready && (
                    <span className="rounded-full bg-black/40 px-2.5 py-0.5 font-bold text-sky-300">
                      {remaining}s left {plot.watered ? "💧" : ""}
                    </span>
                  )}
                  {ready && (
                    <span className="rounded-full bg-amber-400 px-2.5 py-0.5 font-extrabold text-[#241404] animate-pulse">
                      HARVEST!
                    </span>
                  )}
                </div>

                <div className="my-2 flex flex-col items-center justify-center text-center">
                  <span className={`leading-none ${ready ? "text-6xl" : "text-5xl"}`}>{visual}</span>
                  <span className="mt-2 text-xs font-semibold text-white/85">
                    {def ? `${def.name} · ${stageLabel}` : stageLabel}
                  </span>
                </div>

                {def ? (
                  <div className="space-y-2">
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-black/45">
                      <div
                        className={`h-full transition-all duration-500 ${ready ? "bg-amber-400" : "bg-emerald-400"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-white/75">
                      <span>{pct}% grown</span>
                      {!ready && !plot.watered && (
                        <button
                          type="button"
                          onClick={(e) => waterPlot(plot.id, e)}
                          className="inline-flex items-center gap-1 rounded-lg bg-sky-500/25 border border-sky-400/40 px-2.5 py-1 text-[11px] font-bold text-sky-200 hover:bg-sky-500/35 cursor-pointer"
                        >
                          <Droplets size={12} /> Water ({state.goldenCan ? "3×" : "2×"})
                        </button>
                      )}
                      {!ready && plot.watered && <span className="text-sky-300 font-semibold">Watered</span>}
                      {ready && <span className="text-amber-300 font-bold">Tap to collect</span>}
                    </div>
                  </div>
                ) : (
                  <div className="text-center text-[11px] text-white/55">
                    {plot.tilled ? `Tap to plant ${CROPS[selectedSeed].name}` : "Tap to till soil"}
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Bottom Market & Upgrades */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#132018] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm flex items-center gap-2"><ShoppingBag size={16} /> Seed Shop</h2>
              <span className="text-xs text-emerald-200/70">Buy seeds to keep planting</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(CROPS) as CropId[]).map((id) => {
                const def = CROPS[id];
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => buySeed(id)}
                    className="rounded-xl border border-white/10 bg-black/25 hover:bg-black/40 p-2.5 text-center transition cursor-pointer"
                  >
                    <div className="text-xl">{def.emoji}</div>
                    <div className="text-xs font-bold mt-1">{def.name}</div>
                    <div className="text-[11px] text-amber-300">{def.seedCost} coins</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#132018] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-sm">Harvest Basket &amp; Upgrades</h2>
              <button
                type="button"
                onClick={sellAllHarvest}
                disabled={totalBasket === 0}
                className="rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-[#221303] font-bold px-3.5 py-1.5 text-xs cursor-pointer"
              >
                Sell All ({totalBasket}) · +{basketValue}c
              </button>
            </div>
            <div className="flex gap-3 text-xs text-emerald-100/80">
              <span>🥕 {state.harvested.carrot}</span>
              <span>🥔 {state.harvested.potato}</span>
              <span>🎃 {state.harvested.pumpkin}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={state.goldenCan}
                onClick={() => buyUpgrade("goldenCan")}
                className="rounded-xl border border-sky-400/30 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-50 p-2.5 text-left text-xs cursor-pointer"
              >
                <div className="font-bold text-sky-200">{state.goldenCan ? "✓ Golden Can" : "Golden Can (50c)"}</div>
                <div className="text-[11px] text-white/65">Watering gives 3× speed</div>
              </button>
              <button
                type="button"
                disabled={state.richCompost}
                onClick={() => buyUpgrade("richCompost")}
                className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 p-2.5 text-left text-xs cursor-pointer"
              >
                <div className="font-bold text-emerald-200">{state.richCompost ? "✓ Rich Compost" : "Rich Compost (80c)"}</div>
                <div className="text-[11px] text-white/65">+1 bonus crop per harvest</div>
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Menu / Account Settings Drawer (Sound, Stats, Crop Guide, Delete Game Data Only) */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#132018] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Cozy Keep Menu</h2>
              <button type="button" onClick={() => setMenuOpen(false)} className="rounded-lg p-1.5 hover:bg-white/10 cursor-pointer">
                <X size={18} />
              </button>
            </div>

            <div className="rounded-2xl bg-black/30 p-4 space-y-2 text-xs">
              <div className="flex justify-between"><span>Current Day</span><strong>Day {state.day}</strong></div>
              <div className="flex justify-between"><span>Total Crops Harvested</span><strong>{state.totalHarvested}</strong></div>
              <div className="flex justify-between"><span>Total Coins Earned</span><strong className="text-amber-300">{state.totalEarned}</strong></div>
            </div>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 px-4 py-3 text-sm font-semibold cursor-pointer"
            >
              <span>Sound Effects</span>
              <span className="inline-flex items-center gap-1.5 text-emerald-300">
                {muted ? <VolumeX size={16} /> : <Volume2 size={16} />} {muted ? "Muted" : "On"}
              </span>
            </button>

            {onSwitchToInferno && (
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  onSwitchToInferno();
                }}
                className="w-full rounded-xl border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 px-4 py-3 text-sm font-semibold text-amber-200 cursor-pointer"
              >
                Switch to Dhungro Inferno
              </button>
            )}

            <div className="border-t border-white/10 pt-3">
              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 hover:bg-rose-500/25 px-4 py-3 text-sm font-bold text-rose-200 cursor-pointer"
                >
                  <Trash2 size={16} /> Delete Cozy Keep Game Data
                </button>
              ) : (
                <div className="rounded-xl border border-rose-400/40 bg-rose-950/50 p-3.5 space-y-3 text-xs">
                  <p className="text-rose-100">
                    Delete only your <b>Cozy Keep</b> farm progress? Your Acharya Dhungro Pasal account will <b>not</b> be affected.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={deleteGameDataOnly}
                      className="flex-1 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-bold py-2 cursor-pointer"
                    >
                      Yes, Delete Game Data
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="flex-1 rounded-lg bg-white/10 hover:bg-white/20 py-2 font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Clear Centered Exit Confirmation */}
      {confirmExit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-white/15 bg-[#132018] p-6 text-center space-y-4 shadow-2xl">
            <h2 className="text-xl font-bold">Exit Cozy Keep?</h2>
            <p className="text-xs text-emerald-100/75">Your farm progress is automatically saved.</p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={onExit}
                className="flex-1 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold py-2.5 text-sm cursor-pointer"
              >
                Exit to Shop
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                className="flex-1 rounded-xl bg-white/10 hover:bg-white/20 font-semibold py-2.5 text-sm cursor-pointer"
              >
                Keep Playing
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
