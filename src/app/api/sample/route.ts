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
  product: "Travel mug",
  price: "$18",
  action: "Tap the shop link",
};

async function makeSampleClip(dest: string): Promise<void> {
  const work = path.dirname(dest);
  const wav = path.join(work, "sample.wav");
  const ssml = path.join(work, "sample.ssml");
  fs.writeFileSync(
    ssml,
    `<speak>
      Hey everyone, <break time="300ms"/> um, <break time="250ms"/> today I want to show you this travel mug.
      <break time="1400ms"/>
      It keeps a drink hot on the way to work.
      <break time="900ms"/>
      The lid seals tight, and I use it every morning.
    </speak>`,
  );
  await runCommand("espeak-ng", ["-v", "en-us", "-s", "140", "-m", "-f", ssml, "-w", wav]);
  await runCommand("ffmpeg", [
    "-y",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=size=720x1280:rate=30",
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
      title: "Sample pitch 1",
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
