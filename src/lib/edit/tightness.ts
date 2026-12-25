export type CutTightness = "relaxed" | "normal" | "tight";

export const TIGHTNESS_SILENCE: Record<
  CutTightness,
  { minSilenceSec: number; padSec: number }
> = {
  relaxed: { minSilenceSec: 0.8, padSec: 0.16 },
  normal: { minSilenceSec: 0.45, padSec: 0.12 },
  tight: { minSilenceSec: 0.28, padSec: 0.08 },
};

export function parseTightness(value: unknown): CutTightness {
  if (value === "relaxed" || value === "tight" || value === "normal") return value;
  return "normal";
}
