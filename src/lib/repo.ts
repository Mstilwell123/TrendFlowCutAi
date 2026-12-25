import { v4 as uuid } from "uuid";
import { getDb, nowIso } from "./db";
import type { EditSegment, Word } from "./edit/types";

export type VideoRow = {
  id: string;
  title: string;
  mode: string;
  status: string;
  source_path: string | null;
  output_path: string | null;
  duration_sec: number | null;
  output_duration_sec: number | null;
  width: number | null;
  height: number | null;
  version: number;
  approved_version: number | null;
  caption_style: string;
  motion_title: string;
  privacy_json: string | null;
  privacy_ack: number;
  contact_sheet_json: string | null;
  error: string | null;
  providers_json: string | null;
  transcript_json: string | null;
  improve_note: string | null;
  created_at: string;
  updated_at: string;
};

export type JobRow = {
  id: string;
  video_id: string;
  status: string;
  error: string | null;
  created_at: string;
  finished_at: string | null;
};

export type JobStepRow = {
  id: string;
  job_id: string;
  name: string;
  status: string;
  provider: string | null;
  detail: string | null;
  error: string | null;
  started_at: string | null;
  finished_at: string | null;
  cost_usd: number | null;
};

export function listVideos(): VideoRow[] {
  return getDb()
    .prepare("SELECT * FROM videos ORDER BY created_at DESC")
    .all() as VideoRow[];
}

export function getVideo(id: string): VideoRow | undefined {
  return getDb().prepare("SELECT * FROM videos WHERE id = ?").get(id) as
    | VideoRow
    | undefined;
}

export function insertVideo(row: {
  id: string;
  title: string;
  mode: string;
}): void {
  const stamp = nowIso();
  getDb()
    .prepare(
      `INSERT INTO videos (id, title, mode, status, version, caption_style, motion_title, privacy_ack, created_at, updated_at)
       VALUES (?, ?, ?, 'uploaded', 0, 'clean', 'none', 0, ?, ?)`,
    )
    .run(row.id, row.title, row.mode, stamp, stamp);
}

export function updateVideo(
  id: string,
  patch: Partial<VideoRow>,
): void {
  const current = getVideo(id);
  if (!current) throw new Error("Video not found");
  const next = { ...current, ...patch, updated_at: nowIso() };
  getDb()
    .prepare(
      `UPDATE videos SET title=?, mode=?, status=?, source_path=?, output_path=?, duration_sec=?,
       output_duration_sec=?, width=?, height=?, version=?, approved_version=?, caption_style=?,
       motion_title=?, privacy_json=?, privacy_ack=?, contact_sheet_json=?,
       error=?, providers_json=?, transcript_json=?, improve_note=?, updated_at=? WHERE id=?`,
    )
    .run(
      next.title,
      next.mode,
      next.status,
      next.source_path,
      next.output_path,
      next.duration_sec,
      next.output_duration_sec,
      next.width,
      next.height,
      next.version,
      next.approved_version,
      next.caption_style,
      next.motion_title || "none",
      next.privacy_json,
      next.privacy_ack ? 1 : 0,
      next.contact_sheet_json,
      next.error,
      next.providers_json,
      next.transcript_json,
      next.improve_note,
      next.updated_at,
      id,
    );
}

export function insertSourceFile(row: {
  id: string;
  videoId: string;
  path: string;
  originalName: string;
  sortOrder: number;
}): void {
  getDb()
    .prepare(
      "INSERT INTO source_files (id, video_id, path, original_name, sort_order) VALUES (?, ?, ?, ?, ?)",
    )
    .run(row.id, row.videoId, row.path, row.originalName, row.sortOrder);
}

export function listSourceFiles(videoId: string) {
  return getDb()
    .prepare(
      "SELECT * FROM source_files WHERE video_id = ? ORDER BY sort_order ASC",
    )
    .all(videoId) as {
    id: string;
    video_id: string;
    path: string;
    original_name: string;
    sort_order: number;
  }[];
}

