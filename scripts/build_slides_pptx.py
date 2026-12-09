"""Build Editorial-Motion 16-Slide Final Presentation (Slides.pptx) for Villa Revolution (IF350-2611-B).

Strictly designed for a 10-minute presentation matching Part A Rubric 1:1:
  - Project Summary
  - Project Description
  - Project MOV
  - Scope, Schedule, Budget (incl. Payback Period) & Quality Objectives
  - Live Prototype (Web App Multi-Role + Android APK)

Design craft rules:
  - ZERO SVG, ZERO emoji, ZERO generic AI clichés
  - Warm editorial hospitality palette (Limestone Ivory #F7F4EE, Botanical Forest #1B4332, Charcoal #1C1917, Terracotta #B45309)
  - Smooth OOXML PowerPoint Motion transitions (Fade / Push / Cover) across every slide
  - Real high-res villa photography, 4 crisp 300 DPI financial PNG charts, Architecture diagram, live Web & APK captures, and scannable PNG QR codes.
"""
import json
from pathlib import Path
from PIL import Image, ImageDraw
import qrcode
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml import parse_xml

ROOT = Path(r"C:\villa-revolution")
DELIV = ROOT / "deliverables"
PHOTOS = ROOT / "web" / "public" / "assets" / "photos"
CAP_WEB = ROOT / "captures" / "web"
CAP_APK = ROOT / "captures" / "apk"
CAP_CHARTS = ROOT / "captures" / "charts"
TMP_MEDIA = ROOT / "captures" / "pptx_media"
TMP_MEDIA.mkdir(parents=True, exist_ok=True)

FIN = json.loads((ROOT / "docs" / "financial_summary.json").read_text(encoding="utf-8"))
UAT = json.loads((ROOT / "docs" / "backend_uat_results.json").read_text(encoding="utf-8"))

# Editorial Palette
C_IVORY = RGBColor(247, 244, 238)
C_SAND = RGBColor(239, 234, 224)
C_WHITE = RGBColor(255, 255, 255)
C_INK = RGBColor(28, 25, 23)
C_INK2 = RGBColor(68, 64, 60)
C_MUTED = RGBColor(110, 104, 97)
C_LINE = RGBColor(218, 211, 198)
C_FOREST = RGBColor(27, 67, 50)
C_FOREST_DARK = RGBColor(18, 46, 34)
C_FOREST_SOFT = RGBColor(232, 241, 236)
C_TERRA = RGBColor(180, 83, 9)
C_TERRA_SOFT = RGBColor(254, 243, 230)
C_DARK_BG = RGBColor(23, 25, 28)

FONT_SERIF = "Georgia"
FONT_SANS = "Segoe UI"
FONT_MONO = "Consolas"


def rp(v):
    return "Rp " + f"{int(round(v)):,}".replace(",", ".")


