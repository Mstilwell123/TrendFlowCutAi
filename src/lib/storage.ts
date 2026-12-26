import fs from "node:fs";
import path from "node:path";
import { config } from "./config";

export function ensureDataDirs() {
  for (const dir of [
    config.dataDir,
    path.join(config.dataDir, "uploads"),
    path.join(config.dataDir, "uploads", "sessions"),
    path.join(config.dataDir, "work"),
    path.join(config.dataDir, "outputs"),
    path.join(config.dataDir, "kits"),
  ]) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function videoDir(videoId: string): string {
  const dir = path.join(config.dataDir, "work", videoId);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function safeId(id: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) {
    throw new Error("Invalid id");
  }
  return id;
}

export function assertInsideData(filePath: string): string {
  const resolved = path.resolve(filePath);
  const root = path.resolve(config.dataDir);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error("Path is outside local storage");
  }
  return resolved;
}
