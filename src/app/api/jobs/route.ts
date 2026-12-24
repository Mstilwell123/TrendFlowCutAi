import { NextResponse } from "next/server";
import { listJobSteps, listJobs } from "@/lib/repo";

export const runtime = "nodejs";

export async function GET() {
  const jobs = listJobs().map((job) => ({
    ...job,
    steps: listJobSteps(job.id),
  }));
  return NextResponse.json({ jobs });
}
