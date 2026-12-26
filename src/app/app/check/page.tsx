"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ContactSheet } from "@/components/ContactSheet";
import { LiveCutEditor, type LiveSegment } from "@/components/LiveCutEditor";
import { MotionTitlePicker, MotionTitlePreview } from "@/components/MotionTitlePreview";
import { PrivacyGuard } from "@/components/PrivacyGuard";
import { StepNav } from "@/components/StepNav";
import type { ContactSheetMeta } from "@/lib/edit/contactSheet";
import { EXPORT_QUALITIES, type ExportQuality } from "@/lib/edit/cutFilter";
import type { MotionTitleId } from "@/lib/motion/titles";
import { privacyNeedsReview, type PrivacyScanResult } from "@/lib/privacy/scan";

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
  sourceMedia: string;
  demos: { start: number; end: number }[];
  segments: LiveSegment[];
  tokens: Token[];
  activeCutText: string;
  tightness: "relaxed" | "normal" | "tight";
  captionStyle: string;
  motionTitle: string;
  privacy: PrivacyScanResult;
  privacyAck: boolean;
  contactSheet: ContactSheetMeta;
  contactSheetMedia: string;
  versions: { id: string; label: string; media: string; opening: string }[];
};

type BatchPayload = {
  batch: { id: string; status: string; product: string; price: string; action: string };
  videos: VideoPayload[];
};

