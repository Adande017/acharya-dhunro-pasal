import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Gamepad2,
  PlusSquare,
  RefreshCw,
  Share,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { openUpdatePrompt, useAppUpdater } from "@/lib/app-updater";
import { APP_DOWNLOAD, asset, SHOP } from "@/lib/shop";

function detectIsIos(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
}

export function DownloadPage({
  onHome,
  onOrder,
  onGames,
}: {
  onHome: () => void;
  onOrder: () => void;
  onGames: () => void;
}) {
  const [platform, setPlatform] = useState<"android" | "ios">(() =>
    detectIsIos() ? "ios" : "android",
  );
  const [copiedUrl, setCopiedUrl] = useState(false);
  const updater = useAppUpdater();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  async function copySafariLink() {
    try {
      await navigator.clipboard.writeText(window.location.origin + (import.meta.env.BASE_URL || "/"));
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard blocked on insecure context
    }
  }

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <header className="apple-chrome sticky top-0 z-40">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
          <Button type="button" variant="ghost" size="sm" onClick={onHome}>
            <ArrowLeft />
            <span>Home</span>
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onGames}>
              <Gamepad2 />
              <span className="hidden sm:inline">Arcade</span>
            </Button>
            <Button type="button" variant="walnut" size="sm" onClick={onOrder}>
              <ShoppingBag />
              <span>Pre-Order</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        {/* Platform Switcher */}
        <div className="mb-6 flex justify-center sm:justify-start">
          <div className="inline-grid grid-cols-2 gap-1 rounded-full border border-border bg-surface p-1 text-xs font-semibold shadow-xs">
            <button
              type="button"
              onClick={() => setPlatform("ios")}
              className={`rounded-full px-5 py-2 transition ${
                platform === "ios"
                  ? "bg-accent text-accent-foreground shadow-xs"
                  : "text-muted hover:text-fg"
              }`}
            >
              iPhone / iPad (iOS)
            </button>
            <button
              type="button"
              onClick={() => setPlatform("android")}
              className={`rounded-full px-5 py-2 transition ${
                platform === "android"
                  ? "bg-accent text-accent-foreground shadow-xs"
                  : "text-muted hover:text-fg"
              }`}
            >
              Android ({APP_DOWNLOAD.version} APK)
            </button>
          </div>
        </div>

        {/* Hero App Card */}
        <section className="apple-card overflow-hidden p-7 sm:p-10">
          <div className="grid items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex flex-col items-center">
              <div className="rounded-[26px] bg-bg p-2.5 shadow-[var(--shadow-border)]">
                <img
                  src={asset("brand/acharya-dhunro-pasal-logo.png")}
                  alt={`${SHOP.name} app icon`}
                  width={96}
                  height={96}
                  className="media size-24 rounded-[20px] bg-surface object-cover"
                />
              </div>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 text-[11px] font-semibold tabular-nums text-fg">
                <Smartphone className="size-3.5" />
                {platform === "ios" ? "iPhone · iOS App" : `Android · ${APP_DOWNLOAD.version}`}
              </span>
            </div>

            {platform === "ios" ? (
              <div>
                <p className="text-[0.7rem] font-semibold tracking-[0.16em] text-subtle uppercase">
                  iPhone &amp; iPad App (No App Store Wait)
                </p>
                <h1 className="apple-heading mt-2 text-3xl font-medium sm:text-4xl">
                  {SHOP.name} for iOS
                </h1>
                <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-muted sm:text-base">
                  Install {SHOP.name} straight onto your iPhone Home Screen from Safari. It launches
                  full-screen with our golden app icon for instant Chitwan pre-orders,{" "}
                  <strong>Dhungro Inferno</strong>, and your delivery QR receipt.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button type="button" variant="default" size="lg" className="px-6" onClick={() => void copySafariLink()}>
                    <Share className="size-4" />
                    <span>{copiedUrl ? "App Link Copied!" : "Copy Link for Safari"}</span>
                  </Button>
                  <Button type="button" variant="outline" size="lg" onClick={onOrder}>
                    <span>Pre-Order Now</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={updater.checking}
                    onClick={() => openUpdatePrompt()}
                  >
                    <RefreshCw className={`size-4 ${updater.checking ? "animate-spin" : ""}`} />
                    <span>
                      {updater.updateAvailable
                        ? `Update to ${updater.remote?.version ?? "Latest"}`
                        : "Check for Updates"}
                    </span>
                  </Button>
                </div>

                <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                  <ShieldCheck className="size-4 shrink-0 text-[var(--color-primary-text)]" />
                  Works on iOS 15+ Safari in full-screen standalone mode · Native Capacitor Xcode
                  build workflow included in repo.
                </p>
              </div>
            ) : (
              <div>
                <p className="text-[0.7rem] font-semibold tracking-[0.16em] text-subtle uppercase">
                  Official Android App
                </p>
                <h1 className="apple-heading mt-2 text-3xl font-medium sm:text-4xl">
                  {SHOP.name} for Android
                </h1>
                <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-muted sm:text-base">
                  Pre-order Dhungro, play <strong>Dhungro Inferno</strong> in full screen, and check
                  your points directly from your Android phone.
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Button asChild variant="default" size="lg" className="px-6">
                    <a href={APP_DOWNLOAD.apkUrl} download={APP_DOWNLOAD.fileName}>
                      <Download className="size-4" />
                      <span>Download {APP_DOWNLOAD.fileName}</span>
                    </a>
                  </Button>
                  <Button asChild variant="outline" size="lg">
                    <a href={APP_DOWNLOAD.releasesUrl} target="_blank" rel="noopener noreferrer">
                      Release Notes
                      <ArrowUpRight />
                    </a>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={updater.checking}
                    onClick={() => openUpdatePrompt()}
                  >
                    <RefreshCw className={`size-4 ${updater.checking ? "animate-spin" : ""}`} />
                    <span>
                      {updater.updateAvailable
                        ? `Update to ${updater.remote?.version ?? "Latest"}`
                        : "Check for Updates"}
                    </span>
                  </Button>
                </div>

                <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                  <ShieldCheck className="size-4 shrink-0 text-[var(--color-primary-text)]" />
                  Signed &amp; verified build directly from {SHOP.name} ({SHOP.city}, {SHOP.country}).
                </p>
              </div>
            )}
          </div>
        </section>

        {/* 3-Step Installation Guide */}
        <section className="mt-10">
          <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">
            Installation Guide
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-medium tracking-tight">
            {platform === "ios"
              ? "Install on iPhone in 3 quick taps"
              : "Install on Android in 3 easy steps"}
          </h2>

          {platform === "ios" ? (
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <article className="apple-card p-6">
                <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                  1
                </span>
                <h3 className="mt-4 font-medium text-fg">Open in Safari</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Visit this website in <strong>Safari</strong> on your iPhone or iPad (not inside
                  Facebook or Instagram’s in-app browser).
                </p>
              </article>
              <article className="apple-card p-6">
                <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                  2
                </span>
                <h3 className="mt-4 flex items-center gap-1.5 font-medium text-fg">
                  <span>Tap Share</span>
                  <Share className="size-4 text-[var(--color-primary-text)]" />
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Tap the <strong>Share</strong> icon at the bottom center of Safari, then scroll
                  down the sheet.
                </p>
              </article>
              <article className="apple-card p-6">
                <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                  3
                </span>
                <h3 className="mt-4 flex items-center gap-1.5 font-medium text-fg">
                  <span>Add to Home Screen</span>
                  <PlusSquare className="size-4 text-[var(--color-primary-text)]" />
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Tap <strong>Add to Home Screen</strong> → <strong>Add</strong>. The full-screen{" "}
                  <strong>Dhungro Pasal</strong> app appears right on your iPhone!
                </p>
              </article>
            </div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <article className="apple-card p-6">
                <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                  1
                </span>
                <h3 className="mt-4 font-medium text-fg">Download the APK</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Tap <strong>Download {APP_DOWNLOAD.fileName}</strong> above to save the installer
                  to your Android phone.
                </p>
              </article>
              <article className="apple-card p-6">
                <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                  2
                </span>
                <h3 className="mt-4 font-medium text-fg">Open the file</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  Tap the completed download notification or open it from your phone’s{" "}
                  <strong>Downloads</strong> folder.
                </p>
              </article>
              <article className="apple-card p-6">
                <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                  3
                </span>
                <h3 className="mt-4 font-medium text-fg">Allow &amp; Install</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  If Android asks, toggle <strong>Install unknown apps</strong> on for your browser,
                  then tap <strong>Install</strong>.
                </p>
              </article>
            </div>
          )}
        </section>

        {/* Highlights */}
        <section className="apple-card mt-10 p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
            What is in the app
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              "Full-screen Dhungro Inferno game with touch controls",
              "Account points, run history, and shop vouchers",
              "Direct Chitwan pre-order form, WhatsApp, and Global IME QR",
              "Full-screen iPhone standalone mode + signed Android APK",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-sm text-fg">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[var(--color-primary-text)]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
