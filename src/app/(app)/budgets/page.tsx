"use client";

import { startTransition, useCallback, useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { getIconComponent } from "@/components/icon-map";
import {
  formatMonthID,
  formatRupiah,
  getCurrentMonthString,
  shiftMonth,
} from "@/lib/format";
import type { BudgetStatusItem, MonthlyBudgetsResult } from "@/lib/types";

interface CategoryOption {
  id: string;
  name: string;
  type: "expense" | "income";
  icon: string;
  color: string;
  isSystem: boolean;
}

export default function BudgetPage() {
  const [month, setMonth] = useState("");
  const [data, setData] = useState<MonthlyBudgetsResult | null>(null);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [copying, setCopying] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<BudgetStatusItem | null>(
    null
  );
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formLimit, setFormLimit] = useState("");
  const [saving, setSaving] = useState(false);

  const [deletingBudget, setDeletingBudget] =
    useState<BudgetStatusItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBudgets = useCallback(async () => {
    if (!month) return;
    setLoading(true);
    setError(null);
    try {
      const [budgetRes, catRes] = await Promise.all([
        fetch(`/api/budgets?month=${month}`),
        fetch("/api/categories?type=expense"),
      ]);
      if (!budgetRes.ok) throw new Error("Gagal memuat data budget");
      const budgetJson = (await budgetRes.json()) as MonthlyBudgetsResult;
      setData(budgetJson);

      if (catRes.ok) {
        const catJson = (await catRes.json()) as {
          categories?: CategoryOption[];
        };
        setCategories(
          (catJson.categories ?? []).filter(
            (c) => c.type === "expense" && !c.isSystem
          )
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    startTransition(() => {
      setMonth(getCurrentMonthString());
    });
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchBudgets());
  }, [fetchBudgets]);

  useEffect(() => {
    const onDataChanged = () => {
      void fetchBudgets();
    };
    window.addEventListener("arta:data-changed", onDataChanged);
    return () => window.removeEventListener("arta:data-changed", onDataChanged);
  }, [fetchBudgets]);

  const handleCopyPrevious = async () => {
    setCopying(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/budgets/copy-previous", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month }),
      });
      if (!res.ok) throw new Error("Gagal menyalin budget bulan lalu");
      const json = (await res.json()) as { copiedCount?: number };
      if (!json.copiedCount) {
        setNotice("Tidak ada budget baru dari bulan lalu untuk disalin.");
      } else {
        setNotice(`Berhasil menyalin ${json.copiedCount} budget dari bulan lalu.`);
        window.dispatchEvent(new CustomEvent("arta:data-changed"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyalin");
    } finally {
      setCopying(false);
    }
  };

  const openAddModal = () => {
    setEditingBudget(null);
    const usedIds = new Set((data?.items ?? []).map((i) => i.categoryId));
    const firstAvailable = categories.find((c) => !usedIds.has(c.id));
    setFormCategoryId(firstAvailable?.id ?? categories[0]?.id ?? "");
    setFormLimit("");
    setModalOpen(true);
  };

  const openEditModal = (item: BudgetStatusItem) => {
    setEditingBudget(item);
    setFormCategoryId(item.categoryId);
    setFormLimit(String(item.limitAmount));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const limitAmount = Number(formLimit);
    if (!Number.isFinite(limitAmount) || limitAmount <= 0) return;

    setSaving(true);
    setError(null);
    try {
      const res = editingBudget
        ? await fetch(`/api/budgets/${editingBudget.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ limitAmount: Math.round(limitAmount) }),
          })
        : await fetch("/api/budgets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              categoryId: formCategoryId,
              month,
              limitAmount: Math.round(limitAmount),
            }),
          });

      if (!res.ok) throw new Error("Gagal menyimpan budget");
      setModalOpen(false);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingBudget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/budgets/${deletingBudget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus budget");
      setDeletingBudget(null);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus");
    } finally {
      setDeleting(false);
    }
  };

  const totalLimit = data?.totalLimit ?? 0;
  const totalSpent = data?.totalSpent ?? 0;
  const overallPct =
    totalLimit > 0 ? Math.min(100, Math.round((totalSpent / totalLimit) * 100)) : 0;
  const remainingDays = data?.remainingDaysInMonth ?? 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--foreground)]">
            Budget Bulanan
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Atur batas pengeluaran per kategori agar tetap aman.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPrevious}
            disabled={copying}
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] disabled:opacity-50"
          >
            <Copy className="h-4 w-4" />
            {copying ? "Menyalin..." : "Salin dari Bulan Lalu"}
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Tambah Budget
          </button>
        </div>
      </div>

      {/* Month Navigator */}
      <div className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
        <button
          type="button"
          disabled={!month}
          onClick={() => month && setMonth((m) => shiftMonth(m, -1))}
          aria-label="Bulan sebelumnya"
          className="rounded-xl p-2 text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-base font-semibold text-[var(--foreground)]">
          {month ? formatMonthID(month) : "Memuat..."}
        </span>
        <button
          type="button"
          disabled={!month}
          onClick={() => month && setMonth((m) => shiftMonth(m, 1))}
          aria-label="Bulan berikutnya"
          className="rounded-xl p-2 text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Summary Card */}
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--muted)]">
              Total Terpakai vs Total Budget
            </p>
            <p className="mt-1 text-2xl font-bold text-[var(--foreground)]">
              {formatRupiah(totalSpent)}{" "}
              <span className="text-sm font-normal text-[var(--muted)]">
                / {formatRupiah(totalLimit)}
              </span>
            </p>
          </div>
          <span className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-xs font-medium text-[var(--foreground)]">
            {remainingDays > 0
              ? `Sisa ${remainingDays} hari di bulan ini`
              : "Bulan telah berakhir"}
          </span>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
          <div
            className={`h-full rounded-full transition-all ${
              totalSpent > totalLimit
                ? "bg-rose-500"
                : overallPct >= 80
                ? "bg-amber-500"
                : "bg-emerald-500"
            }`}
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {/* Budget Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--surface)]"
            />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-10 text-center">
          <p className="text-sm font-medium text-[var(--foreground)]">
            Belum ada budget untuk {month ? formatMonthID(month) : "bulan ini"}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Tambahkan budget kategori atau salin dari bulan lalu.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.items.map((item) => {
            const Icon = getIconComponent(item.categoryIcon);
            const pct = Math.min(100, Math.round(item.percentage));
            const barColor =
              item.percentage > 100
                ? "bg-rose-500"
                : item.percentage >= 80
                ? "bg-amber-500"
                : "bg-emerald-500";
            const safeDaily =
              remainingDays > 0 && item.remainingAmount > 0
                ? Math.floor(item.remainingAmount / remainingDays)
                : 0;

            return (
              <div
                key={item.id}
                className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${item.categoryColor}20`,
                        color: item.categoryColor,
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--foreground)]">
                        {item.categoryName}
                      </h3>
                      <p className="text-xs text-[var(--muted)]">
                        {formatRupiah(item.spentAmount)} /{" "}
                        {formatRupiah(item.limitAmount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      aria-label="Edit budget"
                      className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(item)}
                      aria-label="Hapus budget"
                      className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {item.remainingAmount >= 0 ? (
                    <span className="font-medium text-emerald-600 dark:text-emerald-400">
                      Sisa {formatRupiah(item.remainingAmount)}
                    </span>
                  ) : (
                    <span className="font-medium text-rose-600 dark:text-rose-400">
                      Melebihi {formatRupiah(Math.abs(item.remainingAmount))}
                    </span>
                  )}

                  {remainingDays > 0 ? (
                    <span className="text-[var(--muted)]">
                      Sisa aman {formatRupiah(safeDaily)}/hari
                    </span>
                  ) : (
                    <span className="text-[var(--muted)]">Bulan selesai</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                {editingBudget ? "Ubah Budget" : "Tambah Budget"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Kategori
                </label>
                <select
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(e.target.value)}
                  disabled={Boolean(editingBudget)}
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] disabled:opacity-60"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Batas Budget (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={formLimit}
                  onChange={(e) => setFormLimit(e.target.value)}
                  placeholder="Contoh: 1500000"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {saving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deletingBudget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <h2 className="text-lg font-bold text-[var(--foreground)]">
              Hapus Budget?
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Budget untuk kategori{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deletingBudget.categoryName}
              </span>{" "}
              akan dihapus.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingBudget(null)}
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
