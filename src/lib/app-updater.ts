import { useEffect, useState } from "react";
import { APP_DOWNLOAD } from "./shop";
import { isNativeAndroidApp } from "./supabase";

const PUBLIC_WEB_URL = "https://adande017.github.io/acharya-dhunro-pasal/";

export interface RemoteVersionManifest {
  version: string;
  versionCode: number;
  buildId: string;
  releasedAt?: string;
  apkUrl?: string;
  webUrl?: string;
  notes?: string;
}

export interface AppUpdaterState {
  installedVersion: string;
  installedVersionCode: number;
  installedBuildId: string;
  checking: boolean;
  updating: boolean;
  updateProgress: number | null;
  statusMessage: string;
  feedbackToast: string;
  updateAvailable: boolean;
  promptVisible: boolean;
  remote: RemoteVersionManifest | null;
  lastCheckedAt: string | null;
}

interface NativeAndroidBridge {
  getAppVersionName?: () => string;
  getAppVersionCode?: () => number;
  downloadAndInstallApk?: (url: string) => boolean;
  clearWebCacheAndReload?: () => boolean;
  openExternalUrl?: (url: string) => boolean;
}

const SNOOZE_STORAGE_KEY = "adp_update_snooze_v1";
const SNOOZE_DURATION_MS = 6 * 60 * 60 * 1000; // 6 hours when user taps "Later"
const AUTO_CHECK_INTERVAL_MS = 10 * 60 * 1000; // Check every 10 minutes in background on APK & iOS

function getAndroidBridge(): NativeAndroidBridge | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { AndroidApp?: NativeAndroidBridge };
  return w.AndroidApp ?? null;
}

/**
 * Returns true ONLY for Android APK, iOS Capacitor, installed iOS/Android Home-Screen apps,
 * and Android/iOS mobile devices — keeping desktop web completely untouched by auto-update prompts.
 */
export function isMobileAppSurface(): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  if (isNativeAndroidApp()) return true;
  if (window.location.protocol === "capacitor:") return true;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (window.matchMedia?.("(display-mode: standalone)")?.matches) return true;
  const ua = navigator.userAgent || "";
  if (/Android|iPhone|iPad|iPod/i.test(ua)) return true;
  if (ua.includes("Macintosh") && navigator.maxTouchPoints > 1) return true;
  return false;
}

function detectInstalledVersion(): { version: string; versionCode: number; buildId: string } {
  const baseVer = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : APP_DOWNLOAD.version;
  const baseCode = typeof __APP_VERSION_CODE__ !== "undefined" ? __APP_VERSION_CODE__ : 8;
  const baseBuild = typeof __APP_BUILD_ID__ !== "undefined" ? __APP_BUILD_ID__ : "v1.7-local";

  const bridge = getAndroidBridge();
  const nativeName = bridge?.getAppVersionName?.()?.trim();
  const nativeCode = bridge?.getAppVersionCode?.() ?? 0;

  return {
    version: nativeName ? (nativeName.startsWith("v") ? nativeName : `v${nativeName}`) : baseVer,
    versionCode: nativeCode > 0 ? nativeCode : baseCode,
    buildId: baseBuild,
  };
}

function parseSemver(v: string): number[] {
  return v
    .replace(/^v/i, "")
    .split(/[^0-9]+/)
    .filter(Boolean)
    .map((n) => Number.parseInt(n, 10) || 0);
}

function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

