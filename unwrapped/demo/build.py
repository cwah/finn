"""Build the standalone sample. Never read edition data, curated media or credentials."""
from pathlib import Path
from shutil import copyfile
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "editions/2026/reel"))
from serve import ASSETS, THEME

out = HERE / "dist"
out.mkdir(exist_ok=True)
for url, (path, _) in ASSETS.items():
    target = out / (url.lstrip("/") or "index.html")
    target.parent.mkdir(parents=True, exist_ok=True)
    copyfile(path, target)

index = out / "index.html"
index.write_text(index.read_text().replace("<head>", "<head data-static-demo>")
                 .replace("<title>", "<title>Sample · "))
copyfile(HERE / "sample.js", out / "sample.js")
copyfile(THEME / "finn-unwrapped.svg", out / "portrait.svg")
for license in THEME.glob("fonts/*.txt"):
    copyfile(license, out / "theme/fonts" / license.name)
(out / "assets").mkdir(exist_ok=True)
copyfile(THEME / "finn-unwrapped-social.png", out / "assets/finn-unwrapped-social.png")

# A silent title card exercises playback, captions and seeking without a family recording.
subprocess.run([
    "ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i",
    "color=c=0x1f0127:s=360x640:r=12:d=7", "-vf",
    "drawtext=fontfile=theme/fonts/anton.ttf:text='THANK YOU,':fontcolor=0xff968b:"
    "fontsize=56:x=(w-tw)/2:y=220,drawtext=fontfile=theme/fonts/anton.ttf:"
    "text='FINN FANNS!':fontcolor=0xd0f477:fontsize=56:x=(w-tw)/2:y=296",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "fann-message.mp4",
    "-frames:v", "1", "fann-message.jpg",
], cwd=out, check=True)
(out / "fann-message.vtt").write_text("""WEBVTT

00:00:00.000 --> 00:00:03.400
Thanks for coming to my debut year.

00:00:03.400 --> 00:00:07.000
Next year I might even say it myself.
""")
