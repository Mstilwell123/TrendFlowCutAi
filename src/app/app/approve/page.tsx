"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type Draft = {
  platform: string;
  title: string;
  body: string;
  source: string;
};

type Version = {
  id: string;
  version_index: number;
  label: string;
  opening: string;
  ending: string;
  approved: boolean;
  media: string;
  drafts: Draft[];
};

type BatchPayload = {
  batch: {
    id: string;
    product: string;
    price: string;
    action: string;
    status: string;
  };
  videos: {
    id: string;
    title: string;
    status: string;
    error: string | null;
    versions: Version[];
  }[];
};

function ApproveInner() {
  const params = useSearchParams();
  const batchId = params.get("batch");
  const [data, setData] = useState<BatchPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [offer, setOffer] = useState({ product: "", price: "", action: "" });

  const load = async (id: string) => {
    const response = await fetch(`/api/batches/${id}`);
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Could not load this batch");
      return;
    }
    setData(payload);
    setOffer({
      product: payload.batch.product,
      price: payload.batch.price,
      action: payload.batch.action,
    });
  };

  useEffect(() => {
    const start = async () => {
      let id = batchId;
      if (!id) {
        const latest = await fetch("/api/batches").then((response) => response.json());
        id = latest.batch?.id || null;
      }
      if (!id) {
        setError("No batch yet. Start on Talk.");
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

  async function approve(versionId: string) {
    const response = await fetch(`/api/versions/${versionId}/approve`, {
      method: "POST",
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error || "Could not approve");
      return;
    }
    setMessage("Approved this exact video and its captions.");
    if (data) await load(data.batch.id);
  }

  async function saveOffer() {
    if (!data) return;
    const response = await fetch(`/api/batches/${data.batch.id}/offer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(offer),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error || "Could not save");
      return;
    }
    setMessage("Saved. Any earlier approval was removed.");
    await load(data.batch.id);
  }

  if (!data) {
    return <p className="muted">{error || "Loading your videos…"}</p>;
  }

  const ready = data.videos.every((video) => video.versions.length === 3);

  return (
    <div className="seller">
      <p className="seller-kicker">Step 2 of 3</p>
      <h1>Approve</h1>
      <p className="lede">
        Check each video and its posts. Approval covers that exact video and
        those captions. A later edit removes the approval.
      </p>

      <div className="seller-card">
        <label>
          What you sell
          <input
            value={offer.product}
            onChange={(event) =>
              setOffer((current) => ({ ...current, product: event.target.value }))
            }
          />
        </label>
        <label>
          Price
          <input
            value={offer.price}
            onChange={(event) =>
              setOffer((current) => ({ ...current, price: event.target.value }))
            }
          />
        </label>
        <label>
          What buyers should do
          <input
            value={offer.action}
            onChange={(event) =>
              setOffer((current) => ({ ...current, action: event.target.value }))
            }
          />
        </label>
        <button className="seller-btn secondary" type="button" onClick={saveOffer}>
          Save these answers
        </button>
      </div>

      {!ready && (
        <div className="seller-card">
          <strong>Still working</strong>
          <p>Your videos are being cut and written. This page updates by itself.</p>
          {data.videos.map((video) => (
            <p key={video.id}>
              {video.title}: {video.status}
              {video.error ? ` · ${video.error}` : ""}
            </p>
          ))}
        </div>
      )}

      {data.videos.map((video) => (
        <section key={video.id} className="seller-card">
          <h2>{video.title}</h2>
          <div className="version-grid">
            {video.versions.map((version) => (
              <article key={version.id} className="version-card">
                <strong>{version.label}</strong>
                <p className="muted">Opens: {version.opening}</p>
                <p className="muted">Ends: {version.ending}</p>
                <video src={version.media} controls playsInline />
                <details>
                  <summary>Posts for six platforms</summary>
                  {version.drafts.map((draft) => (
                    <div key={draft.platform} className="draft-block">
                      <strong>{draft.platform}</strong>
                      <span className="muted">
                        {draft.source === "grok-bot"
                          ? "Grok Bot"
                          : "Template fallback"}
                      </span>
                      {draft.title ? <p>{draft.title}</p> : null}
                      <p>{draft.body}</p>
                    </div>
                  ))}
                </details>
                <button
                  className="seller-btn"
                  type="button"
                  onClick={() => approve(version.id)}
                >
                  {version.approved ? "Approved" : "Approve this video"}
                </button>
                <Link href={`/app/editor/${video.id}`} className="seller-link">
                  Open the editor
                </Link>
              </article>
            ))}
          </div>
        </section>
      ))}

      {message && <p>{message}</p>}
      <div className="seller-sticky">
        <Link className="seller-btn" href={`/app/send?batch=${data.batch.id}`}>
          Go to Send
        </Link>
      </div>
    </div>
  );
}

export default function ApprovePage() {
  return (
    <Suspense fallback={<p className="muted">Loading…</p>}>
      <ApproveInner />
    </Suspense>
  );
}
