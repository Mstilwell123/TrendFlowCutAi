import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getJob, listJobSteps } from "@/lib/repo";
import { safeId } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Invalid job id");
  }
  const job = getJob(id);
  if (!job) return jsonError("Job not found", 404);
  return NextResponse.json({ job, steps: listJobSteps(id) });
}
