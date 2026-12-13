# Villa Revolution

Platform booking villa berbasis template white-label untuk pemilik villa skala kecil dan menengah. Pemilik villa yang membeli paket template langsung punya halaman booking dengan brand sendiri, dashboard admin, portal check-in untuk pengurus, dan promosi gratis di marketplace Villa Revolution. Tamu bisa cari villa, booking, dan bayar lewat Midtrans (QRIS, Virtual Account, GoPay) tanpa komisi per booking, baik dari web maupun aplikasi Android.

**Final Project IF350-2611-B, Universitas Multimedia Nusantara · Kelompok KonfirmasiPembayaran**

| Nama | NIM | Peran |
| :--- | :---: | :--- |
| Muhammad Fairuuz Bahii Syah | 163219 | Project Manager |
| Jellvin Jomerin | 163460 | UI/UX Designer |
| Matthew Aziel Larumunde | 140296 | Frontend Developer |
| I Made Anggirah Kesa | 163243 | Backend Developer |
| Farras Ghazam Hanel | 163556 | Quality Assurance |

## Tautan

- **Web App (live):** https://villa.dragonsoof.xyz
- **Unduh APK Android (2,89 MB):** https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk
- **Slide presentasi (Canva):** https://canva.link/oj0j7csyzm1awcd
- **Papan Jira (proyek `VR`):** https://dragonfixd.atlassian.net/jira/software/projects/VR/boards/1

## Sekilas Tampilan

**Web App**

| Marketplace | Detail & Kalender | Pembayaran Midtrans | E-Voucher QR |
| :---: | :---: | :---: | :---: |
| <img src="captures/web/01_web_marketplace_hero.png" alt="Marketplace" width="200" /> | <img src="captures/web/04_web_villa_detail_calendar.png" alt="Detail villa" width="200" /> | <img src="captures/web/04b_web_midtrans_checkout.png" alt="Checkout Midtrans" width="200" /> | <img src="captures/web/07_web_evoucher_qr.png" alt="E-voucher" width="200" /> |

| Dashboard Admin Mitra | Kustomisasi Template | Check-in Pengurus | Keuangan Super Admin |
| :---: | :---: | :---: | :---: |
| <img src="captures/web/09_web_partner_admin_overview.png" alt="Dashboard admin" width="200" /> | <img src="captures/web/10_web_partner_admin_template.png" alt="Template" width="200" /> | <img src="captures/web/11_web_staff_checkin.png" alt="Check-in" width="200" /> | <img src="captures/web/13_web_superadmin_finance.png" alt="Super admin" width="200" /> |

**Aplikasi Android**

| Beranda | Detail Villa | Mode Menginap | Portal Pengurus |
| :---: | :---: | :---: | :---: |
| <img src="captures/apk/apk_v21_home.png" alt="Beranda" width="170" /> | <img src="captures/apk/apk_v21_detail.png" alt="Detail" width="170" /> | <img src="captures/apk/apk_v21_instay.png" alt="Mode Menginap" width="170" /> | <img src="captures/apk/apk_v21_staff_only.png" alt="Pengurus" width="170" /> |

## Gambaran Fitur

Ada empat peran, dan semuanya memakai REST API yang sama:

- **Tamu**: cari villa di marketplace dengan filter kota, harga, kapasitas, dan fasilitas, lalu cek kalender ketersediaan dan booking. Tanggal dikunci 15 menit selama checkout supaya tidak ada double booking. Pembayaran lewat Midtrans (QRIS, VA, atau GoPay). Setelah lunas, tamu menerima e-voucher QR sekali pakai, bisa memberi ulasan setelah menginap, dan bisa masuk Mode Menginap dengan kode 6 karakter (info Wi-Fi, pesan makanan, panggil office boy).
- **Admin Mitra**: kelola unit villa (villa yang masih punya booking aktif tidak bisa dihapus), pantau pendapatan dan okupansi, ekspor laporan CSV, proses permintaan Mode Menginap, dan ubah brand template (nama, monogram, warna, metode bayar) tanpa mengubah kode.
- **Pengurus**: verifikasi check-in dengan scan atau cari kode booking, wajib mencocokkan KTP, lalu catat check-out. Kode yang sudah dipakai ditolak.
- **Super Admin**: kelola semua mitra, nyalakan atau matikan promosi gratis di marketplace, lihat penjualan paket template, dan pantau model balik modal.

Sisi backend menangani:

- Password di-hash dengan `scrypt` + salt, dan sesi disimpan di cookie `HttpOnly`.
- Pembatasan akses per peran (RBAC): akses ke halaman peran lain ditolak `HTTP 403`.
- Integrasi **Midtrans Core API v2** (`/v2/charge` dan `/v2/{order_id}/status`).
- Webhook diverifikasi dengan **SHA-512**. Status Lunas hanya berubah lewat callback resmi, dan upload bukti transfer manual ditolak.
- Booking yang tidak dibayar dibatalkan otomatis, lalu tanggalnya dilepas lagi.

