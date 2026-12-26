import { describe, expect, it } from "vitest";
import {
  MOTION_TITLE_CONFIG,
  motionTitleCopy,
  motionTitleDocument,
  motionTitleFallbackText,
  motionTitleInnerHtml,
  parseMotionTitle,
  serializeMotionTitle,
} from "./titles";

describe("motion title templates", () => {
  it("parses and serializes known presets and falls back to none", () => {
    expect(parseMotionTitle("bold-hook")).toBe("bold-hook");
    expect(parseMotionTitle("lower-third")).toBe("lower-third");
    expect(parseMotionTitle("price-cta")).toBe("price-cta");
    expect(parseMotionTitle("unknown")).toBe("none");
    expect(serializeMotionTitle("price-cta")).toBe("price-cta");
  });

  it("exposes labels and timing for each preset", () => {
    expect(MOTION_TITLE_CONFIG.none.label).toBe("None");
    expect(MOTION_TITLE_CONFIG["bold-hook"].label).toBe("Bold Hook Banner");
    expect(MOTION_TITLE_CONFIG["lower-third"].placement).toBe("bottom");
    expect(MOTION_TITLE_CONFIG["price-cta"].durationSec).toBeGreaterThan(0);
  });

  it("builds self-contained HTML for live preview and export", () => {
    const copy = motionTitleCopy({
      hook: "This mug stays hot",
      product: "Travel mug",
      price: "$18",
      action: "Tap the shop link",
    });
    expect(motionTitleInnerHtml("bold-hook", copy)).toContain("This mug stays hot");
    expect(motionTitleInnerHtml("lower-third", copy)).toContain("Travel mug");
    expect(motionTitleInnerHtml("price-cta", copy)).toContain("$18");
    const html = motionTitleDocument("price-cta", copy);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("hf-pop");
    expect(html).toContain("Tap the shop link");
    expect(motionTitleFallbackText("bold-hook", copy)).toBe("This mug stays hot");
  });

  it("escapes HTML in seller copy", () => {
    const copy = motionTitleCopy({ product: `<script>alert(1)</script>` });
    expect(motionTitleInnerHtml("lower-third", copy)).not.toContain("<script>");
    expect(motionTitleInnerHtml("lower-third", copy)).toContain("&lt;script&gt;");
  });
});
