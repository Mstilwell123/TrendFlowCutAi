"use client";

import { useEffect, useState } from "react";

type Snapshot = {
  status: "still_learning" | "ready";
  headline: string;
  postsWithMetrics: number;
  posts: {
    id: string;
    title: string;
    platform: string;
    display: Record<string, string>;
    vsBaseline: string | null;
  }[];
  generalTips: { label: string; text: string }[];
  recap: { summary: string; source: string } | null;
  suggestions: { id: string; text: string }[];
};

const PLATFORMS = ["tiktok", "youtube", "instagram", "facebook", "linkedin", "x"];

export default function DnaPage() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [form, setForm] = useState({
    platform: "tiktok",
    title: "",
    hook: "",
    views: "",
    likes: "",
    comments: "",
    shares: "",
    saves: "",
    linkClicks: "",
  });
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    fetch("/api/dna")
      .then((response) => response.json())
      .then(setData)
      .catch(() => setError("Could not load DNA"));

  useEffect(() => {
    load();
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const response = await fetch("/api/dna", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const payload = await response.json();
    if (!response.ok) {
      setError(payload.error || "Could not save");
      return;
    }
    setData(payload);
    setForm((current) => ({ ...current, title: "", hook: "", views: "", likes: "", comments: "", shares: "", saves: "", linkClicks: "" }));
  }

  if (!data) return <p className="muted">{error || "Loading DNA…"}</p>;

  return (
    <div>
      <h1>DNA</h1>
      <p className="lede">
        DNA learns only from results you log. Missing numbers stay n/a. Nothing
        here is a made-up view or sale.
      </p>

      <section className="card" data-testid="dna-status">
        <h2 className="display">{data.headline}</h2>
        <p className="muted">
          {data.postsWithMetrics} posted video{data.postsWithMetrics === 1 ? "" : "s"} with
          metrics. DNA starts comparing after 3.
        </p>
        {data.status === "still_learning" ? (
          <div>
            <strong>General tips</strong>
            {data.generalTips.map((tip) => (
              <p key={tip.text}>
                <span className="status-pill off">{tip.label}</span> {tip.text}
              </p>
            ))}
          </div>
        ) : (
          <div>
            <strong>Weekly recap</strong>
            <p>{data.recap?.summary}</p>
            <p className="muted">
              Source: {data.recap?.source === "grok-bot" ? "Grok Bot" : "Deterministic fallback"}
            </p>
            {data.suggestions.map((suggestion) => (
              <p key={suggestion.id}>Try next: {suggestion.text}</p>
            ))}
          </div>
        )}
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <h2 className="display">Log a real result</h2>
        <form className="dna-form" onSubmit={submit}>
          <label className="field">
            Platform
            <select
              value={form.platform}
              onChange={(event) => setForm((current) => ({ ...current, platform: event.target.value }))}
            >
              {PLATFORMS.map((platform) => (
                <option key={platform} value={platform}>
                  {platform}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Video title
            <input
              value={form.title}
              onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
            />
          </label>
          <label className="field">
            Opening hook
            <input
              value={form.hook}
              onChange={(event) => setForm((current) => ({ ...current, hook: event.target.value }))}
            />
          </label>
          {(["views", "likes", "comments", "shares", "saves", "linkClicks"] as const).map((key) => (
            <label className="field" key={key}>
              {key === "linkClicks" ? "Link clicks" : key[0].toUpperCase() + key.slice(1)}
              <input
                inputMode="numeric"
                placeholder="Leave blank if the platform did not report it"
                value={form[key]}
                onChange={(event) =>
                  setForm((current) => ({ ...current, [key]: event.target.value }))
                }
              />
            </label>
          ))}
          <button className="btn" type="submit">
            Save result
          </button>
        </form>
      </section>

      <section className="card" style={{ marginTop: 16 }}>
        <h2 className="display">Logged posts</h2>
        {data.posts.length === 0 ? <p className="muted">No results logged yet.</p> : null}
        {data.posts.map((post) => (
          <article key={post.id} style={{ marginBottom: 12 }}>
            <strong>
              {post.title} · {post.platform}
            </strong>
            <p>
              Views {post.display.views} · Likes {post.display.likes} · Comments{" "}
              {post.display.comments} · Shares {post.display.shares} · Saves{" "}
              {post.display.saves} · Link clicks {post.display.linkClicks}
            </p>
            {post.vsBaseline ? <p className="muted">{post.vsBaseline}</p> : null}
          </article>
        ))}
      </section>
    </div>
  );
}
