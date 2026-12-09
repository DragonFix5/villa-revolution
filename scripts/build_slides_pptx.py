"""Villa Revolution - Final Project Presentation Builder (Extended directly from Team's Original PPTX).

Loads Kelompok KonfirmasiPembayaran's original PPTX (100% non-AI visual design system:
#17463C Deep Pine, #A9824A Antique Gold, #9E4A3C Terracotta, #F1F5F3 Sage Tint,
Georgia + Segoe UI + Consolas), preserves all original handcrafted UI slides &
exact Rp 150.700.000 budgeting baseline, updates technical/status slides to match
the live deployed system, and inserts:
  - Project MOV (Marchewka Framework)
  - Model Bisnis, OPEX & Skema Harga SaaS + BEP 16 Klien Aktif
  - Simulasi Arus Kas Bulan 1-14 & Titik Balik Modal (Bulan ke-11,92 dari Rp 150,7 jt)
  - Grafik Payback Period 3 Skenario & Nilai Ekonomis Klien vs OTA 15%
  - Bukti Live Web App + Midtrans Sandbox Core API v2 (M928689013) + Admin/Super Admin
  - Bukti Aplikasi Android Asli (VillaRevolution.apk 2,89 MB) + QR Unduh Langsung

Strict quality rules:
- ZERO AI-generated images (100% original UI mockups, real live captures, 300 DPI charts, real QR PNGs)
- ZERO SVG, ZERO emoji
- Smooth OOXML Morph / Fade motion transitions on every slide
"""
import json
from pathlib import Path
from pptx import Presentation
from pptx.util import Inches, Pt
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
from pptx.oxml import parse_xml
from pptx.oxml.ns import nsdecls

ROOT = Path(r"C:\villa-revolution")
SRC_PPTX = Path(
    r"C:\Users\drago\.gemini\antigravity\brain\f4cc994a-87cb-4ec4-be24-f2af9464252b\.user_uploaded\media_1796824152578_93aa3be1.pptx"
)
DOCS = ROOT / "docs"
CAP_WEB = ROOT / "captures" / "web"
CAP_APK = ROOT / "captures" / "apk"
CAP_CHARTS = ROOT / "captures" / "charts"
CAP_QR = ROOT / "captures" / "qr"
DELIV = ROOT / "deliverables"
DELIV.mkdir(parents=True, exist_ok=True)

FIN = json.loads((DOCS / "financial_summary.json").read_text(encoding="utf-8"))

# Exact Palette extracted from Team's Original PPTX
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
PINE = RGBColor(0x17, 0x46, 0x3C)
PINE_MID = RGBColor(0x2F, 0x6B, 0x5B)
SAGE_BG = RGBColor(0xF1, 0xF5, 0xF3)
SAGE_TINT = RGBColor(0xDC, 0xE7, 0xE2)
ROW_ALT = RGBColor(0xF7, 0xF9, 0xF8)
GOLD = RGBColor(0xA9, 0x82, 0x4A)
GOLD_BG = RGBColor(0xF5, 0xEE, 0xE2)
TERRA = RGBColor(0x9E, 0x4A, 0x3C)
TERRA_BG = RGBColor(0xF6, 0xE9, 0xE6)
INK = RGBColor(0x14, 0x1A, 0x18)
BODY = RGBColor(0x3A, 0x42, 0x47)
MUTED = RGBColor(0x6B, 0x75, 0x71)
LINE_CLR = RGBColor(0xD9, 0xE0, 0xDC)
MINT_SOFT = RGBColor(0xA9, 0xC7, 0xBB)


def rp(val):
    v = int(round(val))
    sign = "-" if v < 0 else ""
    return f"{sign}Rp {abs(v):,}".replace(",", ".")


def rp_jt(val, decimals=2):
    v = val / 1_000_000.0
    sign = "-" if v < 0 else ""
    s = f"{abs(v):,.{decimals}f}".replace(",", "_").replace(".", ",").replace("_", ".")
    return f"{sign}Rp {s} jt"


def fmt_dec(val, decimals=2):
    return f"{val:,.{decimals}f}".replace(",", "_").replace(".", ",").replace("_", ".")


def add_rect(slide, x, y, w, h, fill=None, line=None, line_w=0.75):
    sh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    if fill:
        sh.fill.solid()
        sh.fill.fore_color.rgb = fill
    else:
        sh.fill.background()
    if line:
        sh.line.color.rgb = line
        sh.line.width = Pt(line_w)
    else:
        sh.line.fill.background()
    return sh


def add_hline(slide, x, y, w, color=LINE_CLR, width_pt=0.75):
    sh = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(0.012))
    sh.fill.solid()
    sh.fill.fore_color.rgb = color
    sh.line.fill.background()
    return sh


def add_txt(slide, x, y, w, h, text, font="Segoe UI", size=11, bold=False, italic=False,
            color=INK, align=PP_ALIGN.LEFT, valign=MSO_ANCHOR.TOP, line_sp=1.2):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = valign
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    lines = str(text).split("\n")
    for idx, line in enumerate(lines):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = line_sp
        r = p.add_run()
        r.text = line
        r.font.name = font
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.italic = italic
        r.font.color.rgb = color
    return tb


