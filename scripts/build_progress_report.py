"""Build complete academic Final Project Progress Report (ProgressReport.docx) for IF350-2611-B.

Formatting rules (strictly follows user preferences):
- Font: Times New Roman throughout
- Clean casual-academic Indonesian student language
- NO em dashes, NO en dashes, NO arrows, NO curly quotes, NO emojis, NO SVGs
- Embeds ALL verified financial tables, 4 PNG charts, Architecture/ERD PNG, 12+ live Web & Android APK captures,
  and Jira timeline/backlog captures.
"""
import json
from pathlib import Path
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

ROOT = Path(r"C:\villa-revolution")
DELIV = ROOT / "deliverables"
CAP_WEB = ROOT / "captures" / "web"
CAP_APK = ROOT / "captures" / "apk"
CAP_CHARTS = ROOT / "captures" / "charts"
AUDIT_DIR = Path(r"C:\Users\drago\.gemini\antigravity\brain\f4cc994a-87cb-4ec4-be24-f2af9464252b\scratch\villa_final\audit")

FIN = json.loads((ROOT / "docs" / "financial_summary.json").read_text(encoding="utf-8"))
UAT = json.loads((ROOT / "docs" / "backend_uat_results.json").read_text(encoding="utf-8"))
DOM = json.loads((ROOT / "docs" / "live_dom_audit.json").read_text(encoding="utf-8"))

FOREST_HEX = "1B4332"
TINT_HEX = "F2F5F3"
BORDER_HEX = "CFCAC0"
INK = RGBColor(28, 25, 23)
MUTED = RGBColor(87, 83, 78)
FOREST = RGBColor(27, 67, 50)


def rp(val):
    return "Rp " + f"{int(round(val)):,}".replace(",", ".")


def set_cell_shading(cell, fill_hex):
    shd = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{fill_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shd)


def set_cell_margins(cell, top=80, bottom=80, left=110, right=110):
    tcPr = cell._tc.get_or_add_tcPr()
    tcMar = OxmlElement("w:tcMar")
    for m, val in (("top", top), ("bottom", bottom), ("left", left), ("right", right)):
        node = OxmlElement(f"w:{m}")
        node.set(qn("w:w"), str(val))
        node.set(qn("w:type"), "dxa")
        tcMar.append(node)
    tcPr.append(tcMar)


def set_table_borders(table):
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        f'<w:top w:val="single" w:sz="4" w:space="0" w:color="{BORDER_HEX}"/>'
        f'<w:bottom w:val="single" w:sz="6" w:space="0" w:color="{FOREST_HEX}"/>'
        f'<w:insideH w:val="single" w:sz="4" w:space="0" w:color="{BORDER_HEX}"/>'
        f'<w:left w:val="none"/><w:right w:val="none"/><w:insideV w:val="none"/>'
        f'</w:tblBorders>'
    )
    tblPr.append(borders)


def add_p(doc, text, bold=False, italic=False, size=11, color=INK, space_after=6, space_before=0, align=None):
    p = doc.add_paragraph()
    if align is not None:
        p.alignment = align
    p.paragraph_format.space_before = Pt(space_before)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.18
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(size)
    r.bold = bold
    r.italic = italic
    r.font.color.rgb = color
    return p


