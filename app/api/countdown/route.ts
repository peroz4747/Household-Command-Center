import { NextResponse } from "next/server";
import { addCustom, deleteCustom, getCountdown } from "../../../lib/countdown";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Zaščita pred tujimi spletnimi stranmi (CSRF): zahteva mora priti z istega izvora. */
function foreign(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  return Boolean(origin && host && new URL(origin).host !== host);
}

export async function GET() {
  return NextResponse.json(await getCountdown(), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  if (foreign(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  try {
    const body = await req.json();
    const event = await addCustom({ title: String(body.title ?? ""), date: String(body.date ?? ""), time: body.time ? String(body.time) : undefined, yearly: Boolean(body.yearly), emoji: body.emoji ? String(body.emoji) : undefined });
    return NextResponse.json({ ok: true, event });
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: Request) {
  if (foreign(req)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  await deleteCustom(id);
  return NextResponse.json({ ok: true });
}
