import { useEffect, useRef, useState } from "react";
import { Leaf, Sun, X, Play, RefreshCw } from "lucide-react";
import { readArcadeState, saveArcadeState, ARCADE_UPDATE_EVENT, roundPoints } from "@/lib/arcade";

type CropType = "carrot" | "potato" | "pumpkin";

type CropData = {
  id: CropType;
  name: string;
  color: string;
  growTime: number; // seconds
  stages: number;
  seedCost: number;
  points: number;
};

const CROPS: Record<CropType, CropData> = {
  carrot: {
    id: "carrot",
    name: "Carrot",
    color: "#e11d48",
    growTime: 15,
    stages: 4,
    seedCost: 1,
    points: 5,
  },
  potato: {
    id: "potato",
    name: "Potato",
    color: "#a16207",
    growTime: 30,
    stages: 4,
    seedCost: 1,
    points: 8,
  },
  pumpkin: {
    id: "pumpkin",
    name: "Pumpkin",
    color: "#ea580c",
    growTime: 60,
    stages: 5,
    seedCost: 3,
    points: 20,
  },
};

type TileState = "empty" | "tilled" | "planted" | "mature";

type FarmTile = {
  id: number;
  x: number;
  y: number;
  state: TileState;
  cropId: CropType | null;
  plantedAt: number | null;
  growTime: number;
  stages: number;
  color: string;
};

