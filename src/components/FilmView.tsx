"use client";

import { useEffect, useRef, useState } from "react";
import { MIC_QUIET_RMS, rmsFromTimeDomain } from "@/lib/audio/micCheck";
import {
  DEFAULT_TELEPROMPTER_PREFS,
  TELEPROMPTER_STORAGE_KEY,
  clampSpeed,
  fontSizePx,
  nextFontSize,
  nextScrollTop,
  parsePersistedPrefs,
  serializePrefs,
  type TeleprompterFontSize,
} from "@/lib/teleprompter";

const BARS = 36;
const TYPES = ["video/mp4", "video/webm"];

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export function FilmView({
  script,
  onClip,
  onClose,
}: {
  script: string;
  onClip: (file: File) => void;
  onClose: () => void;
}) {
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [filmed, setFilmed] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [quiet, setQuiet] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [speed, setSpeed] = useState(DEFAULT_TELEPROMPTER_PREFS.speed);
  const [size, setSize] = useState<TeleprompterFontSize>(DEFAULT_TELEPROMPTER_PREFS.fontSize);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const panelRef = useRef<HTMLDialogElement | null>(null);
  const cameraRef = useRef<HTMLVideoElement | null>(null);
  const wordsRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const onClipRef = useRef(onClip);
  onClipRef.current = onClip;

  useEffect(() => {
    const prefs = parsePersistedPrefs(localStorage.getItem(TELEPROMPTER_STORAGE_KEY));
    setSpeed(prefs.speed);
    setSize(prefs.fontSize);
    setPrefsLoaded(true);
    panelRef.current?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);

  useEffect(() => {
    if (!prefsLoaded) return;
    localStorage.setItem(
      TELEPROMPTER_STORAGE_KEY,
      serializePrefs({ speed, fontSize: size, playing: false }),
    );
  }, [prefsLoaded, speed, size]);

  // Open the camera first, so she can see herself before anything is recorded.
  useEffect(() => {
    let closed = false;
    let audio: AudioContext | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;
    const open = async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setProblem("This browser can’t open the camera. Close this and use a video you already have.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: true,
        });
        if (closed) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        streamRef.current = stream;
        if (cameraRef.current) {
          cameraRef.current.srcObject = stream;
          await cameraRef.current.play().catch(() => undefined);
        }
        setReady(true);
        if (typeof AudioContext === "undefined") return;
        audio = new AudioContext();
        const analyser = audio.createAnalyser();
        audio.createMediaStreamSource(stream).connect(analyser);
        const bytes = new Uint8Array(analyser.fftSize);
        let quietSince = performance.now();
        timer = setInterval(() => {
          if (audio?.state !== "running") return;
          analyser.getByteTimeDomainData(bytes);
          const heard = rmsFromTimeDomain(bytes);
          setLevel(Math.min(1, heard.rms * 6));
          if (heard.rms >= MIC_QUIET_RMS) quietSince = performance.now();
          setQuiet(performance.now() - quietSince > 6000);
        }, 100);
      } catch (error) {
        if (closed) return;
        const name = error instanceof DOMException ? error.name : "";
        setProblem(
          name === "NotAllowedError"
            ? "Your phone is blocking the camera or microphone. Allow both, then try again. Or use a video you already have."
            : "The camera didn’t start. Close other apps that use it, then try again.",
        );
      }
    };
    void open();
    return () => {
      closed = true;
      clearInterval(timer);
      void audio?.close();
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!recording) return;
    const started = performance.now();
    const timer = setInterval(() => setSeconds((performance.now() - started) / 1000), 200);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    const node = wordsRef.current;
    if (!recording || !node) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let position = node.scrollTop;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const next = nextScrollTop({
        scrollTop: position,
        maxScroll: Math.max(0, node.scrollHeight - node.clientHeight),
        elapsedMs: now - last,
        speed,
        playing: true,
        reducedMotion,
      });
      // Stepped scrolling needs the time to build up between steps.
      if (!reducedMotion || next !== position) last = now;
      position = next;
      node.scrollTop = next;
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [recording, speed, size]);

  function start() {
    const stream = streamRef.current;
    if (!stream) return;
    try {
      const type = TYPES.find((value) => MediaRecorder.isTypeSupported(value));
      const recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        setRecording(false);
        const mime = (recorder.mimeType || "video/webm").split(";")[0];
        const blob = new Blob(chunks, { type: mime });
        if (blob.size === 0) {
          setProblem("That one didn’t record. Please film it again.");
          return;
        }
        const extension = mime.includes("mp4") ? "mp4" : "webm";
        onClipRef.current(new File([blob], `talk-${Date.now()}.${extension}`, { type: mime }));
        setFilmed((count) => count + 1);
      };
      recorder.onerror = () => {
        setProblem("Filming stopped by itself. What you filmed so far is saved.");
      };
      recorderRef.current = recorder;
      recorder.start(1000);
      setProblem(null);
      setSeconds(0);
      if (wordsRef.current) wordsRef.current.scrollTop = 0;
      setRecording(true);
    } catch {
      setProblem("Filming didn’t start. Please try again.");
    }
  }

  const hint = problem
    ? problem
    : !ready
      ? "Opening your camera…"
      : quiet
        ? "We can’t hear you. Move closer or speak up."
        : recording
          ? "Messed up? Just keep going."
          : filmed > 0
            ? "Nice one! Happy with that?"
            : "Tap the red button to start";

  return (
    <dialog
      className="film"
      aria-label="Film your video"
      ref={panelRef}
      onCancel={(event) => {
        event.preventDefault();
        if (!recording) onClose();
      }}
    >
      <div className="film-top">
        <div className="film-bar">
          <button type="button" disabled={recording} onClick={onClose}>
            Close
          </button>
          {script.trim() ? (
            <button type="button" onClick={() => setSize((current) => nextFontSize(current))}>
              Word size
            </button>
          ) : null}
          <strong aria-label="Time filmed">{clock(seconds)}</strong>
        </div>
        {script.trim() ? (
          <div className="film-words" ref={wordsRef} style={{ fontSize: fontSizePx(size) }}>
            <p>{script}</p>
          </div>
        ) : null}
      </div>
      <video ref={cameraRef} className="film-camera" muted playsInline aria-label="Your camera" />
      <div className="film-controls">
        <div className="wave" aria-hidden="true">
          {Array.from({ length: BARS }, (_, index) => (
            <i
              key={index}
              style={{
                height: `${12 + 88 * level * Math.abs(Math.sin(index * 1.7) * Math.cos(index * 0.53 + 1))}%`,
              }}
            />
          ))}
        </div>
        <p className="film-hint" role="status">
          {hint}
        </p>
        <div className="film-row">
          {script.trim() ? (
            <button type="button" onClick={() => setSpeed((value) => clampSpeed(value - 1))}>
              Words slower
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="shutter"
            data-on={recording}
            disabled={!ready}
            aria-label={recording ? "Stop filming" : filmed > 0 ? "Film another one" : "Start filming"}
            onClick={() => (recording ? recorderRef.current?.stop() : start())}
          >
            <span />
          </button>
          {script.trim() ? (
            <button type="button" onClick={() => setSpeed((value) => clampSpeed(value + 1))}>
              Words faster
            </button>
          ) : (
            <span />
          )}
        </div>
        {filmed > 0 && !recording ? (
          <button type="button" className="main-button glow" onClick={onClose}>
            I’m finished
          </button>
        ) : null}
      </div>
    </dialog>
  );
}
