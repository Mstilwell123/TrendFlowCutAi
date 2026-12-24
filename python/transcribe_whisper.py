#!/usr/bin/env python3
"""Local faster-whisper transcription with word timings."""

from __future__ import annotations

import json
import sys
import wave

import numpy as np
from faster_whisper import WhisperModel


def load_audio(path: str) -> np.ndarray:
    with wave.open(path, "rb") as handle:
        sample_rate = handle.getframerate()
        channels = handle.getnchannels()
        sample_width = handle.getsampwidth()
        frames = handle.readframes(handle.getnframes())
    if sample_width != 2:
        raise RuntimeError("Whisper fallback expects 16-bit PCM WAV")
    audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if channels > 1:
        audio = audio.reshape(-1, channels).mean(axis=1)
    if sample_rate != 16000:
        duration = audio.shape[0] / sample_rate
        dst_length = int(round(duration * 16000))
        src_x = np.linspace(0.0, 1.0, audio.shape[0], endpoint=False)
        dst_x = np.linspace(0.0, 1.0, dst_length, endpoint=False)
        audio = np.interp(dst_x, src_x, audio).astype(np.float32)
    return audio


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("usage: transcribe_whisper.py <wav> [model]")
    media_path = sys.argv[1]
    model_name = sys.argv[2] if len(sys.argv) > 2 else "base"
    audio = load_audio(media_path)
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    segments, info = model.transcribe(
        audio,
        word_timestamps=True,
        vad_filter=False,
        beam_size=5,
        temperature=0,
        language="en",
        condition_on_previous_text=False,
    )

    words = []
    text_parts = []
    for segment in segments:
        if segment.text:
            text_parts.append(segment.text.strip())
        if not segment.words:
            continue
        for word in segment.words:
            token = (word.word or "").strip()
            if not token:
                continue
            words.append(
                {
                    "text": token,
                    "start": round(float(word.start), 3),
                    "end": round(float(word.end), 3),
                    "confidence": round(float(word.probability or 0.0), 3),
                }
            )

    json.dump(
        {
            "provider": "faster-whisper",
            "model": model_name,
            "language": info.language,
            "duration": round(float(info.duration or (len(audio) / 16000)), 3),
            "text": " ".join(text_parts).strip(),
            "words": words,
        },
        sys.stdout,
    )
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()
