import { NextResponse } from "next/server";
import { latestReview, listVideos } from "@/lib/repo";

export const runtime = "nodejs";

export async function GET() {
  const videos = listVideos()
    .filter((video) =>
      ["ready_for_review", "needs_changes", "approved", "skipped"].includes(
        video.status,
      ),
    )
    .map((video) => ({
      ...video,
      review: latestReview(video.id) ?? null,
    }));
  return NextResponse.json({ videos });
}
