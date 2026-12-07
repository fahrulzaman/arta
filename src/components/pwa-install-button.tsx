"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Download, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function subscribeStandalone(cb: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", cb);
  return () => media.removeEventListener("change", cb);
}

function getIsStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function getIsIOS(): boolean {
  if (typeof window === "undefined") return false;
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

export function PwaInstallButton() {
  const isStandalone = useSyncExternalStore(
    subscribeStandalone,
    getIsStandalone,
    () => false
  );
  const isIOS = useSyncExternalStore(
    () => () => {},
    getIsIOS,
    () => false
  );
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  };

  if (isStandalone || installed) {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-primary-bg px-4 py-2 text-xs font-semibold text-primary-dark dark:text-primary">
        <Check className="h-4 w-4 stroke-[2]" />
        Terpasang sebagai aplikasi
      </div>
    );
  }

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={() => void handleInstall()}
        className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
      >
        <Download className="h-4 w-4 stroke-[2]" />
        Install aplikasi Arta
      </button>
    );
  }

  if (isIOS) {
    return (
      <p className="inline-flex items-center gap-2 text-xs text-muted">
        <Smartphone className="h-4 w-4 shrink-0 stroke-[1.75] text-primary" />
        Di Safari iOS, tap Share lalu pilih Add to Home Screen
      </p>
    );
  }

  return (
    <p className="inline-flex items-center gap-2 text-xs text-muted">
      <Smartphone className="h-4 w-4 shrink-0 stroke-[1.75] text-primary" />
      Buka menu browser lalu pilih Install app atau Add to Home screen
    </p>
  );
}
