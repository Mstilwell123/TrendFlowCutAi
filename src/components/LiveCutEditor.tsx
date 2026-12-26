"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  clampPlayhead,
  keptSeconds,
  moveBoundary,
  skipCutTime,
  splitAtPlayhead,
  toggleSegment,
  type PreviewMode,
} from "@/lib/edit/liveCut";
import { EXPORT_QUALITIES, type ExportQuality } from "@/lib/edit/cutFilter";

export type LiveSegment = {
  id: string;
  start: number;
  end: number;
  action: "keep" | "cut";
  reason?: "silence" | "filler" | "retake" | "manual";
  label?: string;
  restored: boolean;
};

type Token = {
  text: string;
  start: number;
  end: number;
  cut: boolean;
  cutId: string | null;
};

export function LiveCutEditor({
  videoId,
  sourceMedia,
  duration,
  segments,
  tokens,
  activeCutText,
  tightness,
  demos,
  busy,
  onBusy,
  onReload,
  overlay,
  exportBlocked,
  captionStyle,
  motionTitle,
}: {
  videoId: string;
  sourceMedia: string;
  duration: number;
  segments: LiveSegment[];
  tokens: Token[];
  activeCutText: string;
  tightness: "relaxed" | "normal" | "tight";
  demos: { start: number; end: number }[];
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onReload: () => Promise<void>;
  overlay?: ReactNode;
  exportBlocked?: string | null;
  captionStyle?: string;
  motionTitle?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<PreviewMode>("after");
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [draft, setDraft] = useState<LiveSegment[]>(segments);
  const [history, setHistory] = useState<LiveSegment[][]>([]);
  const [future, setFuture] = useState<LiveSegment[][]>([]);
  const [quality, setQuality] = useState<ExportQuality>("1080p");
  const [exportNote, setExportNote] = useState<string | null>(null);
  const dragRef = useRef<{ boundary: number } | null>(null);

  useEffect(() => {
    setDraft(segments);
  }, [segments]);

  const cutDuration = useMemo(() => keptSeconds(draft), [draft]);

  useEffect(() => {
    const node = videoRef.current;
    if (!node) return;
    const onTime = () => {
      const next = skipCutTime(node.currentTime, draft, mode);
      if (mode === "after" && next !== node.currentTime) {
        node.currentTime = next;
      }
      setPlayhead(node.currentTime);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    node.addEventListener("timeupdate", onTime);
    node.addEventListener("play", onPlay);
    node.addEventListener("pause", onPause);
    return () => {
      node.removeEventListener("timeupdate", onTime);
      node.removeEventListener("play", onPlay);
      node.removeEventListener("pause", onPause);
    };
  }, [draft, mode]);

  async function persist(next: LiveSegment[], recordHistory = true) {
    if (recordHistory) {
      setHistory((current) => [...current, draft]);
      setFuture([]);
    }
    setDraft(next);
    onBusy(true);
    await fetch(`/api/videos/${videoId}/segments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segments: next }),
    });
    await onReload();
    onBusy(false);
  }

  function seek(time: number) {
    const node = videoRef.current;
    const next = clampPlayhead(time, duration);
    if (node) node.currentTime = next;
    setPlayhead(next);
  }

  function timeFromEvent(clientX: number): number {
    const box = timelineRef.current?.getBoundingClientRect();
    if (!box || box.width === 0) return 0;
    return clampPlayhead(((clientX - box.left) / box.width) * duration, duration);
  }

  async function exportCurrent() {
    onBusy(true);
    setExportNote(`Exporting ${quality}…`);
    const response = await fetch(`/api/videos/${videoId}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quality, captionStyle, motionTitle }),
    });
    const payload = await response.json();
    onBusy(false);
    if (!response.ok) {
      setExportNote(payload.error || "Export failed");
      return;
    }
    setExportNote(`Exported ${quality} MP4 with no watermark.`);
    await onReload();
  }

  return (
    <div className="check-layout">
      <div>
        <div className="preview-phone">
          <video
            ref={videoRef}
            data-testid="live-video"
            src={sourceMedia}
            playsInline
            controls
          />
          {overlay}
        </div>
        <div className="chip-row preview-modes" style={{ marginTop: 12 }}>
          <button
            className={`chip ${mode === "before" ? "active" : ""}`}
            type="button"
            data-testid="mode-before"
            onClick={() => setMode("before")}
          >
            Raw (Before)
          </button>
          <button
            className={`chip ${mode === "after" ? "active" : ""}`}
            type="button"
            data-testid="mode-after"
            onClick={() => setMode("after")}
          >
            Cut Preview (After)
          </button>
        </div>
        <p className="display" data-testid="duration-compare" style={{ fontSize: 28, margin: "12px 0 0" }}>
          {duration.toFixed(1)}s → {cutDuration.toFixed(1)}s
        </p>
        <p className="muted">
          {mode === "after"
            ? "Cut Preview skips cut ranges live while the source video plays."
            : "Raw plays the original recording with no skips."}
        </p>
      </div>

      <div className="stack">
        <div
          ref={timelineRef}
          className="live-timeline"
          data-testid="live-timeline"
          onClick={(event) => seek(timeFromEvent(event.clientX))}
        >
          {draft.map((segment) => {
            const showing =
              segment.action === "keep" &&
              demos.some((demo) => segment.start < demo.end && segment.end > demo.start);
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
                onClick={(event) => {
                  event.stopPropagation();
                  void persist(toggleSegment(draft, segment.id));
                }}
              />
            );
          })}
          {draft.slice(1).map((segment, index) => (
            <button
              key={`handle-${segment.id}`}
              type="button"
              className="cut-handle"
              data-testid="cut-handle"
              aria-label={`Drag cut point ${index + 1}`}
              style={{ left: `${(segment.start / Math.max(duration, 0.01)) * 100}%` }}
              onPointerDown={(event) => {
                event.preventDefault();
                event.stopPropagation();
                dragRef.current = { boundary: index + 1 };
                (event.target as HTMLElement).setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!dragRef.current) return;
                const next = moveBoundary(draft, dragRef.current.boundary, timeFromEvent(event.clientX));
                setDraft(next);
              }}
              onPointerUp={(event) => {
                if (!dragRef.current) return;
                const next = moveBoundary(draft, dragRef.current.boundary, timeFromEvent(event.clientX));
                dragRef.current = null;
                void persist(next);
              }}
            />
          ))}
          <span
            className="playhead"
            data-testid="playhead"
            style={{ left: `${(playhead / Math.max(duration, 0.01)) * 100}%` }}
          />
        </div>
        <p className="muted">
          Drag a handle to move a cut point. Tap a segment to cut or restore it.
          Striped parts are cut. Teal is a protected Showing demo.
        </p>
        <div className="chip-row">
          <button
            className="chip"
            type="button"
            data-testid="split-playhead"
            disabled={busy}
            onClick={() => persist(splitAtPlayhead(draft, playhead))}
          >
            Split at playhead
          </button>
          <button
            className="chip"
            type="button"
            disabled={busy}
            onClick={() => {
              const node = videoRef.current;
              if (!node) return;
              if (playing) node.pause();
              else void node.play();
            }}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            className="chip"
            type="button"
            disabled={busy || history.length === 0}
            onClick={() => {
              const previous = history[history.length - 1];
              if (!previous) return;
              setFuture((current) => [draft, ...current]);
              setHistory((current) => current.slice(0, -1));
              void persist(previous, false);
            }}
          >
            Undo
          </button>
          <button
            className="chip"
            type="button"
            disabled={busy || future.length === 0}
            onClick={() => {
              const next = future[0];
              if (!next) return;
              setHistory((current) => [...current, draft]);
              setFuture((current) => current.slice(1));
              void persist(next, false);
            }}
          >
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
                className={tightness === value ? "active" : ""}
                disabled={busy}
                onClick={async () => {
                  onBusy(true);
                  await fetch(`/api/videos/${videoId}/tightness`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ tightness: value }),
                  });
                  await onReload();
                  onBusy(false);
                }}
              >
                {value[0].toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>
          <p className="muted">Tap a word to cut it. Tap a crossed-out word to put it back.</p>
          <div className="token-row" data-testid="cut-transcript">
            {tokens.map((token, index) => (
              <button
                key={`${token.start}-${index}`}
                type="button"
                className={token.cut ? "cut" : ""}
                data-cut={token.cut ? "true" : "false"}
                onClick={async () => {
                  if (token.cut && token.cutId) {
                    const target = draft.find((segment) => segment.id === token.cutId);
                    if (target) void persist(toggleSegment(draft, target.id));
                    return;
                  }
                  onBusy(true);
                  await fetch(`/api/videos/${videoId}/segments`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      addCut: {
                        start: token.start,
                        end: token.end,
                        label: `Cut "${token.text}"`,
                      },
                    }),
                  });
                  await onReload();
                  onBusy(false);
                }}
              >
                {token.text}
              </button>
            ))}
          </div>
          <p data-testid="active-cut-text">
            <strong>Active cut:</strong> {activeCutText || "Waiting for the transcript."}
          </p>
        </div>

        <div className="card">
          <strong>Export this cut</strong>
          <label className="field">
            Quality
            <select
              data-testid="export-quality"
              value={quality}
              onChange={(event) => setQuality(event.target.value as ExportQuality)}
            >
              {EXPORT_QUALITIES.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn"
            type="button"
            disabled={busy || Boolean(exportBlocked)}
            onClick={exportCurrent}
          >
            Export MP4
          </button>
          {exportBlocked ? <p className="seller-error">{exportBlocked}</p> : null}
          <a className="btn secondary" href={`/api/videos/${videoId}/media?kind=output`} download>
            Download edited video
          </a>
          {exportNote ? <p className="muted">{exportNote}</p> : null}
        </div>
      </div>
    </div>
  );
}
