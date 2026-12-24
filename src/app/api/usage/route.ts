import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { usageMinutes } from "@/lib/repo";

export const runtime = "nodejs";

export async function GET() {
  const used = usageMinutes();
  const cap = config.proposedMonthlyMinuteCap;
  return NextResponse.json({
    usedMinutes: Number(used.toFixed(2)),
    capMinutes: cap,
    remainingMinutes: Number(Math.max(0, cap - used).toFixed(2)),
    plan: "Preview",
    proposed: true,
    publicBillingEnabled: config.publicBillingEnabled,
    note: "Usage counts successful edits only. Failed jobs are not billed.",
  });
}
