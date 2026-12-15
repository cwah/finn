# FinnArt maintenance guide

Run these commands from `gallery/`. The [public README](README.md) introduces the
gallery and studio. [CLAUDE.md](CLAUDE.md) explains the implementation and its constraints.

## Choose a collection

**Family collection.** Run `python3 serve.py` (or `python3 serve.py 8766`) with
PocketBase running on port 8090. Open [the wall](http://localhost:8766/) and sign in.
Use [the studio](http://localhost:8766/admin.html) with a posting account to add real
work. Choose a photo, adjust it, enter the date drawn, review the label and select
**Hang it**. The studio stores the original, display copy and edits in PocketBase.
Keep family photographs and records out of Git.

**Fictional collection.** To work without PocketBase, export the sample files
and serve just the output directory.

```sh
python3 demo/build.py
python3 -m http.server 8767 --bind 127.0.0.1 --directory demo/dist
```

Open [the sample wall](http://127.0.0.1:8767/) or [sample studio](http://127.0.0.1:8767/studio.html).
Rebuild after changing source files. The sample studio uses prewritten captions and
previews edits in memory. Review the files before publishing. Keep the private
entry points, authentication, uploads and model requests out of the export.

Both versions require HTTP. Opening the HTML directly from disk breaks module
loading and browser history. The private app has no build step.

## Find the code

| Area | Files |
| --- | --- |
| Private gallery and studio | `index.html`, `js/app.js`, `admin.html`, `js/admin.js` |
| Navigation, rendering and image preloading | `js/wall.js`, `js/render.js`, `js/preload.js` |
| Shared editor and crop geometry | `js/admin/editor.js`, `js/admin/crop-box.js`, `js/admin/bake-canvas.js`, `js/bake.js` |
| Data sources | `js/data.js` selects `js/data-pb.js` for the private app. The demo imports `js/data-static.js` directly. Both supply `{config, artworks}`. |
| Public sample | `demo/`, `data/artworks.json`, `art/` |
| Layout, frames and placards | `css/`, `js/art-fit.js`, `js/frames.js`, `js/baroque-frame.js`, `js/placard.js` |
| Tests and development tools | `test/`, `tools/`, `preview.html` |

## Add a fictional drawing

1. Put a JPG, PNG or SVG in `art/` using a name like `YYYY-MM-DD-some-slug.svg`.
   Use the date the work was drawn. The newest work opens first.
2. Run `node tools/manifest.js`. Paste the printed stub into the `artworks` array in
   `data/artworks.json`. The tool measures the image and accounts for EXIF rotation.
   Keep those dimensions so the frame fits before the picture loads.
3. Fill in the title, medium and physical dimensions. Describe the image in `alt`
   and tell its story in `note`. The sample artist's age comes from `config.birthDate`
   and `createdOn`. The private studio records `ageMonths` at save time.
4. Review the sample for publication, update `DRAWINGS` in `demo/build.py` and
   rebuild. If replacing the birthday dinosaur, update the studio example and
   caption in `demo/studio.js` too.

## Check the frames and icons

Run `npm test` for the Node test suite. With `serve.py` running, open the
[visual bench](http://localhost:8766/preview.html) to compare frame styles and
extreme aspect ratios.

Plain oak, thin black, matted white, brushed metal and walnut use CSS. Gilt
baroque uses a generated SVG. Frames are assigned oldest first using orientation,
a hash of the ID and the preceding frame. An explicit `"frame": "walnut"` wins.
Adding a newer drawing preserves existing assignments. Backdating can shift them.

On macOS, edit `assets/icon-source.svg` or supply `assets/icon-source.png` and run
`python3 tools/make-icons.py`. The script prefers SVG, then PNG, then the sample
rocket drawing. Check the reported source and generated PNGs. Give the SVG its own
background because `qlmanage` rasterizes onto white. Keep essential details in
the central 71% of the square for round masks and check the result at 32 pixels.
The studio has a separate mark in `assets/icon-admin-source.svg`.