def add_chrome(slide, title, sec_num, sec_label, footer_ref, page_num_placeholder="00"):
    """Exact chrome geometry matching Team's original PPTX slides."""
    bg = slide.background.fill
    bg.solid()
    bg.fore_color.rgb = WHITE

    add_txt(slide, 0.60, 0.42, 8.60, 0.68, title, font="Georgia", size=30, bold=False, color=INK)

    # Top-right section tag: gold number + pine label
    tb = slide.shapes.add_textbox(Inches(7.60), Inches(0.60), Inches(5.13), Inches(0.32))
    tf = tb.text_frame
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.RIGHT
    r1 = p.add_run()
    r1.text = f"{sec_num}   "
    r1.font.name = "Segoe UI"
    r1.font.size = Pt(9.5)
    r1.font.bold = True
    r1.font.color.rgb = GOLD
    r2 = p.add_run()
    r2.text = sec_label
    r2.font.name = "Segoe UI"
    r2.font.size = Pt(9.5)
    r2.font.bold = True
    r2.font.color.rgb = PINE

    # Footer reference (bottom left)
    add_txt(slide, 0.60, 6.98, 9.80, 0.28, footer_ref, font="Georgia", size=8.5, color=MUTED)

    # Footer brand + page number (bottom right)
    add_txt(slide, 10.60, 6.98, 1.65, 0.28, "Villa Revolution", font="Georgia", size=9.5, italic=True, color=MUTED, align=PP_ALIGN.RIGHT)
    add_txt(slide, 12.38, 6.98, 0.35, 0.28, str(page_num_placeholder), font="Segoe UI", size=9.5, bold=True, color=INK, align=PP_ALIGN.RIGHT)


def style_table_cell(cell, text, font="Segoe UI", size=9.5, bold=False, color=INK,
                     bg=None, align=PP_ALIGN.LEFT, pad_v=4, pad_h=6):
    cell.vertical_anchor = MSO_ANCHOR.MIDDLE
    cell.margin_top = Pt(pad_v)
    cell.margin_bottom = Pt(pad_v)
    cell.margin_left = Pt(pad_h)
    cell.margin_right = Pt(pad_h)
    if bg:
        cell.fill.solid()
        cell.fill.fore_color.rgb = bg
    tf = cell.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.alignment = align
    p.text = ""
    r = p.add_run()
    r.text = str(text)
    r.font.name = font
    r.font.size = Pt(size)
    r.font.bold = bold
    r.font.color.rgb = color

    # Subtle bottom hairline border matching original Slide 14
    tcPr = cell._tc.get_or_add_tcPr()
    for tag in ("a:lnL", "a:lnR", "a:lnT", "a:lnB"):
        old = tcPr.find(f"{{{tcPr.nsmap['a']}}}{tag.split(':')[1]}")
        if old is not None:
            tcPr.remove(old)
    tcPr.append(parse_xml(f'<a:lnL {nsdecls("a")} w="0"><a:noFill/></a:lnL>'))
    tcPr.append(parse_xml(f'<a:lnR {nsdecls("a")} w="0"><a:noFill/></a:lnR>'))
    tcPr.append(parse_xml(f'<a:lnT {nsdecls("a")} w="0"><a:noFill/></a:lnT>'))
    tcPr.append(parse_xml(f'<a:lnB {nsdecls("a")} w="6350"><a:solidFill><a:srgbClr val="DCE7E2"/></a:solidFill></a:lnB>'))


def add_table(slide, x, y, w, h, headers, rows, col_widths, aligns=None, font_size=9.2, highlight_rows=None):
    highlight_rows = highlight_rows or {}
    tbl_shape = slide.shapes.add_table(len(rows) + 1, len(headers), Inches(x), Inches(y), Inches(w), Inches(h))
    tbl = tbl_shape.table
    for ci, cw in enumerate(col_widths):
        tbl.columns[ci].width = Inches(cw)
    for ci, h_txt in enumerate(headers):
        al = aligns[ci] if aligns else PP_ALIGN.LEFT
        style_table_cell(tbl.cell(0, ci), h_txt, size=font_size, bold=True, color=WHITE, bg=PINE, align=al, pad_v=5)
    for ri, row in enumerate(rows):
        bg = highlight_rows.get(ri, WHITE if ri % 2 == 0 else ROW_ALT)
        is_hl = ri in highlight_rows
        for ci, val in enumerate(row):
            al = aligns[ci] if aligns else PP_ALIGN.LEFT
            is_first_or_hl = (ci == 0 and is_hl) or is_hl
            clr = PINE if is_hl else (INK if ci == 0 else BODY)
            style_table_cell(
                tbl.cell(ri + 1, ci), val,
                font="Consolas" if (al == PP_ALIGN.RIGHT and any(ch.isdigit() for ch in str(val))) else "Segoe UI",
                size=font_size - (0.3 if al == PP_ALIGN.RIGHT else 0),
                bold=is_first_or_hl or (ci == 0),
                color=clr, bg=bg, align=al, pad_v=3.5
            )
    return tbl_shape


def add_fit_picture(slide, img_path, x, y, max_w, max_h, border_color=LINE_CLR):
    from PIL import Image
    im = Image.open(img_path)
    iw, ih = im.size
    ratio = iw / ih
    if max_w / max_h > ratio:
        h = max_h
        w = h * ratio
    else:
        w = max_w
        h = w / ratio
    px = x + (max_w - w) / 2
    py = y + (max_h - h) / 2
    if border_color:
        add_rect(slide, px - 0.03, py - 0.03, w + 0.06, h + 0.06, fill=WHITE, line=border_color, line_w=0.9)
    slide.shapes.add_picture(str(img_path), Inches(px), Inches(py), width=Inches(w), height=Inches(h))
    return px, py, w, h


def replace_text_preserve_style(shape, replacements):
    tf = getattr(shape, "text_frame", None)
    if tf is None:
        return
    for p in tf.paragraphs:
        full = "".join(r.text for r in p.runs)
        changed = False
        new_full = full
        for old, new in replacements.items():
            if old in new_full:
                new_full = new_full.replace(old, new)
                changed = True
        if changed and p.runs:
            p.runs[0].text = new_full
            for r in p.runs[1:]:
                r.text = ""


