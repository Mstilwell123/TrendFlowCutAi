import { keepRanges } from "./planCuts";
import type { EditSegment } from "./types";

export const EXPORT_QUALITIES = ["480p", "720p", "1080p", "2K", "4K"] as const;
export type ExportQuality = (typeof EXPORT_QUALITIES)[number];

export const QUALITY_SIZE: Record<ExportQuality, { width: number; height: number }> = {
  "480p": { width: 480, height: 854 },
  "720p": { width: 720, height: 1280 },
  "1080p": { width: 1080, height: 1920 },
  "2K": { width: 1440, height: 2560 },
  "4K": { width: 2160, height: 3840 },
};

export function parseQuality(value: unknown): ExportQuality {
  return EXPORT_QUALITIES.includes(value as ExportQuality)
    ? (value as ExportQuality)
    : "1080p";
}

export function buildConcatFilter(segments: EditSegment[]): {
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

export function qualityScaleFilter(quality: ExportQuality): string {
  const size = QUALITY_SIZE[quality];
  return `scale=${size.width}:${size.height}:force_original_aspect_ratio=decrease,pad=${size.width}:${size.height}:(ow-iw)/2:(oh-ih)/2`;
}

export function buildExportFilter(
  segments: EditSegment[],
  cropFilter: string,
  assPath: string,
  quality: ExportQuality,
): string {
  const { filter } = buildConcatFilter(segments);
  const escapedAss = assPath.replace(/\\/g, "\\\\").replace(/:/g, "\\:");
  return `${filter};[vcat]${cropFilter},${qualityScaleFilter(quality)},subtitles='${escapedAss}'[vout]`;
}
