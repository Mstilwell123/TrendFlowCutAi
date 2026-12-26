export type MicCheckResult = "too_quiet" | "good" | "clipping";

export type MicCheckError = "permission_denied" | "no_mic" | "unsupported" | "failed";

export type MicLevelSample = {
  rms: number;
  peak: number;
};

export const MIC_CHECK_SECONDS = 5;
export const MIC_QUIET_RMS = 0.02;
export const MIC_CLIP_PEAK = 0.98;

export function rmsFromTimeDomain(bytes: Uint8Array): { rms: number; peak: number } {
  if (bytes.length === 0) return { rms: 0, peak: 0 };
  let sum = 0;
  let peak = 0;
  for (const value of bytes) {
    const centered = (value - 128) / 128;
    const abs = Math.abs(centered);
    sum += centered * centered;
    if (abs > peak) peak = abs;
  }
  return { rms: Math.sqrt(sum / bytes.length), peak };
}

export function classifyMicLevel(samples: MicLevelSample[]): MicCheckResult {
  if (samples.length === 0) return "too_quiet";
  const peak = Math.max(...samples.map((sample) => sample.peak));
  const rms =
    samples.reduce((total, sample) => total + sample.rms, 0) / samples.length;
  return classifyMicStats(rms, peak);
}

export function classifyMicStats(rms: number, peak: number): MicCheckResult {
  if (peak >= MIC_CLIP_PEAK) return "clipping";
  if (rms < MIC_QUIET_RMS) return "too_quiet";
  return "good";
}

export function micCheckLabel(result: MicCheckResult): string {
  if (result === "too_quiet") return "Too quiet";
  if (result === "clipping") return "Clipping";
  return "Good level";
}

export function micCheckErrorLabel(error: MicCheckError): string {
  if (error === "permission_denied") {
    return "Microphone permission was denied. You can still upload a video.";
  }
  if (error === "no_mic") {
    return "No microphone was found. You can still upload a video.";
  }
  if (error === "unsupported") {
    return "This browser cannot run the mic check. You can still upload a video.";
  }
  return "The mic check did not finish. You can still upload a video.";
}

export function classifyGetUserMediaError(error: unknown): MicCheckError {
  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: string }).name)
      : "";
  const message =
    error && typeof error === "object" && "message" in error
      ? String((error as { message?: string }).message)
      : String(error || "");
  if (name === "NotAllowedError" || name === "PermissionDeniedError") {
    return "permission_denied";
  }
  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    /no mic|not found|requested device not found/i.test(message)
  ) {
    return "no_mic";
  }
  if (name === "NotSupportedError" || name === "TypeError") {
    return "unsupported";
  }
  return "failed";
}
