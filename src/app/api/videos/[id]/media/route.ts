import fs from "node:fs";
import { jsonError, streamFile } from "@/lib/http";
import { getVideo } from "@/lib/repo";
import { assertInsideData, safeId } from "@/lib/storage";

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

  const kind = new URL(request.url).searchParams.get("kind") || "output";
  const filePath = kind === "source" ? video.source_path : video.output_path;
  if (!filePath || !fs.existsSync(filePath)) {
    return jsonError("File not ready", 404);
  }
  const safePath = assertInsideData(filePath);
  return streamFile(safePath, "video/mp4", request.headers.get("range"));
}
