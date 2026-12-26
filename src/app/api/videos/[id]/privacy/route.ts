import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { redactVideoPrivacy } from "@/lib/privacy/redact";
import { readPrivacyScan, runPrivacyScan } from "@/lib/privacy/runScan";
import { getVideo, updateVideo } from "@/lib/repo";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 120;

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
  const rescan = new URL(request.url).searchParams.get("rescan") === "1";
  const scan = rescan ? await runPrivacyScan(id) : readPrivacyScan(id) || (await runPrivacyScan(id));
  const fresh = getVideo(id);
  return NextResponse.json({
    scan,
    acknowledged: Boolean(fresh?.privacy_ack),
  });
}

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
    action?: "ack" | "redact" | "rescan";
  };
  try {
    if (body.action === "redact") {
      await redactVideoPrivacy(id);
    } else if (body.action === "rescan") {
      await runPrivacyScan(id);
    } else if (body.action === "ack") {
      if (!readPrivacyScan(id)) await runPrivacyScan(id);
      updateVideo(id, { privacy_ack: 1 });
    } else {
      return jsonError("Action must be ack, redact, or rescan");
    }
    const fresh = getVideo(id);
    return NextResponse.json({
      scan: readPrivacyScan(id),
      acknowledged: Boolean(fresh?.privacy_ack),
    });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Privacy update failed", 500);
  }
}
