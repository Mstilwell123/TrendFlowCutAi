import { NextResponse } from "next/server";
import { publicConnectionPayload } from "@/lib/connections/status";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(publicConnectionPayload());
}
