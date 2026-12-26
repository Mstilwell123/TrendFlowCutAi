import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { safeId } from "@/lib/storage";
import { getUploadStatus } from "@/lib/uploads/chunked";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
    return NextResponse.json(getUploadStatus(id));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Upload session not found";
    return jsonError(message, 404);
  }
}
