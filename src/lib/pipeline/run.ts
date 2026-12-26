import fs from "node:fs";
import path from "node:path";
import { v4 as uuid } from "uuid";
import { buildAssDocument, buildCaptionCues, captionPlainText } from "../edit/captions";
import { saveVideoAnalysis, getVideoAnalysis } from "../edit/analysisStore";
import { planCuts } from "../edit/planCuts";
import { parseTightness, TIGHTNESS_SILENCE } from "../edit/tightness";
import { parseQuality, type ExportQuality } from "../edit/cutFilter";
import type { CaptionStyle } from "../edit/captions";
import type { EditSegment } from "../edit/types";
import { extractWav, ffprobeJson } from "../ffmpeg";
import { detectRetakes } from "../providers/retake";
import { checkSilentFootage } from "../providers/silentFootage";
import { finishSellerVersions } from "../seller/finish";
import {
  batchForVideo,
  dropFinishedVersions,
  listDemoMarkers,
  replaceDemoMarkers,
} from "../seller/store";
import { planVerticalCrop } from "../providers/reframe";
import { getRenderer } from "../providers/renderer";
import { transcribeMedia } from "../providers/transcription";
import { detectSilences } from "../providers/vad";
import {
  createJob,
  getVideo,
  hasUsageForVideo,
  listSegments,
  listSourceFiles,
  parseTranscript,
  recordUsage,
  replaceSegments,
  updateJob,
  updateStep,
  updateVideo,
  upsertKit,
} from "../repo";
import { videoDir } from "../storage";
import { concatSources } from "./concat";
import { applyVideoMotionTitle, refreshCutArtifacts } from "./artifacts";
import { config } from "../config";

export const PIPELINE_STEPS = [
  "ingest",
  "transcribe",
  "silence",
  "retake",
  "plan_cuts",
  "reframe",
  "render",
  "review_handoff",
] as const;

