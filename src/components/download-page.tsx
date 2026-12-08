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
              <span>Order</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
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
                Android · {APP_DOWNLOAD.version}
              </span>
            </div>

            <div>
              <p className="text-[0.7rem] font-semibold tracking-[0.16em] text-subtle uppercase">
                Official Android App
              </p>
              <h1 className="apple-heading mt-2 text-3xl font-medium sm:text-4xl">
                {SHOP.name} for Android
              </h1>
              <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-muted sm:text-base">
                Order Dhungro, play <strong>Dhunro Inferno</strong> in full screen, and check your
                points directly from your Android phone.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Button asChild variant="walnut" size="lg" className="px-6">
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
              </div>

              <p className="mt-4 flex items-center gap-2 text-xs text-muted">
                <ShieldCheck className="size-4 shrink-0 text-primary" />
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
            <article className="apple-card p-6">
              <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                1
              </span>
              <h3 className="mt-4 font-medium text-fg">Download the APK</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Tap <strong>Download {APP_DOWNLOAD.fileName}</strong> above to save the installer to your Android phone.
              </p>
            </article>
            <article className="apple-card p-6">
              <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                2
              </span>
              <h3 className="mt-4 font-medium text-fg">Open the file</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                Tap the completed download notification or open it from your phone’s <strong>Downloads</strong> folder.
              </p>
            </article>
            <article className="apple-card p-6">
              <span className="inline-grid size-8 place-items-center rounded-full bg-accent text-sm font-semibold tabular-nums text-accent-foreground">
                3
              </span>
              <h3 className="mt-4 font-medium text-fg">Allow &amp; Install</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted">
                If Android asks, toggle <strong>Install unknown apps</strong> on for your browser, then tap <strong>Install</strong>.
              </p>
            </article>
          </div>
        </section>

        {/* Highlights */}
        <section className="apple-card mt-10 p-6 sm:p-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-subtle uppercase">
            What is in the app
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              "Full-screen Dhunro Inferno game with touch controls",
              "Account points, run history, and shop vouchers",
              "Direct order form with live stock, WhatsApp, and Global IME QR",
              "Works smoothly with Android back navigation",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5 text-sm text-fg">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
