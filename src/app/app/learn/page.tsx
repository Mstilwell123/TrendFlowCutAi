"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  DISCLAIMER,
  GLOSSARY,
  LESSONS,
  OVERVIEW_STEPS,
} from "@/lib/learn/lessons";

type Progress = { lessonId: string; step: number; finishedAt: string | null };

export default function LearnPage() {
  const [progress, setProgress] = useState<Progress[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [overviewStep, setOverviewStep] = useState(0);
  const [showOverview, setShowOverview] = useState(false);

  const load = () =>
    fetch("/api/learn")
      .then((response) => response.json())
      .then((payload) => setProgress(payload.progress || []));

  useEffect(() => {
    load();
  }, []);

  const done = progress.filter((item) => item.finishedAt && item.lessonId !== "overview").length;
  const open = LESSONS.find((lesson) => lesson.id === openId) || null;
  const resume = useMemo(() => {
    const unfinished = LESSONS.find(
      (lesson) => !progress.some((item) => item.lessonId === lesson.id && item.finishedAt),
    );
    return unfinished || LESSONS[0];
  }, [progress]);

  async function mark(lessonId: string, finished: boolean, step = 1) {
    await fetch("/api/learn", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lessonId, step, finished }),
    });
    await load();
  }

  return (
    <div>
      <div className="talk-layout">
        <section>
          <h1>Learn Kalodata, then film what you find</h1>
          <p className="lede">
            Kalodata shows what is selling on TikTok Shop. These short lessons
            teach you to read it and turn it into your own sales video.
          </p>
          <p className="muted">{DISCLAIMER}</p>
        </section>
        <section>
          <p>
            {done} of {LESSONS.length} lessons done
          </p>
          <button
            className="btn"
            type="button"
            onClick={() => {
              setOpenId(resume.id);
              void mark(resume.id, false, 1);
            }}
          >
            {done === 0 ? "Start the first lesson" : "Resume lesson"}
          </button>
          <div className="page-actions">
            <Link className="btn secondary" href="/app">
              Skip to Create
            </Link>
          </div>
        </section>
      </div>

      <section className="overview" style={{ marginTop: 22 }}>
        <div>
          <strong>Watch this first</strong>
          <p>
            Two minutes on turning sales data into a video that sells, from the
            first question to the finished cut. Example numbers only.
          </p>
        </div>
        {showOverview ? (
          <div>
            <p className="muted">
              Step {overviewStep + 1} of {OVERVIEW_STEPS.length}: {OVERVIEW_STEPS[overviewStep].title}
            </p>
            <p>{OVERVIEW_STEPS[overviewStep].caption}</p>
            <div className="chip-row">
              <button
                className="chip"
                type="button"
                disabled={overviewStep === 0}
                onClick={() => setOverviewStep((step) => Math.max(0, step - 1))}
              >
                Back
              </button>
              <button
                className="chip"
                type="button"
                onClick={() => {
                  if (overviewStep >= OVERVIEW_STEPS.length - 1) {
                    void mark("overview", true, OVERVIEW_STEPS.length);
                    setShowOverview(false);
                    return;
                  }
                  setOverviewStep((step) => step + 1);
                }}
              >
                {overviewStep >= OVERVIEW_STEPS.length - 1 ? "Done" : "Next"}
              </button>
            </div>
          </div>
        ) : (
          <button className="btn" type="button" onClick={() => setShowOverview(true)}>
            Play overview
          </button>
        )}
      </section>

      {open ? (
        <article className="card" style={{ marginTop: 18 }}>
          <p className="muted">
            Lesson {open.number} · {open.minutes} min
          </p>
          <h2 className="display">{open.title}</h2>
          {open.body.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          {open.links?.map((link) => (
            <p key={link.href}>
              <a href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            </p>
          ))}
          <div className="page-actions">
            <button
              className="btn"
              type="button"
              onClick={async () => {
                await mark(open.id, true, 1);
                setOpenId(null);
              }}
            >
              Mark lesson done
            </button>
            <button className="btn secondary" type="button" onClick={() => setOpenId(null)}>
              Close
            </button>
          </div>
        </article>
      ) : null}

      <div className="lesson-grid" style={{ marginTop: 18 }}>
        {LESSONS.map((lesson) => {
          const finished = progress.some(
            (item) => item.lessonId === lesson.id && item.finishedAt,
          );
          return (
            <button
              key={lesson.id}
              className="lesson-card"
              type="button"
              onClick={() => {
                setOpenId(lesson.id);
                void mark(lesson.id, false, 1);
              }}
            >
              <div className="muted">
                Lesson {lesson.number} · {lesson.minutes} min
                {finished ? " · Done" : ""}
              </div>
              <strong>{lesson.title}</strong>
              <p className="muted">{lesson.summary}</p>
            </button>
          );
        })}
      </div>

      <section className="card" style={{ marginTop: 18 }}>
        <h2 className="display">Glossary</h2>
        {GLOSSARY.map((item) => (
          <p key={item.term}>
            <strong>{item.term}.</strong> {item.meaning}
          </p>
        ))}
      </section>
    </div>
  );
}
