# TrendFlow.ai

TrendFlow.ai lets a seller talk, approve, and send. The main path is Talk, Approve, and Send. The editor stays available if you want to restore a cut.

## What this preview does

1. Make a video (`/app`): film in the browser or pick up to 10 videos. The camera screen rolls your words and warns you if it cannot hear you. Three questions cover what you sell, the price, and what buyers should do.
2. Watch it (`/app/check`): play the tidied video, pick one of three openings, put a cut back, and answer the private-information question. The timeline, caption styles and contact sheet are under "Change something", then "Open the detailed tools".
3. Send records a dry-run for TikTok, YouTube, Instagram, Facebook, LinkedIn, and X while sending is off. The download kit is how you post until then. Approval stays locked to the exact video and captions.
4. Upload one clip or several clips in the editor.
5. Transcribe with word timings.
6. Cut silence, fillers (`um`, `uh`, `er`, repeated words), and retakes. A marked silent demo is kept.
7. Make three versions from one recording, each opening or ending differently.
8. Reframe to 9:16, keeping the speaker in frame when a face is found.
9. Preview cuts on a timeline, restore or add cuts, and re-render.
10. Review with Approve / Improve / Skip. Only Approve on the exact version unlocks the download kit.
11. Show pipeline steps, proposed usage-capped plans, and a usage meter.

## Providers

| Step | Preferred | Fallback when a key or model is missing |
| --- | --- | --- |
| Transcription | Deepgram Nova-3 (`DEEPGRAM_API_KEY`) | local faster-whisper |
| Silence | Silero VAD | FFmpeg `silencedetect` |
| Retakes | Grok Bot (`GROK_BOT_API_KEY`) | rule-based transcript pass |
| Silent demo check | Grok Bot (`GROK_BOT_API_KEY`) | seller demo marker |
| Post drafts | Grok Bot (`GROK_BOT_API_KEY`) | labeled template fallback |
| Send | BulkPublish, only when `BULKPUBLISH_ENABLED=true` | labeled dry-run; nothing is posted |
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

Plans on the usage page are **PROPOSED**. `PUBLIC_BILLING_ENABLED` defaults to `false`. Whop checkout is an integration point only. `BULKPUBLISH_ENABLED` defaults to `false`. Send records a dry-run and does not post to a real account. Until sending is enabled, the download kit is the way to post.

## Colors

The seller picks Golden hour (default), Night studio or Fresh sky in Settings. Each look is one block of CSS variables in `src/app/globals.css`, keyed by `data-theme` on `<html>`. The choice is saved in the `tf-theme` cookie, because there is no sign-in yet, and the server applies it before the first paint. Use the variables in new screens, never a fixed color.
