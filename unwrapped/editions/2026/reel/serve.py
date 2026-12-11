"""Serve the 2026 reel in a local or authenticated development environment."""

import argparse
from base64 import b64encode
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

REEL = Path(__file__).resolve().parent
EDITION = REEL.parent
THEME = EDITION / "theme"
SHARED = EDITION.parents[1] / "shared" / "scenes"
ASSETS = {
    "/": (REEL / "index.html", "text/html; charset=utf-8"),
    "/reel.css": (REEL / "reel.css", "text/css; charset=utf-8"),
    "/reel.js": (REEL / "reel.js", "text/javascript; charset=utf-8"),
    "/demo-data.js": (REEL / "demo-data.js", "text/javascript; charset=utf-8"),
    "/north-america.js": (REEL / "north-america.js", "text/javascript; charset=utf-8"),
    "/shared/reel-player.js": (SHARED / "reel-player.js", "text/javascript; charset=utf-8"),
    "/shared/reel-interactions.js": (SHARED / "reel-interactions.js", "text/javascript; charset=utf-8"),
    "/shared/reel-charts.js": (SHARED / "reel-charts.js", "text/javascript; charset=utf-8"),
    "/theme/tokens.css": (THEME / "tokens.css", "text/css; charset=utf-8"),
    "/theme/grain.png": (THEME / "grain.png", "image/png"),
    "/theme/foil.webp": (THEME / "foil.webp", "image/webp"),
    "/theme/hours-with-mom.webp": (THEME / "hours-with-mom.webp", "image/webp"),
    "/theme/mom-collectible.webp": (THEME / "mom-collectible.webp", "image/webp"),
    "/theme/breast-pump.webp": (THEME / "breast-pump.webp", "image/webp"),
    "/theme/seal-plush.webp": (THEME / "seal-plush.webp", "image/webp"),
    "/theme/milk-bottle.webp": (THEME / "milk-bottle.webp", "image/webp"),
    "/theme/little-artist.webp": (THEME / "little-artist.webp", "image/webp"),
    "/theme/gallery-oak.webp": (THEME / "gallery-oak.webp", "image/webp"),
    "/theme/vintage-film-camera.webp": (THEME / "vintage-film-camera.webp", "image/webp"),
    "/theme/collectible-film-camera.webp": (THEME / "collectible-film-camera.webp", "image/webp"),
    "/theme/first-takeoff-clouds.webp": (THEME / "first-takeoff-clouds.webp", "image/webp"),
    "/theme/conservatory-dusk.webp": (THEME / "conservatory-dusk.webp", "image/webp"),
}
for font in ("anton", "special-gothic-expanded-one", "dm-sans", "permanent-marker"):
    ASSETS[f"/theme/fonts/{font}.ttf"] = (THEME / "fonts" / f"{font}.ttf", "font/ttf")


def preview_data():
    data = {}
    for name, path in (
        ("snapshot", EDITION / "data" / "snapshot.json"),
        ("rhythm", EDITION / "data" / "rhythm.json"),
        ("milestones", EDITION / "data" / "finnbook-milestones.json"),
        ("artwork", EDITION / "data" / "finnart-gallery.json"),
        ("photography", EDITION / "data" / "photo-summary.json"),
        ("tripit", EDITION / "data" / "travel" / "stats.json"),
    ):
        try:
            data[name] = json.loads(path.read_text())
        except (FileNotFoundError, json.JSONDecodeError):
            continue
    try:
        recap = json.loads((EDITION / "data" / "photo-recap.json").read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        recap = None
    if isinstance(recap, dict):
        data.setdefault("photography", {})["byPhotographerPhotos"] = recap
    try:
        analysis = json.loads((EDITION / "data" / "photo-analysis.json").read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        analysis = None
    if isinstance(analysis, dict):
        photography = data.setdefault("photography", {})
        for field in ("takenByBothParents", "appearsWithFinn", "appearanceRoles", "castPhotos",
                      "milestonePhotos", "familyPhotos", "quizPhotos", "offMenuPhotos"):
            if field in analysis:
                photography.setdefault(field, analysis[field])
    portraits = {}
    for role in ("mom", "dad", "babka", "family"):
        path = EDITION / "assets" / "curated" / f"finn_and_{role}.jpg"
        try:
            contents = path.read_bytes()
        except FileNotFoundError:
            continue
        portraits[role] = "data:image/jpeg;base64," + b64encode(contents).decode("ascii")
    if portraits:
        photography = data.setdefault("photography", {})
        photography["castPhotos"] = {**(photography.get("castPhotos") or {}), **portraits}
    return json.dumps(data).encode()


class PreviewHandler(BaseHTTPRequestHandler):
    include_private_data = False
    demo_snapshot = b"{}"

    def log_message(self, *args):
        pass

    def do_HEAD(self):
        self.respond(include_body=False)

    def do_GET(self):
        self.respond(include_body=True)

    def respond(self, include_body):
        route = urlsplit(self.path).path
        if route == "/preview-data.json":
            body = preview_data() if self.include_private_data else b"{}"
            content_type = "application/json"
        elif route == "/demo-stats.json":
            body, content_type = self.demo_snapshot, "application/json"
        elif route in ASSETS and ASSETS[route][0].is_file():
            path, content_type = ASSETS[route]
            body = path.read_bytes()
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'")
        self.end_headers()
        if include_body:
            self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8767)
    parser.add_argument("--show-approved-demo-stats", action="store_true")
    parser.add_argument("--show-approved-demo-rhythm", action="store_true")
    args = parser.parse_args()
    PreviewHandler.include_private_data = args.host in {"localhost", "127.0.0.1"}
    demo = {}
    if args.show_approved_demo_stats:
        path = EDITION / "data" / "approved-demo-stats.json"
        demo = json.loads(path.read_text())
    if args.show_approved_demo_rhythm:
        path = EDITION / "data" / "approved-demo-rhythm.json"
        demo["rhythm"] = json.loads(path.read_text())
    PreviewHandler.demo_snapshot = json.dumps(demo).encode()
    with ThreadingHTTPServer((args.host, args.port), PreviewHandler) as server:
        server.serve_forever()


if __name__ == "__main__":
    main()
