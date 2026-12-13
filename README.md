# Map collection

A static gallery for PNG, JPG, JPEG, and PDF maps. Open any map to zoom and pan, browse PDF pages, or download the original file.

## Adding maps

Add files directly to `static/maps/` using the name `Region - Location.ext`. The first ` - ` separates the region from the location. Use the same spelling for maps in the same region.

The build scans this folder, generates the catalog and image previews, and copies the originals into the site. File additions, renames, and removals take effect on the next build.

## Local preview

With Python 3.12 or newer:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/build_site.py
.venv/bin/python -m http.server 8000 --directory dist
```

Open [localhost:8000](http://localhost:8000). Rerun the build after changing a map or site file. The generated site lives in `dist/`.

## GitHub Pages

In the repository's **Settings → Pages**, set **Source** to **GitHub Actions**. The included workflow builds and publishes the site on pushes to `main`. You can also run it from the **Actions** tab.
