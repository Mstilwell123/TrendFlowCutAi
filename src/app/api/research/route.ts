import { NextResponse } from "next/server";
import { listResearch } from "@/lib/repo";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({
    sample: true,
    label: "SAMPLE DATA",
    items: listResearch(),
  });
}
