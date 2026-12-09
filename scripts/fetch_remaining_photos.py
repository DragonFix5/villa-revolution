"""Fetch the final 6 real tropical villa/resort photos from Wikimedia Commons (broader verified categories)."""
import json
import time
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(r"C:\villa-revolution\web\public\assets\photos")
AUDIT_DIR = Path(r"C:\villa-revolution\captures")
HEADERS = {"User-Agent": "VillaRevAcademicProject/1.0 (https://villa.dragonsoof.xyz; contact@dragonsoof.xyz)"}


def wm_get(params):
    qs = urllib.parse.urlencode(params)
    req = urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + qs, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.loads(r.read().decode("utf-8"))


# Targeted high-yield Wikimedia searches for real tropical villas, resorts, dining, highland cabins
TARGETS = [
    ("villa-teduh-2.jpg", "Ubud Bali hotel pool"),
    ("villa-selaras-1.jpg", "wooden villa Bali garden"),
    ("villa-cakrawala-1.jpg", "infinity pool mountain resort"),
    ("villa-saraswati-1.jpg", "Java Indonesia resort hotel garden"),
    ("instay-dining.jpg", "hotel breakfast terrace tropical"),
    ("partner-hero.jpg", "Bali luxury resort pool night"),
]

used = set()
for fname, query in TARGETS:
    dst = OUT_DIR / fname
    if dst.exists() and dst.stat().st_size > 20000:
        print("ALREADY HAVE:", fname)
        continue
    saved = False
    for q in (query, "resort swimming pool tropical", "luxury hotel villa garden"):
        try:
            time.sleep(1.5)
            sr = wm_get({"action": "query", "list": "search", "srnamespace": "6", "srsearch": q, "srlimit": "15", "format": "json"})
            titles = [
                x["title"] for x in sr.get("query", {}).get("search", [])
                if x["title"].lower().endswith((".jpg", ".jpeg"))
                and x["title"] not in used
                and not any(s in x["title"] for s in ["Paradisus", "Amantaka", "Meridien", "Alila", "Thiranagama", "logo", "Logo", "map", "Map"])
            ]
            if not titles:
                continue
            time.sleep(1.2)
            ii = wm_get({"action": "query", "titles": "|".join(titles[:10]), "prop": "imageinfo", "iiprop": "url|size|mime", "iiurlwidth": "1400", "format": "json"})
            for p in (ii.get("query") or {}).get("pages", {}).values():
                infos = p.get("imageinfo") or []
                if not infos:
                    continue
                info = infos[0]
                w, h = info.get("width") or 0, info.get("height") or 0
                u = info.get("thumburl") or info.get("url")
                if not u or w < 800 or h < 480 or w < h * 1.1:
                    continue
                try:
                    time.sleep(1.4)
                    raw = urllib.request.urlopen(urllib.request.Request(u, headers=HEADERS), timeout=20).read()
                    im = Image.open(BytesIO(raw)).convert("RGB")
                    if im.width < 700 or im.height < 420:
                        continue
                    if im.width > 1400:
                        im = im.resize((1400, int(im.height * 1400 / im.width)), Image.Resampling.LANCZOS)
                    im.save(dst, "JPEG", quality=86, optimize=True)
                    used.add(p["title"])
                    print(f"SAVED {fname}: {im.width}x{im.height} ({dst.stat().st_size//1024} KB) <- {p['title'][:58]}")
                    saved = True
                    break
                except Exception:
                    continue
            if saved:
                break
        except Exception as e:
            print("  err:", q, e)
            time.sleep(2.5)

# Rebuild visual contact sheet of all 15 photos!
all_imgs = sorted(OUT_DIR.glob("*.jpg"))
cols = 3
tw, th = 440, 260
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
    cx = (i % cols) * tw + 7
    cy = (i // cols) * (th + 30) + 7
    sheet.paste(im, (cx, cy))
    draw.text((cx + 4, cy + th - 6), f"{p.name} ({p.stat().st_size//1024}KB)", fill=(28, 25, 23))

cs = AUDIT_DIR / "photo_contact_sheet.jpg"
sheet.save(cs, "JPEG", quality=88)
print("FINAL CONTACT SHEET:", cs, f"({len(all_imgs)} photos)")
