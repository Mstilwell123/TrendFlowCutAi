import { remapWordsToEdit } from "./restore";
import type { EditSegment, Word } from "./types";

export type CaptionStyle = "clean" | "bold" | "boxed";

export type CaptionCue = {
  start: number;
  end: number;
  text: string;
};

export function buildCaptionCues(words: Word[], segments: EditSegment[]): CaptionCue[] {
  const kept = remapWordsToEdit(words, segments);
  const cues: CaptionCue[] = [];
  let bucket: typeof kept = [];

  const flush = () => {
    if (bucket.length === 0) return;
    cues.push({
      start: bucket[0].start,
      end: bucket[bucket.length - 1].end,
      text: bucket.map((word) => word.text.trim()).join(" ").replace(/\s+/g, " "),
    });
    bucket = [];
  };

  for (const word of kept) {
    if (bucket.length > 0) {
      const gap = word.start - bucket[bucket.length - 1].end;
      const longEnough = bucket.length >= 5 || word.end - bucket[0].start >= 2.2;
      if (gap > 0.45 || longEnough) flush();
    }
    bucket.push(word);
  }
  flush();
  return cues;
}

function assTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  const whole = Math.floor(secs);
  const centis = Math.round((secs - whole) * 100);
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(centis).padStart(2, "0")}`;
}

function escapeAss(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\{/g, "\\{").replace(/\}/g, "\\}");
}

export function captionStyleName(style: CaptionStyle): string {
  if (style === "bold") return "Bold";
  if (style === "boxed") return "Boxed";
  return "Clean";
}

export type OverlayCue = {
  start: number;
  end: number;
  text: string;
};

export function buildAssDocument(
  cues: CaptionCue[],
  style: CaptionStyle,
  overlays: OverlayCue[] = [],
): string {
  const styles: Record<CaptionStyle, string> = {
    clean:
      "Style: Clean,DejaVu Sans,64,&H00FFFFFF,&H000000FF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,4,1,2,60,60,220,1",
    bold:
      "Style: Bold,DejaVu Sans,72,&H0000E5FF,&H000000FF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,5,2,2,60,60,240,1",
    boxed:
      "Style: Boxed,DejaVu Sans,60,&H00FFFFFF,&H000000FF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,3,0,0,2,70,70,230,1",
  };

  const captionEvents = cues.map(
    (cue) =>
      `Dialogue: 0,${assTime(cue.start)},${assTime(cue.end)},${captionStyleName(style)},,0,0,0,,${escapeAss(cue.text)}`,
  );
  const overlayEvents = overlays.map(
    (cue) =>
      `Dialogue: 1,${assTime(cue.start)},${assTime(cue.end)},Card,,0,0,0,,${escapeAss(cue.text)}`,
  );
  const events = [...captionEvents, ...overlayEvents].join("\n");

  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
${styles[style]}
Style: Card,DejaVu Sans,58,&H0000D7FF,&H000000FF,&H00101010,&H80000000,-1,0,0,0,100,100,0,0,1,4,1,8,70,70,160,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${events}
`;
}

export function captionPlainText(cues: CaptionCue[]): string {
  return cues.map((cue) => cue.text).join(" ");
}
