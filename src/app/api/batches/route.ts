import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { config } from "@/lib/config";
import { jsonError } from "@/lib/http";
import { runPipeline } from "@/lib/pipeline/run";
import { insertSourceFile, insertVideo, usageMinutes } from "@/lib/repo";
import {
  addBatchItem,
  insertBatch,
  latestBatch,
  replaceDemoMarkers,
  saveOffer,
  updateBatch,
} from "@/lib/seller/store";
import { ensureDataDirs, videoDir } from "@/lib/storage";

export const runtime = "nodejs";
export const maxDuration = 300;

const ALLOWED = new Set([".mp4", ".mov", ".webm", ".mkv", ".m4v"]);

async function processBatch(videoIds: string[], batchId: string) {
  try {
    for (const videoId of videoIds) {
      await runPipeline(videoId);
    }
    updateBatch(batchId, "ready");
  } catch {
    updateBatch(batchId, "failed");
  }
}

export async function GET() {
  const batch = latestBatch();
  return NextResponse.json({ batch: batch || null });
}

export async function POST(request: Request) {
  ensureDataDirs();
  const form = await request.formData();
  const files = form.getAll("files").filter((item): item is File => item instanceof File);
  if (files.length === 0) return jsonError("Film a video or choose up to 10 videos.");
  if (files.length > 10) return jsonError("A batch can hold up to 10 videos.");

  const offer = {
    product: String(form.get("product") || "").trim(),
    price: String(form.get("price") || "").trim(),
    action: String(form.get("action") || "").trim(),
  };
  if (!offer.product || !offer.price || !offer.action) {
    return jsonError("Add what you sell, the price, and what buyers should do.");
  }

  const used = usageMinutes();
  if (used >= config.proposedMonthlyMinuteCap) {
    return jsonError(
      `Preview usage cap reached (${config.proposedMonthlyMinuteCap} minutes). Failed jobs do not count.`,
      402,
    );
  }

  const maxBytes = config.editorMaxMb * 1024 * 1024;
  for (const file of files) {
    const ext = path.extname(file.name || "").toLowerCase() || ".webm";
    if (!ALLOWED.has(ext)) return jsonError(`Unsupported file type: ${file.name}`);
    if (file.size > maxBytes) {
      return jsonError(`Each video must be under ${config.editorMaxMb} MB`);
    }
  }

  saveOffer(offer);
  const batchId = insertBatch(offer);
  const videoIds: string[] = [];
  const demoStart = Number(form.get("demoStart"));
  const demoEnd = Number(form.get("demoEnd"));

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const videoId = uuid();
    insertVideo({
      id: videoId,
      title: `${offer.product} ${i + 1}`,
      mode: "seller",
    });
    const dir = videoDir(videoId);
    const ext = path.extname(file.name || ".webm").toLowerCase() || ".webm";
    const dest = path.join(dir, `upload_0${ext}`);
    fs.writeFileSync(dest, Buffer.from(await file.arrayBuffer()));
    insertSourceFile({
      id: uuid(),
      videoId,
      path: dest,
      originalName: file.name || `video-${i + 1}${ext}`,
      sortOrder: 0,
    });
    if (Number.isFinite(demoStart) && Number.isFinite(demoEnd) && demoEnd > demoStart) {
      replaceDemoMarkers(videoId, [{ start: demoStart, end: demoEnd }]);
    }
    addBatchItem(batchId, videoId, i);
    videoIds.push(videoId);
  }

  void processBatch(videoIds, batchId);
  return NextResponse.json({ id: batchId, status: "processing" });
}
