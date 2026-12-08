"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Calendar, Check, ChevronDown, Loader2, X } from "lucide-react";
import type { Category, TransactionType, Wallet } from "@/db/schema";
import {
  formatRupiah,
  formatShortDateID,
  formatThousandsInput,
  getTodayDateString,
} from "@/lib/format";
import { parseQuickInput } from "@/lib/quick-parser";
import { getIconComponent } from "@/components/icon-map";
import { RupiahInput } from "@/components/rupiah-input";

interface QuickEntryModalProps {
  open: boolean;
  onClose: () => void;
  initialType?: TransactionType;
  initialAmount?: number;
  initialWalletId?: string;
  initialToWalletId?: string;
  initialCategoryId?: string;
  initialNote?: string;
  initialDate?: string;
}

type EntryMode = "form" | "quick";

const TYPE_LABELS: Record<TransactionType, string> = {
  expense: "Pengeluaran",
  income: "Pemasukan",
  transfer: "Transfer",
};

export function QuickEntryModal({
  open,
  onClose,
  initialType,
  initialAmount,
  initialWalletId,
  initialToWalletId,
  initialCategoryId,
  initialNote,
  initialDate,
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
          initialAmount={initialAmount}
          initialWalletId={initialWalletId}
          initialToWalletId={initialToWalletId}
          initialCategoryId={initialCategoryId}
          initialNote={initialNote}
          initialDate={initialDate}
          onSuccessToast={(msg) => setToast(msg)}
        />
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-lg bg-primary-dark px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow-modal)] dark:bg-primary dark:text-[#0e1c1c] md:bottom-6"
        >
          <Check className="h-4 w-4 shrink-0 stroke-[1.5]" />
          <span>{toast}</span>
        </div>
      ) : null}
    </>
  );
}

