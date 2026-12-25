import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { migrateSellerTrustDown, migrateSellerTrustUp } from "./db";

describe("seller trust migrations", () => {
  it("adds and removes motion title and privacy columns", () => {
    const database = new Database(":memory:");
    database.exec(`
      CREATE TABLE videos (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        caption_style TEXT NOT NULL DEFAULT 'clean'
      );
    `);
    migrateSellerTrustUp(database);
    const up = database.prepare("PRAGMA table_info(videos)").all() as { name: string }[];
    const names = up.map((row) => row.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "motion_title",
        "privacy_json",
        "privacy_ack",
        "contact_sheet_json",
      ]),
    );
    migrateSellerTrustDown(database);
    const down = database.prepare("PRAGMA table_info(videos)").all() as { name: string }[];
    const remaining = down.map((row) => row.name);
    expect(remaining).not.toContain("motion_title");
    expect(remaining).not.toContain("privacy_json");
    expect(remaining).toContain("caption_style");
    database.close();
  });
});
