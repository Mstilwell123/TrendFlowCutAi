import fs from "node:fs";
import path from "node:path";
import { keepRanges } from "./planCuts";
import type { EditSegment } from "./types";
import { runCommand } from "../ffmpeg";

export type ContactSheetStatus = "ready" | "empty" | "error" | "loading";

export type ContactSheetFrame = {
  index: number;
  timestamp: number;
  label: string;
};

export type ContactSheetMeta = {
  status: ContactSheetStatus;
  frames: ContactSheetFrame[];
  columns: number;
  rows: number;
  imagePath: string | null;
  error: string | null;
};

export const CONTACT_SHEET_COUNT = 8;
export const CONTACT_SHEET_COLUMNS = 4;

export function formatTimestamp(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${minutes}:${secs.toFixed(1).padStart(4, "0")}`;
}

export function planContactSheetTimestamps(
  duration: number,
  segments: EditSegment[],
  count = CONTACT_SHEET_COUNT,
): number[] {
  const keeps = keepRanges(segments);
  const ranges =
    keeps.length > 0
      ? keeps
      : duration > 0
        ? [{ start: 0, end: duration }]
        : [];
  const keptDuration = ranges.reduce((total, range) => total + (range.end - range.start), 0);
  if (keptDuration <= 0 || count <= 0) return [];

  const stamps: number[] = [];
  for (let index = 0; index < count; index += 1) {
    let remaining = ((index + 0.5) / count) * keptDuration;
    let chosen = ranges[0].start;
    for (const range of ranges) {
      const length = range.end - range.start;
      if (remaining <= length) {
        chosen = range.start + remaining;
        break;
      }
      remaining -= length;
      chosen = Math.max(range.start, range.end - 0.04);
    }
    stamps.push(Number(chosen.toFixed(3)));
  }
  return stamps;
}

export function contactSheetLayout(frameCount: number): { columns: number; rows: number } {
  if (frameCount <= 0) return { columns: CONTACT_SHEET_COLUMNS, rows: 0 };
  const columns = Math.min(CONTACT_SHEET_COLUMNS, frameCount);
  return { columns, rows: Math.ceil(frameCount / columns) };
}

export function emptyContactSheet(error?: string): ContactSheetMeta {
  return {
    status: error ? "error" : "empty",
    frames: [],
    columns: CONTACT_SHEET_COLUMNS,
    rows: 0,
    imagePath: null,
    error: error ?? null,
  };
}

export function parseContactSheet(raw: string | null | undefined): ContactSheetMeta | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ContactSheetMeta;
    if (!parsed || !parsed.status) return emptyContactSheet("Stored contact sheet is unreadable");
    return {
      status: parsed.status,
      frames: Array.isArray(parsed.frames) ? parsed.frames : [],
      columns: parsed.columns || CONTACT_SHEET_COLUMNS,
      rows: parsed.rows || 0,
      imagePath: parsed.imagePath ?? null,
      error: parsed.error ?? null,
    };
  } catch {
    return emptyContactSheet("Stored contact sheet is unreadable");
  }
}

export async function generateContactSheet(options: {
  videoPath: string;
  workDir: string;
  duration: number;
  segments: EditSegment[];
}): Promise<ContactSheetMeta> {
  const timestamps = planContactSheetTimestamps(options.duration, options.segments);
  if (timestamps.length === 0) {
    return emptyContactSheet();
  }

  const framesDir = path.join(options.workDir, "contact");
  fs.mkdirSync(framesDir, { recursive: true });
  const frames: ContactSheetFrame[] = [];

  try {
    for (const [index, timestamp] of timestamps.entries()) {
      const framePath = path.join(framesDir, `frame_${String(index).padStart(2, "0")}.jpg`);
      await runCommand("ffmpeg", [
        "-y",
        "-ss",
        String(timestamp),
        "-i",
        options.videoPath,
        "-frames:v",
        "1",
        "-vf",
        "scale=240:-2",
        "-q:v",
        "4",
        framePath,
      ]);
      frames.push({
        index,
        timestamp,
        label: formatTimestamp(timestamp),
      });
    }

    const layout = contactSheetLayout(frames.length);
    const sheetPath = path.join(options.workDir, "contact_sheet.jpg");
    await runCommand("ffmpeg", [
      "-y",
      "-start_number",
      "0",
      "-i",
      path.join(framesDir, "frame_%02d.jpg"),
      "-vf",
      `tile=${layout.columns}x${layout.rows}:padding=8:margin=8:color=0xF6F3EC`,
      "-frames:v",
      "1",
      sheetPath,
    ]);

    return {
      status: "ready",
      frames,
      columns: layout.columns,
      rows: layout.rows,
      imagePath: sheetPath,
      error: null,
    };
  } catch (error) {
    return {
      status: frames.length > 0 ? "ready" : "error",
      frames,
      columns: contactSheetLayout(frames.length).columns,
      rows: contactSheetLayout(frames.length).rows,
      imagePath: null,
      error: error instanceof Error ? error.message : "Contact sheet failed",
    };
  }
}
