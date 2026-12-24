import fs from "node:fs";
import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getKit, getVideo } from "@/lib/repo";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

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

  const approved =
    video.status === "approved" &&
    video.approved_version != null &&
    video.approved_version === video.version;
  if (!approved) {
    return jsonError(
      "Download kit is available only after Approve on this exact version",
      403,
    );
  }

  const kit = getKit(id);
  if (!kit || kit.version !== video.version) {
    return jsonError("Kit does not match the approved version", 409);
  }

  const part = new URL(request.url).searchParams.get("part") || "meta";
  if (part === "caption") {
    return new NextResponse(kit.caption_text, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${id}-caption.txt"`,
      },
    });
  }
  if (part === "hashtags") {
    return new NextResponse(kit.hashtags, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${id}-hashtags.txt"`,
      },
    });
  }
  if (part === "video") {
    if (!video.output_path || !fs.existsSync(video.output_path)) {
      return jsonError("Approved video file missing", 404);
    }
    const data = fs.readFileSync(video.output_path);
    return new NextResponse(data, {
      headers: {
        "Content-Type": "video/mp4",
        "Content-Disposition": `attachment; filename="${id}-approved.mp4"`,
      },
    });
  }

  return NextResponse.json({
    videoId: id,
    version: video.version,
    caption: kit.caption_text,
    hashtags: kit.hashtags,
    downloads: {
      video: `/api/videos/${id}/kit?part=video`,
      caption: `/api/videos/${id}/kit?part=caption`,
      hashtags: `/api/videos/${id}/kit?part=hashtags`,
    },
  });
}
