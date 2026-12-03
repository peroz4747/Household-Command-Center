import { NextResponse } from "next/server";
import { addFridgeItems, aiConfigured, getFridge, removeFridgeItem, updateFridgeItem } from "../../../lib/fridge";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const noStore = { headers: { "Cache-Control": "no-store" } };

export async function GET() {
  return NextResponse.json({ items: await getFridge(), ai: aiConfigured() }, noStore);
}

/** Doda enega ali več izdelkov: { items: [...] }. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const items = Array.isArray(body?.items) ? body.items.slice(0, 50) : null;
  if (!items) return NextResponse.json({ error: "invalid" }, { status: 400 });
  return NextResponse.json({ added: await addFridgeItems(items) }, { status: 201 });
}

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string") return NextResponse.json({ error: "invalid" }, { status: 400 });
  const item = await updateFridgeItem(body.id, body);
  return item ? NextResponse.json(item) : NextResponse.json({ error: "not_found" }, { status: 404 });
}

export async function DELETE(req: Request) {
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string") return NextResponse.json({ error: "invalid" }, { status: 400 });
  return (await removeFridgeItem(body.id)) ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