async function withRetry<T>(
  jobId: string,
  step: string,
  fn: () => Promise<T>,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= config.jobMaxRetries; attempt += 1) {
    try {
      updateStep(jobId, step, {
        status: "running",
        started: attempt === 0,
        detail: attempt > 0 ? `Retry ${attempt}` : null,
      });
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === config.jobMaxRetries) break;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function markStep(
  jobId: string,
  step: string,
  provider: string,
  detail: string,
) {
  updateStep(jobId, step, {
    status: "done",
    provider,
    detail,
    finished: true,
    error: null,
  });
}

export async function renderCurrentEdit(
  videoId: string,
  jobId?: string,
  qualityValue?: string,
): Promise<void> {
  const video = getVideo(videoId);
  if (!video || !video.source_path) throw new Error("Video source missing");
  const segments = listSegments(videoId);
  const transcript = parseTranscript(video);
  const work = videoDir(videoId);
  const crop = await planVerticalCrop(
    video.source_path,
    video.width || 1920,
    video.height || 1080,
  );
  if (jobId) {
    markStep(
      jobId,
      "reframe",
      crop.provider,
      crop.facesFound
        ? `Kept speaker in frame (${crop.facesFound} face samples)`
        : "No face found; used center crop",
    );
  }

  const style = (video.caption_style || "clean") as CaptionStyle;
  const cues = buildCaptionCues(transcript.words, segments);
  const assPath = path.join(work, "captions.ass");
  fs.writeFileSync(assPath, buildAssDocument(cues, style));

  const version = (video.version || 0) + 1;
  const outputPath = path.join(
    process.cwd(),
    "data",
    "outputs",
    `${videoId}_v${version}.mp4`,
  );
  const renderer = getRenderer();
  const quality: ExportQuality = parseQuality(qualityValue);
  const rendered = await renderer.render({
    sourcePath: video.source_path,
    outputPath,
    segments,
    cropFilter: crop.crop,
    assPath,
    quality,
  });
  await applyVideoMotionTitle(videoId, outputPath);
  const probe = await ffprobeJson(outputPath);
  if (jobId) {
    markStep(
      jobId,
      "render",
      rendered.provider,
      `Rendered ${probe.duration.toFixed(2)}s at ${probe.width}x${probe.height}`,
    );
  }

  updateVideo(videoId, {
    output_path: outputPath,
    output_duration_sec: probe.duration,
    version,
    // A seller video is only ready once its three versions exist too.
    status: batchForVideo(videoId) ? "processing" : "ready_for_review",
    approved_version: null,
    error: null,
  });
  dropFinishedVersions(videoId);
  replaceSegments(videoId, version, segments);

  const captionText = captionPlainText(cues);
  upsertKit({
    videoId,
    version,
    captionText,
    hashtags: "#trendflow #ugc #tiktokshop #talkinghead",
  });
}

export async function runPipeline(videoId: string): Promise<string> {
  const video = getVideo(videoId);
  if (!video) throw new Error("Video not found");

  const jobId = createJob(videoId, [...PIPELINE_STEPS]);
  updateVideo(videoId, { status: "processing", error: null });

  try {
    const sources = listSourceFiles(videoId);
    if (sources.length === 0) throw new Error("No source files uploaded");

    const work = videoDir(videoId);
    const sourcePath = path.join(work, "source.mp4");
    await withRetry(jobId, "ingest", async () => {
      await concatSources(
        sources.map((file) => file.path),
        sourcePath,
      );
    });
    const probe = await ffprobeJson(sourcePath);
    if (probe.duration > config.editorMaxMinutes * 60) {
      throw new Error(
        `Clip is ${probe.duration.toFixed(1)}s; limit is ${config.editorMaxMinutes} minutes`,
      );
    }
    updateVideo(videoId, {
      source_path: sourcePath,
      duration_sec: probe.duration,
      width: probe.width,
      height: probe.height,
    });
    markStep(
      jobId,
      "ingest",
      "local-storage",
      `${sources.length} clip(s), ${probe.duration.toFixed(2)}s, ${probe.width}x${probe.height}`,
    );

    const wavPath = path.join(work, "audio.wav");
    await extractWav(sourcePath, wavPath);

    const transcript = await withRetry(jobId, "transcribe", () =>
      transcribeMedia(wavPath),
    );
    if (!transcript.words.length) {
      throw new Error("Transcription returned no words");
    }
    updateVideo(videoId, {
      transcript_json: JSON.stringify({
        text: transcript.text,
        words: transcript.words,
      }),
    });
    markStep(
      jobId,
      "transcribe",
      transcript.provider,
      `${transcript.words.length} words, mode ${transcript.mode}`,
    );

    const vad = await withRetry(jobId, "silence", () => detectSilences(wavPath));
    markStep(
      jobId,
      "silence",
      vad.provider,
      `${vad.silences.length} silence ranges, mode ${vad.mode}`,
    );

    const retakes = await withRetry(jobId, "retake", () =>
      detectRetakes(transcript.words),
    );
    markStep(
      jobId,
      "retake",
      retakes.provider,
      `${retakes.retakes.length} retake span(s), mode ${retakes.mode}`,
    );

    const sellerMarkers = listDemoMarkers(videoId);
    const silentCheck = await checkSilentFootage(
      sourcePath,
      vad.silences,
      work,
      sellerMarkers,
    );
    if (silentCheck.demos.length > sellerMarkers.length) {
      replaceDemoMarkers(videoId, silentCheck.demos);
    }
    const tightness = parseTightness(getVideoAnalysis(videoId).tightness);
    const silencePrefs = TIGHTNESS_SILENCE[tightness];
    saveVideoAnalysis(videoId, {
      silences: vad.silences,
      retakes: retakes.retakes,
      tightness,
    });
    const planned = planCuts({
      duration: probe.duration,
      words: transcript.words,
      silences: vad.silences,
      retakes: retakes.retakes,
      demoMarkers: silentCheck.demos,
      minSilenceSec: silencePrefs.minSilenceSec,
      padSec: silencePrefs.padSec,
    });
    replaceSegments(videoId, 0, planned.segments);
    const cutCount = planned.segments.filter((segment) => segment.action === "cut").length;
    markStep(
      jobId,
      "plan_cuts",
      "trendflow-cut-planner",
      `${cutCount} proposed cuts`,
    );

    updateVideo(videoId, {
      providers_json: JSON.stringify({
        transcription: { provider: transcript.provider, mode: transcript.mode },
        silence: { provider: vad.provider, mode: vad.mode },
        retake: { provider: retakes.provider, mode: retakes.mode },
        silentFootage: {
          provider: silentCheck.provider,
          mode: silentCheck.mode,
        },
        render: { provider: "ffmpeg-local", mode: "fallback" },
      }),
    });

    await withRetry(jobId, "reframe", async () => {
      await renderCurrentEdit(videoId, jobId);
    });
    if (batchForVideo(videoId)) {
      await finishSellerVersions(videoId);
    }
    await refreshCutArtifacts(videoId);
    updateVideo(videoId, { status: "ready_for_review" });

    const finished = getVideo(videoId);
    if (!hasUsageForVideo(videoId) && finished?.duration_sec) {
      recordUsage(videoId, finished.duration_sec / 60);
    }
    markStep(
      jobId,
      "review_handoff",
      "trendflow-queue",
      "Edit is waiting for Approve, Improve, or Skip",
    );
    updateJob(jobId, { status: "done", finished: true, error: null });
    return jobId;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const { listJobSteps } = await import("../repo");
    for (const step of listJobSteps(jobId)) {
      if (step.status === "running" || step.status === "pending") {
        updateStep(jobId, step.name, {
          status: step.status === "running" ? "failed" : "pending",
          error: step.status === "running" ? message : null,
          finished: step.status === "running",
        });
      }
    }
    updateJob(jobId, { status: "failed", error: message, finished: true });
    updateVideo(videoId, { status: "failed", error: message });
    throw error;
  }
}

export async function replanWithTightness(
  videoId: string,
  tightnessValue: string,
): Promise<void> {
  const video = getVideo(videoId);
  if (!video) throw new Error("Video not found");
  const transcript = parseTranscript(video);
  const analysis = getVideoAnalysis(videoId);
  const tightness = parseTightness(tightnessValue);
  const silencePrefs = TIGHTNESS_SILENCE[tightness];
  saveVideoAnalysis(videoId, { ...analysis, tightness });
  const planned = planCuts({
    duration: video.duration_sec || 0,
    words: transcript.words,
    silences: analysis.silences,
    retakes: analysis.retakes,
    demoMarkers: listDemoMarkers(videoId),
    minSilenceSec: silencePrefs.minSilenceSec,
    padSec: silencePrefs.padSec,
  });
  replaceSegments(videoId, video.version, planned.segments);
  await rerenderVideo(videoId, planned.segments);
}

export async function rerenderVideo(
  videoId: string,
  segments: EditSegment[],
  captionStyle?: string,
  quality?: string,
  motionTitle?: string,
): Promise<void> {
  const video = getVideo(videoId);
  if (!video) throw new Error("Video not found");
  if (captionStyle) {
    updateVideo(videoId, { caption_style: captionStyle });
  }
  if (motionTitle) {
    updateVideo(videoId, { motion_title: motionTitle });
  }
  replaceSegments(videoId, video.version, segments);
  updateVideo(videoId, { status: "processing", approved_version: null });
  dropFinishedVersions(videoId);
  try {
    await renderCurrentEdit(videoId, undefined, quality);
    if (batchForVideo(videoId)) {
      await finishSellerVersions(videoId);
    }
    await refreshCutArtifacts(videoId);
    updateVideo(videoId, { status: "ready_for_review" });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    dropFinishedVersions(videoId);
    updateVideo(videoId, { status: "failed", error: message });
    throw error;
  }
}

export function newId(): string {
  return uuid();
}