function CheckInner() {
  const params = useSearchParams();
  const [data, setData] = useState<BatchPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [quality, setQuality] = useState<ExportQuality>("1080p");
  const [queueNote, setQueueNote] = useState<string | null>(null);
  const batchId = params.get("batch");

  const load = async (id: string) => {
    const response = await fetch(`/api/batches/${id}`);
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Could not load this cut");
      return;
    }
    setData(payload);
    setActiveId((current) => current || payload.videos?.[0]?.id || null);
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
      const unfinished = data?.videos.some(
        (item) =>
          item.versions.length < 3 ||
          !item.privacy.scannedAt ||
          item.contactSheet.status === "loading",
      );
      if (id && (unfinished || !data)) load(id);
    }, 2500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batchId]);

  const video = data?.videos.find((item) => item.id === activeId) || data?.videos[0];

  useEffect(() => {
    if (!video || !data) return;
    const needsScan = Boolean(video.duration) && !video.privacy.scannedAt;
    const needsSheet =
      Boolean(video.sourceMedia) && video.contactSheet.status === "loading";
    if (!needsScan && !needsSheet) return;
    const run = async () => {
      if (needsScan) {
        await fetch(`/api/videos/${video.id}/privacy?rescan=1`);
      }
      if (needsSheet) {
        await fetch(`/api/videos/${video.id}/contact-sheet?meta=1`);
      }
      await load(data.batch.id);
    };
    void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video?.id, video?.privacy.scannedAt, video?.contactSheet.status, data?.batch.id]);
  const readyCount = data?.videos.filter((item) => item.versions.length === 3).length || 0;
  const total = data?.videos.length || 0;
  const editingIndex = Math.min(readyCount + (readyCount < total ? 1 : 0), Math.max(total, 1));
  const privacyBlock =
    video && privacyNeedsReview(video.privacy, video.privacyAck)
      ? !video.privacy.scannedAt
        ? "Privacy scan is still running."
        : video.privacy.status === "error"
          ? "Privacy scan hit an error. Review it before export."
          : "Sensitive info was flagged. Review, redact, or acknowledge it before export."
      : null;

  const queueLabel = useMemo(() => {
    if (!data) return "";
    if (readyCount >= total && total > 0) return `Edited ${total} of ${total}`;
    return `Editing ${editingIndex} of ${total}`;
  }, [data, editingIndex, readyCount, total]);

  async function saveLook(patch: { captionStyle?: string; motionTitle?: string }) {
    if (!video || !data) return;
    setBusy(true);
    await fetch(`/api/videos/${video.id}/look`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    await load(data.batch.id);
    setBusy(false);
  }

  async function privacyAction(action: "ack" | "redact" | "rescan") {
    if (!video || !data) return;
    setBusy(true);
    await fetch(`/api/videos/${video.id}/privacy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    await load(data.batch.id);
    setBusy(false);
  }

  async function exportBatch() {
    if (!data) return;
    if (privacyBlock) {
      setQueueNote(privacyBlock);
      return;
    }
    setBusy(true);
    setQueueNote(`Editing 1 of ${data.videos.length}`);
    const response = await fetch(`/api/batches/${data.batch.id}/export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quality }),
    });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) {
      setQueueNote(payload.error || "Batch export failed");
      return;
    }
    setQueueNote(`Exported ${payload.total} video${payload.total === 1 ? "" : "s"} at ${payload.quality}.`);
    await load(data.batch.id);
  }

  if (!data || !video) {
    return <p className="muted">{error || "Loading the cut…"}</p>;
  }

  return (
    <div>
      <StepNav current={2} batchId={data.batch.id} />
      <p className="muted" data-testid="batch-queue">
        {queueLabel}
      </p>
      <div className="chip-row" style={{ marginBottom: 16 }}>
        {data.videos.map((item, index) => (
          <button
            key={item.id}
            className={`chip ${item.id === video.id ? "active" : ""}`}
            type="button"
            onClick={() => setActiveId(item.id)}
          >
            {index + 1}. {item.title}
          </button>
        ))}
      </div>
      {video.versions.length < 3 ? (
        <div className="card">
          <strong>{queueLabel}</strong>
          <p>
            {video.title}: {video.status}
            {video.error ? ` · ${video.error}` : ""}
          </p>
        </div>
      ) : null}

      {video.sourceMedia && video.duration > 0 ? (
        <LiveCutEditor
          videoId={video.id}
          sourceMedia={video.sourceMedia}
          duration={video.duration}
          segments={video.segments}
          tokens={video.tokens}
          activeCutText={video.activeCutText}
          tightness={video.tightness}
          demos={video.demos}
          busy={busy}
          onBusy={setBusy}
          overlay={
            <MotionTitlePreview
              preset={video.motionTitle}
              hook={(video.activeCutText || video.title).split(/[.!?]/)[0] || video.title}
              product={data.batch.product}
              price={data.batch.price}
              action={data.batch.action}
            />
          }
          exportBlocked={privacyBlock}
          captionStyle={video.captionStyle}
          motionTitle={video.motionTitle}
          onReload={async () => {
            await load(data.batch.id);
          }}
        />
      ) : (
        <p className="muted">Waiting for the source video.</p>
      )}

      <div className="upgrade-grid" style={{ marginTop: 16 }}>
        <PrivacyGuard
          scan={video.privacy}
          acknowledged={video.privacyAck}
          busy={busy}
          onAck={() => void privacyAction("ack")}
          onRedact={() => void privacyAction("redact")}
          onRescan={() => void privacyAction("rescan")}
        />
        <ContactSheet
          sheet={video.contactSheet}
          imageSrc={`${video.contactSheetMedia}?t=${video.contactSheet.frames.length}`}
        />
        <MotionTitlePicker
          captionStyle={video.captionStyle}
          motionTitle={video.motionTitle}
          busy={busy}
          onCaptionStyle={(style) => void saveLook({ captionStyle: style })}
          onMotionTitle={(preset: MotionTitleId) => void saveLook({ motionTitle: preset })}
        />
      </div>

      {video.versions.length > 0 ? (
        <div className="card" style={{ marginTop: 16 }}>
          <strong>Three versions</strong>
          {video.versions.map((version) => (
            <p key={version.id}>
              {version.label}: {version.opening}
            </p>
          ))}
        </div>
      ) : null}

      <div className="card" style={{ marginTop: 16 }}>
        <strong>Batch export queue</strong>
        <label className="field">
          Quality for all videos
          <select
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
        <button className="btn" type="button" disabled={busy || Boolean(privacyBlock)} onClick={exportBatch}>
          Export all {total} video{total === 1 ? "" : "s"}
        </button>
        {privacyBlock ? <p className="seller-error">{privacyBlock}</p> : null}
        {queueNote ? <p className="muted">{queueNote}</p> : null}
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
