import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getVideo, parseTranscript, updateVideo } from "@/lib/repo";
import { writePostDrafts } from "@/lib/providers/writer";
import {
  clearVideoApprovals,
  getBatch,
  listBatchVideoIds,
  listEditVersions,
  replaceDrafts,
  saveOffer,
  updateBatchOffer,
} from "@/lib/seller/store";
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
    return jsonError("Invalid batch id");
  }
  const batch = getBatch(id);
  if (!batch) return jsonError("Batch not found", 404);

  const body = (await request.json()) as {
    product?: string;
    price?: string;
    action?: string;
  };
  const offer = {
    product: String(body.product || "").trim(),
    price: String(body.price || "").trim(),
    action: String(body.action || "").trim(),
  };
  if (!offer.product || !offer.price || !offer.action) {
    return jsonError("Add what you sell, the price, and what buyers should do.");
  }

  updateBatchOffer(id, offer);
  saveOffer(offer);

  for (const videoId of listBatchVideoIds(id)) {
    clearVideoApprovals(videoId);
    const video = getVideo(videoId);
    if (video) {
      updateVideo(videoId, { approved_version: null, status: "ready_for_review" });
    }
    const parsed = video ? parseTranscript(video) : { text: "", words: [] };
    const { listSegments } = await import("@/lib/repo");
    const { activeCutTranscript } = await import("@/lib/edit/cutTranscript");
    const transcript = video
      ? activeCutTranscript(parsed.words, listSegments(video.id)) || parsed.text
      : "";
    const written = await writePostDrafts(offer, transcript);
    for (const version of listEditVersions(videoId)) {
      replaceDrafts(version.id, written.drafts);
    }
  }

  return NextResponse.json({ offer, approvalCleared: true });
}
