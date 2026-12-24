import fs from "node:fs";
import path from "node:path";
import { config } from "../config";
import { runCommand } from "../ffmpeg";
import type { Word } from "../edit/types";

export type TranscriptResult = {
  provider: string;
  mode: "live" | "fallback";
  text: string;
  words: Word[];
  duration: number;
};

type DeepgramWord = {
  word?: string;
  punctuated_word?: string;
  start?: number;
  end?: number;
  confidence?: number;
};

async function transcribeDeepgram(mediaPath: string): Promise<TranscriptResult> {
  const key = process.env.DEEPGRAM_API_KEY;
  if (!key) throw new Error("DEEPGRAM_API_KEY missing");
  const audio = fs.readFileSync(mediaPath);
  const response = await fetch(
    "https://api.deepgram.com/v1/listen?model=nova-3&smart_format=true&punctuate=true&utterances=false",
    {
      method: "POST",
      headers: {
        Authorization: `Token ${key}`,
        "Content-Type": "application/octet-stream",
      },
      body: audio,
    },
  );
  if (!response.ok) {
    throw new Error(`Deepgram failed: ${response.status} ${await response.text()}`);
  }
  const payload = (await response.json()) as {
    results?: {
      channels?: {
        alternatives?: { transcript?: string; words?: DeepgramWord[] }[];
      }[];
    };
    metadata?: { duration?: number };
  };
  const alternative = payload.results?.channels?.[0]?.alternatives?.[0];
  const words: Word[] = (alternative?.words || []).map((word) => ({
    text: word.punctuated_word || word.word || "",
    start: Number(word.start || 0),
    end: Number(word.end || 0),
    confidence: word.confidence,
  }));
  return {
    provider: "deepgram-nova-3",
    mode: "live",
    text: alternative?.transcript || words.map((word) => word.text).join(" "),
    words,
    duration: Number(payload.metadata?.duration || 0),
  };
}

async function transcribeWhisper(mediaPath: string): Promise<TranscriptResult> {
  const script = path.join(process.cwd(), "python", "transcribe_whisper.py");
  const { stdout } = await runCommand(
    config.pythonBin,
    [script, mediaPath, config.whisperModel],
    { timeoutMs: 300000 },
  );
  const payload = JSON.parse(stdout) as TranscriptResult & { model?: string };
  return {
    provider: `faster-whisper:${payload.model || config.whisperModel}`,
    mode: "fallback",
    text: payload.text,
    words: payload.words || [],
    duration: payload.duration || 0,
  };
}

export async function transcribeMedia(mediaPath: string): Promise<TranscriptResult> {
  if (process.env.DEEPGRAM_API_KEY) {
    try {
      return await transcribeDeepgram(mediaPath);
    } catch (error) {
      const fallback = await transcribeWhisper(mediaPath);
      fallback.provider = `${fallback.provider} (Deepgram failed: ${
        error instanceof Error ? error.message : "unknown error"
      })`;
      return fallback;
    }
  }
  return transcribeWhisper(mediaPath);
}
