# Arta — Tracking Keuangan Pribadi

Arta adalah aplikasi pencatat keuangan pribadi berbahasa Indonesia yang cepat, ringan, dan mendukung mode gelap serta instalasi PWA.

## Fitur Utama

- **Catat Cepat (Quick Input)**: Tulis transaksi seperti `kopi 25rb gopay`, `+gaji 8jt bca`, atau `tf 500rb bca ke cash` dan sistem otomatis mengenali nominal, tipe, dompet, serta kategori.
- **Multi-Dompet & Transfer**: Kelola Tunai, Rekening Bank, dan E-Wallet dengan perhitungan saldo real-time.
- **Rekonsiliasi Saldo**: Cocokkan saldo aktual dompet; selisih kurang otomatis tercatat sebagai kategori *Lupa Dicatat*.
- **Anggaran Bulanan**: Tetapkan batas anggaran per kategori dan pantau sisa aman harian.
- **Laporan & Grafik**: Ringkasan arus kas, grafik donat kategori pengeluaran, dan tren harian dengan filter periode fleksibel (termasuk *Sejak Gajian Terakhir*).
- **PWA & Dark Mode**: Nyaman digunakan di ponsel maupun desktop.

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   bun install
   ```
2. Dorong skema database ke SQLite lokal:
   ```bash
   bun run db:push
   ```
3. Jalankan server pengembangan:
   ```bash
   bun run dev
   ```
4. Jalankan pengujian unit dan integrasi:
   ```bash
   bun run test
   ```

## Deploy ke Vercel + Turso

1. **Buat Database Turso**:
   - Instal Turso CLI dan login: `turso auth login`
   - Buat database baru: `turso db create arta-db`
   - Ambil URL database: `turso db show arta-db --url`
   - Buat token autentikasi: `turso db tokens create arta-db`
2. **Dorong Skema ke Turso**:
   - Atur `TURSO_DATABASE_URL` dan `TURSO_AUTH_TOKEN` di `.env` atau shell, lalu jalankan:
     ```bash
     bun run db:push
     ```
3. **Deploy ke Vercel**:
   - Hubungkan repositori ke proyek Vercel baru.
   - Tambahkan Environment Variables di Vercel:
     - `TURSO_DATABASE_URL`
     - `TURSO_AUTH_TOKEN`
   - Klik **Deploy**.
