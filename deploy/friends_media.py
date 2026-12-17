"""Produce guest-only media from fingerprinted local inputs."""
from base64 import b64encode
from hashlib import sha256
from pathlib import Path
import subprocess
import tempfile

from review_images import clean_image
from upload_unwrapped import require, source


def url(mime, raw):
    return 'data:' + mime + ';base64,' + b64encode(raw).decode()


def checked(raw, key):
    require(sha256(raw).hexdigest() == key, 'Selected media changed. Review the selection.')
    return raw


def still(raw, crop=None, width=720, strip=False, rotation=0):
    # Decode exactly one frame. No motion-photo trailer, embedded previews,
    # metadata or pixels outside the approved rectangle survive the transcode.
    filters = []
    if rotation:
        require(type(rotation) in (int, float) and -45 <= rotation <= 45, 'Invalid still rotation')
        filters.append(f'rotate={rotation}*PI/180')
    if crop is not None:
        x, y, w, h = crop
        require(all(type(v) in (int, float) and 0 <= v <= 1 for v in crop)
                and w and h and x + w <= 1 and y + h <= 1, 'Invalid crop')
        filters.append(f'crop=iw*{w}:ih*{h}:iw*{x}:ih*{y}')
    filters.append(f"scale='min(iw,{width})':-2")
    if strip:
        filters.append('pad=iw+32:ih+20:16:10:white,split=3[a][b][c];[a][b][c]vstack=3')
    result = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'image2pipe', '-i', 'pipe:0',
                             '-map_metadata', '-1', '-frames:v', '1', '-an', '-vf', ','.join(filters),
                             '-c:v', 'mjpeg', '-q:v', '3', '-f', 'image2pipe', 'pipe:1'],
                            input=raw, stdout=subprocess.PIPE, check=True)
    return url('image/jpeg', clean_image(result.stdout))


def drawing(raw):
    # Preserve transparent crayon edges on the Polaroid paper. Export just
    # the first frame, with no embedded text, profiles or other metadata.
    png = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-f', 'image2pipe', '-i', 'pipe:0',
        '-map_metadata', '-1', '-frames:v', '1', '-an',
        '-vf', "scale='min(iw,640)':-2:flags=lanczos,format=rgba",
        '-c:v', 'png', '-f', 'image2pipe', 'pipe:1'], input=raw)
    return url('image/png', clean_image(png))


def extras(root, selection, images):
    raw = checked(source(root, 'finn_burrito.MP.jpg').read_bytes(), selection['burrito'])
    for name, key in selection['stills'].items():
        highlight = key in selection['highlights'] and Path(name).name == name and name.endswith('.jpg')
        require(highlight or name == 'Finn.jpg' or (name.startswith('Finn_Food/') and name.endswith('.jpg')),
                'Unexpected still')
        crop = selection['crops'][key]
        require(crop, 'Missing approved crop')
        images[key] = still(checked(source(root, name).read_bytes(), key), crop,
                            rotation=selection.get('rotations', {}).get(key, 0))
    return still(raw, width=360, strip=True)


def photo_strip(root, photos):
    require(len(photos) == 2, 'Select two Paparazzi photos')
    with tempfile.TemporaryDirectory() as tmp:
        inputs = []
        for i, (name, key) in enumerate(photos.items()):
            require(Path(name).name == name and name.endswith('.jpg'), 'Invalid strip photo')
            path = Path(tmp) / f'{i}.jpg'
            path.write_bytes(checked(source(root, name).read_bytes(), key))
            inputs.extend(['-i', path])
        jpeg = subprocess.check_output([
            'ffmpeg', '-nostdin', '-v', 'error', *inputs, '-filter_complex',
            '[0:v]scale=480:-2[a];[1:v]scale=480:-2[b];[a][b]vstack=inputs=2:shortest=1',
            '-map_metadata', '-1', '-frames:v', '1', '-c:v', 'mjpeg', '-q:v', '3', '-f', 'image2pipe', 'pipe:1'])
    return url('image/jpeg', clean_image(jpeg))


def friends_message(root, selection):
    # The approved preview contains hardcoded subtitles. Use the matching
    # clean picture track with the friends audio and native friends cues.
    def approved(name):
        return checked(source(root, name).read_bytes(), selection['message'][name])

    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / 'friends-audio.mp4'
        path.write_bytes(approved('finn_message_friends_preview.mp4'))
        picture = Path(tmp) / 'picture.mp4'
        picture.write_bytes(approved('finn_message_edit.mp4'))
        captions = approved('finn_message_friends.vtt')
        require(captions.startswith(b'WEBVTT') and b'-->' in captions, 'Invalid friends captions')
        output = Path(tmp) / 'friends.mp4'
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', picture, '-i', path,
                        '-map', '0:v:0', '-map', '1:a:0', '-map_metadata', '-1', '-map_chapters', '-1',
                        '-vf', 'scale=720:-2',
                        '-c:v', 'libx264', '-preset', 'fast', '-crf', '24', '-pix_fmt', 'yuv420p',
                        '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', output], check=True)
        poster = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', output, '-frames:v', '1',
                                          '-c:v', 'mjpeg', '-f', 'image2pipe', 'pipe:1'])
        return {'/fann-message.mp4': url('video/mp4', output.read_bytes()),
                '/fann-message.vtt': url('text/vtt', captions),
                '/fann-message.jpg': url('image/jpeg', clean_image(poster))}
