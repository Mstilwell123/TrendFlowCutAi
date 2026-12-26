import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { safeId } from "@/lib/storage";
import { completeUpload } from "@/lib/uploads/chunked";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
    const assembled = completeUpload(id);
    return NextResponse.json({
      id,
      size: assembled.size,
      filename: assembled.filename,
      mime: assembled.mime,
      status: "complete",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not finish upload";
    const status = /not found/i.test(message) ? 404 : 400;
    return jsonError(message, status);
  }
}
