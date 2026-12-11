"""Shared frame sampling for local visual analysis."""

from io import BytesIO
import subprocess


def sample_frames(path, seconds, ffmpeg):
    # Sample across the clip, with bounded work for longer videos.
    samples = min(12, max(1, int(seconds / 2) + 1)) if seconds else 1
    for index in range(samples):
        offset = seconds * (index + 0.5) / samples if seconds else 0
        try:
            frame = subprocess.run(
                [ffmpeg, "-v", "error", "-nostdin", "-ss", str(offset),
                 "-i", str(path), "-map", "0:v:0", "-frames:v", "1",
                 "-vf", "scale=1600:1600:force_original_aspect_ratio=decrease",
                 "-f", "image2pipe", "-c:v", "png", "-"],
                capture_output=True, check=True, timeout=30,
            )
            yield offset, BytesIO(frame.stdout), None
        except subprocess.CalledProcessError as error:
            yield offset, None, error.stderr.decode(errors='replace').strip()
        except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as error:
            yield offset, None, str(error)
