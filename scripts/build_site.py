import json
import shutil
import sys
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import quote

import pypdfium2 as pdfium
from PIL import Image, ImageOps


ROOT = Path(__file__).resolve().parents[1]
MAPS = ROOT / "static" / "maps"
SITE = ROOT / "dist"
FORMATS = {".png", ".jpg", ".jpeg", ".pdf"}
PREVIEW_SIZE = (840, 840)
PDF_PAGE_SIZE = 4096


def asset_url(path, output):
    return quote(path.relative_to(output).as_posix())


def save_preview(image, destination):
    with image.copy() as preview:
        preview.thumbnail(PREVIEW_SIZE, Image.Resampling.LANCZOS)
        preview.save(destination, quality=85)


def render_pdf(source, preview_dir, output):
    pages = []
    with closing(pdfium.PdfDocument(source)) as pdf:
        for index in range(len(pdf)):
            destination = preview_dir / f"page-{index + 1}.webp"
            with closing(pdf[index]) as page:
                scale = PDF_PAGE_SIZE / max(page.get_size())
                with closing(page.render(scale=scale)) as bitmap:
                    with bitmap.to_pil() as image:
                        image.save(destination, quality=94)
                        if index == 0:
                            save_preview(image, preview_dir / "thumbnail.webp")
            pages.append(asset_url(destination, output))
    if not pages:
        raise ValueError(f"PDF has no pages: {source.name}")
    return pages


def build_catalog(output):
    originals = output / "static" / "maps"
    originals.mkdir(parents=True)
    catalog = []

    for source in sorted(MAPS.iterdir()):
        extension = source.suffix.lower()
        if not source.is_file() or extension not in FORMATS:
            continue

        region, _, location = source.stem.partition(" - ")
        region, location = region.strip(), location.strip()
        if not region or not location:
            print(f"Skipping {source.name!r}: expected 'Region - Location.ext'", file=sys.stderr)
            continue

        original = originals / source.name
        shutil.copyfile(source, original)
        url = asset_url(original, output)

        preview_dir = output / "static" / "previews" / source.name
        preview_dir.mkdir(parents=True)
        thumbnail = preview_dir / "thumbnail.webp"
        if extension == ".pdf":
            pages = render_pdf(source, preview_dir, output)
        else:
            with Image.open(source) as image, ImageOps.exif_transpose(image) as oriented:
                save_preview(oriented, thumbnail)
            pages = [url]

        catalog.append({
            "region": region,
            "location": location,
            "format": extension[1:].upper(),
            "filename": source.name,
            "url": url,
            "thumbnail": asset_url(thumbnail, output),
            "pages": pages,
        })

    return catalog


def main():
    with TemporaryDirectory(prefix=".site-", dir=ROOT) as temporary:
        output = Path(temporary) / "site"
        output.mkdir()
        for filename in ("index.html", "styles.css", "gallery.js"):
            shutil.copyfile(ROOT / filename, output / filename)

        catalog = build_catalog(output)
        shutil.copyfile(ROOT / "static" / "favicon.ico", output / "static" / "favicon.ico")
        (output / "maps.json").write_text(
            json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )

        if SITE.exists():
            shutil.rmtree(SITE)
        output.rename(SITE)

    print(f"Built {len(catalog)} maps in {SITE}")


if __name__ == "__main__":
    main()
