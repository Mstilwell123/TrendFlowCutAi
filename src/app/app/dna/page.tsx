"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PLACES, api, errorText } from "@/lib/client/batch";
import type { DnaSnapshot } from "@/lib/dna/types";

const NUMBERS = [
  { key: "views", label: "How many people watched?" },
  { key: "likes", label: "Likes" },
  { key: "comments", label: "Comments" },
  { key: "shares", label: "Shares" },
  { key: "saves", label: "Saves" },
  { key: "linkClicks", label: "Taps on your link" },
] as const;

const EMPTY = {
  platform: "tiktok",
  title: "",
  hook: "",
  views: "",
  likes: "",
  comments: "",
  shares: "",
  saves: "",
  linkClicks: "",
};

const placeName = (id: string) => PLACES.find((place) => place.id === id)?.name ?? id;
const said = (value: string) => (value === "n/a" ? "Didn’t say" : value);

export default function ResultsPage() {
  const [data, setData] = useState<DnaSnapshot | null>(null);
  const [form, setForm] = useState(EMPTY);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<DnaSnapshot>("/api/dna")
      .then(setData)
      .catch((failure) => setError(errorText(failure)));
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      setData(await api<DnaSnapshot>("/api/dna", "POST", form));
      setForm({ ...EMPTY, platform: form.platform });
      setAdding(false);
      window.scrollTo(0, 0);
    } catch (failure) {
      setError(errorText(failure));
    }
  }

  if (!data) {
    return (
      <div className="backdrop screen">
        <p role="status">{error || "Looking at your videos…"}</p>
      </div>
    );
  }

  const ready = data.status === "ready";
  // Only compare a video with the usual for the same place, and only when both numbers exist.
  const best = data.posts
    .flatMap((post) => {
      const usual = data.baselines[post.platform]?.views;
      const views = post.metrics.views;
      return views && usual ? [{ post, views, usual }] : [];
    })
    .sort((a, b) => b.views / b.usual - a.views / a.usual)[0];
  const stood = ready && best && best.views >= best.usual * 1.2;
  const more = Math.max(0, 3 - data.postsWithMetrics);
  const tip = ready ? data.suggestions[0]?.text : data.generalTips[0]?.text;

  return (
    <div className="screen">
      <div className="backdrop" data-testid="dna-status">
        <h1 className="big-title">
          {stood
            ? `“${best.post.title || "Your video"}” did really well!`
            : ready
              ? "Here’s how your videos did."
              : "We’re still learning about you."}
        </h1>
        <p>
          {stood
            ? `More people watched it than usual on ${placeName(best.post.platform)}.`
            : ready
              ? "No single video stood out yet."
              : `Add the numbers from ${more} more video${more === 1 ? "" : "s"} and we’ll tell you what works.`}
        </p>
        {stood ? (
          <div className="compare">
            {[
              { name: best.post.title || "Your video", count: best.views, usual: false },
              { name: "Your usual", count: best.usual, usual: true },
            ].map((row) => (
              <div key={row.name}>
                <div className="row-top">
                  <span>{row.name}</span>
                  <strong>
                    {Math.round(row.count).toLocaleString("en-US")}
                    {row.usual ? "" : " watched"}
                  </strong>
                </div>
                <div className="track">
                  <div
                    className={`fill${row.usual ? " usual" : ""}`}
                    style={{ width: `${(row.count / best.views) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      <div className="sheet">
        {error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : null}

        {adding ? (
          <form className="choices" style={{ gap: 14 }} onSubmit={submit}>
            <h2>Add your numbers</h2>
            <p className="quiet">
              Open the app you posted on and copy what it says. Leave a box empty if it doesn’t say.
            </p>
            <label className="field">
              Where did you post it?
              <select
                value={form.platform}
                onChange={(event) => setForm({ ...form, platform: event.target.value })}
              >
                {PLACES.map((place) => (
                  <option key={place.id} value={place.id}>
                    {place.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              What do you call this video?
              <input
                required
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
              />
            </label>
            <label className="field">
              What did you say first?
              <input
                value={form.hook}
                onChange={(event) => setForm({ ...form, hook: event.target.value })}
              />
            </label>
            {NUMBERS.map(({ key, label }) => (
              <label className="field" key={key}>
                {label}
                <input
                  inputMode="numeric"
                  value={form[key]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                />
              </label>
            ))}
            <button className="main-button" type="submit">
              Save
            </button>
            <button className="soft-button" type="button" onClick={() => setAdding(false)}>
              Never mind
            </button>
          </form>
        ) : (
          <>
            {tip ? (
              <>
                <p className="quiet">
                  {ready ? "Try this next time" : "A tip that helps most people"}
                </p>
                <h2 style={{ margin: 0, fontSize: 26 }}>{tip}</h2>
              </>
            ) : null}
            {ready && data.recap ? (
              <p className="quiet" data-testid="recap">
                {data.recap.summary}
              </p>
            ) : null}
            {ready && tip ? (
              <p className="small-note">We’ll remind you of this when you make your next video.</p>
            ) : null}
            <button className="main-button" type="button" onClick={() => setAdding(true)}>
              Add my numbers
            </button>
            {data.posts.length > 0 ? (
              <button
                className="soft-button"
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
              >
                {open ? "Hide my videos" : "See all my videos"}
              </button>
            ) : (
              <Link className="soft-button" href="/app">
                Make a video
              </Link>
            )}
            {open
              ? data.posts.map((post) => (
                  <section key={post.id} data-testid="post-numbers">
                    <h2>{post.title || "A video"}</h2>
                    <p className="small-note">{placeName(post.platform)}</p>
                    {NUMBERS.map(({ key, label }) => (
                      <div className="status-row" key={key}>
                        <span>{key === "views" ? "Watched" : label}</span>
                        <strong>{said(post.display[key])}</strong>
                      </div>
                    ))}
                  </section>
                ))
              : null}
            <p className="small-note">
              These are only the numbers you typed in. We never guess one.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