export function replaceSegments(
  videoId: string,
  version: number,
  segments: EditSegment[],
): void {
  const db = getDb();
  db.prepare("DELETE FROM edit_segments WHERE video_id = ?").run(videoId);
  const insert = db.prepare(
    `INSERT INTO edit_segments (id, video_id, version, start_sec, end_sec, action, reason, confidence, label, restored)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const segment of segments) {
    insert.run(
      `${videoId}_${segment.id}`,
      videoId,
      version,
      segment.start,
      segment.end,
      segment.action,
      segment.reason ?? null,
      segment.confidence ?? null,
      segment.label ?? null,
      segment.restored ? 1 : 0,
    );
  }
}

export function listSegments(videoId: string): EditSegment[] {
  const rows = getDb()
    .prepare(
      "SELECT * FROM edit_segments WHERE video_id = ? ORDER BY start_sec ASC",
    )
    .all(videoId) as {
    id: string;
    start_sec: number;
    end_sec: number;
    action: "keep" | "cut";
    reason: EditSegment["reason"] | null;
    confidence: number | null;
    label: string | null;
    restored: number;
  }[];
  return rows.map((row) => ({
    id: row.id.replace(`${videoId}_`, ""),
    start: row.start_sec,
    end: row.end_sec,
    action: row.action,
    reason: row.reason ?? undefined,
    confidence: row.confidence ?? undefined,
    label: row.label ?? undefined,
    restored: Boolean(row.restored),
  }));
}

export function createJob(videoId: string, steps: string[]): string {
  const jobId = uuid();
  const db = getDb();
  db.prepare(
    "INSERT INTO jobs (id, video_id, status, created_at) VALUES (?, ?, 'running', ?)",
  ).run(jobId, videoId, nowIso());
  const insert = db.prepare(
    "INSERT INTO job_steps (id, job_id, name, status) VALUES (?, ?, ?, 'pending')",
  );
  for (const step of steps) {
    insert.run(uuid(), jobId, step);
  }
  return jobId;
}

export function getJob(jobId: string): JobRow | undefined {
  return getDb().prepare("SELECT * FROM jobs WHERE id = ?").get(jobId) as
    | JobRow
    | undefined;
}

export function latestJobForVideo(videoId: string): JobRow | undefined {
  return getDb()
    .prepare(
      "SELECT * FROM jobs WHERE video_id = ? ORDER BY created_at DESC LIMIT 1",
    )
    .get(videoId) as JobRow | undefined;
}

export function listJobs(): JobRow[] {
  return getDb()
    .prepare("SELECT * FROM jobs ORDER BY created_at DESC")
    .all() as JobRow[];
}

export function listJobSteps(jobId: string): JobStepRow[] {
  return getDb()
    .prepare("SELECT * FROM job_steps WHERE job_id = ? ORDER BY rowid ASC")
    .all(jobId) as JobStepRow[];
}

export function updateJob(
  jobId: string,
  patch: { status?: string; error?: string | null; finished?: boolean },
): void {
  const job = getJob(jobId);
  if (!job) return;
  getDb()
    .prepare(
      "UPDATE jobs SET status = ?, error = ?, finished_at = ? WHERE id = ?",
    )
    .run(
      patch.status ?? job.status,
      patch.error === undefined ? job.error : patch.error,
      patch.finished ? nowIso() : job.finished_at,
      jobId,
    );
}

export function updateStep(
  jobId: string,
  name: string,
  patch: {
    status: string;
    provider?: string | null;
    detail?: string | null;
    error?: string | null;
    started?: boolean;
    finished?: boolean;
  },
): void {
  const step = getDb()
    .prepare("SELECT * FROM job_steps WHERE job_id = ? AND name = ?")
    .get(jobId, name) as JobStepRow | undefined;
  if (!step) return;
  getDb()
    .prepare(
      `UPDATE job_steps SET status=?, provider=?, detail=?, error=?, started_at=?, finished_at=?
       WHERE id=?`,
    )
    .run(
      patch.status,
      patch.provider === undefined ? step.provider : patch.provider,
      patch.detail === undefined ? step.detail : patch.detail,
      patch.error === undefined ? step.error : patch.error,
      patch.started ? nowIso() : step.started_at,
      patch.finished ? nowIso() : step.finished_at,
      step.id,
    );
}

export function parseTranscript(video: VideoRow): {
  text: string;
  words: Word[];
} {
  if (!video.transcript_json) return { text: "", words: [] };
  return JSON.parse(video.transcript_json) as { text: string; words: Word[] };
}

export function usageMinutes(): number {
  const row = getDb()
    .prepare("SELECT COALESCE(SUM(minutes), 0) AS minutes FROM usage_ledger")
    .get() as { minutes: number };
  return Number(row.minutes || 0);
}

export function recordUsage(videoId: string, minutes: number): void {
  getDb()
    .prepare(
      "INSERT INTO usage_ledger (id, video_id, minutes, created_at) VALUES (?, ?, ?, ?)",
    )
    .run(uuid(), videoId, minutes, nowIso());
}

export function hasUsageForVideo(videoId: string): boolean {
  const row = getDb()
    .prepare("SELECT COUNT(*) AS n FROM usage_ledger WHERE video_id = ?")
    .get(videoId) as { n: number };
  return row.n > 0;
}

export function insertReview(row: {
  videoId: string;
  version: number;
  decision: string;
  note?: string;
}): void {
  getDb()
    .prepare(
      "INSERT INTO review_decisions (id, video_id, version, decision, note, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(uuid(), row.videoId, row.version, row.decision, row.note ?? null, nowIso());
}

export function latestReview(videoId: string) {
  return getDb()
    .prepare(
      "SELECT * FROM review_decisions WHERE video_id = ? ORDER BY created_at DESC LIMIT 1",
    )
    .get(videoId) as
    | {
        id: string;
        video_id: string;
        version: number;
        decision: string;
        note: string | null;
        created_at: string;
      }
    | undefined;
}

export function upsertKit(row: {
  videoId: string;
  version: number;
  captionText: string;
  hashtags: string;
}): void {
  getDb()
    .prepare("DELETE FROM download_kits WHERE video_id = ?")
    .run(row.videoId);
  getDb()
    .prepare(
      "INSERT INTO download_kits (id, video_id, version, caption_text, hashtags, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(uuid(), row.videoId, row.version, row.captionText, row.hashtags, nowIso());
}

export function getKit(videoId: string) {
  return getDb()
    .prepare("SELECT * FROM download_kits WHERE video_id = ?")
    .get(videoId) as
    | {
        id: string;
        video_id: string;
        version: number;
        caption_text: string;
        hashtags: string;
        created_at: string;
      }
    | undefined;
}

export function listResearch() {
  return getDb()
    .prepare("SELECT * FROM research_items ORDER BY niche ASC")
    .all() as {
    id: string;
    niche: string;
    hook: string;
    format: string;
    source: string;
    sample: number;
  }[];
}
