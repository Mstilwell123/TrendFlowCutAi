import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { initUpload } from "@/lib/uploads/chunked";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      filename?: string;
      size?: number;
      mime?: string;
      chunkSize?: number;
    };
    const session = initUpload({
      filename: String(body.filename || "video.webm"),
      size: Number(body.size),
      mime: body.mime,
      chunkSize: body.chunkSize,
    });
    return NextResponse.json(session);
  } catch (error) {
    return jsonError(error instanceof Error ? error.message : "Could not start upload");
  }
}
