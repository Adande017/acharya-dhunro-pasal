import { useEffect, useState } from "react";
import { ArrowRight, Film, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { asset, SHOP, type PackId } from "@/lib/shop";

type ReelScene = {
  id: string;
  step: string;
  label: string;
  title: string;
  caption: string;
  image: string;
  packId?: PackId;
};

const REEL_SCENES: readonly ReelScene[] = [
  {
    id: "maize",
    step: "01",
    label: "Local maize",
    title: "Traditional non-hybrid corn.",
    caption: "We start with dry local maize before puffing each fresh pre-order batch in Bharatpur-15, Mangalpur.",
    image: "product/basket-bright.jpg",
  },
  {
    id: "snack",
    step: "02",
    label: "Teatime bags",
    title: "Light golden pipes for home.",
    caption: "Crisp enough for afternoon tea, office desks, and after-school snacks.",
    image: "product/closeup-bright.jpg",
    packId: "snack",
  },
  {
    id: "gatherings",
    step: "03",
    label: "Family packs",
    title: "Packed for birthdays and puja.",
    caption: "Larger sharing packs made from the same fresh batch.",
    image: "product/basket-bright.jpg",
    packId: "party",
  },
  {
    id: "wholesale",
    step: "04",
    label: "Kirana bulk",
    title: "Wholesale sacks for shops.",
    caption: "Pre-order online or call us for pickup in Bharatpur-15, Mangalpur or within-minutes delivery inside Chitwan.",
    image: "product/bulk-bright.jpg",
    packId: "bulk",
  },
] as const;

const SCENE_MS = 4500;

/**
 * Set this path once you render an MP4 with Remotion into `public/videos/dhunro-reel.mp4`.
 * When null, the interactive 4-scene reel player runs automatically.
 */
const RENDERED_REMOTION_MP4: string | null = null;

export function VideoReelSection({
  onOrder,
}: {
  onOrder: (pack?: PackId) => void;
}) {
  const [sceneIndex, setSceneIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (mq.matches) setPlaying(false);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!playing || RENDERED_REMOTION_MP4) return;
    const timer = window.setInterval(() => {
      setSceneIndex((prev) => (prev + 1) % REEL_SCENES.length);
    }, SCENE_MS);
    return () => window.clearInterval(timer);
  }, [playing]);

  const active = REEL_SCENES[sceneIndex];

  return (
    <section
      className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14"
      aria-labelledby="reel-heading"
    >
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
            Pasal Reel
          </p>
          <h2
            id="reel-heading"
            className="apple-heading mt-1.5 text-3xl font-medium text-fg sm:text-[2.25rem]"
          >
            Inside the batch, start to pack.
          </h2>
        </div>
        {!RENDERED_REMOTION_MP4 && (
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-2 rounded-full bg-surface px-3.5 py-2 text-xs font-semibold text-fg shadow-[var(--shadow-border)]"
            aria-label={playing ? "Pause reel" : "Play reel"}
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
            <span>{playing ? "Pause reel" : "Play reel"}</span>
          </button>
        )}
      </div>

      <div className="apple-card overflow-hidden p-3 sm:p-4">
        {RENDERED_REMOTION_MP4 ? (
          <div className="overflow-hidden rounded-[20px] bg-accent">
            <video
              src={asset(RENDERED_REMOTION_MP4)}
              poster={asset("product/basket-bright.jpg")}
              controls
              playsInline
              preload="metadata"
              className="aspect-[16/9] w-full object-cover"
            />
          </div>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
            {/* 16:9 Stage */}
            <div className="relative overflow-hidden rounded-[20px] bg-accent">
              <img
                key={active.id}
                src={asset(active.image)}
                alt={active.title}
                width={960}
                height={540}
                decoding="async"
                className="aspect-[16/10] w-full object-cover transition-opacity duration-300 sm:aspect-[16/9]"
              />
              <div className="apple-eased-scrim pointer-events-none absolute inset-x-0 bottom-0 px-5 pt-20 pb-5 text-white sm:px-7 sm:pb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/16 px-3 py-1 text-[0.7rem] font-semibold tabular-nums backdrop-blur-md">
                  <Film className="size-3" />
                  Scene {active.step} / 0{REEL_SCENES.length}
                </span>
                <h3 className="apple-heading mt-2.5 text-2xl font-medium text-white sm:text-3xl">
                  {active.title}
                </h3>
                <p className="mt-1.5 max-w-[46ch] text-sm leading-relaxed text-white/82">
                  {active.caption}
                </p>
              </div>
            </div>

            {/* Scene Selector & Direct Action */}
            <div className="flex flex-col justify-between gap-4 rounded-[20px] bg-bg p-4 sm:p-5">
              <div className="space-y-2" role="tablist" aria-label="Reel scenes">
                {REEL_SCENES.map((scene, idx) => {
                  const selected = idx === sceneIndex;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setSceneIndex(idx);
                        setPlaying(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left transition-[background-color,color,box-shadow] duration-150 ${
                        selected
                          ? "bg-surface text-fg shadow-[var(--shadow-border)]"
                          : "text-muted hover:bg-surface/60 hover:text-fg"
                      }`}
                    >
                      <span
                        className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold tabular-nums ${
                          selected
                            ? "bg-accent text-accent-foreground"
                            : "bg-surface-muted text-muted"
                        }`}
                      >
                        {scene.step}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{scene.label}</span>
                        <span className="block truncate text-xs text-muted">{scene.title}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/80 pt-4">
                <p className="text-xs text-muted">
                  Made fresh in {SHOP.city}. Ready for promo videos.
                </p>
                <Button
                  type="button"
                  variant="walnut"
                  size="sm"
                  onClick={() => onOrder(active.packId)}
                >
                  <span>Order now</span>
                  <ArrowRight className="size-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
