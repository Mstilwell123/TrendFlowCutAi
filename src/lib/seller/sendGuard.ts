export type SendStatus = "pending" | "dry_run" | "sent" | "failed";

export type StoredSend = {
  sendKey: string;
  platform: string;
  status: SendStatus;
};

export type SendDecision = "send" | "already" | "retry" | "in_flight";

export function decidePlatformSend(
  existing: StoredSend | undefined,
): SendDecision {
  if (!existing) return "send";
  if (existing.status === "failed") return "retry";
  if (existing.status === "pending") return "in_flight";
  return "already";
}

export function platformsToSend(
  platforms: string[],
  existing: StoredSend[],
  sendKey: string,
  retryPlatform?: string,
): { platform: string; decision: SendDecision }[] {
  return platforms
    .filter((platform) => !retryPlatform || platform === retryPlatform)
    .map((platform) => {
      const row = existing.find(
        (item) => item.sendKey === sendKey && item.platform === platform,
      );
      return { platform, decision: decidePlatformSend(row) };
    });
}
