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
    <ul className="clip-list">
      {items.map((item, index) => {
        const name = `Video ${index + 1}`;
        return (
          <li key={item.localId}>
            <div className="clip-top">
              <div>
                <strong>{name}</strong>
                <div className="small-note" role="status">
                  {labelFor(item)}
                </div>
              </div>
              <div className="clip-buttons">
                {item.status === "uploading" ? (
                  <button
                    className="link-button"
                    type="button"
                    aria-label={`Pause ${name}`}
                    onClick={() => onPause(item.localId)}
                  >
                    Pause
                  </button>
                ) : null}
                {item.status === "paused" ? (
                  <button
                    className="link-button"
                    type="button"
                    aria-label={`Keep saving ${name}`}
                    onClick={() => onResume(item.localId)}
                  >
                    Keep going
                  </button>
                ) : null}
                {item.status === "error" || item.status === "cancelled" ? (
                  <button
                    className="link-button"
                    type="button"
                    aria-label={`Try ${name} again`}
                    onClick={() => onRetry(item.localId)}
                  >
                    Try again
                  </button>
                ) : null}
                {item.status !== "cancelled" ? (
                  <button
                    className="link-button"
                    type="button"
                    aria-label={`Remove ${name}`}
                    onClick={() => onCancel(item.localId)}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
            </div>
            {item.status === "uploading" || item.status === "paused" ? (
              <div
                className="progress"
                role="progressbar"
                aria-label={`Saving ${name}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={item.percent}
              >
                <span style={{ width: `${item.percent}%` }} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

function labelFor(item: QueueItem): string {
  if (item.status === "queued") return "Waiting to save";
  if (item.status === "uploading") return `Saving, ${item.percent}% done`;
  if (item.status === "paused") return `Paused at ${item.percent}%`;
  if (item.status === "done") return "Saved";
  if (item.status === "cancelled") return "Removed";
  return `It didn’t save. ${item.error || "Check your internet, then try again."}`;
}
