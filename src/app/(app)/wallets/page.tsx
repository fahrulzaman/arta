"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeftRight,
  Pencil,
  Plus,
  PlusCircle,
  Scale,
  X,
} from "lucide-react";
import { ActionMenu } from "@/components/action-menu";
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
  const [formInitialBalance, setFormInitialBalance] = useState("");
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
    setFormInitialBalance("");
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
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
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
            <ArrowLeftRight className="h-4 w-4 stroke-[1.5] text-primary" />
            Transfer antar dompet
          </button>

          <button
            type="button"
            onClick={openAddModal}
            className="flip-btn-gold inline-flex h-10 cursor-pointer items-center gap-2 px-5 text-sm"
          >
            <Plus className="h-4 w-4 stroke-[1.5]" />
            Tambah dompet
          </button>
        </div>
      </div>

      {/* Total Saldo Banner */}
      <div className="flip-card border-l-4 border-l-gold bg-cream/70 p-6 dark:bg-surface">
        <p className="text-xs font-medium text-muted">Total saldo aktif</p>
        <p className="mt-2 font-mono text-3xl font-semibold tabular-nums tracking-tight text-foreground">
          {formatRupiah(totalBalance)}
        </p>
        <p className="mt-2 text-xs text-muted">
          Dari {activeWallets.length} dompet aktif
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light">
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
        <div className="flip-card p-10 text-center">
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

                  <ActionMenu
                    label={`Aksi ${wallet.name}`}
                    items={[
                      {
                        label: "Catat di dompet ini",
                        icon: PlusCircle,
                        onSelect: () =>
                          window.dispatchEvent(
                            new CustomEvent("arta:open-quick-entry", {
                              detail: { walletId: wallet.id },
                            })
                          ),
                      },
                      {
                        label: "Sesuaikan saldo",
                        icon: Scale,
                        onSelect: () => openReconcileModal(wallet),
                      },
                      {
                        label: "Ubah dompet",
                        icon: Pencil,
                        onSelect: () => openEditModal(wallet),
                      },
                      {
                        label: "Arsipkan",
                        icon: Archive,
                        onSelect: () => void handleToggleArchive(wallet),
                      },
                    ]}
                  />
                </div>

                <div className="mt-5">
                  <p className="text-xs text-muted">Saldo saat ini</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-foreground">
                    {formatRupiah(wallet.currentBalance)}
                  </p>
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
            className="cursor-pointer text-xs font-medium text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline"
          >
            {showArchived
              ? `Sembunyikan dompet diarsipkan (${archivedWallets.length})`
              : `Lihat dompet diarsipkan (${archivedWallets.length})`}
          </button>

          {showArchived && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {archivedWallets.map((wallet) => {
                const Icon = getIconComponent(wallet.icon);
                return (
                  <div
                    key={wallet.id}
                    className="flip-card flex items-center justify-between p-4 opacity-80"
                  >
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
                          <p className="text-sm font-semibold text-foreground">
                            {wallet.name}
                          </p>
                        </div>
                        <p className="font-mono text-xs tabular-nums text-muted">
                          {formatRupiah(wallet.currentBalance)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleArchive(wallet)}
                      className="flip-btn-secondary inline-flex h-8 cursor-pointer items-center gap-2 px-3 text-xs"
                    >
                      <ArchiveRestore className="h-4 w-4 stroke-[1.5]" />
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWalletModalOpen(false);
          }}
        >
          <div className="flip-modal w-full max-w-md p-6">
            <div className="flip-divider mb-4 flex items-center justify-between pb-3">
              <h2 className="text-lg font-semibold text-foreground">
                {editingWallet ? "Ubah dompet" : "Tambah dompet"}
              </h2>
              <button
                type="button"
                onClick={() => setWalletModalOpen(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>

            <form onSubmit={handleSaveWallet} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Nama dompet
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: BCA, GoPay, Dompet Tunai"
                  className="flip-input h-10 w-full px-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                    Tipe
                  </label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as WalletType)}
                    className="flip-input h-10 w-full px-3 text-sm"
                  >
                    <option value="cash">Tunai</option>
                    <option value="bank">Bank</option>
                    <option value="ewallet">E-Wallet</option>
                    <option value="other">Lainnya</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                    Saldo awal (Rp)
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
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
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
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          formIcon === opt.value
                            ? "border-primary bg-primary-bg text-primary-dark dark:text-primary"
                            : "border-border text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        <Icon className="h-4 w-4 stroke-[1.5]" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Warna
                </label>
                <div className="flex flex-wrap gap-2">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFormColor(c)}
                      aria-label={`Pilih warna ${c}`}
                      className={`h-7 w-7 cursor-pointer rounded-full border border-transparent ${
                        formColor === c
                          ? "ring-2 ring-foreground ring-offset-2 ring-offset-surface"
                          : ""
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
                  className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWallet}
                  className="flip-btn-gold h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {savingWallet ? "Menyimpan" : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reconcile Modal */}
      {reconcilingWallet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReconcilingWallet(null);
          }}
        >
          <div className="flip-modal w-full max-w-md p-6">
            <div className="flip-divider mb-4 flex items-center justify-between pb-3">
              <h2 className="text-lg font-semibold text-foreground">
                Sesuaikan saldo
              </h2>
              <button
                type="button"
                onClick={() => setReconcilingWallet(null)}
                aria-label="Tutup"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>

            <form onSubmit={handleReconcile} className="space-y-4">
              <p className="text-xs text-muted">
                Cocokkan saldo Arta dengan saldo asli di rekening/dompet. Isi
                saldo asli di bawah — selisihnya akan otomatis dicatat sebagai
                transaksi penyesuaian.
              </p>

              <div className="rounded-xl border border-border bg-surface-muted p-3">
                <p className="text-xs text-muted">
                  Saldo tercatat di Arta ({reconcilingWallet.name})
                </p>
                <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-foreground">
                  {formatRupiah(reconcilingWallet.currentBalance)}
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Saldo asli sekarang (Rp)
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
                    ? "border-coral/35 bg-coral/10 text-coral-dark dark:text-coral-light"
                    : reconcileDiff > 0
                    ? "border-positive/35 bg-positive/10 text-positive"
                    : "border-border bg-surface-muted text-muted"
                }`}
              >
                {reconcileDiff < 0 ? (
                  <span>
                    Selisih {formatRupiah(reconcileDiff)} akan dicatat sebagai{" "}
                    <strong>Pengeluaran: penyesuaian / lupa dicatat</strong>
                  </span>
                ) : reconcileDiff > 0 ? (
                  <span>
                    Selisih +{formatRupiah(reconcileDiff)} akan dicatat sebagai{" "}
                    <strong>Pemasukan: penyesuaian saldo (lebih)</strong>
                  </span>
                ) : (
                  <span>Saldo sudah cocok</span>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReconcilingWallet(null)}
                  className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={reconciling || reconcileDiff === 0}
                  className="flip-btn-teal h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {reconciling ? "Menyimpan" : "Simpan penyesuaian"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
