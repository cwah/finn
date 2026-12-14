"""Package the reel as one authenticated response, with no public asset routes."""
import base64
import json
from pathlib import Path
import sys
from review_images import clean_image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'unwrapped/editions/2026/reel'))
from serve import ASSETS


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
html = inline('/').replace('<script type="module" src="/reel.js"></script>',
                           '<script type="module">import "finn:/reel.js"</script>')
for url in ('/theme/tokens.css', '/reel.css'):
    html = html.replace(f'<link rel="stylesheet" href="{url}">', f'<style>{inline(url)}</style>')
html = html.replace('<head>', '<head data-finnbook><script type="importmap">' +
                    json.dumps({'imports': imports}) + '</script>')
assert '/reel.css' not in html and '/theme/tokens.css' not in html
Path(sys.argv[1]).write_text(html)
