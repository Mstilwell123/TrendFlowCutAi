import { getDb, nowIso } from "../db";

export type LessonProgress = {
  lessonId: string;
  step: number;
  finishedAt: string | null;
};

export function listLessonProgress(): LessonProgress[] {
  return (
    getDb()
      .prepare(
        "SELECT lesson_id, step, finished_at FROM lesson_progress ORDER BY lesson_id ASC",
      )
      .all() as { lesson_id: string; step: number; finished_at: string | null }[]
  ).map((row) => ({
    lessonId: row.lesson_id,
    step: row.step,
    finishedAt: row.finished_at,
  }));
}

export function saveLessonProgress(
  lessonId: string,
  step: number,
  finished: boolean,
): LessonProgress {
  const finishedAt = finished ? nowIso() : null;
  getDb()
    .prepare(
      `INSERT INTO lesson_progress (lesson_id, step, finished_at, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(lesson_id) DO UPDATE SET
         step=excluded.step,
         finished_at=COALESCE(excluded.finished_at, lesson_progress.finished_at),
         updated_at=excluded.updated_at`,
    )
    .run(lessonId, step, finishedAt, nowIso());
  return (
    listLessonProgress().find((item) => item.lessonId === lessonId) || {
      lessonId,
      step,
      finishedAt,
    }
  );
}