function QuickEntryModalContent({
  onClose,
  initialType,
  initialAmount,
  initialWalletId,
  initialToWalletId,
  initialCategoryId,
  initialNote,
  initialDate,
  onSuccessToast,
}: {
  onClose: () => void;
  initialType?: TransactionType;
  initialAmount?: number;
  initialWalletId?: string;
  initialToWalletId?: string;
  initialCategoryId?: string;
  initialNote?: string;
  initialDate?: string;
  onSuccessToast: (message: string) => void;
}) {
  const quickInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<EntryMode>("form");

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [quickText, setQuickText] = useState("");
  const [type, setType] = useState<TransactionType>(initialType ?? "expense");
  const [amountInput, setAmountInput] = useState(
    initialAmount && initialAmount > 0
      ? formatThousandsInput(initialAmount)
      : ""
  );
  const [walletId, setWalletId] = useState(initialWalletId ?? "");
  const [toWalletId, setToWalletId] = useState(initialToWalletId ?? "");
  const [categoryId, setCategoryId] = useState(initialCategoryId ?? "");
  const [note, setNote] = useState(initialNote ?? "");
  const [date, setDate] = useState(initialDate ?? "");
  const [todayStr, setTodayStr] = useState("");
  const [dateOpen, setDateOpen] = useState(false);

  useEffect(() => {
    startTransition(() => {
      const today = getTodayDateString();
      setTodayStr(today);
      if (!initialDate) {
        setDate(today);
      }
    });
  }, [initialDate]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingKeepOpen, setPendingKeepOpen] = useState(false);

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
    () => parseQuickInput(quickText, wallets, categories, todayStr || undefined),
    [quickText, wallets, categories, todayStr]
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

  const dateLabel =
    !date || date === todayStr
      ? "Hari ini"
      : formatShortDateID(date);

  const submitTransaction = async (
    payload: {
      type: TransactionType;
      amount: number;
      walletId: string;
      toWalletId?: string | null;
      categoryId?: string | null;
      note: string;
      date: string;
    },
    keepOpen = false
  ) => {
    setSubmitting(true);
    setPendingKeepOpen(keepOpen);
    setError(null);
    try {
      const res = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Gagal menyimpan transaksi");
        return;
      }
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
      onSuccessToast(
        `${TYPE_LABELS[payload.type]} ${formatRupiah(payload.amount)} tersimpan`
      );
      if (keepOpen) {
        setAmountInput("");
        setNote("");
        setQuickText("");
        setDateOpen(false);
      } else {
        onClose();
      }
    } catch {
      setError("Terjadi kesalahan jaringan saat menyimpan transaksi");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickSubmit = async (keepOpen = false) => {
    if (!parsedQuick.isValid || !parsedQuick.amount || !parsedQuick.walletId) {
      setError("Lengkapi nominal dan dompet pada input cepat terlebih dahulu");
      return;
    }
    await submitTransaction(
      {
        type: parsedQuick.type,
        amount: parsedQuick.amount,
        walletId: parsedQuick.walletId,
        toWalletId:
          parsedQuick.type === "transfer" ? parsedQuick.toWalletId : null,
        categoryId:
          parsedQuick.type === "transfer" ? null : parsedQuick.categoryId,
        note: parsedQuick.note,
        date: parsedQuick.date ?? getTodayDateString(),
      },
      keepOpen
    );
  };

  const handleApplyToForm = () => {
    setType(parsedQuick.type);
    if (parsedQuick.amount) {
      setAmountInput(formatThousandsInput(parsedQuick.amount));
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
    if (parsedQuick.date) {
      setDate(parsedQuick.date);
    }
    setError(null);
    setMode("form");
  };

  const submitForm = async (keepOpen: boolean) => {
    const numericAmount = Number(amountInput.replace(/\D/g, ""));
    if (!numericAmount || numericAmount <= 0) {
      setError("Masukkan nominal transaksi yang valid");
      return;
    }
    if (!walletId) {
      setError("Pilih dompet terlebih dahulu");
      return;
    }
    if (type === "transfer") {
      if (!toWalletId) {
        setError("Pilih dompet tujuan transfer");
        return;
      }
      if (toWalletId === walletId) {
        setError("Dompet asal dan tujuan tidak boleh sama");
        return;
      }
    } else if (!categoryId) {
      setError("Pilih kategori terlebih dahulu");
      return;
    }

    await submitTransaction(
      {
        type,
        amount: numericAmount,
        walletId,
        toWalletId: type === "transfer" ? toWalletId : null,
        categoryId: type === "transfer" ? null : categoryId || null,
        note: note.trim(),
        date: date || getTodayDateString(),
      },
      keepOpen
    );
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitForm(false);
  };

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
        className="flip-modal max-h-[92vh] w-full overflow-y-auto rounded-b-none rounded-t-2xl p-6 sm:max-w-xl sm:rounded-2xl"
      >
        <div className="flip-divider flex items-center justify-between pb-4">
          <h2
            id="quick-entry-title"
            className="text-lg font-semibold text-foreground"
          >
            Catat transaksi
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-border bg-cream text-muted transition-colors hover:border-primary hover:text-foreground"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Mode Toggle: Form (default) | Ketik cepat */}
        <div
          role="tablist"
          aria-label="Mode input transaksi"
          className="mt-4 inline-flex w-full items-center gap-1 rounded-lg border border-border bg-cream p-1"
        >
          {(
            [
              { key: "form" as const, label: "Form" },
              { key: "quick" as const, label: "Ketik cepat" },
            ] satisfies Array<{ key: EntryMode; label: string }>
          ).map((tab) => {
            const active = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setMode(tab.key);
                  setError(null);
                }}
                className={`h-8 flex-1 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors sm:text-sm ${
                  active
                    ? "bg-primary-dark text-white dark:bg-primary dark:text-[#0e1c1c]"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-coral/35 bg-coral/10 px-3 py-2 text-xs font-medium text-coral-dark dark:text-coral-light">
            {error}
          </div>
        ) : null}

        {mode === "quick" ? (
          <section className="mt-4 space-y-3">
            <input
              ref={quickInputRef}
              autoFocus
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleQuickSubmit();
                }
              }}
              placeholder='Contoh: "kemarin kopi 25rb gopay" atau "tf 500rb bank ke tunai"'
              className="flip-input h-10 w-full px-3 text-sm"
            />

            {quickText.trim() ? (
              <div className="rounded-xl border border-dashed border-primary/40 bg-primary-bg/60 p-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-md border border-border bg-surface px-2 py-1 font-medium text-foreground">
                    {TYPE_LABELS[parsedQuick.type]}
                  </span>
                  <span className="rounded-md border border-border bg-surface px-2 py-1 font-mono font-medium tabular-nums text-foreground">
                    {parsedQuick.amount ? formatRupiah(parsedQuick.amount) : "—"}
                  </span>
                  <span className="rounded-md border border-border bg-surface px-2 py-1 font-medium text-foreground">
                    {parsedQuick.walletId
                      ? walletMap.get(parsedQuick.walletId)?.name ?? "—"
                      : "—"}
                  </span>
                  {parsedQuick.type === "transfer" ? (
                    <span className="rounded-md border border-border bg-surface px-2 py-1 font-medium text-foreground">
                      Ke{" "}
                      {parsedQuick.toWalletId
                        ? walletMap.get(parsedQuick.toWalletId)?.name ?? "—"
                        : "—"}
                    </span>
                  ) : (
                    <span className="rounded-md border border-border bg-surface px-2 py-1 font-medium text-foreground">
                      {parsedQuick.categoryId
                        ? categoryMap.get(parsedQuick.categoryId)?.name ?? "—"
                        : "—"}
                    </span>
                  )}
                  {parsedQuick.date ? (
                    <span className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary-bg px-2 py-1 font-medium text-primary-dark dark:text-primary">
                      <Calendar className="h-4 w-4 stroke-[1.5]" />
                      {formatShortDateID(parsedQuick.date)}
                    </span>
                  ) : null}
                  {parsedQuick.note ? (
                    <span className="rounded-md border border-border bg-surface px-2 py-1 text-foreground-secondary">
                      {parsedQuick.note}
                    </span>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted">
                Tulis dalam satu baris — nominal, dompet, dan kategori dikenali
                otomatis
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting || !parsedQuick.isValid}
                onClick={() => void handleQuickSubmit(false)}
                className="flip-btn-gold inline-flex h-10 cursor-pointer items-center justify-center gap-2 px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting && !pendingKeepOpen ? (
                  <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                ) : null}
                Simpan
              </button>
              {quickText.trim() ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleApplyToForm}
                  className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Ubah di form
                </button>
              ) : null}
            </div>
          </section>
        ) : (
          <form
            onSubmit={(e) => void handleFormSubmit(e)}
            className="mt-4 space-y-4"
          >
            {/* Tipe Transaksi */}
            <div className="grid grid-cols-3 gap-1 rounded-xl border border-border bg-cream p-1">
              {(["expense", "income", "transfer"] as TransactionType[]).map(
                (t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setType(t);
                      setCategoryId("");
                    }}
                    className={`cursor-pointer rounded-lg py-2 text-xs font-medium transition-colors sm:text-sm ${
                      type === t
                        ? "bg-primary-dark text-white dark:bg-primary dark:text-[#0e1c1c]"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {TYPE_LABELS[t]}
                  </button>
                )
              )}
            </div>

            {/* Nominal */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                Nominal (Rp)
              </label>
              <RupiahInput
                size="lg"
                value={amountInput}
                onValueChange={setAmountInput}
                placeholder="0"
                aria-label="Nominal transaksi"
              />
            </div>

            {/* Dompet */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                {type === "transfer" ? "Dari dompet" : "Dompet"}
              </label>
              {loadingOptions ? (
                <div className="rounded-xl border border-border bg-cream px-3 py-2 text-xs text-muted">
                  Memuat daftar dompet
                </div>
              ) : wallets.length === 0 ? (
                <p className="text-xs text-muted">Belum ada dompet aktif</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {wallets.map((w) => {
                    const selected = walletId === w.id;
                    const Icon = getIconComponent(w.icon);
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => setWalletId(w.id)}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                          selected
                            ? "border-primary bg-primary-bg text-primary-dark dark:text-primary"
                            : "border-border bg-surface text-foreground hover:border-primary/50 hover:bg-cream"
                        }`}
                      >
                        <Icon
                          className="h-4 w-4 shrink-0 stroke-[1.5]"
                          style={{ color: w.color }}
                        />
                        <span className="truncate">{w.name}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Dompet Tujuan (Transfer) / Kategori */}
            {type === "transfer" ? (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Ke dompet tujuan
                </label>
                <div className="flex flex-wrap gap-2">
                  {wallets
                    .filter((w) => w.id !== walletId)
                    .map((w) => {
                      const selected = toWalletId === w.id;
                      const Icon = getIconComponent(w.icon);
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() => setToWalletId(w.id)}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            selected
                              ? "border-primary bg-primary-bg text-primary-dark dark:text-primary"
                              : "border-border bg-surface text-foreground hover:border-primary/50 hover:bg-cream"
                          }`}
                        >
                          <Icon
                            className="h-4 w-4 shrink-0 stroke-[1.5]"
                            style={{ color: w.color }}
                          />
                          <span className="truncate">{w.name}</span>
                        </button>
                      );
                    })}
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Kategori
                </label>
                {filteredCategories.length === 0 ? (
                  <p className="text-xs text-muted">Belum ada kategori</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {filteredCategories.map((c) => {
                      const selected = categoryId === c.id;
                      const Icon = getIconComponent(c.icon);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setCategoryId(selected ? "" : c.id)}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                            selected
                              ? "border-primary bg-primary-bg text-primary-dark dark:text-primary"
                              : "border-border bg-surface text-foreground hover:border-primary/50 hover:bg-cream"
                          }`}
                        >
                          <Icon
                            className="h-4 w-4 shrink-0 stroke-[1.5]"
                            style={{ color: c.color }}
                          />
                          <span className="truncate">{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Catatan opsional */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                Catatan <span className="font-normal text-muted">(opsional)</span>
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Misal: Kopi susu"
                className="flip-input h-10 w-full px-3 text-sm"
              />
            </div>

            {/* Tanggal collapsible */}
            <div>
              <button
                type="button"
                onClick={() => setDateOpen((prev) => !prev)}
                aria-expanded={dateOpen}
                className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-primary-dark hover:underline dark:text-primary"
              >
                <Calendar className="h-4 w-4 stroke-[1.5]" />
                Tanggal: {dateLabel}
                <span className="text-muted">· {dateOpen ? "Tutup" : "Ubah"}</span>
                <ChevronDown
                  className={`h-4 w-4 stroke-[1.5] transition-transform ${
                    dateOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
              {dateOpen ? (
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="flip-input mt-2 h-10 w-full px-3 text-sm"
                />
              ) : null}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitForm(true)}
                className="flip-btn-secondary inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting && pendingKeepOpen ? (
                  <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                ) : null}
                Simpan &amp; lagi
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submitting && !pendingKeepOpen ? (
                  <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                ) : null}
                Simpan
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