def make_scrimmed_bg(src_photo, out_name, darkness=0.62):
    """Pre-composite full-bleed 16:9 atmospheric photo with rich editorial dark gradient scrim (ZERO SVG)."""
    im = Image.open(src_photo).convert("RGB")
    tw, th = 1920, 1080
    ir, tr = im.width / im.height, tw / th
    if ir > tr:
        nw = int(im.height * tr)
        im = im.crop(((im.width - nw) // 2, 0, (im.width + nw) // 2, im.height))
    else:
        nh = int(im.width / tr)
        im = im.crop((0, (im.height - nh) // 2, im.width, (im.height + nh) // 2))
    im = im.resize((tw, th), Image.Resampling.LANCZOS).convert("RGBA")

    overlay = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    for x in range(tw):
        t = x / tw
        alpha = int(255 * (darkness + 0.25 * (1 - t)))
        alpha = max(95, min(230, alpha))
        od.line([(x, 0), (x, th)], fill=(18, 30, 24, alpha))
    out = Image.alpha_composite(im, overlay).convert("RGB")
    dst = TMP_MEDIA / out_name
    out.save(dst, "JPEG", quality=90)
    return dst


def make_qr_png(url, out_name):
    qr = qrcode.QRCode(version=2, box_size=10, border=2)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#1B4332", back_color="#FFFFFF")
    dst = TMP_MEDIA / out_name
    img.save(dst)
    return dst


def add_transition(slide, kind="fade"):
    """Inject clean OOXML motion transition into PowerPoint slide."""
    ns = 'xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"'
    if kind == "push_left":
        xml = f'<p:transition {ns} spd="med" advClick="1"><p:push dir="l"/></p:transition>'
    elif kind == "cover":
        xml = f'<p:transition {ns} spd="med" advClick="1"><p:cover dir="l"/></p:transition>'
    elif kind == "wipe":
        xml = f'<p:transition {ns} spd="med" advClick="1"><p:wipe dir="l"/></p:transition>'
    else:
        xml = f'<p:transition {ns} spd="med" advClick="1"><p:fade/></p:transition>'
    slide._element.append(parse_xml(xml))


def set_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def rect(slide, x, y, w, h, fill=C_WHITE, line=None, radius=False, line_pt=1.0):
    shape_type = MSO_SHAPE.ROUNDED_RECTANGLE if radius else MSO_SHAPE.RECTANGLE
    sh = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    if radius:
        try:
            sh.adjustments[0] = 0.06
        except Exception:
            pass
    if fill is not None:
        sh.fill.solid()
        sh.fill.fore_color.rgb = fill
    else:
        sh.fill.background()
    if line is not None:
        sh.line.color.rgb = line
        sh.line.width = Pt(line_pt)
    else:
        sh.line.fill.background()
    return sh


def txt(slide, x, y, w, h, text, size=14, font=FONT_SANS, color=C_INK, bold=False, italic=False, align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = Inches(0.04)
    tf.margin_right = Inches(0.04)
    tf.margin_top = Inches(0.02)
    tf.margin_bottom = Inches(0.02)
    lines = str(text).split("\n")
    for idx, line in enumerate(lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = align
        p.space_after = Pt(3)
        r = p.add_run()
        r.text = line
        r.font.name = font
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.italic = italic
        r.font.color.rgb = color
    return tb


def fit_picture(slide, img_path, x, y, max_w, max_h, frame_color=C_LINE):
    im = Image.open(img_path)
    ir = im.width / im.height
    box_r = max_w / max_h
    if ir > box_r:
        w = max_w
        h = max_w / ir
    else:
        h = max_h
        w = max_h * ir
    px = x + (max_w - w) / 2
    py = y + (max_h - h) / 2
    if frame_color is not None:
        rect(slide, px - 0.03, py - 0.03, w + 0.06, h + 0.06, fill=C_WHITE, line=frame_color, line_pt=0.9)
    slide.shapes.add_picture(str(img_path), Inches(px), Inches(py), width=Inches(w), height=Inches(h))


def editorial_header(slide, section_tag, title, subtitle, presenter, slide_num):
    set_bg(slide, C_IVORY)
    # Top thin architectural forest accent bar
    rect(slide, 0, 0, 13.333, 0.08, fill=C_FOREST)
    # Section eyebrow + Presenter pill
    txt(slide, 0.6, 0.28, 7.5, 0.28, section_tag.upper(), size=10, font=FONT_MONO, color=C_FOREST, bold=True)
    pill = rect(slide, 9.55, 0.24, 3.18, 0.32, fill=C_SAND, line=C_LINE, radius=True, line_pt=0.8)
    txt(slide, 9.6, 0.27, 3.08, 0.26, presenter, size=9.5, font=FONT_SANS, color=C_INK2, bold=True, align=PP_ALIGN.CENTER)
    # Editorial serif headline
    txt(slide, 0.6, 0.56, 11.8, 0.58, title, size=26, font=FONT_SERIF, color=C_INK, bold=True)
    if subtitle:
        txt(slide, 0.6, 1.12, 11.8, 0.34, subtitle, size=11.5, font=FONT_SANS, color=C_MUTED)
    rect(slide, 0.6, 1.50, 12.13, 0.015, fill=C_LINE)
    # Bottom minimalist editorial footer
    rect(slide, 0.6, 7.05, 12.13, 0.012, fill=C_LINE)
    txt(slide, 0.6, 7.11, 8.5, 0.26, "VILLA REVOLUTION  |  Kelompok KonfirmasiPembayaran  |  IF350-2611-B  |  https://villa.dragonsoof.xyz", size=8.5, font=FONT_MONO, color=C_MUTED)
    txt(slide, 11.7, 7.11, 1.03, 0.26, f"{slide_num:02d} / 16", size=9, font=FONT_MONO, color=C_FOREST, bold=True, align=PP_ALIGN.RIGHT)


def add_styled_table(slide, x, y, w, h, headers, rows, col_ratios=None, font_size=9.5, right_cols=()):
    tbl_shape = slide.shapes.add_table(1 + len(rows), len(headers), Inches(x), Inches(y), Inches(w), Inches(h))
    tbl = tbl_shape.table
    if col_ratios:
        tot = sum(col_ratios)
        for j, r in enumerate(col_ratios):
            tbl.columns[j].width = Inches(w * (r / tot))
    for j, hdr in enumerate(headers):
        cell = tbl.cell(0, j)
        cell.fill.solid()
        cell.fill.fore_color.rgb = C_FOREST
        cell.vertical_anchor = MSO_ANCHOR.MIDDLE
        p = cell.text_frame.paragraphs[0]
        p.alignment = PP_ALIGN.RIGHT if j in right_cols else PP_ALIGN.LEFT
        run = p.add_run()
        run.text = str(hdr)
        run.font.name = FONT_SANS
        run.font.size = Pt(font_size)
        run.font.bold = True
        run.font.color.rgb = C_WHITE
    for i, row in enumerate(rows):
        is_hi = isinstance(row[0], str) and (row[0].startswith("TOTAL") or row[0].startswith("Moderat"))
        bg = C_FOREST_SOFT if is_hi else (C_WHITE if i % 2 == 0 else C_SAND)
        for j, val in enumerate(row):
            cell = tbl.cell(i + 1, j)
            cell.fill.solid()
            cell.fill.fore_color.rgb = bg
            cell.vertical_anchor = MSO_ANCHOR.MIDDLE
            p = cell.text_frame.paragraphs[0]
            p.alignment = PP_ALIGN.RIGHT if j in right_cols else PP_ALIGN.LEFT
            run = p.add_run()
            run.text = str(val)
            run.font.name = FONT_MONO if j in right_cols else FONT_SANS
            run.font.size = Pt(font_size)
            run.font.bold = is_hi or (j == 0)
            run.font.color.rgb = C_FOREST if is_hi else C_INK
    return tbl_shape


def build_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    blank = prs.slide_layouts[6]

    cover_bg = make_scrimmed_bg(PHOTOS / "hero-main.jpg", "cover_bg.jpg", darkness=0.58)
    close_bg = make_scrimmed_bg(PHOTOS / "villa-lembayung-2.jpg", "close_bg.jpg", darkness=0.66)
    qr_web = make_qr_png("https://villa.dragonsoof.xyz", "qr_web_live.png")
    qr_apk = make_qr_png("https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk", "qr_apk_live.png")

    mod = FIN["scenarios"]["moderat"]
    cs = FIN["client_savings"]

    # =========================================================================
    # SLIDE 1: FULL-BLEED ARCHITECTURAL COVER
    # =========================================================================
    s1 = prs.slides.add_slide(blank)
    add_transition(s1, "fade")
    s1.shapes.add_picture(str(cover_bg), 0, 0, width=Inches(13.333), height=Inches(7.5))
    rect(s1, 0.7, 0.72, 0.72, 0.72, fill=C_FOREST, line=RGBColor(180, 210, 195), radius=True, line_pt=1.2)
    txt(s1, 0.7, 0.85, 0.72, 0.48, "VR", size=22, font=FONT_SERIF, color=C_WHITE, bold=True, align=PP_ALIGN.CENTER)
    txt(s1, 1.58, 0.82, 6.5, 0.28, "FINAL PROJECT PRESENTATION  |  IF350-2611-B  |  10 MINUTES", size=10.5, font=FONT_MONO, color=RGBColor(216, 232, 223), bold=True)
    txt(s1, 1.58, 1.09, 6.5, 0.28, "Universitas Multimedia Nusantara  -  Kelompok KonfirmasiPembayaran", size=11, font=FONT_SANS, color=RGBColor(230, 226, 218))

    txt(s1, 0.7, 2.05, 8.6, 1.35, "Villa Revolution", size=54, font=FONT_SERIF, color=C_WHITE, bold=True)
    txt(s1, 0.7, 3.25, 8.2, 1.05, "Platform Template Booking Villa White-Label dengan Promosi Gratis di Marketplace, Pembayaran Midtrans Sandbox, dan Aplikasi Android.", size=18.5, font=FONT_SANS, color=RGBColor(242, 239, 232))

    # Bottom metric strip on cover
    rect(s1, 0.7, 4.78, 8.4, 0.02, fill=RGBColor(190, 185, 175))
    cover_kpis = [
        ("6 Mitra / 8 Unit", "Live di Marketplace"),
        ("0% Komisi", "Booking Langsung"),
        (f"Bulan ke-{mod['payback_months']}", "Balik Modal Target"),
        ("Web + APK", "Siap Uji Langsung"),
    ]
    for i, (big, sub) in enumerate(cover_kpis):
        kx = 0.7 + i * 2.18
        txt(s1, kx, 5.00, 2.10, 0.38, big, size=14.5, font=FONT_MONO, color=C_WHITE, bold=True)
        txt(s1, kx, 5.42, 2.10, 0.35, sub, size=10.5, font=FONT_SANS, color=RGBColor(212, 206, 196))

    # Right clean live access card on cover
    rect(s1, 9.75, 1.95, 2.95, 4.15, fill=C_IVORY, line=C_LINE, radius=True)
    txt(s1, 9.95, 2.15, 2.55, 0.28, "AKSES LIVE PROTOTYPE", size=9.5, font=FONT_MONO, color=C_FOREST, bold=True, align=PP_ALIGN.CENTER)
    s1.shapes.add_picture(str(qr_web), Inches(10.22), Inches(2.52), width=Inches(2.0), height=Inches(2.0))
    txt(s1, 9.9, 4.65, 2.65, 0.35, "https://villa.dragonsoof.xyz", size=11, font=FONT_MONO, color=C_INK, bold=True, align=PP_ALIGN.CENTER)
    txt(s1, 9.9, 5.05, 2.65, 0.85, "Scan QR untuk membuka Web App atau mengunduh VillaRevolution.apk secara langsung.", size=9.8, font=FONT_SANS, color=C_MUTED, align=PP_ALIGN.CENTER)

    txt(s1, 0.7, 6.72, 11.9, 0.35, "Fairuuz (PM)   |   Matthew (FE)   |   Anggirah (BE)   |   Farras (QA)   |   Jellvin (UI/UX)", size=11, font=FONT_SANS, color=RGBColor(216, 232, 223), bold=True)

    # =========================================================================
    # SLIDE 2: TEAM ROLES & 10-MINUTE PRESENTATION FLOW
    # =========================================================================
    s2 = prs.slides.add_slide(blank)
    add_transition(s2, "push_left")
    editorial_header(s2, "00  |  TIM & STRUKTUR PRESENTASI", "Tim KonfirmasiPembayaran & Alur 10 Menit", "Seluruh 5 anggota tim mempresentasikan kontribusi sesuai peran dengan bukti nyata dari Progress Report dan Live Prototype.", "Semua Anggota (0:30)", 2)

    members = [
        ("01", "PROJECT MANAGER", "Muhammad Fairuuz Bahii Syah", "Project Summary, Description, MOV, Schedule & Manajemen Risiko (3:30)", "Slide 3-6, 9"),
        ("02", "BACKEND DEVELOPER", "I Made Anggirah Kesa", "Arsitektur Full-Stack, Midtrans SHA-512, Analisis Keuangan & Balik Modal (2:45)", "Slide 7-8, 10-12"),
        ("03", "QUALITY ASSURANCE", "Farras Ghazam Hanel", "Tujuan Kualitas, 18/18 Uji UAT Otomatis, Audit Anti-AI & Risiko (1:00)", "Slide 13"),
        ("04", "UI/UX DESIGNER", "Jellvin Jomerin", "Konsep Desain Editorial Non-AI, White-Label & Mode Menginap (1:00)", "Slide 14-15"),
        ("05", "FRONTEND DEVELOPER", "Matthew Aziel Larumunde", "Demo Live Web App Multi-Peran & Aplikasi Android APK (1:15)", "Slide 7, 14-15"),
    ]
    for i, (num, role, name, desc, sl) in enumerate(members):
        y = 1.78 + i * 0.99
        rect(s2, 0.6, y, 12.13, 0.86, fill=C_WHITE, line=C_LINE, radius=True)
        rect(s2, 0.6, y, 0.72, 0.86, fill=C_FOREST if i % 2 == 0 else C_TERRA)
        txt(s2, 0.6, y + 0.24, 0.72, 0.4, num, size=18, font=FONT_MONO, color=C_WHITE, bold=True, align=PP_ALIGN.CENTER)
        txt(s2, 1.5, y + 0.11, 2.3, 0.24, role, size=9, font=FONT_MONO, color=C_FOREST, bold=True)
        txt(s2, 1.5, y + 0.36, 3.3, 0.36, name, size=13.5, font=FONT_SERIF, color=C_INK, bold=True)
        txt(s2, 4.95, y + 0.19, 5.95, 0.52, desc, size=11, font=FONT_SANS, color=C_INK2)
        rect(s2, 11.1, y + 0.24, 1.4, 0.38, fill=C_SAND, line=C_LINE, radius=True)
        txt(s2, 11.1, y + 0.3, 1.4, 0.26, sl, size=9.5, font=FONT_MONO, color=C_INK, bold=True, align=PP_ALIGN.CENTER)

    # =========================================================================
    # SLIDE 3: PART A.1 - PROJECT SUMMARY
    # =========================================================================
    s3 = prs.slides.add_slide(blank)
    add_transition(s3, "push_left")
    editorial_header(s3, "01  |  PROJECT SUMMARY", "Ringkasan Proyek: SaaS Template + Promosi Gratis", "Satu produk sistem booking villa yang langsung memberdayakan pemilik villa tanpa potongan komisi OTA.", "Fairuuz - PM (1:00)", 3)

    # Left narrative column
    rect(s3, 0.6, 1.75, 6.2, 5.05, fill=C_WHITE, line=C_LINE, radius=True)
    txt(s3, 0.85, 1.98, 5.7, 0.3, "KONSEP BISNIS TERPADU", size=10, font=FONT_MONO, color=C_FOREST, bold=True)
    txt(s3, 0.85, 2.32, 5.7, 0.85, "Beli Template White-Label, Langsung Tayang Gratis di Aplikasi Villa Revolution.", size=18, font=FONT_SERIF, color=C_INK, bold=True)
    bullets_s3 = [
        ("White-Label Instan: ", "Setiap mitra villa mendapat etalase berbrand sendiri (logo, warna, unit, tarif) dan Dashboard Admin tanpa perlu coding."),
        ("Promosi Gratis Marketplace: ", "Begitu paket template aktif via Midtrans, seluruh unit villa mitra otomatis tampil di katalog Web & Aplikasi Android Villa Revolution."),
        ("0% Komisi Booking: ", "Pemilik villa hanya membayar biaya setup dan langganan bulanan ringan, bebas potongan komisi OTA 15 sampai 18%."),
        ("Transaksi Aman End-to-End: ", "Kunci tanggal 15 menit, pembayaran Midtrans QRIS/VA terverifikasi SHA-512, E-Voucher QR 1x pakai, dan Mode Menginap In-Stay."),
    ]
    yy = 3.25
    for lead, body in bullets_s3:
        rect(s3, 0.85, yy + 0.08, 0.1, 0.1, fill=C_TERRA)
        txt(s3, 1.08, yy, 5.45, 0.8, f"{lead}{body}", size=11, font=FONT_SANS, color=C_INK2)
        yy += 0.86

    # Right 4 KPI editorial cards
    kpis_s3 = [
        ("MODAL AWAL (CAPEX)", rp(FIN["total_capex"]), "Pengembangan 16 minggu (5 personel + infra + kontingensi 10%)", C_FOREST),
        ("BALIK MODAL TARGET", f"Bulan ke-{mod['payback_months']}", f"BEP operasional rutin di {FIN['operational_bep_clients']} klien aktif (Bulan ke-{mod['operational_bep_month']})", C_TERRA),
        ("BALIK MODAL KLIEN VILLA", f"{cs['client_payback_months']} Bulan", f"Hemat bersih {rp(cs['client_year2_net_saving'])}/thn dibanding komisi OTA 15%", C_FOREST),
        ("STATUS DELIVERABLE", "100% Live & Teruji", "Web App HTTPS + Android APK 2,89 MB + 18/18 UAT Lulus", C_INK),
    ]
    for i, (lbl, val, note, accent) in enumerate(kpis_s3):
        col = i % 2
        row = i // 2
        kx = 7.05 + col * 2.92
        ky = 1.75 + row * 2.62
        rect(s3, kx, ky, 2.75, 2.42, fill=C_WHITE, line=C_LINE, radius=True)
        rect(s3, kx, ky, 2.75, 0.08, fill=accent)
        txt(s3, kx + 0.18, ky + 0.24, 2.4, 0.26, lbl, size=9, font=FONT_MONO, color=C_MUTED, bold=True)
        txt(s3, kx + 0.18, ky + 0.62, 2.4, 0.55, val, size=21, font=FONT_MONO, color=accent, bold=True)
        txt(s3, kx + 0.18, ky + 1.32, 2.4, 0.92, note, size=10.5, font=FONT_SANS, color=C_INK2)

    # =========================================================================
    # SLIDE 4: PART A.2 - PROJECT DESCRIPTION (LATAR BELAKANG)
    # =========================================================================
    s4 = prs.slides.add_slide(blank)
    add_transition(s4, "push_left")
    editorial_header(s4, "02  |  PROJECT DESCRIPTION", "Latar Belakang Masalah Industri Villa di Indonesia", "Referensi Progress Report Bab 2: data resmi BPS (2026), APJII (2025), dan laporan Polres Batu (2025).", "Fairuuz - PM (1:00)", 4)

    # Left: 4 verified macro stats
    txt(s4, 0.6, 1.72, 5.5, 0.3, "FAKTA PASAR WISATA DIGITAL INDONESIA", size=10, font=FONT_MONO, color=C_FOREST, bold=True)
    stats_s4 = [
        ("1,2 Miliar", "Perjalanan wisatawan nusantara 2025, naik 17,55% YoY (BPS / CNBC Indonesia 2026)."),
        ("80,66%", "Penetrasi internet nasional mencapai 229 juta jiwa (Survei APJII 2025)."),
        ("83,39%", "Pengguna internet Indonesia mengakses layanan digital melalui smartphone (APJII 2025)."),
        ("24,89%", "Penipuan online menjadi ancaman digital tertinggi, termasuk akun sewa villa palsu (Polres Batu 2025)."),
    ]
    for i, (num, desc) in enumerate(stats_s4):
        sy = 2.12 + i * 1.18
        rect(s4, 0.6, sy, 5.65, 1.02, fill=C_WHITE, line=C_LINE, radius=True)
        txt(s4, 0.82, sy + 0.22, 1.95, 0.5, num, size=22, font=FONT_MONO, color=C_TERRA if i == 3 else C_FOREST, bold=True)
        txt(s4, 2.82, sy + 0.16, 3.25, 0.72, desc, size=10.2, font=FONT_SANS, color=C_INK2)

    # Right: 4 core field problems
    txt(s4, 6.55, 1.72, 6.1, 0.3, "EMPAT MASALAH NYATA DI LAPANGAN", size=10, font=FONT_MONO, color=C_TERRA, bold=True)
    probs = [
        ("01", "Pemesanan Manual via WhatsApp & Instagram", "Pemilik harus membalas chat satu per satu sehingga respons lambat dan berisiko kehilangan calon tamu."),
        ("02", "Pencatatan Kalender Manual Rawan Double Booking", "Pesanan masuk dari banyak kanal tanpa kunci ketersediaan real-time menyebabkan bentrok jadwal menginap."),
        ("03", "Komisi OTA 15-18% Menggerus Margin Pemilik", "Pemilik villa tidak memiliki kendali atas brand maupun data pelanggan, sementara biaya bikin aplikasi sendiri mahal."),
        ("04", "Penipuan Sewa Villa & Penyalahgunaan Bukti PDF", "Akun medsos palsu mencatut nama villa dan bukti transfer/PDF mudah dipalsukan tanpa validasi gateway."),
    ]
    for i, (no, title, desc) in enumerate(probs):
        py = 2.12 + i * 1.18
        rect(s4, 6.55, py, 6.18, 1.02, fill=C_SAND, line=C_LINE, radius=True)
        rect(s4, 6.55, py, 0.56, 1.02, fill=C_INK)
        txt(s4, 6.55, py + 0.3, 0.56, 0.4, no, size=14, font=FONT_MONO, color=C_WHITE, bold=True, align=PP_ALIGN.CENTER)
        txt(s4, 7.28, py + 0.12, 5.25, 0.28, title, size=11.5, font=FONT_SERIF, color=C_INK, bold=True)
        txt(s4, 7.28, py + 0.44, 5.25, 0.52, desc, size=10, font=FONT_SANS, color=C_INK2)

    # =========================================================================
    # SLIDE 5: PROJECT DESCRIPTION - SOLUSI MULTI-MITRA & WHITE-LABEL
    # =========================================================================
    s5 = prs.slides.add_slide(blank)
    add_transition(s5, "fade")
    editorial_header(s5, "02  |  PROJECT DESCRIPTION - SOLUSI", "Arsitektur Produk: Marketplace + Etalase White-Label", "Bukti live: satu basis sistem melayani katalog gabungan 6 mitra sekaligus etalase berbrand unik tiap klien.", "Fairuuz - PM (0:45)", 5)

    fit_picture(s5, CAP_WEB / "01_web_marketplace_hero.png", 0.6, 1.72, 5.9, 3.8)
    txt(s5, 0.6, 5.62, 5.9, 0.28, "1. Aplikasi Marketplace Villa Revolution (Promosi Gratis Mitra)", size=11.5, font=FONT_SERIF, color=C_FOREST, bold=True)
    txt(s5, 0.6, 5.92, 5.9, 0.9, "Menampung seluruh villa aktif milik klien dari berbagai destinasi (Batu, Ubud, Canggu, Lembang, Puncak, Jogja) dengan pencarian real-time dan filter lintas properti.", size=10.2, font=FONT_SANS, color=C_INK2)

    fit_picture(s5, CAP_WEB / "03_web_whitelabel_teduh.png", 6.83, 1.72, 5.9, 3.8)
    txt(s5, 6.83, 5.62, 5.9, 0.28, "2. Etalase White-Label Khusus Klien (/v/teduh-ubud)", size=11.5, font=FONT_SERIF, color=C_TERRA, bold=True)
    txt(s5, 6.83, 5.92, 5.9, 0.9, "Warna tema (#8C3B1A), monogram (TU), tagline, unit villa, metode bayar Midtrans, hingga menu In-Stay berubah langsung dari Dashboard Admin tanpa ubah kode (FR-12).", size=10.2, font=FONT_SANS, color=C_INK2)

    # =========================================================================
    # SLIDE 6: PART A.3 - PROJECT MOV (MEASURABLE ORGANIZATIONAL VALUE)
    # =========================================================================
    s6 = prs.slides.add_slide(blank)
    add_transition(s6, "push_left")
    editorial_header(s6, "03  |  PROJECT MOV", "Measurable Organizational Value (Kerangka Marchewka)", "Target nilai organisasi terukur yang menjadi kompas keputusan ruang lingkup, anggaran, dan kualitas proyek.", "Fairuuz - PM (1:00)", 6)

    rect(s6, 0.6, 1.68, 12.13, 0.88, fill=C_FOREST, radius=True)
    txt(
        s6, 0.85, 1.78, 11.65, 0.68,
        "PERNYATAAN MOV: Menekan ketergantungan komisi OTA minimal 50% bagi pemilik villa mitra melalui template white-label + promosi gratis marketplace, menurunkan double booking menjadi 0%, dan mencapai balik modal pengembang (Rp 100,98 jt) di bawah 12 bulan.",
        size=11.5, font=FONT_SANS, color=C_WHITE, bold=True,
    )

    add_styled_table(
        s6, 0.6, 2.74, 12.13, 4.05,
        ["Area Dampak", "Nilai Diharapkan", "Metrik Terukur", "Target 6 Bulan", "Target 12 Bulan", "Target 36 Bulan"],
        [
            ["Finansial (Platform)", "Pendapatan SaaS & balik modal cepat", "Mitra aktif & arus kas kumulatif", "15 mitra aktif; dekati BEP rutin", "36 mitra; balik modal Bulan ke-9,95", "118 mitra; laba Rp 1,53 M (NPV Rp 1,16 M)"],
            ["Ekonomi (Mitra Villa)", "Bebas potongan komisi OTA 15%", "Rasio penghematan biaya kanal", ">= 40% pesanan lewat kanal resmi", "Balik modal setup klien 3,1 bulan", "Hemat Rp 17,46 juta/tahun per villa"],
            ["Operasional", "Otomasi booking & check-in", "Insiden double booking & SLA bayar", "0 double booking; callback < 15 dtk", "100% check-in terverifikasi QR+KTP", "Uptime sistem >= 99,5% lintas mitra"],
            ["Sosial & Kepercayaan", "Eliminasi akun palsu & fraud", "Validitas bayar & rating tamu", "0 bukti manual (wajib SHA-512)", "Rata-rata ulasan mitra >= 4,6 / 5,0", "Ekosistem > 100 villa resmi terverifikasi"],
        ],
        col_ratios=[1.25, 1.4, 1.4, 1.35, 1.4, 1.6],
        font_size=9.2,
    )

    # =========================================================================
    # SLIDE 7: PART A.4 - SCOPE & TECHNICAL ARCHITECTURE
    # =========================================================================
    s7 = prs.slides.add_slide(blank)
    add_transition(s7, "push_left")
    editorial_header(s7, "04A  |  SCOPE & ARSITEKTUR SISTEM", "Ruang Lingkup (14 FR + 6 NFR) & Arsitektur Full-Stack", "Seluruh requirement diterjemahkan menjadi layanan live Node.js 22 + SQLite WAL 10 tabel + Midtrans Sandbox + Android APK.", "Matthew & Anggirah (1:00)", 7)

    fit_picture(s7, CAP_CHARTS / "diagram_01_architecture_erd.png", 0.6, 1.65, 12.13, 5.25)

    # =========================================================================
    # SLIDE 8: ANTI-FRAUD BOOKING & MIDTRANS SANDBOX ENGINE
    # =========================================================================
    s8 = prs.slides.add_slide(blank)
    add_transition(s8, "fade")
    editorial_header(s8, "04A  |  LOGIKA TRANSAKSI & KEAMANAN (FR-05 s.d. FR-09)", "Integrasi Midtrans Sandbox & Pengamanan Transaksi", "Tiga pengaman utama backend untuk memutus celah double booking, bukti transfer palsu, dan duplikasi voucher.", "Anggirah - BE (0:45)", 8)

    # Top 3 security guards
    guards = [
        ("1. Kunci Tanggal 15 Menit (FR-05)", "Validasi overlap di database + auto-expire reaper melepas tanggal otomatis jika tidak dibayar dalam 15 menit (TC-05-03)."),
        ("2. Callback SHA-512 Midtrans (FR-07 / NFR-05)", "Upload bukti manual ditolak server (HTTP 403). Status Lunas hanya sah lewat verifikasi signature SHA-512 resmi."),
        ("3. E-Voucher PNG QR 1x Pakai + KTP (FR-09)", "QR dibangkitkan server sebagai PNG murni (nol SVG). Setelah check-in & cek KTP, kode otomatis hangus (TC-07-03)."),
    ]
    for i, (gt, gd) in enumerate(guards):
        gx = 0.6 + i * 4.11
        rect(s8, gx, 1.68, 3.91, 1.38, fill=C_WHITE, line=C_LINE, radius=True)
        rect(s8, gx, 1.68, 3.91, 0.07, fill=C_FOREST if i != 1 else C_TERRA)
        txt(s8, gx + 0.16, 1.84, 3.6, 0.3, gt, size=10.5, font=FONT_SERIF, color=C_INK, bold=True)
        txt(s8, gx + 0.16, 2.18, 3.6, 0.82, gd, size=9.6, font=FONT_SANS, color=C_INK2)

    fit_picture(s8, CAP_WEB / "04b_web_midtrans_checkout.png", 0.6, 3.24, 5.9, 3.62)
    fit_picture(s8, CAP_WEB / "07_web_evoucher_qr.png", 6.83, 3.24, 5.9, 3.62)

    # =========================================================================
    # SLIDE 9: PART A.4 - SCHEDULE, WBS & SCRUM (JIRA)
    # =========================================================================
    s9 = prs.slides.add_slide(blank)
    add_transition(s9, "push_left")
    editorial_header(s9, "04B  |  SCHEDULE OBJECTIVES", "Jadwal 16 Minggu, 8 Sprint Scrum & WBS (Jira)", "24 Agustus - 13 Desember 2026 | 7 Fase WBS (84+ task) | 48 Task Critical Path tanpa waktu longgar.", "Fairuuz - PM (0:45)", 9)

    add_styled_table(
        s9, 0.6, 1.72, 12.13, 4.45,
        ["Sprint", "Periode (2026)", "Fase WBS & Fokus Pengerjaan", "Milestone / Output", "Status"],
        [
            ["Sprint 1", "24 Ags - 06 Sep", "1.0 Inisiasi & 2.0 Analisis Kebutuhan (14 hari)", "Charter, 12 FR, 6 NFR, 35 AC, Use Case", "Selesai"],
            ["Sprint 2", "07 Sep - 20 Sep", "3.0 Perencanaan & 4.0 Desain (19 hari)", "WBS, Gantt, Budget, Risiko, ERD, UI Guide", "Selesai"],
            ["Sprint 3", "21 Sep - 04 Okt", "5.1 Pengembangan Inti (Setup, Auth, CRUD, Katalog)", "FR-01, FR-02, FR-03 + Sprint Review 3", "Selesai"],
            ["Sprint 4", "05 Okt - 18 Okt", "5.2 Detail Villa, Kalender 15m, Template Live", "FR-04, FR-05, FR-12 + Sprint Review 4", "Selesai"],
            ["Sprint 5", "19 Okt - 01 Nov", "5.3 Integrasi Midtrans Sandbox, E-Voucher & Notif", "FR-06, FR-07, FR-08 + Sprint Review 5", "Selesai"],
            ["Sprint 6", "02 Nov - 15 Nov", "5.4 Check-in Pengurus, Review, Admin & In-Stay", "FR-09, FR-10, FR-11 + Mode Menginap", "Selesai"],
            ["Sprint 7", "16 Nov - 29 Nov", "6.0 Testing E2E, Build Android APK & Audit Anti-AI", "18/18 UAT API, 17/17 DOM, APK 2,89 MB", "Selesai"],
            ["Sprint 8", "30 Nov - 13 Des", "7.0 Dokumentasi, Model Keuangan, Laporan & Demo", "ProgressReport, Slides, Links & ZIP Final", "Finalisasi"],
        ],
        col_ratios=[0.85, 1.45, 3.4, 2.7, 0.9],
        font_size=9.2,
    )

    rect(s9, 0.6, 6.32, 12.13, 0.56, fill=C_FOREST_SOFT, line=C_LINE, radius=True)
    txt(s9, 0.8, 6.44, 11.7, 0.34, "Jalur Kritis (Critical Path): 48 task berurutan dari 1.1 Inisiasi sampai 7.6 Serah Terima. Keterlambatan 1 hari pada jalur kritis langsung menggeser tanggal rilis; mitigasi dilakukan lewat sprint review tiap 14 hari & pelacakan papan Jira (Epic VR-17 s.d. VR-23).", size=9.6, font=FONT_SANS, color=C_FOREST, bold=True)

    # =========================================================================
    # SLIDE 10: PART A.4 - BUDGET OBJECTIVES (CAPEX, OPEX & PRICING)
    # =========================================================================
    s10 = prs.slides.add_slide(blank)
    add_transition(s10, "push_left")
    editorial_header(s10, "04C  |  BUDGET OBJECTIVES", "Struktur Modal Awal (CAPEX), OPEX & Paket Harga", "Anggaran pengembangan 16 minggu sebesar Rp 100.980.000 dengan biaya tetap operasional Rp 9.500.000/bulan.", "Anggirah - BE (0:45)", 10)

    fit_picture(s10, CAP_CHARTS / "chart_01_capex_breakdown.png", 0.6, 1.72, 6.35, 3.45)

    # Bottom left OPEX summary box
    rect(s10, 0.6, 5.32, 6.35, 1.54, fill=C_WHITE, line=C_LINE, radius=True)
    txt(s10, 0.82, 5.45, 5.9, 0.28, "STRUKTUR BIAYA OPERASIONAL (PASCA GO-LIVE)", size=9.5, font=FONT_MONO, color=C_FOREST, bold=True)
    txt(s10, 0.82, 5.76, 5.9, 0.98,
        "Fixed OPEX: Rp 9.500.000 / bln (VPS Rp 1,25 jt + WA/SMTP Rp 0,45 jt + Maintenance Rp 4,5 jt + Marketing Rp 2,5 jt + Ops Rp 0,8 jt).\n"
        "Biaya Variabel: Rp 75.000 / klien aktif / bln + Rp 350.000 onboarding klien baru.\n"
        "BEP Operasional Rutin: 16 klien aktif (margin rutin Rp 600.000 / klien / bulan).",
        size=9.8, font=FONT_SANS, color=C_INK2)

    # Right column: SaaS Pricing Table
    txt(s10, 7.2, 1.72, 5.5, 0.28, "MODEL PENDAPATAN SAAS (+ PROMOSI GRATIS)", size=10, font=FONT_MONO, color=C_TERRA, bold=True)
    add_styled_table(
        s10, 7.2, 2.08, 5.53, 3.08,
        ["Paket", "Setup Awal", "Langganan/Bln", "Bauran"],
        [
            ["Starter (1 Unit)", "Rp 2.500.000", "Rp 450.000", "50%"],
            ["Pro (3 Unit + In-Stay)", "Rp 4.500.000", "Rp 750.000", "35%"],
            ["Resort (10 Unit + Feat.)", "Rp 7.500.000", "Rp 1.250.000", "15%"],
            ["Rata-rata ARPU", "Rp 3.950.000", "Rp 675.000", "100%"],
        ],
        col_ratios=[1.85, 1.25, 1.35, 0.7],
        font_size=9.2,
        right_cols=(1, 2, 3),
    )

    rect(s10, 7.2, 5.32, 5.53, 1.54, fill=C_TERRA_SOFT, line=C_LINE, radius=True)
    txt(s10, 7.42, 5.45, 5.1, 0.28, "KEUNGGULAN MODEL B2B + B2B2C", size=9.5, font=FONT_MONO, color=C_TERRA, bold=True)
    txt(s10, 7.42, 5.76, 5.1, 0.98,
        "1. Cashflow cepat dari Setup Fee di awal akuisisi klien.\n"
        "2. Pendapatan berulang (MRR) stabil menutup OPEX mulai Bulan ke-7.\n"
        "3. Pajak dihitung realistis: PPh Final UMKM 0,5% (PP 55/2022) + churn 2%/bln.",
        size=9.8, font=FONT_SANS, color=C_INK)

    # =========================================================================
    # SLIDE 11: PAYBACK PERIOD ("BALIK MODAL BERAPA LAMA?") & 3-YEAR PROJECTION
    # =========================================================================
    s11 = prs.slides.add_slide(blank)
    add_transition(s11, "fade")
    editorial_header(s11, "04C  |  ANALISIS BALIK MODAL (PAYBACK PERIOD)", "Modal Rp 100,98 Juta Kembali pada Bulan ke-9,95", "Simulasi arus kas bulanan 36 bulan dengan 3 skenario pertumbuhan, NPV (diskonto 10%), IRR, dan ROI.", "Anggirah - BE (1:00)", 11)

    fit_picture(s11, CAP_CHARTS / "chart_02_payback_cashflow.png", 0.6, 1.66, 6.25, 3.42)
    fit_picture(s11, CAP_CHARTS / "chart_03_three_year_scenarios.png", 7.05, 1.66, 5.68, 3.42)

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
    add_styled_table(
        s11, 0.6, 5.22, 12.13, 1.68,
        ["Skenario", "Balik Modal", "BEP Rutin", "Mitra Thn 3", "Omzet 3 Thn", "Laba Bersih 3 Thn", "NPV (10%)", "ROI 3 Thn"],
        sc_rows,
        col_ratios=[1.65, 1.15, 0.95, 0.95, 1.35, 1.35, 1.35, 0.9],
        font_size=8.8,
        right_cols=(3, 4, 5, 6, 7),
    )

    # =========================================================================
    # SLIDE 12: CLIENT VALUE PROPOSITION (OTA VS VILLA REVOLUTION)
    # =========================================================================
    s12 = prs.slides.add_slide(blank)
    add_transition(s12, "push_left")
    editorial_header(s12, "04C  |  NILAI EKONOMIS KLIEN PEMILIK VILLA", "Mengapa Pemilik Villa Mau Membeli Template Kami?", "Simulasi 1 unit villa (tarif Rp 1,5 jt/malam, okupansi 14 malam/bulan, 70% pesanan dari OTA komisi 15%).", "Anggirah - BE (0:30)", 12)

    fit_picture(s12, CAP_CHARTS / "chart_04_client_ota_savings.png", 0.6, 1.78, 7.1, 4.95)

    rect(s12, 7.95, 1.78, 4.78, 4.95, fill=C_WHITE, line=C_LINE, radius=True)
    rect(s12, 7.95, 1.78, 4.78, 0.08, fill=C_FOREST)
    txt(s12, 8.2, 2.02, 4.3, 0.28, "RINGKASAN PENGHEMATAN KLIEN", size=10, font=FONT_MONO, color=C_FOREST, bold=True)
    client_rows = [
        ("Potongan OTA (15%)", rp(cs["ota_annual_cost"]) + " / thn", C_TERRA),
        ("Biaya Villa Rev. Thn 1", rp(cs["vr_year1_total_cost"]) + " (incl. setup)", C_INK),
        ("Biaya Villa Rev. Thn 2+", rp(cs["vr_year2_total_cost"]) + " / thn", C_FOREST),
        ("Balik Modal Setup Klien", f"{cs['client_payback_months']} Bulan", C_FOREST),
        ("Hemat Bersih Tahun ke-2", rp(cs["client_year2_net_saving"]) + " / thn", C_FOREST),
    ]
    for i, (k, v, col) in enumerate(client_rows):
        cy = 2.48 + i * 0.78
        txt(s12, 8.2, cy, 4.3, 0.24, k, size=9.8, font=FONT_SANS, color=C_MUTED)
        txt(s12, 8.2, cy + 0.26, 4.3, 0.36, v, size=16.5, font=FONT_MONO, color=col, bold=True)
        if i < len(client_rows) - 1:
            rect(s12, 8.2, cy + 0.68, 4.25, 0.01, fill=C_LINE)

    # =========================================================================
    # SLIDE 13: PART A.4 - QUALITY OBJECTIVES, QA UAT & ANTI-AI AUDIT
    # =========================================================================
    s13 = prs.slides.add_slide(blank)
    add_transition(s13, "push_left")
    editorial_header(s13, "04D  |  QUALITY OBJECTIVES & QA", "Verifikasi Kualitas: 18/18 UAT API & 17/17 Audit DOM Lulus", "Pengujian mencakup skenario positif, skenario negatif keamanan transaksi, RBAC, dan audit visual bebas SVG/emoji.", "Farras - QA (1:00)", 13)

    qa_kpis = [
        ("18 / 18", "Uji Fungsional & UAT API Lulus"),
        ("17 / 17", "Audit DOM Live Bersih (0 Error)"),
        ("0 SVG / 0 Emoji", "Kepatuhan Desain Editorial Anti-AI"),
        ("100% AC Lulus", "0 Bug Critical / Major Terbuka"),
    ]
    for i, (v, l) in enumerate(qa_kpis):
        qx = 0.6 + i * 3.08
        rect(s13, qx, 1.68, 2.9, 1.05, fill=C_WHITE, line=C_LINE, radius=True)
        txt(s13, qx + 0.16, 1.80, 2.58, 0.42, v, size=19, font=FONT_MONO, color=C_FOREST, bold=True)
        txt(s13, qx + 0.16, 2.28, 2.58, 0.36, l, size=9.8, font=FONT_SANS, color=C_MUTED)

    add_styled_table(
        s13, 0.6, 2.92, 12.13, 3.92,
        ["ID Test Case", "Skenario Pengujian Negatif & Keamanan Kritis", "Hasil Aktual Live Server", "Status"],
        [
            ["TC-01-03", "Login dengan kata sandi salah (keamanan kredensial)", "HTTP 401 dengan pesan error umum tanpa membocorkan field salah", "LULUS"],
            ["NFR-01", "Akun Tamu mencoba mengakses endpoint Dashboard Admin Mitra", "HTTP 403 Forbidden (RBAC menolak akses lintas peran)", "LULUS"],
            ["FR-05-DBL", "Dua pesanan masuk pada tanggal menginap yang saling tumpang tindih", "HTTP 409 Conflict (kunci tanggal 15 menit mencegah double booking)", "LULUS"],
            ["TC-07-01", "Tamu mencoba mengunggah bukti transfer manual tanpa payment gateway", "HTTP 403 ditolak; status Lunas hanya via callback SHA-512 Midtrans", "LULUS"],
            ["NFR-05-SIG", "Pengiriman payload webhook Midtrans dengan signature SHA-512 palsu", "HTTP 403 ditolak dan tercatat pada tabel audit payment_callbacks", "LULUS"],
            ["TC-07-03", "Kode booking e-voucher yang sudah dipakai check-in dipindai ulang", "HTTP 409 ditolak: kode sekali pakai sudah digunakan", "LULUS"],
            ["TC-10-02", "Tamu mengirim ulasan saat status masih Check-in (belum Selesai)", "HTTP 400 ditolak; terbuka otomatis begitu pengurus mencatat Check-out", "LULUS"],
            ["B2B-PROMO", "Klien baru beli Paket Pro via Midtrans -> cek katalog Marketplace", "Order lunas otomatis mengaktifkan etalase brand & listing gratis", "LULUS"],
        ],
        col_ratios=[1.15, 4.1, 4.2, 0.85],
        font_size=8.8,
    )

    # =========================================================================
    # SLIDE 14: PART A.5 - LIVE PROTOTYPE: WEB APP MULTI-PERAN
    # =========================================================================
    s14 = prs.slides.add_slide(blank)
    add_transition(s14, "fade")
    editorial_header(s14, "05  |  LIVE PROTOTYPE - WEB APP", "Demonstrasi Web App Multi-Peran (villa.dragonsoof.xyz)", "Empat portal berbeda dalam satu platform live: Katalog Marketplace, Admin Mitra, Check-in Pengurus, dan Super Admin.", "Jellvin & Matthew (0:45)", 14)

    quads = [
        (CAP_WEB / "02_web_marketplace_catalog.png", "1. Katalog Marketplace Multi-Mitra (8 Unit)", 0.6, 1.66),
        (CAP_WEB / "09_web_partner_admin_overview.png", "2. Dashboard Admin Mitra & Export CSV (FR-11)", 6.83, 1.66),
        (CAP_WEB / "10_web_partner_admin_template.png", "3. Kustomisasi Template Brand Live (FR-12)", 0.6, 4.35),
        (CAP_WEB / "11_web_staff_checkin.png", "4. Portal Check-in Pengurus: QR + KTP (FR-09)", 6.83, 4.35),
    ]
    for img_p, cap, qx, qy in quads:
        fit_picture(s14, img_p, qx, qy, 5.9, 2.34)
        txt(s14, qx, qy + 2.36, 5.9, 0.25, cap, size=9.8, font=FONT_SANS, color=C_INK, bold=True)

    # =========================================================================
    # SLIDE 15: LIVE PROTOTYPE - ANDROID APK & MODE MENGINAP IN-STAY
    # =========================================================================
    s15 = prs.slides.add_slide(blank)
    add_transition(s15, "push_left")
    editorial_header(s15, "05  |  LIVE PROTOTYPE - ANDROID APK", "Aplikasi Android Asli (VillaRevolution.apk) & Mode Menginap", "Dikompilasi dengan Kotlin + Gradle 9.8.2 (2,89 MB), terhubung real-time ke REST API & basis data yang sama.", "Jellvin & Matthew (0:45)", 15)

    fit_picture(s15, CAP_APK / "apk_showcase_3phones.png", 0.6, 1.72, 8.75, 5.05)

    # Right APK specs & scannable QR card
    rect(s15, 9.58, 1.72, 3.15, 5.05, fill=C_WHITE, line=C_LINE, radius=True)
    rect(s15, 9.58, 1.72, 3.15, 0.08, fill=C_TERRA)
    txt(s15, 9.78, 1.92, 2.75, 0.28, "UNDUH & PASANG APK", size=9.5, font=FONT_MONO, color=C_TERRA, bold=True, align=PP_ALIGN.CENTER)
    s15.shapes.add_picture(str(qr_apk), Inches(10.15), Inches(2.26), width=Inches(2.0), height=Inches(2.0))
    txt(s15, 9.75, 4.36, 2.8, 0.3, "VillaRevolution.apk (2,89 MB)", size=11, font=FONT_MONO, color=C_INK, bold=True, align=PP_ALIGN.CENTER)
    txt(s15, 9.75, 4.70, 2.8, 1.9,
        "Paket: id.villarevolution.app\n"
        "Target SDK: Android 15/16 (minSdk 26)\n"
        "Navigasi bawah native 4 tab (ikon PNG)\n"
        "Kode demo In-Stay: LHV7K2\n"
        "Kode demo Check-in: LMB-26X7-Q4K9",
        size=9.6, font=FONT_SANS, color=C_INK2)

    # =========================================================================
    # SLIDE 16: CLOSING & LIVE Q&A
    # =========================================================================
    s16 = prs.slides.add_slide(blank)
    add_transition(s16, "fade")
    s16.shapes.add_picture(str(close_bg), 0, 0, width=Inches(13.333), height=Inches(7.5))

    txt(s16, 0.75, 1.35, 8.2, 0.3, "TERIMA KASIH  |  SESI TANYA JAWAB & DEMO LANGSUNG", size=11, font=FONT_MONO, color=RGBColor(216, 232, 223), bold=True)
    txt(s16, 0.75, 1.78, 8.3, 1.25, "Villa Revolution Siap Diuji Secara Langsung.", size=44, font=FONT_SERIF, color=C_WHITE, bold=True)
    txt(s16, 0.75, 3.25, 7.8, 1.0, "Satu template booking villa white-label dengan promosi gratis di marketplace, pembayaran Midtrans Sandbox terverifikasi, dan aplikasi Android yang siap digunakan.", size=16, font=FONT_SANS, color=RGBColor(238, 234, 226))

    rect(s16, 0.75, 4.6, 8.0, 0.02, fill=RGBColor(180, 175, 165))
    txt(s16, 0.75, 4.82, 8.0, 0.34, "Web Live:  https://villa.dragonsoof.xyz", size=14, font=FONT_MONO, color=C_WHITE, bold=True)
    txt(s16, 0.75, 5.20, 8.0, 0.34, "APK Live:  https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk", size=12.5, font=FONT_MONO, color=RGBColor(216, 232, 223))
    txt(s16, 0.75, 5.95, 8.2, 0.75, "Kelompok KonfirmasiPembayaran (IF350-2611-B)\nMuhammad Fairuuz Bahii Syah  |  Matthew Aziel Larumunde  |  I Made Anggirah Kesa  |  Farras Ghazam Hanel  |  Jellvin Jomerin", size=10.5, font=FONT_SANS, color=RGBColor(216, 212, 204))

    rect(s16, 9.65, 1.75, 3.0, 3.85, fill=C_IVORY, line=C_LINE, radius=True)
    txt(s16, 9.8, 1.95, 2.7, 0.28, "COBA LIVE DEMO", size=10, font=FONT_MONO, color=C_FOREST, bold=True, align=PP_ALIGN.CENTER)
    s16.shapes.add_picture(str(qr_web), Inches(10.15), Inches(2.34), width=Inches(2.0), height=Inches(2.0))
    txt(s16, 9.8, 4.46, 2.7, 0.9, "Scan untuk membuka katalog villa, login 4 peran, atau mengunduh APK Android.", size=9.8, font=FONT_SANS, color=C_MUTED, align=PP_ALIGN.CENTER)

    out_pptx = DELIV / "Slides.pptx"
    prs.save(out_pptx)
    print("SLIDES PPTX SAVED:", out_pptx, f"({out_pptx.stat().st_size // 1024} KB, {len(prs.slides)} slides)")


if __name__ == "__main__":
    build_deck()
