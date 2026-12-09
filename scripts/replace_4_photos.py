import json
import time
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(r"C:\villa-revolution\web\public\assets\photos")
AUDIT_DIR = Path(r"C:\villa-revolution\captures")
H = {"User-Agent": "VillaRevAcademicProject/1.0 (https://villa.dragonsoof.xyz; contact@dragonsoof.xyz)"}


def wm(params):
    req = urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + urllib.parse.urlencode(params), headers=H)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode())


REPLACE = [
    ("villa-lembayung-1.jpg", "Bali villa swimming pool tropical"),
    ("villa-lembayung-2.jpg", "Bali resort pool terrace garden"),
    ("villa-teduh-1.jpg", "Ubud resort infinity pool Bali"),
    ("instay-dining.jpg", "hotel restaurant breakfast terrace resort"),
]

skip_words = [
    "paradisus", "amantaka", "meridien", "alila", "thiranagama", "viceroy",
    "lalu", "rayong", "8545", "3557", "1909", "logo", "map", "flag", "sign",
]
used = set()

for fname, q in REPLACE:
    time.sleep(1.5)
    sr = wm({"action": "query", "list": "search", "srnamespace": "6", "srsearch": q, "srlimit": "20", "format": "json"})
    titles = [
        x["title"] for x in sr.get("query", {}).get("search", [])
        if x["title"].lower().endswith((".jpg", ".jpeg"))
        and x["title"] not in used
        and not any(w in x["title"].lower() for w in skip_words)
    ]
    time.sleep(1.2)
    ii = wm({"action": "query", "titles": "|".join(titles[:14]), "prop": "imageinfo", "iiprop": "url|size|mime", "iiurlwidth": "1400", "format": "json"})
    saved = False
    for p in (ii.get("query") or {}).get("pages", {}).values():
        infos = p.get("imageinfo") or []
        if not infos:
            continue
        info = infos[0]
        w, h = info.get("width") or 0, info.get("height") or 0
        u = info.get("thumburl") or info.get("url")
        if not u or w < 900 or h < 540 or w < h * 1.15:
            continue
        try:
            time.sleep(1.5)
            raw = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=20).read()
            im = Image.open(BytesIO(raw)).convert("RGB")
            px = list(im.resize((40, 40)).getdata())
            sat = sum(abs(r - g) + abs(g - b) for r, g, b in px) / len(px)
            if sat < 22:
                continue
            if im.width > 1400:
                im = im.resize((1400, int(im.height * 1400 / im.width)), Image.Resampling.LANCZOS)
            im.save(OUT_DIR / fname, "JPEG", quality=86, optimize=True)
            t = p["title"]
            used.add(t)
            print(f"REPLACED {fname}: {im.width}x{im.height} <- {t[:60]}")
            saved = True
            break
        except Exception:
            continue
    if not saved:
        print("FAILED REPLACE:", fname)

all_imgs = sorted(OUT_DIR.glob("*.jpg"))
cols, tw, th = 3, 440, 260
rows = (len(all_imgs) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * (th + 30)), (247, 244, 238))
draw = ImageDraw.Draw(sheet)
for i, p in enumerate(all_imgs):
    im = Image.open(p).convert("RGB")
    ir, tr = im.width / im.height, tw / th
    if ir > tr:
        nw = int(im.height * tr)
        im = im.crop(((im.width - nw) // 2, 0, (im.width + nw) // 2, im.height))
    else:
        nh = int(im.width / tr)
        im = im.crop((0, (im.height - nh) // 2, im.width, (im.height + nh) // 2))
    im = im.resize((tw - 14, th - 10), Image.Resampling.LANCZOS)
    cx, cy = (i % cols) * tw + 7, (i // cols) * (th + 30) + 7
    sheet.paste(im, (cx, cy))
    draw.text((cx + 4, cy + th - 6), f"{p.name} ({p.stat().st_size // 1024}KB)", fill=(28, 25, 23))
sheet.save(AUDIT_DIR / "photo_contact_sheet.jpg", "JPEG", quality=88)
print("CONTACT SHEET REBUILT")
