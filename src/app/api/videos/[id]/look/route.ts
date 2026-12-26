import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { parseMotionTitle } from "@/lib/motion/titles";
import { getVideo, updateVideo } from "@/lib/repo";
import { dropFinishedVersions } from "@/lib/seller/store";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

const CAPTION_STYLES = new Set(["clean", "bold", "boxed"]);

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
    motionTitle?: string;
  };
  const patch: { caption_style?: string; motion_title?: string } = {};
  if (body.captionStyle) {
    if (!CAPTION_STYLES.has(body.captionStyle)) {
      return jsonError("Caption style must be clean, bold, or boxed");
    }
    patch.caption_style = body.captionStyle;
  }
  if (body.motionTitle !== undefined) {
    patch.motion_title = parseMotionTitle(body.motionTitle);
  }
  if (!patch.caption_style && !patch.motion_title) {
    return jsonError("Choose a caption style or motion title");
  }
  updateVideo(id, { ...patch, approved_version: null, status: "ready_for_review" });
  dropFinishedVersions(id);
  const fresh = getVideo(id);
  return NextResponse.json({
    captionStyle: fresh?.caption_style || "clean",
    motionTitle: parseMotionTitle(fresh?.motion_title),
  });
}
