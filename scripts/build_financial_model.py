"""Villa Revolution - Detailed Financial Model, Payback Period, ROI, NPV, IRR & Editorial PNG Charts.

Generates:
1. C:\\villa-revolution\\docs\\financial_summary.json       (exact verified numbers for Report, PPTX & Super Admin)
2. C:\\villa-revolution\\deliverables\\Financial_Model_Villa_Revolution.xlsx (multi-sheet structured workbook)
3. C:\\villa-revolution\\captures\\charts\\chart_01_capex_breakdown.png
4. C:\\villa-revolution\\captures\\charts\\chart_02_payback_cashflow.png
5. C:\\villa-revolution\\captures\\charts\\chart_03_three_year_scenarios.png
6. C:\\villa-revolution\\captures\\charts\\chart_04_client_ota_savings.png

Strict rules:
- ZERO SVG (pure crisp 300 DPI raster PNG charts)
- ZERO emoji
- Authentic Indonesian Rupiah accounting structure, fully reproducible formulas
"""
import json
import math
import os
from pathlib import Path

ROOT = Path(r"C:\villa-revolution")
DOCS_DIR = ROOT / "docs"
CHARTS_DIR = ROOT / "captures" / "charts"
DELIV_DIR = ROOT / "deliverables"
for d in (DOCS_DIR, CHARTS_DIR, DELIV_DIR):
    d.mkdir(parents=True, exist_ok=True)


# =============================================================================
# 1. CAPEX / MODAL AWAL PENGEMBANGAN PROYEK (16 MINGGU / 4 BULAN)
# =============================================================================
CAPEX_ITEMS = [
    # (kode, kategori, item, satuan, qty, harga_satuan)
    ("C-01", "SDM Pengembangan", "Project Manager / Scrum Master (Muhammad Fairuuz Bahii Syah)", "Orang-Bulan", 4, 4_500_000),
    ("C-02", "SDM Pengembangan", "UI/UX Designer (Jellvin Jomerin)", "Orang-Bulan", 4, 4_000_000),
    ("C-03", "SDM Pengembangan", "Frontend Developer Web & Android APK (Matthew Aziel Larumunde)", "Orang-Bulan", 4, 4_500_000),
    ("C-04", "SDM Pengembangan", "Backend Developer API, DB & Midtrans (I Made Anggirah Kesa)", "Orang-Bulan", 4, 4_500_000),
    ("C-05", "SDM Pengembangan", "Quality Assurance & UAT Engineer (Farras Ghazam Hanel)", "Orang-Bulan", 4, 3_500_000),
    ("C-06", "Infrastruktur & Cloud", "Cloud VPS Produksi & Staging + Managed Backup (Masa Dev)", "Bulan", 4, 600_000),
    ("C-07", "Infrastruktur & Cloud", "Domain Resmi, SSL Wildcard & Konfigurasi Email Bisnis", "Paket/Thn", 1, 750_000),
    ("C-08", "Lisensi & Rilis", "Registrasi Google Play Console Developer (Android APK)", "Sekali Bayar", 1, 400_000),
    ("C-09", "Integrasi & Uji", "Integrasi Midtrans, WhatsApp API Sandbox & Perangkat Uji", "Paket", 1, 2_250_000),
    ("C-10", "Pilot & Dokumentasi", "Pelatihan Pilot 2 Mitra Villa, Dokumentasi & Materi Rilis", "Paket", 1, 2_000_000),
]

subtotal_capex = sum(qty * price for _, _, _, _, qty, price in CAPEX_ITEMS)
contingency_rate = 0.10
contingency_amount = int(round(subtotal_capex * contingency_rate))
CAPEX_ITEMS.append(("C-11", "Cadangan Risiko", "Kontingensi Proyek (10% dari Subtotal Biaya Pengembangan)", "Paket", 1, contingency_amount))
TOTAL_CAPEX = subtotal_capex + contingency_amount  # Rp 100.980.000


# =============================================================================
# 2. OPEX BULANAN (PASCA GO-LIVE)
# =============================================================================
FIXED_OPEX_ITEMS = [
    ("O-01", "Cloud VPS Produksi, Backup Harian & CDN Foto Villa", 1_250_000),
    ("O-02", "WhatsApp Business API & Layanan Email Transaksional (SMTP)", 450_000),
    ("O-03", "Pemeliharaan Teknis, Patch Keamanan & Support Mitra (Retainer)", 4_500_000),
    ("O-04", "Pemasaran Digital & Akuisisi Klien Pemilik Villa (Batu, Bali, Bandung)", 2_500_000),
    ("O-05", "Monitoring, Alat Kolaborasi & Administrasi Operasional", 800_000),
]
FIXED_OPEX_MONTHLY = sum(v for _, _, v in FIXED_OPEX_ITEMS)  # Rp 9.500.000 / bulan
VAR_OPEX_PER_ACTIVE_CLIENT = 75_000   # Storage ekstra, WA notif, support per mitra/bulan
ONBOARDING_COST_PER_NEW_CLIENT = 350_000  # Setup brand, input awal foto, training pengurus


