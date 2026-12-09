# Villa Revolution - Platform Booking Villa White-Label & Marketplace Promosi Gratis

**Final Project IF350-2611-B (Universitas Multimedia Nusantara)**  
**Kelompok KonfirmasiPembayaran**

| No | Nama | Peran |
|---|---|---|
| 1 | Muhammad Fairuuz Bahii Syah | Project Manager (PM) |
| 2 | Matthew Aziel Larumunde | Frontend Developer (FE) |
| 3 | I Made Anggirah Kesa (163243) | Backend Developer (BE) |
| 4 | Farras Ghazam Hanel | Quality Assurance (QA) |
| 5 | Jellvin Jomerin | UI/UX Designer |

## Tautan Live & Artefak Proyek

- **Web App Live (HTTPS):** https://villa.dragonsoof.xyz
- **Unduh Android APK (`2,89 MB`):** https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk
- **Presentasi Final (Canva, 31 Slide):** https://canva.link/oj0j7csyzm1awcd
- **Papan Proyek Jira (`VR`):** https://dragonfixd.atlassian.net/jira/software/projects/VR/boards/1

## Ringkasan Arsitektur & Fitur Utama

1. **Multi-Partner Marketplace & Etalase White-Label (`/v/<slug>`):** Pemilik villa yang membeli paket template Starter, Pro, atau Resort memperoleh etalase booking berbrand sendiri tanpa ubah kode (FR-12) sekaligus tayang promosi gratis pada katalog Marketplace Villa Revolution (0% komisi booking).
2. **Backend REST API & Basis Data (`backend/`):** Node.js 22 dengan SQLite WAL (10 tabel ternormalisasi), hashing kata sandi `scrypt`, sesi `HttpOnly` + Bearer token, RBAC 4 peran (Tamu, Admin Mitra, Pengurus Check-in, Super Admin), serta kunci tanggal otomatis 15 menit anti double booking.
3. **Integrasi Midtrans Sandbox Live Core API v2:** Membuat tagihan QRIS EMVCo resmi, GoPay, dan Virtual Account (BCA, BNI, BRI) langsung ke `api.sandbox.midtrans.com/v2/charge`, sinkronisasi status live `/v2/{order_id}/status`, validasi webhook `SHA-512`, serta penolakan upload bukti manual (`HTTP 403`).
4. **Aplikasi Android Native Shell (`android-app/`):** Dikompilasi dengan Kotlin, Android SDK 37, dan Gradle 9.8.2 (`VillaRevolution.apk`, 4 tab navigasi native berikon PNG, 0 SVG).
5. **Model Keuangan & Balik Modal (`scripts/build_financial_model.py`):** Modal awal pengembangan (CAPEX) `Rp 150.700.000`, Fixed OPEX `Rp 9.500.000/bln`, BEP operasional rutin `16 klien aktif` (Bulan ke-7), titik balik modal target (skenario moderat) pada **Bulan ke-11,92** (Konservatif `Bulan ke-15,77`, Optimis `Bulan ke-9,39`), dan penghematan bersih klien vs komisi OTA 15% sebesar `Rp 17.460.000/tahun` (balik modal setup klien `3,1 bulan`).

## Akun Demo Pengujian

| Peran | Email | Kata Sandi |
|---|---|---|
| Tamu (Guest) | `rina.tamu@villarevolution.id` | `Tamu1234!` |
| Admin Mitra (Lembayung Hill) | `admin@lembayunghill.id` | `Admin1234!` |
| Pengurus Check-in | `pengurus@lembayunghill.id` | `Staff1234!` |
| Super Admin Platform | `superadmin@villarevolution.id` | `Super1234!` |

- **Kode Mode Menginap (In-Stay) Demo:** `LHV7K2`
- **Kode Check-in E-Voucher Demo:** `LMB-26X7-Q4K9`

## Struktur Direktori

- `backend/` : Server REST API Node.js 22, skema SQLite WAL, modul auth RBAC, integrasi Midtrans Core API v2.
- `web/public/` : Aplikasi web SPA multi-peran (HTML, CSS, JS murni, 15 foto villa asli, 110 ikon PNG, 0 SVG).
- `android-app/` : Proyek Android Kotlin + Gradle untuk kompilasi `VillaRevolution.apk`.
- `scripts/` : Skrip model keuangan, pengujian UAT otomatis (`18/18` lulus), audit DOM live (`17/17` bersih), audit anti-AI, serta generator `ProgressReport` & `Slides`.
- `docs/` : Blueprint arsitektur, ringkasan keuangan JSON, log hasil UAT & DOM audit, checklist pembaruan Jira.
- `captures/` : Tangkapan layar bukti live Web App, Midtrans, Android APK, Jira terbaru, dan grafik keuangan 300 DPI.
- `deliverables/` : Artefak siap kumpul (`Slides.pdf`, `Slides.pptx`, `ProgressReport.pdf`, `ProgressReport.docx`, `Links.txt`, `Financial_Model_Villa_Revolution.xlsx`, `VillaRevolution.apk`).

## Menjalankan Secara Lokal

```bash
cd backend
npm install
# Salin .env.example ke .env dan isi kredensial Midtrans Sandbox (opsional)
node src/server.mjs
```
Server berjalan pada `http://127.0.0.1:4100`.
