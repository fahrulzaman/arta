"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  CalendarClock,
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
import { ArtaLogo } from "@/components/arta-logo";
import { QuickEntryModal } from "@/components/quick-entry-modal";

interface QuickEntryOpenDetail {
  type?: TransactionType;
  amount?: number;
  walletId?: string;
  toWalletId?: string;
  categoryId?: string;
  note?: string;
  date?: string;
}

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/transactions", label: "Transaksi", icon: ArrowLeftRight },
  { href: "/budgets", label: "Budget", icon: PieChart },
  { href: "/recurring", label: "Tagihan", icon: CalendarClock },
  { href: "/wallets", label: "Dompet", icon: Wallet },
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

  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex md:w-64 md:flex-col md:border-r md:border-dashed md:border-border md:bg-sidebar">
        <div className="flex h-16 items-center justify-between px-4">
          <Link href="/" className="cursor-pointer">
            <ArtaLogo size="sm" />
          </Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              resolvedTheme === "dark"
                ? "Aktifkan mode terang"
                : "Aktifkan mode gelap"
            }
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted transition-colors hover:border-primary hover:text-primary-dark"
          >
            <Sun className="hidden h-4 w-4 stroke-[1.5] dark:block" />
            <Moon className="block h-4 w-4 stroke-[1.5] dark:hidden" />
          </button>
        </div>

        <div className="px-4 pt-2 pb-4">
          <button
            type="button"
            onClick={() => openQuickEntry({})}
            className="flip-btn-gold flex h-10 w-full cursor-pointer items-center justify-between px-4 text-sm"
          >
            <span className="flex items-center gap-2">
              <Plus className="h-4 w-4 stroke-[1.5]" />
              Catat transaksi
            </span>
            <kbd className="rounded-md border border-[#123332]/20 bg-white/55 px-1.5 py-0.5 font-mono text-xs font-medium text-[#123332]">
              N
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Navigasi samping">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex h-9 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                  active
                    ? "border border-border bg-surface text-foreground shadow-[var(--shadow-control)]"
                    : "border border-transparent text-foreground-secondary hover:bg-surface/70 hover:text-foreground"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 stroke-[1.5] ${
                    active ? "text-primary" : "text-muted"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-dashed border-border p-3">
          <Link
            href="/settings"
            aria-label="Buka pengaturan"
            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-2 transition-colors ${
              isActive("/settings")
                ? "border-border bg-surface shadow-[var(--shadow-control)]"
                : "border-transparent hover:bg-surface/70"
            }`}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-cream text-xs font-semibold text-primary-dark dark:text-primary">
              {initials || "AR"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground">
                {user.name}
              </p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
            <Settings
              className={`h-4 w-4 shrink-0 stroke-[1.5] ${
                isActive("/settings") ? "text-primary" : "text-muted"
              }`}
            />
          </Link>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-dashed border-border bg-surface/95 px-4 backdrop-blur-sm md:hidden">
        <Link href="/" className="cursor-pointer">
          <ArtaLogo size="sm" />
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              resolvedTheme === "dark"
                ? "Aktifkan mode terang"
                : "Aktifkan mode gelap"
            }
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-cream text-muted transition-colors hover:border-primary hover:text-foreground"
          >
            <Sun className="hidden h-4 w-4 stroke-[1.5] dark:block" />
            <Moon className="block h-4 w-4 stroke-[1.5] dark:hidden" />
          </button>
          <Link
            href="/settings"
            aria-label="Pengaturan"
            className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
              isActive("/settings")
                ? "border-primary bg-primary-bg text-primary-dark"
                : "border-border bg-cream text-muted hover:border-primary hover:text-foreground"
            }`}
          >
            <Settings className="h-4 w-4 stroke-[1.5]" />
          </Link>
        </div>
      </header>

      {/* Main Content */}
      <main className="pb-24 md:pb-12 md:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <nav
        aria-label="Navigasi utama"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-dashed border-border bg-surface/95 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-2">
          <MobileNavItem
            href="/"
            label="Dashboard"
            icon={LayoutDashboard}
            active={isActive("/")}
          />
          <MobileNavItem
            href="/transactions"
            label="Transaksi"
            icon={ArrowLeftRight}
            active={isActive("/transactions")}
          />
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openQuickEntry({})}
              aria-label="Catat transaksi baru"
              className="flip-btn-gold flex h-12 w-12 cursor-pointer items-center justify-center !rounded-full"
            >
              <Plus className="h-5 w-5 stroke-[1.75]" />
            </button>
          </div>
          <MobileNavItem
            href="/budgets"
            label="Rencana"
            icon={PieChart}
            active={isActive("/budgets") || isActive("/recurring")}
          />
          <MobileNavItem
            href="/wallets"
            label="Dompet"
            icon={Wallet}
            active={isActive("/wallets")}
          />
        </div>
      </nav>

      <QuickEntryModal
        open={quickEntryOpen}
        onClose={closeQuickEntry}
        initialType={quickEntryPreset.type}
        initialAmount={quickEntryPreset.amount}
        initialWalletId={quickEntryPreset.walletId}
        initialToWalletId={quickEntryPreset.toWalletId}
        initialCategoryId={quickEntryPreset.categoryId}
        initialNote={quickEntryPreset.note}
        initialDate={quickEntryPreset.date}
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
      className={`flex cursor-pointer flex-col items-center justify-center gap-1 py-1 text-xs font-medium transition-colors ${
        active ? "text-primary-dark dark:text-primary" : "text-muted hover:text-foreground"
      }`}
    >
      <Icon className="h-4 w-4 stroke-[1.5]" />
      <span>{label}</span>
    </Link>
  );
}
