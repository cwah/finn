"""Local cat detection and optional Babka reference matching."""

from math import ceil, floor


class BabkaDetector:
    def __init__(self, references=(), *, threshold=0.84):
        from PIL import Image, ImageOps
        from ultralytics import YOLO

        self.image = Image
        self.image_ops = ImageOps
        self.threshold = threshold
        self.yolo = YOLO("yolov8n.pt")
        self.confidence = 0.25 if references else 0.5
        self.babka_signature = None
        if references:
            import open_clip
            import torch

            self.torch = torch
            self.clip, _, self.preprocess = open_clip.create_model_and_transforms(
                "ViT-B-32", pretrained="laion2b_s34b_b79k"
            )
            self.clip.eval()
            vectors = []
            for path in references:
                with Image.open(path) as image:
                    vectors.append(self.embedding(ImageOps.exif_transpose(image).convert("RGB")))
            self.babka_signature = torch.nn.functional.normalize(torch.stack(vectors).mean(dim=0), dim=0)

    def embedding(self, image):
        with self.torch.inference_mode():
            vector = self.clip.encode_image(self.preprocess(image).unsqueeze(0)).float()[0]
            return self.torch.nn.functional.normalize(vector, dim=0)

    def cat_boxes(self, image):
        boxes = self.yolo.predict(image, classes=[15], conf=0.25, verbose=False)[0].boxes
        return [
            (x1, y1, x2, y2)
            for (x1, y1, x2, y2), confidence, label in zip(
                boxes.xyxy.tolist(), boxes.conf.tolist(), boxes.cls.tolist()
            )
            if label == 15 and confidence >= self.confidence
        ]

    def matches(self, source):
        """Return whether Babka appears in one photo or decoded frame."""
        with self.image.open(source) as original:
            image = self.image_ops.exif_transpose(original).convert("RGB")
        boxes = self.cat_boxes(image)
        if self.babka_signature is None:
            return bool(boxes)
        for x1, y1, x2, y2 in boxes:
            bounds = (max(0, floor(x1)), max(0, floor(y1)),
                      min(image.width, ceil(x2)), min(image.height, ceil(y2)))
            if bounds[0] < bounds[2] and bounds[1] < bounds[3]:
                score = self.embedding(image.crop(bounds)).dot(self.babka_signature).item()
                if score >= self.threshold:
                    return True
        return False
