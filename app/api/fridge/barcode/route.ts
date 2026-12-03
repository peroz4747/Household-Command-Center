import { NextResponse } from "next/server";
import { lookupBarcode } from "../../../../lib/fridge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Izdelek po bar kodi iz Open Food Facts: ?code=3838... */
export async function GET(req: Request) {
  const code = new URL(req.url).searchParams.get("code")?.replace(/\D/g, "") ?? "";
  try {
    const product = await lookupBarcode(code);
    return NextResponse.json({ product });
  } catch {
    return NextResponse.json({ error: "lookup_failed" }, { status: 502 });
  }
}
