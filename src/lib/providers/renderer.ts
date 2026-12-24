import fs from "node:fs";
import path from "node:path";
import { keepRanges } from "../edit/planCuts";
import type { EditSegment } from "../edit/types";
import { runCommand } from "../ffmpeg";

export type RenderRequest = {
  sourcePath: string;
  outputPath: string;
  segments: EditSegment[];
  cropFilter: string;
  assPath: string;
};

export type RenderResult = {
  provider: string;
  mode: "live" | "fallback";
  outputPath: string;
};

export interface Renderer {
  render(request: RenderRequest): Promise<RenderResult>;
}

function buildConcatFilter(segments: EditSegment[]): {
  filter: string;
  count: number;
} {
  const keeps = keepRanges(segments);
  if (keeps.length === 0) {
    throw new Error("Nothing left to keep after cuts");
  }

  const parts: string[] = [];
  keeps.forEach((range, index) => {
    parts.push(
      `[0:v]trim=start=${range.start}:end=${range.end},setpts=PTS-STARTPTS[v${index}]`,
    );
    parts.push(
      `[0:a]atrim=start=${range.start}:end=${range.end},asetpts=PTS-STARTPTS[a${index}]`,
    );
  });
  const concatInputs = keeps.map((_, index) => `[v${index}][a${index}]`).join("");
  parts.push(`${concatInputs}concat=n=${keeps.length}:v=1:a=1[vcat][acat]`);
  return { filter: parts.join(";"), count: keeps.length };
}

export class LocalFfmpegRenderer implements Renderer {
  async render(request: RenderRequest): Promise<RenderResult> {
    const { filter } = buildConcatFilter(request.segments);
    const escapedAss = request.assPath.replace(/\\/g, "\\\\").replace(/:/g, "\\:");
    const fullFilter = `${filter};[vcat]${request.cropFilter},subtitles='${escapedAss}'[vout]`;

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
