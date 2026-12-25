import { getDb } from "../db";
import { parseTightness, type CutTightness } from "./tightness";
import type { RetakeSpan, TimeRange } from "./types";

export type VideoAnalysis = {
  silences: TimeRange[];
  retakes: RetakeSpan[];
  tightness: CutTightness;
};

export function saveVideoAnalysis(
  videoId: string,
  analysis: VideoAnalysis,
): void {
  getDb()
    .prepare(
      `INSERT INTO video_analysis (video_id, silences_json, retakes_json, tightness)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(video_id) DO UPDATE SET
         silences_json=excluded.silences_json,
         retakes_json=excluded.retakes_json,
         tightness=excluded.tightness`,
    )
    .run(
      videoId,
      JSON.stringify(analysis.silences),
      JSON.stringify(analysis.retakes),
      analysis.tightness,
    );
}

export function getVideoAnalysis(videoId: string): VideoAnalysis {
  const row = getDb()
    .prepare("SELECT silences_json, retakes_json, tightness FROM video_analysis WHERE video_id = ?")
    .get(videoId) as
    | { silences_json: string; retakes_json: string; tightness: string }
    | undefined;
  if (!row) {
    return { silences: [], retakes: [], tightness: "normal" };
  }
  return {
    silences: JSON.parse(row.silences_json) as TimeRange[],
    retakes: JSON.parse(row.retakes_json) as RetakeSpan[],
    tightness: parseTightness(row.tightness),
  };
}

export function saveTightness(videoId: string, tightness: CutTightness): void {
  const current = getVideoAnalysis(videoId);
  saveVideoAnalysis(videoId, { ...current, tightness });
}
