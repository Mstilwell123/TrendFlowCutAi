"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const PLATFORMS = [
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["linkedin", "LinkedIn"],
  ["x", "X"],
] as const;

type SendRow = {
  platform: string;
  status: string;
  detail: string | null;
};

type BatchPayload = {
  batch: { id: string; product: string };
  sending: { label: string; mode: string };
  videos: {
    id: string;
    title: string;
    versions: {
      id: string;
      label: string;
      approved: boolean;
      sends: SendRow[];
    }[];
  }[];
};

function SendInner() {
  const params = useSearchParams();
  const [data, setData] = useState<BatchPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = async () => {
    let id = params.get("batch");
    if (!id) {
      const latest = await fetch("/api/batches").then((response) => response.json());
      id = latest.batch?.id || null;
    }
    if (!id) {
      setError("No batch yet. Start on Talk.");
      return;
    }
    const response = await fetch(`/api/batches/${id}`);
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Could not load Send");
      return;
    }
    setData(payload);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  async function send(retryPlatform?: string) {
    if (!data || busy) return;
    setBusy(true);
    setMessage(null);
    const response = await fetch(`/api/batches/${data.batch.id}/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(retryPlatform ? { retryPlatform } : {}),
    });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) {
      setMessage(payload.error || "Send did not run");
      return;
    }
    setMessage(payload.sending?.label || "Dry-run recorded. Nothing was posted.");
    await load();
  }

  if (!data) return <p className="muted">{error || "Loading Send…"}</p>;

  const approved = data.videos.flatMap((video) =>
    video.versions.filter((version) => version.approved),
  );

  return (
    <div className="seller">
      <p className="seller-kicker">Step 3 of 3</p>
      <h1>Send</h1>
      <p className="lede">
        One Send covers TikTok, YouTube, Instagram, Facebook, LinkedIn, and X.
        Sending stays off until it is turned on. Until then, download the kit
        and post it yourself.
      </p>

      <div className="seller-card dry-run">
        <strong>{data.sending.label}</strong>
        <p>Nothing goes to a real account from this screen while sending is off.</p>
      </div>

      <div className="platform-list">
        {PLATFORMS.map(([key, label]) => {
          const rows = approved.flatMap((version) =>
            version.sends.filter((send) => send.platform === key),
          );
          const latest = rows[rows.length - 1];
          return (
            <div className="seller-card platform-row" key={key}>
              <strong>{label}</strong>
              <span>
                {latest
                  ? latest.status === "dry_run"
                    ? "Dry-run recorded"
                    : latest.status
                  : "Not sent"}
              </span>
              {latest?.status === "failed" && (
                <button
                  className="seller-btn secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => send(key)}
                >
                  Retry {label}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {approved.length === 0 && (
        <p>Approve a video before Send.</p>
      )}

      {data.videos.map((video) => (
        <div className="seller-card" key={video.id}>
          <strong>{video.title}</strong>
          {video.versions
            .filter((version) => version.approved)
            .map((version) => (
              <p key={version.id}>
                {version.label} is approved.{" "}
                <Link href={`/app/publish/${video.id}`}>Download kit</Link>
              </p>
            ))}
        </div>
      ))}

      {message && <p>{message}</p>}

      <div className="seller-sticky">
        <button
          className="seller-btn"
          type="button"
          disabled={busy || approved.length === 0}
          onClick={() => send()}
        >
          {busy ? "Sending…" : "Send"}
        </button>
      </div>
    </div>
  );
}

export default function SendPage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <SendInner />
    </Suspense>
  );
}
