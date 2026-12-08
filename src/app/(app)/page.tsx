"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  Plus,
  TriangleAlert,
} from "lucide-react";
import type { DashboardSummary, PeriodPreset } from "@/lib/types";
import {
  formatDateID,
  formatRupiah,
  formatShortDateID,
  getTodayDateString,
} from "@/lib/format";
import { getIconComponent } from "@/components/icon-map";
import { DailyTrendBars } from "@/components/charts/daily-trend-bars";

const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: "this_month", label: "Bulan ini" },
  { value: "since_last_income", label: "Sejak gajian" },
  { value: "last_30_days", label: "30 hari" },
  { value: "last_7_days", label: "7 hari" },
  { value: "last_month", label: "Bulan lalu" },
  { value: "custom", label: "Custom" },
];

type AnalyticsTab = "categories" | "trend";

// expenseChangePct already arrives rounded (see getDashboardSummary), so this
// only formats the sign without rounding again.
function formatChangePct(pct: number): string {
  if (pct === 0) return "Sama vs lalu";
  return `${pct > 0 ? "+" : "-"}${Math.abs(pct)}% vs lalu`;
}

export default function DashboardPage() {
  const router = useRouter();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analyticsTab, setAnalyticsTab] = useState<AnalyticsTab>("categories");

  useEffect(() => {
    startTransition(() => {
      const today = getTodayDateString();
      setCustomFrom(`${today.slice(0, 7)}-01`);
      setCustomTo(today);
    });
  }, []);

  const fetchDashboard = useCallback(async () => {
    try {
      const params = new URLSearchParams({ preset });
      if (preset === "custom" && customFrom && customTo) {
        params.set("from", customFrom);
        params.set("to", customTo);
      }
      const res = await fetch(`/api/dashboard?${params.toString()}`);
      if (!res.ok) {
        setError("Gagal memuat ringkasan keuangan");
        return;
      }
      const json = (await res.json()) as DashboardSummary;
      setData(json);
      setError(null);
    } catch {
      setError("Terjadi kesalahan jaringan saat memuat data");
    } finally {
      setLoading(false);
    }
  }, [preset, customFrom, customTo]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchDashboard());
    const handleRefresh = () => {
      void fetchDashboard();
    };
    window.addEventListener("arta:data-changed", handleRefresh);
    return () => window.removeEventListener("arta:data-changed", handleRefresh);
  }, [fetchDashboard]);

  const handleCategoryNavigate = (categoryId: string | null) => {
    if (!categoryId || !data) return;
    const params = new URLSearchParams({
      categoryId,
      from: data.range.from,
      to: data.range.to,
    });
    router.push(`/transactions?${params.toString()}`);
  };

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="h-16 rounded-2xl bg-surface-muted/70" />
        <div className="h-44 rounded-2xl bg-surface-muted/70" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 rounded-2xl bg-surface-muted/70 lg:col-span-7" />
          <div className="h-80 rounded-2xl bg-surface-muted/70 lg:col-span-5" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Period Selector */}
      <header className="flip-divider flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Ringkasan
          </h1>
          {data ? (
            <p className="mt-1 font-mono text-xs tabular-nums text-muted">
              {data.range.label} · {formatShortDateID(data.range.from)} –{" "}
              {formatShortDateID(data.range.to)}
            </p>
          ) : null}
        </div>

        <div className="relative">
          <select
            aria-label="Pilih periode"
            value={preset}
            onChange={(event) => setPreset(event.target.value as PeriodPreset)}
            className="flip-input h-10 w-full min-w-44 cursor-pointer appearance-none pr-9 pl-3 text-sm font-medium"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-muted" />
        </div>
      </header>

      {preset === "custom" ? (
        <div className="flip-card flex flex-wrap items-center gap-3 p-3">
          <label className="flex items-center gap-2 text-xs font-medium text-muted">
            <span>Dari</span>
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="flip-input h-9 px-3 font-mono text-xs"
            />
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-muted">
            <span>Sampai</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="flip-input h-9 px-3 font-mono text-xs"
            />
          </label>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-2xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light">
          {error}
        </div>
      ) : null}

      {data ? (
        <>
          {/* Hero Saldo + 3 Metrik Periode */}
          <section className="flip-card grid grid-cols-1 gap-6 border-l-4 border-l-gold p-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-muted">Total saldo</p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                {formatRupiah(data.totalBalance)}
              </p>
              <Link
                href="/wallets"
                className="mt-2 inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-primary-dark hover:underline dark:text-primary"
              >
                {data.wallets.length} dompet aktif
                <ArrowUpRight className="h-3.5 w-3.5 stroke-[1.5]" />
              </Link>
            </div>

            <dl className="grid grid-cols-1 gap-x-4 gap-y-3 border-t border-dashed border-border pt-4 sm:grid-cols-3 lg:col-span-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <div className="flex items-baseline justify-between gap-3 sm:block">
                <dt className="text-xs font-medium text-muted">Pemasukan</dt>
                <dd className="font-mono text-base font-semibold tabular-nums text-positive sm:mt-1">
                  {formatRupiah(data.periodIncome)}
                </dd>
                <p className="hidden text-xs text-muted sm:mt-1 sm:block">
                  {data.range.label}
                </p>
              </div>

              <div className="flex items-baseline justify-between gap-3 sm:block">
                <dt className="text-xs font-medium text-muted">Pengeluaran</dt>
                <div className="text-right sm:text-left">
                  <dd className="font-mono text-base font-semibold tabular-nums text-coral-dark dark:text-coral-light sm:mt-1">
                    {formatRupiah(data.periodExpense)}
                  </dd>
                  {data.expenseChangePct !== null ? (
                    <p
                      className={`font-mono text-xs font-medium tabular-nums sm:mt-1 ${
                        data.expenseChangePct > 0
                          ? "text-coral-dark dark:text-coral-light"
                          : data.expenseChangePct < 0
                            ? "text-positive"
                            : "text-muted"
                      }`}
                    >
                      {formatChangePct(data.expenseChangePct)}
                    </p>
                  ) : (
                    <p className="hidden text-xs text-muted sm:mt-1 sm:block">
                      Belum ada pembanding
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-baseline justify-between gap-3 sm:block">
                <dt className="text-xs font-medium text-muted">Selisih</dt>
                <dd
                  className={`font-mono text-base font-semibold tabular-nums sm:mt-1 ${
                    data.netCashflow >= 0
                      ? "text-positive"
                      : "text-coral-dark dark:text-coral-light"
                  }`}
                >
                  {data.netCashflow >= 0 ? "+" : ""}
                  {formatRupiah(data.netCashflow)}
                </dd>
                <p className="hidden text-xs text-muted sm:mt-1 sm:block">
                  Masuk − keluar
                </p>
              </div>
            </dl>
          </section>

          {/* Perlu perhatian — hanya tampil jika ada yang perlu ditindak */}
          {data.upcomingBills.length > 0 ||
          data.criticalBudgets.length > 0 ||
          data.lupaDicatatTotal > 0 ? (
            <section className="flip-card p-5">
              <div className="mb-3 flex items-center gap-2">
                <TriangleAlert className="h-4 w-4 stroke-[1.5] text-gold-text" />
                <h2 className="text-sm font-semibold text-foreground">
                  Perlu perhatian
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {data.upcomingBills.map((bill) => {
                  const isOverdue = bill.status === "overdue";
                  const isToday = bill.status === "due_today";
                  const badgeLabel = isOverdue
                    ? "Terlambat"
                    : isToday
                      ? "Hari ini"
                      : `H-${Math.max(1, bill.daysUntilDue)}`;
                  const badgeClass = isOverdue
                    ? "bg-coral/15 text-coral-dark border border-coral/35 dark:text-coral-light"
                    : "bg-gold/20 text-gold-text border border-gold/40";

                  return (
                    <div
                      key={`bill-${bill.id}`}
                      className={`flex items-center justify-between gap-3 rounded-xl border border-border border-l-4 bg-cream/60 p-3 dark:bg-background ${
                        isOverdue ? "border-l-coral" : "border-l-gold"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-foreground">
                            {bill.name}
                          </p>
                          <span
                            className={`shrink-0 rounded-md px-2 py-0.5 text-xs font-medium ${badgeClass}`}
                          >
                            {badgeLabel}
                          </span>
                        </div>
                        <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                          Tagihan · {formatRupiah(bill.amount)} ·{" "}
                          {formatShortDateID(bill.nextDueDate)}
                        </p>
                      </div>
                      <Link
                        href={`/recurring?pay=${bill.id}`}
                        className="flip-btn-teal inline-flex h-8 shrink-0 cursor-pointer items-center px-3 text-xs"
                      >
                        Bayar
                      </Link>
                    </div>
                  );
                })}

                {data.criticalBudgets.map((b) => (
                  <Link
                    key={`budget-${b.id}`}
                    href="/budgets"
                    className={`block cursor-pointer rounded-xl border border-border border-l-4 bg-cream/60 p-3 transition-colors hover:bg-primary-bg dark:bg-background ${
                      b.isOverBudget ? "border-l-coral" : "border-l-gold"
                    }`}
                  >
                    <div className="flex items-center justify-between text-sm">
                      <span className="truncate font-semibold text-foreground">
                        {b.categoryName}
                      </span>
                      <span
                        className={`shrink-0 font-mono text-xs font-semibold tabular-nums ${
                          b.isOverBudget
                            ? "text-coral-dark dark:text-coral-light"
                            : "text-gold-text"
                        }`}
                      >
                        {b.percentage.toFixed(0)}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className={`h-full rounded-full ${
                          b.isOverBudget ? "bg-coral" : "bg-gold"
                        }`}
                        style={{ width: `${Math.min(b.percentage, 100)}%` }}
                      />
                    </div>
                    <p className="mt-2 font-mono text-xs tabular-nums text-muted">
                      Budget · {formatRupiah(b.spentAmount)} /{" "}
                      {formatRupiah(b.limitAmount)}
                    </p>
                  </Link>
                ))}

                {data.lupaDicatatTotal > 0 ? (
                  <Link
                    href="/transactions"
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border border-l-4 border-l-coral bg-cream/60 p-3 transition-colors hover:bg-primary-bg dark:bg-background"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">
                        Uang lupa dicatat
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {data.lupaDicatatCount} penyesuaian saldo ·{" "}
                        <span className="font-mono tabular-nums">
                          {formatRupiah(data.lupaDicatatTotal)}
                        </span>
                      </p>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 stroke-[1.5] text-coral" />
                  </Link>
                ) : null}
              </div>
            </section>
          ) : null}

          {/* Transaksi Terbaru + Analitik Bertab */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Transaksi Terbaru */}
            <div className="flip-card p-6 lg:col-span-7">
              <div className="flip-divider mb-4 flex items-center justify-between gap-2 pb-3">
                <h2 className="text-base font-semibold text-foreground">
                  Transaksi terbaru
                </h2>
                <Link
                  href="/transactions"
                  className="cursor-pointer text-xs font-semibold text-primary-dark hover:underline dark:text-primary"
                >
                  Lihat semua
                </Link>
              </div>

              {data.recentTransactions.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <p className="text-sm text-muted">
                    Belum ada transaksi tercatat
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(new CustomEvent("arta:open-quick-entry"))
                    }
                    className="flip-btn-gold mt-4 inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm"
                  >
                    <Plus className="h-4 w-4 stroke-[1.5]" />
                    Catat transaksi pertama
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {data.recentTransactions.map((tx) => {
                    const isIncome = tx.type === "income";
                    const isTransfer = tx.type === "transfer";
                    const Icon = isTransfer
                      ? ArrowLeftRight
                      : getIconComponent(tx.categoryIcon);
                    return (
                      <div
                        key={tx.id}
                        className="flex h-14 items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                            <Icon
                              className={`h-4 w-4 stroke-[1.5] ${
                                isTransfer ? "text-sky" : ""
                              }`}
                              style={
                                isTransfer
                                  ? undefined
                                  : { color: tx.categoryColor ?? "#64748b" }
                              }
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {isTransfer
                                ? `Transfer ke ${tx.toWalletName ?? "Dompet"}`
                                : tx.note || tx.categoryName || "Transaksi"}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {tx.walletName} · {formatDateID(tx.date)}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`shrink-0 font-mono text-sm font-semibold tabular-nums ${
                            isIncome
                              ? "text-positive"
                              : isTransfer
                                ? "text-sky"
                                : "text-foreground"
                          }`}
                        >
                          {isIncome ? "+" : isTransfer ? "" : "-"}
                          {formatRupiah(tx.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Analitik: Kategori (default) | Tren */}
            <div className="flip-card p-6 lg:col-span-5">
              <div className="flip-divider mb-4 flex flex-wrap items-center justify-between gap-2 pb-3">
                <h2 className="text-base font-semibold text-foreground">
                  Analitik
                </h2>
                <div
                  role="tablist"
                  aria-label="Jenis analitik"
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-cream p-1"
                >
                  {(
                    [
                      { key: "categories" as const, label: "Kategori" },
                      { key: "trend" as const, label: "Tren" },
                    ] satisfies Array<{ key: AnalyticsTab; label: string }>
                  ).map((tab) => {
                    const active = analyticsTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setAnalyticsTab(tab.key)}
                        className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                          active
                            ? "bg-primary-dark text-white dark:bg-primary dark:text-[#0e1c1c]"
                            : "text-foreground-secondary hover:text-foreground"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {analyticsTab === "categories" ? (
                data.categoryBreakdown.length === 0 ? (
                  <div className="flex h-64 items-center justify-center text-sm text-muted">
                    Belum ada pengeluaran
                  </div>
                ) : (
                  <div className="space-y-2">
                    {data.categoryBreakdown.slice(0, 7).map((item) => {
                      const Icon = getIconComponent(item.categoryIcon);
                      return (
                      <button
                        key={item.categoryId ?? item.categoryName}
                        type="button"
                        onClick={() => handleCategoryNavigate(item.categoryId)}
                        className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left transition-colors hover:bg-primary-bg"
                      >
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="flex min-w-0 items-center gap-2">
                            <Icon
                              className="h-4 w-4 shrink-0 stroke-[1.5]"
                              style={{ color: item.categoryColor }}
                            />
                            <span className="truncate font-medium text-foreground">
                              {item.categoryName}
                            </span>
                          </span>
                          <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-foreground">
                            {formatRupiah(item.total)}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center gap-3">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-muted">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, item.percentage)}%`,
                                backgroundColor: item.categoryColor,
                              }}
                            />
                          </div>
                          <span className="w-10 shrink-0 text-right font-mono text-xs tabular-nums text-muted">
                            {item.percentage.toFixed(0)}%
                          </span>
                        </div>
                      </button>
                      );
                    })}
                  </div>
                )
              ) : (
                <DailyTrendBars points={data.dailyTrend} />
              )}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
