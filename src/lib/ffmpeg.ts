import { spawn } from "node:child_process";

export function runCommand(
  command: string,
  args: string[],
  options?: { timeoutMs?: number },
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error(`${command} timed out`));
    }, options?.timeoutMs ?? 180000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const cleaned = stderr
          .split("\n")
          .filter(
            (line) =>
              line.trim() &&
              !line.includes("no version information available"),
          )
          .join(" ")
          .trim();
        reject(
          new Error(
            `${command} exited ${code}: ${cleaned.slice(-800) || stdout.slice(-400)}`,
          ),
        );
      }
    });
  });
}

export async function ffprobeJson(filePath: string): Promise<{
  duration: number;
  width: number;
  height: number;
}> {
  const { stdout } = await runCommand("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration:stream=width,height,codec_type",
    "-of",
    "json",
    filePath,
  ]);
  const parsed = JSON.parse(stdout) as {
    format?: { duration?: string };
    streams?: { codec_type?: string; width?: number; height?: number }[];
  };
  const video = parsed.streams?.find((stream) => stream.codec_type === "video");
  return {
    duration: Number(parsed.format?.duration || 0),
    width: Number(video?.width || 0),
    height: Number(video?.height || 0),
  };
}

export async function extractWav(inputPath: string, wavPath: string): Promise<void> {
  await runCommand("ffmpeg", [
    "-y",
    "-i",
    inputPath,
    "-ac",
    "1",
    "-ar",
    "16000",
    "-vn",
    wavPath,
  ]);
}

export function parseSilenceDetect(stderr: string): { start: number; end: number }[] {
  const starts: number[] = [];
  const ranges: { start: number; end: number }[] = [];
  for (const line of stderr.split("\n")) {
    const startMatch = line.match(/silence_start:\s*([0-9.]+)/);
    if (startMatch) starts.push(Number(startMatch[1]));
    const endMatch = line.match(/silence_end:\s*([0-9.]+)/);
    if (endMatch && starts.length > 0) {
      const start = starts.shift() as number;
      ranges.push({ start, end: Number(endMatch[1]) });
    }
  }
  return ranges;
}

export async function ffmpegSilenceDetect(
  wavPath: string,
): Promise<{ start: number; end: number }[]> {
  const { stderr } = await runCommand("ffmpeg", [
    "-i",
    wavPath,
    "-af",
    "silencedetect=noise=-35dB:d=0.35",
    "-f",
    "null",
    "-",
  ]);
  return parseSilenceDetect(stderr);
}