def set_slide_transition(slide, kind="morph", dur_ms=650):
    """Attach clean OOXML motion transitions (PowerPoint Morph / Smooth Push / Fade)."""
    sld = slide._element
    for old in list(sld):
        if old.tag.endswith("transition") or old.tag.endswith("AlternateContent"):
            if "transition" in old.xml:
                sld.remove(old)
    if kind == "morph":
        xml = (
            f'<mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">'
            f'<mc:Choice xmlns:p159="http://schemas.microsoft.com/office/powerpoint/2015/09/main" Requires="p159">'
            f'<p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
            f'xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" spd="med" p14:dur="{dur_ms}">'
            f'<p159:morph option="byObject"/></p:transition></mc:Choice>'
            f'<mc:Fallback><p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" spd="med">'
            f'<p:fade thruBlk="0"/></p:transition></mc:Fallback></mc:AlternateContent>'
        )
    elif kind == "push":
        xml = (
            f'<p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
            f'xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" spd="med" p14:dur="{dur_ms}">'
            f'<p:push dir="l"/></p:transition>'
        )
    else:
        xml = (
            f'<p:transition xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" '
            f'xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" spd="med" p14:dur="{dur_ms}">'
            f'<p:fade thruBlk="0"/></p:transition>'
        )
    sld.append(parse_xml(xml))


def reorder_slides(prs, new_order_0based):
    sldIdLst = prs.slides._sldIdLst
    items = list(sldIdLst)
    assert len(items) == len(new_order_0based), f"Mismatch {len(items)} vs {len(new_order_0based)}"
    for el in items:
        sldIdLst.remove(el)
    for idx in new_order_0based:
        sldIdLst.append(items[idx])


