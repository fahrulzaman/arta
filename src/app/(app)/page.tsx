"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Plus } from "lucide-react";
import type { DashboardSummary, PeriodPreset } from "@/lib/types";
import {
  formatDateID,
  formatRupiah,
  formatShortDateID,
  getTodayDateString,
} from "@/lib/format";
import { DailyTrendBars } from "@/components/charts/daily-trend-bars";

const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: "this_month", label: "Bulan ini" },
  { value: "since_last_income", label: "Sejak pemasukan terakhir" },
  { value: "last_30_days", label: "30 hari" },
  { value: "last_7_days", label: "7 hari" },
  { value: "last_month", label: "Bulan lalu" },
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
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-surface-muted/70" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="h-80 rounded-2xl bg-surface-muted/70 lg:col-span-8" />
          <div className="h-80 rounded-2xl bg-surface-muted/70 lg:col-span-4" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header & Period Filter */}
      <header className="space-y-4">
        <div className="flip-divider flex flex-wrap items-end justify-between gap-4 pb-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Ringkasan
            </h1>
            {data ? (
              <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                {data.range.label} · {formatShortDateID(data.range.from)} –{" "}
                {formatShortDateID(data.range.to)}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent("arta:open-quick-entry"))
            }
            className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            Catat cepat
          </button>
        </div>

        {/* Pill Period Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {PERIOD_OPTIONS.map((opt) => {
            const active = preset === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPreset(opt.value)}
                className={`h-9 cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-primary text-white shadow-[var(--shadow-teal)]"
                    : "border-2 border-border bg-surface text-foreground-secondary hover:border-primary hover:bg-primary-bg"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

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
      </header>

      {error ? (
        <div className="rounded-2xl border-2 border-coral/40 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light">
          {error}
        </div>
      ) : null}

      {data ? (
        <>
          {/* 4 Stat Cards with Flip7 Left Accent Bars */}
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flip-card border-l-4 border-l-gold bg-cream/70 p-5 dark:bg-surface">
              <p className="text-xs font-medium text-muted">Total saldo</p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                {formatRupiah(data.totalBalance)}
              </p>
              <p className="mt-2 text-xs text-muted">
                {data.wallets.length} dompet aktif
              </p>
            </div>

            <div className="flip-card border-l-4 border-l-positive p-5">
              <p className="text-xs font-medium text-muted">Pemasukan</p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                {formatRupiah(data.periodIncome)}
              </p>
              <p className="mt-2 text-xs font-medium text-positive">
                Periode {data.range.label.toLowerCase()}
              </p>
            </div>

            <div className="flip-card border-l-4 border-l-coral p-5">
              <p className="text-xs font-medium text-muted">Pengeluaran</p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
                {formatRupiah(data.periodExpense)}
              </p>
              {data.expenseChangePct !== null ? (
                <p
                  className={`mt-2 font-mono text-xs font-medium tabular-nums ${
                    data.expenseChangePct > 0
                      ? "text-coral-dark dark:text-coral-light"
                      : data.expenseChangePct < 0
                        ? "text-positive"
                        : "text-muted"
                  }`}
                >
                  {data.expenseChangePct > 0
                    ? `+${Math.abs(data.expenseChangePct).toFixed(1).replace(".", ",")}% vs periode lalu`
                    : data.expenseChangePct < 0
                      ? `-${Math.abs(data.expenseChangePct).toFixed(1).replace(".", ",")}% vs periode lalu`
                      : "Sama vs periode lalu"}
                </p>
              ) : (
                <p className="mt-2 text-xs text-muted">Belum ada pembanding</p>
              )}
            </div>

            <div className="flip-card border-l-4 border-l-primary p-5">
              <p className="text-xs font-medium text-muted">Arus kas bersih</p>
              <p
                className={`mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight ${
                  data.netCashflow >= 0 ? "text-positive" : "text-coral-dark dark:text-coral-light"
                }`}
              >
                {data.netCashflow >= 0 ? "+" : ""}
                {formatRupiah(data.netCashflow)}
              </p>
              <p className="mt-2 text-xs text-muted">
                Selisih masuk dan keluar
              </p>
            </div>
          </section>

          {/* Coral Left-Accent Callout for "Uang Lupa Dicatat" */}
          {data.lupaDicatatTotal > 0 ? (
            <Link
              href="/transactions"
              className="flip-card flex cursor-pointer items-center justify-between gap-4 border-l-4 border-l-coral bg-cream px-5 py-4 transition-colors hover:bg-gold-light/25 dark:bg-surface"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="rounded-full bg-coral px-3 py-1 font-mono text-xs font-bold tabular-nums text-white shadow-[var(--shadow-coral)]">
                  {formatRupiah(data.lupaDicatatTotal)}
                </span>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Uang lupa dicatat
                  </p>
                  <p className="text-xs text-muted">
                    {data.lupaDicatatCount} penyesuaian saldo pada periode ini
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 shrink-0 stroke-[2] text-coral" />
            </Link>
          ) : null}

          {/* Asymmetric Primary Moment: 2/3 Daily Trend Chart + 1/3 Ranked Category List */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="flip-card p-6 lg:col-span-8">
              <div className="flip-divider mb-4 flex items-center justify-between gap-2 pb-3">
                <h2 className="text-base font-bold text-foreground">
                  Tren pengeluaran harian
                </h2>
                <span className="rounded-full bg-primary-bg px-3 py-0.5 text-xs font-medium text-primary-dark dark:text-primary">
                  {data.range.label}
                </span>
              </div>
              <DailyTrendBars points={data.dailyTrend} />
            </div>

            <div className="flip-card p-6 lg:col-span-4">
              <div className="flip-divider mb-4 flex items-center justify-between gap-2 pb-3">
                <h2 className="text-base font-bold text-foreground">
                  Per kategori
                </h2>
                <span className="text-xs text-muted">Klik untuk filter</span>
              </div>

              {data.categoryBreakdown.length === 0 ? (
                <div className="flex h-64 items-center justify-center text-sm text-muted">
                  Belum ada pengeluaran
                </div>
              ) : (
                <div className="space-y-2.5">
                  {data.categoryBreakdown.slice(0, 7).map((item) => (
                    <button
                      key={item.categoryId ?? item.categoryName}
                      type="button"
                      onClick={() => handleCategoryNavigate(item.categoryId)}
                      className="block w-full cursor-pointer rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-primary-bg"
                    >
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{ backgroundColor: item.categoryColor }}
                          />
                          <span className="truncate font-semibold text-foreground">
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
                        <span className="w-10 shrink-0 text-right font-mono text-[11px] font-medium tabular-nums text-muted">
                          {item.percentage.toFixed(0)}%
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Secondary Asymmetric Row: Recent Transactions (7) + Top 5 & Critical Budgets (5) */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Transaksi Terbaru */}
            <div className="flip-card p-6 lg:col-span-7">
              <div className="flip-divider mb-4 flex items-center justify-between gap-2 pb-3">
                <h2 className="text-base font-bold text-foreground">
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
                    className="flip-btn-gold mt-4 inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
                  >
                    <Plus className="h-4 w-4 stroke-[2]" />
                    Catat transaksi pertama
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {data.recentTransactions.map((tx) => {
                    const isIncome = tx.type === "income";
                    const isTransfer = tx.type === "transfer";
                    return (
                      <div
                        key={tx.id}
                        className="flex h-13 items-center justify-between gap-4"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                tx.categoryColor ?? tx.walletColor ?? "#2ba8a2",
                            }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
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

            {/* Right Column: Top 5 & Critical Budgets */}
            <div className="space-y-6 lg:col-span-5">
              {/* Top 5 Pengeluaran Terbesar */}
              <div className="flip-card p-6">
                <div className="flip-divider mb-4 flex items-center justify-between gap-2 pb-3">
                  <h2 className="text-base font-bold text-foreground">
                    Pengeluaran terbesar
                  </h2>
                  <Link
                    href="/transactions"
                    className="cursor-pointer text-xs font-semibold text-primary-dark hover:underline dark:text-primary"
                  >
                    Semua
                  </Link>
                </div>
                {data.topExpenses.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    Belum ada pengeluaran pada periode ini
                  </p>
                ) : (
                  <div className="divide-y divide-border">
                    {data.topExpenses.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex h-12 items-center justify-between gap-3"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{
                              backgroundColor: tx.categoryColor ?? "#ef6c4a",
                            }}
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {tx.note || tx.categoryName || "Pengeluaran"}
                            </p>
                            <p className="truncate text-xs text-muted">
                              {tx.walletName} · {formatShortDateID(tx.date)}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-coral-dark dark:text-coral-light">
                          -{formatRupiah(tx.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Tagihan Jatuh Tempo */}
              {data.upcomingBills && data.upcomingBills.length > 0 ? (
                <div className="flip-card p-6">
                  <div className="flip-divider mb-4 flex items-center justify-between gap-2 pb-3">
                    <h2 className="text-base font-bold text-foreground">
                      Tagihan jatuh tempo
                    </h2>
                    <Link
                      href="/recurring"
                      className="cursor-pointer text-xs font-semibold text-primary-dark hover:underline dark:text-primary"
                    >
                      Kelola
                    </Link>
                  </div>
                  <div className="space-y-2.5">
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
                        : "bg-gold/20 text-gold-dark border border-gold/40 dark:text-gold";

                      return (
                        <div
                          key={bill.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border border-border border-l-4 bg-cream/60 p-3 dark:bg-background ${
                            isOverdue ? "border-l-coral" : "border-l-gold"
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {bill.name}
                              </p>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${badgeClass}`}
                              >
                                {badgeLabel}
                              </span>
                            </div>
                            <p className="mt-1 font-mono text-xs tabular-nums text-muted">
                              {formatRupiah(bill.amount)} ·{" "}
                              {formatShortDateID(bill.nextDueDate)}
                            </p>
                          </div>
                          <Link
                            href={`/recurring?pay=${bill.id}`}
                            className="flip-btn-teal inline-flex h-8 shrink-0 cursor-pointer items-center px-3 text-xs"
                          >
                            Catat bayar
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* Peringatan Budget Kritis (>= 80%) */}
              <div className="flip-card p-6">
                <div className="flip-divider mb-4 flex items-center justify-between gap-2 pb-3">
                  <h2 className="text-base font-bold text-foreground">
                    Budget mendekati batas
                  </h2>
                  <Link
                    href="/budgets"
                    className="cursor-pointer text-xs font-semibold text-primary-dark hover:underline dark:text-primary"
                  >
                    Kelola
                  </Link>
                </div>
                {data.criticalBudgets.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    Semua budget aman di bawah 80%
                  </p>
                ) : (
                  <div className="space-y-3">
                    {data.criticalBudgets.map((b) => (
                      <Link
                        key={b.id}
                        href="/budgets"
                        className={`block cursor-pointer rounded-xl border border-border border-l-4 bg-cream/60 p-3 transition-colors hover:bg-primary-bg dark:bg-background ${
                          b.isOverBudget ? "border-l-coral" : "border-l-gold"
                        }`}
                      >
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-semibold text-foreground">
                            {b.categoryName}
                          </span>
                          <span
                            className={`font-mono text-xs font-bold tabular-nums ${
                              b.isOverBudget ? "text-coral-dark dark:text-coral-light" : "text-gold-dark dark:text-gold"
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
                          {formatRupiah(b.spentAmount)} /{" "}
                          {formatRupiah(b.limitAmount)}
                        </p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
