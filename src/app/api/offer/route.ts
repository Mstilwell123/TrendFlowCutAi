import { NextResponse } from "next/server";
import { jsonError } from "@/lib/http";
import { getOffer, saveOffer } from "@/lib/seller/store";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ offer: getOffer() });
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    product?: string;
    price?: string;
    action?: string;
  };
  const offer = {
    product: String(body.product || "").trim(),
    price: String(body.price || "").trim(),
    action: String(body.action || "").trim(),
  };
  if (!offer.product || !offer.price || !offer.action) {
    return jsonError("Add what you sell, the price, and what buyers should do.");
  }
  saveOffer(offer);
  return NextResponse.json({ offer });
}
