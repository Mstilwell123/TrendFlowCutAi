import { describe, expect, it } from "vitest";
import {
  classifyGetUserMediaError,
  classifyMicLevel,
  classifyMicStats,
  micCheckErrorLabel,
  micCheckLabel,
  rmsFromTimeDomain,
} from "./micCheck";

describe("mic check classification", () => {
  it("reports too quiet for a silent or low input", () => {
    expect(classifyMicStats(0.004, 0.01)).toBe("too_quiet");
    expect(classifyMicLevel([{ rms: 0.001, peak: 0.002 }])).toBe("too_quiet");
    expect(micCheckLabel("too_quiet")).toBe("Too quiet");
  });

  it("reports a good level for normal speech", () => {
    expect(classifyMicStats(0.08, 0.42)).toBe("good");
    expect(
      classifyMicLevel([
        { rms: 0.07, peak: 0.3 },
        { rms: 0.09, peak: 0.4 },
      ]),
    ).toBe("good");
    expect(micCheckLabel("good")).toBe("Good level");
  });

  it("reports clipping when peaks hit the ceiling", () => {
    expect(classifyMicStats(0.2, 0.99)).toBe("clipping");
    expect(classifyMicLevel([{ rms: 0.3, peak: 1 }])).toBe("clipping");
    expect(micCheckLabel("clipping")).toBe("Clipping");
  });

  it("measures RMS and peak from analyser bytes", () => {
    const silent = new Uint8Array(8).fill(128);
    expect(rmsFromTimeDomain(silent)).toEqual({ rms: 0, peak: 0 });
    const loud = new Uint8Array([0, 255, 0, 255]);
    const measured = rmsFromTimeDomain(loud);
    expect(measured.peak).toBeGreaterThan(0.9);
    expect(measured.rms).toBeGreaterThan(0.9);
  });

  it("maps permission, missing mic, and unsupported errors", () => {
    expect(classifyGetUserMediaError({ name: "NotAllowedError" })).toBe(
      "permission_denied",
    );
    expect(classifyGetUserMediaError({ name: "NotFoundError" })).toBe("no_mic");
    expect(classifyGetUserMediaError({ name: "NotSupportedError" })).toBe(
      "unsupported",
    );
    expect(micCheckErrorLabel("permission_denied")).toMatch(/permission/i);
    expect(micCheckErrorLabel("no_mic")).toMatch(/No microphone/i);
  });
});
