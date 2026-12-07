"use client";

import {
  Suspense,
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  FastForward,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { PlanNavTabs } from "@/components/plan-nav-tabs";
import {
  formatRupiah,
  formatShortDateID,
  getTodayDateString,
} from "@/lib/format";
import { formatFrequencyLabel } from "@/lib/recurring";
import type {
  RecurringBillWithRelations,
  RecurringDueStatus,
  RecurringFrequency,
  RecurringSummary,
  WalletWithBalance,
} from "@/lib/types";

interface CategoryOption {
  id: string;
  name: string;
  type: "expense" | "income";
  icon: string;
  color: string;
  isSystem: boolean;
}

const WEEKDAY_OPTIONS = [
  { value: 1, label: "Senin" },
  { value: 2, label: "Selasa" },
  { value: 3, label: "Rabu" },
  { value: 4, label: "Kamis" },
  { value: 5, label: "Jumat" },
  { value: 6, label: "Sabtu" },
  { value: 7, label: "Minggu" },
];

const MONTH_OPTIONS = [
  { value: 1, label: "Januari" },
  { value: 2, label: "Februari" },
  { value: 3, label: "Maret" },
  { value: 4, label: "April" },
  { value: 5, label: "Mei" },
  { value: 6, label: "Juni" },
  { value: 7, label: "Juli" },
  { value: 8, label: "Agustus" },
  { value: 9, label: "September" },
  { value: 10, label: "Oktober" },
  { value: 11, label: "November" },
  { value: 12, label: "Desember" },
];

function formatThousandsID(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function parseThousandsID(formatted: string): number {
  const digits = formatted.replace(/\D/g, "");
  return digits ? Number(digits) : 0;
}

function getStatusBadge(status: RecurringDueStatus, daysUntilDue: number) {
  switch (status) {
    case "overdue":
      return {
        label: "Terlambat",
        className:
          "bg-coral/15 text-coral-dark border border-coral/35 dark:text-coral-light",
        accent: "border-l-coral",
      };
    case "due_today":
      return {
        label: "Hari ini",
        className:
          "bg-gold/20 text-gold-dark border border-gold/40 dark:text-gold",
        accent: "border-l-gold",
      };
    case "due_soon":
      return {
        label: `H-${Math.max(1, daysUntilDue)}`,
        className:
          "bg-gold/20 text-gold-dark border border-gold/40 dark:text-gold",
        accent: "border-l-gold",
      };
    default:
      return {
        label: "Mendatang",
        className:
          "bg-primary-bg text-primary-dark border border-primary/30 dark:text-primary",
        accent: "border-l-primary",
      };
  }
}

function RecurringPageSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-64 rounded-full bg-surface-muted/70" />
      <div className="h-16 rounded-2xl bg-surface-muted/70" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-2xl bg-surface-muted/70" />
        ))}
      </div>
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-surface-muted/70" />
        ))}
      </div>
    </div>
  );
}

export default function RecurringPage() {
  return (
    <Suspense fallback={<RecurringPageSkeleton />}>
      <RecurringPageContent />
    </Suspense>
  );
}

function RecurringPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const payParam = searchParams.get("pay");
  const handledPayParamRef = useRef<string | null>(null);

  const [today, setToday] = useState("");
  const [data, setData] = useState<RecurringSummary | null>(null);
  const [wallets, setWallets] = useState<WalletWithBalance[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPaused, setShowPaused] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Pay confirmation modal state
  const [payingBill, setPayingBill] =
    useState<RecurringBillWithRelations | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payWalletId, setPayWalletId] = useState("");
  const [payDate, setPayDate] = useState("");
  const [payNote, setPayNote] = useState("");
  const [paySubmitting, setPaySubmitting] = useState(false);

  // Add / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editingBill, setEditingBill] =
    useState<RecurringBillWithRelations | null>(null);
  const [formName, setFormName] = useState("");
  const [formAmount, setFormAmount] = useState("");
  const [formFrequency, setFormFrequency] =
    useState<RecurringFrequency>("monthly");
  const [formDueDay, setFormDueDay] = useState("1");
  const [formDueMonth, setFormDueMonth] = useState("1");
  const [formWalletId, setFormWalletId] = useState("");
  const [formCategoryId, setFormCategoryId] = useState("");
  const [formNote, setFormNote] = useState("");
  const [formSaving, setFormSaving] = useState(false);

  // Delete confirmation modal state
  const [deletingBill, setDeletingBill] =
    useState<RecurringBillWithRelations | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    startTransition(() => {
      setToday(getTodayDateString());
    });
  }, []);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [recRes, walletRes, catRes] = await Promise.all([
        fetch("/api/recurring"),
        fetch("/api/wallets"),
        fetch("/api/categories?type=expense"),
      ]);

      if (!recRes.ok) {
        throw new Error("Gagal memuat data tagihan rutin");
      }
      const recJson = (await recRes.json()) as RecurringSummary;
      setData(recJson);

      if (walletRes.ok) {
        const walletJson = (await walletRes.json()) as {
          wallets?: WalletWithBalance[];
        };
        setWallets((walletJson.wallets ?? []).filter((w) => !w.isArchived));
      }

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
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchAll());
  }, [fetchAll]);

  useEffect(() => {
    const onDataChanged = () => {
      void fetchAll();
    };
    window.addEventListener("arta:data-changed", onDataChanged);
    return () => window.removeEventListener("arta:data-changed", onDataChanged);
  }, [fetchAll]);

  const openPayModal = useCallback(
    (bill: RecurringBillWithRelations) => {
      setPayingBill(bill);
      setPayAmount(formatThousandsID(String(bill.amount)));
      setPayWalletId(bill.walletId);
      setPayDate(today);
      setPayNote(bill.note || bill.name);
      setError(null);
    },
    [today]
  );

  // Sync payDate once today is hydrated if modal was opened before today arrived
  useEffect(() => {
    if (payingBill && !payDate && today) {
      startTransition(() => {
        setPayDate(today);
      });
    }
  }, [payingBill, payDate, today]);

  // Handle ?pay=<id> deep-link from Dashboard
  useEffect(() => {
    if (!payParam || !data || handledPayParamRef.current === payParam) return;
    const match = data.bills.find((b) => b.id === payParam);
    if (!match) return;
    handledPayParamRef.current = payParam;
    startTransition(() => {
      openPayModal(match);
    });
  }, [payParam, data, openPayModal]);

  const closePayModal = () => {
    setPayingBill(null);
    if (payParam) {
      router.replace("/recurring", { scroll: false });
    }
  };

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingBill) return;
    const amount = parseThousandsID(payAmount);
    if (amount <= 0) {
      setError("Nominal pembayaran harus lebih dari Rp 0");
      return;
    }

    setPaySubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/recurring/${payingBill.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          walletId: payWalletId || payingBill.walletId,
          date: payDate || today,
          note: payNote.trim(),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal mencatat pembayaran tagihan");
      }
      setNotice(
        `Pembayaran "${payingBill.name}" (${formatRupiah(amount)}) berhasil dicatat.`
      );
      closePayModal();
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mencatat bayar");
    } finally {
      setPaySubmitting(false);
    }
  };

  const handleSkip = async (bill: RecurringBillWithRelations) => {
    setBusyId(bill.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/recurring/${bill.id}/skip`, {
        method: "POST",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal melewati tagihan");
      }
      setNotice(`Tagihan "${bill.name}" dilewati ke periode berikutnya.`);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal melewati tagihan");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleActive = async (bill: RecurringBillWithRelations) => {
    setBusyId(bill.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/recurring/${bill.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !bill.isActive }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal mengubah status tagihan");
      }
      setNotice(
        bill.isActive
          ? `Tagihan "${bill.name}" dijeda.`
          : `Tagihan "${bill.name}" diaktifkan kembali.`
      );
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengubah status");
    } finally {
      setBusyId(null);
    }
  };

  const openAddModal = () => {
    setEditingBill(null);
    setFormName("");
    setFormAmount("");
    setFormFrequency("monthly");
    setFormDueDay("1");
    setFormDueMonth("1");
    setFormWalletId(wallets[0]?.id ?? "");
    setFormCategoryId(categories[0]?.id ?? "");
    setFormNote("");
    setError(null);
    setFormOpen(true);
  };

  const openEditModal = (bill: RecurringBillWithRelations) => {
    setEditingBill(bill);
    setFormName(bill.name);
    setFormAmount(formatThousandsID(String(bill.amount)));
    setFormFrequency(bill.frequency);
    setFormDueDay(String(bill.dueDay));
    setFormDueMonth(String(bill.dueMonth ?? 1));
    setFormWalletId(bill.walletId);
    setFormCategoryId(bill.categoryId ?? "");
    setFormNote(bill.note ?? "");
    setError(null);
    setFormOpen(true);
  };

  const handleFrequencyChange = (nextFreq: RecurringFrequency) => {
    setFormFrequency(nextFreq);
    const currentDay = Number(formDueDay) || 1;
    if (nextFreq === "weekly" && (currentDay < 1 || currentDay > 7)) {
      setFormDueDay("1");
    } else if (nextFreq !== "weekly" && (currentDay < 1 || currentDay > 31)) {
      setFormDueDay("1");
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseThousandsID(formAmount);
    if (!formName.trim() || amount <= 0 || !formWalletId) {
      setError("Lengkapi nama, nominal, dan dompet terlebih dahulu.");
      return;
    }

    const dueDayNum = Number(formDueDay);
    const payload = {
      name: formName.trim(),
      amount,
      frequency: formFrequency,
      dueDay: Number.isFinite(dueDayNum) ? dueDayNum : 1,
      dueMonth: formFrequency === "yearly" ? Number(formDueMonth) || 1 : null,
      walletId: formWalletId,
      categoryId: formCategoryId || null,
      note: formNote.trim(),
    };

    setFormSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = editingBill
        ? await fetch(`/api/recurring/${editingBill.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/recurring", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal menyimpan tagihan");
      }

      setFormOpen(false);
      setNotice(
        editingBill
          ? `Tagihan "${payload.name}" berhasil diperbarui.`
          : `Tagihan "${payload.name}" berhasil ditambahkan.`
      );
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan tagihan");
    } finally {
      setFormSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingBill) return;
    setDeleting(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/recurring/${deletingBill.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Gagal menghapus tagihan");
      }
      setNotice(`Tagihan "${deletingBill.name}" berhasil dihapus.`);
      setDeletingBill(null);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus tagihan");
    } finally {
      setDeleting(false);
    }
  };

  const bills = data?.bills ?? [];
  const activeBills = bills.filter((b) => b.isActive);
  const pausedBills = bills.filter((b) => !b.isActive);
  const dueSoonTotal = (data?.overdueCount ?? 0) + (data?.dueSoonCount ?? 0);

  return (
    <div className="space-y-6">
      <PlanNavTabs active="recurring" />

      {/* Dashed Header */}
      <div className="flip-divider flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Tagihan rutin &amp; langganan
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pantau jadwal bayar bulanan, mingguan, dan tahunan Anda
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
        >
          <Plus className="h-4 w-4 stroke-[2]" />
          Tambah tagihan
        </button>
      </div>

      {/* 3 Flip7 Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flip-card border-l-4 border-l-gold bg-cream/70 p-5 dark:bg-surface">
          <p className="text-xs font-medium text-muted">
            Estimasi beban bulanan
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
            {formatRupiah(data?.monthlyFixedEstimate ?? 0)}
          </p>
          <p className="mt-2 text-xs text-muted">
            Rata-rata biaya tetap per bulan
          </p>
        </div>

        <div className="flip-card border-l-4 border-l-coral p-5">
          <p className="text-xs font-medium text-muted">Perlu dibayar segera</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
            {dueSoonTotal}{" "}
            <span className="text-sm font-medium text-muted">tagihan</span>
          </p>
          <p className="mt-2 text-xs text-muted">
            {data?.overdueCount ?? 0} terlambat · {data?.dueSoonCount ?? 0}{" "}
            segera jatuh tempo
          </p>
        </div>

        <div className="flip-card border-l-4 border-l-primary p-5">
          <p className="text-xs font-medium text-muted">Tagihan aktif</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums tracking-tight text-foreground">
            {data?.activeCount ?? 0}{" "}
            <span className="text-sm font-medium text-muted">tagihan</span>
          </p>
          <p className="mt-2 text-xs text-muted">
            {pausedBills.length} tagihan dijeda
          </p>
        </div>
      </section>

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-2xl border-2 border-primary/35 bg-primary-bg px-4 py-3 text-sm font-medium text-primary-dark dark:text-primary"
        >
          <span className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0 stroke-[2]" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup pesan"
            className="cursor-pointer rounded-lg p-1 hover:bg-primary/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border-2 border-coral/40 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light">
          {error}
        </div>
      )}

      {/* Active Bills List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-surface-muted/70" />
          ))}
        </div>
      ) : activeBills.length === 0 ? (
        <div className="flip-card flex flex-col items-center justify-center p-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-bg text-primary">
            <CalendarClock className="h-6 w-6 stroke-[1.75]" />
          </div>
          <p className="mt-4 text-sm font-semibold text-foreground">
            Belum ada tagihan rutin aktif
          </p>
          <p className="mt-1 max-w-sm text-xs text-muted">
            Catat langganan, cicilan, listrik, atau kosan agar tidak lupa bayar
            setiap bulan.
          </p>
          <button
            type="button"
            onClick={openAddModal}
            className="flip-btn-gold mt-5 inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            Tambah tagihan pertama
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {activeBills.map((bill) => {
            const badge = getStatusBadge(bill.status, bill.daysUntilDue);
            const isBusy = busyId === bill.id;

            return (
              <div
                key={bill.id}
                className={`flip-card border-l-4 p-5 ${badge.accent}`}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-foreground">
                        {bill.name}
                      </h3>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span>
                        {formatFrequencyLabel(
                          bill.frequency,
                          bill.dueDay,
                          bill.dueMonth
                        )}
                      </span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        Jatuh tempo {formatShortDateID(bill.nextDueDate)}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-foreground-secondary">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: bill.walletColor }}
                        />
                        {bill.walletName}
                      </span>
                      {bill.categoryName && (
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{
                              backgroundColor: bill.categoryColor ?? "#2ba8a2",
                            }}
                          />
                          {bill.categoryName}
                        </span>
                      )}
                      {bill.note && (
                        <span className="truncate text-muted">
                          — {bill.note}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-start gap-3 sm:items-end">
                    <p className="font-mono text-lg font-bold tabular-nums text-foreground">
                      {formatRupiah(bill.amount)}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openPayModal(bill)}
                        className="flip-btn-teal inline-flex h-9 cursor-pointer items-center gap-1.5 px-4 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2.25]" />
                        Catat bayar
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleSkip(bill)}
                        title="Lewati periode ini"
                        className="flip-btn-secondary inline-flex h-9 cursor-pointer items-center gap-1 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <FastForward className="h-3.5 w-3.5 stroke-[1.75]" />
                        Lewati
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditModal(bill)}
                        aria-label={`Edit ${bill.name}`}
                        title="Edit"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-surface text-muted transition-colors hover:border-primary hover:text-foreground disabled:opacity-50"
                      >
                        <Pencil className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(bill)}
                        aria-label={`Jeda ${bill.name}`}
                        title="Jeda"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-surface text-muted transition-colors hover:border-gold hover:text-gold-dark disabled:opacity-50"
                      >
                        <Pause className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeletingBill(bill)}
                        aria-label={`Hapus ${bill.name}`}
                        title="Hapus"
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-surface text-muted transition-colors hover:border-coral hover:text-coral disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsible Paused Bills Section */}
      {pausedBills.length > 0 && (
        <section className="space-y-3">
          <button
            type="button"
            onClick={() => setShowPaused((prev) => !prev)}
            className="flex w-full cursor-pointer items-center justify-between rounded-2xl border-2 border-dashed border-border bg-surface/70 px-4 py-3 text-sm font-semibold text-foreground-secondary transition-colors hover:border-primary hover:text-foreground"
          >
            <span>Tagihan dijeda ({pausedBills.length})</span>
            {showPaused ? (
              <ChevronUp className="h-4 w-4 stroke-[2]" />
            ) : (
              <ChevronDown className="h-4 w-4 stroke-[2]" />
            )}
          </button>

          {showPaused && (
            <div className="space-y-3">
              {pausedBills.map((bill) => {
                const isBusy = busyId === bill.id;
                return (
                  <div
                    key={bill.id}
                    className="flip-card flex flex-col gap-3 border-l-4 border-l-border p-4 opacity-80 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-foreground">
                          {bill.name}
                        </h3>
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                          Dijeda
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {formatFrequencyLabel(
                          bill.frequency,
                          bill.dueDay,
                          bill.dueMonth
                        )}{" "}
                        · {bill.walletName}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <span className="font-mono text-sm font-semibold tabular-nums text-foreground">
                        {formatRupiah(bill.amount)}
                      </span>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(bill)}
                        className="flip-btn-teal inline-flex h-8 cursor-pointer items-center gap-1.5 px-3.5 text-xs disabled:opacity-50"
                      >
                        <Play className="h-3.5 w-3.5 stroke-[2]" />
                        Aktifkan
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openEditModal(bill)}
                        aria-label={`Edit ${bill.name}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-surface text-muted hover:border-primary hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeletingBill(bill)}
                        aria-label={`Hapus ${bill.name}`}
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border-2 border-border bg-surface text-muted hover:border-coral hover:text-coral"
                      >
                        <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Modal Konfirmasi "Catat bayar" */}
      {payingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="flip-card w-full max-w-md p-6">
            <div className="flip-divider mb-4 flex items-center justify-between pb-3">
              <div>
                <h2 className="text-lg font-bold text-foreground">
                  Catat pembayaran
                </h2>
                <p className="text-xs text-muted">{payingBill.name}</p>
              </div>
              <button
                type="button"
                onClick={closePayModal}
                aria-label="Tutup modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmPay} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                  Nominal bayar (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm font-semibold text-muted">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={payAmount}
                    onChange={(e) =>
                      setPayAmount(formatThousandsID(e.target.value))
                    }
                    placeholder="250.000"
                    className="flip-input h-11 w-full pr-4 pl-10 font-mono text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                  Dompet
                </label>
                <select
                  value={payWalletId}
                  onChange={(e) => setPayWalletId(e.target.value)}
                  required
                  className="flip-input h-11 w-full px-3.5 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatRupiah(w.currentBalance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                  Tanggal bayar
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="flip-input h-11 w-full px-3.5 font-mono text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                  Catatan
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="Catatan transaksi"
                  className="flip-input h-11 w-full px-3.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closePayModal}
                  className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={paySubmitting}
                  className="flip-btn-teal h-10 cursor-pointer px-5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {paySubmitting ? "Mencatat..." : "Konfirmasi bayar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tambah / Ubah Tagihan */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="flip-card max-h-[90vh] w-full max-w-lg overflow-y-auto p-6">
            <div className="flip-divider mb-4 flex items-center justify-between pb-3">
              <h2 className="text-lg font-bold text-foreground">
                {editingBill ? "Ubah tagihan" : "Tambah tagihan"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                  Nama tagihan
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Listrik PLN, Spotify, Kosan"
                  className="flip-input h-11 w-full px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                  Estimasi nominal (Rp)
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-mono text-sm font-semibold text-muted">
                    Rp
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={formAmount}
                    onChange={(e) =>
                      setFormAmount(formatThousandsID(e.target.value))
                    }
                    placeholder="250.000"
                    className="flip-input h-11 w-full pr-4 pl-10 font-mono text-sm font-semibold tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                    Frekuensi
                  </label>
                  <select
                    value={formFrequency}
                    onChange={(e) =>
                      handleFrequencyChange(
                        e.target.value as RecurringFrequency
                      )
                    }
                    className="flip-input h-11 w-full px-3.5 text-sm"
                  >
                    <option value="monthly">Bulanan</option>
                    <option value="weekly">Mingguan</option>
                    <option value="yearly">Tahunan</option>
                  </select>
                </div>

                {formFrequency === "weekly" ? (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                      Hari jatuh tempo
                    </label>
                    <select
                      value={formDueDay}
                      onChange={(e) => setFormDueDay(e.target.value)}
                      className="flip-input h-11 w-full px-3.5 text-sm"
                    >
                      {WEEKDAY_OPTIONS.map((d) => (
                        <option key={d.value} value={d.value}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                      Tanggal jatuh tempo (1–31)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      required
                      value={formDueDay}
                      onChange={(e) => setFormDueDay(e.target.value)}
                      className="flip-input h-11 w-full px-3.5 font-mono text-sm"
                    />
                  </div>
                )}
              </div>

              {formFrequency === "yearly" && (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                    Bulan jatuh tempo
                  </label>
                  <select
                    value={formDueMonth}
                    onChange={(e) => setFormDueMonth(e.target.value)}
                    className="flip-input h-11 w-full px-3.5 text-sm"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                    Dompet
                  </label>
                  <select
                    value={formWalletId}
                    onChange={(e) => setFormWalletId(e.target.value)}
                    required
                    className="flip-input h-11 w-full px-3.5 text-sm"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                    Kategori pengeluaran
                  </label>
                  <select
                    value={formCategoryId}
                    onChange={(e) => setFormCategoryId(e.target.value)}
                    className="flip-input h-11 w-full px-3.5 text-sm"
                  >
                    <option value="">Tanpa kategori</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-foreground-secondary">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder="Contoh: Nomor pelanggan atau detail paket"
                  className="flip-input h-11 w-full px-3.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={formSaving}
                  className="flip-btn-gold h-10 cursor-pointer px-5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {formSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="flip-card w-full max-w-sm p-6">
            <h2 className="text-lg font-bold text-foreground">
              Hapus tagihan?
            </h2>
            <p className="mt-2 text-sm text-muted">
              Tagihan{" "}
              <span className="font-semibold text-foreground">
                {deletingBill.name}
              </span>{" "}
              akan dihapus. Riwayat transaksi yang sudah dicatat tetap aman.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingBill(null)}
                className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-coral px-5 text-sm font-semibold text-white shadow-[var(--shadow-coral)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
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
