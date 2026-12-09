"""Fetch 12 genuine high-resolution tropical villa & resort photos from Wikimedia Commons API.

Strictly real photographs (ZERO SVG, ZERO AI-generated imagery).
Saves crisp 1400px JPEGs into C:\\villa-revolution\\web\\public\\assets\\photos\\
and generates C:\\villa-revolution\\captures\\photo_contact_sheet.jpg for visual inspection.
"""
import json
import shutil
import time
import urllib.parse
import urllib.request
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageDraw

OUT_DIR = Path(r"C:\villa-revolution\web\public\assets\photos")
OUT_DIR.mkdir(parents=True, exist_ok=True)
AUDIT_DIR = Path(r"C:\villa-revolution\captures")
AUDIT_DIR.mkdir(parents=True, exist_ok=True)

# 1. Copy verified existing real photos from v4/v5 PPT
src_old = Path(r"C:\Users\drago\Downloads\villa-revolution-web\assets")
for src_name, dst_name in [
    ("lembayung.jpg", "villa-lembayung-1.jpg"),
    ("lembayung-detail.jpg", "villa-lembayung-2.jpg"),
    ("teduh.jpg", "villa-teduh-1.jpg"),
]:
    if (src_old / src_name).exists():
        shutil.copy2(src_old / src_name, OUT_DIR / dst_name)
        print("COPIED:", dst_name)

HEADERS = {"User-Agent": "VillaRevAcademicProject/1.0 (https://villa.dragonsoof.xyz; contact@dragonsoof.xyz)"}
used_titles = set()


def wm_get(params):
    qs = urllib.parse.urlencode(params)
    req = urllib.request.Request("https://commons.wikimedia.org/w/api.php?" + qs, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=18) as r:
        return json.loads(r.read().decode("utf-8"))


def fetch_wikimedia_query(query, prefer_index=0):
    sr = wm_get({
        "action": "query",
        "list": "search",
        "srnamespace": "6",
        "srsearch": query,
        "srlimit": "12",
        "format": "json",
    })
    titles = [
        x["title"] for x in sr.get("query", {}).get("search", [])
        if x["title"].lower().endswith((".jpg", ".jpeg", ".png")) and x["title"] not in used_titles
    ]
    if not titles:
        return None
    ii_res = wm_get({
        "action": "query",
        "titles": "|".join(titles[:10]),
        "prop": "imageinfo",
        "iiprop": "url|size|mime",
        "iiurlwidth": "1400",
        "format": "json",
    })
    pages = list((ii_res.get("query") or {}).get("pages", {}).values())
    cands = []
    for p in pages:
        infos = p.get("imageinfo") or []
        if not infos:
            continue
        ii = infos[0]
        w, h = ii.get("width") or 0, ii.get("height") or 0
        url = ii.get("thumburl") or ii.get("url")
        if url and w >= 800 and h >= 480 and w >= h * 1.15:
            cands.append((p["title"], url, w, h))
    ordered = cands[prefer_index:] + cands[:prefer_index]
    for title, url, w, h in ordered:
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw = resp.read()
            im = Image.open(BytesIO(raw)).convert("RGB")
            if im.width < 700 or im.height < 420:
                continue
            used_titles.add(title)
            return im, title
        except Exception:
            continue
    return None


QUERIES = [
    ("hero-main.jpg", "Bali resort infinity pool sunset tropical", 0),
    ("villa-lembayung-3.jpg", "mountain wooden house terrace pine trees", 0),
    ("villa-teduh-2.jpg", "Ubud Bali resort swimming pool", 0),
    ("villa-teduh-3.jpg", "Canopy bed Amantaka Suite luxury Resort", 0),
    ("villa-aruna-1.jpg", "Bali Villa private pool", 0),
    ("villa-aruna-2.jpg", "Bali Villa private pool", 1),
    ("villa-selaras-1.jpg", "Bandung villa resort garden Indonesia", 0),
    ("villa-cakrawala-1.jpg", "Puncak Bogor villa resort pool", 0),
    ("villa-saraswati-1.jpg", "Yogyakarta resort hotel pool garden", 0),
    ("instay-dining.jpg", "resort breakfast swimming pool terrace", 0),
    ("instay-room.jpg", "luxury resort bedroom balcony view", 0),
    ("partner-hero.jpg", "Bali luxury hotel pool evening twilight", 0),
]

for fname, q, pref in QUERIES:
    dst = OUT_DIR / fname
    res = fetch_wikimedia_query(q, pref)
    if not res:
        # Broad fallback query
        res = fetch_wikimedia_query("tropical resort swimming pool Bali", 0)
    if not res:
        print("FAILED:", fname)
        continue
    im, title = res
    if im.width > 1400:
        nh = int(im.height * 1400 / im.width)
        im = im.resize((1400, nh), Image.Resampling.LANCZOS)
    im.save(dst, "JPEG", quality=86, optimize=True)
    print(f"SAVED {fname}: {im.width}x{im.height} ({dst.stat().st_size//1024} KB) <- {title[:60]}")
    time.sleep(0.35)

# Contact sheet for visual verification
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
print("CONTACT SHEET SAVED:", cs, f"({len(all_imgs)} photos)")
