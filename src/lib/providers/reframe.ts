import path from "node:path";
import { config } from "../config";
import { runCommand } from "../ffmpeg";

export type CropPlan = {
  provider: string;
  mode: "live" | "fallback";
  crop: string;
  facesFound: number;
  centerX: number | null;
};

export async function planVerticalCrop(
  videoPath: string,
  width: number,
  height: number,
): Promise<CropPlan> {
  const targetRatio = 9 / 16;
  let centerX: number | null = null;
  let facesFound = 0;
  let provider = "center-crop";
  let mode: "live" | "fallback" = "fallback";

  try {
    const script = path.join(process.cwd(), "python", "detect_face.py");
    const { stdout } = await runCommand(config.pythonBin, [script, videoPath], {
      timeoutMs: 60000,
    });
    const payload = JSON.parse(stdout) as {
      faces_found?: number;
      center_x?: number | null;
    };
    facesFound = payload.faces_found || 0;
    centerX = payload.center_x ?? null;
    if (facesFound > 0 && centerX != null) {
      provider = "opencv-yunet-face";
      mode = "live";
    }
  } catch {
    provider = "center-crop";
    mode = "fallback";
  }

  if (width / height <= targetRatio + 0.02) {
    return {
      provider,
      mode,
      crop: `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920`,
      facesFound,
      centerX,
    };
  }

  const cropW = Math.round(height * targetRatio);
  const cropH = height;
  const idealX =
    centerX == null ? Math.round((width - cropW) / 2) : Math.round(centerX - cropW / 2);
  const x = Math.max(0, Math.min(width - cropW, idealX));
  return {
    provider,
    mode,
    crop: `crop=${cropW}:${cropH}:${x}:0,scale=1080:1920`,
    facesFound,
    centerX,
  };
}
