"use client";

import { useEffect, useRef, useState } from "react";
import {
  MIC_CHECK_SECONDS,
  classifyGetUserMediaError,
  classifyMicLevel,
  micCheckErrorLabel,
  micCheckLabel,
  rmsFromTimeDomain,
  type MicCheckError,
  type MicCheckResult,
  type MicLevelSample,
} from "@/lib/audio/micCheck";

export function MicCheck() {
  const [running, setRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MIC_CHECK_SECONDS);
  const [level, setLevel] = useState(0);
  const [result, setResult] = useState<MicCheckResult | null>(null);
  const [error, setError] = useState<MicCheckError | null>(null);
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopRef.current?.();
    };
  }, []);

  async function startCheck() {
    setError(null);
    setResult(null);
    setRunning(true);
    setSecondsLeft(MIC_CHECK_SECONDS);
    setLevel(0);

    if (!navigator.mediaDevices?.getUserMedia) {
      setRunning(false);
      setError("unsupported");
      return;
    }

    let stream: MediaStream | null = null;
    let context: AudioContext | null = null;
    let frame = 0;
    const samples: MicLevelSample[] = [];

    const cleanup = () => {
      if (frame) cancelAnimationFrame(frame);
      stream?.getTracks().forEach((track) => track.stop());
      void context?.close();
      stopRef.current = null;
    };
    stopRef.current = cleanup;

    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const AudioCtx = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) {
        cleanup();
        setRunning(false);
        setError("unsupported");
        return;
      }
      context = new AudioCtx();
      const source = context.createMediaStreamSource(stream);
      const analyser = context.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const bytes = new Uint8Array(analyser.fftSize);
      const started = performance.now();

      await new Promise<void>((resolve) => {
        const tick = () => {
          analyser.getByteTimeDomainData(bytes);
          const measured = rmsFromTimeDomain(bytes);
          samples.push(measured);
          setLevel(Math.min(1, measured.peak));
          const elapsed = (performance.now() - started) / 1000;
          setSecondsLeft(Math.max(0, Math.ceil(MIC_CHECK_SECONDS - elapsed)));
          if (elapsed >= MIC_CHECK_SECONDS) {
            resolve();
            return;
          }
          frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      });

      cleanup();
      setRunning(false);
      setResult(classifyMicLevel(samples));
    } catch (caught) {
      cleanup();
      setRunning(false);
      setError(classifyGetUserMediaError(caught));
    }
  }

  return (
    <div className="card mic-check" data-testid="mic-check">
      <strong>Quick 5-second mic check</strong>
      <p className="muted">
        Hear your level before you film. This never blocks choosing or uploading a video.
      </p>
      <button
        className="btn secondary"
        type="button"
        data-testid="mic-check-start"
        disabled={running}
        onClick={() => void startCheck()}
      >
        {running ? `Listening… ${secondsLeft}s` : "Check mic for 5 seconds"}
      </button>
      <div className="mic-meter" aria-hidden="true">
        <span style={{ width: `${Math.round(level * 100)}%` }} />
      </div>
      {result ? (
        <p className={`mic-result ${result}`} data-testid="mic-check-result">
          {micCheckLabel(result)}
        </p>
      ) : null}
      {error ? (
        <p className="seller-error" data-testid="mic-check-error">
          {micCheckErrorLabel(error)}
        </p>
      ) : null}
    </div>
  );
}
