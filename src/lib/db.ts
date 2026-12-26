import Database from "better-sqlite3";
import { config } from "./config";
import { ensureDataDirs } from "./storage";

let db: Database | null = null;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS videos (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  source_path TEXT,
  output_path TEXT,
  duration_sec REAL,
  output_duration_sec REAL,
  width INTEGER,
  height INTEGER,
  version INTEGER NOT NULL DEFAULT 0,
  approved_version INTEGER,
  caption_style TEXT NOT NULL DEFAULT 'clean',
  motion_title TEXT NOT NULL DEFAULT 'none',
  privacy_json TEXT,
  privacy_ack INTEGER NOT NULL DEFAULT 0,
  contact_sheet_json TEXT,
  error TEXT,
  providers_json TEXT,
  transcript_json TEXT,
  improve_note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS source_files (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  path TEXT NOT NULL,
  original_name TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS edit_segments (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  start_sec REAL NOT NULL,
  end_sec REAL NOT NULL,
  action TEXT NOT NULL,
  reason TEXT,
  confidence REAL,
  label TEXT,
  restored INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  status TEXT NOT NULL,
  error TEXT,
  created_at TEXT NOT NULL,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS job_steps (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL,
  provider TEXT,
  detail TEXT,
  error TEXT,
  started_at TEXT,
  finished_at TEXT,
  cost_usd REAL
);

CREATE TABLE IF NOT EXISTS review_decisions (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  decision TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS download_kits (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  caption_text TEXT NOT NULL,
  hashtags TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS usage_ledger (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  minutes REAL NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS research_items (
  id TEXT PRIMARY KEY,
  niche TEXT NOT NULL,
  hook TEXT NOT NULL,
  format TEXT NOT NULL,
  source TEXT NOT NULL,
  sample INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS seller_offer (
  id TEXT PRIMARY KEY,
  product TEXT NOT NULL,
  price TEXT NOT NULL,
  action TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS batches (
  id TEXT PRIMARY KEY,
  product TEXT NOT NULL,
  price TEXT NOT NULL,
  action TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS batch_items (
  id TEXT PRIMARY KEY,
  batch_id TEXT NOT NULL,
  video_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS demo_markers (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  start_sec REAL NOT NULL,
  end_sec REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS edit_versions (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  version_index INTEGER NOT NULL,
  label TEXT NOT NULL,
  output_path TEXT,
  duration_sec REAL,
  opening TEXT NOT NULL,
  ending TEXT NOT NULL,
  caption_text TEXT NOT NULL,
  approved INTEGER NOT NULL DEFAULT 0,
  approval_hash TEXT,
  send_key TEXT
);

CREATE TABLE IF NOT EXISTS post_drafts (
  id TEXT PRIMARY KEY,
  edit_version_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  source TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS send_attempts (
  id TEXT PRIMARY KEY,
  send_key TEXT NOT NULL,
  edit_version_id TEXT NOT NULL,
  platform TEXT NOT NULL,
  status TEXT NOT NULL,
  detail TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(send_key, platform)
);

CREATE TABLE IF NOT EXISTS video_analysis (
  video_id TEXT PRIMARY KEY,
  silences_json TEXT NOT NULL,
  retakes_json TEXT NOT NULL,
  tightness TEXT NOT NULL DEFAULT 'normal'
);

CREATE TABLE IF NOT EXISTS platform_posts (
  id TEXT PRIMARY KEY,
  video_id TEXT,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  hook TEXT NOT NULL,
  posted_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS post_metrics (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  views INTEGER,
  likes INTEGER,
  comments INTEGER,
  shares INTEGER,
  saves INTEGER,
  link_clicks INTEGER,
  captured_at TEXT NOT NULL,
  source TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dna_findings (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL,
  what_differed TEXT NOT NULL,
  suggestion TEXT NOT NULL,
  helped INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  lesson_id TEXT PRIMARY KEY,
  step INTEGER NOT NULL DEFAULT 0,
  finished_at TEXT,
  updated_at TEXT NOT NULL
);
`;

const SAMPLE_RESEARCH = [
  {
    id: "sample-hook-1",
    niche: "TikTok Shop beauty",
    hook: "I stopped buying three serums after this one bottle.",
    format: "Talking head + product in hand, 20-30s",
    source: "SAMPLE DATA — not live research",
  },
  {
    id: "sample-hook-2",
    niche: "UGC gadgets",
    hook: "The retake I almost posted vs the take that actually sold.",
    format: "Before/after talking head",
    source: "SAMPLE DATA — not live research",
  },
  {
    id: "sample-hook-3",
    niche: "Home finds",
    hook: "If your videos feel slow, cut this first.",
    format: "Direct-to-camera tip",
    source: "SAMPLE DATA — not live research",
  },
];

const SELLER_TRUST_COLUMNS: { name: string; ddl: string }[] = [
  { name: "motion_title", ddl: "TEXT NOT NULL DEFAULT 'none'" },
  { name: "privacy_json", ddl: "TEXT" },
  { name: "privacy_ack", ddl: "INTEGER NOT NULL DEFAULT 0" },
  { name: "contact_sheet_json", ddl: "TEXT" },
];

function videoColumns(database: Database): Set<string> {
  const rows = database.prepare("PRAGMA table_info(videos)").all() as { name: string }[];
  return new Set(rows.map((row) => row.name));
}

export function migrateSellerTrustUp(database: Database = getDb()): void {
  const existing = videoColumns(database);
  for (const column of SELLER_TRUST_COLUMNS) {
    if (!existing.has(column.name)) {
      database.exec(`ALTER TABLE videos ADD COLUMN ${column.name} ${column.ddl}`);
    }
  }
}

export function migrateSellerTrustDown(database: Database = getDb()): void {
  const existing = videoColumns(database);
  for (const column of [...SELLER_TRUST_COLUMNS].reverse()) {
    if (existing.has(column.name)) {
      database.exec(`ALTER TABLE videos DROP COLUMN ${column.name}`);
    }
  }
}

export function getDb(): Database {
  if (db) return db;
  ensureDataDirs();
  db = new Database(config.dbPath);
  db.pragma("journal_mode = WAL");
  db.exec(SCHEMA);
  migrateSellerTrustUp(db);
  const count = db.prepare("SELECT COUNT(*) AS n FROM research_items").get() as {
    n: number;
  };
  if (count.n === 0) {
    const insert = db.prepare(
      "INSERT INTO research_items (id, niche, hook, format, source, sample) VALUES (?, ?, ?, ?, ?, 1)",
    );
    for (const item of SAMPLE_RESEARCH) {
      insert.run(item.id, item.niche, item.hook, item.format, item.source);
    }
  }
  return db;
}

export function nowIso(): string {
  return new Date().toISOString();
}
