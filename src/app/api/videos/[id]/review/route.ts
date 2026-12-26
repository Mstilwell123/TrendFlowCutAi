import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { privacyExportBlock } from "@/lib/privacy/gate";
import { getVideo, insertReview, updateVideo } from "@/lib/repo";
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
  if (!video.output_path || video.version < 1) {
    return jsonError("This video has no finished edit to review");
  }

  const body = (await request.json()) as {
    decision?: "approve" | "improve" | "skip";
    note?: string;
  };
  if (!body.decision || !["approve", "improve", "skip"].includes(body.decision)) {
    return jsonError("Decision must be approve, improve, or skip");
  }

  insertReview({
    videoId: id,
    version: video.version,
    decision: body.decision,
    note: body.note,
  });

  if (body.decision === "approve") {
    const blocked = await privacyExportBlock(id);
    if (blocked) return jsonError(blocked, 409);
    updateVideo(id, {
      status: "approved",
      approved_version: video.version,
      improve_note: null,
    });
  } else if (body.decision === "improve") {
    updateVideo(id, {
      status: "needs_changes",
      approved_version: null,
      improve_note: body.note || "Please revise this edit.",
    });
  } else {
    updateVideo(id, {
      status: "skipped",
      approved_version: null,
    });
  }

  return NextResponse.json({ video: getVideo(id) });
}
