import { v4 as uuid } from "uuid";
import { getDb, nowIso } from "../db";
import type { DemoMarker, Platform, PostDraft, SellerOffer } from "./types";

export type BatchRow = {
  id: string;
  product: string;
  price: string;
  action: string;
  status: string;
  created_at: string;
};

export type EditVersionRow = {
  id: string;
  video_id: string;
  version_index: number;
  label: string;
  output_path: string | null;
  duration_sec: number | null;
  opening: string;
  ending: string;
  caption_text: string;
  approved: number;
  approval_hash: string | null;
  send_key: string | null;
};

export type SendAttemptRow = {
  id: string;
  send_key: string;
  edit_version_id: string;
  platform: string;
  status: string;
  detail: string | null;
  created_at: string;
};

export function getOffer(): SellerOffer {
  const row = getDb()
    .prepare("SELECT product, price, action FROM seller_offer WHERE id = 'default'")
    .get() as SellerOffer | undefined;
  return row || { product: "", price: "", action: "" };
}

export function saveOffer(offer: SellerOffer): void {
  getDb()
    .prepare(
      `INSERT INTO seller_offer (id, product, price, action, updated_at)
       VALUES ('default', ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET product=excluded.product, price=excluded.price, action=excluded.action, updated_at=excluded.updated_at`,
    )
    .run(offer.product, offer.price, offer.action, nowIso());
}

export function insertBatch(offer: SellerOffer): string {
  const id = uuid();
  getDb()
    .prepare(
      "INSERT INTO batches (id, product, price, action, status, created_at) VALUES (?, ?, ?, ?, 'processing', ?)",
    )
    .run(id, offer.product, offer.price, offer.action, nowIso());
  return id;
}

export function addBatchItem(batchId: string, videoId: string, sortOrder: number): void {
  getDb()
    .prepare(
      "INSERT INTO batch_items (id, batch_id, video_id, sort_order) VALUES (?, ?, ?, ?)",
    )
    .run(uuid(), batchId, videoId, sortOrder);
}

export function getBatch(id: string): BatchRow | undefined {
  return getDb().prepare("SELECT * FROM batches WHERE id = ?").get(id) as
    | BatchRow
    | undefined;
}

export function latestBatch(): BatchRow | undefined {
  return getDb()
    .prepare("SELECT * FROM batches ORDER BY created_at DESC LIMIT 1")
    .get() as BatchRow | undefined;
}

export function listBatchVideoIds(batchId: string): string[] {
  const rows = getDb()
    .prepare(
      "SELECT video_id FROM batch_items WHERE batch_id = ? ORDER BY sort_order ASC",
    )
    .all(batchId) as { video_id: string }[];
  return rows.map((row) => row.video_id);
}

export function batchForVideo(videoId: string): BatchRow | undefined {
  return getDb()
    .prepare(
      `SELECT batches.* FROM batches
       JOIN batch_items ON batch_items.batch_id = batches.id
       WHERE batch_items.video_id = ?`,
    )
    .get(videoId) as BatchRow | undefined;
}

export function updateBatch(id: string, status: string): void {
  getDb().prepare("UPDATE batches SET status = ? WHERE id = ?").run(status, id);
}

export function updateBatchOffer(id: string, offer: SellerOffer): void {
  getDb()
    .prepare("UPDATE batches SET product = ?, price = ?, action = ? WHERE id = ?")
    .run(offer.product, offer.price, offer.action, id);
}

export function replaceDemoMarkers(videoId: string, markers: DemoMarker[]): void {
  const db = getDb();
  db.prepare("DELETE FROM demo_markers WHERE video_id = ?").run(videoId);
  const insert = db.prepare(
    "INSERT INTO demo_markers (id, video_id, start_sec, end_sec) VALUES (?, ?, ?, ?)",
  );
  for (const marker of markers) {
    if (marker.end <= marker.start) continue;
    insert.run(uuid(), videoId, marker.start, marker.end);
  }
}

export function listDemoMarkers(videoId: string): DemoMarker[] {
  return (
    getDb()
      .prepare(
        "SELECT start_sec, end_sec FROM demo_markers WHERE video_id = ? ORDER BY start_sec ASC",
      )
      .all(videoId) as { start_sec: number; end_sec: number }[]
  ).map((row) => ({ start: row.start_sec, end: row.end_sec }));
}

export function replaceEditVersions(
  videoId: string,
  versions: Omit<EditVersionRow, "approved" | "approval_hash" | "send_key">[],
): void {
  const db = getDb();
  const old = listEditVersions(videoId);
  for (const version of old) {
    db.prepare("DELETE FROM post_drafts WHERE edit_version_id = ?").run(version.id);
  }
  db.prepare("DELETE FROM edit_versions WHERE video_id = ?").run(videoId);
  const insert = db.prepare(
    `INSERT INTO edit_versions
     (id, video_id, version_index, label, output_path, duration_sec, opening, ending, caption_text, approved, approval_hash, send_key)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL)`,
  );
  for (const version of versions) {
    insert.run(
      version.id,
      version.video_id,
      version.version_index,
      version.label,
      version.output_path,
      version.duration_sec,
      version.opening,
      version.ending,
      version.caption_text,
    );
  }
}

