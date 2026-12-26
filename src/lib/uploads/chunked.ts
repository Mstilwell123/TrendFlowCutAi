import fs from "node:fs";
import path from "node:path";
import { v4 as uuid } from "uuid";
import { config } from "../config";
import { ensureDataDirs, safeId } from "../storage";

export const DEFAULT_CHUNK_SIZE = 4 * 1024 * 1024;
export const LEGACY_SINGLE_REQUEST_LIMIT_BYTES = 500 * 1024 * 1024;
export const MAX_CHUNKED_UPLOAD_BYTES = 8 * 1024 * 1024 * 1024;
export const ALLOWED_VIDEO_EXTENSIONS = new Set([
  ".mp4",
  ".mov",
  ".webm",
  ".mkv",
  ".m4v",
]);

export type UploadSessionStatus = "open" | "complete" | "cancelled";

export type UploadSession = {
  id: string;
  filename: string;
  size: number;
  mime: string;
  chunkSize: number;
  totalChunks: number;
  received: number[];
  status: UploadSessionStatus;
  assembledPath: string | null;
};

export type UploadStatus = UploadSession & {
  missing: number[];
  bytesReceived: number;
  complete: boolean;
};

type InitInput = {
  filename: string;
  size: number;
  mime?: string;
  chunkSize?: number;
};

function sessionsRoot(root?: string): string {
  if (root) {
    fs.mkdirSync(root, { recursive: true });
    return root;
  }
  ensureDataDirs();
  const dir = path.join(config.dataDir, "uploads", "sessions");
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function sessionDir(id: string, root?: string): string {
  return path.join(sessionsRoot(root), safeId(id));
}

function metaPath(id: string, root?: string): string {
  return path.join(sessionDir(id, root), "meta.json");
}

function chunkPath(id: string, index: number, root?: string): string {
  return path.join(sessionDir(id, root), `chunk_${String(index).padStart(5, "0")}`);
}

function readSession(id: string, root?: string): UploadSession {
  try {
    safeId(id);
  } catch {
    throw new Error("Upload session not found");
  }
  const file = metaPath(id, root);
  if (!fs.existsSync(file)) throw new Error("Upload session not found");
  return JSON.parse(fs.readFileSync(file, "utf8")) as UploadSession;
}

function writeSession(session: UploadSession, root?: string): void {
  fs.writeFileSync(metaPath(session.id, root), JSON.stringify(session, null, 2));
}

function expectedChunkBytes(session: UploadSession, index: number): number {
  const start = index * session.chunkSize;
  return Math.min(session.chunkSize, session.size - start);
}

function listReceived(session: UploadSession, root?: string): number[] {
  const received: number[] = [];
  for (let index = 0; index < session.totalChunks; index += 1) {
    const file = chunkPath(session.id, index, root);
    if (fs.existsSync(file) && fs.statSync(file).size === expectedChunkBytes(session, index)) {
      received.push(index);
    }
  }
  return received;
}

function toStatus(session: UploadSession, root?: string): UploadStatus {
  const received = listReceived(session, root);
  const missing = [];
  for (let index = 0; index < session.totalChunks; index += 1) {
    if (!received.includes(index)) missing.push(index);
  }
  const bytesReceived = received.reduce(
    (sum, index) => sum + expectedChunkBytes(session, index),
    0,
  );
  return {
    ...session,
    received,
    missing,
    bytesReceived,
    complete: session.status === "complete" || missing.length === 0,
  };
}

function extensionFor(filename: string): string {
  const ext = path.extname(filename || "").toLowerCase();
  return ext || ".webm";
}

export function initUpload(input: InitInput, root?: string): UploadSession {
  const filename = String(input.filename || "").trim() || "video.webm";
  const ext = extensionFor(filename);
  if (!ALLOWED_VIDEO_EXTENSIONS.has(ext)) {
    throw new Error(`Unsupported file type: ${filename}`);
  }
  const size = Number(input.size);
  if (!Number.isFinite(size) || size <= 0) {
    throw new Error("Upload size must be greater than 0");
  }
  if (size > MAX_CHUNKED_UPLOAD_BYTES) {
    throw new Error("This video is too large to upload");
  }
  const chunkSize = Math.max(
    1,
    Math.min(Number(input.chunkSize) || DEFAULT_CHUNK_SIZE, 16 * 1024 * 1024),
  );
  const id = uuid();
  const dir = sessionDir(id, root);
  fs.mkdirSync(dir, { recursive: true });
  const session: UploadSession = {
    id,
    filename,
    size,
    mime: String(input.mime || "application/octet-stream"),
    chunkSize,
    totalChunks: Math.ceil(size / chunkSize),
    received: [],
    status: "open",
    assembledPath: null,
  };
  writeSession(session, root);
  return session;
}

export function getUploadStatus(id: string, root?: string): UploadStatus {
  return toStatus(readSession(id, root), root);
}

export function writeChunk(
  id: string,
  index: number,
  data: Buffer | Uint8Array,
  root?: string,
): UploadStatus {
  const session = readSession(id, root);
  if (session.status === "cancelled") throw new Error("Upload session not found");
  if (session.status === "complete") return toStatus(session, root);
  if (!Number.isInteger(index) || index < 0 || index >= session.totalChunks) {
    throw new Error("Invalid chunk index");
  }
  const expected = expectedChunkBytes(session, index);
  const buffer = Buffer.from(data);
  const dest = chunkPath(id, index, root);
  if (fs.existsSync(dest) && fs.statSync(dest).size === expected) {
    if (buffer.length !== expected) throw new Error("Invalid chunk size");
    session.received = listReceived(session, root);
    writeSession(session, root);
    return toStatus(session, root);
  }
  if (buffer.length !== expected) throw new Error("Invalid chunk size");
  const temp = `${dest}.part`;
  fs.writeFileSync(temp, buffer);
  fs.renameSync(temp, dest);
  session.received = listReceived(session, root);
  writeSession(session, root);
  return toStatus(session, root);
}

export async function writeChunkStream(
  id: string,
  index: number,
  stream: ReadableStream<Uint8Array> | null,
  root?: string,
): Promise<UploadStatus> {
  const session = readSession(id, root);
  if (session.status !== "open") {
    if (session.status === "complete") return toStatus(session, root);
    throw new Error("Upload session not found");
  }
  if (!Number.isInteger(index) || index < 0 || index >= session.totalChunks) {
    throw new Error("Invalid chunk index");
  }
  if (!stream) throw new Error("Invalid chunk size");

  const expected = expectedChunkBytes(session, index);
  const dest = chunkPath(id, index, root);
  if (fs.existsSync(dest) && fs.statSync(dest).size === expected) {
    return toStatus(session, root);
  }

  const temp = `${dest}.part`;
  const handle = fs.createWriteStream(temp);
  const reader = stream.getReader();
  let written = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      written += value.byteLength;
      if (written > expected) {
        throw new Error("Invalid chunk size");
      }
      await new Promise<void>((resolve, reject) => {
        handle.write(Buffer.from(value), (error) => (error ? reject(error) : resolve()));
      });
    }
    await new Promise<void>((resolve, reject) => {
      handle.end((error: Error | null | undefined) => (error ? reject(error) : resolve()));
    });
  } catch (error) {
    handle.destroy();
    fs.rmSync(temp, { force: true });
    throw error;
  }

  if (written !== expected) {
    fs.rmSync(temp, { force: true });
    throw new Error("Invalid chunk size");
  }
  fs.renameSync(temp, dest);
  session.received = listReceived(session, root);
  writeSession(session, root);
  return toStatus(session, root);
}

