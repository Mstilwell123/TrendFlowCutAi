import path from "node:path";

function envNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

export const config = {
  productName: "TrendFlow.ai",
  dataDir: path.join(process.cwd(), "data"),
  dbPath: path.join(process.cwd(), "data", "trendflow.sqlite"),
  pythonBin:
    process.env.PYTHON_BIN || path.join(process.cwd(), ".venv", "bin", "python"),
  sileroModelPath:
    process.env.SILERO_VAD_MODEL ||
    path.join(process.cwd(), "models", "silero_vad.onnx"),
  editorMaxMinutes: envNumber("EDITOR_MAX_MINUTES", 15),
  editorMaxMb: envNumber("EDITOR_MAX_MB", 500),
  chunkedMaxMb: envNumber("CHUNKED_MAX_MB", 8192),
  uploadChunkMb: envNumber("UPLOAD_CHUNK_MB", 4),
  jobMaxRetries: envNumber("JOB_MAX_RETRIES", 2),
  dailySpendCapUsd: envNumber("DAILY_SPEND_CAP_USD", 25),
  publicBillingEnabled: process.env.PUBLIC_BILLING_ENABLED === "true",
  publishRoute: process.env.PUBLISH_ROUTE || "manual_kit",
  bulkPublishEnabled: process.env.BULKPUBLISH_ENABLED === "true",
  whisperModel: process.env.WHISPER_MODEL || "base",
  proposedMonthlyMinuteCap: envNumber("PROPOSED_MINUTE_CAP", 60),
};

export function providerAvailability() {
  return {
    deepgram: Boolean(process.env.DEEPGRAM_API_KEY),
    llm: Boolean(process.env.GROK_BOT_API_KEY || process.env.XAI_API_KEY),
    modal: Boolean(process.env.MODAL_TOKEN),
    sileroModel: true,
    publicBillingEnabled: config.publicBillingEnabled,
  };
}
