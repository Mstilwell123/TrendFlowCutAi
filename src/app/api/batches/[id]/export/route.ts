import { NextResponse } from "next/server";
import { parseQuality } from "@/lib/edit/cutFilter";
import { jsonError } from "@/lib/http";
import { rerenderVideo } from "@/lib/pipeline/run";
import { getVideo, listSegments } from "@/lib/repo";
import { privacyExportBlock } from "@/lib/privacy/gate";
import { getBatch, listBatchVideoIds } from "@/lib/seller/store";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(
  request: Request,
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
  const body = (await request.json().catch(() => ({}))) as { quality?: string };
  const quality = parseQuality(body.quality);
  const videoIds = listBatchVideoIds(id);
  const results = [];

  for (let index = 0; index < videoIds.length; index += 1) {
    const videoId = videoIds[index];
    const video = getVideo(videoId);
    if (!video) continue;
    const blocked = await privacyExportBlock(videoId);
    if (blocked) return jsonError(blocked, 409);
    await rerenderVideo(videoId, listSegments(videoId), undefined, quality);
    const fresh = getVideo(videoId);
    results.push({
      videoId,
      index: index + 1,
      total: videoIds.length,
      label: `Editing ${index + 1} of ${videoIds.length}`,
      status: fresh?.status || "missing",
      download: `/api/videos/${videoId}/media?kind=output`,
      duration: fresh?.output_duration_sec || 0,
    });
  }

  return NextResponse.json({
    quality,
    total: videoIds.length,
    results,
  });
}
