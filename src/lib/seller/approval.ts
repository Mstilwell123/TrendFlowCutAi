import { createHash } from "node:crypto";

export type ApprovalRecord = {
  approved: boolean;
  approvalHash: string | null;
  sendKey: string | null;
};

export function hashApproval(parts: {
  videoBytes: Buffer | string;
  captions: string;
  draftsJson: string;
  product: string;
  price: string;
  action: string;
}): string {
  const hash = createHash("sha256");
  hash.update(parts.videoBytes);
  hash.update("\n");
  hash.update(parts.captions);
  hash.update("\n");
  hash.update(parts.draftsJson);
  hash.update("\n");
  hash.update(parts.product);
  hash.update("\n");
  hash.update(parts.price);
  hash.update("\n");
  hash.update(parts.action);
  return hash.digest("hex");
}

export function approvalMatches(
  record: ApprovalRecord,
  currentHash: string,
): boolean {
  return Boolean(
    record.approved && record.approvalHash && record.approvalHash === currentHash,
  );
}

export function clearApproval(): ApprovalRecord {
  return { approved: false, approvalHash: null, sendKey: null };
}

export function approvalAfterEdit(
  record: ApprovalRecord,
  edited: boolean,
): ApprovalRecord {
  if (!edited) return record;
  return clearApproval();
}
