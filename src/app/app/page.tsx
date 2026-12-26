"use client";

import { useEffect, useRef, useState } from "react";
import { StepNav } from "@/components/StepNav";
import { Teleprompter } from "@/components/Teleprompter";
import { UploadQueue, type QueueItem } from "@/components/UploadQueue";
import { startResumableUpload, type ResumableUploadHandle } from "@/lib/uploads/client";

type Offer = { product: string; price: string; action: string };
type DnaSuggestion = { id: string; text: string };

const STARTERS = [
  {
    label: "Show a product",
    text: "This travel mug keeps a drink hot on the way to work. The lid seals tight, so it will not leak in a bag. I fill it before I leave, and it is still warm at my desk. If you want one, tap the shop link.",
  },
  {
    label: "Show a finished job",
    text: "Here is the finished job. I used this the whole time, and the work stayed neat. The small parts stayed in one place, so nothing got lost. That is why I keep this on the bench.",
  },
  {
    label: "Share a tip",
    text: "One tip: keep the small parts on you, not in a cup that can tip over. I use a pocket tray, and the pieces stay put while I work. It saves a trip back to the floor.",
  },
];

function newLocalId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function TalkPage() {
  const [offer, setOffer] = useState<Offer>({
    product: "",
    price: "",
    action: "",
  });
  const [queue, setQueue] = useState<QueueItem[]>([]);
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
  const filesRef = useRef<Map<string, File>>(new Map());
  const handlesRef = useRef<Map<string, ResumableUploadHandle>>(new Map());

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

  function patchItem(localId: string, patch: Partial<QueueItem>) {
    setQueue((current) =>
      current.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  }

  function startUpload(localId: string) {
    const file = filesRef.current.get(localId);
    if (!file) return;
    handlesRef.current.get(localId)?.cancel().catch(() => undefined);
    patchItem(localId, { status: "uploading", error: undefined });
    const handle = startResumableUpload(file, (progress) => {
      patchItem(localId, { percent: progress.percent, status: "uploading" });
    });
    handlesRef.current.set(localId, handle);
    handle.done
      .then((result) => {
        patchItem(localId, {
          status: "done",
          percent: 100,
          uploadId: result.id,
          error: undefined,
        });
      })
      .catch((uploadError: unknown) => {
        const message =
          uploadError instanceof Error ? uploadError.message : "Upload failed";
        if (message === "Upload cancelled") {
          patchItem(localId, { status: "cancelled", error: undefined });
          return;
        }
        patchItem(localId, { status: "error", error: message });
      });
  }

  function enqueueFiles(nextFiles: File[]) {
    const room = Math.max(0, 10 - queue.length);
    const accepted = nextFiles.slice(0, room);
    if (nextFiles.length > room) {
      setError("A batch can hold up to 10 videos.");
    }
    const items = accepted.map((file) => {
      const localId = newLocalId();
      filesRef.current.set(localId, file);
      return {
        localId,
        name: file.name || "talk.webm",
        size: file.size,
        percent: 0,
        status: "queued" as const,
      };
    });
    if (items.length === 0) return;
    setQueue((current) => [...current, ...items]);
    items.forEach((item) => startUpload(item.localId));
  }

  async function startRecording() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot open the camera. Choose videos instead.");
      return;
    }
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
        const file = new File([blob], `talk-${Date.now()}.webm`, { type: blob.type });
        enqueueFiles([file]);
        stream.getTracks().forEach((track) => track.stop());
        if (videoRef.current) videoRef.current.srcObject = null;
      };
      recorder.onerror = () => {
        setError("Recording stopped unexpectedly. You can still choose videos.");
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch (captureError) {
      const denied =
        captureError instanceof DOMException &&
        (captureError.name === "NotAllowedError" ||
          captureError.name === "PermissionDeniedError");
      setError(
        denied
          ? "Camera or microphone permission was blocked. Allow access, or choose videos."
          : "The camera did not start. You can still choose videos.",
      );
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
    setRecording(false);
  }

  async function persistOffer(next = offer) {
    const product = next.product.trim();
    const price = next.price.trim();
    const action = next.action.trim();
    if (!product || !price || !action) return;
    await fetch("/api/offer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ product, price, action }),
    }).catch(() => undefined);
  }

  async function submit() {
    const product = offer.product.trim() || "My product";
    const price = offer.price.trim() || "See the listing";
    const action = offer.action.trim() || "Tap the shop link";
    const ready = queue.filter((item) => item.status === "done" && item.uploadId);
    if (ready.length === 0) {
      setError("Film a video or choose up to 10 videos, then wait for the upload to finish.");
      return;
    }
    if (queue.some((item) => item.status === "uploading" || item.status === "queued" || item.status === "paused")) {
      setError("Wait for uploads to finish, or resume a paused clip.");
      return;
    }
    setBusy(true);
    setError(null);
    await persistOffer({ product, price, action });
    const response = await fetch("/api/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uploadIds: ready.map((item) => item.uploadId),
        product,
        price,
        action,
      }),
    });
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
    <div className="talk-page">
      <StepNav current={1} />
      <div className="talk-layout">
        <section>
          <h1>Talk to your phone. Send a sales video everywhere.</h1>
          <p className="lede">
            Show what you sell and just talk. Stumbles, dead air and restarts
            are cut for you. You check it, then send it.
          </p>
          <div className="talk-actions">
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
              onChange={(event) => {
                enqueueFiles(Array.from(event.target.files || []));
                event.target.value = "";
              }}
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
          <UploadQueue
            items={queue}
            onPause={(localId) => {
              handlesRef.current.get(localId)?.pause();
              patchItem(localId, { status: "paused" });
            }}
            onResume={(localId) => {
              handlesRef.current.get(localId)?.resume();
              patchItem(localId, { status: "uploading" });
            }}
            onRetry={(localId) => startUpload(localId)}
            onCancel={(localId) => {
              handlesRef.current.get(localId)?.cancel().catch(() => undefined);
              patchItem(localId, { status: "cancelled" });
            }}
          />
          {suggestions.length > 0 ? (
            <div className="talk-suggestions">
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
          <p className="muted">Pick a starting point, then read it on the teleprompter.</p>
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
          {recording ? null : <Teleprompter script={script} filming={false} />}
          <div className="stack" style={{ marginTop: 12 }}>
            <label className="field">
              What you sell
              <input
                value={offer.product}
                onChange={(event) =>
                  setOffer((current) => ({ ...current, product: event.target.value }))
                }
                onBlur={() => persistOffer()}
              />
            </label>
            <label className="field">
              Price
              <input
                value={offer.price}
                onChange={(event) =>
                  setOffer((current) => ({ ...current, price: event.target.value }))
                }
                onBlur={() => persistOffer()}
              />
            </label>
            <label className="field">
              What should people do?
              <input
                value={offer.action}
                onChange={(event) =>
                  setOffer((current) => ({ ...current, action: event.target.value }))
                }
                onBlur={() => persistOffer()}
              />
            </label>
          </div>
        </section>
      </div>

      {recording ? (
        <div className="film-prompter">
          <Teleprompter script={script} filming />
        </div>
      ) : null}

      {error ? <p className="seller-error">{error}</p> : null}
      <div className="page-actions">
        <button className="btn" type="button" disabled={busy} onClick={() => submit()}>
          {busy ? "Working…" : "Check the cut"}
        </button>
      </div>
    </div>
  );
}
