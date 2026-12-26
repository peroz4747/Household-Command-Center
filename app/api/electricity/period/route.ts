import { NextResponse } from "next/server";
import { mojElektroConfigured, MojElektroError } from "../../../../lib/electricity";
import { getElectricityPeriod } from "../../../../lib/electricityHistory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Poraba in račun za pretekli mesec: ?month=YYYY-MM (od prejšnjega meseca do 24 mesecev nazaj).
export async function GET(req: Request) {
  const month = new URL(req.url).searchParams.get("month") ?? "";
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Ljubljana" });
  const index = (s: string) => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));
  const ago = index(today) - index(month);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || ago < 1 || ago > 24)
    return NextResponse.json({ data: null, error: { code: "other", detail: "month" } }, { status: 400 });
  if (!mojElektroConfigured()) return NextResponse.json({ data: null, error: { code: "no-data" } });
  try {
    return NextResponse.json({ data: await getElectricityPeriod(month), error: null });
  } catch (e) {
    const error = e instanceof MojElektroError ? { code: e.code, detail: e.detail } : { code: "other", detail: (e as Error).message };
    return NextResponse.json({ data: null, error });
  }
}
