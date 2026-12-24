import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { updateVideo } from "@/lib/repo";
import { draftUsesOnlyGivenFacts } from "@/lib/seller/facts";
import {
  batchForVideo,
  clearVideoApprovals,
  getEditVersion,
  updateDraft,
} from "@/lib/seller/store";
import { PLATFORM_LIMITS, PLATFORMS, type Platform } from "@/lib/seller/types";
import { getVideo, parseTranscript } from "@/lib/repo";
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
    return jsonError("Invalid version id");
  }
  const version = getEditVersion(id);
  if (!version) return jsonError("Version not found", 404);
  const batch = batchForVideo(version.video_id);
  const video = getVideo(version.video_id);
  if (!batch || !video) return jsonError("Batch not found", 404);

  const body = (await request.json()) as {
    platform?: string;
    title?: string;
    body?: string;
  };
  if (!body.platform || !PLATFORMS.includes(body.platform as Platform)) {
    return jsonError("Choose one of the six platforms.");
  }
  const platform = body.platform as Platform;
  const title = String(body.title || "");
  const text = String(body.body || "");
  const limit = PLATFORM_LIMITS[platform];
  if (text.length > limit.body) {
    return jsonError(`${limit.label} posts can be at most ${limit.body} characters.`);
  }
  if (limit.title && title.length > limit.title) {
    return jsonError(`${limit.label} titles can be at most ${limit.title} characters.`);
  }

  const offer = {
    product: batch.product,
    price: batch.price,
    action: batch.action,
  };
  if (!draftUsesOnlyGivenFacts(`${title}\n${text}`, offer, parseTranscript(video).text)) {
    return jsonError("That draft adds a fact you did not enter or say.");
  }

  updateDraft(id, platform, text, title);
  clearVideoApprovals(version.video_id);
  updateVideo(version.video_id, {
    approved_version: null,
    status: "ready_for_review",
  });
  return NextResponse.json({ saved: true, approvalCleared: true });
}
