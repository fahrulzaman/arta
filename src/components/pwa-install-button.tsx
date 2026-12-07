"use client";

import { useSyncExternalStore } from "react";
import { Check, Download, Smartphone } from "lucide-react";
import {
  getPwaInstallServerSnapshot,
  getPwaInstallSnapshot,
  subscribePwaInstall,
  triggerPwaInstall,
} from "@/lib/pwa-install";

export function PwaInstallButton() {
  const snapshot = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    getPwaInstallServerSnapshot
  );

  if (snapshot.isStandalone || snapshot.isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 rounded-full border border-border bg-primary-bg px-4 py-2 text-xs font-semibold text-primary-dark dark:text-primary">
        <Check className="h-4 w-4 stroke-[2]" />
        Terpasang sebagai aplikasi
      </div>
    );
  }

  if (snapshot.canPrompt) {
    return (
      <button
        type="button"
        onClick={() => void triggerPwaInstall()}
        className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
      >
        <Download className="h-4 w-4 stroke-[2]" />
        Install aplikasi Arta
      </button>
    );
  }

  if (snapshot.isIOS) {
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