function getSnoozedKey(): { targetKey: string; until: number } | null {
  try {
    const raw = localStorage.getItem(SNOOZE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { targetKey?: string; until?: number };
    if (!parsed.targetKey || typeof parsed.until !== "number") return null;
    if (Date.now() > parsed.until) {
      localStorage.removeItem(SNOOZE_STORAGE_KEY);
      return null;
    }
    return { targetKey: parsed.targetKey, until: parsed.until };
  } catch {
    return null;
  }
}

function makeTargetKey(m: RemoteVersionManifest): string {
  return `${m.version}::${m.versionCode}::${m.buildId}`;
}

const initialInstalled = detectInstalledVersion();

let state: AppUpdaterState = {
  installedVersion: initialInstalled.version,
  installedVersionCode: initialInstalled.versionCode,
  installedBuildId: initialInstalled.buildId,
  checking: false,
  updating: false,
  updateProgress: null,
  statusMessage: "",
  feedbackToast: "",
  updateAvailable: false,
  promptVisible: false,
  remote: null,
  lastCheckedAt: null,
};

let swRegistration: ServiceWorkerRegistration | null = null;
let toastTimer: number | null = null;
let started = false;
const listeners = new Set<() => void>();

function emit() {
  for (const fn of listeners) fn();
}

function setState(patch: Partial<AppUpdaterState>) {
  state = { ...state, ...patch };
  emit();
}

function showFeedback(message: string, durationMs = 4500) {
  if (toastTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(toastTimer);
  }
  setState({ feedbackToast: message });
  if (typeof window !== "undefined" && durationMs > 0) {
    toastTimer = window.setTimeout(() => {
      setState({ feedbackToast: "" });
    }, durationMs);
  }
}

export function dismissFeedbackToast() {
  if (toastTimer !== null && typeof window !== "undefined") {
    window.clearTimeout(toastTimer);
  }
  setState({ feedbackToast: "" });
}

function getManifestUrls(): string[] {
  const ts = Date.now();
  const remoteCanonical = `${PUBLIC_WEB_URL.replace(/\/$/, "")}/version.json?t=${ts}`;
  if (typeof window === "undefined") return [remoteCanonical];

  const isCapLocal =
    isNativeAndroidApp() ||
    window.location.protocol === "capacitor:" ||
    (window.location.hostname === "localhost" && !window.location.port);

  if (isCapLocal) {
    return [remoteCanonical];
  }

  const base = import.meta.env.BASE_URL || "/";
  const prefix = base.endsWith("/") ? base : `${base}/`;
  const localUrl = new URL(`${prefix}version.json?t=${ts}`, window.location.origin).toString();
  return localUrl === remoteCanonical ? [localUrl] : [localUrl, remoteCanonical];
}

function isRemoteNewer(remote: RemoteVersionManifest): boolean {
  const inst = detectInstalledVersion();
  if (remote.versionCode > inst.versionCode) return true;
  if (compareSemver(remote.version, inst.version) > 0) return true;

  // For iOS Home-Screen App (PWA) & Android PWA builds, detect same-version hotfix builds via buildId
  const isLocalDev = inst.buildId.endsWith("-local") || remote.buildId.endsWith("-local");
  if (!getAndroidBridge() && !isLocalDev && remote.buildId && remote.buildId !== inst.buildId) {
    return true;
  }
  return Boolean(swRegistration?.waiting);
}

export async function checkForAppUpdates(options?: { manual?: boolean }): Promise<boolean> {
  const manual = Boolean(options?.manual);
  if (!manual && !isMobileAppSurface()) return false;
  if (state.checking) return state.updateAvailable;

  const inst = detectInstalledVersion();
  setState({
    installedVersion: inst.version,
    installedVersionCode: inst.versionCode,
    installedBuildId: inst.buildId,
    checking: true,
    statusMessage: manual ? "Checking for app updates…" : state.statusMessage,
  });

  try {
    if (swRegistration) {
      await swRegistration.update().catch(() => {});
    }

    let fetched: RemoteVersionManifest | null = null;
    for (const url of getManifestUrls()) {
      try {
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) continue;
        const json = (await res.json()) as Partial<RemoteVersionManifest>;
        if (typeof json.version === "string") {
          fetched = {
            version: json.version,
            versionCode: typeof json.versionCode === "number" ? json.versionCode : inst.versionCode,
            buildId: typeof json.buildId === "string" ? json.buildId : json.version,
            releasedAt: json.releasedAt,
            apkUrl: json.apkUrl || APP_DOWNLOAD.apkUrl,
            webUrl: json.webUrl || PUBLIC_WEB_URL,
            notes: json.notes,
          };
          break;
        }
      } catch {
        // Try fallback manifest URL
      }
    }

    const nowIso = new Date().toISOString();

    if (!fetched && swRegistration?.waiting) {
      fetched = {
        version: inst.version,
        versionCode: inst.versionCode,
        buildId: `sw-${Date.now()}`,
        apkUrl: APP_DOWNLOAD.apkUrl,
        webUrl: PUBLIC_WEB_URL,
        notes: "A fresh app update is downloaded and ready to apply.",
      };
    }

    if (!fetched) {
      setState({ checking: false, lastCheckedAt: nowIso, statusMessage: "" });
      if (manual) {
        showFeedback(`Could not reach update server. Installed version: ${inst.version}.`);
      }
      return false;
    }

    const newer = isRemoteNewer(fetched);
    if (newer) {
      if (manual) {
        try {
          localStorage.removeItem(SNOOZE_STORAGE_KEY);
        } catch {
          // Ignore storage error
        }
      }
      const snoozed = getSnoozedKey();
      const targetKey = makeTargetKey(fetched);
      const isSnoozed = !manual && snoozed?.targetKey === targetKey;

      setState({
        checking: false,
        remote: fetched,
        updateAvailable: true,
        promptVisible: !isSnoozed,
        lastCheckedAt: nowIso,
        statusMessage: `New update ${fetched.version} is ready.`,
      });

      if (!isSnoozed && typeof Notification !== "undefined" && Notification.permission === "granted") {
        try {
          new Notification(`Acharya Dhungro Pasal ${fetched.version} Available`, {
            body: fetched.notes || "Tap inside the app to update in one click.",
          });
        } catch {
          // Ignore on mobile browsers requiring SW showNotification
        }
      }
      return true;
    }

    setState({
      checking: false,
      remote: fetched,
      updateAvailable: false,
      promptVisible: false,
      lastCheckedAt: nowIso,
      statusMessage: "",
    });
    if (manual) {
      showFeedback(`You're on the latest version (${inst.version}) ✓`);
    }
    return false;
  } finally {
    if (state.checking) {
      setState({ checking: false });
    }
  }
}

