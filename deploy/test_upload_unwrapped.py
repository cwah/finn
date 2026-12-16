"""Exercise the actual deployment commands against disposable synthetic editions."""
from base64 import b64decode, b64encode
import json
from pathlib import Path
import subprocess
import tempfile
import unittest

SCRIPT = Path(__file__).with_name('upload-unwrapped.sh')


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.source = Path(tmp.name)
        self.disk = self.source / 'disk'
        self.root = self.disk / 'unwrapped/2026'
        self.stats = self.source / 'approved-demo-stats.json'
        self.write(42)

    def write(self, count):
        self.stats.write_text(json.dumps({'snapshot': {'food': {'namedLabels': count}}}))

    def deploy(self, *flags, ok=True):
        command = [SCRIPT, '2026', '--local-root', self.disk, *flags]
        if '--rollback' not in flags:
            command += ['--data', self.source]
        result = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(result.returncode == 0, ok, result.stdout + result.stderr)

    def active(self):
        return (self.root / 'active').read_text().split()

    def test_dry_run_and_file_selection(self):
        (self.source / 'raw.csv').write_text('excluded')
        (self.source / 'snapshot.json').write_text('not approved')
        self.deploy('--dry-run')
        self.assertFalse(self.disk.exists())
        self.deploy()
        current, previous = self.active()
        self.assertEqual(previous, 'sample')
        release = self.root / 'releases' / current
        self.assertEqual({p.name for p in release.iterdir()}, {'SHA256SUMS', 'stats.json'})
        self.deploy('--rollback')
        self.assertEqual(self.active(), ['sample', current])

    def test_repeat_and_rollback(self):
        self.deploy()
        first, _ = self.active()
        self.write(43)
        self.deploy()
        second, previous = self.active()
        self.assertNotEqual(first, second)
        self.assertEqual(previous, first)
        self.deploy()
        self.assertEqual(self.active(), [second, first])
        self.deploy('--rollback')
        self.assertEqual(self.active(), [first, second])

    def test_only_approved_finnale_covers_are_embedded(self):
        image = 'UklGRhwAAABXRUJQVlA4TA8AAAAvAUAAAAdQwIj+ByKi/wEA'
        for name in ('finnale-dreamland.webp', 'finnale-dining.webp', 'unapproved.webp'):
            (self.source / name).write_bytes(b64decode(image))
        self.deploy('--covers', self.source)
        release = self.root / 'releases' / self.active()[0]
        photography = json.loads((release / 'stats.json').read_text())['photography']
        expected = 'data:image/webp;base64,' + image
        self.assertEqual(photography, {'finnaleDreamland': expected, 'finnaleDining': expected})
        self.assertEqual({p.name for p in release.iterdir()}, {'SHA256SUMS', 'stats.json'})

    def test_strip_location_chunks_from_nested_images(self):
        clean = b64decode('UklGRhwAAABXRUJQVlA4TA8AAAAvAUAAAAdQwIj+ByKi/wEA')
        payload = clean[8:] + b'EXIF' + (4).to_bytes(4, 'little') + b'GPS!'
        tagged = b'RIFF' + len(payload).to_bytes(4, 'little') + payload
        photo = 'data:image/webp;base64,' + b64encode(tagged).decode()
        self.stats.write_text(json.dumps({'snapshot': {'photos': [{'src': photo}]}}))
        self.deploy()
        release = self.root / 'releases' / self.active()[0]
        saved = json.loads((release / 'stats.json').read_text())['snapshot']['photos'][0]['src']
        self.assertEqual(b64decode(saved.split(',')[1]), clean)

    def test_corrupt_upload_or_rollback_never_replaces_active(self):
        self.deploy()
        first, _ = self.active()
        self.write(45)
        self.deploy()
        current = self.active()
        (self.root / 'releases' / first / 'stats.json').write_text('corrupt')
        self.deploy('--rollback', ok=False)
        self.assertEqual(self.active(), current)
        self.write(42)
        self.deploy(ok=False)
        self.assertEqual(self.active(), current)

    def test_mobile_release(self):
        from io import BytesIO
        from PIL import Image

        original = BytesIO()
        Image.new('RGBA', (1200, 800), (80, 40, 10, 128)).save(original, 'PNG')
        photo = 'data:image/png;base64,' + b64encode(original.getvalue()).decode()
        self.stats.write_text(json.dumps({'snapshot': {'photos': [{'src': photo}]}}))
        video = self.source / 'finn_message_edit.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
                        'testsrc2=size=900x1600:rate=10:duration=0.5',
                        '-f', 'lavfi', '-i', 'sine=duration=0.5',
                        '-c:v', 'libx264', '-crf', '12', '-c:a', 'aac', str(video)], check=True)
        captions = self.source / 'finn_message_edit.vtt'
        captions.write_text('WEBVTT\n\n00:00.000 --> 00:00.400\nHello\n')
        self.deploy('--mobile', '--message', self.source)
        release = self.root / 'releases' / self.active()[0]
        saved = json.loads((release / 'stats.json').read_text())['snapshot']['photos'][0]['src']
        self.assertTrue(saved.startswith('data:image/webp;base64,'))
        self.assertLess(len(saved), len(photo))
        with Image.open(BytesIO(b64decode(saved.split(',')[1]))) as result:
            self.assertEqual(result.size, (720, 480))
            self.assertEqual(result.getpixel((0, 0))[3], 128)
        clip = release / 'fann-message.mp4'
        self.assertLess(clip.stat().st_size, video.stat().st_size)
        self.assertEqual((release / 'fann-message.vtt').read_bytes(), captions.read_bytes())
        streams = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_entries', 'stream=codec_name,width,height',
            '-of', 'json', str(clip)]))['streams']
        self.assertEqual(streams, [{'codec_name': 'h264', 'width': 720, 'height': 1280},
                                   {'codec_name': 'aac'}])

    def test_invalid_sources(self):
        for bad in ['{}', 'broken', '{"snapshot":{"token":"x"}}',
                    '{"snapshot":{"src":"https://example.invalid/photo"}}',
                    '{"snapshot":{"image":"data:image/jpeg;base64,?"}}']:
            self.stats.write_text(bad)
            self.deploy(ok=False)
        self.write(45)
        self.deploy('--message', self.source, ok=False)
        self.stats.rename(self.source / 'raw.json')
        self.stats.symlink_to(self.source / 'raw.json')
        self.deploy(ok=False)
        self.assertFalse(self.disk.exists())


if __name__ == '__main__':
    unittest.main()
