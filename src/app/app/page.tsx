"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { FilmView } from "@/components/FilmView";
import { SellerScene } from "@/components/SellerScene";
import { UploadQueue, type QueueItem } from "@/components/UploadQueue";
import { Wave } from "@/components/Wave";
import { api, errorText } from "@/lib/client/batch";
import { startResumableUpload, type ResumableUploadHandle } from "@/lib/uploads/client";

type Offer = { product: string; price: string; action: string };

const MAX_CLIPS = 10;
const SCRIPT_KEY = "trendflow.script";

const QUESTIONS = [
  { key: "product", text: "What are you selling?", example: "Lemon hand balm" },
  { key: "price", text: "How much is it?", example: "$18" },
  { key: "action", text: "What should people do to get it?", example: "Comment BALM" },
] as const;

const STARTERS = [
  {
    label: "Show a product",
    text: "This travel mug keeps a drink hot on the way to work. The lid seals tight, so it will not leak in a bag. I fill it before I leave, and it is still warm at my desk. If you want one, tap the shop link.",
  },
  {
    label: "Show a finished job",
    text: "Here is the finished job. I used this the whole time, and the work stayed neat. The small parts stayed in one place, so nothing got lost. That is why I keep this on the bench.",
  },
  {
    label: "Share a tip",
    text: "One tip: keep the small parts on you, not in a cup that can tip over. I use a pocket tray, and the pieces stay put while I work. It saves a trip back to the floor.",
  },
];

const complete = (offer: Offer) => QUESTIONS.every(({ key }) => offer[key].trim());

