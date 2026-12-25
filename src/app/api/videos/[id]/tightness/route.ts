import { NextResponse } from "next/server";
import { parseTightness } from "@/lib/edit/tightness";
import { jsonError } from "@/lib/http";
import { replanWithTightness } from "@/lib/pipeline/run";
import { getVideo } from "@/lib/repo";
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
  if (!getVideo(id)) return jsonError("Video not found", 404);
  const body = (await request.json().catch(() => ({}))) as { tightness?: string };
  try {
    await replanWithTightness(id, parseTightness(body.tightness));
    return NextResponse.json({ ok: true, tightness: parseTightness(body.tightness) });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Could not recut", 500);
  }
}