export function CozyKeepGame({
  onHome,
  onPointsEarned,
}: {
  onHome: () => void;
  onPointsEarned?: (points: number) => void;
}) {
  const [saved, setSaved] = useState(() => {
    const existing = readArcadeState();
    // Give new players a starting balance so they can plant and grow
    if (existing.points === 0 && existing.lifetimePoints === 0) {
      return { ...existing, points: 5, lifetimePoints: 5 };
    }
    return existing;
  });
  const [phase, setPhase] = useState<"menu" | "playing" | "paused">("menu");
  const [selectedCrop, setSelectedCrop] = useState<CropType | null>(null);
  const [tiles, setTiles] = useState<FarmTile[]>([]);
  const [, setTick] = useState(0);
  const [showHelp, setShowHelp] = useState(false);
  const animRef = useRef<number>(0);

  // Grid: 4 rows x 4 cols = 16 tiles
  const GRID_ROWS = 4;
  const GRID_COLS = 4;
  const TILE_SIZE = 78;
  const GAP = 12;

  useEffect(() => {
    const initialTiles: FarmTile[] = [];
    let id = 0;
    for (let r = 0; r < GRID_ROWS; r += 1) {
      for (let c = 0; c < GRID_COLS; c += 1) {
        initialTiles.push({
          id: id++,
          x: c,
          y: r,
          state: "empty",
          cropId: null,
          plantedAt: null,
          growTime: 0,
          stages: 0,
          color: "#84cc16",
        });
      }
    }
    setTiles(initialTiles);
  }, []);

  // Load arcade points on mount
  useEffect(() => {
    setSaved(readArcadeState());
    const handleUpdate = () => setSaved(readArcadeState());
    window.addEventListener(ARCADE_UPDATE_EVENT, handleUpdate);
    return () => window.removeEventListener(ARCADE_UPDATE_EVENT, handleUpdate);
  }, []);

  // Game loop: tick every ~100ms to advance crop growth
  useEffect(() => {
    if (phase !== "playing") return;

    const tick = () => {
      setTick((t) => t + 1);
      animRef.current = requestAnimationFrame(tick);
    };
    animRef.current = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animRef.current);
  }, [phase]);

  // Save points when leaving or pausing
  useEffect(() => {
    if (phase !== "playing") {
      saveArcadeState(saved);
      window.dispatchEvent(new CustomEvent(ARCADE_UPDATE_EVENT));
    }
  }, [phase, saved]);

  function startGame() {
    setPhase("playing");
    setSelectedCrop("carrot");
    setTick(0);
  }

  function returnHome() {
    setPhase("menu");
    setSelectedCrop(null);
    saveArcadeState(saved);
    window.dispatchEvent(new CustomEvent(ARCADE_UPDATE_EVENT));
    onHome();
  }

  function togglePause() {
    setPhase((p) => (p === "playing" ? "paused" : "playing"));
  }

  function handleTileClick(tile: FarmTile) {
    if (phase !== "playing") return;

    const crop = selectedCrop ? CROPS[selectedCrop] : null;

    if (tile.state === "empty") {
      // Till the soil
      setTiles((current) =>
        current.map((t) =>
          t.id === tile.id ? { ...t, state: "tilled" } : t,
        ),
      );
    } else if (tile.state === "tilled" && crop) {
      // Plant seed — costs points, blocked if you can't afford it
      if (saved.points < crop.seedCost) return;
      setTiles((current) =>
        current.map((t) =>
          t.id === tile.id
            ? {
                ...t,
                state: "planted",
                cropId: crop.id,
                plantedAt: Date.now(),
                growTime: crop.growTime,
                stages: crop.stages,
                color: crop.color,
              }
            : t,
        ),
      );
      setSaved((cur) => {
        const next = { ...cur, points: roundPoints(cur.points - crop.seedCost) };
        saveArcadeState(next);
        window.dispatchEvent(new CustomEvent(ARCADE_UPDATE_EVENT));
        return next;
      });
    } else if (tile.state === "mature") {
      // Harvest
      const cropData = CROPS[tile.cropId!];
      const earned = cropData.points;
      setTiles((current) =>
        current.map((t) =>
          t.id === tile.id ? { ...t, state: "tilled", cropId: null, plantedAt: null, growTime: 0, stages: 0, color: "#84cc16" } : t,
        ),
      );
      setSaved((cur) => {
        const next = { ...cur, points: roundPoints(cur.points + earned) };
        saveArcadeState(next);
        window.dispatchEvent(new CustomEvent(ARCADE_UPDATE_EVENT));
        onPointsEarned?.(earned);
        return next;
      });
    }
  }

  function resetFarm() {
    const initialTiles: FarmTile[] = [];
    let id = 0;
    for (let r = 0; r < GRID_ROWS; r += 1) {
      for (let c = 0; c < GRID_COLS; c += 1) {
        initialTiles.push({
          id: id++,
          x: c,
          y: r,
          state: "empty",
          cropId: null,
          plantedAt: null,
          growTime: 0,
          stages: 0,
          color: "#84cc16",
        });
      }
    }
    setTiles(initialTiles);
    setSelectedCrop("carrot");
  }

  return (
    <section
      className="cozy-keep-game min-h-[420px] w-full flex flex-col items-center justify-center bg-[#1e2a1e] rounded-2xl p-5 border-2 border-[#5d6d5d] shadow-2xl shadow-[#1e2a1e]/40"
      role="region"
      aria-label="Cozy Keep farming mini-game"
    >
      {/* Header */}
      <header className="w-full max-w-md flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-[#a7d129] flex items-center justify-center shadow-[0_0_15px_rgba(167,209,45,0.5)]">
            <Leaf className="w-4 h-4 text-[#1b301b]" />
          </div>
          <h1 className="text-xl font-bold text-[#e8f5e9] tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]">Cozy Keep</h1>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1b301b]/80 border border-[#a7d129]/50 shadow-lg">
          <Sun className="w-4 h-4 text-[#fbbf24]" />
          <span className="text-sm font-bold text-[#a7d129]">{saved.points} pts</span>
        </div>
      </header>

      {phase === "menu" ? (
        <div className="flex flex-col items-center gap-4 text-center max-w-md">
          <div className="w-32 h-32 bg-[#d4e6d4] rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(212,230,212,0.4)]">
            <Leaf className="w-16 h-16 text-[#4a7c4a]" />
          </div>
          <h2 className="text-3xl font-bold text-[#e8f5e9] tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]">Welcome to Cozy Keep</h2>
          <p className="text-sm text-[#cfd8c8] max-w-xs mx-auto leading-relaxed">
            Till the soil, plant seeds, watch them grow, and harvest for points. Redeem points for real Dhungro packs from Acharya Dhunro Pasal!
          </p>
          <button
            onClick={startGame}
            className="px-8 py-3 bg-[#a7d129] text-[#1b301b] font-bold rounded-xl hover:bg-[#95c11a] hover:shadow-[0_0_20px_rgba(167,209,45,0.6)] transition shadow-lg active:scale-95"
          >
            Start Farming 🌱
          </button>
          <button
            onClick={onHome}
            className="px-8 py-3 bg-transparent text-[#e8f5e9] border border-[#e8f5e9] rounded-xl hover:bg-[#e8f5e9] hover:text-[#1b301b] transition shadow-md active:scale-95"
          >
            Back to Pasal
          </button>
        </div>
      ) : (
        <>
          {/* Toolbar */}
          <div className="w-full max-w-md flex items-center justify-between gap-2 mb-3 px-1">
            <button
              onClick={togglePause}
              className="flex-1 px-3 py-2 bg-[#6d8d6d] text-white text-xs font-bold rounded-lg hover:bg-[#5a785a] transition shadow-md active:scale-95"
            >
              {phase === "paused" ? "Resume" : "Pause"}
            </button>
            <button
              onClick={resetFarm}
              className="flex-1 px-3 py-2 bg-[#b91c1c] text-white text-xs font-bold rounded-lg hover:bg-[#991b1b] transition shadow-md active:scale-95"
            >
              <RefreshCw className="w-3 h-3 mr-1" /> Reset
            </button>
            <button
              onClick={returnHome}
              className="flex-1 px-3 py-2 bg-transparent text-[#e8f5e9] border border-[#e8f5e9] text-xs font-bold rounded-lg hover:bg-[#e8f5e9] hover:text-[#1b301b] transition shadow-md active:scale-95"
            >
              <X className="w-3 h-3 mr-1" /> Exit
            </button>
          </div>

          {phase === "paused" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm rounded-2xl z-10">
              <button
                onClick={togglePause}
                className="px-8 py-4 bg-[#a7d129] text-[#1b301b] font-bold rounded-2xl shadow-xl"
              >
                <Play className="w-5 h-5 mr-2" /> Resume Farming
              </button>
            </div>
          )}

          {/* Seed Selector */}
          <div className="w-full max-w-md flex gap-2 mb-3 px-1">
            {Object.values(CROPS).map((crop) => {
              const isSelected = selectedCrop === crop.id;
              const canAfford = saved.points >= crop.seedCost;
              return (
                <button
                  key={crop.id}
                  onClick={() => setSelectedCrop(crop.id)}
                  className={`flex-1 flex flex-col items-center gap-1 px-2 py-2 rounded-xl border-2 transition-all ${
                    isSelected
                      ? "bg-[#a7d129]/30 border-[#a7d129] shadow-[0_0_15px_rgba(167,209,45,0.4)]"
                      : !canAfford
                        ? "bg-[#3a4a3a]/30 border-[#5d6d5d]/30 opacity-50 cursor-not-allowed"
                        : "bg-[#3a4a3a]/60 border-[#5d6d5d]/50 hover:border-[#8ab17d] hover:bg-[#4a5a4a]"
                  } active:scale-95`}
                  disabled={!canAfford}
                >
                  <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: crop.color + "40" }}>
                    <Leaf className="w-4 h-4" style={{ color: crop.color }} />
                  </div>
                  <span className="text-xs font-medium text-[#e8f5e9]">{crop.name}</span>
                  <span className={`text-[10px] font-bold ${canAfford ? "text-[#a7d129]" : "text-[#b91c1c]"}`}>
                    {crop.seedCost} pt{crop.seedCost > 1 ? "s" : ""}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Farm Grid */}
          <div className="grid" style={{ gridTemplateColumns: `repeat(${GRID_COLS}, ${TILE_SIZE}px)`, gap: GAP }}>
            {tiles.map((tile) => {
              const crop = tile.cropId ? CROPS[tile.cropId] : null;
              const now = Date.now();
              const progress =
                tile.state === "planted" && tile.plantedAt
                  ? Math.min(1, (now - tile.plantedAt) / 1000 / (crop?.growTime || 1))
                  : tile.state === "mature"
                    ? 1
                    : 0;

              const stageFromProgress =
                tile.state === "planted" && crop
                  ? Math.min(Math.floor(progress * crop.stages), crop.stages - 1)
                  : 0;

              const timeLeftSec =
                tile.state === "planted" && tile.plantedAt && crop
                  ? Math.max(0, Math.ceil(crop.growTime - (now - tile.plantedAt) / 1000))
                  : 0;

              return (
                <div
                  key={tile.id}
                  onClick={() => handleTileClick(tile)}
                  className={`relative w-[${TILE_SIZE}px] h-[${TILE_SIZE}px] rounded-xl cursor-pointer transition-all active:scale-90 shadow-sm ${
                    tile.state === "empty"
                      ? "bg-[#3a4a3a] border-2 border-[#5d6d5d] hover:border-[#8ab17d] hover:bg-[#4a5a4a]/80"
                      : tile.state === "tilled"
                        ? "bg-[#6b4f2f] border-2 border-[#8d6e4f] shadow-inner"
                        : "bg-[#d4e6d4] border-2 border-[#8ab17d] shadow-lg"
                  }`}
                  title={
                    tile.state === "empty"
                      ? "Click to till soil"
                      : tile.state === "tilled"
                        ? selectedCrop
                          ? `Click to plant ${CROPS[selectedCrop].name}`
                          : "Select a seed to plant"
                        : tile.state === "planted"
                          ? `Growing ${crop?.name}... ${Math.round(progress * 100)}% (${timeLeftSec}s left)`
                          : "Ready to harvest!"
                  }
                >
                  {tile.state === "tilled" && (
                    <div className="absolute inset-0 flex items-center justify-center text-[10px] text-[#8d6e4f] font-medium">
                      🌱
                    </div>
                  )}
                  {tile.state === "planted" && crop && (
                    <div className="absolute inset-0 flex items-center justify-center p-2">
                      <div
                        className="w-full h-full rounded-lg overflow-hidden relative"
                        style={{ background: `linear-gradient(to top, ${crop.color}40 0%, transparent 100%)` }}
                      >
                        <div className="absolute inset-0 flex flex-col items-center justify-center opacity-90">
                          <span className="text-2xl mb-1" style={{ filter: `drop-shadow(0 1px 2px rgba(0,0,0,0.3))` }}>
                            {growthEmoji(crop.id, stageFromProgress, crop.stages)}
                          </span>
                          {timeLeftSec > 0 && (
                            <span className="text-[10px] font-bold text-[#e8f5e9] drop-shadow-[0_1px_1px_rgba(0,0,0,0.8)]">
                              {timeLeftSec}s
                            </span>
                          )}
                        </div>
                        {progress < 1 && (
                          <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1b301b]/30">
                            <div
                              className="h-full"
                              style={{
                                backgroundColor: crop.color,
                                width: `${Math.round(progress * 100)}%`,
                                transition: "width 0.3s ease",
                              }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {tile.state === "mature" && crop && (
                    <div className="absolute inset-0 flex items-center justify-center p-2 animate-bounce">
                      <span className="text-3xl" style={{ filter: `drop-shadow(0 2px 4px rgba(0,0,0,0.4))` }}>
                        {harvestEmoji(crop.id)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="w-full max-w-md mt-3 flex items-center justify-between px-1">
            <span className="text-xs text-[#cfd8c8]">
              {tiles.filter((t) => t.state === "planted").length} growing •{" "}
              {tiles.filter((t) => t.state === "mature").length} ready
            </span>
            <button
              onClick={() => setShowHelp(!showHelp)}
              className="text-xs text-[#a7d129] underline hover:text-[#cfe38f]"
            >
              {showHelp ? "Hide help" : "How to play"}
            </button>
          </div>

          {showHelp && (
            <div className="mt-3 p-3 bg-[#3a4a3a]/80 border border-[#5d6d5d] rounded-lg text-xs text-[#cfd8c8] max-w-md">
              <p className="mb-2 font-bold text-[#e8f5e9]">How to play Cozy Keep</p>
              <ul className="list-disc list-inside space-y-1 text-sm">
                <li>Click empty soil to <strong>till</strong> it.</li>
                <li>Pick a seed (1 pt carrot, 1 pt potato, 3 pts pumpkin).</li>
                <li>Click tilled soil to <strong>plant</strong>.</li>
                <li>Wait for crops to grow — timer shows seconds left.</li>
                <li>Click mature crops to <strong>harvest</strong> for points.</li>
                <li>Points carry over to the Dhunro Inferno arcade!</li>
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function growthEmoji(cropId: CropType, stage: number, totalStages: number): string {
  const progress = stage / Math.max(1, totalStages - 1);
  if (progress < 0.25) return "🌱";
  if (progress < 0.5) return "🌿";
  if (progress < 0.75) return "🌳";
  if (cropId === "carrot") return "🥕";
  if (cropId === "potato") return "🥔";
  return "🎃";
}

function harvestEmoji(cropId: CropType): string {
  if (cropId === "carrot") return "🥕";
  if (cropId === "potato") return "🥔";
  return "🎃";
}
