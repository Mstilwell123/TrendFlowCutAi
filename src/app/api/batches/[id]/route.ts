import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getVideo } from "@/lib/repo";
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
      demos: listDemoMarkers(videoId),
      versions,
    };
  });

  return NextResponse.json({
    batch,
    videos,
    sending: sendingState(),
  });
}
