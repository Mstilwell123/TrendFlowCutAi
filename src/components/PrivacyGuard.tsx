"use client";

import type { PrivacyScanResult } from "@/lib/privacy/scan";

export function PrivacyGuard({
  scan,
  acknowledged,
  busy,
  onAck,
  onRedact,
  onRescan,
}: {
  scan: PrivacyScanResult;
  acknowledged: boolean;
  busy: boolean;
  onAck: () => void;
  onRedact: () => void;
  onRescan: () => void;
}) {
  const clean = scan.status === "clean";
  const flagged = scan.status === "flagged";
  const failed = scan.status === "error";

  return (
    <div
      className={`card privacy-card ${clean ? "clean" : flagged ? "flagged" : "error"}`}
      data-testid="privacy-guard"
      data-status={scan.status}
    >
      <strong>Screen privacy</strong>
      {!scan.scannedAt ? (
        <p className="muted" data-testid="privacy-loading">
          Scanning transcripts, captions, and frames…
        </p>
      ) : null}
      {clean && scan.scannedAt ? (
        <p data-testid="privacy-clean">No sensitive info detected</p>
      ) : null}
      {failed ? (
        <p className="seller-error" data-testid="privacy-error">
          Privacy scan error: {scan.error || "The scan could not finish."}
        </p>
      ) : null}
      {flagged ? (
        <div data-testid="privacy-flagged">
          <p className="seller-error">
            Sensitive info was found. Review, redact, or acknowledge before export.
          </p>
          <ul className="privacy-list">
            {scan.findings.map((finding) => (
              <li key={finding.id}>
                <strong>{finding.label}</strong>
                <span>
                  {finding.snippet}
                  {finding.timestamp != null ? ` · ${finding.timestamp.toFixed(1)}s` : ""}
                  {` · ${finding.source}`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {!scan.ocrAvailable ? (
        <p className="muted">Frame OCR is unavailable in this local stack. Transcripts, captions, and metadata were still scanned.</p>
      ) : (
        <p className="muted">Transcripts, captions, metadata, and sampled frames were scanned.</p>
      )}
      <div className="chip-row" style={{ marginTop: 10 }}>
        <button className="chip" type="button" disabled={busy} onClick={onRescan}>
          Scan again
        </button>
        {flagged ? (
          <button className="chip" type="button" disabled={busy} onClick={onRedact}>
            Redact flagged text
          </button>
        ) : null}
        {(flagged || failed) && !acknowledged ? (
          <button
            className="chip"
            type="button"
            data-testid="privacy-ack"
            disabled={busy}
            onClick={onAck}
          >
            I reviewed this
          </button>
        ) : null}
      </div>
      {acknowledged && (flagged || failed) ? (
        <p className="muted">Reviewed. Export and approval are unlocked for this cut.</p>
      ) : null}
    </div>
  );
}