# =============================================================================
# 3. PAKET HARGA SAAS TEMPLATE + GRATIS PROMOSI MARKETPLACE
# =============================================================================
PLANS = [
    {
        "code": "starter",
        "name": "Paket Starter (1 Unit Villa)",
        "setup_fee": 2_500_000,
        "monthly_fee": 450_000,
        "mix": 0.50,
        "units": "1 unit villa",
        "highlights": "Website brand sendiri, Dashboard Admin, Pengurus QR, Midtrans QRIS, Listing Gratis di Aplikasi Villa Revolution",
    },
    {
        "code": "pro",
        "name": "Paket Pro (Hingga 3 Unit + In-Stay)",
        "setup_fee": 4_500_000,
        "monthly_fee": 750_000,
        "mix": 0.35,
        "units": "Hingga 3 unit villa",
        "highlights": "Semua fitur Starter + Mode Menginap (In-Stay), Laporan Keuangan Export CSV/PDF, Priority Listing di Marketplace",
    },
    {
        "code": "resort",
        "name": "Paket Resort (Hingga 10 Unit + Featured)",
        "setup_fee": 7_500_000,
        "monthly_fee": 1_250_000,
        "mix": 0.15,
        "units": "Hingga 10 unit villa",
        "highlights": "Semua fitur Pro + Custom Domain, Multi-Staf Check-in, Banner Promosi Featured di Beranda Aplikasi & Web",
    },
]

WEIGHTED_SETUP_FEE = int(round(sum(p["setup_fee"] * p["mix"] for p in PLANS)))      # Rp 3.950.000
WEIGHTED_MONTHLY_FEE = int(round(sum(p["monthly_fee"] * p["mix"] for p in PLANS)))  # Rp 675.000
NET_CONTRIBUTION_MRR = WEIGHTED_MONTHLY_FEE - VAR_OPEX_PER_ACTIVE_CLIENT            # Rp 600.000
NET_CONTRIBUTION_SETUP = WEIGHTED_SETUP_FEE - ONBOARDING_COST_PER_NEW_CLIENT        # Rp 3.600.000
OPERATIONAL_BEP_CLIENTS = math.ceil(FIXED_OPEX_MONTHLY / NET_CONTRIBUTION_MRR)      # 16 klien aktif


