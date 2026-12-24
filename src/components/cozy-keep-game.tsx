import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Coins,
  Flame,
  Hammer,
  Menu,
  Shield,
  ShoppingBag,
  Sprout,
  Swords,
  Trash2,
  Trees,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from "lucide-react";
import {
  CROPS,
  WORLD_H,
  WORLD_W,
  createInitialSave,
  createRivalCamp,
  getUpgradeCost,
  loadVillageSave,
  playSfx,
  SAVE_KEY,
  type BuildingId,
  type CozyVillageSave,
  type CropId,
  type FloatingText,
  type Particle,
  type Projectile,
  type RaidBuilding,
  type UnitAgent,
  type UnitKind,
} from "@/lib/cozy-keep-engine";
import {
  drawBuilding,
  drawParticlesAndText,
  drawPlot,
  drawProjectile,
  drawRaidBuilding,
  drawUnit,
  drawVillageBackground,
} from "@/lib/cozy-keep-renderer";

type CozyKeepGameProps = {
  onExit: () => void;
  onSwitchToInferno?: () => void;
};

type DockTab = "plant" | "build" | "army" | "gear";

export function CozyKeepGame({ onExit, onSwitchToInferno }: CozyKeepGameProps) {
  const [save, setSave] = useState<CozyVillageSave>(() => loadVillageSave());
  const saveRef = useRef<CozyVillageSave>(save);
  saveRef.current = save;

  const [muted, setMuted] = useState(false);
  const mutedRef = useRef(false);
  mutedRef.current = muted;

  const [menuOpen, setMenuOpen] = useState(false);
  const [dockTab, setDockTab] = useState<DockTab>("plant");
  const [selectedCrop, setSelectedCrop] = useState<CropId>("carrot");
  const [selectedPlotId, setSelectedPlotId] = useState<number | null>(0);
  const [selectedBuildingId, setSelectedBuildingId] = useState<BuildingId | null>(null);
  const [mode, setMode] = useState<"village" | "raid">("village");
  const modeRef = useRef<"village" | "raid">("village");
  modeRef.current = mode;

  const [deployKind, setDeployKind] = useState<"archer" | "goblin">("archer");
  const deployKindRef = useRef<"archer" | "goblin">("archer");
  deployKindRef.current = deployKind;

  const [raidActiveWave, setRaidActiveWave] = useState(false);
  const [statusBanner, setStatusBanner] = useState(
    "Tap a plot to plant/harvest, tap a building to upgrade, or Raid Rival Camp!",
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const unitsRef = useRef<UnitAgent[]>([]);
  const projectilesRef = useRef<Projectile[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const textsRef = useRef<FloatingText[]>([]);
  const rivalBuildingsRef = useRef<RaidBuilding[]>([]);
  const nextIdRef = useRef(1);
  const shakeRef = useRef(0);
  const selectedPlotRef = useRef<number | null>(0);
  selectedPlotRef.current = selectedPlotId;
  const selectedBuildingRef = useRef<BuildingId | null>(null);
  selectedBuildingRef.current = selectedBuildingId;

  // Persist village save
  useEffect(() => {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // ignore storage quota errors
    }
  }, [save]);

  function addFloatingText(x: number, y: number, text: string, color = "#fef08a") {
    textsRef.current.push({ x, y, text, color, life: 1.1 });
  }

  function spawnBurst(
    x: number,
    y: number,
    color: string,
    count = 10,
    speed = 70,
    z = 8,
  ) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      particlesRef.current.push({
        x,
        y,
        z,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.65,
        vz: 45 + Math.random() * 80,
        size: 3 + Math.random() * 3.5,
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 240,
      });
    }
  }

  function spawnUnit(kind: UnitKind, x: number, y: number): UnitAgent {
    const wLv = saveRef.current.weaponLevel;
    const aLv = saveRef.current.armorLevel;
    const baseHp =
      kind === "worker"
        ? 100
        : kind === "archer"
          ? 70 + aLv * 18
          : kind === "goblin"
            ? 85 + aLv * 20
            : kind === "enemy_brute"
              ? 145 + saveRef.current.wave * 20
              : 65 + saveRef.current.wave * 10;
    const unit: UnitAgent = {
      id: nextIdRef.current++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      hp: baseHp,
      maxHp: baseHp,
      targetX: x,
      targetY: y,
      state: "idle",
      workTimer: 0,
      attackCooldown: Math.random() * 0.4,
      bobPhase: Math.random() * Math.PI * 2,
      facing: 1,
    };
    void wLv;
    unitsRef.current.push(unit);
    return unit;
  }

  // Sync autonomous workers + village archers in village mode
  useEffect(() => {
    if (mode !== "village") return;
    const hutLevel = Math.max(1, save.buildings.builder_hut.level);
    const currentWorkers = unitsRef.current.filter((u) => u.kind === "worker").length;
    for (let i = currentWorkers; i < hutLevel; i++) {
      spawnUnit("worker", 570 + i * 16, 175 + (i % 2) * 18);
    }
    const desiredDefenders = Math.min(4, save.archers);
    const currentDefenders = unitsRef.current.filter((u) => u.kind === "archer").length;
    for (let i = currentDefenders; i < desiredDefenders; i++) {
      spawnUnit("archer", 435 + i * 24, 335);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, save.buildings.builder_hut.level, save.archers]);

  // Main 60fps simulation & render loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let passiveAccum = 0;
    let weedAccum = 0;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const timeSec = now / 1000;
      const curSave = saveRef.current;

      if (modeRef.current === "village") {
        // 1) Crop growth & natural weed regrowth
        let dirtySave = false;
        const nextPlots = curSave.plots.map((p) => {
          if (!p.cropId || p.weeded) return p;
          const crop = CROPS[p.cropId];
          const effectiveGrow = curSave.richCompost ? crop.growthSec * 0.72 : crop.growthSec;
          if (p.progressSec >= effectiveGrow) return p;
          const speed = p.watered ? 1.35 : 0.75;
          dirtySave = true;
          return { ...p, progressSec: Math.min(effectiveGrow, p.progressSec + dt * speed) };
        });

        weedAccum += dt;
        if (weedAccum >= 18) {
          weedAccum = 0;
          const emptyIdx = nextPlots.findIndex((p) => !p.cropId && !p.weeded);
          if (emptyIdx >= 0 && Math.random() < 0.45) {
            nextPlots[emptyIdx] = { ...nextPlots[emptyIdx], weeded: true };
            dirtySave = true;
          }
        }

        // 2) Passive Mill & Market income + building cooldowns
        passiveAccum += dt;
        const nextBuildings = { ...curSave.buildings };
        for (const key of Object.keys(nextBuildings) as BuildingId[]) {
          const b = nextBuildings[key];
          if (b.cooldownSec > 0) {
            nextBuildings[key] = { ...b, cooldownSec: Math.max(0, b.cooldownSec - dt) };
            dirtySave = true;
          }
        }

        let bonusCoins = 0;
        if (passiveAccum >= 4) {
          passiveAccum = 0;
          const millLv = nextBuildings.windmill.level;
          const mktLv = nextBuildings.market.level;
          const thLv = nextBuildings.townhall.level;
          bonusCoins = millLv * 2 + mktLv * 3 + (thLv > 1 ? thLv : 0);
          if (bonusCoins > 0) {
            addFloatingText(590, 235, `+${bonusCoins}c`, "#fde047");
          }
        }

        if (dirtySave || bonusCoins > 0) {
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + bonusCoins,
            plots: nextPlots,
            buildings: nextBuildings,
          }));
        }

        // 3) Mortar Tower defense firing at enemy raiders
        const mortar = curSave.buildings.mortar;
        const enemies = unitsRef.current.filter((u) => u.kind.startsWith("enemy") && u.hp > 0);
        if (mortar.level > 0 && mortar.hp > 0 && enemies.length > 0 && mortar.cooldownSec <= 0) {
          const target = enemies[0];
          const mx = mortar.x + mortar.w / 2;
          const my = mortar.y + mortar.h / 2;
          const flightTime = 0.85;
          projectilesRef.current.push({
            id: nextIdRef.current++,
            kind: "mortar",
            x: mx,
            y: my,
            z: 18,
            vx: (target.x - mx) / flightTime,
            vy: (target.y - my) / flightTime,
            vz: 165,
            damage: 34 + mortar.level * 16,
            splashRadius: 68,
            fromEnemy: false,
            life: flightTime + 0.25,
          });
          playSfx(mutedRef.current, 160, 0.14, "sawtooth");
          setSave((prev) => ({
            ...prev,
            buildings: {
              ...prev.buildings,
              mortar: { ...prev.buildings.mortar, cooldownSec: Math.max(1.2, 2.5 - mortar.level * 0.2) },
            },
          }));
        }

        // 4) Update village units (Workers, Archers, Enemy Raiders)
        for (const u of unitsRef.current) {
          u.attackCooldown = Math.max(0, u.attackCooldown - dt);
          if (u.kind === "worker") {
            if (u.state === "idle") {
              // Look for weeds, dry crops, or damaged buildings
              const weedPlot = curSave.plots.find((p) => p.weeded);
              const dryPlot = curSave.plots.find((p) => p.cropId && !p.watered);
              const dmgBuilding = Object.values(curSave.buildings).find((b) => b.level > 0 && b.hp < b.maxHp);
              if (weedPlot) {
                u.targetPlotId = weedPlot.id;
                u.targetBuildingId = undefined;
                u.targetX = weedPlot.x + weedPlot.w / 2;
                u.targetY = weedPlot.y + weedPlot.h / 2;
                u.state = "walk";
              } else if (dryPlot) {
                u.targetPlotId = dryPlot.id;
                u.targetBuildingId = undefined;
                u.targetX = dryPlot.x + dryPlot.w / 2;
                u.targetY = dryPlot.y + dryPlot.h / 2;
                u.state = "walk";
              } else if (dmgBuilding) {
                u.targetBuildingId = dmgBuilding.id;
                u.targetPlotId = undefined;
                u.targetX = dmgBuilding.x + dmgBuilding.w / 2;
                u.targetY = dmgBuilding.y + dmgBuilding.h + 6;
                u.state = "walk";
              } else {
                // Stroll around yard
                u.targetX = 120 + Math.random() * 580;
                u.targetY = 145 + Math.random() * 270;
                u.state = "walk";
              }
            } else if (u.state === "walk") {
              const dx = u.targetX - u.x;
              const dy = u.targetY - u.y;
              const dist = Math.hypot(dx, dy);
              if (dist < 10) {
                if (u.targetPlotId !== undefined || u.targetBuildingId !== undefined) {
                  u.state = "work";
                  u.workTimer = 1.1;
                } else {
                  u.state = "idle";
                }
              } else {
                const spd = 68;
                u.x += (dx / dist) * spd * dt;
                u.y += (dy / dist) * spd * dt;
                u.facing = dx >= 0 ? 1 : -1;
                u.bobPhase += dt * 12;
              }
            } else if (u.state === "work") {
              u.workTimer -= dt;
              u.bobPhase += dt * 14;
              if (Math.random() < 0.15) {
                spawnBurst(u.x, u.y, u.targetPlotId !== undefined ? "#84cc16" : "#fbbf24", 1, 35, 4);
              }
              if (u.workTimer <= 0) {
                if (u.targetPlotId !== undefined) {
                  const pid = u.targetPlotId;
                  setSave((prev) => ({
                    ...prev,
                    plots: prev.plots.map((pl) => {
                      if (pl.id !== pid) return pl;
                      if (pl.weeded) {
                        addFloatingText(pl.x + pl.w / 2, pl.y, "Cleared!", "#bef264");
                        return { ...pl, weeded: false };
                      }
                      if (pl.cropId && !pl.watered) {
                        addFloatingText(pl.x + pl.w / 2, pl.y, "💧 Watered", "#7dd3fc");
                        return { ...pl, watered: true };
                      }
                      return pl;
                    }),
                  }));
                } else if (u.targetBuildingId) {
                  const bid = u.targetBuildingId as BuildingId;
                  setSave((prev) => {
                    const b = prev.buildings[bid];
                    if (!b) return prev;
                    return {
                      ...prev,
                      buildings: {
                        ...prev.buildings,
                        [bid]: { ...b, hp: Math.min(b.maxHp, b.hp + 45) },
                      },
                    };
                  });
                  addFloatingText(u.x, u.y - 16, "+Repaired", "#86efac");
                }
                u.targetPlotId = undefined;
                u.targetBuildingId = undefined;
                u.state = "idle";
              }
            }
          } else if (u.kind === "archer") {
            const target = enemies[0];
            if (target) {
              const dx = target.x - u.x;
              const dy = target.y - u.y;
              const dist = Math.hypot(dx, dy);
              u.facing = dx >= 0 ? 1 : -1;
              if (dist > 220) {
                u.x += (dx / dist) * 78 * dt;
                u.y += (dy / dist) * 78 * dt;
                u.state = "walk";
                u.bobPhase += dt * 12;
              } else if (u.attackCooldown <= 0) {
                u.state = "attack";
                u.attackCooldown = 0.9;
                const spd = 290;
                projectilesRef.current.push({
                  id: nextIdRef.current++,
                  kind: "arrow",
                  x: u.x,
                  y: u.y - 6,
                  z: 6,
                  vx: (dx / dist) * spd,
                  vy: (dy / dist) * spd,
                  vz: 0,
                  damage: 16 + curSave.weaponLevel * 7,
                  splashRadius: 0,
                  fromEnemy: false,
                  life: 1.4,
                });
                playSfx(mutedRef.current, 620, 0.05);
              }
            } else {
              u.state = "idle";
            }
          } else if (u.kind.startsWith("enemy")) {
            // Enemy raider targets nearest built building
            const builtList = Object.values(curSave.buildings).filter((b) => b.level > 0 && b.hp > 0);
            const targetB = builtList[0];
            if (targetB) {
              const tx = targetB.x + targetB.w / 2;
              const ty = targetB.y + targetB.h / 2;
              const dx = tx - u.x;
              const dy = ty - u.y;
              const dist = Math.hypot(dx, dy);
              u.facing = dx >= 0 ? 1 : -1;
              if (dist > 46) {
                const spd = u.kind === "enemy_brute" ? 42 : 66;
                u.x += (dx / dist) * spd * dt;
                u.y += (dy / dist) * spd * dt;
                u.state = "walk";
                u.bobPhase += dt * 11;
              } else if (u.attackCooldown <= 0) {
                u.state = "attack";
                u.attackCooldown = 1.05;
                const dmg = u.kind === "enemy_brute" ? 18 : 10;
                spawnBurst(tx, ty, "#ef4444", 4, 45, 10);
                setSave((prev) => {
                  const b = prev.buildings[targetB.id];
                  if (!b) return prev;
                  return {
                    ...prev,
                    buildings: {
                      ...prev.buildings,
                      [targetB.id]: { ...b, hp: Math.max(10, b.hp - dmg) },
                    },
                  };
                });
              }
            }
          }
        }

        // Check if wave cleared
        if (raidActiveWave && enemies.length === 0) {
          setRaidActiveWave(false);
          const rewardCoins = 45 + curSave.wave * 20;
          const rewardWood = 15 + curSave.wave * 6;
          addFloatingText(430, 220, `WAVE DEFENDED! +${rewardCoins}c`, "#4ade80");
          playSfx(mutedRef.current, 740, 0.16);
          setStatusBanner(`Wave ${curSave.wave} defeated! Earned +${rewardCoins} coins & +${rewardWood} wood.`);
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + rewardCoins,
            wood: prev.wood + rewardWood,
            wave: prev.wave + 1,
            xp: prev.xp + 30,
          }));
        }
      } else {
        // RAID RIVAL CAMP MODE
        const targets = rivalBuildingsRef.current.filter((b) => !b.destroyed);
        // Enemy watchtowers shoot back
        for (const rb of targets) {
          if (rb.kind !== "tower") continue;
          rb.cooldownSec -= dt;
          const friendly = unitsRef.current.find(
            (u) => (u.kind === "archer" || u.kind === "goblin") && u.hp > 0,
          );
          if (friendly && rb.cooldownSec <= 0) {
            rb.cooldownSec = 1.65;
            const sx = rb.x + rb.w / 2;
            const sy = rb.y + 18;
            const dx = friendly.x - sx;
            const dy = friendly.y - sy;
            const dist = Math.max(1, Math.hypot(dx, dy));
            projectilesRef.current.push({
              id: nextIdRef.current++,
              kind: "arrow",
              x: sx,
              y: sy,
              z: 12,
              vx: (dx / dist) * 250,
              vy: (dy / dist) * 250,
              vz: 0,
              damage: 14,
              splashRadius: 0,
              fromEnemy: true,
              life: 1.5,
            });
          }
        }

        // Deployed Archers & Goblins attack nearest rival building
        for (const u of unitsRef.current) {
          if (u.hp <= 0) continue;
          u.attackCooldown = Math.max(0, u.attackCooldown - dt);
          // Goblins prefer loot storage first!
          const sortedTargets =
            u.kind === "goblin"
              ? [...targets].sort((a, b) => (a.kind === "storage" ? -1 : b.kind === "storage" ? 1 : 0))
              : targets;
          let nearest: RaidBuilding | null = null;
          let bestDist = Infinity;
          for (const rb of sortedTargets) {
            const d = Math.hypot(rb.x + rb.w / 2 - u.x, rb.y + rb.h / 2 - u.y);
            if (d < bestDist) {
              bestDist = d;
              nearest = rb;
            }
          }
          if (!nearest) {
            u.state = "idle";
            continue;
          }
          const tx = nearest.x + nearest.w / 2;
          const ty = nearest.y + nearest.h / 2;
          const dx = tx - u.x;
          const dy = ty - u.y;
          const dist = Math.max(1, Math.hypot(dx, dy));
          u.facing = dx >= 0 ? 1 : -1;
          const range = u.kind === "archer" ? 175 : 44;
          if (dist > range) {
            const spd = u.kind === "goblin" ? 96 : 68;
            u.x += (dx / dist) * spd * dt;
            u.y += (dy / dist) * spd * dt;
            u.state = "walk";
            u.bobPhase += dt * 13;
          } else if (u.attackCooldown <= 0) {
            u.state = "attack";
            if (u.kind === "archer") {
              u.attackCooldown = 0.85;
              projectilesRef.current.push({
                id: nextIdRef.current++,
                kind: "arrow",
                x: u.x,
                y: u.y - 6,
                z: 6,
                vx: (dx / dist) * 300,
                vy: (dy / dist) * 300,
                vz: 0,
                damage: 18 + curSave.weaponLevel * 8,
                splashRadius: 0,
                fromEnemy: false,
                life: 1.2,
              });
              playSfx(mutedRef.current, 600, 0.05);
            } else {
              u.attackCooldown = 0.65;
              const dmg = 26 + curSave.weaponLevel * 10;
              nearest.hp -= dmg;
              spawnBurst(tx, ty, "#f59e0b", 6, 65, 8);
              playSfx(mutedRef.current, 240, 0.06);
              if (nearest.hp <= 0 && !nearest.destroyed) {
                nearest.destroyed = true;
                shakeRef.current = 0.25;
                spawnBurst(tx, ty, "#f97316", 20, 120, 12);
                addFloatingText(tx, ty - 12, `+${nearest.lootCoins}c +${nearest.lootWood}w`, "#4ade80");
                setSave((prev) => ({
                  ...prev,
                  coins: prev.coins + nearest!.lootCoins,
                  wood: prev.wood + nearest!.lootWood,
                  xp: prev.xp + 20,
                }));
              }
            }
          }
        }
      }

      // 5) Physics Projectiles
      const nextProj: Projectile[] = [];
      for (const p of projectilesRef.current) {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "mortar") {
          p.vz -= 390 * dt; // Gravity!
          p.z += p.vz * dt;
          if (p.z <= 0) {
            // Mortar Splash Impact!
            shakeRef.current = 0.3;
            spawnBurst(p.x, p.y, "#f97316", 22, 130, 4);
            spawnBurst(p.x, p.y, "#78716c", 12, 90, 2);
            playSfx(mutedRef.current, 95, 0.18, "sawtooth");
            for (const u of unitsRef.current) {
              if (u.kind.startsWith("enemy") && u.hp > 0) {
                if (Math.hypot(u.x - p.x, u.y - p.y) <= p.splashRadius) {
                  u.hp -= p.damage;
                  addFloatingText(u.x, u.y - 14, `-${p.damage}`, "#fca5a5");
                }
              }
            }
            continue;
          }
          nextProj.push(p);
          continue;
        }

        // Arrow hit detection
        let hit = false;
        if (p.fromEnemy) {
          for (const u of unitsRef.current) {
            if ((u.kind === "archer" || u.kind === "goblin") && u.hp > 0) {
              if (Math.hypot(u.x - p.x, u.y - p.y) < 16) {
                u.hp -= p.damage;
                spawnBurst(p.x, p.y, "#ef4444", 4, 40, 6);
                hit = true;
                break;
              }
            }
          }
        } else if (modeRef.current === "village") {
          for (const u of unitsRef.current) {
            if (u.kind.startsWith("enemy") && u.hp > 0) {
              if (Math.hypot(u.x - p.x, u.y - p.y) < 16) {
                u.hp -= p.damage;
                spawnBurst(p.x, p.y, "#facc15", 4, 45, 6);
                addFloatingText(u.x, u.y - 14, `-${p.damage}`, "#fde047");
                hit = true;
                break;
              }
            }
          }
        } else {
          for (const rb of rivalBuildingsRef.current) {
            if (!rb.destroyed && p.x >= rb.x && p.x <= rb.x + rb.w && p.y >= rb.y && p.y <= rb.y + rb.h) {
              rb.hp -= p.damage;
              spawnBurst(p.x, p.y, "#fbbf24", 5, 50, 8);
              if (rb.hp <= 0) {
                rb.destroyed = true;
                shakeRef.current = 0.25;
                spawnBurst(rb.x + rb.w / 2, rb.y + rb.h / 2, "#f97316", 20, 115, 12);
                addFloatingText(rb.x + rb.w / 2, rb.y, `+${rb.lootCoins}c +${rb.lootWood}w`, "#4ade80");
                setSave((prev) => ({
                  ...prev,
                  coins: prev.coins + rb.lootCoins,
                  wood: prev.wood + rb.lootWood,
                  xp: prev.xp + 20,
                }));
              }
              hit = true;
              break;
            }
          }
        }
        if (!hit && p.life > 0) nextProj.push(p);
      }
      projectilesRef.current = nextProj;

      // Remove dead combat units
      unitsRef.current = unitsRef.current.filter((u) => {
        if (u.kind === "worker") return true;
        if (u.hp <= 0) {
          spawnBurst(u.x, u.y, u.kind.startsWith("enemy") ? "#ef4444" : "#94a3b8", 10, 70, 6);
          return false;
        }
        return true;
      });

      // 6) Update Particles & Floating Text
      particlesRef.current = particlesRef.current.filter((pt) => {
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vz -= pt.gravity * dt;
        pt.z = Math.max(0, pt.z + pt.vz * dt);
        return pt.life > 0;
      });
      textsRef.current = textsRef.current.filter((ft) => {
        ft.life -= dt;
        ft.y -= 24 * dt;
        return ft.life > 0;
      });
      shakeRef.current = Math.max(0, shakeRef.current - dt);

      // 7) Render Frame
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        ctx.save();
        if (shakeRef.current > 0) {
          const mag = shakeRef.current * 14;
          ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
        }
        drawVillageBackground(ctx, modeRef.current === "raid", timeSec);

        if (modeRef.current === "village") {
          for (const pl of curSave.plots) {
            drawPlot(ctx, pl, selectedPlotRef.current === pl.id, timeSec, curSave.richCompost);
          }
          for (const b of Object.values(curSave.buildings)) {
            drawBuilding(ctx, b, selectedBuildingRef.current === b.id, timeSec);
          }
        } else {
          for (const rb of rivalBuildingsRef.current) {
            drawRaidBuilding(ctx, rb, timeSec);
          }
        }

        const sortedUnits = [...unitsRef.current].sort((a, b) => a.y - b.y);
        for (const u of sortedUnits) {
          drawUnit(ctx, u, curSave.weaponLevel, curSave.armorLevel);
        }
        for (const pr of projectilesRef.current) {
          drawProjectile(ctx, pr);
        }
        drawParticlesAndText(ctx, particlesRef.current, textsRef.current);
        ctx.restore();
      }

      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [raidActiveWave]);

  // Canvas interaction (tap plot, tap building, or deploy raid troop)
  function handleCanvasClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
    const y = ((e.clientY - rect.top) / rect.height) * WORLD_H;

    if (mode === "raid") {
      if (x > 295) {
        setStatusBanner("Tap inside the blue dashed left zone to deploy your troops!");
        return;
      }
      if (deployKind === "archer") {
        if (save.archers <= 0) {
          setStatusBanner("No Archers left! Train more in Army & Raid.");
          return;
        }
        setSave((prev) => ({ ...prev, archers: prev.archers - 1 }));
        spawnUnit("archer", x, y);
        playSfx(muted, 520, 0.06);
      } else {
        if (save.goblins <= 0) {
          setStatusBanner("No Goblins left! Train more in Army & Raid.");
          return;
        }
        setSave((prev) => ({ ...prev, goblins: prev.goblins - 1 }));
        spawnUnit("goblin", x, y);
        playSfx(muted, 380, 0.06);
      }
      return;
    }

    // Check Farm Plots
    for (const pl of save.plots) {
      if (x >= pl.x && x <= pl.x + pl.w && y >= pl.y && y <= pl.y + pl.h) {
        setSelectedPlotId(pl.id);
        setSelectedBuildingId(null);

        if (pl.weeded) {
          spawnBurst(pl.x + pl.w / 2, pl.y + pl.h / 2, "#84cc16", 10, 60, 6);
          addFloatingText(pl.x + pl.w / 2, pl.y, "+3 Wood", "#bef264");
          playSfx(muted, 420, 0.07);
          setSave((prev) => ({
            ...prev,
            wood: prev.wood + 3,
            plots: prev.plots.map((p) => (p.id === pl.id ? { ...p, weeded: false } : p)),
          }));
          return;
        }

        if (!pl.cropId) {
          const crop = CROPS[selectedCrop];
          if (save.coins < crop.seedCost) {
            setStatusBanner(`Need ${crop.seedCost} coins to plant ${crop.name}.`);
            return;
          }
          spawnBurst(pl.x + pl.w / 2, pl.y + pl.h / 2, "#a16207", 8, 50, 4);
          playSfx(muted, 480, 0.07);
          setSave((prev) => ({
            ...prev,
            coins: prev.coins - crop.seedCost,
            plots: prev.plots.map((p) =>
              p.id === pl.id
                ? { ...p, cropId: selectedCrop, progressSec: 0, watered: prev.goldenCan }
                : p,
            ),
          }));
          return;
        }

        const crop = CROPS[pl.cropId];
        const effectiveGrow = save.richCompost ? crop.growthSec * 0.72 : crop.growthSec;
        if (pl.progressSec >= effectiveGrow) {
          const millMult = 1 + save.buildings.windmill.level * 0.2;
          const payout = Math.round(crop.sellPrice * millMult);
          spawnBurst(pl.x + pl.w / 2, pl.y + pl.h / 2, crop.color, 14, 75, 8);
          addFloatingText(pl.x + pl.w / 2, pl.y, `+${payout}c`, "#4ade80");
          playSfx(muted, 720, 0.1);
          setSave((prev) => ({
            ...prev,
            coins: prev.coins + payout,
            xp: prev.xp + 12,
            totalHarvested: prev.totalHarvested + 1,
            plots: prev.plots.map((p) =>
              p.id === pl.id ? { ...p, cropId: null, progressSec: 0, watered: false } : p,
            ),
          }));
          return;
        }

        if (!pl.watered) {
          spawnBurst(pl.x + pl.w / 2, pl.y + pl.h / 2, "#38bdf8", 8, 50, 8);
          addFloatingText(pl.x + pl.w / 2, pl.y, "💧 Watered", "#7dd3fc");
          playSfx(muted, 560, 0.06);
          setSave((prev) => ({
            ...prev,
            plots: prev.plots.map((p) => (p.id === pl.id ? { ...p, watered: true } : p)),
          }));
        }
        return;
      }
    }

    // Check Buildings
    for (const b of Object.values(save.buildings)) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        setSelectedBuildingId(b.id);
        setSelectedPlotId(null);
        setDockTab("build");
        setStatusBanner(`${b.name} (Lv.${b.level}) — ${b.description}`);
        return;
      }
    }
  }

  function upgradeBuilding(id: BuildingId) {
    const b = save.buildings[id];
    if (!b || b.level >= b.maxLevel) return;
    const cost = getUpgradeCost(b);
    if (save.coins < cost) {
      setStatusBanner(`Need ${cost} coins to ${b.level === 0 ? "build" : "upgrade"} ${b.name}.`);
      return;
    }
    const nextLv = b.level + 1;
    const nextMaxHp = b.maxHp + 60;
    spawnBurst(b.x + b.w / 2, b.y + b.h / 2, "#facc15", 16, 85, 14);
    addFloatingText(b.x + b.w / 2, b.y, `${b.name} Lv.${nextLv}!`, "#fde047");
    playSfx(muted, 660, 0.12);
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      level: id === "townhall" ? nextLv : prev.level,
      buildings: {
        ...prev.buildings,
        [id]: { ...b, level: nextLv, maxHp: nextMaxHp, hp: nextMaxHp },
      },
    }));
  }

  function repairAllBuildings() {
    const damaged = Object.values(save.buildings).filter((b) => b.level > 0 && b.hp < b.maxHp);
    if (damaged.length === 0) {
      setStatusBanner("All village buildings are already at full health!");
      return;
    }
    if (save.wood < 10) {
      setStatusBanner("Need 10 Wood to repair buildings.");
      return;
    }
    playSfx(muted, 520, 0.1);
    setSave((prev) => {
      const next = { ...prev.buildings };
      for (const b of damaged) {
        next[b.id] = { ...b, hp: b.maxHp };
      }
      return { ...prev, wood: prev.wood - 10, buildings: next };
    });
    setStatusBanner("Workers repaired all damaged buildings!");
  }

  function triggerDefenseWave() {
    if (mode !== "village") setMode("village");
    if (raidActiveWave) {
      setStatusBanner("Goblin Raiders are already attacking your yard!");
      return;
    }
    const count = 3 + save.wave;
    for (let i = 0; i < count; i++) {
      const isBrute = i === count - 1 && save.wave >= 2;
      spawnUnit(isBrute ? "enemy_brute" : "enemy_goblin", 360 + (i % 3) * 18, WORLD_H - 34 - i * 10);
    }
    setRaidActiveWave(true);
    playSfx(muted, 190, 0.18, "sawtooth");
    setStatusBanner(`Wave ${save.wave} Goblin Raiders incoming! Mortar & Archers engaging!`);
  }

  function startRivalRaid() {
    if (save.archers + save.goblins <= 0) {
      setStatusBanner("Train at least 1 Archer or Goblin before raiding!");
      return;
    }
    unitsRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    rivalBuildingsRef.current = createRivalCamp(save.wave);
    setMode("raid");
    setStatusBanner("Rival Goblin Camp! Tap inside the blue zone to deploy Archers & Goblins!");
  }

  function returnToVillage() {
    unitsRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    setMode("village");
    setStatusBanner("Returned to your Cozy Keep village!");
  }

  function resetGameData() {
    localStorage.removeItem(SAVE_KEY);
    unitsRef.current = [];
    projectilesRef.current = [];
    particlesRef.current = [];
    textsRef.current = [];
    setRaidActiveWave(false);
    setMode("village");
    setSave(createInitialSave());
    setMenuOpen(false);
    setStatusBanner("Cozy Keep game data reset (your Dhungro Pasal account is untouched).");
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#162116] text-stone-100 select-none">
      {/* Top Bar — NO Pause Button, Clear Exit & Menu */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-900/60 bg-[#1e2d1e] px-3 py-2.5 sm:px-5">
        <div className="flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-xl bg-amber-500/20 text-amber-300 ring-1 ring-amber-400/40">
            <Sprout className="size-5" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight sm:text-base">
              Cozy Keep · Village &amp; Strategy
            </h1>
            <p className="text-[11px] text-emerald-300/80">
              Keep Lv.{save.level} · Wave {save.wave} · Harvested {save.totalHarvested}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-300 ring-1 ring-amber-400/30">
            <Coins className="size-3.5" /> {save.coins}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300 ring-1 ring-emerald-400/30">
            <Trees className="size-3.5" /> {save.wood} Wood
          </span>
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            className="grid size-8 place-items-center rounded-lg bg-stone-800/80 text-stone-200 hover:bg-stone-700"
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-800/80 px-2.5 py-1.5 text-xs font-semibold hover:bg-stone-700"
          >
            <Menu className="size-3.5" /> Menu
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600/90 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500"
          >
            <ArrowLeft className="size-3.5" /> Exit
          </button>
        </div>
      </header>

      {/* Menu Popover (Delete/Reset Game Data ONLY, Switch Game) */}
      {menuOpen && (
        <div className="border-b border-emerald-900/60 bg-[#233523] px-4 py-3 text-xs">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <span className="text-stone-300">
              Village Menu — Resetting here only clears Cozy Keep save data, never your Dhungro Pasal account.
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {onSwitchToInferno && (
                <button
                  type="button"
                  onClick={onSwitchToInferno}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-500"
                >
                  <Flame className="size-3.5" /> Play Dhungro Inferno
                </button>
              )}
              <button
                type="button"
                onClick={resetGameData}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3 py-1.5 font-semibold text-white hover:bg-rose-600"
              >
                <Trash2 className="size-3.5" /> Delete Game Data
              </button>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="rounded-lg bg-stone-700 p-1.5 hover:bg-stone-600"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status Banner + Mode Switcher */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-3 pt-2.5">
        <p className="text-xs font-medium text-emerald-200/90">{statusBanner}</p>
        <div className="flex items-center gap-2">
          {mode === "village" ? (
            <>
              <button
                type="button"
                onClick={triggerDefenseWave}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-orange-500"
              >
                <Shield className="size-3.5" /> {raidActiveWave ? "Wave Active…" : `Defend Wave ${save.wave}`}
              </button>
              <button
                type="button"
                onClick={startRivalRaid}
                className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-500"
              >
                <Swords className="size-3.5" /> Raid Rival Camp ({save.archers + save.goblins})
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={returnToVillage}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <ArrowLeft className="size-3.5" /> Return to My Village
            </button>
          )}
        </div>
      </div>

      {/* Main 2D Simulated Village / Raid Canvas */}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center p-2 sm:p-3">
        <div className="w-full overflow-hidden rounded-2xl border-2 border-emerald-800/70 bg-[#1c2b1c] shadow-2xl">
          <canvas
            ref={canvasRef}
            width={WORLD_W}
            height={WORLD_H}
            onClick={handleCanvasClick}
            className="block aspect-[860/520] w-full cursor-pointer"
          />
        </div>
      </div>

      {/* Bottom Action Dock */}
      <footer className="border-t border-emerald-900/60 bg-[#1b291b] px-3 py-2.5 sm:px-5">
        <div className="mx-auto max-w-6xl">
          {mode === "raid" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDeployKind("archer")}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    deployKind === "archer"
                      ? "bg-emerald-600 text-white ring-2 ring-emerald-300"
                      : "bg-stone-800 text-stone-300"
                  }`}
                >
                  🏹 Deploy Archer ({save.archers})
                </button>
                <button
                  type="button"
                  onClick={() => setDeployKind("goblin")}
                  className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                    deployKind === "goblin"
                      ? "bg-lime-600 text-white ring-2 ring-lime-300"
                      : "bg-stone-800 text-stone-300"
                  }`}
                >
                  🗡️ Deploy Goblin ({save.goblins})
                </button>
              </div>
              <p className="text-xs text-stone-300">
                Tap inside the blue zone on the left to deploy troops &amp; loot enemy storages!
              </p>
            </div>
          ) : (
            <>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "plant", label: "Plant Crops", icon: Sprout },
                    { id: "build", label: "Build & Upgrade", icon: Hammer },
                    { id: "army", label: "Train Army", icon: Swords },
                    { id: "gear", label: "Gear & Shop", icon: ShoppingBag },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDockTab(t.id)}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold ${
                        dockTab === t.id
                          ? "bg-emerald-600 text-white"
                          : "bg-stone-800/80 text-stone-300 hover:bg-stone-700"
                      }`}
                    >
                      <Icon className="size-3.5" /> {t.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={repairAllBuildings}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-stone-800 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-stone-700"
                >
                  <Wrench className="size-3.5" /> Repair All (10 Wood)
                </button>
              </div>

              {dockTab === "plant" && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(Object.keys(CROPS) as CropId[]).map((cid) => {
                    const c = CROPS[cid];
                    const active = selectedCrop === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => setSelectedCrop(cid)}
                        className={`flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                          active
                            ? "bg-emerald-700/80 ring-2 ring-amber-400"
                            : "bg-stone-800/80 hover:bg-stone-700/80"
                        }`}
                      >
                        <span>
                          <span className="font-bold">
                            {c.emoji} {c.name}
                          </span>
                          <span className="block text-[11px] text-stone-300">
                            {c.growthSec}s · Sells {c.sellPrice}c
                          </span>
                        </span>
                        <span className="font-bold text-amber-300">{c.seedCost}c</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {dockTab === "build" && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {(Object.keys(save.buildings) as BuildingId[]).map((bid) => {
                    const b = save.buildings[bid];
                    const cost = getUpgradeCost(b);
                    const maxed = b.level >= b.maxLevel;
                    return (
                      <button
                        key={bid}
                        type="button"
                        disabled={maxed}
                        onClick={() => upgradeBuilding(bid)}
                        className={`rounded-xl px-2.5 py-2 text-left text-xs transition ${
                          selectedBuildingId === bid
                            ? "bg-amber-700/50 ring-2 ring-amber-400"
                            : "bg-stone-800/80 hover:bg-stone-700/80"
                        } disabled:opacity-60`}
                      >
                        <span className="block font-bold">
                          {b.name} {b.level === 0 ? "(New)" : `Lv.${b.level}`}
                        </span>
                        <span className="block text-[11px] text-amber-300">
                          {maxed ? "MAX LEVEL" : `${b.level === 0 ? "Build" : "Upgrade"}: ${cost}c`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {dockTab === "army" && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (save.coins < 18) return setStatusBanner("Need 18 coins to train an Archer.");
                      playSfx(muted, 540, 0.08);
                      setSave((prev) => ({ ...prev, coins: prev.coins - 18, archers: prev.archers + 1 }));
                    }}
                    className="rounded-xl bg-emerald-700/80 px-3.5 py-2 text-xs font-bold hover:bg-emerald-600"
                  >
                    🏹 Train Archer (18c) · Owned: {save.archers}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (save.coins < 14) return setStatusBanner("Need 14 coins to train a Goblin.");
                      playSfx(muted, 420, 0.08);
                      setSave((prev) => ({ ...prev, coins: prev.coins - 14, goblins: prev.goblins + 1 }));
                    }}
                    className="rounded-xl bg-lime-700/80 px-3.5 py-2 text-xs font-bold hover:bg-lime-600"
                  >
                    🗡️ Train Goblin (14c) · Owned: {save.goblins}
                  </button>
                  <span className="text-xs text-stone-300">
                    Tip: Archers also defend your yard automatically during raids!
                  </span>
                </div>
              )}

              {dockTab === "gear" && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <button
                    type="button"
                    onClick={() => {
                      const cost = save.weaponLevel * 45;
                      if (save.coins < cost) return setStatusBanner(`Need ${cost}c for Weapon Lv.${save.weaponLevel + 1}`);
                      setSave((p) => ({ ...p, coins: p.coins - cost, weaponLevel: p.weaponLevel + 1 }));
                    }}
                    className="rounded-xl bg-stone-800/80 px-3 py-2 text-left text-xs hover:bg-stone-700"
                  >
                    <span className="block font-bold">⚔️ Weapons Lv.{save.weaponLevel}</span>
                    <span className="text-[11px] text-amber-300">Upgrade: {save.weaponLevel * 45}c</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const cost = save.armorLevel * 40;
                      if (save.coins < cost) return setStatusBanner(`Need ${cost}c for Outfits Lv.${save.armorLevel + 1}`);
                      setSave((p) => ({ ...p, coins: p.coins - cost, armorLevel: p.armorLevel + 1 }));
                    }}
                    className="rounded-xl bg-stone-800/80 px-3 py-2 text-left text-xs hover:bg-stone-700"
                  >
                    <span className="block font-bold">🛡️ Outfits &amp; Armor Lv.{save.armorLevel}</span>
                    <span className="text-[11px] text-amber-300">Upgrade: {save.armorLevel * 40}c</span>
                  </button>
                  <button
                    type="button"
                    disabled={save.goldenCan}
                    onClick={() => {
                      if (save.coins < 65) return setStatusBanner("Need 65c for Golden Watering Can.");
                      setSave((p) => ({ ...p, coins: p.coins - 65, goldenCan: true }));
                    }}
                    className="rounded-xl bg-stone-800/80 px-3 py-2 text-left text-xs hover:bg-stone-700 disabled:opacity-60"
                  >
                    <span className="block font-bold">💧 Golden Can</span>
                    <span className="text-[11px] text-amber-300">
                      {save.goldenCan ? "OWNED (Auto-Water)" : "Buy: 65c"}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={save.richCompost}
                    onClick={() => {
                      if (save.coins < 80) return setStatusBanner("Need 80c for Rich Compost.");
                      setSave((p) => ({ ...p, coins: p.coins - 80, richCompost: true }));
                    }}
                    className="rounded-xl bg-stone-800/80 px-3 py-2 text-left text-xs hover:bg-stone-700 disabled:opacity-60"
                  >
                    <span className="block font-bold">🌿 Rich Compost</span>
                    <span className="text-[11px] text-amber-300">
                      {save.richCompost ? "OWNED (+28% Faster)" : "Buy: 80c"}
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
