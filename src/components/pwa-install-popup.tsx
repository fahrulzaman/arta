"use client";

import { useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";
import {
  dismissPwaPrompt,
  getPwaInstallServerSnapshot,
  getPwaInstallSnapshot,
  subscribePwaInstall,
  triggerPwaInstall,
} from "@/lib/pwa-install";

export function PwaInstallPopup() {
  const snapshot = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    getPwaInstallServerSnapshot
  );

  const shouldShow =
    !snapshot.isStandalone &&
    !snapshot.isInstalled &&
    !snapshot.dismissed &&
    (snapshot.canPrompt || snapshot.isIOS);

  if (!shouldShow) return null;

  return (
    <div
      role="dialog"
      aria-label="Pasang aplikasi Arta"
      className="fixed inset-x-4 bottom-20 z-40 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-96"
    >
      <div className="flip-card border-2 border-primary/35 border-l-4 border-l-gold p-4">
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon.svg"
            alt="Arta"
            className="h-10 w-10 shrink-0 rounded-xl shadow-[var(--shadow-card)]"
          />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-foreground">
              Pasang aplikasi Arta
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Buka instan dari layar utama tanpa buka browser
            </p>
          </div>
          <button
            type="button"
            onClick={dismissPwaPrompt}
            aria-label="Tutup popup install"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <X className="h-4 w-4 stroke-[1.75]" />
          </button>
        </div>

        {snapshot.canPrompt ? (
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void triggerPwaInstall()}
              className="flip-btn-gold inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 px-4 text-xs"
            >
              <Download className="h-3.5 w-3.5 stroke-[2]" />
              Install sekarang
            </button>
            <button
              type="button"
              onClick={dismissPwaPrompt}
              className="flip-btn-secondary inline-flex h-9 cursor-pointer items-center justify-center px-3.5 text-xs"
            >
              Nanti saja
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex items-start gap-2 rounded-xl border border-border bg-cream p-3 text-xs text-foreground-secondary">
              <Share className="mt-0.5 h-4 w-4 shrink-0 stroke-[1.75] text-primary" />
              <span>
                Tap tombol <strong>Share</strong> di bawah Safari, lalu pilih{" "}
                <strong>Add to Home Screen</strong>
              </span>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={dismissPwaPrompt}
                className="flip-btn-secondary inline-flex h-9 cursor-pointer items-center justify-center px-4 text-xs"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