export function snoozeAppUpdate(): void {
  if (state.remote) {
    try {
      localStorage.setItem(
        SNOOZE_STORAGE_KEY,
        JSON.stringify({
          targetKey: makeTargetKey(state.remote),
          until: Date.now() + SNOOZE_DURATION_MS,
        }),
      );
    } catch {
      // Ignore storage error
    }
  }
  setState({ promptVisible: false });
  showFeedback("Update saved for later. Tap Menu → Check for Updates anytime.");
}

export function openUpdatePrompt(): void {
  if (state.updateAvailable) {
    setState({ promptVisible: true });
  } else {
    void checkForAppUpdates({ manual: true });
  }
}

export async function applyInAppUpdate(): Promise<void> {
  if (state.updating) return;
  const targetApkUrl = state.remote?.apkUrl || APP_DOWNLOAD.apkUrl;
  const bridge = getAndroidBridge();

  // 1. Native Android APK: True in-app APK download + Android Package Installer prompt (zero website visit!)
  if (isNativeAndroidApp() && bridge) {
    if (typeof bridge.downloadAndInstallApk === "function") {
      setState({
        updating: true,
        updateProgress: 2,
        promptVisible: true,
        statusMessage: "Starting in-app Android update…",
      });
      const startedOk = bridge.downloadAndInstallApk(targetApkUrl);
      if (startedOk) return;
    }

    // Fallback for older v1.4 installed APK before upgrading to v1.5 native bridge
    setState({
      updating: true,
      updateProgress: 50,
      statusMessage: "Opening signed Android update package…",
    });
    bridge.clearWebCacheAndReload?.();
    if (bridge.openExternalUrl?.(targetApkUrl)) {
      window.setTimeout(() => {
        setState({ updating: false, updateProgress: null });
      }, 2500);
      return;
    }
  }

  // 2. iOS App (Home-Screen PWA / Capacitor) & Android PWA: In-place SW + Cache refresh (zero website reinstall!)
  setState({
    updating: true,
    updateProgress: 35,
    statusMessage: "Applying latest update in-app…",
  });

  try {
    if ("serviceWorker" in navigator) {
      const reg = swRegistration ?? (await navigator.serviceWorker.getRegistration());
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: "APPLY_IN_APP_UPDATE" });
      } else if (reg?.active) {
        reg.active.postMessage({ type: "APPLY_IN_APP_UPDATE" });
      }
      await reg?.update().catch(() => {});
    }

    setState({ updateProgress: 75, statusMessage: "Refreshing cached assets…" });

    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }

    setState({ updateProgress: 100, statusMessage: "Restarting updated app…" });

    const url = new URL(window.location.href);
    url.searchParams.set("_upd", String(Date.now()));
    window.setTimeout(() => {
      window.location.replace(url.toString());
    }, 350);
  } catch {
    window.location.reload();
  }
}

