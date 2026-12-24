"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Video = {
  id: string;
  title: string;
  status: string;
  version: number;
  approved_version: number | null;
  output_duration_sec: number | null;
  improve_note: string | null;
};

export default function ReviewPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [note, setNote] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const load = () => {
    fetch("/api/review")
      .then((response) => response.json())
      .then((payload) => setVideos(payload.videos || []));
  };

  useEffect(() => {
    load();
  }, []);

  async function decide(id: string, decision: "approve" | "improve" | "skip") {
    const response = await fetch(`/api/videos/${id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision, note: note[id] || "" }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error || "Review failed");
      return;
    }
    setMessage(
      decision === "approve"
        ? "Approved this exact version. Download kit is unlocked."
        : decision === "improve"
          ? "Sent back for changes. A new render needs a new Approve."
          : "Skipped. This version will not be posted.",
    );
    load();
  }

  return (
    <div>
      <h1>Approve / Improve / Skip</h1>
      <p className="lede">
        Nothing counts as approved-to-post without Approve on that exact
        version. Improve returns the video to the editor.
      </p>
      {message && <p>{message}</p>}
      <div className="grid">
        {videos.length === 0 && (
          <p className="muted">No finished edits in the queue yet.</p>
        )}
        {videos.map((video) => (
          <div className="card" key={video.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div>
                <strong>{video.title}</strong>
                <div className="muted">
                  {video.status} · version {video.version}
                  {video.approved_version
                    ? ` · approved v${video.approved_version}`
                    : ""}
                </div>
              </div>
              <Link href={`/app/editor/${video.id}`}>Open editor</Link>
            </div>
            {video.output_duration_sec ? (
              <video
                src={`/api/videos/${video.id}/media?kind=output#t=0.4`}
                controls
                preload="auto"
                style={{ width: 180, marginTop: 12, borderRadius: 12, background: "#000" }}
              />
            ) : null}
            {video.improve_note && (
              <p className="muted">Last improve note: {video.improve_note}</p>
            )}
            <textarea
              placeholder="Note for Improve"
              value={note[video.id] || ""}
              onChange={(event) =>
                setNote((current) => ({
                  ...current,
                  [video.id]: event.target.value,
                }))
              }
              style={{
                width: "100%",
                minHeight: 70,
                marginTop: 12,
                background: "var(--bg)",
                color: "var(--text)",
                border: "1px solid var(--line)",
                borderRadius: 10,
                padding: 8,
              }}
            />
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" onClick={() => decide(video.id, "approve")}>
                Approve
              </button>
              <button
                className="btn warn"
                onClick={() => decide(video.id, "improve")}
              >
                Improve
              </button>
              <button
                className="btn danger"
                onClick={() => decide(video.id, "skip")}
              >
                Skip
              </button>
              {video.status === "approved" &&
                video.approved_version === video.version && (
                  <Link className="btn secondary" href={`/app/publish/${video.id}`}>
                    Download kit
                  </Link>
                )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
