"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Offer = { product: string; price: string; action: string };

export default function TalkPage() {
  const [offer, setOffer] = useState<Offer>({ product: "", price: "", action: "" });
  const [files, setFiles] = useState<File[]>([]);
  const [script, setScript] = useState("");
  const [speed, setSpeed] = useState(28);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [demoStart, setDemoStart] = useState("");
  const [demoEnd, setDemoEnd] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scriptRef = useRef<HTMLDivElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const scrollRef = useRef<number | null>(null);
  const speedRef = useRef(speed);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    fetch("/api/offer")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.offer) setOffer(payload.offer);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (scrollRef.current) cancelAnimationFrame(scrollRef.current);
    };
  }, []);

  function startScroll() {
    let last = performance.now();
    const tick = (now: number) => {
      const node = scriptRef.current;
      if (node) {
        const delta = (now - last) / 1000;
        node.scrollTop += speedRef.current * delta;
      }
      last = now;
      scrollRef.current = requestAnimationFrame(tick);
    };
    scrollRef.current = requestAnimationFrame(tick);
  }

  function stopScroll() {
    if (scrollRef.current) cancelAnimationFrame(scrollRef.current);
    scrollRef.current = null;
  }

  async function startRecording() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const mime = MediaRecorder.isTypeSupported("video/webm")
        ? "video/webm"
        : "";
      const recorder = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "video/webm",
        });
        const file = new File([blob], "talk.webm", { type: blob.type });
        setFiles((current) => [...current, file].slice(0, 10));
        stream.getTracks().forEach((track) => track.stop());
        if (videoRef.current) videoRef.current.srcObject = null;
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      if (script.trim()) startScroll();
    } catch {
      setError("The camera did not start. You can still choose videos.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
    stopScroll();
  }

  async function submit() {
    if (!offer.product.trim() || !offer.price.trim() || !offer.action.trim()) {
      setError("Add what you sell, the price, and what buyers should do.");
      return;
    }
    if (files.length === 0) {
      setError("Film a video or choose up to 10 videos.");
      return;
    }
    setBusy(true);
    setError(null);
    setStatus("Saving your answers and starting the edit.");
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    form.append("product", offer.product.trim());
    form.append("price", offer.price.trim());
    form.append("action", offer.action.trim());
    if (demoStart && demoEnd) {
      form.append("demoStart", demoStart);
      form.append("demoEnd", demoEnd);
    }
    const response = await fetch("/api/batches", { method: "POST", body: form });
    const payload = await response.json();
    if (!response.ok) {
      setBusy(false);
      setError(payload.error || "Could not start.");
      return;
    }
    window.location.href = `/app/approve?batch=${payload.id}`;
  }

  return (
    <div className="seller">
      <p className="seller-kicker">Step 1 of 3</p>
      <h1>Talk</h1>
      <p className="lede">
        Say what you sell. TrendFlow cuts the pauses and writes the posts. You
        check them, then send.
      </p>

      <div className="seller-card">
        <label>
          What are you selling?
          <input
            value={offer.product}
            onChange={(event) =>
              setOffer((current) => ({ ...current, product: event.target.value }))
            }
          />
        </label>
        <label>
          What is the price?
          <input
            value={offer.price}
            onChange={(event) =>
              setOffer((current) => ({ ...current, price: event.target.value }))
            }
          />
        </label>
        <label>
          What should buyers do?
          <input
            value={offer.action}
            onChange={(event) =>
              setOffer((current) => ({ ...current, action: event.target.value }))
            }
          />
        </label>
      </div>

      <div className="seller-card">
        <strong>Film here</strong>
        <video ref={videoRef} className="seller-camera" muted playsInline />
        {script.trim() ? (
          <div className="script-window" ref={scriptRef}>
            {script}
          </div>
        ) : null}
        <label>
          Script, if you want one
          <textarea
            value={script}
            onChange={(event) => setScript(event.target.value)}
            placeholder="Optional. It can scroll while you record."
          />
        </label>
        <label>
          Script speed
          <input
            type="range"
            min={8}
            max={80}
            value={speed}
            onChange={(event) => setSpeed(Number(event.target.value))}
          />
        </label>
        <div className="seller-actions">
          {!recording ? (
            <button className="seller-btn" type="button" onClick={startRecording}>
              Start recording
            </button>
          ) : (
            <button className="seller-btn gold" type="button" onClick={stopRecording}>
              Stop recording
            </button>
          )}
        </div>
      </div>

      <div className="seller-card">
        <label className="seller-drop">
          <strong>Or choose videos</strong>
          <span>Up to 10. Each video is one recording.</span>
          <input
            type="file"
            accept="video/*"
            multiple
            onChange={(event) =>
              setFiles(Array.from(event.target.files || []).slice(0, 10))
            }
          />
        </label>
        {files.length > 0 && (
          <p>
            {files.length} video{files.length === 1 ? "" : "s"} ready.
          </p>
        )}
      </div>

      <div className="seller-card">
        <strong>Silent product demo</strong>
        <p className="muted">
          If you show the product without talking, mark those seconds so they
          stay in the video.
        </p>
        <div className="seller-pair">
          <label>
            Demo starts
            <input
              value={demoStart}
              onChange={(event) => setDemoStart(event.target.value)}
              inputMode="decimal"
              placeholder="Seconds"
            />
          </label>
          <label>
            Demo ends
            <input
              value={demoEnd}
              onChange={(event) => setDemoEnd(event.target.value)}
              inputMode="decimal"
              placeholder="Seconds"
            />
          </label>
        </div>
      </div>

      {error && <p className="seller-error">{error}</p>}
      {status && <p>{status}</p>}

      <div className="seller-sticky">
        <button className="seller-btn" type="button" disabled={busy} onClick={submit}>
          {busy ? "Working…" : "Make my videos"}
        </button>
        <Link href="/app/upload" className="seller-link">
          Open the editor instead
        </Link>
      </div>
      <p className="muted" style={{ marginTop: 18 }}>
        Film or choose videos above, then use Make my videos.
      </p>
    </div>
  );
}
