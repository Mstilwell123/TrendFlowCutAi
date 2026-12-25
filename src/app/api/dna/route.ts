import { NextResponse } from "next/server";
import { analyzeDna } from "@/lib/dna/analyze";
import { logManualPost } from "@/lib/dna/store";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";

export async function GET() {
  const snapshot = await analyzeDna();
  return NextResponse.json(snapshot);
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const platform = String(body.platform || "").trim();
  if (!platform) return jsonError("Pick a platform.");
  logManualPost({
    platform,
    title: String(body.title || ""),
    hook: String(body.hook || ""),
    videoId: body.videoId ? String(body.videoId) : null,
    views: body.views,
    likes: body.likes,
    comments: body.comments,
    shares: body.shares,
    saves: body.saves,
    linkClicks: body.linkClicks,
  });
  const snapshot = await analyzeDna();
  return NextResponse.json(snapshot);
}