# =============================================================================
# 4. SIMULASI ARUS KAS 36 BULAN (3 SKENARIO: KONSERVATIF, MODERAT, OPTIMIS)
# =============================================================================
def simulate_scenario(name, new_clients_schedule, monthly_churn=0.02, discount_rate_annual=0.10):
    """Run exact month-by-month P&L and cashflow for 36 months."""
    rows = []
    active_clients = 0.0
    cum_cashflow = -float(TOTAL_CAPEX)
    payback_month = None
    op_bep_month = None

    for m in range(1, 37):
        new_c = new_clients_schedule(m)
        churned = (active_clients * monthly_churn) if m >= 7 else 0.0
        active_clients = max(0.0, active_clients - churned + new_c)
        active_int = round(active_clients, 2)

        rev_setup = new_c * WEIGHTED_SETUP_FEE
        rev_mrr = int(round(active_clients * WEIGHTED_MONTHLY_FEE))
        total_rev = rev_setup + rev_mrr

        var_opex = int(round(active_clients * VAR_OPEX_PER_ACTIVE_CLIENT))
        onboard_cost = new_c * ONBOARDING_COST_PER_NEW_CLIENT
        total_opex = FIXED_OPEX_MONTHLY + var_opex + onboard_cost

        ebitda = total_rev - total_opex
        # Pajak penghasilan UMKM Final PP 55/2022 (0.5% dari omzet bruto untuk usaha < 4.8M/thn)
        tax_umkm = int(round(total_rev * 0.005))
        net_cashflow = ebitda - tax_umkm

        prev_cum = cum_cashflow
        cum_cashflow += net_cashflow

        if op_bep_month is None and (rev_mrr - (FIXED_OPEX_MONTHLY + var_opex)) >= 0:
            op_bep_month = m

        if payback_month is None and cum_cashflow >= 0:
            frac = (-prev_cum) / net_cashflow if net_cashflow > 0 else 0.0
            payback_month = round((m - 1) + frac, 2)

        rows.append({
            "month": m,
            "new_clients": new_c,
            "active_clients": active_int,
            "rev_setup": rev_setup,
            "rev_mrr": rev_mrr,
            "total_rev": total_rev,
            "fixed_opex": FIXED_OPEX_MONTHLY,
            "var_opex": var_opex + onboard_cost,
            "total_opex": total_opex,
            "tax_umkm": tax_umkm,
            "net_cashflow": net_cashflow,
            "cum_cashflow": int(round(cum_cashflow)),
        })

    # Annual summaries (Year 1, Year 2, Year 3)
    years = []
    annual_cfs = [-float(TOTAL_CAPEX)]
    for yr in (1, 2, 3):
        sl = rows[(yr - 1) * 12 : yr * 12]
        y_rev = sum(r["total_rev"] for r in sl)
        y_opex = sum(r["total_opex"] for r in sl)
        y_tax = sum(r["tax_umkm"] for r in sl)
        y_net = sum(r["net_cashflow"] for r in sl)
        years.append({
            "year": yr,
            "end_active_clients": int(round(sl[-1]["active_clients"])),
            "total_new_clients": sum(r["new_clients"] for r in sl),
            "revenue": y_rev,
            "opex": y_opex,
            "tax": y_tax,
            "net_profit": y_net,
            "cum_cashflow": sl[-1]["cum_cashflow"],
        })
        annual_cfs.append(float(y_net))

    # NPV (10% discount rate, monthly compounding over 36 months)
    r_m = (1 + discount_rate_annual) ** (1 / 12) - 1
    npv = -float(TOTAL_CAPEX) + sum(r["net_cashflow"] / ((1 + r_m) ** r["month"]) for r in rows)

    # IRR (annualized via Newton/bisection on monthly cashflows)
    cfs_m = [-float(TOTAL_CAPEX)] + [float(r["net_cashflow"]) for r in rows]
    lo, hi = -0.5, 2.0
    for _ in range(100):
        mid = (lo + hi) / 2
        val = sum(cf / ((1 + mid) ** t) for t, cf in enumerate(cfs_m))
        if val > 0:
            lo = mid
        else:
            hi = mid
    irr_annual = ((1 + (lo + hi) / 2) ** 12 - 1) * 100

    total_net_3y = sum(r["net_cashflow"] for r in rows)
    roi_1y = ((years[0]["net_profit"] - TOTAL_CAPEX) / TOTAL_CAPEX) * 100
    roi_3y = ((total_net_3y - TOTAL_CAPEX) / TOTAL_CAPEX) * 100

    return {
        "name": name,
        "payback_months": payback_month,
        "operational_bep_month": op_bep_month,
        "npv_3y": int(round(npv)),
        "irr_annual_pct": round(irr_annual, 1),
        "roi_1y_pct": round(roi_1y, 1),
        "roi_3y_pct": round(roi_3y, 1),
        "total_revenue_3y": sum(r["total_rev"] for r in rows),
        "total_net_profit_3y": total_net_3y,
        "years": years,
        "monthly": rows,
    }


SCENARIOS = {
    "konservatif": simulate_scenario(
        "Konservatif",
        lambda m: 1 if m <= 2 else (2 if m <= 6 else (3 if m <= 18 else 3)),
    ),
    "moderat": simulate_scenario(
        "Moderat (Target Utama)",
        lambda m: 2 if m <= 3 else (3 if m <= 6 else (4 if m <= 12 else 5)),
    ),
    "optimis": simulate_scenario(
        "Optimis",
        lambda m: 3 if m <= 3 else (4 if m <= 6 else (5 if m <= 12 else 6)),
    ),
}


# =============================================================================
# 5. SIMULASI PENGHEMATAN & BALIK MODAL KLIEN PEMILIK VILLA (VS KOMISI OTA 15%)
# =============================================================================
def build_client_savings():
    nightly_rate = 1_500_000
    nights_per_month = 14
    gross_monthly = nightly_rate * nights_per_month  # Rp 21.000.000
    ota_share = 0.70
    ota_commission_rate = 0.15
    ota_monthly_fee = int(round(gross_monthly * ota_share * ota_commission_rate))  # Rp 2.205.000/bln

    vr_pro_setup = 4_500_000
    vr_pro_monthly = 750_000
    monthly_net_saving = ota_monthly_fee - vr_pro_monthly  # Rp 1.455.000/bln
    client_payback_months = round(vr_pro_setup / monthly_net_saving, 1)  # ~3.1 bulan
    year1_saving = (ota_monthly_fee * 12) - (vr_pro_setup + vr_pro_monthly * 12)
    year2_saving = (ota_monthly_fee - vr_pro_monthly) * 12

    return {
        "nightly_rate": nightly_rate,
        "nights_per_month": nights_per_month,
        "gross_monthly_revenue": gross_monthly,
        "ota_share_pct": int(ota_share * 100),
        "ota_commission_pct": int(ota_commission_rate * 100),
        "ota_monthly_cost": ota_monthly_fee,
        "ota_annual_cost": ota_monthly_fee * 12,
        "vr_plan": "Paket Pro",
        "vr_setup_fee": vr_pro_setup,
        "vr_monthly_fee": vr_pro_monthly,
        "vr_year1_total_cost": vr_pro_setup + vr_pro_monthly * 12,
        "vr_year2_total_cost": vr_pro_monthly * 12,
        "monthly_net_saving": monthly_net_saving,
        "client_payback_months": client_payback_months,
        "client_year1_net_saving": year1_saving,
        "client_year2_net_saving": year2_saving,
    }


