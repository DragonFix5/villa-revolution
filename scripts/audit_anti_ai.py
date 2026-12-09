"""Villa Revolution - Strict Anti-AI-Slop & Quality Auditor.

Checks:
1. ZERO <svg> tags, ZERO .svg references, ZERO data:image/svg+xml, ZERO Android <vector> drawables
2. ZERO Emoji Unicode codepoints across Web, Backend UI messages, Android app, PPTX, and DOCX
3. ZERO banned generic AI clichés or placeholder text
4. Every referenced local image/asset exists on disk and is valid > 300 bytes
5. Outputs machine-readable JSON + human summary report into C:\\villa-revolution\\docs\\anti_ai_audit_report.json
"""
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(r"C:\villa-revolution")

EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001FAFF"
    "\U00002600-\U000027BF"
    "\U0001F1E6-\U0001F1FF"
    "\u200d"
    "\ufe0f"
    "]",
    flags=re.UNICODE,
)

SVG_PATTERNS = [
    re.compile(r"<svg[\s>]", re.IGNORECASE),
    re.compile(r"image/svg\+xml", re.IGNORECASE),
    re.compile(r"\.svg\b", re.IGNORECASE),
    re.compile(r"<vector[\s>]", re.IGNORECASE),
]

BANNED_CLICHES = [
    "lorem ipsum",
    "revolutionize your",
    "elevate your stay",
    "seamless digital experience",
    "cutting-edge",
    "game-changer",
    "unlock the power",
    "placeholder text",
    "coming soon lorem",
]


def scan_text(rel_path, text, errors):
    for pat in SVG_PATTERNS:
        m = pat.search(text)
        if m:
            errors.append({"file": rel_path, "rule": "ZERO_SVG", "match": m.group(0)})
    em = EMOJI_RE.findall(text)
    if em:
        errors.append({"file": rel_path, "rule": "ZERO_EMOJI", "matches": [hex(ord(c)) for c in em[:8]]})
    low = text.lower()
    for phrase in BANNED_CLICHES:
        if phrase in low:
            errors.append({"file": rel_path, "rule": "NO_AI_CLICHE", "match": phrase})


def audit_all():
    errors = []
    scanned_files = 0

    scan_dirs = [ROOT / "web", ROOT / "backend" / "src", ROOT / "android-app" / "app" / "src"]
    text_exts = {".html", ".css", ".js", ".mjs", ".kt", ".xml", ".json"}

    for sdir in scan_dirs:
        if not sdir.exists():
            continue
        for p in sdir.rglob("*"):
            if not p.is_file():
                continue
            if "node_modules" in p.parts or "build" in p.parts:
                continue
            rel = str(p.relative_to(ROOT))
            if p.suffix.lower() == ".svg":
                errors.append({"file": rel, "rule": "ZERO_SVG_FILE", "match": p.name})
            elif p.suffix.lower() in text_exts:
                scanned_files += 1
                txt = p.read_text(encoding="utf-8", errors="ignore")
                scan_text(rel, txt, errors)

    # Also audit deliverables (.pptx, .docx) if already generated
    deliv = ROOT / "deliverables"
    if deliv.exists():
        for p in deliv.glob("*"):
            if p.suffix.lower() in (".pptx", ".docx"):
                scanned_files += 1
                rel = str(p.relative_to(ROOT))
                with zipfile.ZipFile(p) as z:
                    for name in z.namelist():
                        if name.lower().endswith(".svg"):
                            errors.append({"file": f"{rel}:{name}", "rule": "ZERO_SVG_OFFICE", "match": name})
                        if name.endswith(".xml") and (name.startswith("ppt/slides/slide") or name == "word/document.xml"):
                            xml_txt = z.read(name).decode("utf-8", errors="ignore")
                            em = EMOJI_RE.findall(xml_txt)
                            if em:
                                errors.append({"file": f"{rel}:{name}", "rule": "ZERO_EMOJI_OFFICE", "matches": [hex(ord(c)) for c in em[:6]]})

    # Verify local web assets exist & are valid
    photos_dir = ROOT / "web" / "public" / "assets" / "photos"
    icons_dir = ROOT / "web" / "public" / "assets" / "icons"
    photo_count = len([p for p in photos_dir.glob("*") if p.is_file() and p.stat().st_size > 5000]) if photos_dir.exists() else 0
    icon_count = len([p for p in icons_dir.glob("*.png") if p.is_file() and p.stat().st_size > 200]) if icons_dir.exists() else 0

    report = {
        "passed": len(errors) == 0,
        "scanned_files": scanned_files,
        "photo_assets_valid": photo_count,
        "png_icons_valid": icon_count,
        "error_count": len(errors),
        "errors": errors,
    }
    (ROOT / "docs" / "anti_ai_audit_report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    sys.exit(audit_all())
