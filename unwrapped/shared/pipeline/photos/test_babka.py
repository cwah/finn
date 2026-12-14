"""Run with python -m unittest discover -s unwrapped/shared/pipeline/photos."""

from datetime import date
from importlib.util import find_spec
from io import StringIO
import json
from pathlib import Path
import shutil
import subprocess
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
from zoneinfo import ZoneInfo

from PIL import Image

from babka import BabkaDetector
from summarize_takeout import analyze_babka, by_content, load_babka_labels, main, summarize


class BabkaDetectorTests(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(TemporaryDirectory())
        self.photo = Path(directory) / "test.png"
        Image.new("RGB", (20, 20)).save(self.photo)
        self.yolo = Mock()
        ultralytics = SimpleNamespace(YOLO=Mock(return_value=self.yolo))
        with patch.dict("sys.modules", ultralytics=ultralytics, open_clip=None):
            self.detector = BabkaDetector()
        ultralytics.YOLO.assert_called_once_with("yolov8n.pt")

    def predictions(self, coordinates, scores, classes):
        self.yolo.predict.return_value = [SimpleNamespace(boxes=SimpleNamespace(
            xyxy=Mock(tolist=Mock(return_value=coordinates)),
            conf=Mock(tolist=Mock(return_value=scores)),
            cls=Mock(tolist=Mock(return_value=classes)),
        ))]

    def test_shortcut_filters_by_class_and_accepts_boundary(self):
        self.predictions([(0, 0, 5, 5)] * 2, [0.49, 0.99], [15, 16])
        self.assertFalse(self.detector.matches(self.photo))
        self.predictions([(0, 0, 5, 5)], [0.5], [15])
        self.assertTrue(self.detector.matches(self.photo))
        self.assertEqual(self.yolo.predict.call_args.kwargs["classes"], [15])

    def test_matches_any_crop_at_threshold(self):
        self.detector.babka_signature = object()
        self.detector.embedding = Mock(side_effect=[
            Mock(dot=Mock(return_value=Mock(item=Mock(return_value=0.83)))),
            Mock(dot=Mock(return_value=Mock(item=Mock(return_value=0.84)))),
        ])
        self.predictions([(-2, -2, 8, 8), (10, 10, 25, 25)], [0.9, 0.9], [15, 15])
        self.assertTrue(self.detector.matches(self.photo))
        crops = [call.args[0] for call in self.detector.embedding.call_args_list]
        self.assertEqual([crop.size for crop in crops], [(8, 8), (10, 10)])
        self.detector.threshold = 0.85
        self.detector.embedding.side_effect = None
        self.detector.embedding.return_value = Mock(
            dot=Mock(return_value=Mock(item=Mock(return_value=0.84)))
        )
        self.assertFalse(self.detector.matches(self.photo))

    def test_no_cats_skips_clip(self):
        self.detector.babka_signature = object()
        self.detector.embedding = Mock()
        self.predictions([], [], [])
        self.assertFalse(self.detector.matches(self.photo))
        self.detector.embedding.assert_not_called()

    @unittest.skipUnless(find_spec("torch"), "requires PyTorch")
    def test_signature_normalizes_each_reference_before_averaging(self):
        import torch

        clip = Mock()
        clip.encode_image.side_effect = [
            torch.tensor([[3.0, 0.0]]), torch.tensor([[0.0, 10.0]]), torch.tensor([[0.0, 2.0]]),
        ]
        open_clip = SimpleNamespace(create_model_and_transforms=Mock(
            return_value=(clip, None, lambda image: torch.zeros(3, 20, 20))
        ))
        ultralytics = SimpleNamespace(YOLO=Mock(return_value=self.yolo))
        references = [self.photo.with_name(f"ref-{index}.png") for index in range(3)]
        for reference in references:
            shutil.copyfile(self.photo, reference)
        with patch.dict("sys.modules", ultralytics=ultralytics, open_clip=open_clip):
            detector = BabkaDetector(references)
        clip.eval.assert_called_once_with()
        torch.testing.assert_close(
            detector.babka_signature, torch.tensor([1.0, 2.0]) / (5 ** 0.5)
        )

    def test_video_match_survives_an_earlier_frame_failure(self):
        frames = [(0.5, None, "decode failed"), (1.5, self.photo, None)]
        with patch("summarize_takeout.sample_frames", return_value=iter(frames)):
            detector = Mock()
            self.assertEqual(
                analyze_babka(detector, Path("clip.mp4"), "video", 2, "ffmpeg"),
                (True, ["Frame at 0.50s: decode failed"]),
            )
            detector.matches.assert_called_once_with(self.photo)

    def test_cli_reuses_labels_for_renamed_and_duplicate_photos(self):
        root = self.photo.parent / "album"
        root.mkdir()
        renamed = root / "renamed.png"
        duplicate = root / "duplicate.png"
        rejected = root / "rejected.png"
        unreviewed = root / "unreviewed.png"
        shutil.copyfile(self.photo, renamed)
        shutil.copyfile(self.photo, duplicate)
        Image.new("RGB", (20, 20), "red").save(rejected)
        Image.new("RGB", (20, 20), "blue").save(unreviewed)
        for path in (renamed, duplicate, rejected, unreviewed):
            path.with_suffix(".png.json").write_text(json.dumps({
                "title": path.name, "photoTakenTime": {"timestamp": "1770000000"},
            }))
        labels_path = self.photo.parent / "babka-labels.json"
        labels_path.write_text(json.dumps({
            by_content(self.photo).hex(): True, by_content(rejected).hex(): False,
        }))
        output = labels_path.with_name("summary.json")
        detector = Mock()
        detector.matches.return_value = True
        args = ["summarize_takeout.py", str(root), str(output), "--year", "2026",
                "--through", "2026-12-31", "--babka-only-cat"]
        with patch("sys.argv", args), patch("summarize_takeout.shutil.which", side_effect=lambda name: name), \
                patch("summarize_takeout.BabkaDetector", return_value=detector):
            main()
        result = json.loads(output.read_text())
        self.assertEqual(result["appearsWithBabka"], {"photos": 2, "videos": 0})
        self.assertEqual(result["babkaCoverage"]["photos"], {"matched": 2, "unmatched": 1, "incomplete": 0})
        self.assertEqual(result["babkaReview"], {
            "photosConfirmedAsBabka": 1, "photosConfirmedAsOtherCats": 1,
        })
        detector.matches.assert_called_once_with(unreviewed.resolve())

    def test_labels_reject_non_boolean_values(self):
        labels_path = self.photo.with_name("babka-labels.json")
        labels_path.write_text(json.dumps({by_content(self.photo).hex(): "false"}))
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            load_babka_labels(labels_path)

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "requires FFmpeg")
    def test_scan_counts_photo_and_video_and_records_decode_failure(self):
        root = self.photo.parent
        clip = root / "clip.mp4"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-loop", "1", "-i", str(self.photo),
             "-t", "1", "-pix_fmt", "yuv420p", "-c:v", "mpeg4", str(clip)],
            check=True,
        )
        duplicate = root / "duplicate.png"
        shutil.copyfile(self.photo, duplicate)
        broken = root / "broken.png"
        broken.write_bytes(b"invalid PNG")
        for path in (self.photo, duplicate, clip, broken):
            path.with_suffix(path.suffix + ".json").write_text(json.dumps({
                "title": path.name,
                "photoTakenTime": {"timestamp": "1770000000"},
            }))
        self.predictions([(0, 0, 10, 10)], [0.9], [15])
        report = StringIO()
        result = summarize(
            root, 2026, date(2026, 12, 31), ZoneInfo("UTC"), "ffprobe", "onecore",
            report=report, babka=self.detector, ffmpeg="ffmpeg",
        )
        self.assertEqual(result["appearsWithBabka"], {"photos": 1, "videos": 1})
        self.assertEqual(result["exactDuplicatesRemoved"], 1)
        self.assertEqual(result["babkaCoverage"]["photos"]["incomplete"], 1)
        self.assertIn("babkaAnalysisIncomplete", report.getvalue())