CLIENT_SAVINGS = build_client_savings()

SUMMARY = {
    "currency": "IDR",
    "capex_items": [
        {"code": c, "category": cat, "item": item, "unit": u, "qty": q, "unit_cost": p, "total": q * p}
        for c, cat, item, u, q, p in CAPEX_ITEMS
    ],
    "subtotal_capex": subtotal_capex,
    "contingency_amount": contingency_amount,
    "total_capex": TOTAL_CAPEX,
    "fixed_opex_items": [{"code": c, "item": item, "monthly": m} for c, item, m in FIXED_OPEX_ITEMS],
    "fixed_opex_monthly": FIXED_OPEX_MONTHLY,
    "var_opex_per_active_client": VAR_OPEX_PER_ACTIVE_CLIENT,
    "onboarding_cost_per_new_client": ONBOARDING_COST_PER_NEW_CLIENT,
    "plans": PLANS,
    "weighted_setup_fee": WEIGHTED_SETUP_FEE,
    "weighted_monthly_fee": WEIGHTED_MONTHLY_FEE,
    "net_contribution_mrr": NET_CONTRIBUTION_MRR,
    "operational_bep_clients": OPERATIONAL_BEP_CLIENTS,
    "tax_note": "PPh Final UMKM 0,5% dari omzet bruto (PP No. 55 Tahun 2022)",
    "scenarios": SCENARIOS,
    "client_savings": CLIENT_SAVINGS,
}

(DOCS_DIR / "financial_summary.json").write_text(
    json.dumps(SUMMARY, indent=2, ensure_ascii=False), encoding="utf-8"
)