export default function TalkPage() {
  const router = useRouter();
  const [offer, setOffer] = useState<Offer>({ product: "", price: "", action: "" });
  const [step, setStep] = useState(0);
  const [startAfter, setStartAfter] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [script, setScript] = useState("");
  const [writing, setWriting] = useState(false);
  const [filming, setFilming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tips, setTips] = useState<{ id: string; text: string }[]>([]);
  const filesRef = useRef<Map<string, File>>(new Map());
  const handlesRef = useRef<Map<string, ResumableUploadHandle>>(new Map());

  useEffect(() => {
    setScript(localStorage.getItem(SCRIPT_KEY) || "");
    api<{ offer: Offer | null }>("/api/offer")
      .then((payload) => payload.offer && setOffer(payload.offer))
      .catch(() => undefined);
    api<{ suggestions?: { id: string; text: string }[] }>("/api/dna")
      .then((payload) => setTips(payload.suggestions || []))
      .catch(() => undefined);
  }, []);

  function changeScript(text: string) {
    setScript(text);
    localStorage.setItem(SCRIPT_KEY, text);
  }

  function patchItem(localId: string, patch: Partial<QueueItem>) {
    setQueue((current) =>
      current.map((item) => (item.localId === localId ? { ...item, ...patch } : item)),
    );
  }

  function startUpload(localId: string) {
    const file = filesRef.current.get(localId);
    if (!file) return;
    patchItem(localId, { status: "uploading", percent: 0, error: undefined });
    const handle = startResumableUpload(file, ({ percent }) => patchItem(localId, { percent }));
    handlesRef.current.set(localId, handle);
    handle.done
      .then(({ id }) => patchItem(localId, { status: "done", percent: 100, uploadId: id }))
      .catch((failure: unknown) => {
        if (errorText(failure) === "Upload cancelled") return;
        patchItem(localId, { status: "error", error: undefined });
      });
  }

  function addClips(files: File[]) {
    const room = MAX_CLIPS - queue.length;
    setError(files.length > room ? `You can do ${MAX_CLIPS} videos at a time.` : null);
    const items = files.slice(0, Math.max(0, room)).map((file) => {
      const localId = crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
      filesRef.current.set(localId, file);
      return { localId, name: file.name, size: file.size, percent: 0, status: "queued" as const };
    });
    setQueue((current) => [...current, ...items]);
    items.forEach((item) => startUpload(item.localId));
  }

  function removeClip(localId: string) {
    void handlesRef.current.get(localId)?.cancel();
    handlesRef.current.delete(localId);
    filesRef.current.delete(localId);
    setQueue((current) => current.filter((item) => item.localId !== localId));
  }

  async function run(work: () => Promise<{ id: string }>) {
    setBusy(true);
    setError(null);
    try {
      const { id } = await work();
      router.push(`/app/check?batch=${id}`);
    } catch (failure) {
      setBusy(false);
      setError(errorText(failure));
    }
  }

  function tidy(facts: Offer) {
    if (!complete(facts)) {
      setStartAfter(true);
      setStep(1);
      return;
    }
    void run(() =>
      api("/api/batches", "POST", {
        uploadIds: queue.map((item) => item.uploadId),
        ...facts,
      }),
    );
  }

  async function nextQuestion(event: React.FormEvent) {
    event.preventDefault();
    if (step < QUESTIONS.length) {
      setStep(step + 1);
      return;
    }
    setStep(0);
    setError(null);
    if (startAfter) {
      setStartAfter(false);
      tidy(offer);
      return;
    }
    await api("/api/offer", "POST", offer).catch((failure) => setError(errorText(failure)));
  }

  const saving = queue.some((item) => item.status !== "done");
  const question = QUESTIONS[step - 1];
  const fileButton = (label: string) => (
    <label className="soft-button file-button">
      {label}
      <input
        type="file"
        accept="video/*"
        multiple
        onChange={(event) => {
          addClips(Array.from(event.target.files || []));
          event.target.value = "";
        }}
      />
    </label>
  );

  return (
    <div className="screen">
      <div className="talk-hero">
        <SellerScene />
        <span className="name">TrendFlow</span>
        <div className="band">
          <Wave />
        </div>
      </div>

      <div className="sheet">
        {error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : null}

        {question ? (
          <form className="choices" style={{ gap: 14 }} onSubmit={nextQuestion}>
            <p className="quiet">
              Question {step} of {QUESTIONS.length}
            </p>
            <label className="question">
              {question.text}
              <input
                key={question.key}
                autoFocus
                required
                maxLength={120}
                value={offer[question.key]}
                placeholder={question.example}
                onChange={(event) => setOffer({ ...offer, [question.key]: event.target.value })}
              />
            </label>
            <button className="main-button" type="submit" disabled={!offer[question.key].trim()}>
              {step === QUESTIONS.length ? "All done" : "Next"}
            </button>
            <p className="quiet">We remember this for next time.</p>
          </form>
        ) : queue.length > 0 ? (
          <>
            <h1 className="big-title">
              {saving ? "Saving your video…" : queue.length === 1 ? "Got it!" : `Got all ${queue.length}!`}
            </h1>
            <UploadQueue
              items={queue}
              onPause={(id) => {
                handlesRef.current.get(id)?.pause();
                patchItem(id, { status: "paused" });
              }}
              onResume={(id) => {
                handlesRef.current.get(id)?.resume();
                patchItem(id, { status: "uploading" });
              }}
              onRetry={startUpload}
              onCancel={removeClip}
            />
            <button
              className="main-button"
              type="button"
              disabled={saving || busy}
              onClick={() => tidy(offer)}
            >
              {busy ? "Starting…" : queue.length === 1 ? "Tidy up my video" : "Tidy up my videos"}
            </button>
            {queue.length < MAX_CLIPS ? (
              <div className="pair">
                <button className="soft-button" type="button" onClick={() => setFilming(true)}>
                  Film another
                </button>
                {fileButton("Add another")}
              </div>
            ) : null}
          </>
        ) : (
          <>
            <h1 className="big-title">Hold it up and talk about it.</h1>
            <p className="quiet">Mess up all you like. We tidy it for you.</p>
            <button className="main-button record" type="button" onClick={() => setFilming(true)}>
              Start filming
            </button>
            {fileButton("Use a video I already have")}
          </>
        )}

        {!question ? (
          <>
            <div className="offer-line">
              {complete(offer) ? (
                <p>
                  <strong>{offer.product}</strong>, <strong>{offer.price}</strong>
                  <br />
                  <span className="quiet">People should: {offer.action}</span>
                </p>
              ) : (
                <p>
                  <strong>Tell us what you sell</strong>
                  <br />
                  <span className="quiet">Three quick questions</span>
                </p>
              )}
              <button className="outline-button" type="button" onClick={() => setStep(1)}>
                {complete(offer) ? "Change" : "Tell us"}
              </button>
            </div>

            {tips.length > 0 ? (
              <div className="word-box">
                <p className="label">From your last videos</p>
                <p className="words">{tips[0].text}</p>
              </div>
            ) : null}

            <button
              className="link-button"
              type="button"
              aria-expanded={writing}
              onClick={() => setWriting(!writing)}
            >
              {writing ? "Hide the words" : script.trim() ? "Change my words" : "Want words to read?"}
            </button>
            {writing ? (
              <div className="choices">
                <p className="quiet">They roll up the screen while you film. Start with one of these, then make it true for you.</p>
                {STARTERS.map((starter) => (
                  <button
                    key={starter.label}
                    className="soft-button"
                    type="button"
                    aria-pressed={script === starter.text}
                    onClick={() => changeScript(starter.text)}
                  >
                    {starter.label}
                  </button>
                ))}
                <textarea
                  aria-label="Words to read"
                  placeholder="Or type your own words here"
                  value={script}
                  onChange={(event) => changeScript(event.target.value)}
                />
              </div>
            ) : null}

            {queue.length === 0 ? (
              <button
                className="link-button"
                type="button"
                disabled={busy}
                onClick={() => run(() => api("/api/sample", "POST"))}
              >
                {busy ? "Starting…" : "Show me with a pretend video"}
              </button>
            ) : null}
          </>
        ) : null}
      </div>

      {filming ? (
        <FilmView
          script={script}
          onClip={(file) => addClips([file])}
          onClose={() => setFilming(false)}
        />
      ) : null}
    </div>
  );
}
