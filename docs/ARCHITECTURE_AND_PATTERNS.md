# Villa Revolution - Master Architecture, Design System, and Anti-AI Patterns

Dokumen ini menjadi acuan teknis tunggal (single source of truth) untuk proyek akhir **IF350-2611-B** kelompok **KonfirmasiPembayaran**: **Villa Revolution** (Platform SaaS Template Booking Villa + Marketplace Promosi Gratis + Aplikasi Android APK + Web App + Integrasi Midtrans Sandbox).

---

## 1. Konsep Produk & Model Bisnis Terpadu

Villa Revolution memadukan dua kebutuhan utama pemilik villa skala kecil dan menengah di Indonesia:

1. **White-Label Template & Dashboard Admin (B2B SaaS):**
   - Pemilik villa (mitra/klien) membeli salah satu paket template (**Starter**, **Pro**, atau **Resort**) melalui pembayaran **Midtrans Sandbox**.
   - Setiap mitra langsung mendapatkan halaman katalog/booking berbrand sendiri (`/v/<slug>`) dengan pengaturan warna utama, logo, profil villa, metode bayar, kanal notifikasi, dan menu layanan menginap (*In-Stay*) tanpa mengubah kode program.
   - Setiap mitra memperoleh **Dashboard Admin Mitra** (kelola unit villa CRUD, pantau jadwal booking & pendapatan, kelola permintaan *In-Stay*, export laporan CSV) serta **Mode Pengurus Check-in** untuk verifikasi QR dan KTP.
2. **Marketplace Promosi Gratis di Aplikasi Villa Revolution (B2B2C):**
   - Setiap villa milik klien yang aktif otomatis tampil dan dipromosikan secara gratis di katalog utama **Web App (`https://villa.dragonsoof.xyz`)** dan **Aplikasi Android (`VillaRevolution.apk`)**.
   - Tamu dapat membandingkan villa dari berbagai kota (Kota Batu, Ubud, Canggu, Lembang, Puncak, Yogyakarta), menyaring berdasarkan harga, kapasitas, kota, dan fasilitas, mengecek kalender ketersediaan real-time (kunci sementara 15 menit anti *double booking*), membayar via **Midtrans Sandbox**, menerima e-voucher dengan kode unik dan QR PNG, serta mengakses **Mode Menginap (In-Stay)** selama masa tinggal.
   - **Super Admin (Pengelola Platform)** memantau seluruh mitra villa, transaksi pembelian paket template, status promosi marketplace, performa okupansi lintas mitra, serta metrik keuangan dan *payback period*.

---

## 2. Aturan Desain Anti-AI (Wajib Lolos Audit Otomatis & Visual)

Terinspirasi dari kualitas eksekusi terstruktur dan *motion* editorial yang tenang (seperti estetika katalog modern berbasis foto nyata dan tipografi tegas, dengan identitas visual 100% orisinal khusus perhotelan tropis Villa Revolution):

1. **NOL SVG (`ZERO <svg>` dan `ZERO .svg`):**
   - Dilarang keras menaruh tag `<svg>` inline, data URI `image/svg+xml`, atau file `.svg` di HTML, CSS, JS, Android XML vector (`<vector>`), PPTX, maupun Progress Report.
   - Seluruh ikon UI menggunakan **ikon raster PNG tajam** (dibangkitkan secara presisi lewat script Python Pillow 64x64 anti-aliased) dan **tipografi/monogram bersih**.
   - Seluruh QR code menggunakan **PNG asli** (dari server / Midtrans / generator PNG).
   - Seluruh grafik keuangan dan diagram menggunakan **PNG 300 DPI** (matplotlib editorial) dan fotografi villa resolusi tinggi asli.
2. **NOL EMOJI (`ZERO Emoji Unicode`):**
   - Dilarang keras memakai karakter emoji di seluruh UI web, UI Android APK, slide presentasi, laporan, maupun pesan toast/notifikasi.
3. **Palet Warna Editorial Perhotelan Tropis (100% Orisinal):**
   - Latar kanvas hangat: Limestone Ivory `#F7F4EE`
   - Permukaan kartu: Pure Warm White `#FFFFFF`
   - Permukaan sekunder: Sand Tint `#EFEAE0`
   - Garis tepi halus (hairline): `#DFD9CE`
   - Teks utama: Espresso Charcoal `#1C1917`
   - Teks sekunder: Warm Slate `#57534E`
   - Warna utama brand platform: Botanical Forest `#1B4332` (hover `#143326`, tint `#E9F2EE`)
   - Aksen hangat: Terracotta Ochre `#B45309` (tint `#FEF3E6`)
   - Status fungsional: Sukses `#15803D`, Peringatan `#B45309`, Gagal `#B91C1C`
   - Tidak menggunakan gradien neon ungu-biru, glow generik, atau kartu 3 kolom ikon melayang khas AI.
4. **Tipografi & Hierarki:**
   - Judul editorial: `Fraunces` / `Playfair Display` (fallback `Georgia, serif`) dengan letter-spacing ketat `-0.025em`.
   - Teks antarmuka: `Plus Jakarta Sans` (fallback `Segoe UI, sans-serif`).
   - Angka finansial, Rupiah, tanggal, dan kode booking: `IBM Plex Mono` (`font-variant-numeric: tabular-nums`) agar kolom angka selalu rata sempurna.
5. **Motion Editorial Terkendali:**
   - Scroll reveal terukur (`[data-reveal]` 4 arah dengan `cubic-bezier(0.22, 1, 0.36, 1)`), transisi hover foto halus (`scale(1.035)` dalam `380ms`), pita destinasi berjalan (*ticker*) yang berhenti saat di-hover, transisi tab & drawer halus, dan pembaruan warna template secara real-time.

