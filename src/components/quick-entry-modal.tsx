"use client";

import { startTransition, useCallback, useEffect, useMemo, useState } from "react";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import type { Category, TransactionType, Wallet } from "@/db/schema";
import { formatRupiah, getTodayDateString } from "@/lib/format";
import { parseQuickInput } from "@/lib/quick-parser";
import { getIconComponent } from "@/components/icon-map";

interface QuickEntryModalProps {
  open: boolean;
  onClose: () => void;
  initialType?: TransactionType;
  initialWalletId?: string;
}

const TYPE_LABELS: Record<TransactionType, string> = {
  expense: "Pengeluaran",
  income: "Pemasukan",
  transfer: "Transfer",
};

const QUICK_AMOUNTS = [
  { label: "+10rb", value: 10_000 },
  { label: "+25rb", value: 25_000 },
  { label: "+50rb", value: 50_000 },
  { label: "+100rb", value: 100_000 },
];

export function QuickEntryModal({
  open,
  onClose,
  initialType,
  initialWalletId,
}: QuickEntryModalProps) {
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <>
      {open ? (
        <QuickEntryModalContent
          onClose={onClose}
          initialType={initialType}
          initialWalletId={initialWalletId}
          onSuccessToast={(msg) => setToast(msg)}
        />
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg md:bottom-6"
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      ) : null}
    </>
  );
}

