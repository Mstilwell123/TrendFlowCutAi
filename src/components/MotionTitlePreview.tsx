"use client";

import {
  MOTION_TITLE_CONFIG,
  MOTION_TITLE_PRESETS,
  motionTitleCopy,
  motionTitleCss,
  motionTitleInnerHtml,
  parseMotionTitle,
  type MotionTitleId,
} from "@/lib/motion/titles";

export function MotionTitlePreview({
  preset,
  hook,
  product,
  price,
  action,
}: {
  preset: string;
  hook: string;
  product: string;
  price: string;
  action: string;
}) {
  const id = parseMotionTitle(preset);
  if (id === "none") return null;
  const copy = motionTitleCopy({ hook, product, price, action });
  return (
    <div
      className="hf-stage"
      data-testid="motion-title-preview"
      data-preset={id}
      dangerouslySetInnerHTML={{
        __html: `<style>${motionTitleCss()}</style>${motionTitleInnerHtml(id, copy)}`,
      }}
    />
  );
}

export function MotionTitlePicker({
  captionStyle,
  motionTitle,
  busy,
  onCaptionStyle,
  onMotionTitle,
}: {
  captionStyle: string;
  motionTitle: string;
  busy: boolean;
  onCaptionStyle: (style: string) => void;
  onMotionTitle: (preset: MotionTitleId) => void;
}) {
  return (
    <div className="card motion-title-card" data-testid="motion-title-picker">
      <strong>Captions and motion titles</strong>
      <p className="muted">Caption styles stay Clean, Bold, or Boxed. Motion titles preview on the clip.</p>
      <div className="chip-row" style={{ marginTop: 10 }}>
        {(["clean", "bold", "boxed"] as const).map((style) => (
          <button
            key={style}
            className={`chip ${captionStyle === style ? "active" : ""}`}
            type="button"
            disabled={busy}
            onClick={() => onCaptionStyle(style)}
          >
            {style[0].toUpperCase() + style.slice(1)}
          </button>
        ))}
      </div>
      <div className="chip-row" style={{ marginTop: 10 }}>
        {MOTION_TITLE_PRESETS.map((preset) => (
          <button
            key={preset}
            className={`chip ${parseMotionTitle(motionTitle) === preset ? "active" : ""}`}
            type="button"
            data-testid={`motion-title-${preset}`}
            disabled={busy}
            onClick={() => onMotionTitle(preset)}
          >
            {MOTION_TITLE_CONFIG[preset].label}
          </button>
        ))}
      </div>
    </div>
  );
}
