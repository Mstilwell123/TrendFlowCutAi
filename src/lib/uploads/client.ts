export const CLIENT_CHUNK_SIZE = 4 * 1024 * 1024;

export type UploadProgress = {
  bytesSent: number;
  bytesTotal: number;
  percent: number;
};

export type ResumableUploadHandle = {
  pause: () => void;
  resume: () => void;
  cancel: () => Promise<void>;
  done: Promise<{ id: string }>;
};

type StatusPayload = {
  id: string;
  missing: number[];
  received: number[];
  bytesReceived: number;
  size: number;
  chunkSize: number;
  complete: boolean;
  status: string;
  error?: string;
};

async function readJson(response: Response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error || "Upload failed");
  }
  return payload;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function startResumableUpload(
  file: File,
  onProgress: (progress: UploadProgress) => void,
): ResumableUploadHandle {
  let paused = false;
  let cancelled = false;
  let sessionId: string | null = null;
  let resumeWaiters: Array<() => void> = [];

  const pauseGate = async () => {
    while (paused && !cancelled) {
      await new Promise<void>((resolve) => resumeWaiters.push(resolve));
    }
  };

  const done = (async () => {
    const init = await readJson(
      await fetch("/api/uploads/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filename: file.name || "talk.webm",
          size: file.size,
          mime: file.type || "video/webm",
          chunkSize: CLIENT_CHUNK_SIZE,
        }),
      }),
    );
    sessionId = init.id as string;
    const chunkSize = Number(init.chunkSize) || CLIENT_CHUNK_SIZE;
    const totalChunks = Number(init.totalChunks) || Math.ceil(file.size / chunkSize);

    const refreshProgress = (bytesSent: number) => {
      onProgress({
        bytesSent,
        bytesTotal: file.size,
        percent: file.size === 0 ? 0 : Math.min(100, Math.round((bytesSent / file.size) * 100)),
      });
    };

    let status = (await readJson(
      await fetch(`/api/uploads/${sessionId}/status`),
    )) as StatusPayload;
    refreshProgress(status.bytesReceived || 0);

    const missing = new Set(status.missing ?? Array.from({ length: totalChunks }, (_, i) => i));

    for (let index = 0; index < totalChunks; index += 1) {
      if (!missing.has(index)) continue;
      let attempt = 0;
      while (true) {
        if (cancelled) throw new Error("Upload cancelled");
        await pauseGate();
        if (cancelled) throw new Error("Upload cancelled");
        const start = index * chunkSize;
        const blob = file.slice(start, Math.min(file.size, start + chunkSize));
        try {
          const response = await fetch(`/api/uploads/${sessionId}/chunk?index=${index}`, {
            method: "PUT",
            headers: { "Content-Type": "application/octet-stream" },
            body: blob,
          });
          status = (await readJson(response)) as StatusPayload;
          refreshProgress(status.bytesReceived || 0);
          break;
        } catch (error) {
          attempt += 1;
          if (attempt >= 4) throw error;
          await wait(400 * attempt);
          status = (await readJson(
            await fetch(`/api/uploads/${sessionId}/status`),
          )) as StatusPayload;
          if (!status.missing.includes(index)) {
            refreshProgress(status.bytesReceived || 0);
            break;
          }
        }
      }
    }

    const complete = await readJson(
      await fetch(`/api/uploads/${sessionId}/complete`, { method: "POST" }),
    );
    refreshProgress(file.size);
    return { id: complete.id as string };
  })();

  return {
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      const waiters = resumeWaiters;
      resumeWaiters = [];
      waiters.forEach((resolve) => resolve());
    },
    async cancel() {
      cancelled = true;
      paused = false;
      resumeWaiters.forEach((resolve) => resolve());
      resumeWaiters = [];
      if (sessionId) {
        await fetch(`/api/uploads/${sessionId}`, { method: "DELETE" }).catch(() => undefined);
      }
    },
    done,
  };
}
