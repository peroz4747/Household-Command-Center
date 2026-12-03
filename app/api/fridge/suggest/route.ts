import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { aiConfigured, getFridge, suggestMeals } from "../../../../lib/fridge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Predlogi obrokov iz trenutne vsebine hladilnika. */
export async function POST() {
  if (!aiConfigured()) return NextResponse.json({ error: "no_key" }, { status: 503 });
  try {
    return NextResponse.json({ meals: await suggestMeals(await getFridge()) });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return NextResponse.json({ error: "bad_key" }, { status: 503 });
    if (error instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "rate_limited" }, { status: 429 });
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
