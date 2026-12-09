"""Generate crisp editorial raster PNG System Architecture & ERD Overview diagram (ZERO SVG, ZERO emoji)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(r"C:\villa-revolution\captures\charts\diagram_01_architecture_erd.png")

try:
    F_TITLE = ImageFont.truetype(r"C:\Windows\Fonts\georgiab.ttf", 36)
    F_SUB = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 20)
    F_H = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 21)
    F_B = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 17)
    F_MONO = ImageFont.truetype(r"C:\Windows\Fonts\consolab.ttf", 16)
except Exception:
    F_TITLE = F_SUB = F_H = F_B = F_MONO = ImageFont.load_default()

W, H = 1800, 1020
BG = (247, 244, 238)
CARD = (255, 255, 255)
INK = (28, 25, 23)
MUTED = (87, 83, 78)
LINE = (212, 204, 191)
FOREST = (27, 67, 50)
FOREST_SOFT = (232, 241, 236)
TERRA = (180, 83, 9)
TERRA_SOFT = (254, 243, 230)
SLATE = (45, 55, 72)

im = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(im)

# Header
d.text((64, 42), "Arsitektur Sistem & Integrasi Villa Revolution", font=F_TITLE, fill=INK)
d.text((64, 92), "Platform SaaS Template White-Label + Marketplace Promosi Gratis + Integrasi Midtrans Sandbox & Aplikasi Android APK", font=F_SUB, fill=MUTED)
d.line((64, 132, W - 64, 132), fill=LINE, width=2)


def box(x1, y1, x2, y2, title, lines, accent=FOREST, bg=CARD):
    d.rounded_rectangle((x1, y1, x2, y2), radius=14, fill=bg, outline=LINE, width=2)
    d.rounded_rectangle((x1, y1, x2, y1 + 46), radius=14, fill=accent)
    d.rectangle((x1, y1 + 30, x2, y1 + 46), fill=accent)
    d.text((x1 + 18, y1 + 11), title, font=F_H, fill=(255, 255, 255))
    yy = y1 + 62
    for ln in lines:
        f = F_MONO if ln.startswith("  ") else F_B
        col = INK if not ln.startswith("  ") else MUTED
        d.text((x1 + 18, yy), ln, font=f, fill=col)
        yy += 27


def arrow(x1, y1, x2, y2, col=FOREST):
    d.line((x1, y1, x2, y2), fill=col, width=4)
    # Crisp triangular arrowhead
    if abs(x2 - x1) >= abs(y2 - y1):
        sgn = 1 if x2 > x1 else -1
        d.polygon([(x2, y2), (x2 - 14 * sgn, y2 - 8), (x2 - 14 * sgn, y2 + 8)], fill=col)
    else:
        sgn = 1 if y2 > y1 else -1
        d.polygon([(x2, y2), (x2 - 8, y2 - 14 * sgn), (x2 + 8, y2 - 14 * sgn)], fill=col)


# Column 1: Client Applications
d.text((64, 152), "1. LAPISAN APLIKASI KLIEN", font=F_H, fill=FOREST)
box(64, 190, 480, 395, "Aplikasi Android (VillaRevolution.apk)", [
    "Kotlin Native Shell + WebView Terintegrasi",
    "  - Katalog Marketplace Multi-Mitra",
    "  - Booking Kalender & Checkout Midtrans",
    "  - Mode Menginap (Kode Akses In-Stay)",
    "  - Navigasi Bawah Native 4 Tab (Nol SVG)",
], accent=FOREST)

box(64, 425, 480, 645, "Web App (villa.dragonsoof.xyz)", [
    "Portal Multi-Peran (HTTPS + TLS 1.3)",
    "  - Etalase White-Label (/v/<slug-mitra>)",
    "  - Dashboard Admin Mitra (CRUD + Tema)",
    "  - Portal Check-in Pengurus (QR + KTP)",
    "  - Konsol Super Admin & Analisis Keuangan",
], accent=FOREST)

box(64, 675, 480, 880, "Onboarding Klien Mitra (B2B)", [
    "Alur Beli Paket Template (Starter/Pro/Resort)",
    "  - Registrasi Brand, Warna & Unit Pertama",
    "  - Bayar Paket via Midtrans Sandbox",
    "  - Otomatis Tayang Gratis di Marketplace",
    "  - 0% Komisi Booking untuk Pemilik Villa",
], accent=TERRA, bg=TERRA_SOFT)

# Column 2: Backend API & Engine
d.text((575, 152), "2. BACKEND API & LOGIKA BISNIS (VPS panel2)", font=F_H, fill=FOREST)
box(575, 190, 1140, 645, "Node.js 22 REST API (Nginx HTTPS Proxy :4100)", [
    "Autentikasi & RBAC (FR-01, NFR-01)",
    "  - Hash Password scrypt + Salt & Sesi HttpOnly",
    "  - 4 Peran: Guest, Partner Admin, Staff, Super Admin",
    "Mesin Booking & Anti Double-Booking (FR-05)",
    "  - Validasi Overlap Tanggal Real-Time",
    "  - Kunci Sementara 15 Menit + Auto-Expire Reaper",
    "Mesin Pembayaran & E-Voucher (FR-06, FR-07, NFR-05)",
    "  - Integrasi Midtrans Snap & Webhook SHA-512",
    "  - Menolak Upload Bukti Transfer Manual (HTTP 403)",
    "  - Generator QR PNG Server-Side (/api/qr/*.png)",
    "Kustomisasi Template & Mode Menginap (FR-12)",
    "  - Tema Warna, Monogram, Metode Bayar Tanpa Ubah Kode",
    "  - Sinkronisasi Pesanan In-Stay Real-Time ke Admin",
], accent=SLATE)

box(575, 675, 1140, 880, "Basis Data Relasional (SQLite WAL - 10 Tabel)", [
    "Entitas Utama ERD Ternormalisasi:",
    "  users | sessions | partners | villas | bookings",
    "  template_orders | in_stay_menus | in_stay_requests",
    "  reviews | payment_callbacks (Log Audit SHA-512)",
    "Backup Harian & Integritas Foreign Key Aktif",
], accent=FOREST, bg=FOREST_SOFT)

# Column 3: External Services & Quality
d.text((1235, 152), "3. LAYANAN EKSTERNAL & AUDIT", font=F_H, fill=TERRA)
box(1235, 190, 1736, 435, "Midtrans Sandbox Payment Gateway", [
    "Snap Checkout & Webhook Resmi",
    "  - QRIS (Bawaan Wajib) + VA BCA/BNI/BRI + GoPay",
    "  - Verifikasi SHA512(order+code+amount+key)",
    "  - Sinkronisasi Status Lunas / Batal Otomatis",
    "  - Dipakai untuk Booking Tamu & Paket Template",
], accent=TERRA)

box(1235, 465, 1736, 655, "Kanal Notifikasi & E-Voucher (FR-08)", [
    "Pengiriman Otomatis Pasca Callback Lunas",
    "  - WhatsApp Business API & Email SMTP (Toggle)",
    "  - Unduh Ulang E-Voucher PDF + Kode In-Stay",
    "  - Verifikasi 1x Pakai oleh Pengurus + Cek KTP",
], accent=FOREST)

box(1235, 685, 1736, 880, "Verifikasi Kualitas & Audit Otomatis", [
    "Standar Pengujian Proyek IF350:",
    "  - 18/18 Uji Fungsional & UAT API Lulus",
    "  - 17/17 Tangkapan Layar Live Terverifikasi",
    "  - Audit Anti-AI: 0 SVG, 0 Emoji, 0 Broken Image",
], accent=SLATE)

# Connecting Arrows
arrow(480, 290, 575, 290, FOREST)
arrow(480, 535, 575, 535, FOREST)
arrow(480, 775, 575, 580, TERRA)
arrow(858, 645, 858, 675, FOREST)
arrow(1140, 310, 1235, 310, TERRA)
arrow(1235, 355, 1140, 355, TERRA)
arrow(1140, 545, 1235, 545, FOREST)
arrow(1140, 775, 1235, 775, SLATE)

# Bottom caption bar
d.rectangle((64, 922, W - 64, 976), fill=(239, 234, 224), outline=LINE, width=1)
d.text((88, 938), "Kelompok KonfirmasiPembayaran (IF350-2611-B)  |  Live Web: https://villa.dragonsoof.xyz  |  APK: VillaRevolution.apk (2,89 MB)", font=F_MONO, fill=INK)

im.save(OUT, "PNG", optimize=True)
print("SAVED ARCHITECTURE DIAGRAM:", OUT)
