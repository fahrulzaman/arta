"use client";

import { Suspense, startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  Copy,
  Download,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { getIconComponent } from "@/components/icon-map";
import {
  formatDateID,
  formatRupiah,
  getTodayDateString,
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
  { value: "this_month", label: "Bulan Ini" },
  { value: "since_last_income", label: "Sejak Pemasukan Terakhir" },
  { value: "last_30_days", label: "30 Hari" },
  { value: "last_7_days", label: "7 Hari" },
  { value: "last_month", label: "Bulan Lalu" },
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
    setEditAmount(String(tx.amount));
    setEditNote(tx.note);
    setEditDate(tx.date);
    setEditCategoryId(tx.categoryId ?? "");
    setEditWalletId(tx.walletId);
    setEditToWalletId(tx.toWalletId ?? "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const parsedAmount = Number(editAmount);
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

  return (
    <div className="space-y-6">
      <div className="flip-divider flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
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
          <Download className="h-4 w-4 stroke-[1.75] text-primary" />
          Ekspor CSV
        </a>
      </div>

      {/* Filter Bar */}
      <div className="flip-card space-y-3 p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 stroke-[1.75] text-muted" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari transaksi"
            className="flip-input h-10 w-full py-2 pr-4 pl-10 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {TYPE_OPTIONS.map((opt) => (
            <button
              key={opt.value || "all"}
              type="button"
              onClick={() => setType(opt.value)}
              className={`h-9 cursor-pointer rounded-full px-4 text-xs font-semibold transition-colors ${
                type === opt.value
                  ? "bg-primary text-white shadow-[var(--shadow-teal)]"
                  : "border-2 border-border bg-cream text-foreground-secondary hover:border-primary"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            value={walletId}
            onChange={(e) => setWalletId(e.target.value)}
            aria-label="Filter Dompet"
            className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">Semua Dompet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Filter Kategori"
            className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={preset}
            onChange={(e) => setPreset(e.target.value as PeriodPreset)}
            aria-label="Filter Periode"
            className="rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] focus:border-[var(--accent)] focus:outline-none"
          >
            {PERIOD_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </div>

        {preset === "custom" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-[var(--muted)]">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flip-card p-8 text-center text-sm text-muted">
          Memuat riwayat transaksi...
        </div>
      ) : groupedTransactions.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <p className="text-sm font-medium text-[var(--foreground)]">
            Belum ada transaksi yang cocok
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Coba ubah filter atau catat transaksi baru.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedTransactions.map((group) => (
            <div
              key={group.date}
              className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-muted)] px-4 py-2.5">
                <span className="text-xs font-semibold text-[var(--foreground)]">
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

              <div className="divide-y divide-[var(--border)]">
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
                      className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-[var(--surface-muted)]/60"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                          style={{
                            backgroundColor: `${iconColor}20`,
                            color: iconColor,
                          }}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-[var(--foreground)]">
                              {tx.type === "transfer"
                                ? `${tx.walletName} → ${tx.toWalletName ?? "-"}`
                                : tx.note || tx.categoryName || "Transaksi"}
                            </span>
                            {tx.isAdjustment && (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                                {tx.type === "expense"
                                  ? "Lupa Dicatat"
                                  : "Penyesuaian"}
                              </span>
                            )}
                          </div>
                          <p className="truncate text-xs text-[var(--muted)]">
                            {tx.type === "transfer"
                              ? tx.note || "Transfer Antar Dompet"
                              : `${tx.categoryName ?? "Tanpa Kategori"} • ${tx.walletName}`}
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
                              : "text-sky-600 dark:text-sky-400"
                          }`}
                        >
                          {tx.type === "income"
                            ? "+"
                            : tx.type === "expense"
                            ? "-"
                            : ""}
                          {formatRupiah(tx.amount)}
                        </span>

                        <div className="flex items-center gap-1">
                          {!tx.isAdjustment ? (
                            <button
                              type="button"
                              onClick={() => {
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
                              }}
                              title="Catat lagi"
                              aria-label="Catat lagi"
                              className="cursor-pointer rounded-xl border border-transparent p-1.5 text-muted transition-colors hover:border-primary/40 hover:bg-primary-bg hover:text-primary-dark dark:hover:text-primary"
                            >
                              <Copy className="h-4 w-4 stroke-[1.75]" />
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => openEditModal(tx)}
                            title="Edit transaksi"
                            aria-label="Edit transaksi"
                            className="cursor-pointer rounded-xl border border-transparent p-1.5 text-muted transition-colors hover:border-border hover:bg-cream hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4 stroke-[1.75]" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            title="Hapus transaksi"
                            aria-label="Hapus transaksi"
                            className="cursor-pointer rounded-xl border border-transparent p-1.5 text-muted transition-colors hover:border-coral/40 hover:bg-coral/10 hover:text-coral-dark dark:hover:text-coral-light"
                          >
                            <Trash2 className="h-4 w-4 stroke-[1.75]" />
                          </button>
                        </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Ubah Transaksi
              </h2>
              <button
                type="button"
                onClick={() => setEditingTx(null)}
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Nominal (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Dompet
                </label>
                <select
                  value={editWalletId}
                  onChange={(e) => setEditWalletId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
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
                  <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    Dompet Tujuan
                  </label>
                  <select
                    value={editToWalletId}
                    onChange={(e) => setEditToWalletId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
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
                  <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    Kategori
                  </label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                  >
                    <option value="">Tanpa Kategori</option>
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
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Tanggal
                </label>
                <input
                  type="date"
                  required
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Catatan
                </label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingTx(null)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {savingEdit ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingTx && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <h2 className="text-lg font-bold text-[var(--foreground)]">
              Hapus Transaksi?
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Transaksi{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deletingTx.note || deletingTx.categoryName || "ini"}
              </span>{" "}
              sebesar{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {formatRupiah(deletingTx.amount)}
              </span>{" "}
              akan dihapus permanen.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingTx(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TransaksiPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl p-6 text-sm text-[var(--muted)]">
          Memuat riwayat transaksi...
        </div>
      }
    >
      <TransaksiContent />
    </Suspense>
  );
}
