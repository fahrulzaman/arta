"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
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
import { ActionMenu } from "@/components/action-menu";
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
  { value: "system", label: "Ikuti sistem", icon: Monitor },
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
  const [categoriesOpen, setCategoriesOpen] = useState(false);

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
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Pengaturan
        </h1>
        <p className="mt-1 text-sm text-muted">
          Kategori, tampilan, cadangan data, dan akun
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light">
          {error}
        </div>
      )}

      {/* 1. Akun */}
      <section className="flip-card p-6">
        <div className="flip-divider mb-4 pb-3">
          <h2 className="text-base font-semibold text-foreground">Akun</h2>
          <p className="text-xs text-muted">Masuk sebagai pengguna berikut</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-surface-muted text-foreground">
              <User className="h-4 w-4 stroke-[1.5]" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">
                {user?.name ?? "Pengguna Arta"}
              </p>
              <p className="text-xs text-muted">{user?.email ?? "-"}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-[10px] border border-coral/35 bg-coral/10 px-4 text-sm font-medium text-coral-dark transition-colors hover:bg-coral/15 disabled:cursor-not-allowed disabled:opacity-50 dark:text-coral-light"
          >
            <LogOut className="h-4 w-4 stroke-[1.5]" />
            Keluar
          </button>
        </div>
      </section>

      {/* 2. Tampilan */}
      <section className="flip-card p-6">
        <div className="flip-divider mb-4 pb-3">
          <h2 className="text-base font-semibold text-foreground">Tampilan</h2>
          <p className="text-xs text-muted">Pilih tema tampilan aplikasi</p>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {THEME_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = theme === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTheme(opt.value)}
                className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border p-4 text-xs font-medium transition-colors ${
                  active
                    ? "border-primary bg-primary-bg text-primary-dark dark:text-primary"
                    : "border-border bg-surface text-foreground hover:bg-surface-muted"
                }`}
              >
                <Icon className="h-4 w-4 stroke-[1.5]" />
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Kategori (accordion, tertutup default) */}
      <section className="flip-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setCategoriesOpen((prev) => !prev)}
            aria-expanded={categoriesOpen}
            className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
          >
            <ChevronDown
              className={`h-4 w-4 shrink-0 stroke-[1.5] text-muted transition-transform ${
                categoriesOpen ? "rotate-180" : ""
              }`}
            />
            <span>
              <span className="block text-base font-semibold text-foreground">
                Kategori
              </span>
              <span className="block text-xs text-muted">
                {categories.length > 0
                  ? `${categories.length} kategori transaksi`
                  : "Tambah atau ubah kategori transaksi kustom"}
              </span>
            </span>
          </button>

          {categoriesOpen ? (
            <button
              type="button"
              onClick={openAddModal}
              className="flip-btn-gold inline-flex h-9 cursor-pointer items-center gap-2 px-4 text-xs"
            >
              <Plus className="h-4 w-4 stroke-[1.5]" />
              Tambah kategori
            </button>
          ) : null}
        </div>

        {categoriesOpen ? (
          <div className="mt-4">
            <div className="flex gap-2">
              {(
                [
                  { value: "expense", label: "Pengeluaran" },
                  { value: "income", label: "Pemasukan" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setActiveTab(tab.value)}
                  className={`h-9 cursor-pointer rounded-lg px-4 text-xs font-medium transition-colors ${
                    activeTab === tab.value
                      ? "bg-primary-dark text-white dark:bg-primary dark:text-[#0e1c1c]"
                      : "border border-border bg-surface text-foreground-secondary hover:bg-primary-bg"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-4 divide-y divide-border rounded-xl border border-border">
              {loading ? (
                <div className="p-4 text-xs text-muted">Memuat kategori</div>
              ) : filteredCategories.length === 0 ? (
                <div className="p-4 text-xs text-muted">Belum ada kategori</div>
              ) : (
                filteredCategories.map((cat) => {
                  const Icon = getIconComponent(cat.icon);
                  return (
                    <div
                      key={cat.id}
                      className="flex h-14 items-center justify-between gap-3 px-4"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                          <Icon
                            className="h-4 w-4 stroke-[1.5]"
                            style={{ color: cat.color }}
                          />
                        </div>
                        <span className="truncate text-sm font-medium text-foreground">
                          {cat.name}
                        </span>
                        {cat.isSystem && (
                          <span className="rounded-md bg-surface-muted px-2 py-0.5 text-xs font-medium text-muted">
                            Sistem
                          </span>
                        )}
                      </div>

                      {!cat.isSystem && (
                        <ActionMenu
                          label={`Aksi kategori ${cat.name}`}
                          items={[
                            {
                              label: "Ubah",
                              icon: Pencil,
                              onSelect: () => openEditModal(cat),
                            },
                            {
                              label: "Hapus",
                              icon: Trash2,
                              danger: true,
                              onSelect: () => setDeletingCat(cat),
                            },
                          ]}
                        />
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        ) : null}
      </section>

      {/* 4. Data & aplikasi */}
      <section className="flip-card p-6">
        <div className="flip-divider mb-4 pb-3">
          <h2 className="text-base font-semibold text-foreground">
            Data &amp; aplikasi
          </h2>
          <p className="text-xs text-muted">
            Ekspor data keuangan atau pasang Arta di layar utama
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href="/api/export?format=csv"
            download
            className="flip-btn-secondary inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm"
          >
            <Download className="h-4 w-4 stroke-[1.5]" />
            Ekspor CSV
          </a>
          <a
            href="/api/export?format=json"
            download
            className="flip-btn-secondary inline-flex h-10 cursor-pointer items-center gap-2 px-4 text-sm"
          >
            <FileJson className="h-4 w-4 stroke-[1.5]" />
            Cadangan JSON lengkap
          </a>
        </div>

        <div className="my-4 border-t border-dashed border-border" />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-foreground">
              Pasang aplikasi
            </p>
            <p className="text-xs text-muted">
              Akses cepat dari layar utama HP atau desktop
            </p>
          </div>
          <PwaInstallButton />
        </div>
      </section>

      {/* Category modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="flip-modal w-full max-w-md p-6">
            <div className="flip-divider mb-4 flex items-center justify-between pb-3">
              <h2 className="text-lg font-semibold text-foreground">
                {editingCat ? "Ubah kategori" : "Tambah kategori"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
                  Nama kategori
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Contoh: Langganan, Investasi"
                  className="flip-input h-10 w-full px-3 text-sm"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-foreground-secondary">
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
                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                          formIcon === opt.value
                            ? "border-primary bg-primary-bg text-primary-dark dark:text-primary"
                            : "border-border text-foreground hover:bg-surface-muted"
                        }`}
                      >
                        <Icon
                          className="h-4 w-4 stroke-[1.5]"
                          style={
                            formIcon === opt.value
                              ? { color: formColor }
                              : undefined
                          }
                        />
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
                      className={`h-7 w-7 cursor-pointer rounded-full border ${
                        formColor === c
                          ? "border-transparent ring-2 ring-foreground ring-offset-2 ring-offset-surface"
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
                  className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flip-btn-gold h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Menyimpan" : "Simpan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {deletingCat && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletingCat(null);
          }}
        >
          <div className="flip-modal w-full max-w-sm p-6">
            <div className="flip-divider mb-4 flex items-center justify-between pb-3">
              <h2 className="text-lg font-semibold text-foreground">
                Hapus kategori?
              </h2>
              <button
                type="button"
                onClick={() => setDeletingCat(null)}
                aria-label="Tutup"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-surface-muted hover:text-foreground"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>
            <p className="text-sm text-muted">
              Kategori{" "}
              <span className="font-medium text-foreground">
                {deletingCat.name}
              </span>{" "}
              akan dihapus
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingCat(null)}
                className="flip-btn-secondary h-10 cursor-pointer px-4 text-sm disabled:cursor-not-allowed disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteCategory}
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
