import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getVideo, listSegments, parseTranscript } from "@/lib/repo";
import { activeCutTranscript, transcriptTokens } from "@/lib/edit/cutTranscript";
import { getVideoAnalysis } from "@/lib/edit/analysisStore";
import { parseContactSheet } from "@/lib/edit/contactSheet";
import { parseMotionTitle } from "@/lib/motion/titles";
import { parsePrivacyScan } from "@/lib/privacy/scan";
import { sendingState } from "@/lib/providers/bulkpublish";
import {
  getBatch,
  listBatchVideoIds,
  listDemoMarkers,
  listDrafts,
  listEditVersions,
  listSendAttempts,
} from "@/lib/seller/store";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Invalid batch id");
  }
  const batch = getBatch(id);
  if (!batch) return jsonError("Batch not found", 404);

  const videos = listBatchVideoIds(id).map((videoId) => {
    const video = getVideo(videoId);
    const segments = listSegments(videoId);
    const transcript = video ? parseTranscript(video) : { text: "", words: [] };
    const versions = listEditVersions(videoId).map((version) => ({
      ...version,
      approved: Boolean(version.approved),
      drafts: listDrafts(version.id),
      sends: version.send_key ? listSendAttempts(version.send_key) : [],
      media: `/api/videos/${videoId}/media?kind=seller&version=${version.version_index}`,
    }));
    return {
      id: videoId,
      title: video?.title || "Video",
      status: video?.status || "missing",
      error: video?.error || null,
      duration: video?.duration_sec || 0,
      outputDuration: video?.output_duration_sec || 0,
      media: `/api/videos/${videoId}/media?kind=output`,
      sourceMedia: `/api/videos/${videoId}/media?kind=source`,
      demos: listDemoMarkers(videoId),
      segments,
      tokens: transcriptTokens(transcript.words, segments),
      activeCutText: activeCutTranscript(transcript.words, segments),
      tightness: getVideoAnalysis(videoId).tightness,
      captionStyle: video?.caption_style || "clean",
      motionTitle: parseMotionTitle(video?.motion_title),
      privacy: parsePrivacyScan(video?.privacy_json) || {
        status: "clean",
        findings: [],
        scannedAt: "",
        sources: [],
        ocrAvailable: false,
        error: null,
      },
      privacyAck: Boolean(video?.privacy_ack),
      contactSheet: parseContactSheet(video?.contact_sheet_json) || {
        status: video?.source_path ? "loading" : "empty",
        frames: [],
        columns: 4,
        rows: 0,
        imagePath: null,
        error: null,
      },
      contactSheetMedia: `/api/videos/${videoId}/contact-sheet`,
      versions,
    };
  });

  return NextResponse.json({
    batch,
    videos,
    sending: sendingState(),
  });
}
