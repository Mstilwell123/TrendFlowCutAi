import { v4 as uuid } from "uuid";
import { getDb, nowIso } from "../db";
import { DNA_PLATFORMS, type DnaPlatform, type DnaPostRecord, type MetricValue } from "./types";

type PostRow = {
  id: string;
  video_id: string | null;
  platform: string;
  title: string;
  hook: string;
  posted_at: string;
};

type MetricRow = {
  post_id: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  link_clicks: number | null;
  captured_at: string;
  source: string;
};

function asPlatform(value: string): DnaPlatform {
  return (DNA_PLATFORMS as readonly string[]).includes(value)
    ? (value as DnaPlatform)
    : "tiktok";
}

function metricOrNull(value: unknown): MetricValue {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function listDnaPosts(): DnaPostRecord[] {
  const posts = getDb()
    .prepare("SELECT * FROM platform_posts ORDER BY posted_at DESC")
    .all() as PostRow[];
  const metrics = getDb()
    .prepare(
      `SELECT post_metrics.* FROM post_metrics
       JOIN (
         SELECT post_id, MAX(captured_at) AS captured_at
         FROM post_metrics
         GROUP BY post_id
       ) latest
       ON latest.post_id = post_metrics.post_id
       AND latest.captured_at = post_metrics.captured_at`,
    )
    .all() as MetricRow[];
  const byPost = new Map(metrics.map((row) => [row.post_id, row]));

  return posts.map((post) => {
    const row = byPost.get(post.id);
    return {
      id: post.id,
      videoId: post.video_id,
      platform: asPlatform(post.platform),
      title: post.title,
      hook: post.hook,
      postedAt: post.posted_at,
      metrics: {
        views: row ? row.views : null,
        likes: row ? row.likes : null,
        comments: row ? row.comments : null,
        shares: row ? row.shares : null,
        saves: row ? row.saves : null,
        linkClicks: row ? row.link_clicks : null,
        capturedAt: row?.captured_at || post.posted_at,
        source: row?.source || "manual",
      },
    };
  });
}

export function logManualPost(input: {
  platform: string;
  title: string;
  hook: string;
  videoId?: string | null;
  views?: unknown;
  likes?: unknown;
  comments?: unknown;
  shares?: unknown;
  saves?: unknown;
  linkClicks?: unknown;
}): DnaPostRecord {
  const id = uuid();
  const postedAt = nowIso();
  getDb()
    .prepare(
      `INSERT INTO platform_posts (id, video_id, platform, title, hook, posted_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      id,
      input.videoId || null,
      asPlatform(input.platform),
      input.title.trim() || "Logged post",
      input.hook.trim(),
      postedAt,
    );
  getDb()
    .prepare(
      `INSERT INTO post_metrics
       (id, post_id, views, likes, comments, shares, saves, link_clicks, captured_at, source)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      uuid(),
      id,
      metricOrNull(input.views),
      metricOrNull(input.likes),
      metricOrNull(input.comments),
      metricOrNull(input.shares),
      metricOrNull(input.saves),
      metricOrNull(input.linkClicks),
      postedAt,
      "manual",
    );
  return listDnaPosts().find((post) => post.id === id)!;
}

export function replaceDnaFindings(
  findings: { postId: string; whatDiffered: string; suggestion: string }[],
): void {
  const db = getDb();
  db.prepare("DELETE FROM dna_findings").run();
  const insert = db.prepare(
    `INSERT INTO dna_findings (id, post_id, what_differed, suggestion, helped, created_at)
     VALUES (?, ?, ?, ?, NULL, ?)`,
  );
  for (const finding of findings) {
    insert.run(uuid(), finding.postId, finding.whatDiffered, finding.suggestion, nowIso());
  }
}

export function listDnaFindings(): {
  postId: string;
  whatDiffered: string;
  suggestion: string;
}[] {
  return (
    getDb()
      .prepare(
        "SELECT post_id, what_differed, suggestion FROM dna_findings ORDER BY created_at ASC",
      )
      .all() as { post_id: string; what_differed: string; suggestion: string }[]
  ).map((row) => ({
    postId: row.post_id,
    whatDiffered: row.what_differed,
    suggestion: row.suggestion,
  }));
}
