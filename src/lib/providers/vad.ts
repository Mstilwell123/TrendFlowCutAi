import fs from "node:fs";
import path from "node:path";
import { config } from "../config";
import { ffmpegSilenceDetect, runCommand } from "../ffmpeg";
import type { TimeRange } from "../edit/types";

export type VadResult = {
  provider: string;
  mode: "live" | "fallback";
  silences: TimeRange[];
};

export async function detectSilences(wavPath: string): Promise<VadResult> {
  const script = path.join(process.cwd(), "python", "silero_vad.py");
  if (fs.existsSync(config.sileroModelPath) && fs.existsSync(config.pythonBin)) {
    try {
      const { stdout } = await runCommand(
        config.pythonBin,
        [script, wavPath, config.sileroModelPath],
        { timeoutMs: 120000 },
      );
      const payload = JSON.parse(stdout) as { silences?: TimeRange[] };
      return {
        provider: "silero-vad",
        mode: "live",
        silences: payload.silences || [],
      };
    } catch {
      // Fall through to FFmpeg silencedetect.
    }
  }

  const silences = await ffmpegSilenceDetect(wavPath);
  return {
    provider: "ffmpeg-silencedetect",
    mode: "fallback",
    silences,
  };
}
