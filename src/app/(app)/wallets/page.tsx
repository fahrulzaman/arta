"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Pencil,
  Plus,
  Scale,
  X,
} from "lucide-react";
import {
  COLOR_SWATCHES,
  WALLET_ICON_OPTIONS,
  getIconComponent,
} from "@/components/icon-map";
import { RupiahInput } from "@/components/rupiah-input";
import {
  formatRupiah,
  formatThousandsInput,
  parseRupiahInput,
} from "@/lib/format";
import type { WalletWithBalance } from "@/lib/types";
import type { WalletType } from "@/db/schema";

const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: "Tunai",
  bank: "Bank",
  ewallet: "E-Wallet",
  other: "Lainnya",
};

export default function DompetPage() {
  const [wallets, setWallets] = useState<WalletWithBalance[]>([]);
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add/Edit Wallet Modal
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState<WalletWithBalance | null>(
    null
  );
  const [formName, setFormName] = useState("");
  const [formType, setFormType] = useState<WalletType>("bank");
  const [formInitialBalance, setFormInitialBalance] = useState("0");
  const [formIcon, setFormIcon] = useState("wallet");
  const [formColor, setFormColor] = useState(COLOR_SWATCHES[0]);
  const [savingWallet, setSavingWallet] = useState(false);

  // Reconcile Modal
  const [reconcilingWallet, setReconcilingWallet] =
    useState<WalletWithBalance | null>(null);
  const [actualBalance, setActualBalance] = useState("");
  const [reconciling, setReconciling] = useState(false);

  const fetchWallets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/wallets?includeArchived=true");
      if (!res.ok) throw new Error("Gagal memuat daftar dompet");
      const json = (await res.json()) as { wallets?: WalletWithBalance[] };
      setWallets(json.wallets ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchWallets());
  }, [fetchWallets]);

  useEffect(() => {
    const onDataChanged = () => {
      void fetchWallets();
    };
    window.addEventListener("arta:data-changed", onDataChanged);
    return () => window.removeEventListener("arta:data-changed", onDataChanged);
  }, [fetchWallets]);

  const activeWallets = useMemo(
    () => wallets.filter((w) => !w.isArchived),
    [wallets]
  );
  const archivedWallets = useMemo(
    () => wallets.filter((w) => w.isArchived),
    [wallets]
  );

  const totalBalance = useMemo(
    () => activeWallets.reduce((sum, w) => sum + w.currentBalance, 0),
    [activeWallets]
  );

  const openAddModal = () => {
    setEditingWallet(null);
    setFormName("");
    setFormType("bank");
    setFormInitialBalance("0");
    setFormIcon("wallet");
    setFormColor(COLOR_SWATCHES[0]);
    setWalletModalOpen(true);
  };

  const openEditModal = (wallet: WalletWithBalance) => {
    setEditingWallet(wallet);
    setFormName(wallet.name);
    setFormType(wallet.type);
    setFormInitialBalance(
      formatThousandsInput(wallet.initialBalance, { allowNegative: true })
    );
    setFormIcon(wallet.icon);
    setFormColor(wallet.color);
    setWalletModalOpen(true);
  };

  const handleSaveWallet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSavingWallet(true);
    setError(null);
    try {
      const parsedInitial = parseRupiahInput(formInitialBalance, {
        allowNegative: true,
      });
      const payload = {
        name: formName.trim(),
        type: formType,
        initialBalance: Number.isFinite(parsedInitial)
          ? Math.round(parsedInitial)
          : 0,
        icon: formIcon,
        color: formColor,
      };
      const res = editingWallet
        ? await fetch(`/api/wallets/${editingWallet.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        : await fetch("/api/wallets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
      if (!res.ok) throw new Error("Gagal menyimpan dompet");
      setWalletModalOpen(false);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSavingWallet(false);
    }
  };

  const handleToggleArchive = async (wallet: WalletWithBalance) => {
    try {
      const res = await fetch(`/api/wallets/${wallet.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isArchived: !wallet.isArchived }),
      });
      if (!res.ok) throw new Error("Gagal mengubah status arsip dompet");
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    }
  };

  const openReconcileModal = (wallet: WalletWithBalance) => {
    setReconcilingWallet(wallet);
    setActualBalance(
      formatThousandsInput(wallet.currentBalance, { allowNegative: true })
    );
  };

  const handleReconcile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reconcilingWallet) return;
    const parsed = parseRupiahInput(actualBalance, { allowNegative: true });
    if (!Number.isFinite(parsed)) return;

    setReconciling(true);
    setError(null);
    try {
      const res = await fetch(`/api/wallets/${reconcilingWallet.id}/reconcile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actualBalance: Math.round(parsed) }),
      });
      if (!res.ok) throw new Error("Gagal menyesuaikan saldo");
      setReconcilingWallet(null);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyesuaikan saldo");
    } finally {
      setReconciling(false);
    }
  };

  const reconcileDiff = useMemo(() => {
    if (!reconcilingWallet) return 0;
    const parsed = parseRupiahInput(actualBalance, { allowNegative: true });
    if (!Number.isFinite(parsed)) return 0;
    return Math.round(parsed) - reconcilingWallet.currentBalance;
  }, [reconcilingWallet, actualBalance]);

  return (
    <div className="space-y-6">
      <div className="flip-divider flex flex-wrap items-end justify-between gap-4 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Dompet &amp; rekening
          </h1>
          <p className="mt-1 text-sm text-muted">
            Saldo setiap dompet dan penyesuaian berkala
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("arta:open-quick-entry", {
                  detail: { type: "transfer" },
                })
              )
            }
            className="flip-btn-secondary inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm"
          >
            <ArrowLeftRight className="h-4 w-4 stroke-[1.75] text-primary" />
            Transfer antar dompet
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            Tambah dompet
          </button>
        </div>
      </div>

      {/* Total Saldo Banner */}
      <div className="flip-card border-l-4 border-l-gold bg-cream/70 p-6 dark:bg-surface">
        <p className="text-xs font-medium text-muted">Total saldo aktif</p>
        <p className="mt-2 font-mono text-3xl font-bold tabular-nums tracking-tight text-foreground">
          {formatRupiah(totalBalance)}
        </p>
        <p className="mt-2 text-xs text-muted">
          Dari {activeWallets.length} dompet aktif
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-negative/25 bg-negative/8 px-4 py-3 text-sm text-negative">
          {error}
        </div>
      )}

      {/* Active Wallets */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 rounded-xl border border-border bg-surface-muted/70"
            />
          ))}
        </div>
      ) : activeWallets.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-10 text-center">
          <p className="text-sm font-medium text-foreground">
            Belum ada dompet aktif
          </p>
          <p className="mt-1 text-xs text-muted">
            Tambahkan dompet pertama untuk mulai mencatat transaksi
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {activeWallets.map((wallet) => {
            const Icon = getIconComponent(wallet.icon);
            return (
              <div
                key={wallet.id}
                className="flip-card flex flex-col justify-between border-l-4 p-5"
                style={{ borderLeftColor: wallet.color || "#2ba8a2" }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-muted">
                      <Icon className="h-4 w-4 stroke-[1.5]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: wallet.color }}
                        />
                        <h3 className="text-sm font-medium text-foreground">
                          {wallet.name}
                        </h3>
                      </div>
                      <span className="text-xs text-muted">
                        {WALLET_TYPE_LABELS[wallet.type]}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(wallet)}
                      aria-label="Edit dompet"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                    >
                      <Pencil className="h-4 w-4 stroke-[1.5]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleArchive(wallet)}
                      aria-label="Arsipkan dompet"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
                    >
                      <Archive className="h-4 w-4 stroke-[1.5]" />
                    </button>
                  </div>
                </div>

                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted">Saldo saat ini</p>
                    <p className="mt-1 font-mono text-xl font-medium tabular-nums text-foreground">
                      {formatRupiah(wallet.currentBalance)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openReconcileModal(wallet)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
                  >
                    <Scale className="h-3.5 w-3.5" />
                    Sesuaikan Saldo
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Archived Wallets Toggle */}
      {archivedWallets.length > 0 && (
        <div className="space-y-3 pt-2">
          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className="text-xs font-medium text-[var(--muted)] underline-offset-4 hover:text-[var(--foreground)] hover:underline"
          >
            {showArchived
              ? `Sembunyikan Dompet Diarsipkan (${archivedWallets.length})`
              : `Lihat Dompet Diarsipkan (${archivedWallets.length})`}
          </button>

          {showArchived && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {archivedWallets.map((wallet) => {
                const Icon = getIconComponent(wallet.icon);
                return (
                  <div
                    key={wallet.id}
                    className="flex items-center justify-between rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)]/60 p-4 opacity-80"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: `${wallet.color}20`,
                          color: wallet.color,
                        }}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[var(--foreground)]">
                          {wallet.name}
                        </p>
                        <p className="text-xs text-[var(--muted)]">
                          {formatRupiah(wallet.currentBalance)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleArchive(wallet)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                    >
                      <ArchiveRestore className="h-3.5 w-3.5" />
                      Pulihkan
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Wallet Modal */}
      {walletModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                {editingWallet ? "Ubah Dompet" : "Tambah Dompet"}
              </h2>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Nama Dompet
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: BCA, GoPay, Dompet Tunai"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    Tipe
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as WalletType)}
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                  >
                    <option value="cash">Tunai</option>
                    <option value="bank">Bank</option>
                    <option value="ewallet">E-Wallet</option>
                    <option value="other">Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                    Saldo Awal (Rp)
                  </label>
                  <RupiahInput
                    allowNegative
                    value={formInitialBalance}
                    onValueChange={setFormInitialBalance}
                    placeholder="0"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                  Ikon
                </label>
                <div className="flex flex-wrap gap-2">
                  {WALLET_ICON_OPTIONS.map((opt) => {
                    const Icon = getIconComponent(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFormIcon(opt.value)}
                        className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs ${
                          formIcon === opt.value
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                            : "border-[var(--border)] text-[var(--foreground)]"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                  Warna
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormColor(c)}
                      aria-label={`Pilih warna ${c}`}
                      className={`h-7 w-7 rounded-full border-2 ${
                        formColor === c
                          ? "border-[var(--foreground)] scale-110"
                          : "border-transparent"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWalletModalOpen(false)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWallet}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {savingWallet ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reconcile Modal */}
      {reconcilingWallet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                Sesuaikan Saldo
              </h2>
              <button
                type="button"
                onClick={() => setReconcilingWallet(null)}
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleReconcile} className="space-y-4">
              <div className="rounded-xl bg-[var(--surface-muted)] p-3">
                <p className="text-xs text-[var(--muted)]">
                  Saldo tercatat di Arta ({reconcilingWallet.name})
                </p>
                <p className="mt-0.5 text-lg font-bold text-[var(--foreground)]">
                  {formatRupiah(reconcilingWallet.currentBalance)}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Saldo Asli Sekarang (Rp)
                </label>
                <RupiahInput
                  required
                  allowNegative
                  value={actualBalance}
                  onValueChange={setActualBalance}
                  placeholder="0"
                />
              </div>

              {/* Live Preview Box */}
              <div
                className={`rounded-xl border p-3 text-xs ${
                  reconcileDiff < 0
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                    : reconcileDiff > 0
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                    : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--muted)]"
                }`}
              >
                {reconcileDiff < 0 ? (
                  <span>
                    Selisih {formatRupiah(reconcileDiff)} akan dicatat sebagai{" "}
                    <strong>Pengeluaran: Penyesuaian / Lupa Dicatat</strong>
                  </span>
                ) : reconcileDiff > 0 ? (
                  <span>
                    Selisih +{formatRupiah(reconcileDiff)} akan dicatat sebagai{" "}
                    <strong>Pemasukan: Penyesuaian Saldo (Lebih)</strong>
                  </span>
                ) : (
                  <span>Saldo sudah cocok</span>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReconcilingWallet(null)}
                  className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={reconciling || reconcileDiff === 0}
                  className="rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                >
                  {reconciling ? "Menyimpan..." : "Simpan Penyesuaian"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
