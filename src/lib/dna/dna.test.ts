import { describe, expect, it } from "vitest";
import {
  DNA_POST_THRESHOLD,
  buildDnaSnapshot,
  formatMetric,
  generalTips,
} from "./engine";
import type { DnaPostRecord } from "./types";

function post(
  id: string,
  platform: DnaPostRecord["platform"],
  metrics: Partial<DnaPostRecord["metrics"]>,
  hook = "Open with the problem",
): DnaPostRecord {
  return {
    id,
    videoId: `video-${id}`,
    platform,
    title: `Post ${id}`,
    hook,
    postedAt: "2026-12-20T12:00:00.000Z",
    metrics: {
      views: metrics.views ?? null,
      likes: metrics.likes ?? null,
      comments: metrics.comments ?? null,
      shares: metrics.shares ?? null,
      saves: metrics.saves ?? null,
      linkClicks: metrics.linkClicks ?? null,
      capturedAt: "2026-12-21T12:00:00.000Z",
      source: "manual",
    },
  };
}

describe("DNA metric display", () => {
  it('renders missing metrics as "n/a", never 0', () => {
    expect(formatMetric(null)).toBe("n/a");
    expect(formatMetric(undefined)).toBe("n/a");
    expect(formatMetric(0)).toBe("0");
    expect(formatMetric(12)).toBe("12");
  });
});

describe("DNA still learning", () => {
  it("shows Still learning and labeled general tips below 3 posted videos with metrics", () => {
    const snapshot = buildDnaSnapshot([
      post("1", "tiktok", { views: 120, likes: 8 }),
      post("2", "tiktok", { views: 90 }),
    ]);

    expect(snapshot.status).toBe("still_learning");
    expect(snapshot.headline).toBe("Still learning");
    expect(snapshot.postsWithMetrics).toBe(2);
    expect(snapshot.postsWithMetrics).toBeLessThan(DNA_POST_THRESHOLD);
    expect(snapshot.generalTips.length).toBeGreaterThan(0);
    expect(snapshot.generalTips.every((tip) => tip.kind === "general")).toBe(true);
    expect(snapshot.recap).toBeNull();
    expect(snapshot.findings).toEqual([]);
    expect(snapshot.suggestions).toEqual([]);
    expect(JSON.stringify(snapshot)).not.toMatch(/retention/i);
    expect(snapshot.posts[0].display.saves).toBe("n/a");
    expect(snapshot.posts[0].display.linkClicks).toBe("n/a");
    expect(snapshot.posts[1].display.likes).toBe("n/a");
  });

  it("does not invent views or sales in the still-learning state", () => {
    const snapshot = buildDnaSnapshot([]);
    expect(snapshot.status).toBe("still_learning");
    expect(snapshot.posts).toEqual([]);
    expect(generalTips().every((tip) => /general/i.test(tip.label))).toBe(true);
  });
});

describe("DNA baseline recap", () => {
  it("compares real posts to the seller baseline and writes a recap plus suggestions", () => {
    const snapshot = buildDnaSnapshot([
      post("1", "tiktok", { views: 100, likes: 4, comments: 1 }, "Hey everyone"),
      post("2", "tiktok", { views: 110, likes: 5, comments: 1 }, "Look at this"),
      post(
        "3",
        "tiktok",
        { views: 260, likes: 20, comments: 6, saves: 9 },
        "If you keep dropping screws, watch this",
      ),
    ]);

    expect(snapshot.status).toBe("ready");
    expect(snapshot.headline).not.toBe("Still learning");
    expect(snapshot.postsWithMetrics).toBeGreaterThanOrEqual(DNA_POST_THRESHOLD);
    expect(snapshot.recap).toBeTruthy();
    expect(snapshot.recap!.summary.length).toBeGreaterThan(20);
    expect(snapshot.recap!.bestPostIds).toContain("3");
    expect(snapshot.suggestions.length).toBeGreaterThanOrEqual(1);
    expect(snapshot.suggestions.length).toBeLessThanOrEqual(2);
    expect(snapshot.suggestions[0].text.length).toBeGreaterThan(8);
    expect(snapshot.findings.length).toBeGreaterThan(0);
    expect(snapshot.posts.find((item) => item.id === "1")!.display.linkClicks).toBe(
      "n/a",
    );
    expect(snapshot.baselines.tiktok?.views).toBeGreaterThan(0);
  });
});
