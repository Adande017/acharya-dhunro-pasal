import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Gamepad2,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { SHOP } from "@/lib/shop";

type Run = { score: number; date: string };
type SavedGame = { points: number; best: number; history: Run[] };
type FallingItem = { id: number; x: number; y: number; kind: "puff" | "chili"; speed: number };

const STORAGE_KEY = "dhunro-arcade-v1";
const ARENA_WIDTH = 900;
const ARENA_HEIGHT = 500;
const RUN_SECONDS = 40;

function readSavedGame(): SavedGame {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (parsed && typeof parsed === "object") {
      const value = parsed as Partial<SavedGame>;
      return {
        points: Number.isFinite(value.points) ? Math.max(0, Number(value.points)) : 0,
        best: Number.isFinite(value.best) ? Math.max(0, Number(value.best)) : 0,
        history: Array.isArray(value.history)
          ? value.history
              .filter((run): run is Run => Boolean(run) && Number.isFinite(run.score) && typeof run.date === "string")
              .slice(0, 8)
          : [],
      };
    }
  } catch {
    // Storage can be unavailable in private browsing; the game still works for this visit.
  }
  return { points: 0, best: 0, history: [] };
}

function drawArena(
  canvas: HTMLCanvasElement,
  playerX: number,
  items: FallingItem[],
  lives: number,
  seconds: number,
  score: number,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== ARENA_WIDTH * ratio || canvas.height !== ARENA_HEIGHT * ratio) {
    canvas.width = ARENA_WIDTH * ratio;
    canvas.height = ARENA_HEIGHT * ratio;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const sky = context.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
  sky.addColorStop(0, "#24113f");
  sky.addColorStop(0.58, "#571d58");
  sky.addColorStop(1, "#c84c38");
  context.fillStyle = sky;
  context.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  for (let i = 0; i < 38; i += 1) {
    const x = (i * 173 + 37) % ARENA_WIDTH;
    const y = (i * 97 + 23) % 310;
    context.globalAlpha = 0.25 + ((i % 4) * 0.12);
    context.fillStyle = i % 3 === 0 ? "#ffe98a" : "#ffffff";
    context.beginPath();
    context.arc(x, y, i % 5 === 0 ? 2 : 1, 0, Math.PI * 2);
    context.fill();
  }
  context.globalAlpha = 1;
  context.fillStyle = "rgba(255, 190, 87, .16)";
  context.beginPath();
  context.ellipse(450, 470, 560, 105, 0, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = "rgba(255, 235, 190, .23)";
  context.setLineDash([8, 12]);
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(24, 420);
  context.lineTo(876, 420);
  context.stroke();
  context.setLineDash([]);

  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "30px system-ui, sans-serif";
  for (const item of items) {
    context.shadowColor = item.kind === "puff" ? "#ffd858" : "#ff624d";
    context.shadowBlur = 18;
    context.fillText(item.kind === "puff" ? "🌽" : "🌶️", item.x, item.y);
  }
  context.shadowColor = "#ffd858";
  context.shadowBlur = 24;
  context.font = "54px system-ui, sans-serif";
  context.fillText("🧺", playerX, 435);
  context.shadowBlur = 0;
  context.textAlign = "left";
  context.font = "700 16px system-ui, sans-serif";
  context.fillStyle = "#fff8df";
  context.fillText(`♥ ${lives}`, 24, 32);
  context.textAlign = "right";
  context.fillText(`${Math.max(0, seconds)}s   ·   ${score} pts`, 876, 32);
}

export function GamePage({ onHome, onShop }: { onHome: () => void; onShop: () => void }) {
  const [saved, setSaved] = useState<SavedGame>(readSavedGame);
  const [running, setRunning] = useState(false);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState(0);
  const [seconds, setSeconds] = useState(RUN_SECONDS);
  const [lives, setLives] = useState(3);
  const [playerX, setPlayerX] = useState(ARENA_WIDTH / 2);
  const arenaRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const keysRef = useRef(new Set<string>());
  const itemsRef = useRef<FallingItem[]>([]);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const playerRef = useRef(ARENA_WIDTH / 2);
  const lastHitRef = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Keep session scores visible even if persistent storage is blocked.
    }
  }, [saved]);

  useEffect(() => {
    if (!running) return;
    let lastFrame = performance.now();
    let lastSpawn = lastFrame;
    let lastUi = lastFrame;
    let elapsed = 0;
    let itemId = 0;
    let animation = 0;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!["ArrowLeft", "ArrowRight", "a", "A", "d", "D"].includes(event.key)) return;
      if (arenaRef.current?.contains(document.activeElement)) {
        event.preventDefault();
        keysRef.current.add(event.key.toLowerCase());
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => keysRef.current.delete(event.key.toLowerCase());
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    const tick = (now: number) => {
      const delta = Math.min((now - lastFrame) / 1000, 0.06);
      lastFrame = now;
      elapsed += delta;
      const direction = Number(keysRef.current.has("arrowright") || keysRef.current.has("d")) -
        Number(keysRef.current.has("arrowleft") || keysRef.current.has("a"));
      playerRef.current = Math.max(46, Math.min(ARENA_WIDTH - 46, playerRef.current + direction * 570 * delta));
      if (now - lastSpawn > 430) {
        lastSpawn = now;
        itemsRef.current.push({
          id: itemId++,
          x: 54 + Math.random() * (ARENA_WIDTH - 108),
          y: -20,
          kind: Math.random() < 0.39 ? "chili" : "puff",
          speed: 330 + Math.random() * 210 + elapsed * 2.2,
        });
      }

      const remaining: FallingItem[] = [];
      for (const item of itemsRef.current) {
        item.y += item.speed * delta;
        if (item.y > 394 && item.y < 462 && Math.abs(item.x - playerRef.current) < 48) {
          if (item.kind === "puff") {
            scoreRef.current += 10;
            setScore(scoreRef.current);
          } else if (now - lastHitRef.current > 850) {
            livesRef.current -= 1;
            lastHitRef.current = now;
            setLives(livesRef.current);
          }
        } else if (item.y < ARENA_HEIGHT + 35) {
          remaining.push(item);
        }
      }
      itemsRef.current = remaining;
      if (Math.floor(elapsed) !== Math.floor(elapsed - delta)) {
        const nextSeconds = Math.max(0, RUN_SECONDS - Math.floor(elapsed));
        setSeconds(nextSeconds);
      }
      if (now - lastUi > 45) {
        lastUi = now;
        setPlayerX(playerRef.current);
        if (canvasRef.current) {
          drawArena(canvasRef.current, playerRef.current, itemsRef.current, livesRef.current,
            Math.max(0, RUN_SECONDS - Math.floor(elapsed)), scoreRef.current);
        }
      }

      if (livesRef.current <= 0 || elapsed >= RUN_SECONDS) {
        const finalScore = scoreRef.current;
        setScore(finalScore);
        setSeconds(Math.max(0, RUN_SECONDS - Math.floor(elapsed)));
        setSaved((current) => ({
          points: current.points + finalScore,
          best: Math.max(current.best, finalScore),
          history: [{ score: finalScore, date: new Date().toISOString() }, ...current.history].slice(0, 8),
        }));
        setRunning(false);
        setFinished(true);
        return;
      }
      animation = window.requestAnimationFrame(tick);
    };
    animation = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(animation);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      keysRef.current.clear();
    };
  }, [running]);

  useEffect(() => {
    if (canvasRef.current) {
      drawArena(canvasRef.current, playerX, itemsRef.current, lives, seconds, score);
    }
  }, [playerX, lives, seconds, score]);

  function startGame() {
    scoreRef.current = 0;
    livesRef.current = 3;
    playerRef.current = ARENA_WIDTH / 2;
    itemsRef.current = [];
    lastHitRef.current = 0;
    setScore(0);
    setLives(3);
    setSeconds(RUN_SECONDS);
    setPlayerX(ARENA_WIDTH / 2);
    setFinished(false);
    setRunning(true);
    requestAnimationFrame(() => arenaRef.current?.focus());
  }

  const inquiry = `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(
    `Namaste! I played Dhunro Dash and have ${saved.points} game points. Can you tell me if there is a Dhunro offer available? I would also like to order ${SHOP.product}.`,
  )}`;

  return (
    <main className="game-page min-h-dvh" ref={arenaRef} tabIndex={-1} aria-label="Dhunro Dash game">
      <div className="game-shell">
        <header className="game-header">
          <button type="button" className="game-back" onClick={onHome}><ArrowLeft size={18} /> Back to pasal</button>
          <div className="game-brand"><span className="game-brand-icon"><Gamepad2 /></span><span>ACHARYA ARCADE</span></div>
          <a className="game-shop-link" href={inquiry} target="_blank" rel="noopener noreferrer"><ShoppingBag size={17} /> Shop Dhunro</a>
        </header>

        <section className="game-intro">
          <p className="game-eyebrow"><Zap size={15} /> NIGHTMARE MODE · FROM THE FIRST SECOND</p>
          <h1>Dhunro <span>Dash</span></h1>
          <p>Catch the golden puffs. Dodge the blazing chillies. Kathmandu’s snackiest arcade run starts at full speed!</p>
        </section>

        <section className="game-scoreboard" aria-label="Game statistics">
          <div><span>YOUR POINTS</span><strong>{saved.points.toLocaleString()}</strong></div>
          <div><span>PERSONAL BEST</span><strong>{saved.best.toLocaleString()}</strong></div>
          <div><span>THIS RUN</span><strong>{score.toLocaleString()}</strong></div>
        </section>

        <section className="game-arena-card" aria-label="Game arena">
          <div className="game-arena-topline"><span><Sparkles size={15} /> THE PUFF STORM</span><span>← → or A / D to move</span></div>
          <div className="game-canvas-wrap">
            <canvas ref={canvasRef} className="game-canvas" aria-label="Catch corn puffs and avoid chillies" />
            {!running && (
              <div className="game-overlay">
                {finished ? (
                  <><span className="game-overlay-emoji">{score ? "🏆" : "🔥"}</span><h2>{score ? "Dash complete!" : "The chillies got you!"}</h2><p>You collected <b>{score} points</b>. {score ? "Those puffs were worth every dodge." : "Ready for another shot?"}</p></>
                ) : (
                  <><span className="game-overlay-emoji">🎮</span><h2>Ready, snack runner?</h2><p>40 seconds. Three hearts. No warm-up. Go!</p></>
                )}
                <button className="game-start" type="button" onClick={startGame}><Zap size={18} /> {finished ? "Run it back" : "Start the dash"}</button>
              </div>
            )}
          </div>
          <div className="game-controls" aria-label="Touch controls">
            <button type="button" onPointerDown={() => keysRef.current.add("arrowleft")} onPointerUp={() => keysRef.current.delete("arrowleft")} onPointerLeave={() => keysRef.current.delete("arrowleft")} aria-label="Move left">←</button>
            <span>HOLD TO DODGE</span>
            <button type="button" onPointerDown={() => keysRef.current.add("arrowright")} onPointerUp={() => keysRef.current.delete("arrowright")} onPointerLeave={() => keysRef.current.delete("arrowright")} aria-label="Move right">→</button>
          </div>
          <p className="game-rules"><span>🌽 Catch a puff: <b>+10 points</b></span><span>🌶️ Hit a chili: <b>−1 heart</b></span><span>⚡ Speed ramps up as you play</span></p>
        </section>

        <div className="game-below-grid">
          <section className="game-panel game-shop-panel">
            <div className="game-panel-icon"><ShoppingBag size={21} /></div>
            <div><p className="game-eyebrow">CRAVING THE REAL THING?</p><h2>Take the Dhunro home.</h2><p>Browse the handmade Corn Puff Pipes and place an order right here at the pasal.</p></div>
            <button type="button" className="game-shop-button" onClick={onShop}>Go to the shop <ShoppingBag size={16} /></button>
            <a className="game-redeem-link" href={inquiry} target="_blank" rel="noopener noreferrer">Ask the shop about a points offer <span>↗</span></a>
            <small className="game-points-note">Game points are saved on this browser and are not cash or store credit. Offers must be confirmed by the shop.</small>
          </section>

          <section className="game-panel game-history-panel">
            <div className="game-history-heading"><div><p className="game-eyebrow"><Trophy size={14} /> YOUR ARCADE</p><h2>Run history</h2></div><span className="game-history-count">{saved.history.length} RUNS</span></div>
            {saved.history.length ? (
              <ol className="game-history-list">{saved.history.map((run, index) => <li key={`${run.date}-${index}`}><span className="game-history-place">{String(index + 1).padStart(2, "0")}</span><span><b>{run.score.toLocaleString()} points</b><small>{new Date(run.date).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</small></span><Trophy size={16} /></li>)}</ol>
            ) : <p className="game-empty-history">No runs yet. Your first dash is waiting!</p>}
            <div className="game-history-footer"><span><Zap size={14} /> {saved.points.toLocaleString()} lifetime points</span><span><RotateCw size={14} /> Saved on this device</span></div>
          </section>
        </div>

        <footer className="game-footer"><span>ACHARYA DHUNRO PASAL · KATHMANDU</span><button type="button" onClick={onHome}>Back to the pasal homepage</button></footer>
      </div>
    </main>
  );
}
