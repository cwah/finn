"""Export the interactive sample without copying any accounts, media stores or API clients."""
from pathlib import Path
from shutil import copyfile, rmtree

here = Path(__file__).resolve().parent
app = here.parent
out = here / 'dist'
if out.exists():
    rmtree(out)


def copy(source, target):
    path = out / target
    path.parent.mkdir(parents=True, exist_ok=True)
    copyfile(source, path)


modules = '''age app capture carousel clip-limit data-mock deep-link downscale fade
image-sizes layout-engine lightbox media-date media-place milestone-art motion
motion-play optional photo-editor prepare-upload render reorder scrubber smart-crop sync
timecode video-encode'''
for name in modules.split():
    copy(app / f'js/{name}.js', f'js/{name}.js')
for name in 'base cards compose lightbox scrubber auth'.split():
    copy(app / f'css/{name}.css', f'css/{name}.css')
for name in 'balloon blocks cake dino donut icon-32 icon-180'.split():
    copy(app / f'assets/{name}.png', f'assets/{name}.png')
copy(app / 'assets/fonts/adam.ttf', 'assets/fonts/adam.ttf')
for name in ('2025-11-30-long-cat', '2026-03-14-house-rain', '2026-05-02-tyrannosaurus',
             '2026-06-21-mom-on-a-tuesday', '2026-07-30-rocket-grocery'):
    copy(app.parent / 'gallery/art' / f'{name}.svg', f'art/{name}.svg')

copy(here / 'data.js', 'js/data.js')
# Keep app.js unchanged. Disable integrations that depend on a server or installed app.
for module, names in {
    'auth': 'ensureSignedIn initSignOut initNotifications',
    'pwa': 'initPwa',
    'share': 'claimSharedFiles cameFromShare shareReport shareNotice',
    'places': 'placeFor',
}.items():
    (out / f'js/{module}.js').write_text(''.join(
        f'export function {name}() {{ return null; }}\n' for name in names.split()))

html = (app / 'index.html').read_text()


def replace_section(start, end, replacement=''):
    global html
    left = html.index(start)
    right = html.index(end, left)
    html = html[:left] + replacement + html[right:]


replace_section('  <script>', '  <title>', '''  <meta http-equiv="Content-Security-Policy" content="connect-src 'none'; form-action 'none'; img-src 'self' blob: data:; media-src 'self' blob:">
''')
replace_section('  <link rel="manifest"', '  <link rel="stylesheet"')
replace_section('  <link rel="stylesheet" href="css/review.css"', '\n')
replace_section('    <div class="app-account">', '  </header>', '''    <p class="app-subtitle" style="text-align:right">Demo<br>Reload to reset</p>
''')
replace_section('  <!-- Sign-in gate', '  <script type="module"')
(out / 'index.html').write_text(html.replace('<title>Finnbook</title>', '<title>Finnbook demo</title>'))