export function assembleUpload(id: string, root?: string): { path: string; size: number } {
  const session = readSession(id, root);
  const status = toStatus(session, root);
  if (status.missing.length > 0) {
    throw new Error(`Upload is missing chunks: ${status.missing.join(", ")}`);
  }
  const ext = extensionFor(session.filename);
  const assembled = path.join(sessionDir(id, root), `assembled${ext}`);
  const out = fs.openSync(assembled, "w");
  try {
    for (let index = 0; index < session.totalChunks; index += 1) {
      const chunk = fs.readFileSync(chunkPath(id, index, root));
      fs.writeSync(out, chunk);
    }
  } finally {
    fs.closeSync(out);
  }
  const size = fs.statSync(assembled).size;
  if (size !== session.size) {
    fs.rmSync(assembled, { force: true });
    throw new Error("Assembled upload size does not match the original file");
  }
  return { path: assembled, size };
}

export function completeUpload(
  id: string,
  root?: string,
): { path: string; size: number; filename: string; mime: string } {
  const session = readSession(id, root);
  if (session.status === "complete" && session.assembledPath && fs.existsSync(session.assembledPath)) {
    return {
      path: session.assembledPath,
      size: session.size,
      filename: session.filename,
      mime: session.mime,
    };
  }
  const assembled = assembleUpload(id, root);
  session.status = "complete";
  session.assembledPath = assembled.path;
  session.received = listReceived(session, root);
  writeSession(session, root);
  for (let index = 0; index < session.totalChunks; index += 1) {
    fs.rmSync(chunkPath(id, index, root), { force: true });
    fs.rmSync(`${chunkPath(id, index, root)}.part`, { force: true });
  }
  return {
    path: assembled.path,
    size: assembled.size,
    filename: session.filename,
    mime: session.mime,
  };
}

export function consumeUpload(
  id: string,
  destPath: string,
  root?: string,
): { filename: string; mime: string; size: number } {
  const finished = completeUpload(id, root);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.copyFileSync(finished.path, destPath);
  cancelUpload(id, root);
  return { filename: finished.filename, mime: finished.mime, size: finished.size };
}

export function cancelUpload(id: string, root?: string): void {
  try {
    safeId(id);
  } catch {
    throw new Error("Upload session not found");
  }
  const dir = sessionDir(id, root);
  if (!fs.existsSync(dir)) throw new Error("Upload session not found");
  fs.rmSync(dir, { recursive: true, force: true });
}
