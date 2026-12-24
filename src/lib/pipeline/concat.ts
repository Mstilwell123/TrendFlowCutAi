import fs from "node:fs";
import path from "node:path";
import { runCommand } from "../ffmpeg";

export async function concatSources(
  inputs: string[],
  outputPath: string,
): Promise<void> {
  if (inputs.length === 1) {
    fs.copyFileSync(inputs[0], outputPath);
    return;
  }

  const listPath = `${outputPath}.txt`;
  const normalized: string[] = [];
  for (let i = 0; i < inputs.length; i += 1) {
    const normalizedPath = path.join(
      path.dirname(outputPath),
      `clip_${i}.mp4`,
    );
    await runCommand("ffmpeg", [
      "-y",
      "-i",
      inputs[i],
      "-vf",
      "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-c:a",
      "aac",
      "-ar",
      "44100",
      "-ac",
      "2",
      normalizedPath,
    ]);
    normalized.push(normalizedPath);
  }

  fs.writeFileSync(
    listPath,
    normalized.map((file) => `file '${file.replace(/'/g, "'\\''")}'`).join("\n"),
  );
  await runCommand("ffmpeg", [
    "-y",
    "-f",
    "concat",
    "-safe",
    "0",
    "-i",
    listPath,
    "-c",
    "copy",
    outputPath,
  ]);
}
