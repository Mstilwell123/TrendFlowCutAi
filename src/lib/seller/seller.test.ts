import { describe, expect, it } from "vitest";
import { planCuts } from "../edit/planCuts";
import { approvalAfterEdit, approvalMatches, hashApproval } from "./approval";
import { draftsFitLimits, draftsStayWithinGivenFacts, templateDrafts } from "./drafts";
import { protectDemoFootage } from "./demoProtect";
import { factsNotGiven } from "./facts";
import { decidePlatformSend, platformsToSend } from "./sendGuard";
import { planThreeVersions, versionsDiffer } from "./versions";

const offer = {
  product: "Cedar soap",
  price: "$12",
  action: "Tap the shop link",
};

const transcript = "This cedar soap is the one I use. Tap the shop link.";

describe("demo protection", () => {
  it("does not cut silent footage inside a demo marker", () => {
    const cuts = protectDemoFootage(
      [
        {
          start: 4,
          end: 8,
          reason: "silence",
          label: "Silence or dead space (4.00s)",
          confidence: 0.9,
        },
      ],
      [{ start: 4.5, end: 7.5 }],
    );
    expect(cuts.some((cut) => cut.start < 6 && cut.end > 6)).toBe(false);
    expect(cuts.every((cut) => cut.end <= 4.5 || cut.start >= 7.5)).toBe(true);
  });

  it("does not cut a marked demo even when another automatic cut covers it", () => {
    const cuts = protectDemoFootage(
      [
        {
          start: 1,
          end: 6,
          reason: "retake",
          label: "Earlier take",
          confidence: 0.8,
        },
      ],
      [{ start: 3, end: 5 }],
    );
    expect(cuts.some((cut) => cut.start < 4 && cut.end > 4)).toBe(false);
  });

  it("keeps a marked demo on the planned timeline", () => {
    const result = planCuts({
      duration: 10,
      words: [
        { text: "Look", start: 0.2, end: 0.6 },
        { text: "here", start: 8.2, end: 8.6 },
      ],
      silences: [{ start: 0.6, end: 8.2 }],
      retakes: [],
      demoMarkers: [{ start: 2, end: 6 }],
    });
    const cutThroughDemo = result.segments.some(
      (segment) =>
        segment.action === "cut" && segment.start < 4 && segment.end > 4,
    );
    expect(cutThroughDemo).toBe(false);
  });
});

describe("three versions", () => {
  it("makes three versions that open or end differently", () => {
    const plans = planThreeVersions(transcript, offer);
    expect(plans).toHaveLength(3);
    expect(versionsDiffer(plans)).toBe(true);
    expect(plans[1].opening).toBe("Cedar soap");
    expect(plans[2].ending).toContain("$12");
    expect(plans[2].ending).toContain("Tap the shop link");
  });
});

describe("post drafts", () => {
  it("writes six platform drafts with no fact the seller did not give", () => {
    const drafts = templateDrafts(offer, transcript);
    expect(drafts).toHaveLength(6);
    expect(draftsFitLimits(drafts)).toBe(true);
    expect(draftsStayWithinGivenFacts(drafts, offer, transcript)).toBe(true);
    for (const draft of drafts) {
      expect(draft.body).toContain("Cedar soap");
      expect(`${draft.title} ${draft.body}`).toContain("$12");
      expect(draft.body.toLowerCase()).not.toContain("discount");
      expect(draft.body.toLowerCase()).not.toContain("review");
    }
  });

  it("rejects a draft that invents a price or a discount", () => {
    expect(factsNotGiven("Cedar soap is $9 today", offer, transcript)).toContain("$9");
    expect(
      factsNotGiven("Cedar soap with a discount", offer, transcript).length,
    ).toBeGreaterThan(0);
  });
});

describe("approval", () => {
  it("removes approval after an edit", () => {
    const hash = hashApproval({
      videoBytes: "video-a",
      captions: "hello",
      draftsJson: "[]",
      product: offer.product,
      price: offer.price,
      action: offer.action,
    });
    const approved = { approved: true, approvalHash: hash, sendKey: "send-1" };
    expect(approvalMatches(approved, hash)).toBe(true);

    const editedHash = hashApproval({
      videoBytes: "video-a",
      captions: "hello",
      draftsJson: "[]",
      product: offer.product,
      price: "$14",
      action: offer.action,
    });
    const afterEdit = approvalAfterEdit(approved, true);
    expect(afterEdit.approved).toBe(false);
    expect(approvalMatches(afterEdit, editedHash)).toBe(false);
  });
});

describe("double send", () => {
  it("blocks a second send of the same key and platform", () => {
    expect(decidePlatformSend(undefined)).toBe("send");
    expect(
      decidePlatformSend({
        sendKey: "send-1",
        platform: "tiktok",
        status: "dry_run",
      }),
    ).toBe("already");
    expect(
      decidePlatformSend({
        sendKey: "send-1",
        platform: "tiktok",
        status: "pending",
      }),
    ).toBe("in_flight");

    const plan = platformsToSend(
      ["tiktok", "youtube"],
      [{ sendKey: "send-1", platform: "tiktok", status: "dry_run" }],
      "send-1",
    );
    expect(plan.find((step) => step.platform === "tiktok")?.decision).toBe("already");
    expect(plan.find((step) => step.platform === "youtube")?.decision).toBe("send");
  });

  it("retries only a failed platform", () => {
    expect(
      decidePlatformSend({
        sendKey: "send-1",
        platform: "x",
        status: "failed",
      }),
    ).toBe("retry");
    const plan = platformsToSend(
      ["tiktok", "x"],
      [
        { sendKey: "send-1", platform: "tiktok", status: "dry_run" },
        { sendKey: "send-1", platform: "x", status: "failed" },
      ],
      "send-1",
      "x",
    );
    expect(plan).toEqual([{ platform: "x", decision: "retry" }]);
  });
});