## Struktur Repo

```text
villa-revolution/
├── backend/          # REST API Node.js 22 tanpa framework (node:http + node:sqlite WAL, 10 tabel, 35 endpoint)
│   └── src/          # server.mjs, routes.mjs, auth.mjs, db.mjs (skema + data demo), midtrans.mjs
├── web/public/       # Web app multi-peran (HTML, CSS, JS murni), 15 foto villa, 110 ikon PNG, APK untuk diunduh
├── android-app/      # Aplikasi Android (Kotlin, Gradle, SDK 37) yang membungkus web app + navigasi native
├── scripts/          # Tes UAT otomatis, audit tampilan, model keuangan, generator laporan & slide, skrip deploy
├── docs/             # Arsitektur, hasil UAT & audit (JSON), ringkasan keuangan, checklist Jira
├── captures/         # Tangkapan layar web, APK, Jira, dan grafik keuangan
├── deliverables/     # Berkas yang dikumpulkan: laporan, slide, model keuangan, APK
├── deploy/           # Contoh layanan systemd dan konfigurasi Nginx
└── DEPLOY.md         # Panduan deploy ke VPS + HTTPS
```

## Cara Menjalankan di Lokal

Butuh **Node.js 22.13 atau lebih baru** (memakai modul bawaan `node:sqlite`, jadi tidak perlu install database).

```bash
cd backend
npm install
npm start
```

Buka http://127.0.0.1:4100. Web app dan API berjalan di server yang sama. Database `backend/data/villa.db` dibuat otomatis dan langsung terisi data demo (6 mitra, 8 villa).

Tanpa kunci Midtrans, pembayaran berjalan di mode `sandbox_preview` (simulasi). Untuk mencoba Midtrans Sandbox sungguhan, salin template konfigurasi lalu isi kuncinya:

```bash
cp env.example .env
```

### Akun demo

| Peran | Email | Password |
| :--- | :--- | :--- |
| Tamu | `rina.tamu@villarevolution.id` | `Tamu1234!` |
| Admin Mitra (Lembayung Hill) | `admin@lembayunghill.id` | `Admin1234!` |
| Pengurus Check-in | `pengurus@lembayunghill.id` | `Staff1234!` |
| Super Admin | `superadmin@villarevolution.id` | `Super1234!` |

Kode demo Mode Menginap: `LHV7K2` · kode check-in e-voucher: `LMB-26X7-Q4K9`.

### Tes otomatis (UAT)

Dengan server tetap menyala, jalankan dari folder utama repo:

```bash
node scripts/test_backend_uat.mjs
```

Ada 18 skenario: login, RBAC, booking, double booking, webhook SHA-512, kedaluwarsa, check-in, ulasan, Mode Menginap, sampai pembelian template. Hasilnya disimpan ke `docs/backend_uat_results.json`. Untuk menguji server lain, set `VR_TEST_BASE`, misalnya `VR_TEST_BASE=https://villa.dragonsoof.xyz`.

### Build aplikasi Android

Butuh JDK 21 dan Android SDK 37.

```bash
cd android-app
./gradlew assembleDebug
```

APK hasilnya ada di `android-app/app/build/outputs/apk/debug/`. Aplikasi ini membuka https://villa.dragonsoof.xyz. Untuk mengarah ke server lain, ubah URL di `MainActivity.kt`.

## Perintah yang Sering Dipakai

| Folder | Perintah | Keterangan |
| :--- | :--- | :--- |
| `backend/` | `npm start` | Menjalankan API + web app di port 4100 |
| `backend/` | `npm audit --omit=dev` | Cek celah keamanan dependency |
| *(root)* | `node scripts/test_backend_uat.mjs` | Menjalankan 18 skenario UAT ke server |
| `android-app/` | `./gradlew assembleDebug` | Build APK Android |
| *(root)* | `python scripts/build_financial_model.py` | Membuat ulang model keuangan, Excel, dan grafik (butuh `openpyxl` + `matplotlib`) |

## Deploy & Keamanan

- Cara deploy ke VPS (layanan systemd, Nginx, HTTPS Let's Encrypt, webhook Midtrans) ada di [`DEPLOY.md`](./DEPLOY.md).
- Kunci Midtrans hanya disimpan di file `.env` di server (izin `600`). File `.env`, database SQLite, `node_modules`, dan hasil build Android masuk `.gitignore` supaya tidak ikut ter-commit.
- Setiap push ke `main` otomatis dicek lewat [`.github/workflows/ci.yml`](./.github/workflows/ci.yml): scan secret dengan Gitleaks, `npm audit`, cek sintaks, lalu menyalakan server dan menjalankan 18 skenario UAT.

## Lisensi

Proyek ini memakai lisensi [MIT](./LICENSE).
