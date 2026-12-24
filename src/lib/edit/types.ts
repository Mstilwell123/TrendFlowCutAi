export type CutReason = "silence" | "filler" | "retake" | "manual";

export type Word = {
  text: string;
  start: number;
  end: number;
  confidence?: number;
};

export type TimeRange = {
  start: number;
  end: number;
};

export type PlannedCut = {
  start: number;
  end: number;
  reason: CutReason;
  label: string;
  confidence: number;
};

export type RetakeSpan = {
  start: number;
  end: number;
  confidence: number;
  label: string;
};

export type EditSegment = {
  id: string;
  start: number;
  end: number;
  action: "keep" | "cut";
  reason?: CutReason;
  confidence?: number;
  label?: string;
  restored: boolean;
};

export type PlanCutsInput = {
  duration: number;
  words: Word[];
  silences: TimeRange[];
  retakes: RetakeSpan[];
  minSilenceSec?: number;
  padSec?: number;
  demoMarkers?: TimeRange[];
};

export type PlanCutsResult = {
  segments: EditSegment[];
  cuts: PlannedCut[];
};