# =============================================================================
# 6. EXPORT STRUCTURED EXCEL WORKBOOK (Financial_Model_Villa_Revolution.xlsx)
# =============================================================================
def build_excel():
    import openpyxl
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
    from openpyxl.utils import get_column_letter

    wb = openpyxl.Workbook()
    hdr_fill = PatternFill("solid", fgColor="1B4332")
    sub_fill = PatternFill("solid", fgColor="EFEAE0")
    tot_fill = PatternFill("solid", fgColor="E9F2EE")
    hdr_font = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
    bold_font = Font(name="Calibri", size=10.5, bold=True, color="1C1917")
    reg_font = Font(name="Calibri", size=10, color="1C1917")
    title_font = Font(name="Calibri", size=14, bold=True, color="1B4332")
    thin = Side(style="thin", color="D6D0C4")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    rp_fmt = '#,##0'

    def style_table(ws, header_row, max_row, max_col, money_cols=()):
        for c in range(1, max_col + 1):
            cell = ws.cell(header_row, c)
            cell.fill = hdr_fill
            cell.font = hdr_font
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            cell.border = border
        for r in range(header_row + 1, max_row + 1):
            for c in range(1, max_col + 1):
                cell = ws.cell(r, c)
                cell.font = reg_font
                cell.border = border
                if c in money_cols:
                    cell.number_format = rp_fmt
                    cell.alignment = Alignment(horizontal="right", vertical="center")
                else:
                    cell.alignment = Alignment(vertical="center", wrap_text=True)
        for c in range(1, max_col + 1):
            w = max(len(str(ws.cell(r, c).value or "")) for r in range(header_row, max_row + 1))
            ws.column_dimensions[get_column_letter(c)].width = min(max(w + 4, 12), 48)

    # Sheet 1: Ringkasan & CAPEX/OPEX
    ws1 = wb.active
    ws1.title = "1_CAPEX_OPEX_Harga"
    ws1["A1"] = "MODEL KEUANGAN VILLA REVOLUTION - MODAL AWAL (CAPEX), OPEX & PAKET HARGA"
    ws1["A1"].font = title_font
    ws1["A2"] = "Kelompok KonfirmasiPembayaran | IF350-2611-B | Seluruh nilai dalam Rupiah (IDR)"

    ws1.append([])
    ws1.append(["Kode", "Kategori", "Komponen Biaya Modal Awal (CAPEX)", "Satuan", "Qty", "Biaya Satuan (Rp)", "Total (Rp)"])
    for it in SUMMARY["capex_items"]:
        ws1.append([it["code"], it["category"], it["item"], it["unit"], it["qty"], it["unit_cost"], it["total"]])
    ws1.append(["", "", "TOTAL MODAL AWAL (CAPEX)", "", "", "", TOTAL_CAPEX])
    capex_end = ws1.max_row
    style_table(ws1, 4, capex_end, 7, money_cols=(6, 7))
    for c in range(1, 8):
        ws1.cell(capex_end, c).fill = tot_fill
        ws1.cell(capex_end, c).font = bold_font

    ws1.append([])
    opex_start = ws1.max_row + 1
    ws1.append(["Kode", "Komponen Biaya Operasional Tetap Bulanan (Fixed OPEX)", "Biaya / Bulan (Rp)"])
    for it in SUMMARY["fixed_opex_items"]:
        ws1.append([it["code"], it["item"], it["monthly"]])
    ws1.append(["", "TOTAL FIXED OPEX BULANAN", FIXED_OPEX_MONTHLY])
    opex_end = ws1.max_row
    style_table(ws1, opex_start, opex_end, 3, money_cols=(3,))
    for c in range(1, 4):
        ws1.cell(opex_end, c).fill = tot_fill
        ws1.cell(opex_end, c).font = bold_font

    ws1.append([])
    plan_start = ws1.max_row + 1
    ws1.append(["Paket", "Cakupan Unit", "Setup Fee (Rp)", "Langganan / Bln (Rp)", "Bauran Klien", "Manfaat Utama"])
    for p in PLANS:
        ws1.append([p["name"], p["units"], p["setup_fee"], p["monthly_fee"], f"{int(p['mix']*100)}%", p["highlights"]])
    ws1.append(["Rata-rata Tertimbang (ARPU)", "-", WEIGHTED_SETUP_FEE, WEIGHTED_MONTHLY_FEE, "100%", f"BEP Operasional Rutin = {OPERATIONAL_BEP_CLIENTS} klien aktif"])
    plan_end = ws1.max_row
    style_table(ws1, plan_start, plan_end, 6, money_cols=(3, 4))
    for c in range(1, 7):
        ws1.cell(plan_end, c).fill = tot_fill
        ws1.cell(plan_end, c).font = bold_font

    # Sheet 2: Arus Kas Bulanan 1-18 (Skenario Moderat - Target Utama)
    ws2 = wb.create_sheet("2_Cashflow_Bulan_1_18")
    ws2["A1"] = "PROYEKSI ARUS KAS & BALIK MODAL (PAYBACK PERIOD) - SKENARIO MODERAT (BULAN 1-18)"
    ws2["A1"].font = title_font
    mod = SCENARIOS["moderat"]
    ws2["A2"] = f"Modal Awal: Rp {TOTAL_CAPEX:,} | Balik Modal: Bulan ke-{mod['payback_months']} | BEP Operasional Rutin: Bulan ke-{mod['operational_bep_month']} | NPV (3 Thn, 10%): Rp {mod['npv_3y']:,} | IRR: {mod['irr_annual_pct']}%"
    ws2.append([])
    ws2.append(["Bulan", "Klien Baru", "Klien Aktif", "Pendapatan Setup", "Pendapatan MRR", "Total Pendapatan", "Total OPEX", "PPh UMKM 0.5%", "Arus Kas Bersih", "Kumulatif Kas (vs Modal)"])
    for r in mod["monthly"][:18]:
        ws2.append([r["month"], r["new_clients"], r["active_clients"], r["rev_setup"], r["rev_mrr"], r["total_rev"], r["total_opex"], r["tax_umkm"], r["net_cashflow"], r["cum_cashflow"]])
    style_table(ws2, 4, ws2.max_row, 10, money_cols=(4, 5, 6, 7, 8, 9, 10))

    # Sheet 3: Perbandingan 3 Skenario (3 Tahun) + Penghematan Klien
    ws3 = wb.create_sheet("3_Skenario_3Thn_dan_Klien")
    ws3["A1"] = "PERBANDINGAN 3 SKENARIO KEUANGAN (3 TAHUN) & PENGHEMATAN KLIEN VILLA"
    ws3["A1"].font = title_font
    ws3.append([])
    ws3.append(["Skenario", "Balik Modal (Bulan)", "BEP Rutin (Bulan)", "Klien Aktif Thn 3", "Total Pendapatan 3 Thn", "Laba Bersih 3 Thn", "ROI 3 Thn (%)", "NPV 3 Thn (10%)", "IRR Tahunan (%)"])
    for key in ("konservatif", "moderat", "optimis"):
        s = SCENARIOS[key]
        ws3.append([s["name"], s["payback_months"], s["operational_bep_month"], s["years"][2]["end_active_clients"], s["total_revenue_3y"], s["total_net_profit_3y"], s["roi_3y_pct"], s["npv_3y"], s["irr_annual_pct"]])
    style_table(ws3, 3, ws3.max_row, 9, money_cols=(5, 6, 8))

    ws3.append([])
    cs_start = ws3.max_row + 1
    ws3.append(["Metrik Penghematan Klien Pemilik Villa (1 Villa, Rp 1,5jt/malam, 14 malam/bln)", "Nilai"])
    cs = CLIENT_SAVINGS
    for k, v in [
        ("Omzet Kotor Villa per Bulan", cs["gross_monthly_revenue"]),
        ("Potongan Komisi OTA per Bulan (70% pesanan, komisi 15%)", cs["ota_monthly_cost"]),
        ("Total Biaya OTA per Tahun", cs["ota_annual_cost"]),
        ("Biaya Villa Revolution Paket Pro (Setup Sekali Bayar)", cs["vr_setup_fee"]),
        ("Langganan Bulanan Villa Revolution Paket Pro", cs["vr_monthly_fee"]),
        ("Penghematan Bersih Klien per Bulan", cs["monthly_net_saving"]),
        ("Balik Modal Klien untuk Biaya Setup (Bulan)", cs["client_payback_months"]),
        ("Penghematan Bersih Klien Tahun ke-1", cs["client_year1_net_saving"]),
        ("Penghematan Bersih Klien Tahun ke-2 dst.", cs["client_year2_net_saving"]),
    ]:
        ws3.append([k, v])
    style_table(ws3, cs_start, ws3.max_row, 2, money_cols=(2,))

    out_xlsx = DELIV_DIR / "Financial_Model_Villa_Revolution.xlsx"
    wb.save(out_xlsx)
    print("EXCEL SAVED:", out_xlsx)


