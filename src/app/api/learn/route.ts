import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { LESSONS } from "@/lib/learn/lessons";
import { listLessonProgress, saveLessonProgress } from "@/lib/learn/store";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    lessons: LESSONS.map((lesson) => ({
      id: lesson.id,
      number: lesson.number,
      title: lesson.title,
    })),
    progress: listLessonProgress(),
  });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    lessonId?: string;
    step?: number;
    finished?: boolean;
  };
  const lessonId = String(body.lessonId || "");
  if (!LESSONS.some((lesson) => lesson.id === lessonId) && lessonId !== "overview") {
    return jsonError("Unknown lesson");
  }
  const progress = saveLessonProgress(
    lessonId,
    Number(body.step || 0),
    Boolean(body.finished),
  );
  return NextResponse.json({ progress, all: listLessonProgress() });
}
