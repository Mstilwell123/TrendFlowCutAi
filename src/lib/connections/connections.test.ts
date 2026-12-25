import { describe, expect, it } from "vitest";
import { connectionStatus, publicConnectionPayload } from "./status";

const SECRET_ENV = {
  GROK_BOT_API_KEY: "grok-secret-value-do-not-leak",
  GROK_BOT_API_URL: "https://example.invalid/grok",
  KALODATA_API_KEY: "kalodata-secret-value",
  BULKPUBLISH_API_KEY: "bulkpublish-secret-value",
  HEYGEN_API_KEY: "heygen-secret-value",
  OPUSCLIP_API_KEY: "opusclip-secret-value",
  EVERYGEN_API_KEY: "everygen-secret-value",
};

describe("client connections", () => {
  it("reports connected or not-connected for all six client-owned tools", () => {
    const empty = connectionStatus({});
    expect(empty.map((item) => item.id)).toEqual([
      "grok-bot",
      "kalodata",
      "bulkpublish",
      "heygen",
      "opusclip",
      "everygen",
    ]);
    expect(empty.every((item) => item.connected === false)).toBe(true);
    expect(empty.every((item) => item.status === "not-connected")).toBe(true);

    const filled = connectionStatus(SECRET_ENV);
    expect(filled.every((item) => item.connected === true)).toBe(true);
    expect(filled.every((item) => item.status === "connected")).toBe(true);
  });

  it("never leaks keys or secret values in the public payload", () => {
    const payload = publicConnectionPayload(SECRET_ENV);
    const json = JSON.stringify(payload);
    for (const value of Object.values(SECRET_ENV)) {
      expect(json).not.toContain(value);
    }
    expect(json.toLowerCase()).not.toContain("api_key");
    expect(json.toLowerCase()).not.toContain("secret");
    expect(payload.connections).toHaveLength(6);
    for (const item of payload.connections) {
      expect(item).toEqual({
        id: item.id,
        name: item.name,
        connected: item.connected,
        status: item.status,
        detail: item.detail,
      });
    }
  });
});
