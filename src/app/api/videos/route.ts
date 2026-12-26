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
import { consumeUpload, getUploadStatus } from "@/lib/uploads/chunked";
import { v4 as uuid } from "uuid";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED = new Set([".mp4", ".mov", ".webm", ".mkv", ".m4v"]);

export async function GET() {
  return NextResponse.json({ videos: listVideos() });
}

export async function POST(request: Request) {
  ensureDataDirs();
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return createFromUploads(request);
  }
  return createFromForm(request);
}

async function createFromUploads(request: Request) {
  const body = (await request.json()) as { uploadIds?: string[]; title?: string };
  const uploadIds = Array.isArray(body.uploadIds) ? body.uploadIds : [];
  if (uploadIds.length === 0) return jsonError("Upload at least one clip");

  const used = usageMinutes();
  if (used >= config.proposedMonthlyMinuteCap) {
    return jsonError(
      `Preview usage cap reached (${config.proposedMonthlyMinuteCap} minutes). Failed jobs do not count.`,
      402,
    );
  }

  const statuses = [];
  for (const uploadId of uploadIds) {
    try {
      const status = getUploadStatus(uploadId);
      if (status.status !== "complete") {
        return jsonError("Finish uploading every clip first.");
      }
      statuses.push(status);
    } catch {
      return jsonError("One of the uploaded clips is missing. Upload it again.");
    }
  }

  const videoId = uuid();
  const title = String(body.title || statuses[0].filename || "Untitled clip").slice(0, 120);
  insertVideo({
    id: videoId,
    title,
    mode: uploadIds.length > 1 ? "multi" : "single",
  });

  const dir = videoDir(videoId);
  for (let i = 0; i < uploadIds.length; i += 1) {
    const status = statuses[i];
    const ext = path.extname(status.filename || ".mp4").toLowerCase() || ".mp4";
    const dest = path.join(dir, `upload_${i}${ext}`);
    consumeUpload(uploadIds[i], dest);
    insertSourceFile({
      id: uuid(),
      videoId,
      path: dest,
      originalName: status.filename || `clip-${i + 1}${ext}`,
      sortOrder: i,
    });
  }

  void runPipeline(videoId).catch(() => undefined);
  return NextResponse.json({ id: videoId, status: "processing" });
}

async function createFromForm(request: Request) {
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
      return jsonError(
        `Each clip must be under ${config.editorMaxMb} MB for a single request. Large phone videos upload in pieces from the editor.`,
      );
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
