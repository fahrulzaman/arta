"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Info,
  Plus,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { DashboardSummary, PeriodPreset } from "@/lib/types";
import {
  formatCompactRupiah,
  formatDateID,
  formatRupiah,
  formatShortDateID,
  getTodayDateString,
} from "@/lib/format";
import { getIconComponent } from "@/components/icon-map";
import { CategoryDonut } from "@/components/charts/category-donut";
import { DailyTrendBars } from "@/components/charts/daily-trend-bars";

const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: "this_month", label: "Bulan Ini" },
  { value: "since_last_income", label: "Sejak Pemasukan Terakhir" },
  { value: "last_30_days", label: "30 Hari" },
  { value: "last_7_days", label: "7 Hari" },
  { value: "last_month", label: "Bulan Lalu" },
  { value: "custom", label: "Custom" },
];

export default function DashboardPage() {
  const router = useRouter();
  const [preset, setPreset] = useState<PeriodPreset>("this_month");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        setError("Gagal memuat ringkasan keuangan.");
        return;
      }
      const json = (await res.json()) as DashboardSummary;
      setData(json);
      setError(null);
    } catch {
      setError("Terjadi kesalahan jaringan saat memuat data.");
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
      <div className="space-y-5">
        <div className="h-44 animate-pulse rounded-2xl bg-surface-muted" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl bg-surface-muted" />
          <div className="h-72 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Hero Total Saldo */}
      <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-muted">
              Total Saldo Aktif
            </p>
            <h1 className="mt-1 font-mono text-3xl font-bold tracking-tight sm:text-4xl">
              {data ? formatRupiah(data.totalBalance) : "Rp 0"}
            </h1>
            {data ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                <Calendar className="h-3.5 w-3.5" />
                <span>
                  Periode: {data.range.label} ({formatShortDateID(data.range.from)} –{" "}
                  {formatShortDateID(data.range.to)})
                </span>
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("arta:open-quick-entry"))
            }
            className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-600"
          >
            <Plus className="h-4 w-4" />
            Catat Cepat
          </button>
        </div>

        {/* Pemilih Periode Fleksibel */}
        <div className="mt-5 flex flex-wrap gap-1.5">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPreset(opt.value)}
              className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                preset === opt.value
                  ? "bg-emerald-500 text-white"
                  : "border border-border bg-surface-muted/60 text-muted hover:bg-surface-muted hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {preset === "custom" ? (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-background p-3">
            <label className="flex items-center gap-2 text-xs text-muted">
              <span>Dari</span>
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-foreground outline-none focus:border-emerald-500"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-muted">
              <span>Sampai</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs text-foreground outline-none focus:border-emerald-500"
              />
            </label>
          </div>
        ) : null}

        {data?.range.fallbackReason ? (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-700 dark:text-amber-400">
            <Info className="h-3.5 w-3.5 shrink-0" />
            <span>{data.range.fallbackReason}</span>
          </div>
        ) : null}
      </section>

      {error ? (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      ) : null}

      {data ? (
        <>
          {/* KPI Grid */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">Pemasukan</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {formatRupiah(data.periodIncome)}
              </p>
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">Pengeluaran</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400">
                  <ArrowDownRight className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-2 font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
                {formatRupiah(data.periodExpense)}
              </p>
              {data.expenseChangePct !== null ? (
                <div className="mt-2 inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium">
                  {data.expenseChangePct > 0 ? (
                    <>
                      <TrendingUp className="h-3 w-3 text-rose-500" />
                      <span className="text-rose-600 dark:text-rose-400">
                        +{Math.abs(data.expenseChangePct).toFixed(1)}% vs periode lalu
                      </span>
                    </>
                  ) : data.expenseChangePct < 0 ? (
                    <>
                      <TrendingDown className="h-3 w-3 text-emerald-500" />
                      <span className="text-emerald-600 dark:text-emerald-400">
                        -{Math.abs(data.expenseChangePct).toFixed(1)}% vs periode lalu
                      </span>
                    </>
                  ) : (
                    <span className="text-muted">Sama dengan periode lalu</span>
                  )}
                </div>
              ) : null}
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted">Arus Kas Bersih</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-500/12 text-sky-600 dark:text-sky-400">
                  <Wallet className="h-4 w-4" />
                </span>
              </div>
              <p
                className={`mt-2 font-mono text-2xl font-bold ${
                  data.netCashflow >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {data.netCashflow >= 0 ? "+" : ""}
                {formatRupiah(data.netCashflow)}
              </p>
            </div>
          </section>

          {/* Banner Khusus "Uang Lupa Dicatat" */}
          {data.lupaDicatatTotal > 0 ? (
            <Link
              href="/transactions"
              className="flex items-center justify-between gap-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 transition-colors hover:bg-amber-500/15"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400">
                  <AlertTriangle className="h-4.5 w-4.5" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-amber-800 dark:text-amber-300">
                    Uang Lupa Dicatat: {formatRupiah(data.lupaDicatatTotal)}
                  </p>
                  <p className="text-xs text-amber-700/90 dark:text-amber-400/90">
                    Terdapat {data.lupaDicatatCount} transaksi penyesuaian saldo pada
                    periode ini. Cek detailnya di halaman Transaksi.
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
            </Link>
          ) : null}

          {/* Breakdown Pengeluaran per Kategori & Tren Harian */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold">Pengeluaran per Kategori</h2>
                <span className="text-xs text-muted">
                  Klik kategori untuk filter
                </span>
              </div>

              {data.categoryBreakdown.length === 0 ? (
                <div className="flex h-52 items-center justify-center text-sm text-muted">
                  Belum ada pengeluaran pada periode ini.
                </div>
              ) : (
                <div className="space-y-4">
                  <CategoryDonut
                    items={data.categoryBreakdown
                      .filter((c) => c.categoryId !== null)
                      .map((c) => ({
                        categoryId: c.categoryId as string,
                        categoryName: c.categoryName,
                        color: c.categoryColor,
                        total: c.total,
                        percentage: c.percentage,
                      }))}
                    totalExpense={data.periodExpense}
                    onSelectCategory={(id) => handleCategoryNavigate(id)}
                  />

                  <div className="space-y-2 border-t border-border pt-3">
                    {data.categoryBreakdown.slice(0, 6).map((item) => {
                      const Icon = getIconComponent(item.categoryIcon);
                      return (
                        <button
                          key={item.categoryId ?? item.categoryName}
                          type="button"
                          onClick={() => handleCategoryNavigate(item.categoryId)}
                          className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-surface-muted"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                              style={{
                                backgroundColor: `${item.categoryColor}20`,
                                color: item.categoryColor,
                              }}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium">
                                {item.categoryName}
                              </p>
                              <p className="text-xs text-muted">
                                {item.count} transaksi · {item.percentage.toFixed(1)}%
                              </p>
                            </div>
                          </div>
                          <span className="font-mono text-sm font-semibold">
                            {formatCompactRupiah(item.total)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold">Tren Pengeluaran Harian</h2>
                <span className="text-xs text-muted">{data.range.label}</span>
              </div>
              <DailyTrendBars points={data.dailyTrend} />
            </div>
          </section>

          {/* Bottom 2-column grid: Top 5 Pengeluaran & Peringatan Budget Kritis */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Top 5 Pengeluaran Terbesar */}
            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold">Top 5 Pengeluaran Terbesar</h2>
                <Link
                  href="/transactions"
                  className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Lihat semua
                </Link>
              </div>
              {data.topExpenses.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">
                  Belum ada pengeluaran pada periode ini.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.topExpenses.map((tx) => {
                    const Icon = getIconComponent(tx.categoryIcon ?? tx.walletIcon);
                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/60 px-3.5 py-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                            style={{
                              backgroundColor: `${tx.categoryColor ?? "#64748b"}20`,
                              color: tx.categoryColor ?? "#64748b",
                            }}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {tx.note || tx.categoryName || "Pengeluaran"}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {tx.walletName} · {formatShortDateID(tx.date)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold text-rose-600 dark:text-rose-400">
                          -{formatRupiah(tx.amount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Peringatan Budget Kritis (>= 80%) */}
            <div className="rounded-2xl border border-border bg-surface p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold">Peringatan Budget Kritis</h2>
                <Link
                  href="/budgets"
                  className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Kelola budget
                </Link>
              </div>
              {data.criticalBudgets.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted">
                  Semua budget masih aman di bawah 80%.
                </div>
              ) : (
                <div className="space-y-3">
                  {data.criticalBudgets.map((b) => (
                    <Link
                      key={b.id}
                      href="/budgets"
                      className="block rounded-xl border border-border/70 bg-background/60 p-3.5 transition-colors hover:bg-surface-muted"
                    >
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold">{b.categoryName}</span>
                        <span
                          className={`font-mono text-xs font-bold ${
                            b.isOverBudget
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        >
                          {b.percentage.toFixed(0)}%
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className={`h-full rounded-full ${
                            b.isOverBudget ? "bg-rose-500" : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.min(b.percentage, 100)}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-muted">
                        Terpakai {formatRupiah(b.spentAmount)} dari{" "}
                        {formatRupiah(b.limitAmount)}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Transaksi Terbaru */}
          <section className="rounded-2xl border border-border bg-surface p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold">Transaksi Terbaru</h2>
              <Link
                href="/transactions"
                className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Semua transaksi
              </Link>
            </div>

            {data.recentTransactions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <p className="text-sm font-medium text-muted">
                  Belum ada transaksi yang tercatat.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    window.dispatchEvent(new CustomEvent("arta:open-quick-entry"))
                  }
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-600"
                >
                  <Plus className="h-4 w-4" />
                  Catat Transaksi Pertama
                </button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {data.recentTransactions.map((tx) => {
                  const Icon = getIconComponent(tx.categoryIcon ?? tx.walletIcon);
                  const isIncome = tx.type === "income";
                  const isTransfer = tx.type === "transfer";
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: `${tx.categoryColor ?? tx.walletColor}20`,
                            color: tx.categoryColor ?? tx.walletColor,
                          }}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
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
                        className={`shrink-0 font-mono text-sm font-semibold ${
                          isIncome
                            ? "text-emerald-600 dark:text-emerald-400"
                            : isTransfer
                            ? "text-sky-600 dark:text-sky-400"
                            : "text-rose-600 dark:text-rose-400"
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
          </section>
        </>
      ) : null}
    </div>
  );
}
