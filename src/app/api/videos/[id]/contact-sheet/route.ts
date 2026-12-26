import fs from "node:fs";
import { NextResponse } from "next/server";
import { generateContactSheet, parseContactSheet } from "@/lib/edit/contactSheet";
import { jsonError, streamFile } from "@/lib/http";
import { getVideo, listSegments, updateVideo } from "@/lib/repo";
import { assertInsideData, safeId, videoDir } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 120;

async function ensureSheet(videoId: string) {
  const video = getVideo(videoId);
  if (!video) return null;
  const stored = parseContactSheet(video.contact_sheet_json);
  if (stored?.status === "ready" && stored.imagePath && fs.existsSync(stored.imagePath)) {
    return stored;
  }
  const mediaPath = video.output_path || video.source_path;
  if (!mediaPath || !fs.existsSync(mediaPath)) {
    return stored;
  }
  const sheet = await generateContactSheet({
    videoPath: mediaPath,
    workDir: videoDir(videoId),
    duration: video.duration_sec || video.output_duration_sec || 0,
    segments: listSegments(videoId),
  });
  updateVideo(videoId, { contact_sheet_json: JSON.stringify(sheet) });
  return sheet;
}

export async function GET(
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

  try {
    const sheet = await ensureSheet(id);
    const url = new URL(request.url);
    if (url.searchParams.get("meta") === "1") {
      return NextResponse.json({ contactSheet: sheet });
    }
    if (!sheet?.imagePath || !fs.existsSync(sheet.imagePath)) {
      return jsonError(sheet?.error || "Contact sheet is not ready", sheet?.status === "empty" ? 404 : 409);
    }
    return streamFile(assertInsideData(sheet.imagePath), "image/jpeg", null);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Contact sheet failed", 500);
  }
}
