import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getPublisher, sendingState } from "@/lib/providers/bulkpublish";
import { approvalMatches } from "@/lib/seller/approval";
import { currentApprovalHash } from "@/lib/seller/currentHash";
import { platformsToSend } from "@/lib/seller/sendGuard";
import {
  getBatch,
  getEditVersion,
  getSendAttempt,
  insertSendAttempt,
  listBatchVideoIds,
  listDrafts,
  listEditVersions,
  listSendAttempts,
  updateSendAttempt,
} from "@/lib/seller/store";
import { PLATFORMS, type Platform } from "@/lib/seller/types";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Invalid batch id");
  }
  const batch = getBatch(id);
  if (!batch) return jsonError("Batch not found", 404);

  const body = (await request.json().catch(() => ({}))) as {
    retryPlatform?: string;
    versionId?: string;
  };

  const publisher = getPublisher();
  const results = [];

  for (const videoId of listBatchVideoIds(id)) {
    for (const version of listEditVersions(videoId)) {
      if (body.versionId && version.id !== body.versionId) continue;
      if (!version.approved || !version.send_key || !version.output_path) continue;

      const current = currentApprovalHash(version.id);
      if (
        !current ||
        !approvalMatches(
          {
            approved: Boolean(version.approved),
            approvalHash: version.approval_hash,
            sendKey: version.send_key,
          },
          current,
        )
      ) {
        return jsonError(
          "This video or its captions changed after approval. Approve it again before Send.",
          409,
        );
      }

      const existing = listSendAttempts(version.send_key).map((row) => ({
        sendKey: row.send_key,
        platform: row.platform,
        status: row.status as "pending" | "dry_run" | "sent" | "failed",
      }));
      const plan = platformsToSend(
        [...PLATFORMS],
        existing,
        version.send_key,
        body.retryPlatform,
      );
      const drafts = listDrafts(version.id);

      for (const step of plan) {
        const platform = step.platform as Platform;
        if (step.decision === "already" || step.decision === "in_flight") {
          const row = getSendAttempt(version.send_key, platform);
          results.push({
            versionId: version.id,
            platform,
            status: row?.status || "dry_run",
            detail: row?.detail || "Already recorded. This send was not repeated.",
            repeated: false,
          });
          continue;
        }

        const draft = drafts.find((item) => item.platform === platform);
        if (!draft) {
          results.push({
            versionId: version.id,
            platform,
            status: "failed",
            detail: "No draft for this platform.",
            repeated: false,
          });
          continue;
        }

        if (step.decision === "send") {
          const inserted = insertSendAttempt({
            sendKey: version.send_key,
            editVersionId: version.id,
            platform,
            status: "pending",
            detail: "Send key stored before sending.",
          });
          if (!inserted) {
            const row = getSendAttempt(version.send_key, platform);
            results.push({
              versionId: version.id,
              platform,
              status: row?.status || "pending",
              detail: "Already recorded. This send was not repeated.",
              repeated: false,
            });
            continue;
          }
        }

        const sent = await publisher.send({
          sendKey: version.send_key,
          platform,
          title: draft.title,
          body: draft.body,
          videoPath: version.output_path,
        });
        updateSendAttempt(version.send_key, platform, sent.status, sent.detail);
        results.push({
          versionId: version.id,
          platform,
          status: sent.status,
          detail: sent.detail,
          repeated: false,
        });
      }
    }
  }

  if (results.length === 0) {
    return jsonError("Approve a video before Send.");
  }

  const fresh = getEditVersion(results[0].versionId);
  return NextResponse.json({
    sending: sendingState(),
    results,
    sendKey: fresh?.send_key || null,
  });
}
