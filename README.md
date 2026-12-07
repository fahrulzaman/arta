# Arta — Tracking Keuangan Pribadi

Arta adalah aplikasi pencatat keuangan pribadi (PWA) berbahasa Indonesia yang dirancang untuk mencatat pengeluaran dalam hitungan detik dan langsung melihat ke mana uang pergi — termasuk selisih yang lupa dicatat.

## Fitur Utama

- **Quick-Entry 3-Tap & Input Cepat Lokal**: Ketik transaksi natural seperti `kopi 25rb e-wallet`, `+gaji 8jt bank`, atau `tf 500rb bank ke tunai` (tanpa API eksternal) atau gunakan form 3-tap dengan tombol nominal cepat dan shortcut keyboard `N`.
- **Multi-Dompet & Rekonsiliasi Saldo**: Kelola `Tunai`, `Rekening Bank`, dan `E-Wallet` dengan saldo real-time. Fitur **Sesuaikan Saldo** otomatis mencatat selisih kurang ke kategori sistem *Penyesuaian / Lupa Dicatat*.
- **Dashboard Ringkasan & Periode Fleksibel**: Pantau total saldo, pemasukan, pengeluaran, arus kas bersih, tren pengeluaran harian, breakdown per kategori, top 5 pengeluaran, dan peringatan budget kritis dengan filter periode *Bulan ini*, *Sejak pemasukan terakhir*, *30 hari*, *7 hari*, *Bulan lalu*, dan *Custom*.
- **Budget Bulanan per Kategori**: Atur batas anggaran per kategori dengan progress bar status warna, perhitungan sisa aman harian, dan fitur *Salin dari bulan lalu*.
- **Riwayat Transaksi & Ekspor Data**: Pencarian, filter lengkap, pengelompokan harian, serta ekspor **CSV** dan backup **JSON**.
- **Multi-User & PWA**: Autentikasi Email + Kata Sandi dengan isolasi data per akun, dukungan instalasi PWA di HP/desktop, serta mode Terang & Gelap.

## Daftar Halaman

| Path | Halaman |
| :--- | :--- |
| `/` | Ringkasan / Dashboard |
| `/transactions` | Riwayat transaksi & ekspor CSV |
| `/budgets` | Budget bulanan per kategori |
| `/wallets` | Dompet, transfer & sesuaikan saldo |
| `/settings` | Kategori kustom, tema, backup & akun |
| `/login` | Masuk akun |
| `/register` | Daftar akun baru |

## Tech Stack

- **Framework**: Next.js 16.5 (App Router), React 19, TypeScript
- **Styling**: Tailwind CSS v4, Lucide Icons
- **Database**: Drizzle ORM + `@libsql/client` (SQLite lokal saat dev, Turso saat production)
- **Validasi & Testing**: Zod v4, Vitest, Bun

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   bun install
   ```
2. Salin konfigurasi environment:
   ```bash
   cp .env.example .env.local
   ```
3. Dorong skema database ke SQLite lokal (`./local.db`):
   ```bash
   bun run db:push
   ```
4. Jalankan server pengembangan:
   ```bash
   bun run dev
   ```
5. Jalankan pengujian dan build:
   ```bash
   bun run test
   bun run build
   ```

## Deploy ke Vercel + Turso

1. **Buat Database Turso**:
   - Instal Turso CLI dan login: `turso auth login`
   - Buat database baru: `turso db create arta-db`
   - Ambil URL database: `turso db show arta-db --url`
   - Buat token autentikasi: `turso db tokens create arta-db`
2. **Dorong Skema ke Turso**:
   - Atur `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN`, lalu jalankan:
     ```bash
     bun run db:push
     ```
3. **Deploy ke Vercel**:
   - Hubungkan repositori ke proyek Vercel baru.
   - Tambahkan Environment Variables di Vercel:
     - `TURSO_DATABASE_URL`
     - `TURSO_AUTH_TOKEN`
   - Klik **Deploy**.
