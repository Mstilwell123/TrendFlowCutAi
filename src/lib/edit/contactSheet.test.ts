import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../ffmpeg";
import {
  contactSheetLayout,
  formatTimestamp,
  generateContactSheet,
  parseContactSheet,
  planContactSheetTimestamps,
} from "./contactSheet";
import type { EditSegment } from "./types";

const segments: EditSegment[] = [
  { id: "a", start: 0, end: 2, action: "keep", restored: false },
  { id: "b", start: 2, end: 4, action: "cut", restored: false },
  { id: "c", start: 4, end: 8, action: "keep", restored: false },
];

describe("contact sheet metadata", () => {
  it("samples timestamps across kept ranges only", () => {
    const stamps = planContactSheetTimestamps(8, segments, 4);
    expect(stamps).toHaveLength(4);
    expect(stamps.every((stamp) => stamp < 2 || stamp >= 4)).toBe(true);
    expect(stamps[0]).toBeGreaterThanOrEqual(0);
    expect(stamps[stamps.length - 1]).toBeLessThanOrEqual(8);
  });

  it("returns an empty plan when nothing is kept", () => {
    expect(planContactSheetTimestamps(0, [], 8)).toEqual([]);
  });

  it("builds a 4-column layout and timestamp labels", () => {
    expect(contactSheetLayout(8)).toEqual({ columns: 4, rows: 2 });
    expect(formatTimestamp(65.2)).toBe("1:05.2");
  });

  it("parses stored metadata and flags unreadable payloads", () => {
    const parsed = parseContactSheet(
      JSON.stringify({
        status: "ready",
        frames: [{ index: 0, timestamp: 1, label: "0:01.0" }],
        columns: 4,
        rows: 1,
        imagePath: "/tmp/sheet.jpg",
        error: null,
      }),
    );
    expect(parsed?.status).toBe("ready");
    expect(parseContactSheet("{bad")?.status).toBe("error");
  });
});

describe("contact sheet generation", () => {
  it("writes a tiled sheet from a local clip", async () => {
    const work = fs.mkdtempSync(path.join(os.tmpdir(), "trendflow-sheet-"));
    const clip = path.join(work, "clip.mp4");
    await runCommand("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=size=360x640:rate=12",
      "-t",
      "2",
      "-pix_fmt",
      "yuv420p",
      clip,
    ]);
    const meta = await generateContactSheet({
      videoPath: clip,
      workDir: work,
      duration: 2,
      segments: [{ id: "keep", start: 0, end: 2, action: "keep", restored: false }],
    });
    expect(meta.status).toBe("ready");
    expect(meta.frames.length).toBeGreaterThan(0);
    expect(meta.imagePath && fs.existsSync(meta.imagePath)).toBe(true);
    expect(meta.columns).toBeGreaterThan(0);
    expect(meta.rows).toBeGreaterThan(0);
  }, 30000);
});
