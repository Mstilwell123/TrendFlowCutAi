"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { StepNav } from "@/components/StepNav";

type Segment = {
  id: string;
  start: number;
  end: number;
  action: "keep" | "cut";
  reason?: string;
  label?: string;
};

type Token = {
  text: string;
  start: number;
  end: number;
  cut: boolean;
  cutId: string | null;
};

type VideoPayload = {
  id: string;
  title: string;
  status: string;
  error: string | null;
  duration: number;
  outputDuration: number;
  media: string;
  demos: { start: number; end: number }[];
  segments: Segment[];
  tokens: Token[];
  activeCutText: string;
  tightness: "relaxed" | "normal" | "tight";
  versions: { id: string; label: string; media: string; opening: string }[];
};

type BatchPayload = {
  batch: { id: string; status: string };
  videos: VideoPayload[];
};

function overlapsDemo(
  segment: Segment,
  demos: { start: number; end: number }[],
) {
  return demos.some((demo) => segment.start < demo.end && segment.end > demo.start);
}

function CheckInner() {
  const params = useSearchParams();
  const [data, setData] = useState<BatchPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<Segment[][]>([]);
  const [future, setFuture] = useState<Segment[][]>([]);
  const batchId = params.get("batch");

  const load = async (id: string) => {
    const response = await fetch(`/api/batches/${id}`);
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Could not load this cut");
      return;
    }
    setData(payload);
  };

  useEffect(() => {
    const start = async () => {
      let id = batchId;
      if (!id) {
        const latest = await fetch("/api/batches").then((response) => response.json());
        id = latest.batch?.id || null;
      }
      if (!id) {
        setError("No video yet. Start on Talk.");
        return;
      }
      await load(id);
    };
    start();
    const timer = setInterval(() => {
      const id = batchId || data?.batch.id;
      if (id) load(id);
    }, 2500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  const video = data?.videos[0];
  const duration = video?.duration || 0;
  const ready = Boolean(video && video.versions.length === 3);

  const cutSummary = useMemo(() => {
    if (!video) return "";
    const cuts = video.segments.filter((segment) => segment.action === "cut");
    const fillers = cuts.filter((segment) => segment.reason === "filler").length;
    const silences = cuts.filter((segment) => segment.reason === "silence").length;
    const retakes = cuts.filter((segment) => segment.reason === "retake").length;
    return `${silences} dead air · ${retakes} restart${retakes === 1 ? "" : "s"} · ${fillers} um/uh`;
  }, [video]);

  async function saveSegments(next: Segment[], recordHistory = true) {
    if (!video) return;
    if (recordHistory) {
      setHistory((current) => [...current, video.segments]);
      setFuture([]);
    }
    setBusy(true);
    await fetch(`/api/videos/${video.id}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segments: next }),
    });
    await fetch(`/api/videos/${video.id}/render`, { method: "POST" });
    if (data) await load(data.batch.id);
    setBusy(false);
  }

  async function restoreToken(token: Token) {
    if (!video || !token.cutId) return;
    setHistory((current) => [...current, video.segments]);
    setFuture([]);
    setBusy(true);
    await fetch(`/api/videos/${video.id}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restoreId: token.cutId }),
    });
    await fetch(`/api/videos/${video.id}/render`, { method: "POST" });
    if (data) await load(data.batch.id);
    setBusy(false);
  }

  async function cutToken(token: Token) {
    if (!video || token.cut) return;
    setHistory((current) => [...current, video.segments]);
    setFuture([]);
    setBusy(true);
    await fetch(`/api/videos/${video.id}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        addCut: { start: token.start, end: token.end, label: `Cut "${token.text}"` },
      }),
    });
    await fetch(`/api/videos/${video.id}/render`, { method: "POST" });
    if (data) await load(data.batch.id);
    setBusy(false);
  }

  async function setTightness(tightness: string) {
    if (!video) return;
    setBusy(true);
    await fetch(`/api/videos/${video.id}/tightness`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tightness }),
    });
    if (data) await load(data.batch.id);
    setBusy(false);
  }

  if (!data || !video) {
    return <p className="muted">{error || "Loading the cut…"}</p>;
  }

  return (
    <div>
      <StepNav current={2} batchId={data.batch.id} />
      <div className="chip-row" style={{ marginBottom: 16 }}>
        <span className="chip active">{video.title}</span>
      </div>
      {!ready ? (
        <div className="card">
          <strong>Cutting your video</strong>
          <p>
            {video.title}: {video.status}
            {video.error ? ` · ${video.error}` : ""}
          </p>
        </div>
      ) : null}

      <div className="check-layout">
        <div className="preview-phone">
          {video.outputDuration ? (
            <video key={video.media + video.outputDuration} src={video.media} controls playsInline />
          ) : (
            <p className="muted" style={{ padding: 16 }}>
              Waiting for the first cut.
            </p>
          )}
        </div>

        <div className="stack">
          <p className="display" style={{ fontSize: 28, margin: 0 }}>
            {(video.duration || 0).toFixed(0)}s → {(video.outputDuration || 0).toFixed(0)}s
          </p>
          <p className="muted">{cutSummary}</p>
          <div className="striped-timeline" aria-label="Cut timeline">
            {video.segments.map((segment) => {
              const showing =
                segment.action === "keep" && overlapsDemo(segment, video.demos);
              const width = `${((segment.end - segment.start) / Math.max(duration, 0.01)) * 100}%`;
              return (
                <button
                  key={segment.id}
                  type="button"
                  title={segment.label || segment.action}
                  className={
                    showing ? "seg-showing" : segment.action === "cut" ? "seg-cut" : "seg-keep"
                  }
                  style={{ width }}
                  onClick={() => {
                    if (segment.action === "cut") {
                      restoreToken({
                        text: "",
                        start: segment.start,
                        end: segment.end,
                        cut: true,
                        cutId: segment.id,
                      });
                    }
                  }}
                />
              );
            })}
          </div>
          <p className="muted">
            Striped parts are already cut. Teal is a protected Showing demo. Tap a
            cut part to restore it.
          </p>
          <div className="row chip-row">
            <button className="chip" type="button" disabled={busy || history.length === 0} onClick={() => {
              const previous = history[history.length - 1];
              if (!previous) return;
              setFuture((current) => [video.segments, ...current]);
              setHistory((current) => current.slice(0, -1));
              void saveSegments(previous, false);
            }}>
              Undo
            </button>
            <button className="chip" type="button" disabled={busy || future.length === 0} onClick={() => {
              const next = future[0];
              if (!next) return;
              setHistory((current) => [...current, video.segments]);
              setFuture((current) => current.slice(1));
              void saveSegments(next, false);
            }}>
              Redo
            </button>
          </div>

          <div className="card">
            <strong>How tight should it be?</strong>
            <div className="tightness" style={{ marginTop: 10 }}>
              {(["relaxed", "normal", "tight"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  className={video.tightness === value ? "active" : ""}
                  disabled={busy}
                  onClick={() => setTightness(value)}
                >
                  {value[0].toUpperCase() + value.slice(1)}
                </button>
              ))}
            </div>
            <p className="muted">Tap a word to cut it. Tap a crossed-out word to put it back.</p>
            <div className="token-row" data-testid="cut-transcript">
              {video.tokens.map((token, index) => (
                <button
                  key={`${token.start}-${index}`}
                  type="button"
                  className={token.cut ? "cut" : ""}
                  data-cut={token.cut ? "true" : "false"}
                  onClick={() => (token.cut ? restoreToken(token) : cutToken(token))}
                >
                  {token.text}
                </button>
              ))}
            </div>
            <p data-testid="active-cut-text">
              <strong>Active cut:</strong> {video.activeCutText || "Waiting for the transcript."}
            </p>
          </div>

          {video.versions.length > 0 ? (
            <div className="card">
              <strong>Three versions</strong>
              {video.versions.map((version) => (
                <p key={version.id}>
                  {version.label}: {version.opening}
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      <div className="page-actions">
        <Link className="btn" href={`/app/send?batch=${data.batch.id}`}>
          Continue to Send
        </Link>
      </div>
    </div>
  );
}

export default function CheckPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <CheckInner />
    </Suspense>
  );
}
