"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { ContactSheet } from "@/components/ContactSheet";
import { LiveCutEditor } from "@/components/LiveCutEditor";
import { MotionTitlePicker, MotionTitlePreview } from "@/components/MotionTitlePreview";
import { Player } from "@/components/Player";
import { EmptyScreen, ScreenBar } from "@/components/ScreenBar";
import { Wave } from "@/components/Wave";
import {
  api,
  chooseVersion,
  chosenVersion,
  errorText,
  isWorking,
  loadBatch,
  type BatchPayload,
} from "@/lib/client/batch";
import { listCuts, type CutItem } from "@/lib/edit/cutList";
import { keptSeconds, toggleSegment } from "@/lib/edit/liveCut";
import { privacyNeedsReview } from "@/lib/privacy/scan";

const STARTS = [
  { index: 1, name: "With what I said first" },
  { index: 2, name: "With the product name" },
  { index: 3, name: "My words, price at the end" },
];

const CUTS_SHOWN = 8;

function CheckInner() {
  const router = useRouter();
  const batchId = useSearchParams().get("batch");
  const [data, setData] = useState<BatchPayload | null>(null);
  const [missing, setMissing] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [tools, setTools] = useState(false);
  const [allCuts, setAllCuts] = useState(false);
  const [restored, setRestored] = useState<Record<string, CutItem[]>>({});
  const [, setPicks] = useState(0);

  const load = useCallback(async () => {
    const payload = await loadBatch(batchId);
    setData(payload);
    setMissing(!payload);
  }, [batchId]);

  const working = data?.videos.some(isWorking) ?? false;

  useEffect(() => {
    load().catch((failure) => setError(errorText(failure)));
  }, [load]);

  useEffect(() => {
    if (!working) return;
    const timer = setInterval(() => {
      load()
        .then(() => setError(null))
        .catch((failure) => setError(errorText(failure)));
    }, 2500);
    return () => clearInterval(timer);
  }, [working, load]);

  if (missing) {
    return <EmptyScreen title="No video yet." text="Film one, or pick one from your phone." />;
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

  const index = Math.max(0, data.videos.findIndex((item) => item.id === activeId));
  const video = data.videos[index];
  const total = data.videos.length;
  const picks =
    total > 1 ? (
      <div className="clip-picks">
        {data.videos.map((item, position) => (
          <button
            key={item.id}
            type="button"
            aria-current={position === index}
            onClick={() => show(item.id)}
          >
            Video {position + 1}
          </button>
        ))}
      </div>
    ) : null;

  function show(id: string) {
    setActiveId(id);
    setOpen(false);
    setTools(false);
    setAllCuts(false);
    window.scrollTo(0, 0);
  }

  async function act(label: string, work: () => Promise<unknown>) {
    setBusy(label);
    setError(null);
    try {
      await work();
    } catch (failure) {
      setError(errorText(failure));
    }
    await load().catch((failure) => setError(errorText(failure)));
    setBusy(null);
  }

  const remake = () => act("remake", () => api(`/api/videos/${video.id}/render`, "POST", {}));

  if (video.status === "failed") {
    const silent = /no words/i.test(video.error || "");
    const canRetry = video.segments.length > 0;
    return (
      <div className="screen">
        <div className="backdrop flush">
          <ScreenBar title="Watch your video" back="/app" />
          {picks}
          <div style={{ padding: "12px 20px 0" }}>
            <h1 className="big-title">
              {silent ? "We couldn’t hear any talking." : "This one didn’t work."}
            </h1>
            <p>
              {silent
                ? "Check the sound is on, then film it again a little closer."
                : "Your video is still saved. Nothing was posted."}
            </p>
          </div>
        </div>
        <div className="sheet">
          {error ? (
            <p className="notice" role="alert">
              {error}
            </p>
          ) : null}
          {canRetry ? (
            <button className="main-button" type="button" disabled={Boolean(busy)} onClick={remake}>
              {busy ? "Trying again…" : "Try again"}
            </button>
          ) : null}
          <Link className={canRetry ? "soft-button" : "main-button"} href="/app">
            Film a new one
          </Link>
          {!silent && video.error ? (
            <details className="small-note">
              <summary>For whoever helps you</summary>
              <p style={{ overflowWrap: "anywhere" }}>{video.error}</p>
            </details>
          ) : null}
        </div>
      </div>
    );
  }

  if (isWorking(video) || busy === "remake") {
    return (
      <div className="screen">
        <div className="backdrop flush">
          <ScreenBar title="Watch your video" back="/app" />
          {picks}
          <div style={{ padding: "12px 20px 0" }} role="status">
            <h1 className="big-title">Tidying up your video…</h1>
            <p>We’re taking out the ums and long pauses.</p>
          </div>
          <div style={{ padding: "24px 20px 0" }}>
            <Wave segments={video.segments.length > 0 ? video.segments : undefined} bars={58} />
          </div>
        </div>
        <div className="sheet">
          <p className="quiet">
            This can take a few minutes. You can leave this page. Your video will be here when you
            come back.
          </p>
          {error ? (
            <p className="notice" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  const chosen = chosenVersion(video);
  const changed = !chosen;
  const cuts = [...listCuts(video.segments, video.tokens), ...(restored[video.id] || [])].sort(
    (a, b) => a.start - b.start,
  );
  const isBack = (cut: CutItem) => (restored[video.id] || []).some((item) => item.key === cut.key);
  const needsReview = privacyNeedsReview(video.privacy, video.privacyAck);
  const flagged = video.privacy.status === "flagged";
  const spotted = [
    ...new Set(
      video.privacy.findings.map((item) => `${item.label.toLowerCase()} (${item.snippet})`),
    ),
  ].join(", ");
  const seconds = Math.round(changed ? keptSeconds(video.segments) : video.outputDuration);

  function flip(cut: CutItem) {
    const back = isBack(cut);
    const segment = video.segments.find(
      (item) => item.action === "cut" && item.start === cut.start && item.end === cut.end,
    );
    if (!back && !segment) return;
    void act("cut", async () => {
      await api(
        `/api/videos/${video.id}/segments`,
        "POST",
        back
          ? { addCut: { start: cut.start, end: cut.end, label: cut.text } }
          : { segments: toggleSegment(video.segments, segment!.id) },
      );
      setRestored((current) => {
        const list = current[video.id] || [];
        return {
          ...current,
          [video.id]: back ? list.filter((item) => item.key !== cut.key) : [...list, cut],
        };
      });
    });
  }

  const privacy = (action: "ack" | "redact" | "rescan") =>
    act("privacy", () => api(`/api/videos/${video.id}/privacy`, "POST", { action }));
  const look = (patch: { captionStyle?: string; motionTitle?: string }) =>
    void act("look", () => api(`/api/videos/${video.id}/look`, "POST", patch));

  return (
    <div className="screen">
      <div className="backdrop flush">
        <ScreenBar
          title={total > 1 ? `Watch video ${index + 1} of ${total}` : "Watch your video"}
          back="/app"
        />
        {picks}
        <Player
          key={video.id}
          src={chosen?.media ?? video.sourceMedia}
          segments={chosen ? undefined : video.segments}
        >
          {changed ? (
            <MotionTitlePreview
              preset={video.motionTitle}
              hook={video.activeCutText.split(/[.!?]/)[0] || video.title}
              product={data.batch.product}
              price={data.batch.price}
              action={data.batch.action}
            />
          ) : null}
        </Player>
        <div style={{ padding: "0 20px" }}>
          <Wave segments={video.segments} bars={58} />
        </div>
        <p className="wave-key">
          The <strong>red parts</strong> are ums and pauses we cut
        </p>
      </div>

      <div className="sheet">
        <h1 className="big-title">
          {seconds} second{seconds === 1 ? "" : "s"}, all tidied up.
        </h1>
        {error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : null}

        {needsReview ? (
          <div className="notice" data-testid="privacy-notice">
            <h2>{flagged ? "Did you mean to share this?" : "We couldn’t check for private things."}</h2>
            {flagged ? (
              <>
                <p>
                  We spotted: {spotted}.
                </p>
                <button
                  className="soft-button"
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => privacy("redact")}
                >
                  Hide it in the words on screen
                </button>
                <p className="small-note" style={{ marginTop: 8 }}>
                  People may still hear it or see it in the picture. To be safe, take that part out
                  or film again.
                </p>
              </>
            ) : (
              <>
                <p>Watch it once yourself. Look for phone numbers, emails and passwords.</p>
                <button
                  className="soft-button"
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => privacy("rescan")}
                >
                  Check again
                </button>
              </>
            )}
            <button
              className="soft-button"
              type="button"
              disabled={Boolean(busy)}
              onClick={() => privacy("ack")}
            >
              It’s fine to share
            </button>
          </div>
        ) : null}

        {changed ? (
          <>
            <p className="notice">You changed it, so we need to make it again before you can post it.</p>
            <button
              className="main-button"
              type="button"
              disabled={Boolean(busy) || needsReview}
              onClick={remake}
            >
              Make it again
            </button>
          </>
        ) : (
          <button
            className="main-button"
            type="button"
            disabled={Boolean(busy) || needsReview}
            onClick={() =>
              index + 1 < total
                ? show(data.videos[index + 1].id)
                : router.push(`/app/send?batch=${data.batch.id}`)
            }
          >
            {index + 1 < total ? "I like it. Next video" : "I like it"}
          </button>
        )}

        <button
          className="soft-button"
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Hide the extras" : "Change something"}
        </button>

        {open ? (
          <>
            {chosen ? (
              <>
                <h2>How should it start?</h2>
                <div className="choices">
                  {STARTS.map((start) => (
                    <button
                      key={start.index}
                      className="soft-button"
                      type="button"
                      aria-pressed={chosen.version_index === start.index}
                      disabled={Boolean(busy)}
                      onClick={() => {
                        const change = async () => {
                          if (chosen.approved && chosen.version_index !== start.index) {
                            await api(`/api/versions/${chosen.id}/approve`, "DELETE");
                          }
                          chooseVersion(video.id, start.index);
                          setPicks((count) => count + 1);
                        };
                        void act("start", change);
                      }}
                    >
                      {start.name}
                    </button>
                  ))}
                </div>
              </>
            ) : null}

            {cuts.length > 0 ? (
              <>
                <h2>Put something back</h2>
                <div>
                  {(allCuts ? cuts : cuts.slice(0, CUTS_SHOWN)).map((cut) => (
                    <div className="status-row" key={cut.key}>
                      <span style={{ textDecoration: isBack(cut) ? "none" : "line-through" }}>
                        {cut.text}
                      </span>
                      <button
                        className="outline-button"
                        type="button"
                        disabled={Boolean(busy)}
                        aria-label={`${isBack(cut) ? "Take out" : "Put back"} ${cut.text}`}
                        onClick={() => flip(cut)}
                      >
                        {isBack(cut) ? "Take out" : "Put back"}
                      </button>
                    </div>
                  ))}
                </div>
                {cuts.length > CUTS_SHOWN && !allCuts ? (
                  <button className="link-button" type="button" onClick={() => setAllCuts(true)}>
                    Show all {cuts.length}
                  </button>
                ) : null}
              </>
            ) : null}
            <p className="quiet">Your first video is always saved.</p>
            <button
              className="link-button"
              type="button"
              aria-expanded={tools}
              onClick={() => setTools(!tools)}
            >
              {tools ? "Hide the detailed tools" : "Open the detailed tools"}
            </button>
          </>
        ) : null}

        {open && tools ? (
          <div className="tools">
            <LiveCutEditor
              videoId={video.id}
              sourceMedia={video.sourceMedia}
              duration={video.duration}
              segments={video.segments}
              tokens={video.tokens}
              activeCutText={video.activeCutText}
              tightness={video.tightness}
              demos={video.demos}
              busy={Boolean(busy)}
              onBusy={(value) => setBusy(value ? "tools" : null)}
              onReload={load}
              exportBlocked={needsReview ? "Answer the yellow question above first." : null}
              captionStyle={video.captionStyle}
              motionTitle={video.motionTitle}
            />
            <MotionTitlePicker
              captionStyle={video.captionStyle}
              motionTitle={video.motionTitle}
              busy={Boolean(busy)}
              onCaptionStyle={(captionStyle) => look({ captionStyle })}
              onMotionTitle={(motionTitle) => look({ motionTitle })}
            />
            <ContactSheet
              sheet={video.contactSheet}
              imageSrc={`${video.contactSheetMedia}?t=${video.contactSheet.frames.length}`}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function CheckPage() {
  return (
    <Suspense>
      <CheckInner />
    </Suspense>
  );
}
