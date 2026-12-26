import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_CHUNK_SIZE,
  LEGACY_SINGLE_REQUEST_LIMIT_BYTES,
  assembleUpload,
  cancelUpload,
  completeUpload,
  getUploadStatus,
  initUpload,
  writeChunk,
} from "./chunked";

let root = "";

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tf-uploads-"));
});

afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

function bytes(label: string, size: number): Buffer {
  const buffer = Buffer.alloc(size, 0);
  buffer.write(label);
  return buffer;
}

describe("chunked resumable uploads", () => {
  it("initializes a session for a file larger than the old 500 MB single-request ceiling", () => {
    const size = LEGACY_SINGLE_REQUEST_LIMIT_BYTES + 12_000_000;
    const session = initUpload(
      {
        filename: "phone-clip.mov",
        size,
        mime: "video/quicktime",
        chunkSize: DEFAULT_CHUNK_SIZE,
      },
      root,
    );

    expect(session.id).toMatch(/^[a-zA-Z0-9_-]+$/);
    expect(session.size).toBe(size);
    expect(session.totalChunks).toBe(Math.ceil(size / DEFAULT_CHUNK_SIZE));
    expect(session.received).toEqual([]);
    expect(session.status).toBe("open");
    expect(getUploadStatus(session.id, root).missing.length).toBe(session.totalChunks);
  });

  it("writes ordered chunks to disk and reports resume status after a partial upload", () => {
    const chunkSize = 8;
    const session = initUpload(
      { filename: "talk.webm", size: 20, mime: "video/webm", chunkSize },
      root,
    );

    writeChunk(session.id, 0, bytes("AAAAAAA1", chunkSize), root);
    writeChunk(session.id, 1, bytes("BBBBBBB2", chunkSize), root);

    const status = getUploadStatus(session.id, root);
    expect(status.received).toEqual([0, 1]);
    expect(status.missing).toEqual([2]);
    expect(status.bytesReceived).toBe(16);
    expect(status.complete).toBe(false);

    const chunkPath = path.join(root, session.id, "chunk_00000");
    expect(fs.existsSync(chunkPath)).toBe(true);
    expect(fs.readFileSync(chunkPath).subarray(0, 8).toString()).toBe("AAAAAAA1");
  });

  it("accepts an idempotent retry of an already stored chunk", () => {
    const chunkSize = 8;
    const session = initUpload(
      { filename: "talk.webm", size: 16, mime: "video/webm", chunkSize },
      root,
    );
    const chunk = bytes("RETRY001", chunkSize);

    writeChunk(session.id, 0, chunk, root);
    const again = writeChunk(session.id, 0, chunk, root);

    expect(again.received).toEqual([0]);
    expect(again.bytesReceived).toBe(8);
    expect(fs.readdirSync(path.join(root, session.id)).filter((name) => name.startsWith("chunk_"))).toHaveLength(1);
  });

  it("rejects an invalid chunk index, size, or unknown session", () => {
    const chunkSize = 8;
    const session = initUpload(
      { filename: "talk.webm", size: 12, mime: "video/webm", chunkSize },
      root,
    );

    expect(() => writeChunk(session.id, 9, bytes("XXXXXXXX", chunkSize), root)).toThrow(
      /chunk index/i,
    );
    expect(() => writeChunk(session.id, 0, bytes("SHORT", 5), root)).toThrow(/chunk size/i);
    expect(() => writeChunk("missing-session", 0, bytes("AAAAAAA1", chunkSize), root)).toThrow(
      /not found/i,
    );
    expect(() => getUploadStatus("missing-session", root)).toThrow(/not found/i);
  });

  it("assembles chunks in order on complete and keeps the original bytes", () => {
    const chunkSize = 8;
    const session = initUpload(
      { filename: "talk.webm", size: 20, mime: "video/webm", chunkSize },
      root,
    );
    writeChunk(session.id, 2, bytes("CCCC", 4), root);
    writeChunk(session.id, 0, bytes("AAAAAAA1", chunkSize), root);
    writeChunk(session.id, 1, bytes("BBBBBBB2", chunkSize), root);

    const assembled = completeUpload(session.id, root);
    expect(assembled.size).toBe(20);
    expect(fs.readFileSync(assembled.path).toString()).toBe("AAAAAAA1BBBBBBB2CCCC");
    expect(getUploadStatus(session.id, root).complete).toBe(true);
    expect(getUploadStatus(session.id, root).status).toBe("complete");
  });

  it("refuses to finalize until every chunk is present", () => {
    const chunkSize = 8;
    const session = initUpload(
      { filename: "talk.webm", size: 16, mime: "video/webm", chunkSize },
      root,
    );
    writeChunk(session.id, 0, bytes("AAAAAAA1", chunkSize), root);
    expect(() => completeUpload(session.id, root)).toThrow(/missing/i);
    expect(() => assembleUpload(session.id, root)).toThrow(/missing/i);
  });

  it("cleans up chunk files and session metadata on cancel", () => {
    const chunkSize = 8;
    const session = initUpload(
      { filename: "talk.webm", size: 16, mime: "video/webm", chunkSize },
      root,
    );
    writeChunk(session.id, 0, bytes("AAAAAAA1", chunkSize), root);
    const dir = path.join(root, session.id);
    expect(fs.existsSync(dir)).toBe(true);

    cancelUpload(session.id, root);

    expect(fs.existsSync(dir)).toBe(false);
    expect(() => getUploadStatus(session.id, root)).toThrow(/not found/i);
  });
});
