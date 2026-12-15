"""Export the sample wall and a browser-only studio with fictional exhibits."""
import json
from pathlib import Path
from shutil import copyfile

HERE = Path(__file__).resolve().parent
GALLERY = HERE.parent
OUT = HERE / 'dist'

DRAWINGS = {
    'art/2025-11-30-long-cat.svg',
    'art/2026-03-14-house-rain.svg',
    'art/2026-05-02-tyrannosaurus.svg',
    'art/2026-06-21-mom-on-a-tuesday.svg',
    'art/2026-07-30-rocket-grocery.svg',
}
manifest = json.loads((GALLERY / 'data/artworks.json').read_text())
if {item['image']['src'] for item in manifest['artworks']} != DRAWINGS:
    raise ValueError('Review the sample collection before changing the public export.')

files = [
    'assets/icon-admin-32.png', 'css/admin.css', 'js/bake.js', 'js/admin/editor.js',
    'js/admin/crop-box.js', 'js/admin/bake-canvas.js',
    'assets/icon-32.png', 'assets/icon-180.png', 'data/artworks.json', *DRAWINGS,
    'css/base.css', 'css/wall.css', 'css/artwork.css', 'css/frame-styles.css',
    'css/nav.css', 'css/placard.css',
    'js/wall.js', 'js/data-static.js', 'js/collection.js', 'js/frames.js',
    'js/baroque-frame.js', 'js/placard.js', 'js/gesture.js', 'js/deep-link.js',
    'js/paths.js', 'js/preload.js', 'js/render.js', 'js/art-fit.js',
]
for name in files:
    target = OUT / name
    target.parent.mkdir(parents=True, exist_ok=True)
    copyfile(GALLERY / name, target)

# Keep the wall markup identical. The sign-in form and install manifest belong
# only to the private app. Stop if the template no longer has the expected cuts.
html = (GALLERY / 'index.html').read_text()
wall = html[html.index('<main '):html.index('</main>') + len('</main>')]
header = html[:html.index('<main ')]
header = header.replace('<link rel="manifest" href="manifest.webmanifest">', '')
header = header.replace('The Finn Collection', 'FinnArt · Sample collection')
(OUT / 'index.html').write_text(header + wall + """
<p class="sr-only" role="status" aria-live="polite"></p>
<script type="module" src="demo.js"></script>
</body>
</html>
""")
copyfile(HERE / 'demo.js', OUT / 'demo.js')

# Reuse the editor and label fields, excluding authentication and collection management.
admin = (GALLERY / 'admin.html').read_text()
panels = admin[admin.index('<section class="panel editor"'):admin.index('<!-- What is on the wall')]
panels = panels.replace('Write the label for me', 'Try a sample caption')
panels = panels.replace('Leave this blank or jot a fragment, and it can be written up in museum style.',
                        'Write a note for the placard.')
figure = wall[wall.index('<figure '):wall.index('</figure>') + len('</figure>')]
studio = (HERE / 'studio.html').read_text()
(OUT / 'studio.html').write_text(studio.replace('<!-- panels -->', panels.rstrip()).replace('<!-- figure -->', figure))
copyfile(HERE / 'studio.js', OUT / 'studio.js')