def add_h1(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(14)
    r.bold = True
    r.font.color.rgb = FOREST
    # Bottom accent border under section title
    pBdr = parse_xml(f'<w:pBdr {nsdecls("w")}><w:bottom w:val="single" w:sz="8" w:space="4" w:color="{FOREST_HEX}"/></w:pBdr>')
    p._p.get_or_add_pPr().append(pBdr)
    return p


def add_h2(doc, text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(10)
    p.paragraph_format.space_after = Pt(4)
    p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    r.font.name = "Times New Roman"
    r.font.size = Pt(12)
    r.bold = True
    r.font.color.rgb = INK
    return p


def add_bullet(doc, lead, body):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.line_spacing = 1.15
    r1 = p.add_run(lead)
    r1.font.name = "Times New Roman"
    r1.font.size = Pt(11)
    r1.bold = True
    r1.font.color.rgb = INK
    r2 = p.add_run(body)
    r2.font.name = "Times New Roman"
    r2.font.size = Pt(11)
    r2.font.color.rgb = INK
    return p


def add_table(doc, headers, rows, right_cols=(), col_widths=None, font_size=9.5):
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(t)
    # Header
    hdr_row = t.rows[0]
    trPr = hdr_row._tr.get_or_add_trPr()
    trPr.append(OxmlElement("w:tblHeader"))
    for j, h in enumerate(headers):
        cell = hdr_row.cells[j]
        set_cell_shading(cell, FOREST_HEX)
        set_cell_margins(cell, 90, 90, 95, 95)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if j in right_cols else WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_after = Pt(0)
        r = p.add_run(str(h))
        r.font.name = "Times New Roman"
        r.font.size = Pt(font_size)
        r.bold = True
        r.font.color.rgb = RGBColor(255, 255, 255)
    # Body
    for i, row in enumerate(rows):
        tr = t.rows[i + 1]
        is_total = isinstance(row[0], str) and (row[0].startswith("TOTAL") or row[0].startswith("Rata-rata") or row[0].startswith("Moderat"))
        fill = "E7F1EC" if is_total else (TINT_HEX if i % 2 == 1 else "FFFFFF")
        for j, val in enumerate(row):
            cell = tr.cells[j]
            set_cell_shading(cell, fill)
            set_cell_margins(cell, 70, 70, 95, 95)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.RIGHT if j in right_cols else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.line_spacing = 1.08
            r = p.add_run(str(val))
            r.font.name = "Times New Roman"
            r.font.size = Pt(font_size)
            r.bold = is_total
            r.font.color.rgb = INK
    if col_widths:
        for row in t.rows:
            for j, w in enumerate(col_widths):
                row.cells[j].width = Inches(w)
    add_p(doc, "", space_after=4)
    return t


def add_figure(doc, img_path, caption, width_in=6.2):
    if not Path(img_path).exists():
        add_p(doc, f"[Gambar tidak ditemukan: {img_path}]", italic=True, color=MUTED)
        return
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(3)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(str(img_path), width=Inches(width_in))
    add_p(doc, caption, italic=True, size=9.5, color=MUTED, space_after=10, align=WD_ALIGN_PARAGRAPH.CENTER)


def build_report():
    doc = Document()
    for sec in doc.sections:
        sec.top_margin = Inches(0.85)
        sec.bottom_margin = Inches(0.85)
        sec.left_margin = Inches(0.95)
        sec.right_margin = Inches(0.95)
        sec.different_first_page_header_footer = True
        hdr = sec.header.paragraphs[0]
        hdr.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        rh = hdr.add_run("Laporan Akhir Proyek IF350-2611-B | Villa Revolution (Kelompok KonfirmasiPembayaran)")
        rh.font.name = "Times New Roman"
        rh.font.size = Pt(9)
        rh.font.color.rgb = MUTED

        ftr = sec.footer.paragraphs[0]
        ftr.alignment = WD_ALIGN_PARAGRAPH.CENTER
        rf = ftr.add_run("Universitas Multimedia Nusantara - Fakultas Teknik dan Informatika - 2026")
        rf.font.name = "Times New Roman"
        rf.font.size = Pt(9)
        rf.font.color.rgb = MUTED

    # =========================================================================
    # COVER PAGE
    # =========================================================================
    add_p(doc, "LAPORAN AKHIR DAN PROGRES PROYEK (FINAL PROGRESS REPORT)", bold=True, size=12, color=FOREST, space_before=18, space_after=6, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_p(doc, "VILLA REVOLUTION", bold=True, size=26, color=INK, space_after=4, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_p(doc, "Platform Sistem Booking Villa Berbasis Template White-Label, Marketplace Promosi Gratis, Integrasi Midtrans Sandbox, dan Aplikasi Android", italic=True, size=12.5, color=MUTED, space_after=18, align=WD_ALIGN_PARAGRAPH.CENTER)

    add_figure(doc, CAP_WEB / "01_web_marketplace_hero.png", "Tampilan Halaman Utama Live Web App Villa Revolution (https://villa.dragonsoof.xyz)", width_in=4.85)

    add_p(doc, "Disusun untuk Memenuhi Tugas Akhir Mata Kuliah", size=11, color=MUTED, space_before=10, space_after=2, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_p(doc, "IF350 - Software Engineering / Manajemen Proyek Perangkat Lunak (Kelas IF350-2611-B)", bold=True, size=11.5, color=INK, space_after=14, align=WD_ALIGN_PARAGRAPH.CENTER)

    add_table(
        doc,
        ["No", "Nama Anggota", "Peran Proyek", "Tanggung Jawab Utama"],
        [
            ["1", "Muhammad Fairuuz Bahii Syah", "Project Manager (PM)", "Perencanaan jadwal, manajemen Scrum/Jira, MOV, risiko, dan koordinasi sprint review"],
            ["2", "Jellvin Jomerin", "UI/UX Designer", "Riset alur pengguna, sistem desain editorial tanpa SVG/emoji, dan mockup multi-peran"],
            ["3", "Matthew Aziel Larumunde", "Frontend Developer (FE)", "Pengembangan antarmuka Web App multi-peran dan aplikasi Android (VillaRevolution.apk)"],
            ["4", "I Made Anggirah Kesa (163243)", "Backend Developer (BE)", "Basis data SQLite WAL, REST API, autentikasi RBAC, kunci tanggal 15 menit, dan integrasi Midtrans Sandbox"],
            ["5", "Farras Ghazam Hanel", "Quality Assurance (QA)", "Penyusunan 35+ acceptance criteria, eksekusi 18 skenario UAT API, dan audit kualitas visual"],
        ],
        col_widths=[0.4, 2.0, 1.4, 2.6],
    )

    add_p(doc, "Kelompok: KonfirmasiPembayaran", bold=True, size=11, space_before=8, space_after=2, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_p(doc, "Program Studi Informatika - Universitas Multimedia Nusantara", size=11, space_after=2, align=WD_ALIGN_PARAGRAPH.CENTER)
    add_p(doc, "Desember 2026", size=11, color=MUTED, align=WD_ALIGN_PARAGRAPH.CENTER)
    doc.add_page_break()

    # =========================================================================
    # BAB 1: PROJECT SUMMARY
    # =========================================================================
    add_h1(doc, "1. Ringkasan Proyek (Project Summary)")
    add_p(
        doc,
        "Villa Revolution adalah produk perangkat lunak booking villa berbasis template (Software-as-a-Service) yang dirancang khusus untuk usaha villa skala kecil dan menengah di Indonesia. Melalui satu basis produk yang sama, setiap klien pemilik villa yang membeli paket template (Starter, Pro, atau Resort) langsung memperoleh halaman pemesanan berbrand sendiri (white-label), dashboard admin operasional, portal verifikasi check-in pengurus berbasis QR dan KTP, serta keuntungan utama berupa penayangan dan promosi gratis di dalam aplikasi marketplace resmi Villa Revolution (tersedia dalam bentuk Web App di https://villa.dragonsoof.xyz dan aplikasi Android VillaRevolution.apk)."
    )
    add_p(
        doc,
        "Berbeda dengan Online Travel Agent (OTA) yang memotong komisi 15 sampai 18 persen pada setiap pesanan, Villa Revolution menerapkan skema 0 persen komisi per booking. Seluruh pembayaran tamu maupun pembelian paket template diproses secara otomatis menggunakan integrasi Midtrans Sandbox (QRIS sebagai metode bawaan ditambah Virtual Account dan GoPay) dengan verifikasi tanda tangan digital SHA-512. Pemesanan juga dilindungi oleh mekanisme penguncian tanggal sementara selama 15 menit untuk mencegah double booking dan e-voucher QR sekali pakai."
    )

    mod = FIN["scenarios"]["moderat"]
    cs = FIN["client_savings"]
    add_table(
        doc,
        ["Parameter Proyek", "Ringkasan Realisasi & Target"],
        [
            ["Nama Produk & Kelompok", "Villa Revolution - Kelompok KonfirmasiPembayaran (Kelas IF350-2611-B)"],
            ["Durasi & Metodologi", "16 Minggu (24 Agustus 2026 - 13 Desember 2026), 8 Sprint Scrum, 7 Fase WBS (84+ task)"],
            ["Modal Awal Pengembangan (CAPEX)", f"{rp(FIN['total_capex'])} (5 personel 4 bulan + infrastruktur + lisensi + kontingensi 10%)"],
            ["Biaya Operasional Tetap (Fixed OPEX)", f"{rp(FIN['fixed_opex_monthly'])} / bulan (BEP operasional rutin: {FIN['operational_bep_clients']} klien aktif)"],
            ["Estimasi Balik Modal (Payback Period)", f"Bulan ke-{mod['payback_months']} (Moderat) | Bulan ke-{FIN['scenarios']['optimis']['payback_months']} (Optimis) | Bulan ke-{FIN['scenarios']['konservatif']['payback_months']} (Konservatif)"],
            ["Proyeksi Nilai Investasi 3 Tahun (Moderat)", f"NPV (10%): {rp(mod['npv_3y'])} | Laba Bersih 3 Thn: {rp(mod['total_net_profit_3y'])} | ROI: {mod['roi_3y_pct']}%"],
            ["Nilai Ekonomis untuk Klien Pemilik Villa", f"Balik modal setup dalam {cs['client_payback_months']} bulan; hemat {rp(cs['client_year2_net_saving'])}/tahun vs komisi OTA 15%"],
            ["Hasil Implementasi Live", "Web App Full-Stack Live (https://villa.dragonsoof.xyz) + Android APK (VillaRevolution.apk, 2,89 MB)"],
            ["Hasil Verifikasi Kualitas (QA)", f"{UAT['passed']}/{UAT['total']} uji fungsional & UAT API lulus; {DOM['total_pages']}/{DOM['total_pages']} audit DOM live bersih (0 SVG, 0 emoji)"],
        ],
        col_widths=[2.5, 4.0],
    )

    # =========================================================================
    # BAB 2: PROJECT DESCRIPTION & BACKGROUND
    # =========================================================================
    add_h1(doc, "2. Deskripsi Proyek dan Latar Belakang Masalah (Project Description)")
    add_h2(doc, "2.1 Latar Belakang Masalah")
    add_p(
        doc,
        "Sektor pariwisata domestik di Indonesia mengalami lonjakan signifikan. Data Badan Pusat Statistik (BPS) yang dipublikasikan pada Februari 2026 mencatat perjalanan wisatawan nusantara sepanjang 2025 menembus 1,2 miliar perjalanan, meningkat 17,55 persen dibanding 2024 dan menjadi rekor tertinggi dalam tujuh tahun terakhir [1]. Di sisi lain, survei Asosiasi Penyelenggara Jasa Internet Indonesia (APJII) 2025 menunjukkan penetrasi internet nasional telah mencapai 80,66 persen (sekitar 229 juta jiwa) [2], dengan 83,39 persen pengguna mengakses internet melalui smartphone [3]."
    )
    add_p(
        doc,
        "Meskipun perilaku wisatawan sudah beralih ke pemesanan digital, praktik operasional sebagian besar usaha villa skala kecil dan menengah masih tertinggal. Banyak pemilik villa masih menerima pesanan manual lewat WhatsApp dan Instagram. Dampaknya adalah respons lambat karena harus membalas satu per satu, pencatatan kalender manual yang rawan double booking, serta ketergantungan pada OTA yang memotong komisi 15 sampai 18 persen per transaksi tanpa memberikan kendali penuh atas data pelanggan maupun identitas brand villa."
    )
    add_p(
        doc,
        "Selain inefisiensi bisnis, kanal media sosial juga rawan penipuan. Kepolisian Resor Batu pada Oktober 2025 melaporkan maraknya kasus penipuan sewa villa melalui akun media sosial palsu menjelang libur panjang [4]. Temuan ini sejalan dengan survei APJII 2025 yang mencatat penipuan online sebagai ancaman digital tertinggi di Indonesia sebesar 24,89 persen [3]. Pemilik villa membutuhkan sistem booking resmi yang terjangkau, aman, dan langsung membawa identitas propertinya sendiri."
    )

    add_h2(doc, "2.2 Solusi Terpadu Villa Revolution")
    add_p(
        doc,
        "Villa Revolution menjawab seluruh persoalan tersebut melalui arsitektur gabungan B2B SaaS Template dan B2B2C Marketplace:"
    )
    add_bullet(doc, "1. Website & Portal Booking White-Label: ", "Setiap mitra villa yang membeli paket template dapat mengatur nama brand, monogram, warna utama, daftar unit, tarif, metode pembayaran Midtrans, dan kanal notifikasi langsung dari Dashboard Admin tanpa mengubah kode program.")
    add_bullet(doc, "2. Promosi Gratis di Aplikasi Marketplace Villa Revolution: ", "Setiap unit villa milik klien aktif secara otomatis tampil di katalog utama Web App dan Aplikasi Android VillaRevolution.apk bersama mitra villa lain dari berbagai destinasi (Kota Batu, Ubud, Canggu, Lembang, Puncak, dan Yogyakarta). Hal ini menyelesaikan masalah trafik bagi pemilik villa baru tanpa biaya komisi OTA.")
    add_bullet(doc, "3. Alur Transaksi Otomatis & Anti-Fraud: ", "Sistem mengunci tanggal sementara selama 15 menit saat checkout, memproses pembayaran melalui Midtrans Sandbox, menolak upload bukti transfer manual (status Lunas hanya berubah lewat callback resmi SHA-512), menerbitkan e-voucher QR PNG sekali pakai, serta mewajibkan verifikasi KTP oleh pengurus saat check-in.")
    add_bullet(doc, "4. Mode Menginap (In-Stay) Terintegrasi: ", "Tamu yang sudah lunas menerima kode akses 6 karakter unik (contoh: LHV7K2) untuk mengakses informasi Wi-Fi, memesan makanan dapur villa, memanggil office boy, dan memantau progres layanan secara real-time dari aplikasi Android maupun web.")

    # =========================================================================
    # BAB 3: PROJECT MOV (MEASURABLE ORGANIZATIONAL VALUE)
    # =========================================================================
    add_h1(doc, "3. Measurable Organizational Value (Project MOV)")
    add_p(
        doc,
        "Sesuai kerangka manajemen proyek perangkat lunak (Marchewka), Measurable Organizational Value (MOV) merumuskan tujuan bisnis yang terukur, realistis, dan disepakati oleh tim pengembang maupun pemilik villa mitra. Pernyataan MOV utama proyek Villa Revolution adalah:"
    )
    add_p(
        doc,
        f"\"Menyediakan platform sistem booking villa berbasis template white-label dan marketplace promosi gratis yang mampu menekan ketergantungan komisi OTA minimal 50 persen bagi pemilik villa mitra, menurunkan insiden double booking menjadi 0 persen, serta mencapai titik balik modal pengembang ({rp(FIN['total_capex'])}) dalam waktu di bawah 12 bulan operasional pasca peluncuran.\"",
        bold=True, italic=True, color=FOREST, space_after=10,
    )

    add_table(
        doc,
        ["Area Dampak", "Nilai yang Diharapkan", "Metrik Terukur (KPI)", "Target 6 Bulan", "Target 12 Bulan", "Target 36 Bulan"],
        [
            ["Finansial (Pengembang)", "Pendapatan SaaS berkelanjutan & balik modal cepat", "Jumlah mitra berbayar aktif & arus kas kumulatif", "15 mitra aktif; kas mendekati BEP rutin", f"36 mitra aktif; balik modal penuh di Bulan ke-{str(FIN['scenarios']['moderat']['payback_months']).replace('.', ',')}", "118 mitra aktif; laba bersih kumulatif Rp 1,53 M (NPV Rp 1,11 M)"],
            ["Ekonomi (Pemilik Villa)", "Penghematan komisi OTA 15% menjadi 0% komisi booking", "Rasio penghematan biaya kanal distribusi per villa", "Minimal 40% pesanan pindah ke kanal resmi", "Balik modal biaya setup klien dalam 3,1 bulan", "Hemat bersih Rp 17,46 juta/tahun per unit villa"],
            ["Operasional", "Otomasi reservasi, pembayaran & check-in anti double booking", "Insiden double booking & durasi konfirmasi bayar", "0 double booking; konfirmasi Midtrans < 15 detik", "0 double booking; 100% check-in via QR + KTP", "SLA uptime sistem >= 99,5% lintas semua mitra"],
            ["Kepercayaan & Sosial", "Eliminasi penipuan akun palsu & transparansi ulasan", "Validitas bukti bayar & kepuasan tamu (rating)", "0 bukti transfer palsu (callback SHA-512 wajib)", "Rating rata-rata mitra >= 4,6 / 5,0", "Ekosistem > 100 villa terverifikasi di Indonesia"],
        ],
        col_widths=[1.05, 1.25, 1.2, 0.95, 1.0, 1.05],
        font_size=8.8,
    )

    # =========================================================================
    # BAB 4: SCOPE, REQUIREMENTS & ACCEPTANCE CRITERIA
    # =========================================================================
    add_h1(doc, "4. Ruang Lingkup, Requirement, dan Acceptance Criteria (Scope)")
    add_h2(doc, "4.1 Pemetaan Masalah ke Functional & Non-Functional Requirement")
    add_p(
        doc,
        "Ruang lingkup proyek mencakup 12 Functional Requirement inti (FR-01 hingga FR-12), 2 kapabilitas pengembangan strategis (Marketplace Multi-Mitra Promosi Gratis dan Mode Menginap In-Stay), serta 6 Non-Functional Requirement (NFR-01 hingga NFR-06) yang diturunkan menjadi 35+ Acceptance Criteria."
    )
    add_table(
        doc,
        ["Kode", "Kebutuhan Sistem (Requirement)", "Aktor", "Status Implementasi"],
        [
            ["FR-01", "Registrasi tamu dan login berbasis peran (Tamu, Admin Mitra, Pengurus, Super Admin) dengan hash password scrypt", "Semua Peran", "Selesai & Teruji Live"],
            ["FR-02", "CRUD unit villa oleh Admin Mitra; villa dengan booking aktif dilarang dihapus (hanya dinonaktifkan)", "Admin Mitra", "Selesai & Teruji Live"],
            ["FR-03", "Katalog marketplace multi-mitra dengan pencarian & filter kota, harga, kapasitas, dan fasilitas", "Tamu", "Selesai & Teruji Live"],
            ["FR-04", "Halaman detail villa: galeri foto asli, spesifikasi, fasilitas, lokasi, ulasan, dan tautan etalase brand", "Tamu", "Selesai & Teruji Live"],
            ["FR-05", "Kalender ketersediaan real-time, pencegahan double booking, hitung total otomatis, dan kunci 15 menit", "Tamu, Sistem", "Selesai & Teruji Live"],
            ["FR-06", "Pembayaran via Midtrans Sandbox (QRIS bawaan + VA/GoPay sesuai pengaturan admin mitra)", "Tamu, Admin", "Selesai & Siap Key Live"],
            ["FR-07", "Status Lunas hanya via callback SHA-512 resmi Midtrans (tolak bukti manual) + E-Voucher PNG QR 1x pakai", "Sistem", "Selesai & Teruji Live"],
            ["FR-08", "Pengaturan kanal notifikasi e-voucher WhatsApp/Email dan fitur unduh ulang PDF dari riwayat tamu", "Sistem, Admin", "Selesai & Teruji Live"],
            ["FR-09", "Verifikasi check-in oleh pengurus (cari/scan kode + wajib cocokkan KTP) dan pencatatan check-out", "Pengurus", "Selesai & Teruji Live"],
            ["FR-10", "Riwayat booking seluruh status & form ulasan rating 1-5 yang hanya terbuka untuk status Selesai", "Tamu", "Selesai & Teruji Live"],
            ["FR-11", "Dashboard Admin Mitra: KPI pendapatan, okupansi, daftar transaksi, dan export laporan CSV nyata", "Admin Mitra", "Selesai & Teruji Live"],
            ["FR-12", "Kustomisasi template live (nama brand, monogram, warna, kanal notif, metode bayar) tanpa ubah kode", "Admin Mitra", "Selesai & Teruji Live"],
            ["FR-13*", "Onboarding Klien B2B (beli paket Starter/Pro/Resort via Midtrans) lalu otomatis tayang promosi gratis di Marketplace", "Pemilik Villa", "Selesai & Teruji Live"],
            ["FR-14*", "Mode Menginap (In-Stay) via kode akses unik 6 digit (Wi-Fi, pesan makanan, office boy real-time)", "Tamu, Admin", "Selesai & Teruji Live"],
        ],
        col_widths=[0.65, 3.85, 0.9, 1.1],
        font_size=8.8,
    )

    add_table(
        doc,
        ["Kode", "Kategori", "Spesifikasi Non-Fungsional (NFR)", "Bukti Pemenuhan"],
        [
            ["NFR-01", "Keamanan", "Hash password scrypt + salt, HTTPS TLS, sesi HttpOnly, pembatasan endpoint per role (RBAC)", "Teruji: 401 generic error, 403 akses lintas role"],
            ["NFR-02", "Performa", "Halaman utama & katalog tampil maksimal 3 detik pada koneksi normal", "Respon API < 50 ms di VPS panel2; foto terkompresi"],
            ["NFR-03", "Kompatibilitas", "Berjalan di browser modern (Chrome/Edge/Firefox/Safari) serta perangkat Android (APK)", "Web responsif 1440px/390px + VillaRevolution.apk"],
            ["NFR-04", "Usability", "Alur tamu dari memilih villa hingga checkout selesai maksimal 5 langkah, bebas clutter", "Teruji 4 langkah: Pilih, Tanggal, Bayar, Voucher"],
            ["NFR-05", "Reliabilitas", "Status bayar hanya berubah via callback SHA-512 Midtrans; cegah transaksi palsu/ganda", "Teruji: tolak bukti manual (403) & tolak sig palsu (403)"],
            ["NFR-06", "Kustomisasi", "Branding dan konfigurasi tiap mitra berubah real-time dari database tanpa ubah kode", "Teruji: etalase /v/lembayung-hill & /v/teduh-ubud"],
        ],
        col_widths=[0.65, 0.95, 2.75, 2.15],
        font_size=8.8,
    )

    # =========================================================================
    # BAB 5: SCHEDULE, SCRUM, WBS & JIRA
    # =========================================================================
    add_h1(doc, "5. Perencanaan Jadwal, Metodologi Scrum, WBS, dan Jira (Schedule)")
    add_p(
        doc,
        "Pengembangan Villa Revolution dijalankan menggunakan metodologi Scrum selama 16 minggu (24 Agustus 2026 sampai 13 Desember 2026), dibagi ke dalam 8 sprint berdurasi 2 minggu per sprint. Seluruh ruang lingkup dipecah ke dalam 7 fase Work Breakdown Structure (WBS) dengan 84 task dasar ditambah sprint pembaruan arsitektur full-stack, integrasi Midtrans Sandbox, dan build Android APK. Critical Path proyek mencakup 48 task tanpa waktu longgar (float = 0)."
    )
    add_table(
        doc,
        ["Sprint", "Periode (2026)", "Fokus Deliverables & Milestone", "Status"],
        [
            ["Sprint 1", "24 Ags - 06 Sep", "Fase 1.0 Inisiasi & 2.0 Analisis Kebutuhan (latar belakang, charter, FR/NFR, AC, diagram)", "Selesai"],
            ["Sprint 2", "07 Sep - 20 Sep", "Fase 3.0 Perencanaan & 4.0 Desain (WBS, Gantt, estimasi biaya, risiko, ERD, UI style guide, Jira)", "Selesai"],
            ["Sprint 3", "21 Sep - 04 Okt", "Setup environment, registrasi/login RBAC (FR-01), CRUD villa (FR-02), katalog & filter (FR-03)", "Selesai"],
            ["Sprint 4", "05 Okt - 18 Okt", "Detail villa (FR-04), kalender booking & kunci 15 menit (FR-05), kustomisasi template (FR-12)", "Selesai"],
            ["Sprint 5", "19 Okt - 01 Nov", "Integrasi pembayaran Midtrans Sandbox QRIS (FR-06), callback SHA-512 & E-Voucher PNG QR (FR-07/08)", "Selesai"],
            ["Sprint 6", "02 Nov - 15 Nov", "Portal pengurus check-in/out KTP (FR-09), riwayat & review (FR-10), Dashboard Admin & Mode In-Stay (FR-11)", "Selesai"],
            ["Sprint 7", "16 Nov - 29 Nov", "Build Android APK, pengujian integrasi E2E (18/18 UAT), uji keamanan/performa, & audit visual anti-AI", "Selesai"],
            ["Sprint 8", "30 Nov - 13 Des", "Pembaruan papan Jira, penyusunan model keuangan detail, Laporan Akhir, Slide Presentasi & serah terima", "Berjalan / Finalisasi"],
        ],
        col_widths=[0.75, 1.35, 3.45, 0.95],
        font_size=9.0,
    )

    add_h2(doc, "5.1 Bukti Pelacakan Proyek Terbaru pada Jira Software")
    add_p(
        doc,
        "Seluruh epic (VR-17 hingga VR-23) dan rincian task Sprint 1 sampai Sprint 8 telah diperbarui secara aktif pada papan Jira Software resmi proyek di https://dragonfixd.atlassian.net/jira/software/projects/VR/boards/1. Status terbaru mencatat 108 work item (termasuk 5 task pengembangan lanjutan VR-204 s.d. VR-208 untuk Marketplace B2B, Midtrans Core API v2, Mode Menginap, build VillaRevolution.apk, dan model balik modal Rp 150,7 juta), dengan 105 item berstatus Done, 3 item berstatus In Progress (Epic 7.0, 7.5 Presentasi, dan 7.6 Serah Terima), serta 0 item tersisa di To Do."
    )
    CAP_JIRA = ROOT / "captures" / "jira"
    add_figure(doc, CAP_JIRA / "jira_01_timeline.png", "Gambar 5.1 - Jira Timeline (Gantt Chart) Terbaru: Seluruh Epic VR-17 s.d. VR-22 Done & Epic VR-23 Terpantau dengan Assignee Tim", width_in=6.2)
    add_figure(doc, CAP_JIRA / "jira_02_board_sprint8.png", "Gambar 5.2 - Active Sprint 8 Board pada Jira Software (To Do: 0, In Progress: 2, Done: 9 dengan Story Points & Label Epic)", width_in=6.2)
    add_figure(doc, CAP_JIRA / "jira_03_backlog_sprint8.png", "Gambar 5.3 - Sprint 8 Backlog Terbaru Memuat VR-178 s.d. VR-183 dan 5 Task Pengembangan Final VR-204 s.d. VR-208 (47 SP Done, 10 SP In Progress)", width_in=6.2)
    add_figure(doc, CAP_JIRA / "jira_04_summary.png", "Gambar 5.4 - Ringkasan Progres (Jira Summary) Menampilkan Grafik Status Penyelesaian dan Aktivitas Terbaru Proyek VR", width_in=6.2)

    # =========================================================================
    # BAB 6: DETAILED FINANCIAL MODEL, BUDGET & PAYBACK PERIOD
    # =========================================================================
    doc.add_page_break()
    add_h1(doc, "6. Analisis Anggaran, Model Keuangan, dan Balik Modal (Budget & Payback Period)")
    add_p(
        doc,
        "Bagian ini menyusun struktur pembiayaan proyek secara realistis, terukur, dan teraudit menggunakan skrip perhitungan keuangan otomatis (build_financial_model.py dan workbook Financial_Model_Villa_Revolution.xlsx). Seluruh angka dinyatakan dalam mata uang Rupiah (IDR) dengan mengacu pada tarif pasar pengembangan perangkat lunak lokal Indonesia serta ketentuan pajak PPh Final UMKM 0,5 persen (PP No. 55 Tahun 2022)."
    )

    add_h2(doc, "6.1 Rincian Modal Awal Pengembangan Proyek (CAPEX - 16 Minggu)")
    capex_rows = [
        [it["code"], it["category"], it["item"], f"{it['qty']} {it['unit']}", rp(it["unit_cost"]), rp(it["total"])]
        for it in FIN["capex_items"]
    ]
    capex_rows.append(["TOTAL", "CAPEX", "TOTAL MODAL AWAL PENGEMBANGAN PROYEK (TERMASUK KONTINGENSI 10%)", "-", "-", rp(FIN["total_capex"])])
    add_table(
        doc,
        ["Kode", "Kategori", "Komponen Biaya", "Volume", "Tarif Satuan", "Total Biaya"],
        capex_rows,
        right_cols=(4, 5),
        col_widths=[0.55, 1.05, 2.35, 0.75, 0.88, 0.92],
        font_size=8.6,
    )
    add_figure(doc, CAP_CHARTS / "chart_01_capex_breakdown.png", f"Gambar 6.1 - Distribusi Struktur Modal Awal Pengembangan Proyek Villa Revolution (Total {rp(FIN['total_capex'])})", width_in=6.0)

    add_h2(doc, "6.2 Biaya Operasional Bulanan (OPEX) dan Struktur Paket Harga SaaS")
    opex_rows = [[it["code"], it["item"], rp(it["monthly"])] for it in FIN["fixed_opex_items"]]
    opex_rows.append(["TOTAL", "Total Fixed OPEX Bulanan (Biaya Tetap Operasional)", rp(FIN["fixed_opex_monthly"])])
    opex_rows.append(["VAR-1", "Biaya Variabel per Klien Aktif / Bulan (Storage ekstra, WA API, support)", rp(FIN["var_opex_per_active_client"])])
    opex_rows.append(["VAR-2", "Biaya Onboarding Sekali Bayar per Klien Baru (Setup brand & training staf)", rp(FIN["onboarding_cost_per_new_client"])])
    add_table(
        doc,
        ["Kode", "Komponen Biaya Operasional Pasca Go-Live", "Nilai (IDR)"],
        opex_rows,
        right_cols=(2,),
        col_widths=[0.7, 4.4, 1.4],
        font_size=9.0,
    )

    plan_rows = [
        [p["name"], p["units"], rp(p["setup_fee"]), rp(p["monthly_fee"]), f"{int(p['mix']*100)}%"]
        for p in FIN["plans"]
    ]
    plan_rows.append(["Rata-rata Tertimbang (ARPU)", "Semua Paket", rp(FIN["weighted_setup_fee"]), rp(FIN["weighted_monthly_fee"]), "100%"])
    add_table(
        doc,
        ["Paket Template (+ Gratis Promosi Marketplace)", "Cakupan", "Setup Awal", "Langganan/Bln", "Asumsi Bauran"],
        plan_rows,
        right_cols=(2, 3, 4),
        col_widths=[2.35, 1.05, 1.05, 1.1, 0.95],
        font_size=9.0,
    )
    add_p(
        doc,
        f"Dengan rata-rata langganan bulanan (ARPU MRR) sebesar {rp(FIN['weighted_monthly_fee'])} dikurangi biaya variabel {rp(FIN['var_opex_per_active_client'])}, setiap klien aktif menghasilkan margin kontribusi rutin sebesar {rp(FIN['net_contribution_mrr'])} per bulan. Oleh karena itu, Break-Even Point (BEP) Operasional Rutin tercapai pada {FIN['operational_bep_clients']} klien aktif (Rp 9.500.000 dibagi Rp 600.000 = 15,83, dibulatkan ke 16 klien aktif). Artinya, begitu platform memiliki 16 klien villa aktif, seluruh biaya server, maintenance, dan marketing bulanan sudah tertutup 100 persen dari pendapatan langganan berulang tanpa bergantung pada penjualan klien baru."
    )

    add_h2(doc, "6.3 Analisis Balik Modal (Payback Period) - Arus Kas Bulanan Bulan 1 s.d. 18")
    add_p(
        doc,
        f"Pertanyaan kunci kelayakan bisnis adalah berapa lama modal awal sebesar {rp(FIN['total_capex'])} dapat kembali. Tabel berikut memperlihatkan proyeksi arus kas bulan demi bulan pada Skenario Moderat (target utama: 2 klien baru/bulan di Q1, naik ke 3 klien/bulan di Q2, 4 klien/bulan di Semester 2, dan 5 klien/bulan di Tahun 2, dengan asumsi churn rate realistis 2 persen per bulan mulai Bulan ke-7):"
    )
    m_rows = []
    for r in mod["monthly"][:15]:
        m_rows.append([
            f"B{r['month']}",
            f"+{r['new_clients']}",
            f"{r['active_clients']:.1f}",
            rp(r["rev_setup"]),
            rp(r["rev_mrr"]),
            rp(r["total_rev"]),
            rp(r["total_opex"] + r["tax_umkm"]),
            rp(r["net_cashflow"]),
            rp(r["cum_cashflow"]),
        ])
    add_table(
        doc,
        ["Bln", "Baru", "Aktif", "Setup Fee", "Langganan", "Total Omzet", "OPEX+Pajak", "Kas Bersih", "Kumulatif Kas"],
        m_rows,
        right_cols=(1, 2, 3, 4, 5, 6, 7, 8),
        col_widths=[0.42, 0.42, 0.48, 0.85, 0.85, 0.88, 0.86, 0.85, 0.89],
        font_size=8.0,
    )
    b_prev_idx = int(mod["payback_months"]) - 1  # 0-based index of last negative month (month 11 -> idx 10)
    b_cross_idx = b_prev_idx + 1                 # 0-based index of crossover month (month 12 -> idx 11)
    b_prev_no = mod["monthly"][b_prev_idx]["month"]
    b_cross_no = mod["monthly"][b_cross_idx]["month"]
    b_prev_cum = abs(mod["monthly"][b_prev_idx]["cum_cashflow"])
    b_cross_net = mod["monthly"][b_cross_idx]["net_cashflow"]
    b_cross_cum = mod["monthly"][b_cross_idx]["cum_cashflow"]
    frac_str = f"{(b_prev_cum / b_cross_net):.2f}".replace(".", ",")
    pb_str = f"{mod['payback_months']:.2f}".replace(".", ",")
    add_p(
        doc,
        f"Berdasarkan perhitungan eksak arus kas di atas terhadap modal awal {rp(FIN['total_capex'])}, pada akhir Bulan ke-{b_prev_no} defisit kumulatif tinggal tersisa sebesar {rp(b_prev_cum)}, lalu pada Bulan ke-{b_cross_no} arus kas bersih positif sebesar {rp(b_cross_net)} mendorong saldo kumulatif menjadi positif ({rp(b_cross_cum)}). Dengan interpolasi proporsional ({rp(b_prev_cum)} dibagi {rp(b_cross_net)} = {frac_str}), titik balik modal (Payback Period) tercapai tepat pada Bulan ke-{pb_str} (sekitar 11 bulan 28 hari pasca peluncuran)."
    )
    add_figure(doc, CAP_CHARTS / "chart_02_payback_cashflow.png", "Gambar 6.2 - Kurva Arus Kas Kumulatif dan Titik Balik Modal (Payback Period) 3 Skenario (Bulan 0 - Bulan 18)", width_in=6.2)

    add_h2(doc, "6.4 Perbandingan 3 Skenario (3 Tahun) dan Simulasi Penghematan Klien Villa")
    sc_rows = []
    for k in ("konservatif", "moderat", "optimis"):
        s = FIN["scenarios"][k]
        sc_rows.append([
            s["name"],
            f"Bulan ke-{s['payback_months']}",
            f"Bulan ke-{s['operational_bep_month']}",
            f"{s['years'][2]['end_active_clients']} mitra",
            rp(s["total_revenue_3y"]),
            rp(s["total_net_profit_3y"]),
            rp(s["npv_3y"]),
            f"{s['roi_3y_pct']}%",
        ])
    add_table(
        doc,
        ["Skenario", "Balik Modal", "BEP Rutin", "Mitra Thn 3", "Pendapatan 3 Thn", "Laba Bersih 3 Thn", "NPV (10%)", "ROI 3 Thn"],
        sc_rows,
        right_cols=(3, 4, 5, 6, 7),
        col_widths=[1.2, 0.78, 0.72, 0.72, 0.9, 0.9, 0.78, 0.5],
        font_size=8.2,
    )
    add_figure(doc, CAP_CHARTS / "chart_03_three_year_scenarios.png", "Gambar 6.3 - Proyeksi Pendapatan, Biaya Operasional, dan Laba Bersih 3 Tahun (Skenario Moderat)", width_in=6.0)

    add_p(
        doc,
        f"Dari sudut pandang klien pemilik villa, nilai ekonomis Villa Revolution sangat kuat. Pada simulasi 1 unit villa dengan tarif {rp(cs['nightly_rate'])} per malam dan okupansi {cs['nights_per_month']} malam per bulan (omzet kotor {rp(cs['gross_monthly_revenue'])}/bulan), jika 70 persen pesanan berasal dari OTA dengan potongan komisi 15 persen, pemilik villa kehilangan {rp(cs['ota_monthly_cost'])} per bulan ({rp(cs['ota_annual_cost'])} per tahun). Dengan beralih ke Paket Pro Villa Revolution (setup {rp(cs['vr_setup_fee'])} + {rp(cs['vr_monthly_fee'])}/bulan, komisi booking 0 persen + gratis promosi di marketplace), pemilik villa menghemat bersih {rp(cs['monthly_net_saving'])} setiap bulan. Biaya setup klien balik modal dalam {cs['client_payback_months']} bulan, menghasilkan penghematan bersih {rp(cs['client_year1_net_saving'])} pada Tahun ke-1 dan {rp(cs['client_year2_net_saving'])} per tahun pada Tahun ke-2 dan seterusnya."
    )
    add_figure(doc, CAP_CHARTS / "chart_04_client_ota_savings.png", "Gambar 6.4 - Perbandingan Beban Biaya Tahunan Pemilik Villa: Komisi OTA 15% vs Paket Pro Villa Revolution", width_in=5.8)

    # =========================================================================
    # BAB 7: SYSTEM ARCHITECTURE, DATABASE & MIDTRANS
    # =========================================================================
    doc.add_page_break()
    add_h1(doc, "7. Arsitektur Sistem, Basis Data, dan Integrasi Midtrans Sandbox")
    add_p(
        doc,
        "Sistem Villa Revolution telah dibangun dan dideploy penuh sebagai layanan produksi demonstrasi pada server panel2 dengan domain HTTPS aktif https://villa.dragonsoof.xyz (reverse proxy Nginx TLS ke layanan systemd Node.js 22 pada port internal 4100) serta aplikasi Android asli VillaRevolution.apk yang terhubung langsung ke REST API yang sama."
    )
    add_figure(doc, CAP_CHARTS / "diagram_01_architecture_erd.png", "Gambar 7.1 - Arsitektur Sistem Full-Stack, Basis Data Relasional 10 Tabel, dan Integrasi Midtrans Sandbox", width_in=6.3)

    add_bullet(doc, "Basis Data Relasional (SQLite WAL - 10 Tabel): ", "Meliputi tabel users, sessions, partners, villas, bookings, template_orders, in_stay_menus, in_stay_requests, reviews, dan payment_callbacks dengan constraint foreign key aktif.")
    add_bullet(doc, "Integrasi Midtrans Sandbox Live (Core API v2 & Webhook SHA-512): ", "Backend membaca kredensial MIDTRANS_SERVER_KEY dan MIDTRANS_CLIENT_KEY dari file .env terproteksi (chmod 600) yang terhubung langsung ke akun Midtrans Sandbox aktif (Merchant ID M928689013). Setiap transaksi booking maupun pembelian paket template membuat tagihan nyata ke https://api.sandbox.midtrans.com/v2/charge untuk memperoleh QRIS EMVCo resmi, nomor Virtual Account (BCA/BNI/BRI), atau tautan GoPay beserta Transaction ID asli. Sinkronisasi status langsung tersedia melalui /v2/{order_id}/status dan setiap callback divalidasi dengan rumus SHA512(order_id + status_code + gross_amount + ServerKey).")
    add_bullet(doc, "Aplikasi Android Native Shell (VillaRevolution.apk): ", "Dikompilasi dengan Kotlin, Android SDK 37, JDK 21, dan Gradle 9.8.2 (ukuran rilis 2,89 MB). Menggunakan header native Botanical Forest (#1B4332), 4 tab navigasi bawah berikon PNG tajam (Jelajah, Pesanan, Menginap, Portal), CookieManager persisten, dukungan pop-up Midtrans, dan layar fallback offline.")

    # =========================================================================
    # BAB 8: QUALITY OBJECTIVES, QA TEST RESULTS & RISK MANAGEMENT
    # =========================================================================
    add_h1(doc, "8. Tujuan Kualitas, Pengujian UAT, dan Audit Anti-AI (Quality Objectives)")
    add_p(
        doc,
        f"Pengujian kualitas dilakukan berlapis mencakup Functional Testing API, User Acceptance Testing (UAT) berbasis 35+ acceptance criteria, pengujian negatif keamanan transaksi, serta audit DOM dan visual secara otomatis terhadap 17 halaman live. Hasil eksekusi otomatis mencatat {UAT['passed']} dari {UAT['total']} skenario UAT API lulus 100 persen dan {DOM['total_pages']} dari {DOM['total_pages']} halaman live lulus audit DOM (0 tag SVG, 0 file SVG, 0 emoji, 0 gambar rusak, 0 horizontal overflow, dan 0 error konsol JavaScript)."
    )
    uat_rows = [
        [c["id"], c["name"], "LULUS" if c["passed"] else "GAGAL", c["detail"]]
        for c in UAT["cases"]
    ]
    add_table(
        doc,
        ["ID Uji", "Skenario Pengujian (UAT & Keamanan)", "Status", "Bukti Hasil Eksekusi Live"],
        uat_rows,
        col_widths=[0.85, 2.7, 0.65, 2.3],
        font_size=8.3,
    )

    add_h2(doc, "8.1 Ringkasan Manajemen Risiko")
    add_table(
        doc,
        ["Risiko Proyek", "Dampak", "Strategi Mitigasi yang Diterapkan", "Status"],
        [
            ["Kendala integrasi payment gateway Midtrans", "Tinggi", "Implementasi langsung Midtrans Core API v2 (/v2/charge, /v2/status) + validasi webhook SHA-512 teruji live pada Merchant M928689013", "Teratasi"],
            ["Double booking saat transaksi bersamaan", "Tinggi", "Pengecekan overlap tanggal di server + kunci sementara 15 menit + auto-expire reaper", "Teratasi"],
            ["Penyalahgunaan bukti transfer palsu / PDF berulang", "Tinggi", "Tolak upload manual (HTTP 403), QR PNG sekali pakai, dan wajib verifikasi KTP oleh pengurus", "Teratasi"],
            ["Scope creep permintaan kustomisasi klien", "Sedang", "Kustomisasi dibatasi lewat panel Pengaturan Template (FR-12) tanpa modifikasi kode", "Terkendali"],
            ["Tampilan aplikasi generik seperti buatan AI", "Sedang", "Aturan ketat 0 SVG, 0 emoji, 15 foto villa asli terverifikasi, 110 ikon PNG, dan audit visual", "Teratasi"],
        ],
        col_widths=[1.8, 0.7, 3.15, 0.85],
        font_size=8.7,
    )

    # =========================================================================
    # BAB 9: CAPTURED LIVE EVIDENCE (WEB APP + ANDROID APK)
    # =========================================================================
    doc.add_page_break()
    add_h1(doc, "9. Dokumentasi Progres dan Tangkapan Layar Live (Web App & Android APK)")
    add_p(
        doc,
        "Seluruh fitur yang dijanjikan dalam dokumen perencanaan telah diimplementasikan secara nyata dan dapat diuji langsung di https://villa.dragonsoof.xyz maupun dengan memasang aplikasi Android di https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk. Berikut adalah dokumentasi tangkapan layar live dari setiap peran pengguna."
    )

    add_table(
        doc,
        ["Peran Pengguna", "Email Login Uji", "Kata Sandi", "Tujuan Demonstrasi Presentasi"],
        [
            ["Tamu (Guest)", "rina.tamu@villarevolution.id", "Tamu1234!", "Jelajah katalog, booking Midtrans, E-Voucher QR, ulasan, Mode Menginap (LHV7K2)"],
            ["Admin Mitra (Lembayung)", "admin@lembayunghill.id", "Admin1234!", "KPI pendapatan, Export CSV, CRUD villa, proses In-Stay, kustomisasi tema live"],
            ["Pengurus Check-in (Staff)", "pengurus@lembayunghill.id", "Staff1234!", "Cari/scan kode LMB-26X7-Q4K9, cocokkan KTP, check-in 1x pakai & check-out"],
            ["Super Admin Platform", "superadmin@villarevolution.id", "Super1234!", "Kelola seluruh mitra, promosi gratis, buku besar SaaS, audit Midtrans, analisis balik modal"],
        ],
        col_widths=[1.45, 1.9, 0.9, 2.25],
        font_size=8.7,
    )

    figures = [
        (CAP_WEB / "02_web_marketplace_catalog.png", "Gambar 9.1 - Etalase 6 Mitra Resmi dan Katalog Marketplace Multi-Villa (8 Unit Aktif dengan Filter Real-Time)"),
        (CAP_WEB / "03_web_whitelabel_teduh.png", "Gambar 9.2 - Bukti Kustomisasi Template White-Label (Etalase Brand Teduh Villa Ubud dengan Warna #8C3B1A)"),
        (CAP_WEB / "04_web_villa_detail_calendar.png", "Gambar 9.3 - Halaman Detail Villa dengan Galeri Foto Asli dan Kalender Ketersediaan Real-Time (Anti Double Booking)"),
        (CAP_WEB / "04b_web_midtrans_checkout.png", "Gambar 9.4 - Modal Pembayaran Midtrans Sandbox Live (Core API v2 - Merchant M928689013, QRIS EMVCo Resmi, Transaction ID Asli, Timer 15 Menit, dan Cek Status Live)"),
        (CAP_WEB / "07_web_evoucher_qr.png", "Gambar 9.5 - E-Voucher Resmi Berisi Kode Booking Unik, Kode Akses In-Stay, dan QR Code PNG Asli"),
        (CAP_WEB / "08_web_instay_active.png", "Gambar 9.6 - Mode Menginap (In-Stay) Aktif dengan Kode LHV7K2 (Info Wi-Fi, Pesan Makanan, dan Status Permintaan)"),
        (CAP_WEB / "05_web_partner_join_plans.png", "Gambar 9.7 - Halaman Onboarding Klien B2B: Paket Template Starter, Pro, Resort + Promosi Gratis di Aplikasi"),
        (CAP_WEB / "09_web_partner_admin_overview.png", "Gambar 9.8 - Dashboard Admin Mitra Lembayung Hill (KPI Pendapatan, Okupansi, Daftar Transaksi, dan Export CSV)"),
        (CAP_WEB / "10_web_partner_admin_template.png", "Gambar 9.9 - Pengaturan Kustomisasi Template Live (FR-12: Nama Brand, Monogram, Warna, Metode Midtrans, & Notifikasi)"),
        (CAP_WEB / "11_web_staff_checkin.png", "Gambar 9.10 - Portal Pengurus Check-in (FR-09: Verifikasi Kode LMB-26X7-Q4K9, Ceklis KTP Wajib, dan Antrean Properti)"),
        (CAP_WEB / "12_web_superadmin_partners.png", "Gambar 9.11 - Konsol Super Admin: Manajemen Mitra, Toggle Promosi Gratis Marketplace, dan Buku Besar Penjualan Template"),
        (CAP_WEB / "13_web_superadmin_finance.png", "Gambar 9.12 - Konsol Super Admin Tab Keuangan: CAPEX Rp 150,7 Juta, Balik Modal 11,92 Bulan, 3 Skenario 3 Tahun, dan Arus Kas Bulanan"),
        (CAP_APK / "apk_showcase_3phones.png", "Gambar 9.13 - Tampilan Aplikasi Android VillaRevolution.apk (2,89 MB): Katalog Marketplace, Detail Villa, dan Mode Menginap"),
    ]
    for img_p, cap in figures:
        add_figure(doc, img_p, cap, width_in=6.15)

    # =========================================================================
    # REFERENCES
    # =========================================================================
    add_h1(doc, "10. Daftar Referensi")
    refs = [
        "[1] CNBC Indonesia. (2026, 2 Februari). Sibuk Bukan Main! Perjalanan Warga RI Pelesiran Tembus 1,2 Miliar. https://www.cnbcindonesia.com/news/20260202130804-4-707361/sibuk-bukan-main-perjalanan-warga-ri-pelesiran-tembus-12-miliar",
        "[2] detikInet. (2025, 6 Agustus). Survei APJII: Pengguna Internet Indonesia 2025 Tembus 229 Juta Jiwa. https://inet.detik.com/telecommunication/d-8047759/survei-apjii-pengguna-internet-indonesia-2025-tembus-229-juta-jiwa",
        "[3] Gizmologi. (2025). Survei Internet Indonesia 2025: Penetrasi Capai 80,66%, Tantangan Ketahanan Digital Masih Besar. https://gizmologi.id/insight/survei-internet-indonesia-2025/",
        "[4] detikJatim. (2025, 15 Oktober). Ini 5 Tips Hindari Penipuan Vila Lewat Medsos yang Lagi Marak di Kota Batu. https://www.detik.com/jatim/berita/d-8162593/ini-5-tips-hindari-penipuan-vila-lewat-medsos-yang-lagi-marak-di-kota-batu",
        "[5] Marchewka, J. T. (2015). Information Technology Project Management: Providing Measurable Organizational Value (5th ed.). Wiley.",
        "[6] Midtrans Documentation. (2026). Core API v2 & HTTP Notification Webhook SHA-512 Signature Verification. https://docs.midtrans.com/",
    ]
    for ref in refs:
        add_p(doc, ref, size=10, space_after=4)

    out_docx = DELIV / "ProgressReport.docx"
    doc.save(out_docx)
    print("PROGRESS REPORT DOCX SAVED:", out_docx, f"({out_docx.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    build_report()
