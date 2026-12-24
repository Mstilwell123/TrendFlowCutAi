import { describe, expect, it } from "vitest";
import { FEATURE_PAGE } from "./featurePage";

describe("feature page copy", () => {
  it("keeps the two technologies in separate sections", () => {
    expect(FEATURE_PAGE.trendflow.heading).toBe("What TrendFlow has");
    expect(FEATURE_PAGE.cutai.heading).toBe("What Cut AI brings");
    expect(FEATURE_PAGE.trendflow.bullets).toContain("Whop billing");
    expect(FEATURE_PAGE.cutai.bullets).toContain(
      "Keeps the creator's own face and voice",
    );
  });
});
