import { buildCaptionCues, captionPlainText } from "../edit/captions";
import { activeCutTranscript } from "../edit/cutTranscript";
import { getVideo, listSegments, parseTranscript, updateVideo } from "../repo";
import { batchForVideo, listDrafts, listEditVersions } from "../seller/store";
import { videoDir } from "../storage";
import { ocrVideoFrames } from "./ocr";
import {
  parsePrivacyScan,
  scanChunks,
  type PrivacyScanResult,
  type ScanChunk,
} from "./scan";

function sampleTimestamps(duration: number, count = 6): number[] {
  if (duration <= 0) return [0];
  if (count <= 1) return [Math.max(0, duration / 2)];
  return Array.from({ length: count }, (_, index) =>
    Number((((index + 0.5) / count) * duration).toFixed(3)),
  );
}

export async function runPrivacyScan(videoId: string): Promise<PrivacyScanResult> {
  const video = getVideo(videoId);
  if (!video) {
    const missing = scanChunks([], { error: "Video not found" });
    return { ...missing, status: "error", error: "Video not found" };
  }

  try {
    const transcript = parseTranscript(video);
    const segments = listSegments(videoId);
    const cutText = activeCutTranscript(transcript.words, segments) || transcript.text;
    const cues = buildCaptionCues(transcript.words, segments);
    const captionText = captionPlainText(cues);
    const batch = batchForVideo(videoId);
    const versions = listEditVersions(videoId);
    const drafts = versions.flatMap((version) => listDrafts(version.id));

    const chunks: ScanChunk[] = [
      { text: transcript.text, source: "transcript" },
      { text: cutText, source: "transcript" },
      { text: captionText, source: "caption" },
      {
        text: [video.title, batch?.product, batch?.price, batch?.action]
          .filter(Boolean)
          .join(" "),
        source: "metadata",
      },
    ];

    for (const cue of cues) {
      chunks.push({
        text: cue.text,
        source: "caption",
        timestamp: cue.start,
      });
    }
    for (const draft of drafts) {
      chunks.push({
        text: `${draft.title} ${draft.body}`,
        source: "caption",
      });
    }

    const mediaPath = video.output_path || video.source_path;
    let ocrAvailable = false;
    let ocrError: string | null = null;
    if (mediaPath) {
      const duration = video.output_duration_sec || video.duration_sec || 0;
      const ocr = await ocrVideoFrames(
        mediaPath,
        videoDir(videoId),
        sampleTimestamps(duration),
      );
      ocrAvailable = ocr.available;
      ocrError = ocr.error;
      for (const chunk of ocr.chunks) {
        chunks.push({
          text: chunk.text,
          source: "ocr",
          timestamp: chunk.timestamp,
        });
      }
    }

    const result = scanChunks(chunks, {
      ocrAvailable,
      error: ocrError,
    });
    for (const finding of result.findings) {
      if (finding.timestamp != null) continue;
      const cue = cues.find((item) =>
        item.text.toLowerCase().includes(finding.snippet.slice(0, 4).toLowerCase()),
      );
      if (cue) {
        finding.timestamp = cue.start;
        continue;
      }
      const word = transcript.words.find((item) => item.text.trim().length >= 3);
      if (word && finding.source === "transcript") finding.timestamp = word.start;
    }
    if (ocrError && result.status === "clean") {
      result.status = "error";
      result.error = ocrError;
    }
    updateVideo(videoId, {
      privacy_json: JSON.stringify(result),
      privacy_ack: result.status === "clean" ? 1 : 0,
    });
    return result;
  } catch (error) {
    const result = scanChunks([], {
      error: error instanceof Error ? error.message : "Privacy scan failed",
    });
    result.status = "error";
    updateVideo(videoId, {
      privacy_json: JSON.stringify(result),
      privacy_ack: 0,
    });
    return result;
  }
}

export function readPrivacyScan(videoId: string): PrivacyScanResult | null {
  const video = getVideo(videoId);
  if (!video) return null;
  return parsePrivacyScan(video.privacy_json);
}
