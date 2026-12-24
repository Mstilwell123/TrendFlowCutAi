"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type Segment = {
  id: string;
  start: number;
  end: number;
  action: "keep" | "cut";
  reason?: string;
  confidence?: number;
  label?: string;
  restored: boolean;
};

type Payload = {
  video: {
    id: string;
    title: string;
    status: string;
    duration_sec: number | null;
    output_duration_sec: number | null;
    version: number;
    caption_style: string;
    error: string | null;
    improve_note: string | null;
    width: number | null;
    height: number | null;
  };
  segments: Segment[];
  transcript: { text: string; words: { text: string }[] };
  steps: { name: string; status: string; provider: string | null; detail: string | null; error: string | null }[];
  providers: Record<string, { provider: string; mode: string }> | null;
};

export default function EditorPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [cutStart, setCutStart] = useState("0");
  const [cutEnd, setCutEnd] = useState("1");
  const [style, setStyle] = useState("clean");

  const load = async () => {
    const response = await fetch(`/api/videos/${params.id}`);
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Could not load edit");
      return;
    }
    setData(payload);
    setStyle(payload.video.caption_style || "clean");
  };

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      load();
    }, 2000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  const duration = data?.video.duration_sec || 0;
  const cuts = useMemo(
    () => (data?.segments || []).filter((segment) => segment.action === "cut"),
    [data],
  );

  async function restore(id: string) {
    setBusy(true);
    await fetch(`/api/videos/${params.id}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreId: id }),
    });
    await load();
    setBusy(false);
  }

  async function addCut() {
    setBusy(true);
    await fetch(`/api/videos/${params.id}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        addCut: { start: Number(cutStart), end: Number(cutEnd) },
      }),
    });
    await load();
    setBusy(false);
  }

  async function rerender() {
    setBusy(true);
    setError(null);
    const response = await fetch(`/api/videos/${params.id}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ captionStyle: style }),
    });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) setError(payload.error || "Re-render failed");
    await load();
  }

  if (!data) {
    return <p className="muted">{error || "Loading editor…"}</p>;
  }

  const processing = ["uploaded", "processing"].includes(data.video.status);

  return (
    <div>
      <p className="muted">
        <Link href="/app">Upload</Link> / Editor
      </p>
      <h1>{data.video.title}</h1>
      <p className="lede">
        Restore-a-cut preview. Each proposed cut shows why it was marked:
        silence, filler, retake, or a manual cut you added.
      </p>
      {data.video.improve_note && (
        <div className="card" style={{ marginBottom: 16 }}>
          Improve note: {data.video.improve_note}
        </div>
      )}
      {data.providers && (
        <div className="banner">
          {Object.entries(data.providers).map(([key, value]) => (
            <div className="pill" key={key}>
              {key}: <strong>{value.provider}</strong> ({value.mode})
            </div>
          ))}
        </div>
      )}
      {processing && (
        <div className="card">
          <strong>Pipeline running</strong>
          <ul>
            {data.steps.map((step) => (
              <li key={step.name}>
                {step.name}: {step.status}
                {step.provider ? ` · ${step.provider}` : ""}
                {step.detail ? ` · ${step.detail}` : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.video.error && (
        <p style={{ color: "var(--danger)" }}>{data.video.error}</p>
      )}

      <div className="editor-layout">
        <div className="card">
          <div className="video-frame">
            {data.video.output_duration_sec ? (
              <video
                key={data.video.version}
                src={`/api/videos/${data.video.id}/media?kind=output`}
                controls
              />
            ) : (
              <div style={{ padding: 16 }} className="muted">
                Waiting for the first render.
              </div>
            )}
          </div>
          <p className="muted">
            Source {data.video.duration_sec?.toFixed(2) ?? "—"}s → edit{" "}
            {data.video.output_duration_sec?.toFixed(2) ?? "—"}s · version{" "}
            {data.video.version}
          </p>
          {data.video.output_duration_sec ? (
            <a
              className="btn secondary"
              href={`/api/videos/${data.video.id}/media?kind=output`}
              download
            >
              Download current edit
            </a>
          ) : null}
        </div>

        <div className="grid">
          <div className="card">
            <strong>Timeline</strong>
            <div className="timeline" style={{ marginTop: 12 }}>
              {data.segments.map((segment) => (
                <button
                  key={segment.id}
                  className={`block ${segment.action === "keep" ? "keep" : `cut ${segment.reason || "manual"}`}`}
                  style={{
                    left: `${(segment.start / Math.max(duration, 0.01)) * 100}%`,
                    width: `${((segment.end - segment.start) / Math.max(duration, 0.01)) * 100}%`,
                  }}
                  title={segment.label || segment.action}
                  onClick={() => {
                    if (segment.action === "cut") restore(segment.id);
                  }}
                />
              ))}
            </div>
            <p className="muted">
              Teal is kept. Blue silence, gold filler, coral retake, purple
              manual. Click a cut to restore it.
            </p>
          </div>

          <div className="card">
            <strong>Proposed cuts</strong>
            {cuts.length === 0 && <p className="muted">No cuts on this version.</p>}
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Reason</th>
                  <th>Detail</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {cuts.map((cut) => (
                  <tr key={cut.id}>
                    <td>
                      {cut.start.toFixed(2)}–{cut.end.toFixed(2)}s
                    </td>
                    <td>{cut.reason}</td>
                    <td>
                      {cut.label}
                      {cut.confidence != null
                        ? ` · ${(cut.confidence * 100).toFixed(0)}%`
                        : ""}
                    </td>
                    <td>
                      <button
                        className="btn secondary"
                        disabled={busy}
                        onClick={() => restore(cut.id)}
                      >
                        Restore
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <strong>Add a cut</strong>
            <div className="row" style={{ marginTop: 10 }}>
              <input
                value={cutStart}
                onChange={(event) => setCutStart(event.target.value)}
                style={{ width: 90, padding: 8 }}
              />
              <input
                value={cutEnd}
                onChange={(event) => setCutEnd(event.target.value)}
                style={{ width: 90, padding: 8 }}
              />
              <button className="btn secondary" disabled={busy} onClick={addCut}>
                Add cut
              </button>
            </div>
            <div className="row" style={{ marginTop: 14 }}>
              <label>
                Caption style{" "}
                <select
                  value={style}
                  onChange={(event) => setStyle(event.target.value)}
                >
                  <option value="clean">Clean</option>
                  <option value="bold">Bold</option>
                  <option value="boxed">Boxed</option>
                </select>
              </label>
              <button className="btn" disabled={busy || processing} onClick={rerender}>
                {busy ? "Working…" : "Re-render"}
              </button>
              <Link className="btn secondary" href="/app/review">
                Open review queue
              </Link>
            </div>
            {error && <p style={{ color: "var(--danger)" }}>{error}</p>}
          </div>

          <div className="card">
            <strong>Transcript</strong>
            <p className="muted">{data.transcript.text || "No transcript yet."}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
