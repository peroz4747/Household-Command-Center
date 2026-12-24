import { NextResponse } from "next/server";
import { requirePin } from "../../../lib/pin";
import { getPhoneStatus, ringPhone, stopRing } from "../../../lib/phoneFinder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getPhoneStatus(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  // Zaščita pred tujimi spletnimi stranmi (CSRF): zahteva mora priti z istega izvora.
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  let action: unknown;
  try {
    action = (await req.json())?.action;
  } catch {
    action = undefined;
  }
  // Ustavitev je neškodljiva in jo kliče gumb v ntfy obvestilu (brez PIN-a).
  if (action === "stop") {
    stopRing();
    return NextResponse.json({ ok: true });
  }
  const denied = requirePin(req);
  if (denied) return denied;
  try {
    await ringPhone();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 502 });
  }
}
