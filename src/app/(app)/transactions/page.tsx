"use client";

import { Suspense, startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  Copy,
  Download,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { ActionMenu } from "@/components/action-menu";
import { getIconComponent } from "@/components/icon-map";
import { RupiahInput } from "@/components/rupiah-input";
import {
  formatDateID,
  formatRupiah,
  formatThousandsInput,
  getTodayDateString,
  parseRupiahInput,
} from "@/lib/format";
import type {
  PeriodPreset,
  TransactionWithRelations,
  WalletWithBalance,
} from "@/lib/types";
import type { TransactionType } from "@/db/schema";

interface CategoryOption {
  id: string;
  name: string;
  type: "expense" | "income";
  icon: string;
  color: string;
  isSystem: boolean;
}

const PERIOD_OPTIONS: Array<{ value: PeriodPreset; label: string }> = [
  { value: "this_month", label: "Bulan ini" },
  { value: "since_last_income", label: "Sejak gajian" },
  { value: "last_30_days", label: "30 hari" },
  { value: "last_7_days", label: "7 hari" },
  { value: "last_month", label: "Bulan lalu" },
  { value: "custom", label: "Custom" },
];

const TYPE_OPTIONS: Array<{ value: "" | TransactionType; label: string }> = [
  { value: "", label: "Semua" },
  { value: "expense", label: "Pengeluaran" },
  { value: "income", label: "Pemasukan" },
  { value: "transfer", label: "Transfer" },
];

function getDateLabel(
  dateStr: string,
  bounds: { today: string; yesterday: string } | null
): string {
  if (bounds) {
    if (dateStr === bounds.today) return "Hari ini";
    if (dateStr === bounds.yesterday) return "Kemarin";
  }
  return formatDateID(dateStr);
}

function TransaksiContent() {
  const searchParams = useSearchParams();
  const [dateBounds, setDateBounds] = useState<{
    today: string;
    yesterday: string;
  } | null>(null);

  useEffect(() => {
    startTransition(() => {
      const today = getTodayDateString();
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      setDateBounds({
        today,
        yesterday: getTodayDateString(yesterdayDate),
      });
    });
  }, []);

  const [q, setQ] = useState("");
  const [type, setType] = useState<"" | TransactionType>("");
  const [walletId, setWalletId] = useState(() => searchParams.get("walletId") ?? "");
  const [categoryId, setCategoryId] = useState(
    () => searchParams.get("categoryId") ?? ""
  );
  const [preset, setPreset] = useState<PeriodPreset>(() => {
    const p = searchParams.get("preset") as PeriodPreset | null;
    if (p && PERIOD_OPTIONS.some((o) => o.value === p)) return p;
    if (searchParams.get("from") || searchParams.get("to")) return "custom";
    return "this_month";
  });
  const [from, setFrom] = useState(() => searchParams.get("from") ?? "");
  const [to, setTo] = useState(() => searchParams.get("to") ?? "");
  const [filterOpen, setFilterOpen] = useState(
    () =>
      Boolean(
        searchParams.get("walletId") ||
          searchParams.get("categoryId") ||
          searchParams.get("from") ||
          searchParams.get("to")
      )
  );

  const [transactions, setTransactions] = useState<TransactionWithRelations[]>([]);
  const [wallets, setWallets] = useState<WalletWithBalance[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingTx, setEditingTx] = useState<TransactionWithRelations | null>(
    null
  );
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editCategoryId, setEditCategoryId] = useState("");
  const [editWalletId, setEditWalletId] = useState("");
  const [editToWalletId, setEditToWalletId] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingTx, setDeletingTx] = useState<TransactionWithRelations | null>(
    null
  );
  const [deleting, setDeleting] = useState(false);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (type) params.set("type", type);
    if (walletId) params.set("walletId", walletId);
    if (categoryId) params.set("categoryId", categoryId);
    params.set("preset", preset);
    if (preset === "custom") {
      if (from) params.set("from", from);
      if (to) params.set("to", to);
    }
    return params.toString();
  }, [q, type, walletId, categoryId, preset, from, to]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = buildQueryString();
      const [txRes, walletRes, catRes] = await Promise.all([
        fetch(`/api/transactions?${qs}`),
        fetch("/api/wallets"),
        fetch("/api/categories"),
      ]);
      if (!txRes.ok) throw new Error("Gagal memuat transaksi");
      const txData = (await txRes.json()) as {
        transactions?: TransactionWithRelations[];
      };
      setTransactions(txData.transactions ?? []);

      if (walletRes.ok) {
        const wData = (await walletRes.json()) as {
          wallets?: WalletWithBalance[];
        };
        setWallets(wData.wallets ?? []);
      }
      if (catRes.ok) {
        const cData = (await catRes.json()) as {
          categories?: CategoryOption[];
        };
        setCategories(cData.categories ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchData());
  }, [fetchData]);

  useEffect(() => {
    const onDataChanged = () => {
      void fetchData();
    };
    window.addEventListener("arta:data-changed", onDataChanged);
    return () => window.removeEventListener("arta:data-changed", onDataChanged);
  }, [fetchData]);

  const groupedTransactions = useMemo(() => {
    const groups = new Map<
      string,
      { date: string; items: TransactionWithRelations[]; subtotal: number }
    >();
    for (const tx of transactions) {
      const existing = groups.get(tx.date);
      const delta =
        tx.type === "income"
          ? tx.amount
          : tx.type === "expense"
          ? -tx.amount
          : 0;
      if (existing) {
        existing.items.push(tx);
        existing.subtotal += delta;
      } else {
        groups.set(tx.date, {
          date: tx.date,
          items: [tx],
          subtotal: delta,
        });
      }
    }
    return Array.from(groups.values());
  }, [transactions]);

  const openEditModal = (tx: TransactionWithRelations) => {
    setEditingTx(tx);
    setEditAmount(formatThousandsInput(tx.amount));
    setEditNote(tx.note);
    setEditDate(tx.date);
    setEditCategoryId(tx.categoryId ?? "");
    setEditWalletId(tx.walletId);
    setEditToWalletId(tx.toWalletId ?? "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const parsedAmount = parseRupiahInput(editAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return;

    setSavingEdit(true);
    try {
      const res = await fetch(`/api/transactions/${editingTx.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Math.round(parsedAmount),
          note: editNote.trim(),
          date: editDate,
          walletId: editWalletId,
          toWalletId: editingTx.type === "transfer" ? editToWalletId : null,
          categoryId: editingTx.type === "transfer" ? null : editCategoryId || null,
        }),
      });
      if (!res.ok) throw new Error("Gagal menyimpan perubahan");
      setEditingTx(null);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/transactions/${deletingTx.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus transaksi");
      setDeletingTx(null);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus");
    } finally {
      setDeleting(false);
    }
  };

  const exportUrl = `/api/export?format=csv&${buildQueryString()}`;

  const advancedFilterCount =
    (type ? 1 : 0) + (walletId ? 1 : 0) + (categoryId ? 1 : 0);

  const resultSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of transactions) {
      if (tx.type === "income") income += tx.amount;
      else if (tx.type === "expense") expense += tx.amount;
    }
    return { count: transactions.length, income, expense };
  }, [transactions]);

  const resetFilters = () => {
    setType("");
    setWalletId("");
    setCategoryId("");
  };

  const recordAgain = (tx: TransactionWithRelations) => {
    window.dispatchEvent(
      new CustomEvent("arta:open-quick-entry", {
        detail: {
          type: tx.type,
          amount: tx.amount,
          walletId: tx.walletId,
          toWalletId: tx.toWalletId ?? undefined,
          categoryId: tx.categoryId ?? undefined,
          note: tx.note,
        },
      })
    );
  };

  return (
    <div className="space-y-6">
      <div className="flip-divider flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Riwayat transaksi
          </h1>
          <p className="mt-1 text-sm text-muted">
            Telusuri, ubah, atau ekspor catatan keuangan
          </p>
        </div>
        <a
          href={exportUrl}
          download
          className="flip-btn-secondary inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm"
        >
          <Download className="h-4 w-4 stroke-[1.5] text-primary" />
          Ekspor CSV
        </a>
      </div>

      {/* Filter Bar: 1 baris + panel collapsible */}
      <div className="flip-card space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[160px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 stroke-[1.5] text-muted" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari transaksi"
              className="flip-input h-10 w-full py-2 pr-4 pl-10 text-sm"
            />
          </div>

          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PeriodPreset)}
            aria-label="Filter periode"
            className="flip-input h-10 shrink-0 px-3 text-sm"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setFilterOpen((prev) => !prev)}
            aria-expanded={filterOpen}
            className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors ${
              filterOpen || advancedFilterCount > 0
                ? "border-primary/50 bg-primary-bg text-primary-dark dark:text-primary"
                : "border-border bg-surface text-foreground-secondary hover:border-primary/50 hover:bg-primary-bg"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4 stroke-[1.5]" />
            Filter
            {advancedFilterCount > 0 ? (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-dark px-1 font-mono text-xs tabular-nums text-white dark:bg-primary dark:text-[#0e1c1c]">
                {advancedFilterCount}
              </span>
            ) : null}
          </button>
        </div>

        {preset === "custom" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                Dari tanggal
              </label>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="flip-input h-10 w-full px-3 text-sm"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                Sampai tanggal
              </label>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="flip-input h-10 w-full px-3 text-sm"
              />
            </div>
          </div>
        ) : null}

        {filterOpen ? (
          <div className="space-y-3 rounded-xl border border-dashed border-border p-3">
            <div className="flex flex-wrap gap-2">
              {TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value || "all"}
                  type="button"
                  onClick={() => setType(opt.value)}
                  className={`h-9 cursor-pointer rounded-lg px-3 text-xs font-medium transition-colors ${
                    type === opt.value
                      ? "bg-primary-dark text-white dark:bg-primary dark:text-[#0e1c1c]"
                      : "border border-border bg-surface text-foreground-secondary hover:border-primary/50 hover:bg-primary-bg"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                aria-label="Filter dompet"
                className="flip-input h-10 px-3 text-sm"
              >
                <option value="">Semua dompet</option>
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>

              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                aria-label="Filter kategori"
                className="flip-input h-10 px-3 text-sm"
              >
                <option value="">Semua kategori</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {advancedFilterCount > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="cursor-pointer text-xs font-medium text-primary-dark hover:underline dark:text-primary"
                >
                  Reset filter
                </button>
              </div>
            ) : null}
          </div>
        ) : null}

        {advancedFilterCount > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            {type ? (
              <FilterChip
                label={TYPE_OPTIONS.find((o) => o.value === type)?.label ?? type}
                onClear={() => setType("")}
              />
            ) : null}
            {walletId ? (
              <FilterChip
                label={wallets.find((w) => w.id === walletId)?.name ?? "Dompet"}
                onClear={() => setWalletId("")}
              />
            ) : null}
            {categoryId ? (
              <FilterChip
                label={
                  categories.find((c) => c.id === categoryId)?.name ?? "Kategori"
                }
                onClear={() => setCategoryId("")}
              />
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Ringkasan hasil filter */}
      <p className="font-mono text-xs tabular-nums text-muted">
        {resultSummary.count} transaksi
        {resultSummary.income > 0 ? (
          <>
            {" · Masuk "}
            <span className="text-positive">
              +{formatRupiah(resultSummary.income)}
            </span>
          </>
        ) : null}
        {resultSummary.expense > 0 ? (
          <>
            {" · Keluar "}
            <span className="text-coral-dark dark:text-coral-light">
              -{formatRupiah(resultSummary.expense)}
            </span>
          </>
        ) : null}
      </p>

      {error && (
        <div className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light">
          {error}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flip-card p-8 text-center text-sm text-muted">
          Memuat riwayat transaksi
        </div>
      ) : groupedTransactions.length === 0 ? (
        <div className="flip-card p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            Belum ada transaksi yang cocok
          </p>
          <p className="mt-1 text-xs text-muted">
            Coba ubah filter atau catat transaksi baru
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedTransactions.map((group) => (
            <div
              key={group.date}
              className="flip-card overflow-hidden"
            >
              <div className="flex items-center justify-between border-b border-border bg-surface-muted px-4 py-3">
                <span className="text-xs font-semibold text-foreground">
                  {getDateLabel(group.date, dateBounds)}
                </span>
                <span
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    group.subtotal > 0
                      ? "text-primary-dark dark:text-primary"
                      : group.subtotal < 0
                      ? "text-coral-dark dark:text-coral-light"
                      : "text-muted"
                  }`}
                >
                  {group.subtotal > 0 ? "+" : ""}
                  {formatRupiah(group.subtotal)}
                </span>
              </div>

              <div className="divide-y divide-border">
                {group.items.map((tx) => {
                  const Icon =
                    tx.type === "transfer"
                      ? ArrowLeftRight
                      : getIconComponent(tx.categoryIcon);
                  const iconColor =
                    tx.type === "transfer"
                      ? "#0ea5e9"
                      : tx.categoryColor ?? "#64748b";

                  return (
                    <div
                      key={tx.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => openEditModal(tx)}
                      onKeyDown={(e) => {
                        if (
                          e.target === e.currentTarget &&
                          (e.key === "Enter" || e.key === " ")
                        ) {
                          e.preventDefault();
                          openEditModal(tx);
                        }
                      }}
                      className="flex cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-muted/60"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted"
                        >
                          <Icon className="h-4 w-4 stroke-[1.5]" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`h-2 w-2 shrink-0 rounded-full ${
                                tx.type === "transfer" ? "bg-sky" : ""
                              }`}
                              style={
                                tx.type === "transfer"
                                  ? undefined
                                  : { backgroundColor: iconColor }
                              }
                            />
                            <span className="truncate text-sm font-medium text-foreground">
                              {tx.type === "transfer"
                                ? `${tx.walletName} → ${tx.toWalletName ?? "-"}`
                                : tx.note || tx.categoryName || "Transaksi"}
                            </span>
                            {tx.isAdjustment && (
                              <span className="rounded-md bg-gold/20 px-2 py-0.5 text-xs font-medium text-gold-text">
                                {tx.type === "expense"
                                  ? "Lupa dicatat"
                                  : "Penyesuaian"}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-muted">
                            {tx.type === "transfer"
                              ? tx.note || "Transfer antar dompet"
                              : `${tx.categoryName ?? "Tanpa kategori"} · ${tx.walletName}`}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            tx.type === "income"
                              ? "text-primary-dark dark:text-primary"
                              : tx.type === "expense"
                              ? "text-coral-dark dark:text-coral-light"
                              : "text-sky"
                          }`}
                        >
                          {tx.type === "income"
                            ? "+"
                            : tx.type === "expense"
                            ? "-"
                            : ""}
                          {formatRupiah(tx.amount)}
                        </span>

                        <ActionMenu
                          label="Aksi transaksi"
                          items={[
                            {
                              label: "Ubah",
                              icon: Pencil,
                              onSelect: () => openEditModal(tx),
                            },
                            ...(!tx.isAdjustment
                              ? [
                                  {
                                    label: "Catat lagi",
                                    icon: Copy,
                                    onSelect: () => recordAgain(tx),
                                  },
                                ]
                              : []),
                            {
                              label: "Hapus",
                              icon: Trash2,
                              danger: true,
                              onSelect: () => setDeletingTx(tx),
                            },
                          ]}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingTx(null);
          }}
        >
          <div className="flip-modal w-full max-w-md p-6">
            <div className="flip-divider mb-4 flex items-center justify-between pb-3">
              <h2 className="text-lg font-semibold text-foreground">
                Ubah transaksi
              </h2>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                aria-label="Tutup"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Nominal (Rp)
                </label>
                <RupiahInput
                  required
                  value={editAmount}
                  onValueChange={setEditAmount}
                  placeholder="25.000"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Dompet
                </label>
                <select
                  value={editWalletId}
                  onChange={(e) => setEditWalletId(e.target.value)}
                  className="flip-input h-10 w-full px-3 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              {editingTx.type === "transfer" ? (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                    Dompet tujuan
                  </label>
                  <select
                    value={editToWalletId}
                    onChange={(e) => setEditToWalletId(e.target.value)}
                    className="flip-input h-10 w-full px-3 text-sm"
                  >
                    {wallets
                      .filter((w) => w.id !== editWalletId)
                      .map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                    Kategori
                  </label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="flip-input h-10 w-full px-3 text-sm"
                  >
                    <option value="">Tanpa kategori</option>
                    {categories
                      .filter((c) => c.type === editingTx.type)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="flip-input h-10 w-full px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Catatan
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="flip-input h-10 w-full px-3 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flip-btn-teal h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingEdit ? "Menyimpan" : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingTx && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingTx(null);
          }}
        >
          <div className="flip-modal w-full max-w-sm p-6">
            <h2 className="text-lg font-semibold text-foreground">
              Hapus transaksi?
            </h2>
            <p className="mt-2 text-sm text-muted">
              Transaksi{" "}
              <span className="font-semibold text-foreground">
                {deletingTx.note || deletingTx.categoryName || "ini"}
              </span>{" "}
              sebesar{" "}
              <span className="font-mono font-semibold tabular-nums text-foreground">
                {formatRupiah(deletingTx.amount)}
              </span>{" "}
              akan dihapus permanen.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTx(null)}
                className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="flip-btn-danger h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleting ? "Menghapus" : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function FilterChip({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-lg border border-primary/40 bg-primary-bg px-2 py-1 text-xs font-medium text-primary-dark dark:text-primary">
      {label}
      <button
        type="button"
        onClick={onClear}
        aria-label={`Hapus filter ${label}`}
        className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full hover:bg-primary/20"
      >
        <X className="h-3 w-3 stroke-[2]" />
      </button>
    </span>
  );
}

export default function TransaksiPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl p-6 text-sm text-muted">
          Memuat riwayat transaksi
        </div>
      }
    >
      <TransaksiContent />
    </Suspense>
  );
}
