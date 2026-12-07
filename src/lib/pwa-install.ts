"use client";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export interface PwaInstallSnapshot {
  canPrompt: boolean;
  isStandalone: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  dismissed: boolean;
}

const DISMISS_STORAGE_KEY = "arta-pwa-dismissed-at";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const SERVER_SNAPSHOT: PwaInstallSnapshot = {
  canPrompt: false,
  isStandalone: false,
  isInstalled: false,
  isIOS: false,
  dismissed: true,
};

const listeners = new Set<() => void>();
let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let cachedSnapshot: PwaInstallSnapshot = SERVER_SNAPSHOT;

function readStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone ===
      true
  );
}

function readIsIOS(): boolean {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function readDismissed(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const ts = Number(raw);
    if (!Number.isFinite(ts)) return false;
    return Date.now() - ts < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

function refreshSnapshot() {
  const next: PwaInstallSnapshot = {
    canPrompt: deferredPrompt !== null,
    isStandalone: readStandalone(),
    isInstalled: installedFlag,
    isIOS: readIsIOS(),
    dismissed: readDismissed(),
  };

  if (
    cachedSnapshot.canPrompt === next.canPrompt &&
    cachedSnapshot.isStandalone === next.isStandalone &&
    cachedSnapshot.isInstalled === next.isInstalled &&
    cachedSnapshot.isIOS === next.isIOS &&
    cachedSnapshot.dismissed === next.dismissed
  ) {
    return;
  }

  cachedSnapshot = next;
  for (const listener of listeners) {
    listener();
  }
}

function ensureInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  cachedSnapshot = {
    canPrompt: deferredPrompt !== null,
    isStandalone: readStandalone(),
    isInstalled: installedFlag,
    isIOS: readIsIOS(),
    dismissed: readDismissed(),
  };

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    refreshSnapshot();
  });

  window.addEventListener("appinstalled", () => {
    installedFlag = true;
    deferredPrompt = null;
    refreshSnapshot();
  });

  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", () => {
    refreshSnapshot();
  });
}

export function subscribePwaInstall(listener: () => void): () => void {
  ensureInitialized();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPwaInstallSnapshot(): PwaInstallSnapshot {
  ensureInitialized();
  return cachedSnapshot;
}

export function getPwaInstallServerSnapshot(): PwaInstallSnapshot {
  return SERVER_SNAPSHOT;
}

export async function triggerPwaInstall(): Promise<boolean> {
  if (!deferredPrompt) return false;
  await deferredPrompt.prompt();
  const choice = await deferredPrompt.userChoice;
  deferredPrompt = null;
  if (choice.outcome === "accepted") {
    installedFlag = true;
  }
  refreshSnapshot();
  return choice.outcome === "accepted";
}

export function dismissPwaPrompt(): void {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
  }
  refreshSnapshot();
}
