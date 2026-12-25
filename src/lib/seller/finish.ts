import fs from "node:fs";
import path from "node:path";
import { v4 as uuid } from "uuid";
import {
  buildAssDocument,
  buildCaptionCues,
  captionPlainText,
} from "../edit/captions";
import type { CaptionStyle } from "../edit/captions";
import { ffprobeJson } from "../ffmpeg";
import { planVerticalCrop } from "../providers/reframe";
import { getRenderer } from "../providers/renderer";
import { writePostDrafts } from "../providers/writer";
import {
  getVideo,
  listSegments,
  parseTranscript,
} from "../repo";
import { videoDir } from "../storage";
import {
  batchForVideo,
  listEditVersions,
  replaceDrafts,
  replaceEditVersions,
} from "./store";
import { activeCutTranscript } from "../edit/cutTranscript";
import { planThreeVersions } from "./versions";
import { applyVideoMotionTitle } from "../pipeline/artifacts";

export async function finishSellerVersions(videoId: string): Promise<void> {
  const video = getVideo(videoId);
  const batch = batchForVideo(videoId);
  if (!video || !video.source_path || !video.output_path || !batch) return;

  const offer = {
    product: batch.product,
    price: batch.price,
    action: batch.action,
  };
  const transcript = parseTranscript(video);
  const segments = listSegments(videoId);
  const cutText = activeCutTranscript(transcript.words, segments) || transcript.text;
  const plans = planThreeVersions(cutText, offer);
  const style = (video.caption_style || "clean") as CaptionStyle;
  const cues = buildCaptionCues(transcript.words, segments);
  const captionText = captionPlainText(cues) || cutText;
  const duration = video.output_duration_sec || 0;
  const work = videoDir(videoId);
  const crop = await planVerticalCrop(
    video.source_path,
    video.width || 1920,
    video.height || 1080,
  );
  const renderer = getRenderer();

  const saved = [];
  for (const plan of plans) {
    const outputPath = path.join(
      process.cwd(),
      "data",
      "outputs",
      `${videoId}_seller_v${plan.index}.mp4`,
    );

    if (plan.index === 1) {
      fs.copyFileSync(video.output_path, outputPath);
    } else {
      const overlays = [];
      if (plan.openingCard) {
        overlays.push({
          start: 0,
          end: Math.min(2.4, Math.max(1.2, duration)),
          text: plan.openingCard,
        });
      }
      if (plan.closingCard) {
        overlays.push({
          start: Math.max(0, duration - 2.4),
          end: Math.max(0.4, duration),
          text: plan.closingCard,
        });
      }
      const assPath = path.join(work, `captions_v${plan.index}.ass`);
      fs.writeFileSync(assPath, buildAssDocument(cues, style, overlays));
      await renderer.render({
        sourcePath: video.source_path,
        outputPath,
        segments,
        cropFilter: crop.crop,
        assPath,
      });
    }

    await applyVideoMotionTitle(videoId, outputPath);
    const probe = await ffprobeJson(outputPath);
    const id = uuid();
    saved.push({
      id,
      video_id: videoId,
      version_index: plan.index,
      label: plan.label,
      output_path: outputPath,
      duration_sec: probe.duration,
      opening: plan.opening,
      ending: plan.ending,
      caption_text: captionText,
    });
  }

  replaceEditVersions(videoId, saved);
  const written = await writePostDrafts(offer, cutText);
  for (const version of listEditVersions(videoId)) {
    replaceDrafts(version.id, written.drafts);
  }
}
