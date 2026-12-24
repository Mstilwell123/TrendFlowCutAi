# TrendFlow.ai

TrendFlow.ai turns a raw talking-head clip into a vertical edit: silences, filler words, and retakes can be cut, captions are burned in from the kept words, and every proposed cut can be restored before review.

## What this preview does

1. Upload one clip or several clips.
2. Transcribe with word timings.
3. Cut silence, fillers (`um`, `uh`, `er`, repeated words), and retakes.
4. Reframe to 9:16, keeping the speaker in frame when a face is found.
5. Preview cuts on a timeline, restore or add cuts, and re-render.
6. Review with Approve / Improve / Skip. Only Approve on the exact version unlocks the download kit.
7. Show pipeline steps, proposed usage-capped plans, and a usage meter.

## Providers

| Step | Preferred | Fallback when a key or model is missing |
| --- | --- | --- |
| Transcription | Deepgram Nova-3 (`DEEPGRAM_API_KEY`) | local faster-whisper |
| Silence | Silero VAD | FFmpeg `silencedetect` |
| Retakes | LLM (`XAI_API_KEY`, `OPENAI_API_KEY`, or `GROQ_API_KEY`) | rule-based transcript pass |
| Render | Local FFmpeg in this preview | Modal is the planned production renderer behind the same interface |

The UI shows which mode ran. Failed jobs show the error and do not count as usage.

## Run

```bash
npm install
python3 -m venv .venv
.venv/bin/pip install faster-whisper opencv-python-headless numpy onnxruntime
npm run dev
```

Then open `http://localhost:3000`.

```bash
npm run typecheck
npm test
npm run build
```

## Billing and publishing

Plans on the usage page are **PROPOSED**. `PUBLIC_BILLING_ENABLED` defaults to `false`. Whop checkout is an integration point only. Publishing is a download kit: approved video, caption text, and hashtags. There is no live posting.
