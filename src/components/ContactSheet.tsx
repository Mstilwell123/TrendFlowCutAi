"use client";

import type { ContactSheetMeta } from "@/lib/edit/contactSheet";

export function ContactSheet({
  sheet,
  imageSrc,
}: {
  sheet: ContactSheetMeta;
  imageSrc: string;
}) {
  return (
    <div className="card contact-sheet" data-testid="contact-sheet" data-status={sheet.status}>
      <strong>Visual contact sheet</strong>
      <p className="muted">Key frames from the cut, so you can check framing at a glance.</p>
      {sheet.status === "loading" ? (
        <p className="muted" data-testid="contact-sheet-loading">
          Building the contact sheet…
        </p>
      ) : null}
      {sheet.status === "empty" ? (
        <p className="muted" data-testid="contact-sheet-empty">
          No frames yet. The sheet appears after the cut is ready.
        </p>
      ) : null}
      {sheet.status === "error" ? (
        <p className="seller-error" data-testid="contact-sheet-error">
          Contact sheet unavailable: {sheet.error || "Frames could not be sampled."}
        </p>
      ) : null}
      {sheet.status === "ready" && sheet.imagePath ? (
        <div className="contact-sheet-frame">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="contact-sheet-image"
            data-testid="contact-sheet-image"
            src={imageSrc}
            alt="Timestamped key frames from this cut"
          />
        </div>
      ) : null}
      {sheet.status === "ready" && !sheet.imagePath && sheet.frames.length > 0 ? (
        <p className="muted" data-testid="contact-sheet-fallback">
          Frame timestamps are ready, but the tiled image could not be built.
        </p>
      ) : null}
      {sheet.frames.length > 0 ? (
        <ol className="contact-sheet-times">
          {sheet.frames.map((frame) => (
            <li key={`${frame.index}-${frame.timestamp}`}>{frame.label}</li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}