---

## 3. Arsitektur Teknis Full-Stack & Basis Data

### 3.1 Stack Produksi (`panel2` -> `https://villa.dragonsoof.xyz`)
- **Backend API:** Node.js 22 (`server.mjs` modular) berjalan sebagai service `systemd` (`villa-revolution.service`) di `127.0.0.1:4100`, di-reverse-proxy oleh Nginx HTTPS (`villa.dragonsoof.xyz`).
- **Database Relasional:** SQLite WAL (`node:sqlite` bawaan Node 22, file `/srv/villa-revolution/data/villa.db`) dengan 10 tabel ternormalisasi (`users`, `sessions`, `partners`, `villas`, `bookings`, `template_orders`, `in_stay_services`, `in_stay_menus`, `in_stay_requests`, `reviews`, `payment_callbacks`).
- **Keamanan (NFR-01 & NFR-05):**
  - Password di-hash menggunakan `crypto.scryptSync` + salt acak per pengguna.
  - Sesi autentikasi memakai token acak 32-byte disimpan di database + HTTP-only cookie (`SameSite=Lax; Secure`) dan Bearer token untuk aplikasi Android APK.
  - Pembatasan akses berbasis peran (*RBAC*): `guest`, `partner_admin`, `staff`, dan `super_admin`.
  - Status pembayaran booking maupun pembelian paket template hanya berubah menjadi `PAID`/`Lunas` melalui verifikasi callback resmi Midtrans (`SHA-512` signature) atau endpoint verifikasi sandbox server-side, bukan upload bukti manual.

### 3.2 Integrasi Midtrans Sandbox
- Konfigurasi diambil dari `/srv/villa-revolution/.env` (`MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false`).
- Mendukung 2 alur transaksi nyata:
  1. **Pembayaran Booking Villa (Tamu):** Membuat transaksi Snap Sandbox (`POST https://app.sandbox.midtrans.com/snap/v1/transactions`) dengan metode aktif sesuai pengaturan mitra (QRIS bawaan, VA BCA/BNI/BRI, GoPay), lengkap dengan kunci tanggal 15 menit dan webhook `POST /api/payments/midtrans/webhook`.
  2. **Pembelian Paket Template Villa Revolution (Mitra/Klien Baru):** Membuat transaksi Snap Sandbox untuk paket Starter/Pro/Resort. Begitu terkonfirmasi lunas, akun mitra + storefront brand + listing marketplace otomatis aktif!
- Apabila kredensial `.env` belum diisi oleh pemilik proyek, backend tetap melayani mode `sandbox_preview` yang mensimulasikan payload callback SHA-512 identik Midtrans agar seluruh alur bisa diuji, dan langsung beralih otomatis ke **Midtrans Sandbox Live Snap** begitu Server Key & Client Key dimasukkan.

### 3.3 Aplikasi Android APK (`C:\villa-revolution\android-app`)
- Proyek Kotlin Android Gradle asli (`minSdk 24`, `targetSdk 34`, `compileSdk 34`), dikompilasi lokal menggunakan JDK 21 + Android SDK menjadi `VillaRevolution.apk`.
- Menggunakan arsitektur **Hybrid Native Shell + Web App Terintegrasi**:
  - Layar splash native dengan foto villa PNG asli (tanpa vector XML/SVG).
  - Navigasi bawah native Android (`Jelajah`, `Pesanan`, `Menginap`, `Akun`) yang berkomunikasi mulus dengan aplikasi web `https://villa.dragonsoof.xyz?client=android`.
  - Penanganan native untuk izin kamera (scan QR pengurus), unduh e-voucher PDF, pull-to-refresh, penanganan koneksi offline, dan pembukaan checkout Midtrans Snap di dalam aplikasi.
  - File APK final di-hosting langsung di `https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk` agar dapat dipasang langsung saat demonstrasi.

---

## 4. Rencana Pembuktian & Artefak Submission (Part A & Part B)

Sesuai rubrik **Final Project Presentation and Submission** (batas waktu: Senin, 14 Desember 2026 pukul 00:00 WIB):

1. **Bukti Tangkapan Layar Lengkap (`C:\villa-revolution\captures\`):**
   - Seluruh halaman Web App (Desktop 1440px & Mobile 390px): Marketplace, Filter, Detail Villa, Kalender Booking, Checkout Midtrans, E-Voucher, Mode Menginap, Login/Register, Pendaftaran Mitra & Beli Template, Dashboard Partner Admin, Kustomisasi Template Live, Scanner Check-in Pengurus, Dashboard Super Admin.
   - Seluruh layar Aplikasi Android APK & bukti proses kompilasi Gradle APK.
   - Seluruh grafik analisis keuangan & balik modal (300 DPI PNG).
   - Bukti hasil audit otomatis anti-AI-slop & uji fungsional API/UAT.
   - Bukti papan Jira yang sudah diperbarui (setelah login user).
2. **Paket Submission ZIP (`KonfirmasiPembayaran_FinalSubmission.zip`):**
   - `ProgressReport.pdf` (plus `.docx` sumber, format akademik Times New Roman, lengkap dengan MOV, Scope, Schedule, Budget & Payback Period, QA, ERD/Arsitektur, dan seluruh capture).
   - `Slides.pdf` (plus `.pptx` sumber dengan desain editorial & transisi motion Morph/Fade untuk presentasi 10 menit sesuai urutan Part A).
   - `Links.txt` (URL GitHub, Canva, Jira, Live Web App, dan Link Download APK).
