import { NextResponse } from "next/server";
import { addManualCut, restoreCut } from "@/lib/edit/restore";
import type { EditSegment } from "@/lib/edit/types";
import { jsonError } from "@/lib/http";
import { getVideo, listSegments, replaceSegments, updateVideo } from "@/lib/repo";
import { dropFinishedVersions } from "@/lib/seller/store";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Invalid video id");
  }
  const video = getVideo(id);
  if (!video) return jsonError("Video not found", 404);

  const body = (await request.json()) as {
    restoreId?: string;
    addCut?: { start: number; end: number; label?: string };
    segments?: EditSegment[];
  };

  let segments = listSegments(id);
  if (body.restoreId) {
    segments = restoreCut(segments, body.restoreId);
  }
  if (body.addCut) {
    segments = addManualCut(
      segments,
      Number(body.addCut.start),
      Number(body.addCut.end),
      body.addCut.label || "Manual cut",
    );
  }
  if (body.segments) {
    segments = body.segments;
  }
  replaceSegments(id, video.version, segments);
  dropFinishedVersions(id);
  updateVideo(id, { approved_version: null, status: "ready_for_review" });
  return NextResponse.json({ segments, approvalCleared: true });
}
