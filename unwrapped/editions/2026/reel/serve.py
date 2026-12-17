"""Serve the 2026 reel in a local or authenticated development environment."""

import argparse
from base64 import b64encode
import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

REEL = Path(__file__).resolve().parent
EDITION = REEL.parent
THEME = EDITION / "theme"
CURATED = EDITION / "assets" / "curated"
FINNALE_COVERS = {
    "finnaleNow": "finnale-now.webp",
    "finnaleDreamland": "finnale-dreamland.webp",
    "finnaleDining": "finnale-dining.webp",
}
MESSAGE_ASSETS = {
    "/fann-message.mp4": (CURATED / "finn_message_edit.mp4", "video/mp4"),
    "/fann-message.vtt": (CURATED / "finn_message_edit.vtt", "text/vtt; charset=utf-8"),
    "/fann-message.jpg": (CURATED / "finn_message_poster.jpg", "image/jpeg"),
}
SOUND_ASSETS = {
    "cabin": "cabin.mp3",
    "opening": "opening.mp3",
    "maybe": "closing.mp3",
    "shushing": "shushing.mp3",
    "lullabies": "lullabies.mp3",
    "pumping": "pump-from-22s.mp3",
    "care": "you-are-the-best-thing.mp3",
    "pump-music": "pump-up-the-jam.mp3",
}
SHARED = EDITION.parents[1] / "shared" / "scenes"
FOOD_ART = {
    f"/theme/food/{name}.webp": (THEME / "food" / f"{name}.webp", "image/webp")
    for name in ("banana", "bread", "cucumber", "egg", "nori", "pumpkin", "sesame", "tofu", "turkey")
}
ASSETS = {
    **FOOD_ART,
    "/": (REEL / "index.html", "text/html; charset=utf-8"),
    "/favicon.ico": (THEME / "finn-unwrapped.ico", "image/x-icon"),
    "/reel.css": (REEL / "reel.css", "text/css; charset=utf-8"),
    "/reel-common.js": (REEL / "reel-common.js", "text/javascript; charset=utf-8"),
    "/reel.js": (REEL / "reel.js", "text/javascript; charset=utf-8"),
    "/reel-effects.js": (REEL / "reel-effects.js", "text/javascript; charset=utf-8"),
    "/reel-soundtrack.js": (REEL / "reel-soundtrack.js", "text/javascript; charset=utf-8"),
    "/finnale.js": (REEL / "finnale.js", "text/javascript; charset=utf-8"),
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
    "/theme/vintage-road-trip.webp": (THEME / "vintage-road-trip.webp", "image/webp"),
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
        ("sleepStyles", EDITION / "data" / "sleep-styles.json"),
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
        for field in ("takenByBothParents", "appearsWithFinn", "appearsWithBabka", "appearanceRoles", "castPhotos",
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
    preview_images = {"sunFace": "sun-face.webp", "wrappingPhoto": "wrapping-photo.webp",
                      **FINNALE_COVERS}
    for key, filename in preview_images.items():
        try:
            image = (CURATED / filename).read_bytes()
        except FileNotFoundError:
            continue
        data.setdefault("photography", {})[key] = "data:image/webp;base64," + b64encode(image).decode("ascii")
    return json.dumps(data).encode()


def available_sounds():
    audio = CURATED / "audio"
    sounds = {
        f"/reel-audio/{cue}.mp3": CURATED / "audio" / filename
        for cue, filename in SOUND_ASSETS.items()
        if (audio / filename).is_file()
    }
    adventure = next((audio / filename for filename in ("upside-down.mp3", "send-me-on-my-way.mp3")
                      if (audio / filename).is_file()), None)
    if adventure:
        sounds["/reel-audio/adventure.mp3"] = adventure
    return sounds


class PreviewHandler(BaseHTTPRequestHandler):
    include_private_data = False
    default_to_demo = False
    include_fann_message = False
    include_friends = False
    include_audio = False
    demo_snapshot = b"{}"

    def log_message(self, *args):
        pass

    def do_HEAD(self):
        self.respond(include_body=False)

    def do_GET(self):
        self.respond(include_body=True)

    def respond(self, include_body):
        request = urlsplit(self.path)
        route = request.path
        if route == "/" and not request.query and self.default_to_demo:
            self.send_response(302)
            self.send_header("Location", "/?demo=1")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if route == "/friends.html" and self.include_friends:
            preview = EDITION / "data" / "friends.html"
            if not preview.is_file():
                self.send_error(404)
                return
            body = preview.read_bytes()
            self.send_asset_headers(200, "text/html; charset=utf-8", len(body), friends=True)
            self.end_headers()
            if include_body:
                self.wfile.write(body)
            return
        if route in MESSAGE_ASSETS:
            required = ("/fann-message.mp4", "/fann-message.vtt")
            if not self.include_fann_message or not all(MESSAGE_ASSETS[key][0].is_file() for key in required):
                self.send_error(404)
                return
            path, content_type = MESSAGE_ASSETS[route]
            if not path.is_file():
                self.send_error(404)
                return
            if route == "/fann-message.mp4":
                self.send_media(path, content_type, include_body)
                return
            body = path.read_bytes()
        elif route == "/reel-audio.json":
            sounds = available_sounds() if self.include_audio else {}
            body, content_type = json.dumps(list(sounds)).encode(), "application/json"
        elif route.startswith("/reel-audio/"):
            path = available_sounds().get(route) if self.include_audio else None
            if not path:
                self.send_error(404)
                return
            self.send_media(path, "audio/mpeg", include_body)
            return
        elif route == "/preview-data.json":
            body = preview_data() if self.include_private_data else b"{}"
            content_type = "application/json"
        elif route == "/demo-stats.json":
            body, content_type = self.demo_snapshot, "application/json"
        elif route == "/assets/finn-unwrapped-social.png":
            path, content_type = THEME / "finn-unwrapped-social.png", "image/png"
        elif route in ASSETS and ASSETS[route][0].is_file():
            path, content_type = ASSETS[route]
            body = path.read_bytes()
        else:
            self.send_error(404)
            return
        self.send_asset_headers(200, content_type, len(body))
        self.end_headers()
        if include_body:
            self.wfile.write(body)

    def send_asset_headers(self, status, content_type, length, *, friends=False):
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(length))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Robots-Tag", "noindex, nofollow")
        policy = "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'"
        if friends:
            policy = ("default-src 'none'; frame-src 'self'; connect-src data:; script-src 'unsafe-inline' data:; style-src 'unsafe-inline'; "
                      "img-src data: blob:; media-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'")
        self.send_header("Content-Security-Policy", policy)

    def send_media(self, path, content_type, include_body):
        size = path.stat().st_size
        start, end = 0, size - 1
        requested = self.headers.get("Range")
        if requested:
            match = re.fullmatch(r"bytes=([0-9]{0,20})-([0-9]{0,20})", requested)
            if match:
                first, last = match.groups()
                if first:
                    start = int(first)
                    if last:
                        end = min(end, int(last))
                elif last:
                    start = max(0, size - int(last))
                else:
                    match = None
            if not match or start > end:
                self.send_asset_headers(416, content_type, 0)
                self.send_header("Content-Range", f"bytes */{size}")
                self.end_headers()
                return
        remaining = end - start + 1
        self.send_asset_headers(206 if requested else 200, content_type, remaining)
        self.send_header("Accept-Ranges", "bytes")
        if requested:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        if include_body:
            try:
                with path.open("rb") as media:
                    media.seek(start)
                    while remaining and (chunk := media.read(min(remaining, 64 * 1024))):
                        self.wfile.write(chunk)
                        remaining -= len(chunk)
            except (BrokenPipeError, ConnectionResetError):
                # Browsers cancel in-flight ranges when seeking or leaving a scene.
                return


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8767)
    parser.add_argument("--show-approved-demo-stats", action="store_true")
    parser.add_argument("--show-approved-demo-rhythm", action="store_true")
    parser.add_argument("--show-approved-friends", action="store_true",
                        help="Serve the reviewed friends.html on a private preview.")
    parser.add_argument(
        "--show-approved-fann-message", action="store_true",
        help="Serve the curated message on a preview protected by authentication or an SSH tunnel.",
    )
    parser.add_argument(
        "--show-approved-audio", action="store_true",
        help="Serve the curated soundtrack on a preview protected by authentication or an SSH tunnel.",
    )
    args = parser.parse_args()
    PreviewHandler.include_private_data = args.host in {"localhost", "127.0.0.1"}
    PreviewHandler.include_friends = PreviewHandler.include_private_data or args.show_approved_friends
    PreviewHandler.default_to_demo = args.show_approved_demo_stats and not PreviewHandler.include_private_data
    PreviewHandler.include_fann_message = PreviewHandler.include_private_data or args.show_approved_fann_message
    PreviewHandler.include_audio = PreviewHandler.include_private_data or args.show_approved_audio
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
