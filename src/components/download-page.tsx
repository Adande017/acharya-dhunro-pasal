import { useEffect } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Download,
  Gamepad2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { APP_DOWNLOAD, asset, SHOP } from "@/lib/shop";

export function DownloadPage({
  onHome,
  onOrder,
  onGames,
}: {
  onHome: () => void;
  onOrder: () => void;
  onGames: () => void;
}) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="page-transition min-h-dvh bg-bg text-fg">
      <header className="sticky top-0 z-40 border-b border-border/80 bg-bg/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <Button type="button" variant="ghost" size="sm" onClick={onHome}>
            <ArrowLeft />
            <span>Back to Home</span>
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onGames}>
              <Gamepad2 />
              <span className="hidden sm:inline">Games</span>
            </Button>
            <Button type="button" size="sm" onClick={onOrder}>
              <ShoppingBag />
              <span>Order</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        {/* Hero App Card */}
        <section className="overflow-hidden rounded-[28px] border border-emerald-700/15 bg-surface p-6 shadow-[0_20px_50px_rgba(24,52,40,0.08)] sm:p-10">
          <div className="grid items-center gap-8 md:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex flex-col items-center">
              <div className="relative rounded-3xl bg-gradient-to-br from-[#0d7a52] to-[#17a572] p-3 shadow-lg">
                <img
                  src={asset("brand/acharya-dhunro-pasal-logo.png")}
                  alt={`${SHOP.name} app icon`}
                  width={96}
                  height={96}
                  className="size-24 rounded-2xl bg-surface object-cover"
                />
              </div>
              <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold tracking-wide text-emerald-900">
                <Smartphone className="size-3.5" />
                Android APK · {APP_DOWNLOAD.version}
              </span>
            </div>

            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-emerald-700 uppercase">
                Download Android App
              </p>
              <h1 className="mt-2 font-display text-3xl font-medium tracking-tight sm:text-4xl">
                {SHOP.name} for Android
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                Install our official Android app for smooth one-tap Dhungro ordering, full-screen <strong>Dhunro Inferno</strong> arcade gameplay, and instant access to your points &amp; rewards.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href={APP_DOWNLOAD.apkUrl}
                  download={APP_DOWNLOAD.fileName}
                  className="download-apk-btn px-6 py-3.5 text-sm"
                >
                  <Download className="size-4" />
                  <span>Download {APP_DOWNLOAD.fileName}</span>
                </a>
                <Button asChild variant="outline" size="lg">
                  <a href={APP_DOWNLOAD.releasesUrl} target="_blank" rel="noopener noreferrer">
                    GitHub Release Page
                    <ArrowUpRight />
                  </a>
                </Button>
              </div>

              <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                <ShieldCheck className="size-4 shrink-0 text-emerald-700" />
                Signed &amp; verified build directly from {SHOP.name} ({SHOP.city}, {SHOP.country}).
              </p>
            </div>
          </div>
        </section>

        {/* 3-Step Installation Guide */}
        <section className="mt-10">
          <p className="text-xs font-medium tracking-[0.18em] text-muted uppercase">
            Installation Guide
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-medium tracking-tight">
            Install in 3 easy steps
          </h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <article className="rounded-2xl bg-surface p-5 shadow-[var(--shadow-border)]">
              <span className="inline-grid size-8 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                1
              </span>
              <h3 className="mt-3 font-medium text-fg">Download the APK</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Tap the green <strong>Download {APP_DOWNLOAD.fileName}</strong> button above to save the installer to your Android phone.
              </p>
            </article>
            <article className="rounded-2xl bg-surface p-5 shadow-[var(--shadow-border)]">
              <span className="inline-grid size-8 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                2
              </span>
              <h3 className="mt-3 font-medium text-fg">Open the file</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Tap the completed download notification or open it from your phone’s <strong>Downloads</strong> folder.
              </p>
            </article>
            <article className="rounded-2xl bg-surface p-5 shadow-[var(--shadow-border)]">
              <span className="inline-grid size-8 place-items-center rounded-full bg-emerald-600 text-sm font-bold text-white">
                3
              </span>
              <h3 className="mt-3 font-medium text-fg">Allow &amp; Install</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                If Android asks, toggle <strong>Install unknown apps</strong> on for your browser, then tap <strong>Install</strong>.
              </p>
            </article>
          </div>
        </section>

        {/* Highlights */}
        <section className="mt-10 rounded-3xl bg-surface/85 p-6 shadow-[var(--shadow-border)] sm:p-8">
          <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.16em] text-muted uppercase">
            <Sparkles className="size-3.5 text-primary" />
            Included in the App
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              "Full-screen Dhunro Inferno arcade game with smooth touch controls",
              "Collect points, view run history & redeem vouchers for real Dhungro",
              "Dedicated Order page with live stock, WhatsApp & Global IME QR pay",
              "Fast offline-ready assets with clean native Android back navigation",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-sm text-fg">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-700" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
