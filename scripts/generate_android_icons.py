"""Generate crisp raster PNG Android launcher icons + copy PNG nav icons (ZERO SVG / ZERO vector XML)."""
import shutil
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

RES_DIR = Path(r"C:\villa-revolution\android-app\app\src\main\res")
ICONS_SRC = Path(r"C:\villa-revolution\web\public\assets\icons")

# 1. Copy 4 crisp PNG nav icons into drawable-xhdpi
dr = RES_DIR / "drawable-xhdpi"
dr.mkdir(parents=True, exist_ok=True)
for src, dst in [
    ("home-forest.png", "ic_nav_home.png"),
    ("calendar-forest.png", "ic_nav_calendar.png"),
    ("key-forest.png", "ic_nav_key.png"),
    ("users-forest.png", "ic_nav_user.png"),
]:
    shutil.copy2(ICONS_SRC / src, dr / dst)

# 2. Generate 512x512 master botanical forest + ivory VR monogram launcher PNG
S = 512
base = Image.new("RGBA", (S, S), (27, 67, 50, 255))
d = ImageDraw.Draw(base)
# Subtle architectural border & terracotta bottom accent bar
d.rounded_rectangle((28, 28, S - 28, S - 28), radius=68, outline=(216, 232, 223, 95), width=8)
d.rounded_rectangle((176, 366, 336, 384), radius=9, fill=(180, 83, 9, 255))

# Draw crisp serif/geometric "VR" centered
try:
    font = ImageFont.truetype(r"C:\Windows\Fonts\georgiab.ttf", 210)
except Exception:
    font = ImageFont.load_default()
bbox = d.textbbox((0, 0), "VR", font=font)
tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
d.text(((S - tw) / 2 - bbox[0], (S - th) / 2 - bbox[1] - 26), "VR", font=font, fill=(247, 244, 238, 255))

# Round version mask
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).ellipse((0, 0, S, S), fill=255)
round_base = Image.new("RGBA", (S, S), (0, 0, 0, 0))
round_base.paste(base, (0, 0), mask)

for folder, sz in [
    ("mipmap-mdpi", 48),
    ("mipmap-hdpi", 72),
    ("mipmap-xhdpi", 96),
    ("mipmap-xxhdpi", 144),
    ("mipmap-xxxhdpi", 192),
]:
    p = RES_DIR / folder
    p.mkdir(parents=True, exist_ok=True)
    base.resize((sz, sz), Image.Resampling.LANCZOS).save(p / "ic_launcher.png", "PNG", optimize=True)
    round_base.resize((sz, sz), Image.Resampling.LANCZOS).save(p / "ic_launcher_round.png", "PNG", optimize=True)

# Also save 512px store icon for Report/PPTX
base.save(Path(r"C:\villa-revolution\captures\apk\app_icon_512.png"), "PNG")
print("ANDROID PNG LAUNCHER & NAV ICONS GENERATED (ZERO SVG / ZERO VECTOR XML)")
