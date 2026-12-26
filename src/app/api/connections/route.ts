import { NextResponse } from "next/server";
import { publicConnectionPayload } from "@/lib/connections/status";
import { sendingState } from "@/lib/providers/bulkpublish";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ ...publicConnectionPayload(), sending: sendingState() });
}
