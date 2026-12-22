import { CheckCircle2, Clock, Download, RefreshCw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  applyInAppUpdate,
  dismissFeedbackToast,
  snoozeAppUpdate,
  useAppUpdater,
} from "@/lib/app-updater";
import { SHOP } from "@/lib/shop";

export function AppUpdateManager() {
  const updater = useAppUpdater();

  return (
    <>
      {/* Manual Check / Status Toast */}
      {updater.feedbackToast && !updater.promptVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 px-4 py-3 text-xs font-medium text-fg shadow-lg backdrop-blur-md sm:left-6 sm:right-auto"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 shrink-0 text-[var(--color-primary-text)]" />
            <span>{updater.feedbackToast}</span>
          </span>
          <button
            type="button"
            onClick={dismissFeedbackToast}
            aria-label="Dismiss update status"
            className="rounded-full p-1 text-muted hover:bg-bg hover:text-fg"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* Non-Blocking In-App Auto-Update Notification Card (with Update Now & Later) */}
      {updater.promptVisible && updater.updateAvailable && (
        <aside
          role="dialog"
          aria-labelledby="adp-update-title"
          aria-describedby="adp-update-desc"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-3xl border border-border bg-surface p-5 text-fg shadow-2xl sm:left-6 sm:right-auto"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-2xl bg-surface-muted text-[var(--color-primary-text)]">
                <Sparkles className="size-4" />
              </span>
              <div>
                <p className="text-[11px] font-semibold tracking-[0.12em] text-[var(--color-primary-text)] uppercase">
                  In-App Update Ready · {updater.remote?.version ?? "New"}
                </p>
                <h2 id="adp-update-title" className="font-display text-base font-semibold text-fg">
                  Update {SHOP.name}
                </h2>
              </div>
            </div>
            {!updater.updating && (
              <button
                type="button"
                onClick={snoozeAppUpdate}
                aria-label="Update later"
                className="rounded-full p-1.5 text-muted hover:bg-bg hover:text-fg"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <p id="adp-update-desc" className="mt-2.5 text-xs leading-relaxed text-muted">
            {updater.remote?.notes ||
              "A newer version of Acharya Dhungro Pasal is ready. Update right here inside the app without reinstalling from the website."}
          </p>

          {updater.updating && (
            <div className="mt-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-fg">
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="size-3.5 animate-spin" />
                  {updater.statusMessage || "Updating app…"}
                </span>
                {updater.updateProgress !== null && (
                  <span className="tabular-nums">{updater.updateProgress}%</span>
                )}
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-200"
                  style={{ width: `${Math.max(8, updater.updateProgress ?? 25)}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-4 flex items-center gap-2.5">
            <Button
              type="button"
              variant="walnut"
              size="sm"
              disabled={updater.updating}
              onClick={() => void applyInAppUpdate()}
              className="flex-1 justify-center gap-1.5"
            >
              {updater.updating ? (
                <>
                  <RefreshCw className="size-3.5 animate-spin" />
                  <span>Updating…</span>
                </>
              ) : (
                <>
                  <Download className="size-3.5" />
                  <span>Update Now</span>
                </>
              )}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={updater.updating}
              onClick={snoozeAppUpdate}
              className="gap-1.5 px-3.5"
            >
              <Clock className="size-3.5" />
              <span>Later</span>
            </Button>
          </div>
        </aside>
      )}
    </>
  );
}
