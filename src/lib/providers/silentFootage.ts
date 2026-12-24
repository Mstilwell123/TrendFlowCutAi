import fs from "node:fs";
import path from "node:path";
import { runCommand } from "../ffmpeg";
import type { TimeRange } from "../edit/types";
import { grokConfig, grokVisionJson } from "./grok";

export type SilentCheck = {
  provider: string;
  mode: "live" | "fallback";
  demos: TimeRange[];
};

async function frameJpeg(
  sourcePath: string,
  atSec: number,
  dest: string,
): Promise<string> {
  await runCommand("ffmpeg", [
    "-y",
    "-ss",
    String(Math.max(0, atSec)),
    "-i",
    sourcePath,
    "-frames:v",
    "1",
    "-q:v",
    "4",
    dest,
  ]);
  return fs.readFileSync(dest).toString("base64");
}

export async function checkSilentFootage(
  sourcePath: string,
  silences: TimeRange[],
  workDir: string,
  sellerMarkers: TimeRange[],
): Promise<SilentCheck> {
  if (!grokConfig()) {
    return {
      provider: "Demo marker fallback",
      mode: "fallback",
      demos: sellerMarkers,
    };
  }

  const found: TimeRange[] = [...sellerMarkers];
  try {
    for (const [index, silence] of silences.entries()) {
      if (silence.end - silence.start < 0.8) continue;
      const mid = (silence.start + silence.end) / 2;
      const framePath = path.join(workDir, `silence_${index}.jpg`);
      const image = await frameJpeg(sourcePath, mid, framePath);
      const verdict = await grokVisionJson<{ demo?: boolean }>(
        "You check silent footage. Return JSON {\"demo\":true} only when the frame shows a product being shown or demonstrated. Otherwise return {\"demo\":false}. Do not guess a product name.",
        "Is this silent moment a product demo?",
        image,
      );
      if (verdict.demo) found.push(silence);
    }
    return { provider: "Grok Bot", mode: "live", demos: found };
  } catch {
    return {
      provider: "Demo marker fallback",
      mode: "fallback",
      demos: sellerMarkers,
    };
  }
}
