"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (password.length < 6) {
      setError("Kata sandi minimal 6 karakter");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        setError(data.error ?? "Gagal mendaftar, periksa kembali data");
        setLoading(false);
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Terjadi kesalahan jaringan, coba lagi");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="flip-card w-full max-w-md space-y-6 border-t-4 border-t-primary p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-3 flex h-14 w-28 items-center justify-center">
            <span className="absolute h-11 w-8 -translate-x-5 -rotate-18 rounded-lg border-2 border-[#123332]/20 bg-coral" />
            <span className="absolute h-11 w-8 translate-x-5 rotate-18 rounded-lg border-2 border-[#123332]/20 bg-sky" />
            <span className="absolute h-11 w-8 -rotate-6 rounded-lg border-2 border-[#123332]/20 bg-gold" />
            <span className="relative -rotate-2 rounded-xl border-2 border-[#123332] bg-cream px-4 py-1.5 text-lg font-extrabold tracking-wider text-primary-dark shadow-[var(--shadow-card)]">
              ARTA
            </span>
          </div>
          <span className="rounded-full border-2 border-border bg-cream px-3 py-0.5 text-[11px] font-bold tracking-wider text-primary-dark">
            BUKU KAS PRIBADI
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
            Buat akun baru
          </h1>
          <p className="mt-1 text-sm text-muted">
            Mulai catat arus kas harian dengan dompet dan kategori bawaan
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-xl border-2 border-coral/40 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark dark:text-coral-light"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="name"
              className="block text-sm font-semibold text-foreground"
            >
              Nama
            </label>
            <input
              id="name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama lengkap"
              className="flip-input h-11 w-full px-3.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="block text-sm font-semibold text-foreground"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className="flip-input h-11 w-full px-3.5 text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="block text-sm font-semibold text-foreground"
            >
              Kata sandi
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="flip-input h-11 w-full px-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flip-btn-gold flex h-11 w-full cursor-pointer items-center justify-center gap-2 px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin stroke-[2]" />
                Membuat akun
              </>
            ) : (
              "Daftar"
            )}
          </button>
        </form>

        <p className="text-center text-sm text-muted">
          Sudah punya akun?{" "}
          <Link
            href="/login"
            className="cursor-pointer font-semibold text-primary-dark hover:underline dark:text-primary"
          >
            Masuk
          </Link>
        </p>
      </div>
    </main>
  );
}
