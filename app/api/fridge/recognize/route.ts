import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { aiConfigured, recognizeFood } from "../../../../lib/fridge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
const MAX_BYTES = 5 * 1024 * 1024;

/** Prepozna hrano na fotografiji: { image: base64, mediaType }. */
export async function POST(req: Request) {
  if (!aiConfigured()) return NextResponse.json({ error: "no_key" }, { status: 503 });
  const body = await req.json().catch(() => null);
  const mediaType = TYPES.find((t) => t === body?.mediaType);
  const image = typeof body?.image === "string" ? body.image : "";
  if (!mediaType || !image || (image.length * 3) / 4 > MAX_BYTES) return NextResponse.json({ error: "invalid" }, { status: 400 });
  try {
    return NextResponse.json({ items: await recognizeFood(image, mediaType) });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return NextResponse.json({ error: "bad_key" }, { status: 503 });
    if (error instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
