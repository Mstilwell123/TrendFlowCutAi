"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { StepNav } from "@/components/StepNav";

const PLATFORMS = [
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["instagram", "Instagram"],
  ["facebook", "Facebook"],
  ["linkedin", "LinkedIn"],
  ["x", "X"],
] as const;

const CTAS = ["Tap a link", "Comment a word", "Call", "Message"] as const;

type Draft = { platform: string; title: string; body: string; source: string };
type Version = {
  id: string;
  label: string;
  approved: boolean;
  drafts: Draft[];
};
type BatchPayload = {
  batch: { id: string; product: string; price: string; action: string };
  sending: { label: string };
  videos: { id: string; title: string; versions: Version[] }[];
};

function SendInner() {
  const params = useSearchParams();
  const [data, setData] = useState<BatchPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number][0]>("tiktok");
  const [offer, setOffer] = useState({ product: "", price: "", action: "Comment a word" });
  const [commentWord, setCommentWord] = useState("BAND");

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
    setOffer({
      product: payload.batch.product,
      price: payload.batch.price,
      action: payload.batch.action,
    });
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  async function approve(versionId: string) {
    const response = await fetch(`/api/versions/${versionId}/approve`, { method: "POST" });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error || "Could not approve");
      return;
    }
    setMessage("Approved this exact video and its captions.");
    await load();
  }

  async function approveAll() {
    if (!data) return;
    for (const video of data.videos) {
      const version = video.versions[0];
      if (version && !version.approved) await approve(version.id);
    }
  }

  async function saveOffer() {
    if (!data) return;
    const action =
      offer.action === "Comment a word" ? `Comment ${commentWord}` : offer.action;
    const response = await fetch(`/api/batches/${data.batch.id}/offer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...offer, action }),
    });
    const payload = await response.json();
    if (!response.ok) {
      setMessage(payload.error || "Could not save");
      return;
    }
    setMessage("Saved. Captions were rewritten from your words.");
    await load();
  }

  async function writeWithGrok() {
    await saveOffer();
  }

  async function send() {
    if (!data || busy) return;
    setBusy(true);
    const response = await fetch(`/api/batches/${data.batch.id}/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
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

  const firstVersion = data.videos[0]?.versions[0];
  const draft = firstVersion?.drafts.find((item) => item.platform === platform);

  return (
    <div>
      <StepNav current={3} batchId={data.batch.id} />
      <h1>Check it, then send it</h1>
      <p className="lede">Approve the videos you like. One tap sends them all.</p>

      <div className="approve-table">
        <div className="approve-toolbar">
          <strong>Videos</strong>
          <button className="chip" type="button" onClick={approveAll}>
            Approve all
          </button>
        </div>
        {data.videos.map((video) => {
          const version = video.versions[0];
          return (
            <article className="approve-card" key={video.id} data-testid="approve-card">
              <div>
                <strong>{video.title}</strong>
                <div className="muted">{version?.label || "Waiting for versions"}</div>
              </div>
              <div className="platform-checks">
                {PLATFORMS.map(([key, label]) => (
                  <button
                    key={key}
                    className={`platform-check ${version?.approved ? "on" : ""}`}
                    type="button"
                    aria-label={`Approve ${video.title} for ${label}`}
                    onClick={() => version && approve(version.id)}
                  >
                    <span>{label}</span>
                    <span className={`check-dot ${version?.approved ? "on" : ""}`}>
                      {version?.approved ? "✓" : ""}
                    </span>
                  </button>
                ))}
              </div>
              <button
                className="btn"
                type="button"
                data-testid="approve-button"
                disabled={!version}
                onClick={() => version && approve(version.id)}
              >
                {version?.approved ? "Approved" : "Approve"}
              </button>
            </article>
          );
        })}
      </div>

      <div className="send-layout" style={{ marginTop: 18 }}>
        <section className="card">
          <h2 className="display">{offer.product || "Your offer"}</h2>
          <label className="field">
            What are you selling?
            <input
              value={offer.product}
              onChange={(event) =>
                setOffer((current) => ({ ...current, product: event.target.value }))
              }
            />
          </label>
          <label className="field">
            Price
            <input
              value={offer.price}
              onChange={(event) =>
                setOffer((current) => ({ ...current, price: event.target.value }))
              }
            />
          </label>
          <p>What should people do?</p>
          <div className="chip-row">
            {CTAS.map((cta) => (
              <button
                key={cta}
                className={`chip ${offer.action.startsWith(cta.split(" ")[0]) || offer.action === cta ? "active" : ""}`}
                type="button"
                onClick={() => setOffer((current) => ({ ...current, action: cta }))}
              >
                {cta}
              </button>
            ))}
          </div>
          {offer.action === "Comment a word" || offer.action.startsWith("Comment ") ? (
            <label className="field">
              Word to comment
              <input
                value={commentWord}
                onChange={(event) => setCommentWord(event.target.value.toUpperCase())}
              />
            </label>
          ) : null}
          <button className="btn secondary" type="button" onClick={saveOffer}>
            Save offer
          </button>
        </section>

        <section className="card">
          <div className="chip-row" style={{ justifyContent: "space-between" }}>
            <strong>Posts</strong>
            <button className="btn" type="button" style={{ width: "auto", padding: "0 16px" }} onClick={writeWithGrok}>
              Write with Grok Bot
            </button>
          </div>
          <p className="muted">
            Drafts from your words. Grok Bot can rewrite them. Template fallback is
            labeled when no key is set.
          </p>
          <div className="platform-tabs">
            {PLATFORMS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={platform === key ? "active" : ""}
                onClick={() => setPlatform(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <p>{draft?.title}</p>
          <p>{draft?.body || "Captions appear after the cut is ready."}</p>
          <p className="muted">
            {draft
              ? draft.source === "grok-bot"
                ? "Written by Grok Bot"
                : "Template fallback"
              : ""}
          </p>
        </section>
      </div>

      <div className="card dry-run" style={{ marginTop: 16 }}>
        <strong>{data.sending.label}</strong>
        <p>Nothing goes to a real account from this screen while sending is off.</p>
      </div>

      {message ? <p>{message}</p> : null}
      <div className="page-actions">
        <button className="btn" type="button" disabled={busy} onClick={send}>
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
