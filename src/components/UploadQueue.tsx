"use client";

export type QueueStatus =
  | "queued"
  | "uploading"
  | "paused"
  | "done"
  | "error"
  | "cancelled";

export type QueueItem = {
  localId: string;
  name: string;
  size: number;
  percent: number;
  status: QueueStatus;
  error?: string;
  uploadId?: string;
};

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function UploadQueue({
  items,
  onPause,
  onResume,
  onRetry,
  onCancel,
}: {
  items: QueueItem[];
  onPause: (localId: string) => void;
  onResume: (localId: string) => void;
  onRetry: (localId: string) => void;
  onCancel: (localId: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <div className="upload-queue" aria-live="polite">
      <strong>Captured clips</strong>
      <p className="muted">Large phone videos upload in pieces and can resume if the connection drops.</p>
      <ul>
        {items.map((item) => (
          <li key={item.localId} className="upload-item">
            <div className="upload-item-top">
              <div>
                <strong>{item.name}</strong>
                <div className="muted">
                  {formatSize(item.size)} · {labelFor(item)}
                </div>
              </div>
              <div className="upload-item-actions">
                {item.status === "uploading" ? (
                  <button className="chip" type="button" onClick={() => onPause(item.localId)}>
                    Pause
                  </button>
                ) : null}
                {item.status === "paused" ? (
                  <button className="chip" type="button" onClick={() => onResume(item.localId)}>
                    Resume
                  </button>
                ) : null}
                {item.status === "error" || item.status === "cancelled" ? (
                  <button className="chip" type="button" onClick={() => onRetry(item.localId)}>
                    Retry
                  </button>
                ) : null}
                {item.status !== "done" ? (
                  <button className="chip" type="button" onClick={() => onCancel(item.localId)}>
                    Cancel
                  </button>
                ) : null}
              </div>
            </div>
            <div
              className="upload-bar"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={item.percent}
            >
              <span style={{ width: `${item.percent}%` }} />
            </div>
            {item.error ? <p className="seller-error">{item.error}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}

function labelFor(item: QueueItem): string {
  if (item.status === "queued") return "Waiting";
  if (item.status === "uploading") return `${item.percent}%`;
  if (item.status === "paused") return `Paused at ${item.percent}%`;
  if (item.status === "done") return "Ready";
  if (item.status === "cancelled") return "Cancelled";
  return "Needs retry";
}
