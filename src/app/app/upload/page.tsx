"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProviderBanner } from "@/components/ProviderBanner";
import { UploadQueue, type QueueItem } from "@/components/UploadQueue";
import { startResumableUpload, type ResumableUploadHandle } from "@/lib/uploads/client";

type Video = {
  id: string;
  title: string;
  status: string;
  duration_sec: number | null;
  output_duration_sec: number | null;
  created_at: string;
};

function newLocalId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function HomePage() {
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [files, setFiles] = useState<Map<string, File>>(new Map());
  const [handles] = useState(() => new Map<string, ResumableUploadHandle>());
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);

  const refresh = () => {
    fetch("/api/videos")
      .then((response) => response.json())
      .then((payload) => setVideos(payload.videos || []))
      .catch(() => undefined);
  };

  useEffect(() => {
    refresh();
  }, []);

  function patchItem(localId: string, patch: Partial<QueueItem>) {
    setQueue((current) =>
      current.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  }

  function startUpload(localId: string, file: File) {
    handles.get(localId)?.cancel().catch(() => undefined);
    patchItem(localId, { status: "uploading", error: undefined });
    const handle = startResumableUpload(file, (progress) => {
      patchItem(localId, { percent: progress.percent, status: "uploading" });
    });
    handles.set(localId, handle);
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
        patchItem(localId, {
          status: message === "Upload cancelled" ? "cancelled" : "error",
          error: message === "Upload cancelled" ? undefined : message,
        });
      });
  }

  function onPick(nextFiles: File[]) {
    const nextMap = new Map(files);
    const items: QueueItem[] = nextFiles.map((file) => {
      const localId = newLocalId();
      nextMap.set(localId, file);
      return {
        localId,
        name: file.name || "clip.mp4",
        size: file.size,
        percent: 0,
        status: "queued",
      };
    });
    setFiles(nextMap);
    setQueue(items);
    items.forEach((item) => {
      const file = nextMap.get(item.localId);
      if (file) startUpload(item.localId, file);
    });
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const ready = queue.filter((item) => item.status === "done" && item.uploadId);
    if (ready.length === 0) {
      setError("Choose one clip or several clips, then wait for the upload to finish.");
      return;
    }
    setBusy(true);
    setError(null);
    const response = await fetch("/api/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        uploadIds: ready.map((item) => item.uploadId),
        title: title.trim() || undefined,
      }),
    });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) {
      setError(payload.error || "Upload failed");
      return;
    }
    window.location.href = `/app/editor/${payload.id}`;
  }

  return (
    <div>
      <section className="hero">
        <h1>Edit a talking-head clip for TrendFlow.ai</h1>
        <p className="lede">
          Upload one clip or several. TrendFlow.ai keeps your face and voice,
          cuts silence, filler words and retakes, reframes to 9:16, and burns
          captions from the words that remain. You can restore any cut before
          the review queue.
        </p>
      </section>
      <ProviderBanner />
      <form className="card grid" onSubmit={onSubmit}>
        <label>
          Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Optional title"
            style={{
              display: "block",
              width: "100%",
              marginTop: 8,
              padding: 10,
              borderRadius: 10,
              border: "1px solid var(--line)",
              background: "var(--bg)",
              color: "var(--text)",
            }}
          />
        </label>
        <label className="drop">
          <strong>Drop clips here or click to choose</strong>
          <p className="muted">MP4, MOV, WEBM. Large phone videos upload in pieces and can resume.</p>
          <input
            type="file"
            accept="video/*"
            multiple
            onChange={(event) => onPick(Array.from(event.target.files || []))}
          />
        </label>
        <UploadQueue
          items={queue}
          onPause={(localId) => {
            handles.get(localId)?.pause();
            patchItem(localId, { status: "paused" });
          }}
          onResume={(localId) => {
            handles.get(localId)?.resume();
            patchItem(localId, { status: "uploading" });
          }}
          onRetry={(localId) => {
            const file = files.get(localId);
            if (file) startUpload(localId, file);
          }}
          onCancel={(localId) => {
            handles.get(localId)?.cancel().catch(() => undefined);
            patchItem(localId, { status: "cancelled" });
          }}
        />
        {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="row">
          <button className="btn" disabled={busy} type="submit">
            {busy ? "Starting…" : "Upload and edit"}
          </button>
        </div>
      </form>

      <h2 style={{ marginTop: 32 }}>Recent edits</h2>
      <div className="grid">
        {videos.length === 0 && <p className="muted">No uploads yet.</p>}
        {videos.map((video) => (
          <Link key={video.id} href={`/app/editor/${video.id}`} className="card">
            <strong>{video.title}</strong>
            <div className="muted">
              {video.status}
              {video.duration_sec
                ? ` · source ${video.duration_sec.toFixed(1)}s`
                : ""}
              {video.output_duration_sec
                ? ` · edit ${video.output_duration_sec.toFixed(1)}s`
                : ""}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
