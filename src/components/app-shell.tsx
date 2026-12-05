"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  LayoutDashboard,
  Moon,
  PieChart,
  Plus,
  Settings,
  Sun,
  Wallet,
} from "lucide-react";
import type { TransactionType } from "@/db/schema";
import type { AuthUser } from "@/lib/types";
import { useTheme } from "@/components/theme-provider";
import { QuickEntryModal } from "@/components/quick-entry-modal";

interface QuickEntryOpenDetail {
  type?: TransactionType;
  walletId?: string;
}

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Ringkasan", icon: LayoutDashboard },
  { href: "/transaksi", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/budget", label: "Budget", icon: PieChart },
  { href: "/dompet", label: "Dompet", icon: Wallet },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
] as const;

export function AppShell({
  user,
  children,
}: {
  user: AuthUser;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [quickEntryPreset, setQuickEntryPreset] = useState<QuickEntryOpenDetail>({});

  const openQuickEntry = useCallback((detail: QuickEntryOpenDetail = {}) => {
    setQuickEntryPreset(detail);
    setQuickEntryOpen(true);
  }, []);

  const closeQuickEntry = useCallback(() => {
    setQuickEntryOpen(false);
    setQuickEntryPreset({});
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(resolvedTheme === "dark" ? "light" : "dark");
  }, [resolvedTheme, setTheme]);

  useEffect(() => {
    const handleOpenEvent = (event: Event) => {
      const custom = event as CustomEvent<QuickEntryOpenDetail | undefined>;
      openQuickEntry(custom.detail ?? {});
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          target.isContentEditable
        ) {
          return;
        }
      }
      if (event.key === "n" || event.key === "N") {
        event.preventDefault();
        openQuickEntry({});
      }
    };

    window.addEventListener("arta:open-quick-entry", handleOpenEvent);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("arta:open-quick-entry", handleOpenEvent);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [openQuickEntry]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const firstName = user.name.trim().split(/\s+/)[0] || user.name;
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-border md:bg-surface">
        <div className="flex h-16 items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-base font-bold text-white shadow-sm">
              A
            </span>
            <span className="text-lg font-bold tracking-tight">Arta</span>
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              resolvedTheme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"
            }
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-muted/60 text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>

        <div className="px-4 pt-2 pb-4">
          <button
            type="button"
            onClick={() => openQuickEntry({})}
            className="flex w-full items-center justify-between rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-600 active:scale-[0.99]"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Catat Transaksi
            </span>
            <kbd className="rounded-md bg-emerald-600/80 px-1.5 py-0.5 font-mono text-[11px] font-medium text-emerald-50">
              N
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                    : "text-muted hover:bg-surface-muted hover:text-foreground"
                }`}
              >
                <Icon className="h-4.5 w-4.5 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <Link
            href="/pengaturan"
            className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-surface-muted"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {initials || "AR"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          </Link>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur-md md:hidden">
        <div className="flex items-center gap-2.5">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-sm font-bold text-white">
              A
            </span>
            <span className="text-base font-bold tracking-tight">Arta</span>
          </Link>
          <span className="text-xs text-muted">· Halo, {firstName}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              resolvedTheme === "dark" ? "Aktifkan mode terang" : "Aktifkan mode gelap"
            }
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-muted/60 text-muted transition-colors hover:text-foreground"
          >
            {resolvedTheme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <Link
            href="/pengaturan"
            aria-label="Pengaturan"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border border-border transition-colors ${
              isActive("/pengaturan")
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-surface-muted/60 text-muted hover:text-foreground"
            }`}
          >
            <Settings className="h-4 w-4" />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-24 md:pb-8 md:pl-64">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-2">
          <MobileNavItem
            href="/"
            label="Ringkasan"
            icon={LayoutDashboard}
            active={isActive("/")}
          />
          <MobileNavItem
            href="/transaksi"
            label="Transaksi"
            icon={ArrowLeftRight}
            active={isActive("/transaksi")}
          />

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={() => openQuickEntry({})}
              aria-label="Catat transaksi baru"
              className="-mt-5 flex h-13 w-13 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30 ring-4 ring-background transition-transform active:scale-95"
            >
              <Plus className="h-6 w-6 stroke-[2.5]" />
            </button>
          </div>

          <MobileNavItem
            href="/budget"
            label="Budget"
            icon={PieChart}
            active={isActive("/budget")}
          />
          <MobileNavItem
            href="/dompet"
            label="Dompet"
            icon={Wallet}
            active={isActive("/dompet")}
          />
        </div>
      </nav>

      <QuickEntryModal
        open={quickEntryOpen}
        onClose={closeQuickEntry}
        initialType={quickEntryPreset.type}
        initialWalletId={quickEntryPreset.walletId}
      />
    </div>
  );
}

function MobileNavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium transition-colors ${
        active
          ? "text-emerald-600 dark:text-emerald-400"
          : "text-muted hover:text-foreground"
      }`}
    >
      <Icon className="h-5 w-5" />
      <span>{label}</span>
    </Link>
  );
}
