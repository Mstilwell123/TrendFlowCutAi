import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { safeId } from "@/lib/storage";
import { writeChunkStream } from "@/lib/uploads/chunked";

export const runtime = "nodejs";
export const maxDuration = 120;

async function handleChunk(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  try {
    safeId(id);
  } catch {
    return jsonError("Upload session not found", 404);
  }
  const url = new URL(request.url);
  const index = Number(url.searchParams.get("index"));
  try {
    const status = await writeChunkStream(id, index, request.body);
    return NextResponse.json(status);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not store chunk";
    const status = /not found/i.test(message) ? 404 : 400;
    return jsonError(message, status);
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleChunk(request, context);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleChunk(request, context);
}
