# Arta — Handoff

Konteks lanjutan dari percakapan sebelumnya: [Arta v1–v2 Development](conversation://4315fc14-65ca-48b4-b8ba-05a721a482e4)

## Project & Stack
Arta: Personal Finance Tracker PWA, mobile-first, Bahasa Indonesia.
Next.js `16.5.0` (App Router, `cacheComponents: true`, `partialPrefetching: true`), React 19.3, TypeScript, Tailwind CSS 4.3.3 (`@tailwindcss/turbopack`), Drizzle ORM + `@libsql/client` (`./local.db` dev, Turso prod), Zod v4, Vitest v5, Bun 1.4.5.

## Git & Branch State
- `main` (`edb5b2c`, sinkron dengan `origin/main`): Arta v1 + desain Flip7 + logo/ikon PWA + popup install.
- `feat/v1.5-v2-quick-entry-recurring` (dipush ke `origin`): Fase 1, Fase 2, `<RupiahInput />`, fix service worker dev, rapikan modal dompet, `allowedDevOrigins: ['192.168.110.*']`.
- **Sebelum merge ke `main` / deploy Vercel**: push skema tabel `recurring_bills` ke Turso produksi (`npx drizzle-kit push` dengan `DATABASE_URL` + `DATABASE_AUTH_TOKEN` prod), baru merge branch ke `main` dan push.

## Fitur Selesai di `feat/v1.5-v2-quick-entry-recurring`
- **Fase 1 (v1.5 Quick-Entry)**: parsing tanggal relatif (`kemarin`, `kmrn`, `N hari lalu`, `tgl N`) di `src/lib/quick-parser.ts`; `Simpan & Lagi`, auto-focus desktop, gaya Flip7 di `src/components/quick-entry-modal.tsx`; tombol `Catat lagi` di `/transactions`.
- **Fase 2 (v2 Tagihan Rutin)**: tabel `recurring_bills` (`src/db/schema.ts`), logika jatuh tempo (`src/lib/recurring.ts`), query (`src/lib/queries.ts`), API `/api/recurring`, `/api/recurring/[id]`, `/pay`, `/skip`, ikut di export JSON, halaman `/recurring` (Catat bayar dengan nominal bisa diedit, Lewati), `PlanNavTabs` Budget | Tagihan rutin, link sidebar, kartu tagihan jatuh tempo di Dashboard.
- **Input Rupiah seragam**: `formatThousandsInput` & `parseRupiahInput` (`src/lib/format.ts`, ada test) + komponen `<RupiahInput />` (`src/components/rupiah-input.tsx`) dipakai di 7 input nominal (quick-entry, edit transaksi, budget, dompet saldo awal & penyesuaian dengan `allowNegative`, tagihan bayar & tambah/ubah).
- **PWA dev fix**: `src/components/pwa-register.tsx` unregister SW & hapus cache `arta-shell-*` saat development; `public/sw.js` cache `arta-shell-v2`, tidak cache `/_next/static/` di localhost; `next.config.ts` menambah `allowedDevOrigins`.

## Roadmap Berikutnya
- **v2.5 (Analitik & Polish)**: burn rate ("rata-rata Rp X/hari · saldo cukup ±Y hari"), isi hari Rp 0 di grafik tren, detektor transaksi kecil, subtotal hasil filter di `/transactions`, link riwayat per dompet + "Catat di dompet ini", rapikan modal lama ke gaya Flip7.
- **v3.0 (Ketahanan & Tujuan)**: offline queue PWA (IndexedDB), Target Tabungan, Talangan/Utang-Piutang, Import/Restore JSON, ubah nama/ganti kata sandi di `/settings`.

## Guardrails
- Next.js 16.5.0: jangan pakai `export const dynamic = 'force-dynamic'`; panggil `await connection()` dari `"next/server"` sebelum `try/catch` di `GET` API dinamis; jangan panggil `new Date()` / `Date.now()` di render client atau initializer `useState` (isi di `useEffect` + `startTransition`); `src/proxy.ts` menggantikan `middleware.ts`.
- UI: palet Flip7 (teal `#2BA8A2`, gold `#FFD23F`, coral `#EF6C4A`, cream `#FFF8E7`, sky `#5DADE2`), `font-mono tabular-nums` untuk nominal, `cursor: pointer` di semua kontrol interaktif, tanpa banner "Belum ada pemasukan tercatat...". Jangan ubah `AGENTS.md`.
- Verifikasi: `npx vitest run && npx next typegen && npx tsc --noEmit && npx eslint` (sandbox) + `npx next build` (butuh jaringan untuk Google Fonts). Baseline: 7 file / 30 test lulus.
- Git write dan push butuh `BypassSandbox: true`.
