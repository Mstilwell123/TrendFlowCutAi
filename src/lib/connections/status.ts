export const CONNECTION_IDS = [
  "grok-bot",
  "kalodata",
  "bulkpublish",
  "heygen",
  "opusclip",
  "everygen",
] as const;

export type ConnectionId = (typeof CONNECTION_IDS)[number];

export type ConnectionStatus = {
  id: ConnectionId;
  name: string;
  connected: boolean;
  status: "connected" | "not-connected";
  detail: string;
};

type EnvMap = Record<string, string | undefined>;

const TOOLS: {
  id: ConnectionId;
  name: string;
  keys: string[];
  connectedDetail: string;
  missingDetail: string;
}[] = [
  {
    id: "grok-bot",
    name: "Grok Bot",
    keys: ["GROK_BOT_API_KEY", "XAI_API_KEY"],
    connectedDetail: "Your Grok Bot account is connected on the server.",
    missingDetail: "Connect your own Grok Bot account. Captions use a labeled fallback until then.",
  },
  {
    id: "kalodata",
    name: "Kalodata",
    keys: ["KALODATA_API_KEY"],
    connectedDetail: "Your Kalodata account is connected. You pay Kalodata directly.",
    missingDetail: "Connect and pay for your own Kalodata account. TrendFlow never bills you for Kalodata.",
  },
  {
    id: "bulkpublish",
    name: "BulkPublish",
    keys: ["BULKPUBLISH_API_KEY"],
    connectedDetail: "Your BulkPublish account is connected. Live posting stays off in this build.",
    missingDetail: "Connect your own BulkPublish account. Send stays a labeled dry-run until posting is turned on.",
  },
  {
    id: "heygen",
    name: "HeyGen",
    keys: ["HEYGEN_API_KEY"],
    connectedDetail: "Your HeyGen account is connected.",
    missingDetail: "Connect your own HeyGen account. Keys stay on the server.",
  },
  {
    id: "opusclip",
    name: "OpusClip",
    keys: ["OPUSCLIP_API_KEY"],
    connectedDetail: "Your OpusClip account is connected.",
    missingDetail: "Connect your own OpusClip account. Keys stay on the server.",
  },
  {
    id: "everygen",
    name: "EveryGen",
    keys: ["EVERYGEN_API_KEY"],
    connectedDetail: "Your EveryGen account is connected.",
    missingDetail: "Connect your own EveryGen account. Keys stay on the server.",
  },
];

function hasKey(env: EnvMap, keys: string[]): boolean {
  return keys.some((key) => Boolean(env[key] && String(env[key]).trim()));
}

export function connectionStatus(env: EnvMap = process.env): ConnectionStatus[] {
  return TOOLS.map((tool) => {
    const connected = hasKey(env, tool.keys);
    return {
      id: tool.id,
      name: tool.name,
      connected,
      status: connected ? "connected" : "not-connected",
      detail: connected ? tool.connectedDetail : tool.missingDetail,
    };
  });
}

export function publicConnectionPayload(env: EnvMap = process.env): {
  connections: ConnectionStatus[];
} {
  return { connections: connectionStatus(env) };
}
