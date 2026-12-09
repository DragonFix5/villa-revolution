"""Compose clean realistic Android APK preview frames wrapping the live ?client=android captures
with the exact native Android Top Header and 4-Tab PNG Bottom Navigation Bar from activity_main.xml.
Produces 3 individual framed PNGs + 1 side-by-side 3-phone editorial showcase PNG for Progress Report & PPTX!
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

CAP_APK = Path(r"C:\villa-revolution\captures\apk")
ICONS = Path(r"C:\villa-revolution\web\public\assets\icons")

try:
    F_BOLD = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 22)
    F_SM = ImageFont.truetype(r"C:\Windows\Fonts\segoeui.ttf", 16)
    F_TAB = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 15)
    F_STAT = ImageFont.truetype(r"C:\Windows\Fonts\segoeuib.ttf", 17)
except Exception:
    F_BOLD = F_SM = F_TAB = F_STAT = ImageFont.load_default()


def build_phone_frame(raw_png_path, active_tab_idx, out_path):
    raw = Image.open(raw_png_path).convert("RGBA")
    # Target screen inside phone: 540 x 1140
    SW, SH = 540, 1140
    PAD = 18
    W, H = SW + PAD * 2, SH + PAD * 2

    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    # Dark anodized phone bezel
    d.rounded_rectangle((0, 0, W - 1, H - 1), radius=46, fill=(24, 24, 27, 255), outline=(64, 64, 70, 255), width=3)

    # Inner screen canvas
    scr = Image.new("RGBA", (SW, SH), (247, 244, 238, 255))
    sd = ImageDraw.Draw(scr)

    # 1. Android Status Bar (38px, #143326)
    sd.rectangle((0, 0, SW, 38), fill=(20, 51, 38, 255))
    sd.text((22, 9), "09:41", font=F_STAT, fill=(255, 255, 255, 255))
    sd.text((SW - 108, 9), "5G  100%", font=F_STAT, fill=(216, 232, 223, 255))

    # 2. Native App Header (76px, #1B4332)
    sd.rectangle((0, 38, SW, 114), fill=(27, 67, 50, 255))
    sd.rounded_rectangle((18, 52, 66, 100), radius=10, fill=(39, 92, 69, 255))
    sd.text((27, 62), "VR", font=F_BOLD, fill=(255, 255, 255, 255))
    sd.text((80, 52), "Villa Revolution", font=F_BOLD, fill=(255, 255, 255, 255))
    sd.text((80, 80), "Katalog Villa Resmi & Mode Menginap", font=F_SM, fill=(216, 232, 223, 255))
    sd.rounded_rectangle((SW - 122, 57, SW - 16, 96), radius=8, fill=(39, 92, 69, 255))
    sd.text((SW - 110, 66), "Muat Ulang", font=F_TAB, fill=(255, 255, 255, 255))

    # 3. Live WebView content cropped cleanly to middle area (114 .. SH-84)
    mid_h = SH - 114 - 84
    raw_scaled = raw.resize((SW, int(raw.height * SW / raw.width)), Image.Resampling.LANCZOS)
    scr.paste(raw_scaled.crop((0, 0, SW, min(mid_h, raw_scaled.height))), (0, 114))

    # 4. Native Bottom Navigation Bar (84px, #FFFFFF + hairline)
    by = SH - 84
    sd.rectangle((0, by, SW, SH), fill=(255, 255, 255, 255))
    sd.line((0, by, SW, by), fill=(226, 220, 208, 255), width=2)
    tabs = [
        ("Jelajah", "home"),
        ("Pesanan", "calendar"),
        ("Menginap", "key"),
        ("Portal", "users"),
    ]
    col_w = SW // 4
    for i, (label, ic_name) in enumerate(tabs):
        cx = i * col_w + col_w // 2
        variant = "forest" if i == active_tab_idx else "muted"
        ico = Image.open(ICONS / f"{ic_name}-{variant}.png").convert("RGBA").resize((30, 30), Image.Resampling.LANCZOS)
        scr.alpha_composite(ico, (cx - 15, by + 13))
        bbox = sd.textbbox((0, 0), label, font=F_TAB)
        tw = bbox[2] - bbox[0]
        col = (27, 67, 50, 255) if i == active_tab_idx else (110, 104, 97, 255)
        sd.text((cx - tw // 2, by + 48), label, font=F_TAB, fill=col)

    # Rounded clip mask for screen
    mask = Image.new("L", (SW, SH), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, SW - 1, SH - 1), radius=34, fill=255)
    canvas.paste(scr, (PAD, PAD), mask)
    canvas.save(out_path, "PNG", optimize=True)
    return canvas


p1 = build_phone_frame(CAP_APK / "apk_raw_explore.png", 0, CAP_APK / "apk_framed_01_explore.png")
p2 = build_phone_frame(CAP_APK / "apk_raw_detail.png", 0, CAP_APK / "apk_framed_02_detail.png")
p3 = build_phone_frame(CAP_APK / "apk_raw_instay.png", 2, CAP_APK / "apk_framed_03_instay.png")

# Build crisp 3-phone horizontal editorial showcase on warm ivory background (1800 x 1060)
SC = 0.78
phones = [p.resize((int(p.width * SC), int(p.height * SC)), Image.Resampling.LANCZOS) for p in (p1, p2, p3)]
gap = 46
total_w = sum(p.width for p in phones) + gap * 2 + 120
total_h = phones[0].height + 140
board = Image.new("RGB", (total_w, total_h), (247, 244, 238))
bd = ImageDraw.Draw(board)
captions = ["1. Katalog Marketplace Multi-Mitra", "2. Detail Villa & Kalender Real-Time", "3. Mode Menginap (Kode LHV7K2)"]
x = 60
for p, cap in zip(phones, captions):
    board.paste(p, (x, 36), p)
    bbox = bd.textbbox((0, 0), cap, font=F_BOLD)
    cw = bbox[2] - bbox[0]
    bd.text((x + (p.width - cw) // 2, 36 + p.height + 24), cap, font=F_BOLD, fill=(28, 25, 23))
    x += p.width + gap

board.save(CAP_APK / "apk_showcase_3phones.png", "PNG", optimize=True)
print("ANDROID APK FRAMED SHOWCASE GENERATED:", CAP_APK / "apk_showcase_3phones.png")
