"""Generate crisp 4x-supersampled transparent 64x64 raster PNG icons (ZERO SVG, ZERO emoji).

Output directory: C:\\villa-revolution\\web\\public\\assets\\icons\\
Produces clean minimal architectural stroke icons in 4 palettes:
- dark   (#1C1917)
- muted  (#57534E)
- forest (#1B4332)
- white  (#FFFFFF)
"""
import math
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(r"C:\villa-revolution\web\public\assets\icons")
OUT_DIR.mkdir(parents=True, exist_ok=True)

PALETTES = {
    "dark": (28, 25, 23, 255),
    "muted": (87, 83, 78, 255),
    "forest": (27, 67, 50, 255),
    "white": (255, 255, 255, 255),
    "terra": (180, 83, 9, 255),
}

S = 256  # 4x supersample canvas -> LANCZOS downsample to 64x64
W = 16   # crisp stroke width on 256px canvas (= 4px visually, clean editorial weight)


def new_canvas():
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    return img, ImageDraw.Draw(img)


def save_icon(img, name, variant):
    small = img.resize((64, 64), Image.Resampling.LANCZOS)
    small.save(OUT_DIR / f"{name}-{variant}.png", "PNG", optimize=True)


def draw_icon(name, col):
    img, d = new_canvas()
    if name == "search":
        d.ellipse((42, 42, 174, 174), outline=col, width=W)
        d.line((158, 158, 214, 214), fill=col, width=W)
    elif name == "calendar":
        d.rounded_rectangle((34, 52, 222, 220), radius=24, outline=col, width=W)
        d.line((34, 104, 222, 104), fill=col, width=W)
        d.line((84, 30, 84, 70), fill=col, width=W)
        d.line((172, 30, 172, 70), fill=col, width=W)
        for gx in (78, 128, 178):
            for gy in (140, 180):
                d.ellipse((gx - 9, gy - 9, gx + 9, gy + 9), fill=col)
    elif name == "users":
        d.ellipse((68, 44, 136, 112), outline=col, width=W)
        d.arc((30, 132, 174, 240), 190, 350, fill=col, width=W)
        d.ellipse((150, 60, 202, 112), outline=col, width=W)
        d.arc((140, 140, 232, 236), 215, 345, fill=col, width=W)
    elif name == "bed":
        d.line((30, 198, 30, 74), fill=col, width=W)
        d.line((30, 154, 226, 154), fill=col, width=W)
        d.line((226, 154, 226, 198), fill=col, width=W)
        d.rounded_rectangle((52, 104, 114, 154), radius=14, outline=col, width=W)
        d.rounded_rectangle((114, 112, 222, 154), radius=14, outline=col, width=W)
    elif name == "pin":
        d.arc((54, 28, 202, 176), 150, 390, fill=col, width=W)
        d.line((62, 136, 128, 228), fill=col, width=W)
        d.line((194, 136, 128, 228), fill=col, width=W)
        d.ellipse((100, 74, 156, 130), outline=col, width=W)
    elif name == "star":
        pts = []
        for i in range(10):
            ang = math.radians(-90 + i * 36)
            r = 98 if i % 2 == 0 else 44
            pts.append((128 + r * math.cos(ang), 132 + r * math.sin(ang)))
        d.polygon(pts, fill=col)
    elif name == "shield":
        pts = [(128, 28), (212, 62), (206, 146), (128, 226), (50, 146), (44, 62)]
        d.polygon(pts, outline=col, width=W)
        d.line((92, 128, 118, 154), fill=col, width=W)
        d.line((118, 154, 168, 98), fill=col, width=W)
    elif name == "qr":
        for x0, y0 in ((34, 34), (150, 34), (34, 150)):
            d.rounded_rectangle((x0, y0, x0 + 72, y0 + 72), radius=10, outline=col, width=W)
            d.rectangle((x0 + 24, y0 + 24, x0 + 48, y0 + 48), fill=col)
        for bx, by in ((154, 154), (192, 154), (154, 192), (192, 192), (173, 173)):
            d.rectangle((bx, by, bx + 22, by + 22), fill=col)
    elif name == "check":
        d.line((46, 132, 104, 190), fill=col, width=W + 4)
        d.line((104, 190, 212, 72), fill=col, width=W + 4)
    elif name == "key":
        d.ellipse((34, 86, 114, 166), outline=col, width=W)
        d.line((114, 126, 222, 126), fill=col, width=W)
        d.line((182, 126, 182, 164), fill=col, width=W)
        d.line((212, 126, 212, 156), fill=col, width=W)
    elif name == "home":
        d.line((32, 124, 128, 36), fill=col, width=W)
        d.line((128, 36, 224, 124), fill=col, width=W)
        d.line((56, 108, 56, 216), fill=col, width=W)
        d.line((200, 108, 200, 216), fill=col, width=W)
        d.line((56, 216, 200, 216), fill=col, width=W)
        d.rectangle((106, 150, 150, 216), outline=col, width=W)
    elif name == "chart":
        d.line((36, 214, 220, 214), fill=col, width=W)
        d.rounded_rectangle((54, 134, 90, 214), radius=6, fill=col)
        d.rounded_rectangle((110, 88, 146, 214), radius=6, fill=col)
        d.rounded_rectangle((166, 48, 202, 214), radius=6, fill=col)
    elif name == "sliders":
        for yy, cx in ((68, 92), (128, 166), (188, 110)):
            d.line((36, yy, 220, yy), fill=col, width=W)
            d.ellipse((cx - 22, yy - 22, cx + 22, yy + 22), fill=col)
    elif name == "utensils":
        d.line((76, 36, 76, 220), fill=col, width=W)
        d.line((54, 36, 54, 102), fill=col, width=12)
        d.line((98, 36, 98, 102), fill=col, width=12)
        d.line((54, 102, 98, 102), fill=col, width=12)
        d.line((176, 36, 176, 220), fill=col, width=W)
        d.arc((148, 36, 204, 130), 270, 90, fill=col, width=W)
    elif name == "bell":
        d.arc((64, 48, 192, 176), 180, 360, fill=col, width=W)
        d.line((64, 112, 46, 184), fill=col, width=W)
        d.line((192, 112, 210, 184), fill=col, width=W)
        d.line((38, 184, 218, 184), fill=col, width=W)
        d.arc((102, 184, 154, 224), 0, 180, fill=col, width=W)
    elif name == "phone":
        d.rounded_rectangle((68, 26, 188, 230), radius=24, outline=col, width=W)
        d.line((108, 196, 148, 196), fill=col, width=W)
    elif name == "download":
        d.line((128, 38, 128, 164), fill=col, width=W)
        d.line((84, 122, 128, 168), fill=col, width=W)
        d.line((172, 122, 128, 168), fill=col, width=W)
        d.line((42, 182, 42, 214), fill=col, width=W)
        d.line((42, 214, 214, 214), fill=col, width=W)
        d.line((214, 182, 214, 214), fill=col, width=W)
    elif name == "plus":
        d.line((128, 46, 128, 210), fill=col, width=W)
        d.line((46, 128, 210, 128), fill=col, width=W)
    elif name == "arrow-right":
        d.line((44, 128, 208, 128), fill=col, width=W)
        d.line((150, 70, 210, 128), fill=col, width=W)
        d.line((150, 186, 210, 128), fill=col, width=W)
    elif name == "building":
        d.rounded_rectangle((46, 36, 210, 220), radius=12, outline=col, width=W)
        for gx in (82, 128, 174):
            for gy in (76, 120):
                d.rectangle((gx - 10, gy - 10, gx + 10, gy + 10), fill=col)
        d.rectangle((106, 164, 150, 220), outline=col, width=W)
    elif name == "wallet":
        d.rounded_rectangle((34, 58, 222, 204), radius=22, outline=col, width=W)
        d.rounded_rectangle((150, 108, 222, 156), radius=14, outline=col, width=W)
        d.ellipse((168, 122, 188, 142), fill=col)
    elif name == "logout":
        d.line((44, 44, 128, 44), fill=col, width=W)
        d.line((44, 44, 44, 212), fill=col, width=W)
        d.line((44, 212, 128, 212), fill=col, width=W)
        d.line((102, 128, 212, 128), fill=col, width=W)
        d.line((166, 84, 212, 128), fill=col, width=W)
        d.line((166, 172, 212, 128), fill=col, width=W)
    return img


ICON_NAMES = [
    "search", "calendar", "users", "bed", "pin", "star", "shield", "qr",
    "check", "key", "home", "chart", "sliders", "utensils", "bell", "phone",
    "download", "plus", "arrow-right", "building", "wallet", "logout",
]

if __name__ == "__main__":
    count = 0
    for name in ICON_NAMES:
        for vname, rgba in PALETTES.items():
            img = draw_icon(name, rgba)
            save_icon(img, name, vname)
            count += 1
    print(f"GENERATED {count} CRISP RASTER PNG ICONS IN {OUT_DIR}")
