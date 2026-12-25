import { generateContactSheet } from "../edit/contactSheet";
import { applyMotionTitle } from "../motion/render";
import { motionTitleCopy } from "../motion/titles";
import { runPrivacyScan } from "../privacy/runScan";
import { getVideo, listSegments, parseTranscript, updateVideo } from "../repo";
import { batchForVideo } from "../seller/store";
import { videoDir } from "../storage";
import { activeCutTranscript } from "../edit/cutTranscript";

export async function refreshCutArtifacts(videoId: string): Promise<void> {
  const video = getVideo(videoId);
  if (!video) return;
  const work = videoDir(videoId);
  const mediaPath = video.output_path || video.source_path;
  const segments = listSegments(videoId);
  const duration = video.output_duration_sec || video.duration_sec || 0;

  if (mediaPath) {
    const sheet = await generateContactSheet({
      videoPath: mediaPath,
      workDir: work,
      duration: video.duration_sec || duration,
      segments,
    });
    updateVideo(videoId, { contact_sheet_json: JSON.stringify(sheet) });
  }

  await runPrivacyScan(videoId);
}

export async function applyVideoMotionTitle(videoId: string, outputPath: string): Promise<void> {
  const video = getVideo(videoId);
  if (!video) return;
  const batch = batchForVideo(videoId);
  const transcript = parseTranscript(video);
  const hook =
    activeCutTranscript(transcript.words, listSegments(videoId)).split(/[.!?]/)[0] ||
    video.title;
  await applyMotionTitle({
    videoPath: outputPath,
    workDir: videoDir(videoId),
    preset: video.motion_title || "none",
    copy: motionTitleCopy({
      hook,
      product: batch?.product,
      price: batch?.price,
      action: batch?.action,
    }),
  });
}