function QuickEntryModalContent({
  onClose,
  initialType,
  initialWalletId,
  onSuccessToast,
}: {
  onClose: () => void;
  initialType?: TransactionType;
  initialWalletId?: string;
  onSuccessToast: (message: string) => void;
}) {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [quickText, setQuickText] = useState("");
  const [type, setType] = useState<TransactionType>(initialType ?? "expense");
  const [amountInput, setAmountInput] = useState("");
  const [walletId, setWalletId] = useState(initialWalletId ?? "");
  const [toWalletId, setToWalletId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState("");

  useEffect(() => {
    startTransition(() => {
      setDate(getTodayDateString());
    });
  }, []);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOptions = useCallback(async () => {
    try {
      const [wRes, cRes] = await Promise.all([
        fetch("/api/wallets"),
        fetch("/api/categories"),
      ]);
      if (wRes.ok) {
        const wData = (await wRes.json()) as { wallets?: Wallet[] };
        const activeWallets = (wData.wallets ?? []).filter((w) => !w.isArchived);
        setWallets(activeWallets);
        setWalletId((prev) => {
          if (prev && activeWallets.some((w) => w.id === prev)) return prev;
          return activeWallets[0]?.id ?? "";
        });
      }
      if (cRes.ok) {
        const cData = (await cRes.json()) as { categories?: Category[] };
        setCategories(cData.categories ?? []);
      }
    } catch {
      // Ignore transient fetch errors; user will see empty state or retry
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchOptions());
    const handleRefresh = () => {
      void fetchOptions();
    };
    window.addEventListener("arta:data-changed", handleRefresh);
    return () => window.removeEventListener("arta:data-changed", handleRefresh);
  }, [fetchOptions]);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [onClose]);

  const parsedQuick = useMemo(
    () => parseQuickInput(quickText, wallets, categories),
    [quickText, wallets, categories]
  );

  const filteredCategories = useMemo(
    () =>
      categories.filter(
        (c) => !c.isSystem && (type === "transfer" ? false : c.type === type)
      ),
    [categories, type]
  );

  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const submitTransaction = async (payload: {
    type: TransactionType;
    amount: number;
    walletId: string;
    toWalletId?: string | null;
    categoryId?: string | null;
    note: string;
    date: string;
  }) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan transaksi.");
        return;
      }
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
      onSuccessToast(`${TYPE_LABELS[payload.type]} ${formatRupiah(payload.amount)} tersimpan`);
      onClose();
    } catch {
      setError("Terjadi kesalahan jaringan saat menyimpan transaksi.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickSubmit = async () => {
    if (!parsedQuick.isValid || !parsedQuick.amount || !parsedQuick.walletId) {
      setError("Lengkapi nominal dan dompet pada input cepat terlebih dahulu.");
      return;
    }
    await submitTransaction({
      type: parsedQuick.type,
      amount: parsedQuick.amount,
      walletId: parsedQuick.walletId,
      toWalletId:
        parsedQuick.type === "transfer" ? parsedQuick.toWalletId : null,
      categoryId:
        parsedQuick.type === "transfer" ? null : parsedQuick.categoryId,
      note: parsedQuick.note,
      date: getTodayDateString(),
    });
  };

  const handleApplyToForm = () => {
    setType(parsedQuick.type);
    if (parsedQuick.amount) {
      setAmountInput(String(parsedQuick.amount));
    }
    if (parsedQuick.walletId) {
      setWalletId(parsedQuick.walletId);
    }
    if (parsedQuick.toWalletId) {
      setToWalletId(parsedQuick.toWalletId);
    }
    if (parsedQuick.categoryId) {
      setCategoryId(parsedQuick.categoryId);
    }
    if (parsedQuick.note) {
      setNote(parsedQuick.note);
    }
    setError(null);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amountInput.replace(/\D/g, ""));
    if (!numericAmount || numericAmount <= 0) {
      setError("Masukkan nominal transaksi yang valid.");
      return;
    }
    if (!walletId) {
      setError("Pilih dompet terlebih dahulu.");
      return;
    }
    if (type === "transfer") {
      if (!toWalletId) {
        setError("Pilih dompet tujuan transfer.");
        return;
      }
      if (toWalletId === walletId) {
        setError("Dompet asal dan tujuan tidak boleh sama.");
        return;
      }
    } else if (!categoryId) {
      setError("Pilih kategori terlebih dahulu.");
      return;
    }

    await submitTransaction({
      type,
      amount: numericAmount,
      walletId,
      toWalletId: type === "transfer" ? toWalletId : null,
      categoryId: type === "transfer" ? null : categoryId || null,
      note: note.trim(),
      date: date || getTodayDateString(),
    });
  };

  const handleIncrementAmount = (delta: number) => {
    const current = Number(amountInput.replace(/\D/g, "")) || 0;
    setAmountInput(String(current + delta));
  };

  const numericAmountPreview = Number(amountInput.replace(/\D/g, "")) || 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-entry-title"
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-border bg-surface p-5 shadow-2xl sm:max-w-xl sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-center justify-between border-b border-border pb-3.5">
          <div>
            <h2 id="quick-entry-title" className="text-lg font-bold">
              Catat Transaksi
            </h2>
            <p className="text-xs text-muted">
              Ketik cepat atau gunakan form 3-tap di bawah
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </div>
        ) : null}

        {/* Section 1: Input Cepat (Quick-Text) */}
        <section className="mt-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Input Cepat</span>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleQuickSubmit();
                }
              }}
              placeholder='Coba ketik: "kopi 25rb e-wallet" atau "tf 500rb bank ke tunai"'
              className="flex-1 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-emerald-500"
            />
            <button
              type="button"
              disabled={submitting || !parsedQuick.isValid}
              onClick={() => void handleQuickSubmit()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Simpan Cepat
            </button>
          </div>

          {quickText.trim() ? (
            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="rounded-full bg-surface px-2.5 py-1 font-medium border border-border">
                  Tipe: {TYPE_LABELS[parsedQuick.type]}
                </span>
                <span className="rounded-full bg-surface px-2.5 py-1 font-medium border border-border">
                  Nominal:{" "}
                  {parsedQuick.amount ? formatRupiah(parsedQuick.amount) : "—"}
                </span>
                <span className="rounded-full bg-surface px-2.5 py-1 font-medium border border-border">
                  Dompet:{" "}
                  {parsedQuick.walletId
                    ? walletMap.get(parsedQuick.walletId)?.name ?? "—"
                    : "—"}
                </span>
                {parsedQuick.type === "transfer" ? (
                  <span className="rounded-full bg-surface px-2.5 py-1 font-medium border border-border">
                    Tujuan:{" "}
                    {parsedQuick.toWalletId
                      ? walletMap.get(parsedQuick.toWalletId)?.name ?? "—"
                      : "—"}
                  </span>
                ) : (
                  <span className="rounded-full bg-surface px-2.5 py-1 font-medium border border-border">
                    Kategori:{" "}
                    {parsedQuick.categoryId
                      ? categoryMap.get(parsedQuick.categoryId)?.name ?? "—"
                      : "—"}
                  </span>
                )}
                {parsedQuick.note ? (
                  <span className="rounded-full bg-surface px-2.5 py-1 font-medium border border-border">
                    Catatan: {parsedQuick.note}
                  </span>
                ) : null}
              </div>
              <button
                type="button"
                onClick={handleApplyToForm}
                className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Terapkan ke Form
              </button>
            </div>
          ) : null}
        </section>

        {/* Section 2: Form 3-Tap */}
        <form onSubmit={(e) => void handleFormSubmit(e)} className="mt-5 space-y-4">
          {/* Tipe Transaksi */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-surface-muted p-1">
            {(["expense", "income", "transfer"] as TransactionType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setType(t);
                  setCategoryId("");
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors sm:text-sm ${
                  type === t
                    ? "bg-surface text-foreground shadow-xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          {/* Nominal */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              Nominal (Rp)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ""))}
              placeholder="0"
              className="w-full rounded-xl border border-border bg-background px-4 py-3 font-mono text-2xl font-bold outline-none transition-colors focus:border-emerald-500"
            />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {QUICK_AMOUNTS.map((chip) => (
                  <button
                    key={chip.value}
                    type="button"
                    onClick={() => handleIncrementAmount(chip.value)}
                    className="rounded-lg border border-border bg-surface-muted/70 px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-surface-muted"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-medium text-muted">
                {numericAmountPreview > 0
                  ? formatRupiah(numericAmountPreview)
                  : "Rp 0"}
              </span>
            </div>
          </div>

          {/* Dompet */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted">
              {type === "transfer" ? "Dari Dompet" : "Dompet"}
            </label>
            {loadingOptions ? (
              <div className="h-10 animate-pulse rounded-xl bg-surface-muted" />
            ) : wallets.length === 0 ? (
              <p className="text-xs text-muted">Belum ada dompet aktif.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {wallets.map((w) => {
                  const Icon = getIconComponent(w.icon);
                  const selected = walletId === w.id;
                  return (
                    <button
                      key={w.id}
                      type="button"
                      onClick={() => setWalletId(w.id)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-border bg-background hover:bg-surface-muted"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" style={{ color: w.color }} />
                      <span className="truncate">{w.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Dompet Tujuan (Transfer) */}
          {type === "transfer" ? (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Ke Dompet Tujuan
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {wallets
                  .filter((w) => w.id !== walletId)
                  .map((w) => {
                    const Icon = getIconComponent(w.icon);
                    const selected = toWalletId === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setToWalletId(w.id)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          selected
                            ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-border bg-background hover:bg-surface-muted"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" style={{ color: w.color }} />
                        <span className="truncate">{w.name}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          ) : (
            /* Kategori */
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Kategori
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {filteredCategories.map((c) => {
                  const Icon = getIconComponent(c.icon);
                  const selected = categoryId === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setCategoryId(selected ? "" : c.id)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        selected
                          ? "border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          : "border-border bg-background hover:bg-surface-muted"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" style={{ color: c.color }} />
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Catatan & Tanggal */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Catatan
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Opsional, misal: Kopi susu"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none transition-colors focus:border-emerald-500"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-muted">
                Tanggal
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm outline-none transition-colors focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Simpan Transaksi
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
