"""Stage only explicitly approved, processed reel content. Requires Python 3.9+."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import subprocess
import sys
import tarfile
import tempfile

from review_images import clean_embedded, clean_image, mobile_image

HERE = Path(__file__).resolve().parent
EDITIONS = HERE.parent / 'unwrapped/editions'
# Keep the server-side filenames in sync with the existing 2026 preview.
sys.path.insert(0, str(EDITIONS / '2026/reel'))
from serve import FINNALE_COVERS, SOUND_ASSETS, MESSAGE_ASSETS


def require(condition, error):
    if not condition:
        raise ValueError(error)


def source(root, relative):
    path = root / relative
    require(path.resolve().is_relative_to(root.resolve()) and not path.is_symlink(),
            f'Unsafe source path: {relative}')
    require(path.is_file() and 0 < path.stat().st_size <= 128 * 1024**2,
            f'Missing, empty or oversized: {relative}')
    return path


def check_media(path, codec):
    probe = subprocess.run(['ffprobe', '-v', 'error', '-protocol_whitelist', 'file',
                            '-show_entries', 'stream=codec_name:format=format_name',
                            '-of', 'json', str(path)], capture_output=True, text=True)
    require(probe.returncode == 0, f'Invalid {codec} media')
    info = json.loads(probe.stdout)
    require(any(stream.get('codec_name') == codec for stream in info['streams']), f'Expected {codec}')
    if codec in ('mp3', 'h264'):
        container = 'mp4' if codec == 'h264' else 'mp3'
        require(container in info['format']['format_name'].split(','), f'Expected {container}')
    subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-protocol_whitelist', 'file', '-i', str(path),
                    '-f', 'null', '-'], check=True, stderr=subprocess.DEVNULL)


def check_values(value, work):
    if isinstance(value, dict):
        for key, item in value.items():
            require(key.lower() not in {'password', 'token', 'authorization', 'apikey', 'api_key', 'secret'},
                    'Credentials are not allowed')
            if key == 'src':
                require(isinstance(item, str) and item.startswith('data:image/'), 'Expected embedded image')
            check_values(item, work)
    elif isinstance(value, list):
        for item in value:
            check_values(item, work)
    elif isinstance(value, str):
        require(not re.match(r'(?i)^\s*(?:https?:|file:|javascript:|/|\.\./)', value),
                'External or local paths are not allowed')
        if value.startswith('data:'):
            header, _, data = value.partition(',')
            codec = {'data:image/jpeg;base64': 'mjpeg', 'data:image/png;base64': 'png',
                     'data:image/webp;base64': 'webp'}.get(header)
            require(codec, 'Unexpected data URL')
            image = work / 'thumbnail'
            image.write_bytes(base64.b64decode(data, validate=True))
            check_media(image, codec)


def mobile_video(clip):
    # Keep the original audio and timestamps so captions and seeking stay in sync.
    output = clip.with_name('mobile.mp4')
    subprocess.run([
        'ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-protocol_whitelist', 'file',
        '-i', str(clip), '-map', '0:v:0', '-map', '0:a:0?', '-map_metadata', '-1',
        '-map_chapters', '-1', '-vf',
        "scale=w='min(720,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos",
        '-c:v', 'libx264', '-threads', '4', '-preset', 'medium', '-crf', '25',
        '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', str(output)
    ], check=True)
    if output.stat().st_size < clip.stat().st_size:
        output.replace(clip)
    else:
        output.unlink()


def package(args, work):
    folder = work / 'release'
    folder.mkdir()
    data = args.data or EDITIONS / args.year / 'data'
    stats = json.loads(source(data, 'approved-demo-stats.json').read_text())
    require(isinstance(stats, dict) and set(stats) <= {
        'snapshot', 'rhythm', 'tripit', 'photography', 'milestones', 'sleepStyles', 'artwork'
    }, 'Unexpected snapshot sections')
    require(isinstance(stats.get('snapshot'), dict) and stats['snapshot'], 'Missing snapshot')
    for section in ('food', 'sleep', 'care'):
        require(isinstance(stats['snapshot'].get(section, {}), dict), f'Invalid {section}')
    for section in ('tripit', 'photography', 'milestones', 'artwork'):
        require(isinstance(stats.get(section, {}), dict), f'Invalid {section}')
    require(isinstance(stats.get('sleepStyles', []), list), 'Invalid sleep styles')
    food = stats['snapshot'].get('food', {})
    require(food.get('first') is None or isinstance(food['first'], str), 'Invalid first food')
    foods = food.get('topFoods') or []
    require(isinstance(foods, list) and all(isinstance(row, list) and len(row) == 2 and
            isinstance(row[0], str) and isinstance(row[1], (int, float)) for row in foods), 'Invalid food ranking')
    if (data / 'approved-demo-rhythm.json').exists():
        stats['rhythm'] = json.loads(source(data, 'approved-demo-rhythm.json').read_text())
    if 'rhythm' in stats:
        months = stats['rhythm'].get('months') if isinstance(stats['rhythm'], dict) else None
        require(isinstance(months, list) and all(isinstance(m, dict) and isinstance(m.get('bins'), list)
                and len(m['bins']) == 96 and all(isinstance(b, dict) for b in m['bins'])
                for m in months), 'Invalid rhythm months')
    if args.covers:
        covers = {key: source(args.covers, name) for key, name in FINNALE_COVERS.items()
                  if (args.covers / name).exists()}
        require(covers, 'No approved Finnale covers found')
        photography = stats.setdefault('photography', {})
        for key, path in covers.items():
            photography[key] = 'data:image/webp;base64,' + base64.b64encode(path.read_bytes()).decode('ascii')
    if args.mobile:
        # Validate input types before transcoding could conceal a mislabeled file.
        check_values(stats, work)
    stats = clean_embedded(stats, mobile=args.mobile)
    check_values(stats, work)
    (folder / 'stats.json').write_text(json.dumps(stats, allow_nan=False, separators=(',', ':')))
    if args.audio:
        cues = dict(SOUND_ASSETS)
        for adventure in ('upside-down.mp3', 'send-me-on-my-way.mp3'):
            if (args.audio / adventure).exists():
                cues['adventure'] = adventure
                break
        for cue, name in cues.items():
            if (args.audio / name).exists():
                clip = folder / (cue + '.mp3')
                shutil.copyfile(source(args.audio, name), clip)
                check_media(clip, 'mp3')
        require(any(folder.glob('*.mp3')), 'No approved soundtrack cues found')
    if args.message:
        for route, (path, _) in MESSAGE_ASSETS.items():
            if route.endswith('.jpg') and not (args.message / path.name).exists():
                continue
            clip = folder / route[1:]
            shutil.copyfile(source(args.message, path.name), clip)
            if clip.suffix == '.jpg':
                poster = clean_image(clip.read_bytes())
                clip.write_bytes(mobile_image(poster, poster=True) if args.mobile else poster)
            if clip.suffix == '.mp4' and args.mobile:
                check_media(clip, 'h264')
                mobile_video(clip)
            if clip.suffix == '.vtt':
                text = clip.read_text(encoding='utf-8-sig')
                require(text.startswith('WEBVTT') and '-->' in text, 'Invalid captions')
            else:
                check_media(clip, 'h264' if clip.suffix == '.mp4' else 'mjpeg')
    sums = ''
    for path in sorted(folder.iterdir()):
        digest = hashlib.sha256()
        with path.open('rb') as stream:
            for chunk in iter(lambda: stream.read(1024**2), b''):
                digest.update(chunk)
        sums += f'{digest.hexdigest()}  {path.name}\n'
        print(f'{path.name}: {path.stat().st_size} bytes')
    (folder / 'SHA256SUMS').write_text(sums)
    return hashlib.sha256(sums.encode()).hexdigest()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('year')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--dry-run', action='store_true')
    mode.add_argument('--rollback', action='store_true')
    parser.add_argument('--mobile', action='store_true', help='Optimize embedded photos and message for phones')
    parser.add_argument('--data', type=Path, help='directory containing approved-demo-stats.json')
    parser.add_argument('--audio', type=Path, help='directory of approved MP3 cues')
    parser.add_argument('--message', type=Path, help='directory containing approved message MP4, VTT and optional JPG')
    parser.add_argument('--covers', type=Path, help='directory containing approved Finnale WebP covers')
    parser.add_argument('--local-root', type=Path, help='rehearse under this local pb_data instead of SSH')
    args = parser.parse_args()
    require(re.fullmatch('20[0-9]{2}', args.year), 'Expected a four-digit edition year')
    require(not args.rollback or not (args.mobile or args.data or args.audio or args.message or args.covers), 'Rollback takes no inputs')
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        target = 'rollback' if args.rollback else package(args, work)
        if args.dry_run:
            print('Validated locally. No files uploaded.')
            return
        root = (args.local_root or Path('/pb/pb_data')) / 'unwrapped' / args.year
        script = (HERE / 'activate-unwrapped.sh').read_text()
        command = ['sh', '-c', script, 'activate', str(root), target]
        if not args.local_root:
            host = os.environ.get('FINN_RENDER_SSH', '')
            require(re.fullmatch(r'srv-[a-z0-9-]+@ssh\.[a-z0-9-]+\.render\.com', host),
                    'Set FINN_RENDER_SSH to the user@host from Render Connect → SSH')
            command = ['ssh', '-T', '-o', 'BatchMode=yes', '-o', 'StrictHostKeyChecking=yes',
                       host, shlex.join(command)]
        if args.rollback:
            subprocess.run(command, check=True, stdin=subprocess.DEVNULL)
        else:
            with tempfile.TemporaryFile() as stream:
                with tarfile.open(fileobj=stream, mode='w', format=tarfile.USTAR_FORMAT) as archive:
                    for path in (work / 'release').iterdir():
                        archive.add(path, arcname=path.name, recursive=False)
                stream.seek(0)
                subprocess.run(command, check=True, stdin=stream)


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        reason = f'command exited {exc.returncode}' if isinstance(exc, subprocess.CalledProcessError) else str(exc)
        sys.exit('Deployment failed: ' + reason)
