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
import { PlanNavTabs } from "@/components/plan-nav-tabs";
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
    <div className="space-y-6">
      <PlanNavTabs active="budgets" />

      <div className="flip-divider flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Budget bulanan
          </h1>
          <p className="mt-1 text-sm text-muted">
            Batas pengeluaran per kategori
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyPrevious}
            disabled={copying || !month}
            className="flip-btn-secondary inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Copy className="h-4 w-4 stroke-[1.75] text-primary" />
            {copying ? "Menyalin" : "Salin dari bulan lalu"}
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            Tambah budget
          </button>
        </div>
      </div>

      {/* Month Navigator */}
      <div className="flip-card flex items-center justify-between px-4 py-3">
        <button
          type="button"
          disabled={!month}
          onClick={() => month && setMonth((m) => shiftMonth(m, -1))}
          aria-label="Bulan sebelumnya"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-cream text-foreground transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4 stroke-[2]" />
        </button>
        <span className="text-sm font-bold text-foreground">
          {month ? formatMonthID(month) : "Memuat"}
        </span>
        <button
          type="button"
          disabled={!month}
          onClick={() => month && setMonth((m) => shiftMonth(m, 1))}
          aria-label="Bulan berikutnya"
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-cream text-foreground transition-colors hover:border-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4 stroke-[2]" />
        </button>
      </div>

      {/* Summary Card */}
      <div className="flip-card border-l-4 border-l-primary p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs text-muted">Total terpakai</p>
            <p className="mt-2 font-mono text-2xl font-medium tabular-nums tracking-tight text-foreground">
              {formatRupiah(totalSpent)}{" "}
              <span className="text-sm font-normal text-muted">
                / {formatRupiah(totalLimit)}
              </span>
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-muted">
            {remainingDays > 0
              ? `Sisa ${remainingDays} hari`
              : "Bulan telah berakhir"}
          </span>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-sm bg-surface-muted">
          <div
            className={`h-full rounded-sm ${
              totalSpent > totalLimit
                ? "bg-negative"
                : overallPct >= 80
                  ? "bg-warning"
                  : "bg-accent"
            }`}
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-border bg-surface px-4 py-3 text-sm text-foreground-secondary">
          {notice}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-negative/25 bg-negative/8 px-4 py-3 text-sm text-negative">
          {error}
        </div>
      )}

      {/* Budget Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-36 rounded-xl border border-border bg-surface-muted/70"
            />
          ))}
        </div>
      ) : !data || data.items.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            Belum ada budget untuk {month ? formatMonthID(month) : "bulan ini"}
          </p>
          <p className="mt-1 text-xs text-muted">
            Tambahkan budget kategori atau salin dari bulan lalu
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.items.map((item) => {
            const Icon = getIconComponent(item.categoryIcon);
            const pct = Math.min(100, Math.round(item.percentage));
            const barColor =
              item.percentage > 100
                ? "bg-coral"
                : item.percentage >= 80
                  ? "bg-gold"
                  : "bg-primary";
            const accentBorder =
              item.percentage > 100
                ? "border-l-coral"
                : item.percentage >= 80
                  ? "border-l-gold"
                  : "border-l-primary";
            const safeDaily =
              remainingDays > 0 && item.remainingAmount > 0
                ? Math.floor(item.remainingAmount / remainingDays)
                : 0;

            return (
              <div
                key={item.id}
                className={`flip-card border-l-4 p-5 ${accentBorder}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted">
                      <Icon className="h-4 w-4 stroke-[1.5]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: item.categoryColor }}
                        />
                        <h3 className="text-sm font-medium text-foreground">
                          {item.categoryName}
                        </h3>
                      </div>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-muted">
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
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                    >
                      <Pencil className="h-4 w-4 stroke-[1.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingBudget(item)}
                      aria-label="Hapus budget"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-negative/10 hover:text-negative"
                    >
                      <Trash2 className="h-4 w-4 stroke-[1.5]" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-sm bg-surface-muted">
                  <div
                    className={`h-full rounded-sm ${barColor}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs tabular-nums">
                  {item.remainingAmount >= 0 ? (
                    <span className="text-positive">
                      Sisa {formatRupiah(item.remainingAmount)}
                    </span>
                  ) : (
                    <span className="text-negative">
                      Lebih {formatRupiah(Math.abs(item.remainingAmount))}
                    </span>
                  )}

                  {remainingDays > 0 ? (
                    <span className="text-muted">
                      Aman {formatRupiah(safeDaily)}/hari
                    </span>
                  ) : (
                    <span className="text-muted">Bulan selesai</span>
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
