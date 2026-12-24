import { config } from "../config";
import type { Platform } from "../seller/types";

export type PublishRequest = {
  sendKey: string;
  platform: Platform;
  title: string;
  body: string;
  videoPath: string;
};

export type PublishResult = {
  provider: string;
  mode: "dry-run" | "live";
  status: "dry_run" | "sent" | "failed";
  detail: string;
};

export interface Publisher {
  send(request: PublishRequest): Promise<PublishResult>;
}

export class DryRunPublisher implements Publisher {
  async send(request: PublishRequest): Promise<PublishResult> {
    return {
      provider: "BulkPublish dry-run",
      mode: "dry-run",
      status: "dry_run",
      detail: `Dry-run. Would send ${request.platform} with send key ${request.sendKey}. Nothing was posted.`,
    };
  }
}

export class BulkPublishAdapter implements Publisher {
  async send(request: PublishRequest): Promise<PublishResult> {
    const key = process.env.BULKPUBLISH_API_KEY;
    if (!config.bulkPublishEnabled || !key) {
      return new DryRunPublisher().send(request);
    }

    // This build never posts to a real account, even if a key is present.
    if (process.env.TRENDFLOW_ALLOW_LIVE_POST !== "true") {
      return {
        provider: "BulkPublish",
        mode: "live",
        status: "failed",
        detail: "Live posting is blocked in this build. Nothing was posted.",
      };
    }

    const response = await fetch("https://api.bulkpublish.com/api/posts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `${request.sendKey}:${request.platform}`,
      },
      body: JSON.stringify({
        content: request.body,
        status: "draft",
        platformContent: { [request.platform]: request.body },
      }),
    });
    if (!response.ok) {
      return {
        provider: "BulkPublish",
        mode: "live",
        status: "failed",
        detail: `BulkPublish refused ${request.platform}: ${response.status}`,
      };
    }
    return {
      provider: "BulkPublish",
      mode: "live",
      status: "sent",
      detail: `BulkPublish accepted ${request.platform} as a draft.`,
    };
  }
}

export function getPublisher(): Publisher {
  if (config.bulkPublishEnabled && process.env.BULKPUBLISH_API_KEY) {
    return new BulkPublishAdapter();
  }
  return new DryRunPublisher();
}

export function sendingState(): {
  enabled: boolean;
  mode: "dry-run" | "live";
  label: string;
} {
  const enabled = config.bulkPublishEnabled && Boolean(process.env.BULKPUBLISH_API_KEY);
  if (enabled) {
    return {
      enabled: true,
      mode: "live",
      label: "Sending is on",
    };
  }
  return {
    enabled: false,
    mode: "dry-run",
    label: "Dry-run. Sending is off. Nothing is posted to a real account.",
  };
}
