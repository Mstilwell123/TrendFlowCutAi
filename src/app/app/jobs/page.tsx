"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Job = {
  id: string;
  video_id: string;
  status: string;
  error: string | null;
  created_at: string;
  steps: {
    name: string;
    status: string;
    provider: string | null;
    detail: string | null;
    error: string | null;
  }[];
};

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);

  useEffect(() => {
    const load = () =>
      fetch("/api/jobs")
        .then((response) => response.json())
        .then((payload) => setJobs(payload.jobs || []));
    load();
    const timer = setInterval(load, 2000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div>
      <h1>Pipeline jobs</h1>
      <p className="lede">
        Grok Bot orchestration record: each edit lists the steps that ran, the
        provider or fallback, and any error.
      </p>
      <div className="grid">
        {jobs.length === 0 && <p className="muted">No jobs yet.</p>}
        {jobs.map((job) => (
          <div className="card" key={job.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>
                Job {job.id.slice(0, 8)} · {job.status}
              </strong>
              <Link href={`/app/editor/${job.video_id}`}>Open video</Link>
            </div>
            {job.error && <p style={{ color: "var(--danger)" }}>{job.error}</p>}
            <table>
              <thead>
                <tr>
                  <th>Step</th>
                  <th>Status</th>
                  <th>Provider</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {job.steps.map((step) => (
                  <tr key={step.name}>
                    <td>{step.name}</td>
                    <td className={`status-${step.status}`}>{step.status}</td>
                    <td>{step.provider || "—"}</td>
                    <td>{step.error || step.detail || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}
