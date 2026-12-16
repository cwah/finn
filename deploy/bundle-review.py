"""Package the reel as one authenticated response, with no public asset routes."""
import base64
import json
from pathlib import Path
import sys
from review_images import clean_image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'unwrapped/editions/2026/reel'))
from serve import ASSETS, REEL

friends = len(sys.argv) == 4 and sys.argv[2] == '--friends'
if friends:
    # Only these modules and illustrations travel with the friends edition.
    allowed = {
        '/', '/favicon.ico', '/reel.css', '/theme/tokens.css', '/reel-common.js',
        '/reel-soundtrack.js', '/reel-effects.js', '/finnale.js',
        '/shared/reel-player.js', '/shared/reel-interactions.js',
        '/shared/reel-charts.js', '/theme/hours-with-mom.webp', '/theme/breast-pump.webp',
        '/theme/collectible-film-camera.webp', '/theme/conservatory-dusk.webp',
        '/theme/food-reactions.webp', '/theme/grain.png', '/theme/foil.webp',
        '/theme/vintage-road-trip.webp', '/theme/gallery-oak.webp',
        '/theme/vintage-film-camera.webp', '/theme/first-takeoff-clouds.webp',
        '/theme/seal-plush.webp', '/theme/little-artist.webp',
    }
    ASSETS = {k: v for k, v in ASSETS.items() if k in allowed or k.startswith('/theme/fonts/')}
    ASSETS['/friends-stage.js'] = (REEL / 'friends-stage.js', 'text/javascript')
    ASSETS['/reel.js'] = (REEL / 'friends.js', 'text/javascript')


def data_url(mime, content):
    return 'data:' + mime + ';base64,' + base64.b64encode(content).decode('ascii')


# Reuse the preview server's explicit asset list. Never walk the private edition tree.
images = {url: data_url(mime, clean_image(path.read_bytes()) if mime in ("image/jpeg", "image/png", "image/webp") else path.read_bytes()) for url, (path, mime) in ASSETS.items()
          if mime.startswith(('image/', 'font/'))}


def inline(url):
    source = ASSETS[url][0].read_text()
    for name, value in images.items():
        source = source.replace(name, value)
    return source


# A data URL has no base for relative imports. Give modules absolute names.
def module(url):
    source = inline(url)
    for name in ASSETS:
        if name.endswith('.js'):
            source = source.replace(f'"{name}"', f'"finn:{name}"')
    return data_url('text/javascript', source.encode())


imports = {'finn:' + url: module(url)
           for url in ASSETS if url.endswith('.js')}
entry = '/friends-stage.js' if friends else '/reel.js'
html = inline('/').replace('<script type="module" src="/reel.js"></script>',
                           f'<script type="module">import "finn:{entry}"</script>')
for url in ('/theme/tokens.css', '/reel.css'):
    html = html.replace(f'<link rel="stylesheet" href="{url}">', f'<style>{inline(url)}</style>')
html = html.replace('<head>', '<head data-finnbook><script type="importmap">' +
                    json.dumps({'imports': imports}) + '</script>')
assert '/reel.css' not in html and '/theme/tokens.css' not in html
if friends:
    data = Path(sys.argv[3]).read_text().replace('<', r'\u003c')
    html = html.replace('<meta charset="utf-8">', '')
    html = html.replace('<head data-finnbook>', '<head><meta charset="utf-8"><script type="application/json" id="friends">' +
                        data + '</script>')
Path(sys.argv[1]).write_text(html)
