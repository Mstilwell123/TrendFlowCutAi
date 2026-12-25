import fs from "node:fs";
import path from "node:path";
import {
  buildExportFilter,
  parseQuality,
  type ExportQuality,
} from "../edit/cutFilter";
import type { EditSegment } from "../edit/types";
import { runCommand } from "../ffmpeg";

export type RenderRequest = {
  sourcePath: string;
  outputPath: string;
  segments: EditSegment[];
  cropFilter: string;
  assPath: string;
  quality?: ExportQuality;
};

export type RenderResult = {
  provider: string;
  mode: "live" | "fallback";
  outputPath: string;
};

export interface Renderer {
  render(request: RenderRequest): Promise<RenderResult>;
}

export class LocalFfmpegRenderer implements Renderer {
  async render(request: RenderRequest): Promise<RenderResult> {
    const quality = parseQuality(request.quality);
    const fullFilter = buildExportFilter(
      request.segments,
      request.cropFilter,
      request.assPath,
      quality,
    );

    fs.mkdirSync(path.dirname(request.outputPath), { recursive: true });
    await runCommand(
      "ffmpeg",
      [
        "-y",
        "-i",
        request.sourcePath,
        "-filter_complex",
        fullFilter,
        "-map",
        "[vout]",
        "-map",
        "[acat]",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
        "-movflags",
        "+faststart",
        request.outputPath,
      ],
      { timeoutMs: 300000 },
    );

    return {
      provider: "ffmpeg-local",
      mode: "fallback",
      outputPath: request.outputPath,
    };
  }
}

export class ModalRenderer implements Renderer {
  async render(): Promise<RenderResult> {
    throw new Error(
      "Modal rendering is the planned production path and is not enabled in this preview. Local FFmpeg is used instead.",
    );
  }
}

export function getRenderer(): Renderer {
  // MODAL_TOKEN is reserved for the production renderer. This preview always
  // renders locally so a missing token never blocks an edit.
  return new LocalFfmpegRenderer();
}
