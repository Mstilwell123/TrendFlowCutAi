import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { v4 as uuid } from "uuid";
import { jsonError } from "@/lib/http";
import { runPipeline } from "@/lib/pipeline/run";
import { insertSourceFile, insertVideo } from "@/lib/repo";
import {
  addBatchItem,
  insertBatch,
  saveOffer,
  updateBatch,
} from "@/lib/seller/store";
import { ensureDataDirs, videoDir } from "@/lib/storage";
import { runCommand } from "@/lib/ffmpeg";

export const runtime = "nodejs";
export const maxDuration = 300;

const SAMPLE_OFFER = {
  product: "Magnetic wristband",
  price: "$24",
  action: "Comment BAND",
};

async function makeSampleClip(dest: string): Promise<void> {
  const work = path.dirname(dest);
  const wav = path.join(work, "sample.wav");
  const script = [
    "Hey everyone, um, today I want to show you this magnetic wristband.",
    "If you have ever dropped a screw off a ladder, you need this.",
    "It holds your screws while you work.",
  ].join(" ");
  await runCommand("espeak-ng", ["-v", "en-us", "-s", "140", "-w", wav, script]);
  await runCommand("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "color=c=0xC4A574:s=720x1280:d=12",
    "-i",
    wav,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "aac",
    "-shortest",
    dest,
  ]);
}

async function processBatch(videoId: string, batchId: string) {
  try {
    await runPipeline(videoId);
    updateBatch(batchId, "ready");
  } catch {
    updateBatch(batchId, "failed");
  }
}

export async function POST() {
  try {
    ensureDataDirs();
    saveOffer(SAMPLE_OFFER);
    const batchId = insertBatch(SAMPLE_OFFER);
    const videoId = uuid();
    insertVideo({
      id: videoId,
      title: "Magnetic wristband 1",
      mode: "seller",
    });
    const dir = videoDir(videoId);
    const dest = path.join(dir, "upload_0.mp4");
    await makeSampleClip(dest);
    if (!fs.existsSync(dest)) return jsonError("Could not make the sample clip", 500);
    insertSourceFile({
      id: uuid(),
      videoId,
      path: dest,
      originalName: "sample-pitch.mp4",
      sortOrder: 0,
    });
    addBatchItem(batchId, videoId, 0);
    void processBatch(videoId, batchId);
    return NextResponse.json({ id: batchId, videoId, status: "processing" });
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Sample pitch failed", 500);
  }
}
