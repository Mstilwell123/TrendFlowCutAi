import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { jsonError } from "@/lib/http";
import { getVideo, updateVideo, upsertKit } from "@/lib/repo";
import { privacyExportBlock } from "@/lib/privacy/gate";
import { currentApprovalHash } from "@/lib/seller/currentHash";
import {
  approveVersion,
  getEditVersion,
  listDrafts,
  withdrawApproval,
} from "@/lib/seller/store";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Invalid version id");
  }
  const version = getEditVersion(id);
  if (!version || !version.output_path) {
    return jsonError("This version is not ready to approve", 404);
  }
  const blocked = await privacyExportBlock(version.video_id);
  if (blocked) return jsonError(blocked, 409);
  const hash = currentApprovalHash(id);
  if (!hash) return jsonError("Could not lock this video and its captions");

  const sendKey = version.send_key || uuid();
  approveVersion(id, hash, sendKey);

  const video = getVideo(version.video_id);
  if (video) {
    updateVideo(video.id, {
      status: "approved",
      approved_version: video.version,
      output_path: version.output_path,
      output_duration_sec: version.duration_sec,
    });
    const drafts = listDrafts(id);
    const tiktok = drafts.find((draft) => draft.platform === "tiktok");
    upsertKit({
      videoId: video.id,
      version: video.version,
      captionText: tiktok?.body || version.caption_text,
      hashtags: "",
    });
  }

  return NextResponse.json({
    approved: true,
    sendKey,
    approvalHash: hash,
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Invalid version id");
  }
  const version = getEditVersion(id);
  if (!version) return jsonError("Version not found", 404);
  withdrawApproval(version.video_id);
  updateVideo(version.video_id, { approved_version: null, status: "ready_for_review" });
  return NextResponse.json({ approved: false });
}
