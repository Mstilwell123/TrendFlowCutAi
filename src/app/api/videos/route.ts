import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { runPipeline } from "@/lib/pipeline/run";
import {
  insertSourceFile,
  insertVideo,
  listVideos,
  usageMinutes,
} from "@/lib/repo";
import { ensureDataDirs, videoDir } from "@/lib/storage";
import { jsonError } from "@/lib/http";
import { v4 as uuid } from "uuid";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED = new Set([".mp4", ".mov", ".webm", ".mkv", ".m4v"]);

export async function GET() {
  return NextResponse.json({ videos: listVideos() });
}

export async function POST(request: Request) {
  ensureDataDirs();
  const form = await request.formData();
  const files = form.getAll("files").filter((item): item is File => item instanceof File);
  if (files.length === 0) return jsonError("Upload at least one clip");

  const used = usageMinutes();
  if (used >= config.proposedMonthlyMinuteCap) {
    return jsonError(
      `Preview usage cap reached (${config.proposedMonthlyMinuteCap} minutes). Failed jobs do not count.`,
      402,
    );
  }

  const maxBytes = config.editorMaxMb * 1024 * 1024;
  for (const file of files) {
    const ext = path.extname(file.name || "").toLowerCase();
    if (!ALLOWED.has(ext)) {
      return jsonError(`Unsupported file type: ${file.name}`);
    }
    if (file.size > maxBytes) {
      return jsonError(`Each clip must be under ${config.editorMaxMb} MB`);
    }
  }

  const videoId = uuid();
  const title =
    String(form.get("title") || files[0].name || "Untitled clip").slice(0, 120);
  insertVideo({
    id: videoId,
    title,
    mode: files.length > 1 ? "multi" : "single",
  });

  const dir = videoDir(videoId);
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const ext = path.extname(file.name || ".mp4").toLowerCase() || ".mp4";
    const dest = path.join(dir, `upload_${i}${ext}`);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(dest, buffer);
    insertSourceFile({
      id: uuid(),
      videoId,
      path: dest,
      originalName: file.name || `clip-${i + 1}${ext}`,
      sortOrder: i,
    });
  }

  void runPipeline(videoId).catch(() => undefined);
  return NextResponse.json({ id: videoId, status: "processing" });
}
