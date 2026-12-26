import { getVideo, parseTranscript, updateVideo } from "../repo";
import { dropFinishedVersions } from "../seller/store";
import { redactSensitiveText } from "./scan";
import { runPrivacyScan } from "./runScan";

export async function redactVideoPrivacy(videoId: string): Promise<void> {
  const video = getVideo(videoId);
  if (!video) throw new Error("Video not found");
  const transcript = parseTranscript(video);
  const words = transcript.words.map((word) => ({
    ...word,
    text: redactSensitiveText(word.text),
  }));
  const text = redactSensitiveText(transcript.text);
  updateVideo(videoId, {
    transcript_json: JSON.stringify({ text, words }),
    privacy_ack: 0,
    approved_version: null,
    status: video.status === "approved" ? "ready_for_review" : video.status,
  });
  dropFinishedVersions(videoId);
  await runPrivacyScan(videoId);
}