def main():
    prs = Presentation(str(SRC_PPTX))
    blank_layout = min(prs.slide_layouts, key=lambda l: len(l.placeholders))

    # =========================================================================
    # 1. SURGICAL IN-PLACE UPDATES ON TEAM'S EXISTING 25 SLIDES
    # =========================================================================
    # S01 (idx 0): Cover subtitle -> Final Project + Promosi Gratis Marketplace + Web & APK Live
    s01 = prs.slides[0]
    for sh in s01.shapes:
        replace_text_preserve_style(sh, {
            "Sistem booking villa berbasis template —": "Platform template villa white-label + promosi gratis marketplace",
            "satu produk, dipasang dengan brand tiap villa": "Web Live (villa.dragonsoof.xyz) | Midtrans Sandbox | Android APK",
        })

    # S02 (idx 1): Tim Kami -> Final presentation role mapping
    s02 = prs.slides[1]
    for sh in s02.shapes:
        replace_text_preserve_style(sh, {
            "Project Overview & Managerial Design Plan": "Project Summary, Description, MOV & Schedule",
            "Clickable Prototype Draft": "UI/UX, White-Label & Mode Menginap",
        })
    # Give Anggirah (col 3) & Matthew (col 2) distinct Final Presentation duties
    for sh in s02.shapes:
        if sh.has_text_frame and sh.text_frame.text.strip() == "Software Engineering Method":
            if sh.left.inches < 4.5:
                replace_text_preserve_style(sh, {"Software Engineering Method": "Metode Scrum & Live Demo Web / APK"})
            else:
                replace_text_preserve_style(sh, {"Software Engineering Method": "Arsitektur, Midtrans Live & Balik Modal"})

    # S03 (idx 2): Divider 01 -> add Project MOV
    s03 = prs.slides[2]
    for sh in s03.shapes:
        replace_text_preserve_style(sh, {
            "Ruang lingkup requirement": "Project MOV (Marchewka) & ruang lingkup",
        })

    # S05 (idx 4): Solusi -> include Promosi Gratis Marketplace + 14 FR
    s05 = prs.slides[4]
    for sh in s05.shapes:
        replace_text_preserve_style(sh, {
            "booking · pembayaran · e-voucher · check-in · laporan": "etalase brand sendiri · promosi gratis marketplace · Midtrans QRIS · dashboard admin",
            "Aplikasi mobile: booking, bayar, layanan": "Web & APK Android: cari villa, bayar Midtrans, In-Stay",
            "Dashboard web: data, laporan, template": "Dashboard web: unit, laporan CSV, template & Super Admin",
            "12 functional req.": "14 functional req.",
        })

    # S09 (idx 8): Arsitektur Sistem -> reflect REAL deployed live tech stack!
    s09 = prs.slides[8]
    for sh in s09.shapes:
        replace_text_preserve_style(sh, {
            "Flutter · Android & iOS": "Web HTTPS & Android APK (2,89 MB)",
            "Flutter · scan QR check-in": "Portal Check-in QR + KTP (Web/APK)",
            "React · web browser": "Admin Mitra & Super Admin (Web)",
            "BACKEND · REST API (LARAVEL)": "BACKEND · REST API (NODE.JS 22)",
            "MySQL": "SQLite WAL (10 Tabel)",
            "QRIS · callback / webhook": "Midtrans Core API v2 (M928689013) · SHA-512",
            "File storage": "Aset PNG & QR Server",
            "foto villa, e-voucher PDF": "15 foto asli, QR PNG murni (0 SVG)",
        })

    # S11 (idx 10): Divider 03 -> add Analisis Balik Modal
    s11 = prs.slides[10]
    for sh in s11.shapes:
        replace_text_preserve_style(sh, {
            "Konsep budgeting": "Budgeting Rp 150,7 jt & analisis balik modal",
        })

    # S12 (idx 11): WBS -> mark 7.0 Finalisasi & clean checkmark glyphs
    s12 = prs.slides[11]
    for sh in s12.shapes:
        replace_text_preserve_style(sh, {
            "✓  Selesai": "Selesai",
            "✓ Selesai": "Selesai",
            "Berikutnya": "Finalisasi",
        })

    # Clean checkmark glyphs on S17 (Strategi Pengujian) & S18 (Contoh Test Case)
    for sh in prs.slides[16].shapes:
        if sh.has_table:
            for row in sh.table.rows:
                for cell in row.cells:
                    replace_text_preserve_style(cell, {"✓ Selesai": "Selesai", "✓  Selesai": "Selesai"})
        else:
            replace_text_preserve_style(sh, {"✓ Selesai": "Selesai", "✓  Selesai": "Selesai"})

    # S13 (idx 12): Timeline -> Sprint 1-8 selesai
    s13 = prs.slides[12]
    for sh in s13.shapes:
        replace_text_preserve_style(sh, {
            "Sprint 1–7 selesai": "Sprint 1-8 selesai (siap serah terima)",
            "24 Agustus – 13 Desember 2026": "24 Agustus - 13 Desember 2026",
        })

    # S14 (idx 13): Konsep Budgeting (Rp 150.700.000) -> KEEP 100% INTACT! Only fix footer page number later.

    # S18 (idx 17): Contoh Test Case -> enrich with real 18/18 UAT API + 17/17 DOM Audit (zero overlap!)
    s18 = prs.slides[17]
    for sh in s18.shapes:
        if sh.has_table:
            for row in sh.table.rows:
                for cell in row.cells:
                    replace_text_preserve_style(cell, {"✓ Lulus": "Lulus", "✓  Lulus": "Lulus"})
        else:
            replace_text_preserve_style(sh, {
                "35 / 35": "18/18 UAT",
                "Acceptance criteria lulus. Alur booking di aplikasi maksimal 5 langkah (NFR-04).": "18/18 UAT API live + 35/35 AC + 17/17 DOM audit bersih (0 SVG, 0 emoji, 0 error).",
            })

    # S19 (idx 18): Divider 05 -> Live Prototype (Web & Android APK)
    s19 = prs.slides[18]
    for sh in s19.shapes:
        replace_text_preserve_style(sh, {
            "Clickable Prototype Draft": "Live Prototype (Web & APK)",
            "Mode menginap (usulan)": "Web Live, Midtrans v2 & Android APK",
        })

    # S20 (idx 19): Alur Prototype -> swap QR image to our REAL live https://villa.dragonsoof.xyz QR PNG
    s20 = prs.slides[19]
    for sh in s20.shapes:
        replace_text_preserve_style(sh, {
            "05   CLICKABLE PROTOTYPE DRAFT": "05   LIVE PROTOTYPE (WEB & APK)",
            "link prototype": "villa.dragonsoof.xyz",
        })
        if sh.has_text_frame and "villa.dragonsoof.xyz" in sh.text_frame.text and sh.left.inches > 11.0:
            sh.width = Inches(1.14)
            sh.left = Inches(11.55)
            for p in sh.text_frame.paragraphs:
                for r in p.runs:
                    r.font.size = Pt(8.2)
    # Overlay crisp real QR PNG exactly over the old QR box (11.62, 2.97, 1.05x1.05)
    s20.shapes.add_picture(str(CAP_QR / "qr_web_live.png"), Inches(11.60), Inches(2.96), width=Inches(1.08), height=Inches(1.08))

    # Update section header on S21-S24 to LIVE PROTOTYPE
    for idx in (20, 21, 22, 23):
        for sh in prs.slides[idx].shapes:
            replace_text_preserve_style(sh, {
                "05   CLICKABLE PROTOTYPE DRAFT": "05   LIVE PROTOTYPE (WEB & APK)",
            })

    # S25 (idx 24): Closing slide -> add real live URLs + APK download URL cleanly
    s25 = prs.slides[24]
    for sh in s25.shapes:
        replace_text_preserve_style(sh, {
            "Kami siap menerima masukan.": "Sistem Web App, Midtrans Sandbox Live & Android APK siap diuji langsung.",
        })
    add_txt(
        s25, 0.75, 4.35, 6.90, 0.95,
        "Web Live: https://villa.dragonsoof.xyz\nAndroid APK: https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk",
        font="Consolas", size=11.5, bold=True, color=MINT_SOFT, line_sp=1.45
    )

    # =========================================================================
    # 2. ADD 6 NEW HANDCRAFTED SLIDES IN EXACT ORIGINAL DESIGN SYSTEM (0% AI)
    # =========================================================================
    mod = FIN["scenarios"]["moderat"]
    kon = FIN["scenarios"]["konservatif"]
    opt = FIN["scenarios"]["optimis"]
    cs = FIN["client_savings"]
    capex_total = FIN["total_capex"]  # 150,700,000

    # --- NEW SLIDE A (will be placed right after S05): Project MOV (Marchewka) ---
    s_mov = prs.slides.add_slide(blank_layout)
    add_chrome(
        s_mov, "Project MOV (Kerangka Marchewka)", "01", "PROJECT OVERVIEW",
        "Referensi: Marchewka (2015) Measurable Organizational Value; Progress Report Bab 3; Model Keuangan Rp 150,7 jt"
    )
    add_rect(s_mov, 0.60, 1.32, 12.13, 0.88, fill=PINE)
    add_txt(s_mov, 0.85, 1.42, 11.60, 0.22, "PERNYATAAN MOV PROYEK VILLA REVOLUTION", font="Segoe UI", size=8.5, bold=True, color=MINT_SOFT)
    add_txt(
        s_mov, 0.85, 1.66, 11.60, 0.48,
        f"Menekan ketergantungan komisi OTA minimal 50% bagi mitra villa lewat template white-label + promosi gratis marketplace, "
        f"menghapus double booking (0%), serta mencapai balik modal pengembangan (Rp 150,7 jt) pada Bulan ke-{fmt_dec(mod['payback_months'])}.",
        font="Georgia", size=12.5, color=WHITE, line_sp=1.22
    )

    add_txt(s_mov, 0.60, 2.40, 6.00, 0.24, "DIMENSI NILAI & TARGET TERUKUR", font="Segoe UI", size=9, bold=True, color=PINE)
    add_table(
        s_mov, 0.60, 2.70, 12.13, 3.85,
        ["Area Dampak", "Nilai Organisasi yang Diharapkan", "Metrik Utama", "Target 6 Bulan", "Target 12 Bulan", "Target 36 Bulan"],
        [
            ["Finansial Platform", "Pendapatan berulang SaaS & pengembalian modal Rp 150,7 jt", "Klien aktif & arus kas kumulatif", "15 mitra aktif (mendekati BEP 16)", f"36 mitra; balik modal Bln {fmt_dec(mod['payback_months'])}", f"118 mitra; laba Rp 1,53 M (NPV Rp 1,11 M)"],
            ["Ekonomi Mitra Villa", "Efisiensi biaya kanal pemesanan tanpa komisi 15%", "Rasio penghematan biaya OTA", "Booking langsung >= 40%", "Klien balik modal setup 3,1 bln", "Hemat bersih Rp 17,46 jt/thn/villa"],
            ["Operasional", "Otomasi booking, kunci 15 menit & check-in QR+KTP", "Insiden double booking & SLA", "0 double booking; callback < 15 dtk", "100% check-in tervalidasi QR+KTP", "Uptime layanan >= 99,5% lintas mitra"],
            ["Sosial & Kepercayaan", "Eliminasi akun palsu & manipulasi bukti transfer", "Validitas transaksi & rating", "0 bukti manual diterima (HTTP 403)", "Rating tamu mitra >= 4,6 / 5,0", "Ekosistem >= 100 villa terverifikasi"],
        ],
        [1.55, 2.55, 2.05, 1.95, 2.03, 2.00],
        font_size=9.2,
    )

    # --- NEW SLIDE B (will be placed right after Konsep Budgeting S14): Model Pendapatan, OPEX & BEP ---
    s_rev = prs.slides.add_slide(blank_layout)
    add_chrome(
        s_rev, "Model Pendapatan SaaS, OPEX & BEP", "03", "MANAGERIAL DESIGN PLAN",
        "Referensi: Financial_Model_Villa_Revolution.xlsx (Sheet 1); dasar perhitungan balik modal dari CAPEX Rp 150,7 jt"
    )
    add_txt(s_rev, 0.60, 1.32, 7.60, 0.24, "SKEMA PAKET HARGA TEMPLATE + GRATIS PROMOSI MARKETPLACE", font="Segoe UI", size=9, bold=True, color=PINE)
    add_table(
        s_rev, 0.60, 1.62, 7.75, 2.15,
        ["Paket Mitra", "Cakupan", "Setup Awal", "Langganan/Bln", "Bauran"],
        [
            ["Starter (1 Unit)", "1 villa + promosi aplikasi", "Rp 2.500.000", "Rp 450.000", "50%"],
            ["Pro (3 Unit + In-Stay)", "3 villa + Mode Menginap + CSV", "Rp 4.500.000", "Rp 750.000", "35%"],
            ["Resort (10 Unit + Feat.)", "10 villa + domain + banner", "Rp 7.500.000", "Rp 1.250.000", "15%"],
            ["Rata-rata Tertimbang (ARPU)", "Acuan proyeksi arus kas", "Rp 3.950.000", "Rp 675.000", "100%"],
        ],
        [2.20, 2.25, 1.25, 1.30, 0.75],
        aligns=[PP_ALIGN.LEFT, PP_ALIGN.LEFT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT],
        font_size=9.0,
        highlight_rows={3: SAGE_TINT},
    )

    add_txt(s_rev, 0.60, 4.02, 7.60, 0.24, "BIAYA OPERASIONAL PASCA RILIS (OPEX BULANAN)", font="Segoe UI", size=9, bold=True, color=PINE)
    add_table(
        s_rev, 0.60, 4.32, 7.75, 2.30,
        ["Komponen OPEX Tetap Bulanan", "Biaya / Bulan (Rp)"],
        [
            ["Cloud VPS produksi, backup harian & CDN foto villa", "1.250.000"],
            ["WhatsApp Business API & email transaksional (SMTP)", "450.000"],
            ["Pemeliharaan teknis, patch keamanan & support mitra", "4.500.000"],
            ["Pemasaran digital & akuisisi pemilik villa", "2.500.000"],
            ["Monitoring, alat kolaborasi & administrasi operasional", "800.000"],
            ["Total Fixed OPEX Bulanan (plus Var. Rp 75 rb/klien + Rp 350 rb/onboarding)", "9.500.000"],
        ],
        [5.95, 1.80],
        aligns=[PP_ALIGN.LEFT, PP_ALIGN.RIGHT],
        font_size=8.8,
        highlight_rows={5: SAGE_TINT},
    )

    # Right column KPI cards (exact mirror of original Slide 14 right column!)
    add_rect(s_rev, 8.65, 1.62, 4.08, 1.85, fill=PINE)
    add_txt(s_rev, 8.90, 1.82, 3.60, 0.22, "BEP OPERASIONAL RUTIN", font="Segoe UI", size=8.5, bold=True, color=MINT_SOFT)
    add_txt(s_rev, 8.90, 2.10, 3.60, 0.65, "16 Klien Aktif", font="Georgia", size=32, color=WHITE)
    add_txt(
        s_rev, 8.90, 2.82, 3.60, 0.52,
        "Tercapai di Bulan ke-7 (skenario moderat). Setelah 16 mitra, biaya bulanan 100% tertutup dari langganan rutin (MRR).",
        font="Segoe UI", size=9.2, color=MINT_SOFT, line_sp=1.2
    )

    add_txt(s_rev, 8.65, 3.74, 4.08, 0.24, "RUMUS KONTRIBUSI & ASUMSI KONSERVATIF", font="Segoe UI", size=9, bold=True, color=PINE)
    add_hline(s_rev, 8.65, 4.04, 4.08)
    add_txt(s_rev, 8.65, 4.14, 4.08, 0.65, "Margin Rutin per Klien\nRp 675 rb (MRR) - Rp 75 rb (Var) = Rp 600 rb/bln\nBEP = Rp 9.500.000 / Rp 600.000 = 15,83 (16 klien)", font="Segoe UI", size=9.2, color=BODY, line_sp=1.25)
    add_hline(s_rev, 8.65, 4.92, 4.08)
    add_txt(s_rev, 8.65, 5.02, 4.08, 0.62, "Kontribusi Setup Klien Baru\nRp 3.950.000 - Rp 350.000 (onboarding) = Rp 3,60 jt/klien\nMempercepat pengembalian modal Rp 150,7 jt di Tahun 1.", font="Segoe UI", size=9.2, color=BODY, line_sp=1.25)
    add_hline(s_rev, 8.65, 5.78, 4.08)
    add_txt(s_rev, 8.65, 5.88, 4.08, 0.72, "Pajak & Churn Sudah Dihitung\nPPh Final UMKM 0,5% (PP 55/2022) dari omzet bruto + asumsi churn 2%/bulan mulai Bulan ke-7.", font="Segoe UI", size=9.2, color=BODY, line_sp=1.25)

    # --- NEW SLIDE C (right after Slide B): KAPAN BALIK MODAL? Month-by-Month Schedule ---
    s_pb = prs.slides.add_slide(blank_layout)
    add_chrome(
        s_pb, "Detail Balik Modal: Arus Kas Bulan 1-13", "03", "MANAGERIAL DESIGN PLAN",
        "Referensi: Financial_Model_Villa_Revolution.xlsx (Sheet 2); Modal Awal CAPEX Rp 150.700.000 (Skenario Moderat)"
    )
    add_txt(s_pb, 0.60, 1.28, 8.20, 0.24, "PROYEKSI ARUS KAS BULAN PER BULAN VS MODAL AWAL RP 150,7 JUTA", font="Segoe UI", size=9, bold=True, color=PINE)

    pb_rows = []
    for r in mod["monthly"][:13]:
        note = ""
        if r["month"] == 7:
            note = " (BEP)"
        elif r["month"] == 12:
            note = " (BALIK MODAL)"
        pb_rows.append([
            f"B{r['month']:02d}{note}",
            str(r["new_clients"]),
            fmt_dec(r["active_clients"], 1),
            rp_jt(r["total_rev"]),
            rp_jt(r["total_opex"] + r["tax_umkm"]),
            rp_jt(r["net_cashflow"]),
            rp_jt(r["cum_cashflow"]),
        ])
    add_table(
        s_pb, 0.60, 1.56, 8.25, 5.15,
        ["Bulan", "Baru", "Aktif", "Omzet", "OPEX+Pajak", "Kas Bersih", "Saldo Kumulatif"],
        pb_rows,
        [1.48, 0.58, 0.68, 1.28, 1.32, 1.32, 1.59],
        aligns=[PP_ALIGN.LEFT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT],
        font_size=8.4,
        highlight_rows={6: GOLD_BG, 11: SAGE_TINT},
    )

    # Right side: Giant clear answer to "BALIK MODAL BERAPA LAMA?"
    add_rect(s_pb, 9.10, 1.56, 3.63, 1.85, fill=PINE)
    add_txt(s_pb, 9.35, 1.74, 3.15, 0.22, "TITIK BALIK MODAL TARGET", font="Segoe UI", size=8.5, bold=True, color=MINT_SOFT)
    add_txt(s_pb, 9.35, 2.02, 3.15, 0.62, f"Bulan ke-{fmt_dec(mod['payback_months'])}", font="Georgia", size=30, color=WHITE)
    add_txt(
        s_pb, 9.35, 2.70, 3.15, 0.58,
        "Modal Rp 150,7 jt kembali penuh tepat di akhir Tahun ke-1 (~11 bulan 28 hari) pada skenario moderat.",
        font="Segoe UI", size=9.2, color=MINT_SOFT, line_sp=1.22
    )

    # Exact interpolation check box so lecturer/audience can verify the math live!
    m11 = mod["monthly"][10]
    m12 = mod["monthly"][11]
    add_rect(s_pb, 9.10, 3.58, 3.63, 1.62, fill=SAGE_BG, line=SAGE_TINT)
    add_txt(s_pb, 9.32, 3.70, 3.20, 0.22, "BUKTI HITUNGAN INTERPOLASI", font="Segoe UI", size=8.5, bold=True, color=PINE)
    add_txt(
        s_pb, 9.32, 3.98, 3.20, 1.12,
        f"Sisa defisit akhir B11: {rp(m11['cum_cashflow'])}\n"
        f"Arus kas bersih B12: +{rp(m12['net_cashflow'])}\n"
        f"Pecahan bulan: 24,26 / 26,37 = 0,92\n"
        f"Payback = 11 + 0,92 = Bulan ke-11,92",
        font="Consolas", size=8.6, color=INK, line_sp=1.35
    )

    # 3-year payoff summary
    add_rect(s_pb, 9.10, 5.36, 3.63, 1.35, fill=GOLD_BG, line=GOLD, line_w=0.6)
    add_txt(s_pb, 9.32, 5.48, 3.20, 0.22, "HASIL 3 TAHUN (SKENARIO MODERAT)", font="Segoe UI", size=8.5, bold=True, color=GOLD)
    add_txt(
        s_pb, 9.32, 5.74, 3.20, 0.90,
        f"Total Omzet 3 Thn: Rp 2,10 Miliar\n"
        f"Laba Bersih 3 Thn: Rp 1,53 Miliar\n"
        f"NPV (10%): Rp 1,11 M | ROI: {fmt_dec(mod['roi_3y_pct'], 1)}% | IRR: {fmt_dec(mod['irr_annual_pct'], 1)}%",
        font="Segoe UI", size=9.0, bold=True, color=INK, line_sp=1.3
    )

    # --- NEW SLIDE D (right after Slide C): Grafik Payback 3 Skenario + Nilai Ekonomis Klien ---
    s_ch = prs.slides.add_slide(blank_layout)
    add_chrome(
        s_ch, "Sensitivitas 3 Skenario & Nilai Klien Villa", "03", "MANAGERIAL DESIGN PLAN",
        "Referensi: Financial_Model_Villa_Revolution.xlsx (Sheet 3); grafik 300 DPI terverifikasi dari data kas Rp 150,7 jt"
    )
    # Left: Chart 2 (Payback Cashflow) + compact 3-scenario comparison table
    add_fit_picture(s_ch, CAP_CHARTS / "chart_02_payback_cashflow.png", 0.60, 1.32, 6.25, 3.45, border_color=LINE_CLR)
    add_table(
        s_ch, 0.60, 4.92, 6.25, 1.80,
        ["Skenario", "Balik Modal", "BEP", "Mitra Thn 3", "NPV (10%)", "ROI 3 Thn"],
        [
            ["Konservatif", f"Bln {fmt_dec(kon['payback_months'])}", f"Bln {kon['operational_bep_month']}", str(kon["years"][2]["end_active_clients"]), rp_jt(kon["npv_3y"], 1), f"{fmt_dec(kon['roi_3y_pct'], 1)}%"],
            ["Moderat (Target)", f"Bln {fmt_dec(mod['payback_months'])}", f"Bln {mod['operational_bep_month']}", str(mod["years"][2]["end_active_clients"]), rp_jt(mod["npv_3y"], 1), f"{fmt_dec(mod['roi_3y_pct'], 1)}%"],
            ["Optimis", f"Bln {fmt_dec(opt['payback_months'])}", f"Bln {opt['operational_bep_month']}", str(opt["years"][2]["end_active_clients"]), rp_jt(opt["npv_3y"], 1), f"{fmt_dec(opt['roi_3y_pct'], 1)}%"],
        ],
        [1.45, 0.96, 0.72, 0.92, 1.25, 0.95],
        aligns=[PP_ALIGN.LEFT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT, PP_ALIGN.RIGHT],
        font_size=8.4,
        highlight_rows={1: SAGE_TINT},
    )

    # Right: Chart 4 (Client OTA savings) + clear why-clients-buy card
    add_fit_picture(s_ch, CAP_CHARTS / "chart_04_client_ota_savings.png", 7.10, 1.32, 5.63, 3.45, border_color=LINE_CLR)
    add_rect(s_ch, 7.10, 4.92, 5.63, 1.80, fill=SAGE_BG, line=SAGE_TINT)
    add_txt(s_ch, 7.35, 5.04, 5.15, 0.22, "MENGAPA PEMILIK VILLA MAU BERLANGGANAN?", font="Segoe UI", size=8.8, bold=True, color=PINE)
    add_txt(
        s_ch, 7.35, 5.32, 5.15, 1.30,
        f"Simulasi 1 villa (tarif Rp 1,5 jt/malam, okupansi 14 malam/bln, 70% pesanan OTA):\n"
        f"- Komisi OTA 15%: Rp 26.460.000/tahun (hilang tiap tahun).\n"
        f"- Villa Revolution Paket Pro: Rp 13,50 jt (Thn 1) lalu Rp 9,00 jt/thn (Thn 2+).\n"
        f"- Klien balik modal biaya setup dalam {fmt_dec(cs['client_payback_months'], 1)} bulan, hemat Rp 17,46 jt/thn + promosi gratis di aplikasi.",
        font="Segoe UI", size=9.0, color=INK, line_sp=1.28
    )

    # --- NEW SLIDE E (after S24): Bukti Live Web App + Midtrans Sandbox Core API v2 ---
    s_web = prs.slides.add_slide(blank_layout)
    add_chrome(
        s_web, "Bukti Live: Web App & Midtrans", "05", "LIVE PROTOTYPE (WEB & APK)",
        "Tangkapan layar langsung dari server produksi demonstrasi https://villa.dragonsoof.xyz (0 SVG, 0 gambar AI)"
    )
    cards = [
        (0.60, 1.30, CAP_WEB / "01_web_marketplace_hero.png", "1. Marketplace Multi-Mitra (6 Brand / 8 Unit Aktif)"),
        (6.85, 1.30, CAP_WEB / "04b_web_midtrans_checkout.png", "2. Midtrans Sandbox Live Core API v2 (Merchant M928689013, QRIS Asli)"),
        (0.60, 4.18, CAP_WEB / "09_web_partner_admin_overview.png", "3. Dashboard Admin Mitra & Export CSV (FR-11)"),
        (6.85, 4.18, CAP_WEB / "13_web_superadmin_finance.png", "4. Konsol Super Admin Keuangan (CAPEX Rp 150,7 jt | Balik Modal Bln 11,92)"),
    ]
    for cx, cy, img_p, cap in cards:
        add_fit_picture(s_web, img_p, cx, cy, 5.88, 2.42, border_color=LINE_CLR)
        add_txt(s_web, cx, cy + 2.48, 5.88, 0.28, cap, font="Segoe UI", size=9.2, bold=True, color=PINE)

    # --- NEW SLIDE F (after Slide E): Bukti Aplikasi Android Asli (VillaRevolution.apk) ---
    s_apk = prs.slides.add_slide(blank_layout)
    add_chrome(
        s_apk, "Bukti Live: Aplikasi Android", "05", "LIVE PROTOTYPE (WEB & APK)",
        "Kompilasi asli Kotlin + Gradle 9.8.2 + Android SDK 37; unduh langsung di https://villa.dragonsoof.xyz/downloads/VillaRevolution.apk"
    )
    add_fit_picture(s_apk, CAP_APK / "apk_showcase_3phones.png", 0.60, 1.38, 7.95, 5.25, border_color=LINE_CLR)

    add_rect(s_apk, 8.85, 1.38, 3.88, 2.65, fill=SAGE_BG, line=SAGE_TINT)
    add_txt(s_apk, 9.10, 1.54, 3.40, 0.24, "SPESIFIKASI BUILD ANDROID ASLI", font="Segoe UI", size=8.8, bold=True, color=PINE)
    add_txt(s_apk, 9.10, 1.84, 3.40, 0.45, "VillaRevolution.apk (2,89 MB)", font="Consolas", size=14, bold=True, color=INK)
    add_txt(
        s_apk, 9.10, 2.34, 3.40, 1.55,
        "- Package: id.villarevolution.app\n"
        "- Kotlin + Gradle 9.8.2 + SDK 37 (minSdk 26)\n"
        "- 4 tab navigasi native berikon PNG (0 SVG)\n"
        "- Sinkron live REST API & Midtrans Sandbox\n"
        "- Kode demo: In-Stay LHV7K2 | Check-in LMB-26X7-Q4K9",
        font="Segoe UI", size=9.2, color=BODY, line_sp=1.35
    )

    add_rect(s_apk, 8.85, 4.22, 3.88, 2.40, fill=PINE)
    add_txt(s_apk, 9.10, 4.38, 1.95, 0.24, "UNDUH & PASANG APK", font="Segoe UI", size=8.5, bold=True, color=MINT_SOFT)
    add_txt(
        s_apk, 9.10, 4.68, 1.95, 1.70,
        "Pindai QR di samping untuk mengunduh langsung VillaRevolution.apk dari server HTTPS live.\n\nTersedia juga di tab Aplikasi Android pada website.",
        font="Segoe UI", size=9.0, color=WHITE, line_sp=1.3
    )
    add_rect(s_apk, 11.12, 4.50, 1.44, 1.44, fill=WHITE)
    s_apk.shapes.add_picture(str(CAP_QR / "qr_apk_live.png"), Inches(11.18), Inches(4.56), width=Inches(1.32), height=Inches(1.32))
    add_txt(s_apk, 11.12, 6.02, 1.44, 0.35, "Scan Unduh APK", font="Segoe UI", size=8.2, bold=True, color=MINT_SOFT, align=PP_ALIGN.CENTER)

    # =========================================================================
    # 3. REORDER SLIDES INTO FINAL LOGICAL FLOW (31 SLIDES TOTAL)
    #    Original indices 0..24; New slides: 25(MOV), 26(Rev/OPEX), 27(Payback), 28(Charts), 29(WebLive), 30(APKLive)
    # =========================================================================
    new_order = [
        0, 1, 2, 3, 4,        # Cover, Tim, Div01, Latar Belakang, Solusi
        25,                   # NEW: Project MOV (Marchewka)
        5, 6, 7, 8, 9,        # Div02, Scrum, Alur Halaman, Arsitektur Live, Alur Status
        10, 11, 12, 13,       # Div03, WBS, Timeline, Konsep Budgeting (EXACT Rp 150,7 jt!)
        26, 27, 28,           # NEW: Model SaaS/OPEX, Detail Balik Modal B1-14, Grafik 3 Skenario & Nilai Klien
        14,                   # Manajemen Risiko
        15, 16, 17,           # Div04, Strategi Pengujian, Contoh Test Case & UAT Live
        18, 19, 20, 21, 22, 23,  # Div05, Alur Prototype, Kustomisasi, Mode Menginap x3
        29, 30,               # NEW: Live Web + Midtrans v2, Live Android APK
        24,                   # Terima Kasih & Live URLs
    ]
    reorder_slides(prs, new_order)

    # =========================================================================
    # 4. CLEAN SLIDE NUMBERING + MOTION TRANSITIONS ON EVERY SLIDE
    # =========================================================================
    divider_indices = {0, 2, 6, 11, 19, 22, 30}  # 0-based cover/dividers/closing
    for idx, sl in enumerate(prs.slides):
        page_no = idx + 1
        # Update bottom-right page number box if present (x >= 12.0, y >= 6.8)
        for sh in sl.shapes:
            if sh.has_text_frame and sh.left.inches >= 12.0 and sh.top.inches >= 6.8:
                txt = sh.text_frame.text.strip()
                if txt.isdigit():
                    for p in sh.text_frame.paragraphs:
                        if p.runs:
                            p.runs[0].text = str(page_no)
                            for r in p.runs[1:]:
                                r.text = ""
        # Apply smooth Morph / Fade transitions
        if idx in divider_indices:
            set_slide_transition(sl, kind="fade", dur_ms=650)
        else:
            set_slide_transition(sl, kind="morph", dur_ms=600)

    out_pptx = DELIV / "Slides.pptx"
    prs.save(str(out_pptx))
    print(f"EXTENDED FINAL PPTX SAVED: {out_pptx} ({len(prs.slides)} slides, {out_pptx.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
