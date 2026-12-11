"""Local reference matching for reviewed media of Finn."""

from video_frames import sample_frames


class Appearances:
    def __init__(self, references, tolerance, ffmpeg, *, tolerances=None):
        import face_recognition
        import numpy
        from PIL import Image, ImageOps

        self.recognition = face_recognition
        self.numpy = numpy
        self.image = Image
        self.image_ops = ImageOps
        self.tolerance = tolerance
        self.tolerances = {person: (tolerances or {}).get(person, tolerance) for person in references}
        self.ffmpeg = ffmpeg
        self.references = {}
        for person, paths in references.items():
            self.references[person] = []
            for path in paths:
                try:
                    faces = self.encodings(path)
                except (OSError, ValueError, RuntimeError) as error:
                    raise ValueError(f"Cannot analyze reference {path}: {error}") from error
                if len(faces) != 1:
                    raise ValueError(f"Expected one face in reference {path}, found {len(faces)}")
                self.references[person].append(faces[0])

    def encodings(self, source):
        with self.image.open(source) as image:
            image = self.image_ops.exif_transpose(image).convert("RGB")
            image.thumbnail((1600, 1600))
            return self.recognition.face_encodings(self.numpy.asarray(image))

    def matches(self, source):
        faces = self.encodings(source)
        people = set()
        for face in faces:
            candidates = [
                person for person, references in self.references.items()
                if min(self.recognition.face_distance(references, face)) <= self.tolerances[person]
            ]
            if len(candidates) == 1:
                people.add(candidates[0])
        return people, bool(faces)

    def analyze(self, path, kind, seconds):
        if kind == "photo":
            people, detected = self.matches(path)
            return people, detected, []
        if not self.ffmpeg:
            return set(), False, ["ffmpeg unavailable"]
        people, detected, failures = set(), False, []
        for offset, frame, failure in sample_frames(path, seconds, self.ffmpeg):
            if failure is not None:
                failures.append(f"Frame at {offset:.2f}s: {failure}")
                continue
            try:
                matched, found_faces = self.matches(frame)
                people.update(matched)
                detected |= found_faces
            except (OSError, ValueError, RuntimeError) as error:
                failures.append(f"Frame at {offset:.2f}s: {error}")
        return people, detected, failures
