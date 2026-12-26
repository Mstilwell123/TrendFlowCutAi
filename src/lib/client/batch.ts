import type { LiveSegment } from "@/components/LiveCutEditor";
import type { ContactSheetMeta } from "@/lib/edit/contactSheet";
import type { PrivacyScanResult } from "@/lib/privacy/scan";

/** Order the seller reads them in. */
export const PLACES = [
  { id: "tiktok", name: "TikTok" },
  { id: "instagram", name: "Instagram" },
  { id: "youtube", name: "YouTube" },
  { id: "facebook", name: "Facebook" },
  { id: "linkedin", name: "LinkedIn" },
  { id: "x", name: "X" },
] as const;

export type PlaceId = (typeof PLACES)[number]["id"];

export type Token = {
  text: string;
  start: number;
  end: number;
  cut: boolean;
  cutId: string | null;
};

export type Draft = { platform: string; title: string; body: string; source: string };

export type SendRow = { platform: string; status: string; detail: string };

export type Version = {
  id: string;
  label: string;
  opening: string;
  media: string;
  version_index: number;
  approved: boolean;
  drafts: Draft[];
  sends: SendRow[];
};

export type BatchVideo = {
  id: string;
  title: string;
  status: string;
  error: string | null;
  duration: number;
  outputDuration: number;
  sourceMedia: string;
  demos: { start: number; end: number }[];
  segments: LiveSegment[];
  tokens: Token[];
  activeCutText: string;
  tightness: "relaxed" | "normal" | "tight";
  captionStyle: string;
  motionTitle: string;
  privacy: PrivacyScanResult;
  privacyAck: boolean;
  contactSheet: ContactSheetMeta;
  contactSheetMedia: string;
  versions: Version[];
};

export type BatchPayload = {
  batch: { id: string; status: string; product: string; price: string; action: string };
  sending: { enabled: boolean; label: string };
  videos: BatchVideo[];
};

/** Talks to our own server. Throws with a sentence that can be shown to the seller. */
export async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("We can’t reach TrendFlow. Check your internet, then try again.");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "That didn’t work. Please try again.");
  }
  return payload as T;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "That didn’t work. Please try again.";
}

export async function loadBatch(id: string | null): Promise<BatchPayload | null> {
  const batchId =
    id ?? (await api<{ batch: { id: string } | null }>("/api/batches")).batch?.id ?? null;
  return batchId ? api<BatchPayload>(`/api/batches/${batchId}`) : null;
}

/** The server marks a video ready only after the cut, the three versions and the privacy check are done. */
export function isWorking(video: BatchVideo): boolean {
  return ["uploaded", "queued", "processing"].includes(video.status);
}

const pickKey = (videoId: string) => `trendflow.start.${videoId}`;

/** Which of the three openings the seller chose on Watch. Send posts this one. */
export function chosenVersion(video: BatchVideo): Version | undefined {
  const approved = video.versions.find((version) => version.approved);
  if (approved) return approved;
  const saved = Number(sessionStorage.getItem(pickKey(video.id)) || 1);
  return video.versions.find((version) => version.version_index === saved) ?? video.versions[0];
}

export function chooseVersion(videoId: string, versionIndex: number): void {
  sessionStorage.setItem(pickKey(videoId), String(versionIndex));
}
