"use client";

import { useEffect, useRef, useState } from "react";
import { MicCheck } from "@/components/MicCheck";
import { StepNav } from "@/components/StepNav";

type Offer = { product: string; price: string; action: string };
type DnaSuggestion = { id: string; text: string };

const STARTERS = [
  {
    label: "Show a product",
    text: "This travel mug keeps a drink hot on the way to work. The lid seals tight, and I use it every morning.",
  },
  {
    label: "Show a finished job",
    text: "Here is the finished job. I used this the whole time, and the work stayed neat.",
  },
  {
    label: "Share a tip",
    text: "One tip: keep the small parts on you, not in a cup that can tip over.",
  },
];

export default function TalkPage() {
  const [offer, setOffer] = useState<Offer>({
    product: "",
    price: "",
    action: "",
  });
  const [files, setFiles] = useState<File[]>([]);
  const [script, setScript] = useState("");
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<DnaSuggestion[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    fetch("/api/offer")
      .then((response) => response.json())
      .then((payload) => {
        if (payload.offer) setOffer(payload.offer);
      })
      .catch(() => undefined);
    fetch("/api/dna")
      .then((response) => response.json())
      .then((payload) => setSuggestions(payload.suggestions || []))
      .catch(() => undefined);
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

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
      const mime = MediaRecorder.isTypeSupported("video/webm") ? "video/webm" : "";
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
    } catch {
      setError("The camera did not start. You can still choose videos.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  async function submit(nextFiles = files) {
    const product = offer.product.trim() || "My product";
    const price = offer.price.trim() || "See the listing";
    const action = offer.action.trim() || "Tap the shop link";
    if (nextFiles.length === 0) {
      setError("Film a video or choose up to 10 videos.");
      return;
    }
    setBusy(true);
    setError(null);
    const form = new FormData();
    nextFiles.forEach((file) => form.append("files", file));
    form.append("product", product);
    form.append("price", price);
    form.append("action", action);
    const response = await fetch("/api/batches", { method: "POST", body: form });
    const payload = await response.json();
    if (!response.ok) {
      setBusy(false);
      setError(payload.error || "Could not start.");
      return;
    }
    window.location.href = `/app/check?batch=${payload.id}`;
  }

  async function trySample() {
    setBusy(true);
    setError(null);
    const response = await fetch("/api/sample", { method: "POST" });
    const payload = await response.json();
    if (!response.ok) {
      setBusy(false);
      setError(payload.error || "Could not start the sample pitch.");
      return;
    }
    window.location.href = `/app/check?batch=${payload.id}`;
  }

  return (
    <div>
      <StepNav current={1} />
      <div className="talk-layout">
        <section>
          <h1>Talk to your phone. Send a sales video everywhere.</h1>
          <p className="lede">
            Show what you sell and just talk. Stumbles, dead air and restarts
            are cut for you. You check it, then send it.
          </p>
          <div className="stack" style={{ marginTop: 22, maxWidth: 360 }}>
            {!recording ? (
              <button className="btn" type="button" onClick={startRecording}>
                Film now
              </button>
            ) : (
              <button className="btn" type="button" onClick={stopRecording}>
                Stop recording
              </button>
            )}
            <button
              className="btn secondary"
              type="button"
              onClick={() => fileRef.current?.click()}
            >
              Choose videos (up to 10)
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="video/*"
              multiple
              hidden
              onChange={(event) =>
                setFiles(Array.from(event.target.files || []).slice(0, 10))
              }
            />
            <button
              className="btn secondary"
              type="button"
              disabled={busy}
              onClick={trySample}
            >
              Try a sample
            </button>
          </div>
          {recording ? (
            <video ref={videoRef} className="seller-camera" muted playsInline />
          ) : (
            <video ref={videoRef} className="seller-camera" muted playsInline hidden />
          )}
          <div style={{ marginTop: 18, maxWidth: 360 }}>
            <MicCheck />
          </div>
          {files.length > 0 ? (
            <p className="muted">
              {files.length} video{files.length === 1 ? "" : "s"} ready.
            </p>
          ) : null}
          {suggestions.length > 0 ? (
            <div className="card" style={{ marginTop: 18 }}>
              <strong>From your last videos</strong>
              <p className="muted">Optional. Use one, or ignore it.</p>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion.id}
                  className="chip"
                  type="button"
                  onClick={() => setScript(suggestion.text)}
                >
                  {suggestion.text}
                </button>
              ))}
            </div>
          ) : null}
        </section>

        <section className="script-card">
          <strong>Not sure what to say?</strong>
          <p className="muted">Pick a starting point and read it over before you film.</p>
          <div className="chip-row">
            {STARTERS.map((starter) => (
              <button
                key={starter.label}
                className="chip"
                type="button"
                onClick={() => setScript(starter.text)}
              >
                {starter.label}
              </button>
            ))}
          </div>
          <label className="field" style={{ marginTop: 14 }}>
            Your script
            <textarea
              value={script}
              onChange={(event) => setScript(event.target.value)}
              placeholder="Leave this empty to just talk."
            />
          </label>
          <div className="stack" style={{ marginTop: 12 }}>
            <label className="field">
              What you sell
              <input
                value={offer.product}
                onChange={(event) =>
                  setOffer((current) => ({ ...current, product: event.target.value }))
                }
              />
            </label>
            <label className="field">
              Price
              <input
                value={offer.price}
                onChange={(event) =>
                  setOffer((current) => ({ ...current, price: event.target.value }))
                }
              />
            </label>
            <label className="field">
              What should people do?
              <input
                value={offer.action}
                onChange={(event) =>
                  setOffer((current) => ({ ...current, action: event.target.value }))
                }
              />
            </label>
          </div>
        </section>
      </div>

      {error ? <p className="seller-error">{error}</p> : null}
      <div className="page-actions">
        <button className="btn" type="button" disabled={busy} onClick={() => submit()}>
          {busy ? "Working…" : "Check the cut"}
        </button>
      </div>
    </div>
  );
}