export function listEditVersions(videoId: string): EditVersionRow[] {
  return getDb()
    .prepare(
      "SELECT * FROM edit_versions WHERE video_id = ? ORDER BY version_index ASC",
    )
    .all(videoId) as EditVersionRow[];
}

export function getEditVersion(id: string): EditVersionRow | undefined {
  return getDb().prepare("SELECT * FROM edit_versions WHERE id = ?").get(id) as
    | EditVersionRow
    | undefined;
}

export function replaceDrafts(editVersionId: string, drafts: PostDraft[]): void {
  const db = getDb();
  db.prepare("DELETE FROM post_drafts WHERE edit_version_id = ?").run(editVersionId);
  const insert = db.prepare(
    "INSERT INTO post_drafts (id, edit_version_id, platform, title, body, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
  );
  for (const draft of drafts) {
    insert.run(
      uuid(),
      editVersionId,
      draft.platform,
      draft.title,
      draft.body,
      draft.source,
      nowIso(),
    );
  }
}

export function listDrafts(editVersionId: string): (PostDraft & { id: string })[] {
  return (
    getDb()
      .prepare(
        "SELECT id, platform, title, body, source FROM post_drafts WHERE edit_version_id = ? ORDER BY platform ASC",
      )
      .all(editVersionId) as {
      id: string;
      platform: Platform;
      title: string;
      body: string;
      source: PostDraft["source"];
    }[]
  ).map((row) => ({
    id: row.id,
    platform: row.platform,
    title: row.title,
    body: row.body,
    source: row.source,
  }));
}

export function updateDraft(
  editVersionId: string,
  platform: Platform,
  body: string,
  title: string,
): void {
  getDb()
    .prepare(
      "UPDATE post_drafts SET body = ?, title = ? WHERE edit_version_id = ? AND platform = ?",
    )
    .run(body, title, editVersionId, platform);
}

export function clearVideoApprovals(videoId: string): void {
  getDb()
    .prepare(
      "UPDATE edit_versions SET approved = 0, approval_hash = NULL, send_key = NULL WHERE video_id = ?",
    )
    .run(videoId);
}

/** The finished files no longer match the cut. They must be made again before anyone can approve one. */
export function dropFinishedVersions(videoId: string): void {
  replaceEditVersions(videoId, []);
}

/** Take back a yes. The send key stays, so saying yes again to the same post cannot send it twice. */
export function withdrawApproval(videoId: string): void {
  getDb()
    .prepare(
      "UPDATE edit_versions SET approved = 0, approval_hash = NULL WHERE video_id = ?",
    )
    .run(videoId);
}

/** Only one version of a video can be approved, because Send sends every approved version. */
export function approveVersion(
  id: string,
  approvalHash: string,
  sendKey: string,
): void {
  const version = getEditVersion(id);
  if (version) withdrawApproval(version.video_id);
  getDb()
    .prepare(
      "UPDATE edit_versions SET approved = 1, approval_hash = ?, send_key = ? WHERE id = ?",
    )
    .run(approvalHash, sendKey, id);
}

export function listSendAttempts(sendKey: string): SendAttemptRow[] {
  return getDb()
    .prepare("SELECT * FROM send_attempts WHERE send_key = ? ORDER BY platform ASC")
    .all(sendKey) as SendAttemptRow[];
}

export function getSendAttempt(
  sendKey: string,
  platform: string,
): SendAttemptRow | undefined {
  return getDb()
    .prepare("SELECT * FROM send_attempts WHERE send_key = ? AND platform = ?")
    .get(sendKey, platform) as SendAttemptRow | undefined;
}

export function insertSendAttempt(row: {
  sendKey: string;
  editVersionId: string;
  platform: string;
  status: string;
  detail: string;
}): boolean {
  try {
    getDb()
      .prepare(
        "INSERT INTO send_attempts (id, send_key, edit_version_id, platform, status, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .run(
        uuid(),
        row.sendKey,
        row.editVersionId,
        row.platform,
        row.status,
        row.detail,
        nowIso(),
      );
    return true;
  } catch {
    return false;
  }
}

export function updateSendAttempt(
  sendKey: string,
  platform: string,
  status: string,
  detail: string,
): void {
  getDb()
    .prepare(
      "UPDATE send_attempts SET status = ?, detail = ? WHERE send_key = ? AND platform = ?",
    )
    .run(status, detail, sendKey, platform);
}
