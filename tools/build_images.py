#!/usr/bin/env python3
"""
Turn the designs in your folder into web-ready images for the site.

  PDFs        -> every page becomes a JPG (longest side 2000px) + a small thumbnail
  JPG / PNG   -> copied as-is (they're already web-sized)

Then it writes js/images.js, which tells the site which images exist.

Run:    .venv/bin/python tools/build_images.py
        .venv/bin/python tools/build_images.py "/some/other/folder"   (different source folder)

PDFs are rendered with PyMuPDF (installed in .venv). If it isn't available, the
script falls back to poppler's "pdftoppm" (sudo apt install poppler-utils).

To add a new project: add a line to FILES below, and an entry in js/projects.js
with the same slug. Then run this script again.
"""
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("/mnt/b/Designs/Top 10")
OUT = ROOT / "assets" / "work"

# file name in your designs folder  ->  slug (folder name, used in js/projects.js)
FILES = {
    "The Weeknd_Tour.pdf": "popular-tour",
    "Bi-Fold Brochure (Organic shapes).pdf": "serene-spa",
    "Souledstore tshirt Post Design.jpg": "souled-store-zoro",
    "Wrap Post Design.jpg": "chicken-wrap",
    "Headphones.pdf": "headphones-campaign",
    "Tri-Fold Brochure.pdf": "pet-care",
    "Education Magazine Cover.pdf": "education-magazine",
    "Headphones & Earbuds.pdf": "headphones-earbuds",
    "Flyer 1 Earbuds.pdf": "earbuds-flyer",
    "Flyer 3 Headphones.pdf": "headphones-flyer",
}

FULL_SIZE = 2000   # longest side of full images, px
THUMB_SIZE = 1100  # longest side of thumbnails, px


def jpeg_size(path):
    """Read width/height from a JPEG header (no extra libraries needed)."""
    data = path.read_bytes()
    i = 2
    while i < len(data) - 9:
        if data[i] != 0xFF:
            i += 1
            continue
        marker = data[i + 1]
        if marker == 0xFF:
            i += 1
            continue
        if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
            i += 2
            continue
        length = int.from_bytes(data[i + 2:i + 4], "big")
        if marker in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h = int.from_bytes(data[i + 5:i + 7], "big")
            w = int.from_bytes(data[i + 7:i + 9], "big")
            return w, h
        i += 2 + length
    raise ValueError(f"couldn't read size of {path}")


def png_size(path):
    data = path.read_bytes()[16:24]
    return int.from_bytes(data[:4], "big"), int.from_bytes(data[4:], "big")


def image_size(path):
    return png_size(path) if path.suffix.lower() == ".png" else jpeg_size(path)


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


try:
    import pymupdf
except ImportError:
    pymupdf = None


def render_pdf_pymupdf(src, dest):
    """Render every page to NN.jpg plus thumb.jpg using PyMuPDF."""
    doc = pymupdf.open(src)
    full = []
    for n, page in enumerate(doc, 1):
        longest = max(page.rect.width, page.rect.height)
        pix = page.get_pixmap(matrix=pymupdf.Matrix(FULL_SIZE / longest, FULL_SIZE / longest), alpha=False)
        target = dest / f"{n:02d}.jpg"
        pix.save(target, jpg_quality=84)
        full.append(target)
        if n == 1:
            s = THUMB_SIZE / longest
            page.get_pixmap(matrix=pymupdf.Matrix(s, s), alpha=False).save(dest / "thumb.jpg", jpg_quality=80)
    return full


def main():
    has_pdftoppm = shutil.which("pdftoppm") is not None
    can_pdf = pymupdf is not None or has_pdftoppm
    if not SRC.is_dir():
        sys.exit(f"Source folder not found: {SRC}")

    manifest = {}
    skipped = []
    for name, slug in FILES.items():
        src = SRC / name
        if not src.exists():
            print(f"  ! missing: {name}")
            skipped.append(name)
            continue
        dest = OUT / slug
        ext = src.suffix.lower()

        if ext == ".pdf" and not can_pdf:
            skipped.append(name)
            continue

        if dest.exists():
            shutil.rmtree(dest)
        dest.mkdir(parents=True)

        if ext == ".pdf" and pymupdf is not None:
            print(f"  converting {name} …")
            full = render_pdf_pymupdf(src, dest)
            thumb = dest / "thumb.jpg"
        elif ext == ".pdf":
            print(f"  converting {name} …")
            run(["pdftoppm", "-jpeg", "-jpegopt", "quality=84,progressive=y",
                 "-scale-to", str(FULL_SIZE), str(src), str(dest / "page")])
            run(["pdftoppm", "-jpeg", "-jpegopt", "quality=80,progressive=y",
                 "-scale-to", str(THUMB_SIZE), "-f", "1", "-l", "1", "-singlefile",
                 str(src), str(dest / "thumb")])
            pages = sorted(dest.glob("page-*.jpg"), key=lambda p: int(p.stem.split("-")[-1]))
            full = []
            for n, p in enumerate(pages, 1):
                target = dest / f"{n:02d}.jpg"
                p.rename(target)
                full.append(target)
            thumb = dest / "thumb.jpg"
        elif ext in (".jpg", ".jpeg", ".png"):
            print(f"  copying {name}")
            target = dest / f"01{'.png' if ext == '.png' else '.jpg'}"
            shutil.copyfile(src, target)
            full = [target]
            thumb = target
        else:
            print(f"  ! unsupported file type: {name}")
            continue

        w, h = image_size(thumb)
        rel = lambda p: p.relative_to(ROOT).as_posix()
        manifest[slug] = {"thumb": rel(thumb), "full": [rel(p) for p in full], "w": w, "h": h}
        size_kb = sum(p.stat().st_size for p in dest.iterdir()) // 1024
        print(f"    -> {len(full)} page(s), {size_kb} KB")

    js = ROOT / "js" / "images.js"
    js.write_text(
        "/* Generated by tools/build_images.py. Don't edit by hand; run the script again instead. */\n"
        "window.WORK_IMAGES = " + json.dumps(manifest, indent=2) + ";\n"
    )

    # Use the first project's cover as the link-preview image
    first = next(iter(manifest.values()), None)
    if first:
        shutil.copyfile(ROOT / first["thumb"], ROOT / "assets" / "og-image.jpg")

    print(f"\nDone: {len(manifest)} project(s) written to js/images.js")
    if skipped:
        print(f"Skipped {len(skipped)} file(s):")
        for s in skipped:
            print(f"  - {s}")
        if not can_pdf:
            print("\nTo convert the PDFs, run the script with the project's venv:\n  .venv/bin/python tools/build_images.py")


if __name__ == "__main__":
    main()
