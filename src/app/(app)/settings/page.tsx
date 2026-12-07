"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  FileJson,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  CATEGORY_ICON_OPTIONS,
  COLOR_SWATCHES,
  getIconComponent,
} from "@/components/icon-map";
import { useTheme, type ThemePreference } from "@/components/theme-provider";
import { PwaInstallButton } from "@/components/pwa-install-button";
import type { AuthUser } from "@/lib/types";

interface CategoryItem {
  id: string;
  name: string;
  type: "expense" | "income";
  icon: string;
  color: string;
  isSystem: boolean;
}

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  label: string;
  icon: typeof Sun;
}> = [
  { value: "system", label: "Ikuti Sistem", icon: Monitor },
  { value: "light", label: "Terang", icon: Sun },
  { value: "dark", label: "Gelap", icon: Moon },
];

export default function PengaturanPage() {
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  const [user, setUser] = useState<AuthUser | null>(null);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [activeTab, setActiveTab] = useState<"expense" | "income">("expense");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  // Category Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<CategoryItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formIcon, setFormIcon] = useState(CATEGORY_ICON_OPTIONS[0].value);
  const [formColor, setFormColor] = useState(COLOR_SWATCHES[0]);
  const [saving, setSaving] = useState(false);

  // Delete confirmation
  const [deletingCat, setDeletingCat] = useState<CategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [meRes, catRes] = await Promise.all([
        fetch("/api/auth/me"),
        fetch("/api/categories"),
      ]);
      if (meRes.ok) {
        const meJson = (await meRes.json()) as { user?: AuthUser };
        setUser(meJson.user ?? null);
      }
      if (catRes.ok) {
        const catJson = (await catRes.json()) as {
          categories?: CategoryItem[];
        };
        setCategories(catJson.categories ?? []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat pengaturan");
    } finally {
      setLoading(false);
    }
  }, []);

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

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === activeTab),
    [categories, activeTab]
  );

  const openAddModal = () => {
    setEditingCat(null);
    setFormName("");
    setFormIcon(CATEGORY_ICON_OPTIONS[0].value);
    setFormColor(COLOR_SWATCHES[0]);
    setModalOpen(true);
  };

  const openEditModal = (cat: CategoryItem) => {
    setEditingCat(cat);
    setFormName(cat.name);
    setFormIcon(cat.icon);
    setFormColor(cat.color);
    setModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = editingCat
        ? await fetch(`/api/categories/${editingCat.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: formName.trim(),
              icon: formIcon,
              color: formColor,
            }),
          })
        : await fetch("/api/categories", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: formName.trim(),
              type: activeTab,
              icon: formIcon,
              color: formColor,
            }),
          });
      if (!res.ok) throw new Error("Gagal menyimpan kategori");
      setModalOpen(false);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deletingCat) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/categories/${deletingCat.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Gagal menghapus kategori");
      setDeletingCat(null);
      window.dispatchEvent(new CustomEvent("arta:data-changed"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus");
    } finally {
      setDeleting(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flip-divider pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Pengaturan
        </h1>
        <p className="mt-1 text-sm text-muted">
          Kategori, tampilan, cadangan data, dan akun
        </p>
      </div>

      {error && (
        <div className="rounded-xl border-2 border-coral/40 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light">
          {error}
        </div>
      )}

      {/* Kelola Kategori */}
      <section className="flip-card p-6">
        <div className="flip-divider mb-4 flex flex-wrap items-center justify-between gap-3 pb-3">
          <div>
            <h2 className="text-base font-bold text-foreground">
              Kelola kategori
            </h2>
            <p className="text-xs text-muted">
              Tambah atau ubah kategori transaksi kustom
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="flip-btn-gold inline-flex h-9 cursor-pointer items-center gap-2 px-4 text-xs"
          >
            <Plus className="h-4 w-4" />
            Tambah Kategori
          </button>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("expense")}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
              activeTab === "expense"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--surface-muted)] text-[var(--foreground)]"
            }`}
          >
            Pengeluaran
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("income")}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
              activeTab === "income"
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--surface-muted)] text-[var(--foreground)]"
            }`}
          >
            Pemasukan
          </button>
        </div>

        <div className="mt-4 divide-y divide-[var(--border)] rounded-xl border border-[var(--border)]">
          {loading ? (
            <div className="p-4 text-xs text-[var(--muted)]">
              Memuat kategori...
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="p-4 text-xs text-[var(--muted)]">
              Belum ada kategori.
            </div>
          ) : (
            filteredCategories.map((cat) => {
              const Icon = getIconComponent(cat.icon);
              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${cat.color}20`,
                        color: cat.color,
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-medium text-[var(--foreground)]">
                      {cat.name}
                    </span>
                    {cat.isSystem && (
                      <span className="rounded-full bg-[var(--surface-muted)] px-2 py-0.5 text-[10px] font-medium text-[var(--muted)]">
                        Sistem
                      </span>
                    )}
                  </div>

                  {!cat.isSystem && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        aria-label="Edit kategori"
                        className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingCat(cat)}
                        aria-label="Hapus kategori"
                        className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Tampilan */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)]">
          Tampilan
        </h2>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          Pilih tema warna aplikasi yang paling nyaman untukmu.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-3">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTheme(opt.value)}
                className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-xs font-medium transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                <Icon className="h-5 w-5" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Aplikasi (PWA) */}
      <section className="flip-card p-6">
        <div className="flip-divider pb-3">
          <h2 className="text-base font-bold text-foreground">
            Aplikasi (PWA)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Pasang Arta di layar utama HP atau desktop untuk akses cepat
          </p>
        </div>
        <div className="mt-4">
          <PwaInstallButton />
        </div>
      </section>

      {/* Backup Data */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)]">
          Backup Data
        </h2>
        <p className="mt-0.5 text-xs text-[var(--muted)]">
          Unduh salinan data keuanganmu kapan saja.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <a
            href="/api/export?format=csv"
            download
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-2.5 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </a>

          <a
            href="/api/export?format=json"
            download
            className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--background)] px-4 py-2.5 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface-muted)]"
          >
            <FileJson className="h-4 w-4" />
            Backup JSON Lengkap
          </a>
        </div>
      </section>

      {/* Akun */}
      <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--foreground)]">
          Akun
        </h2>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--foreground)]">
              <User className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-[var(--foreground)]">
                {user?.name ?? "Pengguna Arta"}
              </p>
              <p className="text-xs text-[var(--muted)]">
                {user?.email ?? "-"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2 text-sm font-medium text-rose-600 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </section>

      {/* Category Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--foreground)]">
                {editingCat ? "Ubah Kategori" : "Tambah Kategori"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-[var(--muted)] hover:bg-[var(--surface-muted)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--muted)]">
                  Nama Kategori
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Langganan, Investasi"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[var(--muted)]">
                  Ikon
                </label>
                <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto">
                  {CATEGORY_ICON_OPTIONS.map((opt) => {
                    const Icon = getIconComponent(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setFormIcon(opt.value)}
                        className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs ${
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
      {deletingCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl">
            <h2 className="text-lg font-bold text-[var(--foreground)]">
              Hapus Kategori?
            </h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Kategori{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {deletingCat.name}
              </span>{" "}
              akan dihapus.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCat(null)}
                className="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteCategory}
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
