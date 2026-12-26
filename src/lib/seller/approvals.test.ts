import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

describe("one approved version per video", () => {
  const start = process.cwd();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "trendflow-approvals-"));
  let store: typeof import("./store");

  beforeAll(async () => {
    process.chdir(folder);
    vi.resetModules();
    store = await import("./store");
    const { insertVideo } = await import("../repo");
    insertVideo({ id: "video-1", title: "Balm", mode: "seller" });
    store.replaceEditVersions(
      "video-1",
      [1, 2, 3].map((index) => ({
        id: `version-${index}`,
        video_id: "video-1",
        version_index: index,
        label: `Version ${index}`,
        output_path: `/tmp/${index}.mp4`,
        duration_sec: 5,
        opening: "",
        ending: "",
        caption_text: "",
      })),
    );
  });

  afterAll(() => {
    process.chdir(start);
    fs.rmSync(folder, { recursive: true, force: true });
  });

  const approved = () =>
    store.listEditVersions("video-1").filter((row) => row.approved).map((row) => row.id);

  it("replaces the earlier yes when another version is approved", () => {
    store.approveVersion("version-1", "hash-1", "key-1");
    store.approveVersion("version-2", "hash-2", "key-2");
    expect(approved()).toEqual(["version-2"]);
  });

  it("takes back a yes but keeps the send key, so the same post cannot go twice", () => {
    store.withdrawApproval("video-1");
    expect(approved()).toEqual([]);
    expect(store.getEditVersion("version-2")?.send_key).toBe("key-2");
  });

  it("removes finished versions once the cut has changed", () => {
    store.dropFinishedVersions("video-1");
    expect(store.listEditVersions("video-1")).toEqual([]);
  });
});
