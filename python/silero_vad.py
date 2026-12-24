#!/usr/bin/env python3
"""Detect speech with Silero VAD ONNX and print silence ranges as JSON."""

from __future__ import annotations

import json
import sys
import wave

import numpy as np
import onnxruntime as ort


def read_wav(path: str) -> tuple[np.ndarray, int]:
    with wave.open(path, "rb") as handle:
        sample_rate = handle.getframerate()
        channels = handle.getnchannels()
        sample_width = handle.getsampwidth()
        frames = handle.readframes(handle.getnframes())
    if sample_width != 2:
        raise RuntimeError("Silero fallback expects 16-bit PCM WAV")
    audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
    if channels > 1:
        audio = audio.reshape(-1, channels).mean(axis=1)
    return audio, sample_rate


def resample_linear(audio: np.ndarray, src_rate: int, dst_rate: int) -> np.ndarray:
    if src_rate == dst_rate:
        return audio
    duration = audio.shape[0] / src_rate
    dst_length = int(round(duration * dst_rate))
    if dst_length <= 1:
        return audio
    src_x = np.linspace(0.0, 1.0, audio.shape[0], endpoint=False)
    dst_x = np.linspace(0.0, 1.0, dst_length, endpoint=False)
    return np.interp(dst_x, src_x, audio).astype(np.float32)


def speech_timestamps(audio: np.ndarray, model_path: str, sample_rate: int = 16000):
    session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    window = 512 if sample_rate == 16000 else 256
    context = 64 if sample_rate == 16000 else 32
    state = np.zeros((2, 1, 128), dtype=np.float32)
    context_buf = np.zeros((context,), dtype=np.float32)
    threshold = 0.5
    neg_threshold = 0.35
    min_silence_samples = int(sample_rate * 0.1)
    min_speech_samples = int(sample_rate * 0.25)
    speech_pad_samples = int(sample_rate * 0.03)

    triggered = False
    temp_end = 0
    current_start = 0
    speeches: list[dict[str, int]] = []

    padded = np.concatenate([audio, np.zeros(window, dtype=np.float32)])
    for start in range(0, len(audio), window):
        chunk = padded[start : start + window]
        if chunk.shape[0] < window:
            chunk = np.pad(chunk, (0, window - chunk.shape[0]))
        model_input = np.concatenate([context_buf, chunk]).astype(np.float32)[None, :]
        outputs = session.run(
            None,
            {
                "input": model_input,
                "state": state,
                "sr": np.array(sample_rate, dtype=np.int64),
            },
        )
        prob = float(outputs[0].reshape(-1)[0])
        state = outputs[1]
        context_buf = model_input.reshape(-1)[-context:]
        current_sample = start

        if prob >= threshold:
            if temp_end:
                temp_end = 0
            if not triggered:
                triggered = True
                current_start = current_sample
            continue

        if triggered and prob < neg_threshold:
            if not temp_end:
                temp_end = current_sample
            if current_sample - temp_end < min_silence_samples:
                continue
            if temp_end - current_start > min_speech_samples:
                speeches.append({"start": current_start, "end": temp_end})
            triggered = False
            temp_end = 0

    if triggered and (len(audio) - current_start) > min_speech_samples:
        speeches.append({"start": current_start, "end": len(audio)})

    for index, speech in enumerate(speeches):
        if index == 0:
            speech["start"] = max(0, speech["start"] - speech_pad_samples)
        if index + 1 < len(speeches):
            gap = speeches[index + 1]["start"] - speech["end"]
            if gap < 2 * speech_pad_samples:
                speech["end"] += gap // 2
                speeches[index + 1]["start"] = max(0, speeches[index + 1]["start"] - gap // 2)
            else:
                speech["end"] = min(len(audio), speech["end"] + speech_pad_samples)
                speeches[index + 1]["start"] = max(
                    0, speeches[index + 1]["start"] - speech_pad_samples
                )
        else:
            speech["end"] = min(len(audio), speech["end"] + speech_pad_samples)

    return speeches


def silences_from_speech(speeches, duration: float, sample_rate: int):
    silences = []
    cursor = 0.0
    for speech in speeches:
        start = speech["start"] / sample_rate
        end = speech["end"] / sample_rate
        if start > cursor:
            silences.append({"start": round(cursor, 3), "end": round(start, 3)})
        cursor = max(cursor, end)
    if duration > cursor:
        silences.append({"start": round(cursor, 3), "end": round(duration, 3)})
    return silences


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: silero_vad.py <wav> <model.onnx>")
    wav_path, model_path = sys.argv[1], sys.argv[2]
    audio, src_rate = read_wav(wav_path)
    audio_16k = resample_linear(audio, src_rate, 16000)
    duration = len(audio) / src_rate
    speeches = speech_timestamps(audio_16k, model_path, 16000)
    payload = {
        "provider": "silero-vad",
        "duration": round(duration, 3),
        "speech": [
            {
                "start": round(item["start"] / 16000, 3),
                "end": round(item["end"] / 16000, 3),
            }
            for item in speeches
        ],
        "silences": silences_from_speech(speeches, duration, 16000),
    }
    json.dump(payload, sys.stdout)


if __name__ == "__main__":
    main()