# =============================================================================
# 7. EDITORIAL 300 DPI PNG CHARTS (ZERO SVG, WARM HOSPITALITY PALETTE)
# =============================================================================
def build_charts():
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    import matplotlib.ticker as mtick

    BG = "#F7F4EE"
    CARD = "#FFFFFF"
    INK = "#1C1917"
    MUTED = "#57534E"
    GRID = "#E5DFD4"
    FOREST = "#1B4332"
    SAGE = "#407960"
    TERRA = "#B45309"
    SAND = "#A89F91"
    RED = "#991B1B"

    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "axes.edgecolor": "#D6D0C4",
        "axes.linewidth": 0.9,
        "figure.facecolor": BG,
        "axes.facecolor": CARD,
        "text.color": INK,
        "axes.labelcolor": MUTED,
        "xtick.color": MUTED,
        "ytick.color": MUTED,
    })

    # --- CHART 1: CAPEX BREAKDOWN (Horizontal Clean Bar) ---
    cats = {}
    for it in SUMMARY["capex_items"]:
        cats[it["category"]] = cats.get(it["category"], 0) + it["total"]
    labels = list(cats.keys())
    vals_m = [v / 1_000_000 for v in cats.values()]
    colors = [FOREST, TERRA, SAGE, "#6B7280", "#8C6D46", SAND][: len(labels)]

    fig, ax = plt.subplots(figsize=(9.2, 4.8), dpi=300)
    y_pos = list(range(len(labels)))[::-1]
    bars = ax.barh(y_pos, vals_m, height=0.56, color=colors, edgecolor="none")
    ax.set_yticks(y_pos)
    ax.set_yticklabels(labels, fontsize=10, fontweight="bold", color=INK)
    ax.set_xlabel("Nilai Anggaran (Juta Rupiah)", fontsize=9.5, labelpad=8)
    ax.set_xlim(0, max(vals_m) * 1.36)
    ax.grid(axis="x", color=GRID, linestyle="-", linewidth=0.7)
    ax.set_axisbelow(True)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    for bar, v in zip(bars, vals_m):
        pct = (v * 1_000_000 / TOTAL_CAPEX) * 100
        ax.text(v + 1.2, bar.get_y() + bar.get_height() / 2,
                f"Rp {v:.2f} jt ({pct:.1f}%)", va="center", fontsize=9.2, fontweight="bold", color=INK)
    fig.suptitle("Struktur Modal Awal Pengembangan Proyek (CAPEX)", x=0.04, y=0.96, ha="left", fontsize=13.5, fontweight="bold", color=INK)
    ax.set_title(f"Total Anggaran 16 Minggu: Rp {TOTAL_CAPEX:,.0f} (Termasuk Kontingensi 10%)".replace(",", "."), loc="left", fontsize=9.5, color=MUTED, pad=10)
    fig.tight_layout(rect=[0.01, 0.01, 0.99, 0.91])
    fig.savefig(CHARTS_DIR / "chart_01_capex_breakdown.png", dpi=300)
    plt.close(fig)

    # --- CHART 2: PAYBACK PERIOD & CUMULATIVE CASHFLOW (MONTH 0-18) ---
    mod = SCENARIOS["moderat"]
    kon = SCENARIOS["konservatif"]
    opt = SCENARIOS["optimis"]
    months = [0] + [r["month"] for r in mod["monthly"][:18]]
    c_mod = [-TOTAL_CAPEX / 1e6] + [r["cum_cashflow"] / 1e6 for r in mod["monthly"][:18]]
    c_kon = [-TOTAL_CAPEX / 1e6] + [r["cum_cashflow"] / 1e6 for r in kon["monthly"][:18]]
    c_opt = [-TOTAL_CAPEX / 1e6] + [r["cum_cashflow"] / 1e6 for r in opt["monthly"][:18]]

    fig, ax = plt.subplots(figsize=(9.6, 5.2), dpi=300)
    ax.axhline(0, color=INK, linewidth=1.2, linestyle="--", alpha=0.75)
    ax.fill_between(months, c_mod, 0, where=[v >= 0 for v in c_mod], interpolate=True, color="#D8EBE1", alpha=0.55)
    ax.fill_between(months, c_mod, 0, where=[v < 0 for v in c_mod], interpolate=True, color="#F5E4D7", alpha=0.55)

    ax.plot(months, c_opt, color=SAGE, linewidth=2.0, linestyle=":", label=f"Optimis (Balik Modal: Bln {opt['payback_months']})")
    ax.plot(months, c_mod, color=FOREST, linewidth=2.8, marker="o", markersize=4.5, label=f"Moderat / Target (Balik Modal: Bln {mod['payback_months']})")
    ax.plot(months, c_kon, color=TERRA, linewidth=2.0, linestyle="--", label=f"Konservatif (Balik Modal: Bln {kon['payback_months']})")

    pb = mod["payback_months"]
    ax.scatter([pb], [0], color=RED, s=55, zorder=6)
    ax.annotate(
        f"Titik Balik Modal Target\nBulan ke-{pb}",
        xy=(pb, 0), xytext=(pb - 5.2, 145),
        fontsize=9.2, fontweight="bold", color=INK,
        bbox=dict(boxstyle="round,pad=0.45", facecolor=CARD, edgecolor=FOREST, linewidth=1.1),
        arrowprops=dict(arrowstyle="-|>", color=FOREST, lw=1.2),
    )

    ax.set_xticks(range(0, 19, 2))
    ax.set_xticklabels([f"B{m}" for m in range(0, 19, 2)], fontsize=9)
    ax.set_xlabel("Periode Operasional Pasca Rilis (Bulan)", fontsize=9.5, labelpad=8)
    ax.set_ylabel("Arus Kas Kumulatif (Juta Rupiah)", fontsize=9.5)
    ax.yaxis.set_major_formatter(mtick.FuncFormatter(lambda x, _: f"Rp {x:,.0f} jt"))
    ax.grid(True, color=GRID, linewidth=0.7)
    ax.set_axisbelow(True)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.legend(frameon=True, facecolor=CARD, edgecolor=GRID, fontsize=8.8, loc="upper left")
    fig.suptitle("Analisis Balik Modal (Payback Period) - Bulan 0 s.d. Bulan 18", x=0.04, y=0.96, ha="left", fontsize=13.5, fontweight="bold", color=INK)
    ax.set_title(f"Modal Awal Rp {TOTAL_CAPEX/1e6:.2f} jt | BEP Operasional Rutin: {OPERATIONAL_BEP_CLIENTS} Klien Aktif (Bulan ke-{mod['operational_bep_month']})", loc="left", fontsize=9.5, color=MUTED, pad=10)
    fig.tight_layout(rect=[0.01, 0.01, 0.99, 0.91])
    fig.savefig(CHARTS_DIR / "chart_02_payback_cashflow.png", dpi=300)
    plt.close(fig)

    # --- CHART 3: 3-YEAR REVENUE VS OPEX VS NET PROFIT (MODERAT) ---
    yrs = ["Tahun 1", "Tahun 2", "Tahun 3"]
    revs = [y["revenue"] / 1e6 for y in mod["years"]]
    opexs = [(y["opex"] + y["tax"]) / 1e6 for y in mod["years"]]
    nets = [y["net_profit"] / 1e6 for y in mod["years"]]

    fig, ax = plt.subplots(figsize=(9.2, 4.9), dpi=300)
    x = [0, 1, 2]
    w = 0.25
    b1 = ax.bar([i - w for i in x], revs, width=w, color=FOREST, label="Pendapatan Kotor")
    b2 = ax.bar(x, opexs, width=w, color=SAND, label="Total OPEX + Pajak UMKM")
    b3 = ax.bar([i + w for i in x], nets, width=w, color=TERRA, label="Laba Bersih Operasional")

    for bars in (b1, b2, b3):
        for bar in bars:
            h = bar.get_height()
            ax.text(bar.get_x() + bar.get_width() / 2, h + 14, f"{h:.0f} jt", ha="center", va="bottom", fontsize=8.5, fontweight="bold", color=INK)

    ax.set_xticks(x)
    ax.set_xticklabels([f"{yrs[i]}\n({mod['years'][i]['end_active_clients']} klien aktif)" for i in range(3)], fontsize=9.5, fontweight="bold", color=INK)
    ax.set_ylabel("Nilai Tahunan (Juta Rupiah)", fontsize=9.5)
    ax.set_ylim(0, max(revs) * 1.18)
    ax.grid(axis="y", color=GRID, linewidth=0.7)
    ax.set_axisbelow(True)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    ax.legend(frameon=True, facecolor=CARD, edgecolor=GRID, fontsize=9, loc="upper left")
    fig.suptitle("Proyeksi Pendapatan, Biaya Operasional & Laba Bersih 3 Tahun", x=0.04, y=0.96, ha="left", fontsize=13.5, fontweight="bold", color=INK)
    ax.set_title(f"Skenario Moderat | ROI 3 Thn: {mod['roi_3y_pct']}% | NPV (10%): Rp {mod['npv_3y']/1e6:.1f} jt | IRR: {mod['irr_annual_pct']}%/thn", loc="left", fontsize=9.5, color=MUTED, pad=10)
    fig.tight_layout(rect=[0.01, 0.01, 0.99, 0.91])
    fig.savefig(CHARTS_DIR / "chart_03_three_year_scenarios.png", dpi=300)
    plt.close(fig)

    # --- CHART 4: CLIENT SAVINGS VS OTA COMMISSION ---
    cs = CLIENT_SAVINGS
    fig, ax = plt.subplots(figsize=(8.8, 4.6), dpi=300)
    cats4 = ["Biaya Komisi OTA\n(15%, 70% Pesanan)", "Villa Revolution\nPaket Pro (Thn 1)", "Villa Revolution\nPaket Pro (Thn 2)"]
    vals4 = [cs["ota_annual_cost"] / 1e6, cs["vr_year1_total_cost"] / 1e6, cs["vr_year2_total_cost"] / 1e6]
    cols4 = [RED, TERRA, FOREST]
    bars = ax.bar(cats4, vals4, width=0.48, color=cols4)
    for bar, v in zip(bars, vals4):
        ax.text(bar.get_x() + bar.get_width() / 2, v + 0.7, f"Rp {v:.2f} jt/thn", ha="center", va="bottom", fontsize=9.5, fontweight="bold", color=INK)
    ax.set_ylim(0, max(vals4) * 1.24)
    ax.set_ylabel("Beban Biaya Tahunan Pemilik Villa (Juta Rp)", fontsize=9.5)
    ax.grid(axis="y", color=GRID, linewidth=0.7)
    ax.set_axisbelow(True)
    ax.spines["top"].set_visible(False)
    ax.spines["right"].set_visible(False)
    fig.suptitle("Nilai Ekonomis bagi Klien Pemilik Villa (0% Komisi Booking)", x=0.04, y=0.96, ha="left", fontsize=13.2, fontweight="bold", color=INK)
    ax.set_title(f"Simulasi 1 Villa (Rp 1,5 jt/mlm, 14 mlm/bln): Klien Balik Modal Setup dalam {cs['client_payback_months']} Bulan | Hemat Rp {cs['client_year2_net_saving']/1e6:.2f} jt/thn", loc="left", fontsize=9.2, color=MUTED, pad=10)
    fig.tight_layout(rect=[0.01, 0.01, 0.99, 0.91])
    fig.savefig(CHARTS_DIR / "chart_04_client_ota_savings.png", dpi=300)
    plt.close(fig)
    print("ALL 4 CHARTS SAVED TO:", CHARTS_DIR)


if __name__ == "__main__":
    print(f"TOTAL CAPEX: Rp {TOTAL_CAPEX:,}")
    print(f"FIXED OPEX/MO: Rp {FIXED_OPEX_MONTHLY:,} | OPERATIONAL BEP: {OPERATIONAL_BEP_CLIENTS} active clients")
    for k, s in SCENARIOS.items():
        print(f"  [{k.upper()}] Payback={s['payback_months']} mo | OpBEP=mo {s['operational_bep_month']} | NPV3Y=Rp {s['npv_3y']:,} | IRR={s['irr_annual_pct']}% | ROI3Y={s['roi_3y_pct']}%")
    print(f"CLIENT PAYBACK: {CLIENT_SAVINGS['client_payback_months']} mo | Y1 saving=Rp {CLIENT_SAVINGS['client_year1_net_saving']:,} | Y2 saving=Rp {CLIENT_SAVINGS['client_year2_net_saving']:,}")
    build_excel()
    build_charts()
