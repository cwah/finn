"""Serve the 2026 reel in a local or authenticated development environment."""

import argparse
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
    "/shared/reel-player.js": (SHARED / "reel-player.js", "text/javascript; charset=utf-8"),
    "/theme/tokens.css": (THEME / "tokens.css", "text/css; charset=utf-8"),
    "/theme/grain.png": (THEME / "grain.png", "image/png"),
    "/theme/foil.webp": (THEME / "foil.webp", "image/webp"),
}
for font in ("anton", "special-gothic-expanded-one", "dm-sans"):
    ASSETS[f"/theme/fonts/{font}.ttf"] = (THEME / "fonts" / f"{font}.ttf", "font/ttf")


def preview_data():
    data = {}
    for name, path in (
        ("snapshot", EDITION / "data" / "snapshot.json"),
        ("tripit", EDITION / "data" / "travel" / "stats.json"),
    ):
        try:
            data[name] = json.loads(path.read_text())
        except (FileNotFoundError, json.JSONDecodeError):
            continue
    return json.dumps(data).encode()


class PreviewHandler(BaseHTTPRequestHandler):
    include_private_data = False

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
        self.send_header("Content-Security-Policy", "default-src 'self'; object-src 'none'; base-uri 'none'")
        self.end_headers()
        if include_body:
            self.wfile.write(body)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8767)
    args = parser.parse_args()
    PreviewHandler.include_private_data = args.host in {"localhost", "127.0.0.1"}
    with ThreadingHTTPServer((args.host, args.port), PreviewHandler) as server:
        server.serve_forever()


if __name__ == "__main__":
    main()
