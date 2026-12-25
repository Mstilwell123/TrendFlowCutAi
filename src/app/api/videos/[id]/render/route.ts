import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { rerenderVideo } from "@/lib/pipeline/run";
import { getVideo, listSegments } from "@/lib/repo";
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
    return jsonError("Invalid video id");
  }
  const video = getVideo(id);
  if (!video) return jsonError("Video not found", 404);
  const body = (await request.json().catch(() => ({}))) as {
    captionStyle?: string;
    quality?: string;
  };
  try {
    await rerenderVideo(id, listSegments(id), body.captionStyle, body.quality);
    return NextResponse.json({ ok: true, video: getVideo(id) });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Render failed", 500);
  }
}
