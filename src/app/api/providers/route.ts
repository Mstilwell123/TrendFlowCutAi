import { NextResponse } from "next/server";
import { providerAvailability } from "@/lib/config";

export const runtime = "nodejs";

export async function GET() {
  const available = providerAvailability();
  return NextResponse.json({
    product: "TrendFlow.ai",
    transcription: available.deepgram
      ? { provider: "Deepgram Nova-3", mode: "live" }
      : { provider: "faster-whisper (local fallback)", mode: "fallback" },
    silence: { provider: "Silero VAD", mode: "live", fallback: "FFmpeg silencedetect" },
    retake: process.env.GROK_BOT_API_KEY || process.env.XAI_API_KEY
      ? { provider: "Grok Bot", mode: "live" }
      : { provider: "Rule-based retake pass (local fallback)", mode: "fallback" },
    writer: process.env.GROK_BOT_API_KEY || process.env.XAI_API_KEY
      ? { provider: "Grok Bot", mode: "live" }
      : { provider: "Template fallback", mode: "fallback" },
    silentFootage: process.env.GROK_BOT_API_KEY || process.env.XAI_API_KEY
      ? { provider: "Grok Bot", mode: "live" }
      : { provider: "Demo marker fallback", mode: "fallback" },
    render: available.modal
      ? {
          provider: "Local FFmpeg (preview). Modal token is present but production rendering stays off in this build.",
          mode: "fallback",
        }
      : { provider: "Local FFmpeg renderer (preview)", mode: "fallback" },
    billing: available.publicBillingEnabled
      ? "public billing flag is on, but Whop checkout is not wired in this preview"
      : "PUBLIC_BILLING_ENABLED=false — no live charges",
  });
}
