import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import {
  getKit,
  getVideo,
  latestJobForVideo,
  latestReview,
  listJobSteps,
  listSegments,
  parseTranscript,
} from "@/lib/repo";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Invalid video id", 400);
  }
  const video = getVideo(id);
  if (!video) return jsonError("Video not found", 404);
  const job = latestJobForVideo(id);
  return NextResponse.json({
    video,
    segments: listSegments(id),
    transcript: parseTranscript(video),
    job,
    steps: job ? listJobSteps(job.id) : [],
    review: latestReview(id) ?? null,
    kit: getKit(id) ?? null,
    providers: video.providers_json ? JSON.parse(video.providers_json) : null,
  });
}
