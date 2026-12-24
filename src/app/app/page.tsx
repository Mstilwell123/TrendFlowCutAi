"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProviderBanner } from "@/components/ProviderBanner";

type Video = {
  id: string;
  title: string;
  status: string;
  duration_sec: number | null;
  output_duration_sec: number | null;
  created_at: string;
};

export default function HomePage() {
  const [files, setFiles] = useState<File[]>([]);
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

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (files.length === 0) {
      setError("Choose one clip or several clips.");
      return;
    }
    setBusy(true);
    setError(null);
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    if (title.trim()) form.append("title", title.trim());
    const response = await fetch("/api/videos", { method: "POST", body: form });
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
          <p className="muted">MP4, MOV, WEBM. Multi-clip uploads join in the order you pick.</p>
          <input
            type="file"
            accept="video/*"
            multiple
            onChange={(event) => setFiles(Array.from(event.target.files || []))}
          />
          {files.length > 0 && (
            <p>
              {files.length} file{files.length === 1 ? "" : "s"} selected:{" "}
              {files.map((file) => file.name).join(", ")}
            </p>
          )}
        </label>
        {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
        <div className="row">
          <button className="btn" disabled={busy} type="submit">
            {busy ? "Uploading…" : "Upload and edit"}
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
