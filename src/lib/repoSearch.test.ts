import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

describe("forbidden demo and vendor strings", () => {
  it("returns zero hits for the banned names", () => {
    const pattern = [
      "cl" + "aude",
      "anthro" + "pic",
      "blo" + "tato",
      "wrist" + "band",
      "screw off a " + "ladder",
    ].join("|");
    let output = "";
    try {
      output = execFileSync(
        "rg",
        [
          "-i",
          pattern,
          "--glob",
          "!node_modules/**",
          "--glob",
          "!package-lock.json",
          "--glob",
          "!*.lock",
          "-n",
          ".",
        ],
        { encoding: "utf8" },
      );
    } catch (error) {
      const failed = error as { status?: number; stdout?: string };
      if (failed.status === 1) {
        output = failed.stdout || "";
      } else {
        throw error;
      }
    }
    expect(output.trim()).toBe("");
  });
});
