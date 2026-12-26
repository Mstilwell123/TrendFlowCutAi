import { describe, expect, it } from "vitest";
import {
  privacyNeedsReview,
  redactSensitiveText,
  scanChunks,
  scanText,
} from "./scan";

describe("privacy scanner", () => {
  it("detects sample API keys", () => {
    const findings = scanText({
      text: "Use sk-live-abcdefghijklmnopqrstuvwxyz and ghp_abcdefghijklmnopqrstuvwxyz1234 and AIzaSyA-abcdefghijklmnopqrstuv and AKIAIOSFODNN7EXAMPLE",
      source: "transcript",
      timestamp: 1.2,
    });
    const labels = findings.map((item) => item.label);
    expect(labels).toEqual(
      expect.arrayContaining(["API key", "GitHub token", "Google API key", "AWS access key"]),
    );
    expect(findings.every((item) => item.timestamp === 1.2)).toBe(true);
  });

  it("detects passwords, bearer tokens, and JWTs", () => {
    const findings = scanText({
      text: "password: hunter2secret Bearer abcdefghijklmnopqrstuvwxyz eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signature",
      source: "caption",
    });
    expect(findings.some((item) => item.kind === "password")).toBe(true);
    expect(findings.some((item) => item.label === "Bearer token")).toBe(true);
    expect(findings.some((item) => item.label === "JWT token")).toBe(true);
  });

  it("detects emails and phone numbers", () => {
    const findings = scanText({
      text: "Email me at seller@example.com or call (415) 555-0134.",
      source: "metadata",
    });
    expect(findings.some((item) => item.kind === "email")).toBe(true);
    expect(findings.some((item) => item.kind === "phone")).toBe(true);
  });

  it("passes clean seller copy", () => {
    const result = scanChunks([
      {
        text: "This travel mug keeps a drink hot on the way to work. Tap the shop link.",
        source: "transcript",
      },
      { text: "Travel mug $18 Tap the shop link", source: "metadata" },
    ]);
    expect(result.status).toBe("clean");
    expect(result.findings).toHaveLength(0);
    expect(privacyNeedsReview(result, false)).toBe(false);
  });

  it("requires review when findings are present until acknowledged", () => {
    const result = scanChunks([
      { text: "My email is hidden@shop.test", source: "caption" },
    ]);
    expect(result.status).toBe("flagged");
    expect(privacyNeedsReview(result, false)).toBe(true);
    expect(privacyNeedsReview(result, true)).toBe(false);
  });

  it("redacts detected secrets from text", () => {
    const redacted = redactSensitiveText(
      "Key sk-abcdefghijklmnopqrstuvwxyz email seller@example.com",
    );
    expect(redacted).toContain("[redacted]");
    expect(redacted).not.toContain("sk-abcdefghijklmnopqrstuvwxyz");
    expect(redacted).not.toContain("seller@example.com");
  });
});
