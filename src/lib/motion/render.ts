import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";
import { runCommand } from "../ffmpeg";
import {
  MOTION_TITLE_CONFIG,
  motionTitleCopy,
  motionTitleDocument,
  motionTitleFallbackText,
  parseMotionTitle,
  type MotionTitleCopy,
  type MotionTitleId,
} from "./titles";

function chromeBin(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    "/usr/local/bin/google-chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter((value): value is string => Boolean(value));
  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

async function screenshotHtml(htmlPath: string, pngPath: string): Promise<boolean> {
  const chrome = chromeBin();
  try {
    const browser = await chromium.launch({
      executablePath: chrome || undefined,
      args: ["--disable-gpu"],
    });
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
    await page.goto(`file://${htmlPath}`, { waitUntil: "load" });
    await page.screenshot({ path: pngPath, omitBackground: true });
    await browser.close();
    if (fs.existsSync(pngPath)) return true;
  } catch {
    // Fall through to the Chrome CLI screenshot, then to drawtext.
  }
  if (!chrome) return false;
  await new Promise<void>((resolve, reject) => {
    const child = spawn(
      chrome,
      [
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--default-background-color=00000000",
        `--screenshot=${pngPath}`,
        "--window-size=1080,1920",
        `file://${htmlPath}`,
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("Headless title render timed out"));
    }, 20000);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0 && fs.existsSync(pngPath)) resolve();
      else reject(new Error("Headless title render failed"));
    });
  });
  return fs.existsSync(pngPath);
}

async function overlayPng(
  videoPath: string,
  pngPath: string,
  outputPath: string,
  durationSec: number,
): Promise<void> {
  await runCommand(
    "ffmpeg",
    [
      "-y",
      "-i",
      videoPath,
      "-i",
      pngPath,
      "-filter_complex",
      `[1:v]scale=1080:1920,format=rgba[ov];[0:v][ov]overlay=0:0:enable='lte(t,${durationSec})'[vout]`,
      "-map",
      "[vout]",
      "-map",
      "0:a?",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-c:a",
      "copy",
      "-movflags",
      "+faststart",
      outputPath,
    ],
    { timeoutMs: 180000 },
  );
}

async function drawtextFallback(
  videoPath: string,
  outputPath: string,
  text: string,
  preset: MotionTitleId,
): Promise<void> {
  const config = MOTION_TITLE_CONFIG[preset];
  const escaped = text.replace(/\\/g, "\\\\").replace(/:/g, "\\:").replace(/'/g, "\\'");
  const y =
    config.placement === "top" ? "h*0.10" : config.placement === "bottom" ? "h*0.78" : "h*0.42";
  await runCommand(
    "ffmpeg",
    [
      "-y",
      "-i",
      videoPath,
      "-vf",
      `drawtext=text='${escaped}':fontcolor=white:fontsize=48:borderw=3:bordercolor=black:x=(w-text_w)/2:y=${y}:enable='lte(t,${config.durationSec})'`,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-c:a",
      "copy",
      "-movflags",
      "+faststart",
      outputPath,
    ],
    { timeoutMs: 180000 },
  );
}

export async function applyMotionTitle(options: {
  videoPath: string;
  workDir: string;
  preset: string;
  copy: MotionTitleCopy;
}): Promise<{ provider: string; mode: "live" | "fallback" | "none" }> {
  const preset = parseMotionTitle(options.preset);
  if (preset === "none" || !fs.existsSync(options.videoPath)) {
    return { provider: "none", mode: "none" };
  }

  const config = MOTION_TITLE_CONFIG[preset];
  const copy = motionTitleCopy(options.copy);
  const htmlPath = path.join(options.workDir, `motion_${preset}.html`);
  const pngPath = path.join(options.workDir, `motion_${preset}.png`);
  const tempPath = path.join(options.workDir, `motion_${preset}.mp4`);
  fs.writeFileSync(htmlPath, motionTitleDocument(preset, copy));

  try {
    const rendered = await screenshotHtml(htmlPath, pngPath);
    if (rendered) {
      await overlayPng(options.videoPath, pngPath, tempPath, config.durationSec);
      fs.copyFileSync(tempPath, options.videoPath);
      return { provider: "hyperframes-html", mode: "live" };
    }
  } catch {
    // Fall through to drawtext when headless render tooling is unavailable.
  }

  await drawtextFallback(
    options.videoPath,
    tempPath,
    motionTitleFallbackText(preset, copy),
    preset,
  );
  fs.copyFileSync(tempPath, options.videoPath);
  return { provider: "ffmpeg-drawtext", mode: "fallback" };
}
