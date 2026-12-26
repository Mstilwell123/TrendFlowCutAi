import { getVideo } from "../repo";
import { parsePrivacyScan, privacyNeedsReview } from "./scan";
import { runPrivacyScan } from "./runScan";

export async function privacyExportBlock(videoId: string): Promise<string | null> {
  const video = getVideo(videoId);
  if (!video) return "Video not found";
  let scan = parsePrivacyScan(video.privacy_json);
  if (!scan) {
    scan = await runPrivacyScan(videoId);
  }
  const fresh = getVideo(videoId);
  const acknowledged = Boolean(fresh?.privacy_ack);
  if (!privacyNeedsReview(scan, acknowledged)) return null;
  if (scan.status === "error") {
    return "Privacy scan hit an error. Review it on Check the cut before export.";
  }
  return "Sensitive info was flagged. Review, redact, or acknowledge it on Check the cut before export.";
}
