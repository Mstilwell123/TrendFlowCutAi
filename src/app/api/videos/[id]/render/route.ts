import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { rerenderVideo } from "@/lib/pipeline/run";
import { parseMotionTitle } from "@/lib/motion/titles";
import { privacyExportBlock } from "@/lib/privacy/gate";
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
    motionTitle?: string;
  };
  try {
    const blocked = await privacyExportBlock(id);
    if (blocked) return jsonError(blocked, 409);
    await rerenderVideo(
      id,
      listSegments(id),
      body.captionStyle,
      body.quality,
      body.motionTitle ? parseMotionTitle(body.motionTitle) : undefined,
    );
    return NextResponse.json({ ok: true, video: getVideo(id) });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Render failed", 500);
  }
}
