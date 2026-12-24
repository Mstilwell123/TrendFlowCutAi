import fs from "node:fs";
import { hashApproval } from "./approval";
import { batchForVideo, getEditVersion, listDrafts } from "./store";

export function currentApprovalHash(editVersionId: string): string | null {
  const version = getEditVersion(editVersionId);
  if (!version?.output_path || !fs.existsSync(version.output_path)) return null;
  const batch = batchForVideo(version.video_id);
  if (!batch) return null;
  const drafts = listDrafts(version.id).map((draft) => ({
    platform: draft.platform,
    title: draft.title,
    body: draft.body,
  }));
  return hashApproval({
    videoBytes: fs.readFileSync(version.output_path),
    captions: version.caption_text,
    draftsJson: JSON.stringify(drafts),
    product: batch.product,
    price: batch.price,
    action: batch.action,
  });
}