export function initAppUpdater(): void {
  if (started || typeof window === "undefined") return;
  started = true;

  // Clean temporary `_upd` cache-buster param after an in-app reload
  if (window.location.search.includes("_upd=")) {
    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete("_upd");
    window.history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    showFeedback(`Updated to ${detectInstalledVersion().version} ✓`);
  }

  // Listen to native Android APK download progress callbacks
  const w = window as unknown as {
    __onNativeApkUpdateProgress?: (payload: {
      percent?: number;
      status?: string;
      message?: string;
    }) => void;
  };
  w.__onNativeApkUpdateProgress = (payload) => {
    const pct = typeof payload.percent === "number" ? payload.percent : null;
    const status = payload.status || "";
    const msg = payload.message || "";

    if (status === "error") {
      setState({
        updating: false,
        updateProgress: null,
        statusMessage: msg || "Update could not complete.",
      });
      showFeedback(msg || "Update failed. Please check connection and tap Update Now again.", 6000);
      return;
    }

    if (status === "installing" || status === "permission_required") {
      setState({
        updating: false,
        updateProgress: 100,
        statusMessage: msg,
      });
      if (msg) showFeedback(msg, 6500);
      return;
    }

    setState({
      updating: true,
      updateProgress: pct,
      statusMessage: msg || "Downloading app update…",
    });
  };

  // Scope automatic background Service Worker checks & timers strictly to Android APK & iOS surfaces
  if (!isMobileAppSurface()) {
    return;
  }

  const isCapNative = isNativeAndroidApp() || window.location.protocol === "capacitor:";
  if ("serviceWorker" in navigator && !isCapNative) {
    const base = import.meta.env.BASE_URL || "/";
    const prefix = base.endsWith("/") ? base : `${base}/`;
    navigator.serviceWorker
      .register(`${prefix}sw.js`, { scope: prefix })
      .then((reg) => {
        swRegistration = reg;
        if (reg.waiting) {
          void checkForAppUpdates({ manual: false });
        }
        reg.addEventListener("updatefound", () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              void checkForAppUpdates({ manual: false });
            }
          });
        });
      })
      .catch(() => {
        // Service worker optional in private windows
      });
  }

  window.setTimeout(() => {
    void checkForAppUpdates({ manual: false });
  }, 2200);

  window.setInterval(() => {
    void checkForAppUpdates({ manual: false });
  }, AUTO_CHECK_INTERVAL_MS);

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      void checkForAppUpdates({ manual: false });
    }
  });

  window.addEventListener("online", () => {
    void checkForAppUpdates({ manual: false });
  });
}

export function useAppUpdater(): AppUpdaterState {
  const [snap, setSnap] = useState<AppUpdaterState>(state);
  useEffect(() => {
    initAppUpdater();
    const onUpdate = () => setSnap(state);
    listeners.add(onUpdate);
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);
  return snap;
}
