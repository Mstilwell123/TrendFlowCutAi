"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Player } from "@/components/Player";
import { EmptyScreen, ScreenBar } from "@/components/ScreenBar";
import { Wave } from "@/components/Wave";
import {
  PLACES,
  api,
  chosenVersion,
  errorText,
  isWorking,
  loadBatch,
  type BatchPayload,
  type PlaceId,
} from "@/lib/client/batch";
import { privacyNeedsReview } from "@/lib/privacy/scan";

const placeName = (id: string) => PLACES.find((place) => place.id === id)?.name ?? id;

function SendInner() {
  const batchId = useSearchParams().get("batch");
  const [data, setData] = useState<BatchPayload | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [viewing, setViewing] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<{ title: string; body: string } | null>(null);
  const [place, setPlace] = useState<PlaceId>("tiktok");
  const [note, setNote] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const load = useCallback(async () => {
    const payload = await loadBatch(batchId);
    setData(payload);
    setMissing(!payload);
  }, [batchId]);

  useEffect(() => {
    load().catch((failure) => setError(errorText(failure)));
  }, [load]);

  if (missing) {
    return <EmptyScreen title="Nothing to send yet." text="Make a video first." />;
  }
  if (!data) {
    return error ? (
      <EmptyScreen title="We couldn’t open that." text={error} />
    ) : (
      <div className="backdrop screen">
        <p role="status">Opening your video…</p>
      </div>
    );
  }

  const items = data.videos.map((video, index) => ({
    video,
    version: chosenVersion(video),
    name: data.videos.length > 1 ? `Video ${index + 1}` : "Your video",
  }));
  type Item = (typeof items)[number];
  const answer = (item: Item) =>
    item.version?.approved ? "yes" : skipped.includes(item.video.id) ? "no" : null;
  const current =
    items.find((item) => item.video.id === viewing) ?? items.find((item) => answer(item) === null);
  const yes = items.filter((item) => answer(item) === "yes");
  const sent = items.flatMap((item) =>
    item.version?.approved
      ? item.version.sends.map((send) => ({ ...send, item, versionId: item.version!.id }))
      : [],
  );
  const checkLink = `/app/check?batch=${data.batch.id}`;

  async function act(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    let worked = true;
    try {
      await work();
    } catch (failure) {
      worked = false;
      setError(errorText(failure));
    }
    await load().catch((failure) => setError(errorText(failure)));
    setBusy(false);
    return worked;
  }

  function closeEditor() {
    setEditing(null);
    setPlace("tiktok");
  }

  function lookAt(id: string | null) {
    setViewing(id);
    setShowAll(false);
    setNote(null);
    closeEditor();
    window.scrollTo(0, 0);
  }

  if (sent.length > 0 && !viewing) {
    const failed = sent.filter((row) => row.status === "failed" || row.status === "pending");
    const live = sent.some((row) => row.status === "sent");
    const practice = sent.some((row) => row.status === "dry_run");
    return (
      <div className="screen">
        <div className="backdrop">
          <h1 className="big-title">{live ? "Handed over!" : practice ? "Practice run done!" : "Nothing went out."}</h1>
          <p>
            {live
              ? "Our posting helper has your video. Check each app to see it go up."
              : practice
                ? "Nothing was posted. Posting for you is still switched off. Save your video below and post it yourself."
                : "See what happened below, then try again."}
          </p>
          <div style={{ marginTop: 16 }}>
            <Wave bars={40} />
          </div>
        </div>
        <div className="sheet">
          {error ? (
            <p className="notice" role="alert">
              {error}
            </p>
          ) : null}
          {failed.map((row) => (
            <div className="notice" key={`${row.versionId}-${row.platform}`}>
              <h2>
                {placeName(row.platform)} didn’t get {row.item.name.toLowerCase()}
              </h2>
              <p>{row.status === "pending" ? "We’re not sure it arrived. Check the app before you post it again." : row.detail}</p>
              {row.status === "failed" ? (
                <button
                  className="soft-button"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    act(() =>
                      api(`/api/batches/${data.batch.id}/send`, "POST", {
                        retryPlatform: row.platform,
                        versionId: row.versionId,
                      }),
                    )
                  }
                >
                  Try {placeName(row.platform)} again
                </button>
              ) : null}
            </div>
          ))}
          {yes.map((item) => (
            <section key={item.video.id} className="choices">
              <h2>{item.name}</h2>
              <a
                className={yes.length === 1 ? "main-button" : "soft-button"}
                href={`/api/videos/${item.video.id}/kit?part=video`}
              >
                Save {item.name === "Your video" ? "my video" : item.name.toLowerCase()}
              </a>
              <div>
                {PLACES.map(({ id, name }) => {
                  const row = item.version?.sends.find((send) => send.platform === id);
                  const words = item.version?.drafts.find((draft) => draft.platform === id);
                  const key = `${item.video.id}-${id}`;
                  return (
                    <div className="status-row" key={id}>
                      <span>
                        <strong>{name}</strong>
                        <small>
                          {row?.status === "sent"
                            ? "Handed over"
                            : row?.status === "dry_run"
                              ? "Practice only. Not posted."
                              : "Not posted"}
                        </small>
                      </span>
                      {words ? (
                        <button
                          className="outline-button"
                          type="button"
                          aria-label={`Copy the words for ${name}`}
                          onClick={async () => {
                            const text = [words.title, words.body].filter(Boolean).join("\n\n");
                            try {
                              await navigator.clipboard.writeText(text);
                              setCopied(key);
                            } catch {
                              setError("Your phone wouldn’t copy that. Tap “Look again” below, then press and hold the words.");
                            }
                          }}
                        >
                          {copied === key ? "Copied" : "Copy words"}
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
              <button className="link-button" type="button" onClick={() => lookAt(item.video.id)}>
                Look again
              </button>
            </section>
          ))}
          <div className="push" />
          <Link className="soft-button" href="/app">
            Make another video
          </Link>
        </div>
      </div>
    );
  }

  const picks = (
    <div className="clip-picks">
      {items.map((item) => (
        <button
          key={item.video.id}
          type="button"
          aria-current={item === current}
          onClick={() => lookAt(item.video.id)}
        >
          {item.name}
          {answer(item) === "yes" ? ": yes" : answer(item) === "no" ? ": no" : ""}
        </button>
      ))}
    </div>
  );

  if (!current) {
    const label = yes.length === 1 ? "1 video is ready to go." : `${yes.length} videos are ready to go.`;
    return (
      <div className="screen">
        <div className="backdrop flush">
          <ScreenBar title="Last step" back={checkLink} />
          {picks}
        </div>
        <div className="sheet">
          <h1 className="big-title">
            {yes.length === 0 ? "Nothing to send. Tap a video above to say yes." : label}
          </h1>
          {error ? (
            <p className="notice" role="alert">
              {error}
            </p>
          ) : null}
          {yes.length > 0 ? (
            <>
              {!data.sending.enabled ? (
                <p className="notice" data-testid="dry-run">
                  <strong>This is a practice run.</strong> Posting is switched off, so nothing will
                  go on your accounts. You’ll get your video and words to post yourself.
                </p>
              ) : null}
              <p className="quiet">
                If a brand paid you to make this, turn on the “paid” label in each app when you post
                it.
              </p>
              <button
                className="main-button"
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await act(() => api(`/api/batches/${data.batch.id}/send`, "POST", {}))) {
                    window.scrollTo(0, 0);
                  }
                }}
              >
                {busy ? "Sending…" : data.sending.enabled ? "Send" : "Do a practice send"}
              </button>
              <p className="quiet" style={{ textAlign: "center" }}>
                TikTok, Instagram, YouTube, Facebook, LinkedIn and X.
              </p>
            </>
          ) : null}
        </div>
      </div>
    );
  }

  const { video, version, name } = current;
  const draft = version?.drafts.find((item) => item.platform === place);
  const blocked = privacyNeedsReview(video.privacy, video.privacyAck);

  if (!version || blocked || isWorking(video)) {
    return (
      <div className="screen">
        <div className="backdrop flush">
          <ScreenBar title={name} back={checkLink} />
          {items.length > 1 ? picks : null}
        </div>
        <div className="sheet">
          <h1 className="big-title">
            {blocked && version && !isWorking(video) ? "One question first." : "This video isn’t ready yet."}
          </h1>
          <p className="quiet">Go back and watch it, then come here to send it.</p>
          <Link className="main-button" href={checkLink}>
            Go back to it
          </Link>
          <button
            className="soft-button"
            type="button"
            onClick={() => {
              setSkipped([...skipped, video.id]);
              lookAt(null);
            }}
          >
            Skip this one
          </button>
        </div>
      </div>
    );
  }

  async function saveWords(): Promise<boolean> {
    if (!editing || !version || !draft) return true;
    if (editing.body === draft.body && editing.title === draft.title) return true;
    const wasYes = version.approved;
    const saved = await act(() =>
      api(`/api/versions/${version.id}/drafts`, "POST", { platform: place, ...editing }),
    );
    if (saved && wasYes) setNote("You changed the words, so please say yes again.");
    return saved;
  }

  async function editPlace(id: PlaceId) {
    if (!(await saveWords())) return;
    const next = version?.drafts.find((item) => item.platform === id);
    setPlace(id);
    setEditing({ title: next?.title ?? "", body: next?.body ?? "" });
  }

  return (
    <div className="screen">
      <div className="backdrop flush">
        <ScreenBar
          title={items.length > 1 ? `${name} of ${items.length}` : "Yes or no"}
          back={checkLink}
        />
        {items.length > 1 ? picks : null}
        <Player key={version.id} src={version.media} small />
      </div>
      <div className="sheet">
        <h1 className="big-title">Post {name === "Your video" ? "this video" : name.toLowerCase()}?</h1>
        {note ? (
          <p className="notice" role="status">
            {note}
          </p>
        ) : null}
        {error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : null}
        <div className="word-box">
          <p className="label">What people will read on {placeName(place)}</p>
          {editing ? (
            <>
              {draft?.title || editing.title ? (
                <input
                  className="title-input"
                  aria-label={`Title for ${placeName(place)}`}
                  value={editing.title}
                  onChange={(event) => setEditing({ ...editing, title: event.target.value })}
                />
              ) : null}
              <textarea
                aria-label={`Words for ${placeName(place)}`}
                value={editing.body}
                onChange={(event) => setEditing({ ...editing, body: event.target.value })}
              />
              <div className="place-tabs">
                {PLACES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={place === item.id}
                    disabled={busy}
                    onClick={() => editPlace(item.id)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="words">
              {[draft?.title, draft?.body].filter(Boolean).join("\n") || "No words yet."}
            </p>
          )}
        </div>

        {editing ? null : (
          <>
            <button
              className="link-button"
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll(!showAll)}
            >
              {showAll ? "Hide the other five" : "Read the other five"}
            </button>
            {showAll ? (
              <div className="other-posts">
                {PLACES.slice(1).map((item) => {
                  const words = version.drafts.find((entry) => entry.platform === item.id);
                  return (
                    <div key={item.id}>
                      <strong>{item.name}</strong>
                      <p>{[words?.title, words?.body].filter(Boolean).join("\n")}</p>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </>
        )}

        {editing ? (
          <button
            className="main-button"
            type="button"
            disabled={busy || !editing.body.trim()}
            onClick={async () => {
              if (await saveWords()) closeEditor();
            }}
          >
            {busy ? "Saving…" : "Save my words"}
          </button>
        ) : (
          <button
            className="main-button"
            type="button"
            data-testid="approve-button"
            disabled={busy}
            onClick={async () => {
              if (await act(() => api(`/api/versions/${version.id}/approve`, "POST"))) {
                setSkipped(skipped.filter((id) => id !== video.id));
                lookAt(null);
              }
            }}
          >
            {data.sending.enabled ? "Yes, post it" : "Yes, I like it"}
          </button>
        )}
        <div className="pair">
          <button
            className="soft-button"
            type="button"
            disabled={busy}
            onClick={async () => {
              const withdraw = async () => {
                if (version.approved) await api(`/api/versions/${version.id}/approve`, "DELETE");
              };
              if (await act(withdraw)) {
                setSkipped([...skipped, video.id]);
                lookAt(null);
              }
            }}
          >
            Not this one
          </button>
          <button
            className="soft-button"
            type="button"
            disabled={busy}
            onClick={() =>
              editing
                ? closeEditor()
                : setEditing({ title: draft?.title ?? "", body: draft?.body ?? "" })
            }
          >
            {editing ? "Don’t change it" : "Change words"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SendPage() {
  return (
    <Suspense>
      <SendInner />
    </Suspense>
  );
}
