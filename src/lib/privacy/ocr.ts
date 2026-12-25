import fs from "node:fs";
import path from "node:path";
import { runCommand } from "../ffmpeg";

export async function tesseractAvailable(): Promise<boolean> {
  try {
    await runCommand("tesseract", ["--version"], { timeoutMs: 8000 });
    return true;
  } catch {
    return false;
  }
}

export async function ocrImage(imagePath: string): Promise<string> {
  const { stdout } = await runCommand("tesseract", [imagePath, "stdout", "-l", "eng"], {
    timeoutMs: 20000,
  });
  return stdout.replace(/\s+/g, " ").trim();
}

export async function extractFrame(
  videoPath: string,
  atSec: number,
  dest: string,
): Promise<void> {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  await runCommand("ffmpeg", [
    "-y",
    "-ss",
    String(Math.max(0, atSec)),
    "-i",
    videoPath,
    "-frames:v",
    "1",
    "-q:v",
    "3",
    dest,
  ]);
}

export async function ocrVideoFrames(
  videoPath: string,
  workDir: string,
  timestamps: number[],
): Promise<{ available: boolean; chunks: { text: string; timestamp: number }[]; error: string | null }> {
  const available = await tesseractAvailable();
  if (!available) {
    return { available: false, chunks: [], error: null };
  }
  const chunks: { text: string; timestamp: number }[] = [];
  try {
    for (const [index, timestamp] of timestamps.entries()) {
      const framePath = path.join(workDir, `ocr_${index}.jpg`);
      await extractFrame(videoPath, timestamp, framePath);
      const text = await ocrImage(framePath);
      if (text) chunks.push({ text, timestamp });
    }
    return { available: true, chunks, error: null };
  } catch (error) {
    return {
      available: true,
      chunks,
      error: error instanceof Error ? error.message : "OCR failed",
    };
  }
}
