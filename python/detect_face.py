#!/usr/bin/env python3
"""Find a stable face center so a 9:16 crop can keep the speaker in frame."""

from __future__ import annotations

import json
import os
import sys

import cv2


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit("usage: detect_face.py <video>")
    path = sys.argv[1]
    model_path = os.environ.get(
        "YUNET_MODEL",
        os.path.join(os.path.dirname(__file__), "..", "models", "face_detection_yunet.onnx"),
    )
    capture = cv2.VideoCapture(path)
    if not capture.isOpened():
        raise SystemExit("could not open video")

    width = int(capture.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
    height = int(capture.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
    frame_count = int(capture.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    detector = cv2.FaceDetectorYN.create(model_path, "", (width, height), 0.7, 0.3, 5000)

    centers_x: list[float] = []
    centers_y: list[float] = []
    samples = 12
    for index in range(samples):
        if frame_count > 0:
            capture.set(cv2.CAP_PROP_POS_FRAMES, int(frame_count * (index + 0.5) / samples))
        ok, frame = capture.read()
        if not ok:
            continue
        detector.setInputSize((frame.shape[1], frame.shape[0]))
        _, faces = detector.detect(frame)
        if faces is None or len(faces) == 0:
            continue
        best = max(faces, key=lambda face: float(face[2]) * float(face[3]))
        x, y, w, h = [float(value) for value in best[:4]]
        centers_x.append(x + w / 2)
        centers_y.append(y + h / 2)

    capture.release()
    payload = {
        "width": width,
        "height": height,
        "faces_found": len(centers_x),
        "center_x": round(sorted(centers_x)[len(centers_x) // 2], 2) if centers_x else None,
        "center_y": round(sorted(centers_y)[len(centers_y) // 2], 2) if centers_y else None,
        "provider": "opencv-yunet",
    }
    json.dump(payload, sys.stdout)


if __name__ == "__main__":
    main()
