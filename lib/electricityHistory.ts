// Pretekla obračunska obdobja (meseci) iz Moj Elektro: poraba po dnevih (VT/MT) in račun po postavkah.
import storage from "./storage";
import { billingPeriod, toDateString } from "./billing";
import { agreedPowers, api, billingPower, blockUsage, dayOf, MojElektroError, readStored, resolveRegisters } from "./electricity";
import { computeBill, type BillBreakdown } from "./electricityBill";

export type PeriodDay = { day: string; vt: number | null; mt: number | null }; // null = ni podatka
export type ElectricityPeriod = {
  month: string; // YYYY-MM
  days: PeriodDay[];
  totalKwh: number;
  vtKwh: number;
  mtKwh: number;
  daysWithData: number;
  peakKw: number | null; // najvišja 15-minutna moč
  bill: BillBreakdown | null; // null, če za mesec ni cen ali so podatki nepopolni
};

const CALC_VERSION = 1; // povečaj ob spremembi cen ali izračuna, da se shranjeni meseci preračunajo
type Cache = { version: number; months: Record<string, ElectricityPeriod> };

export async function getElectricityPeriod(month: string): Promise<ElectricityPeriod> {
  const raw = await storage.readItems("electricity-periods");
  const cached: Cache = raw?.version === CALC_VERSION ? raw : { version: CALC_VERSION, months: {} };
  if (cached.months[month]) return cached.months[month];

  const [y, m] = month.split("-").map(Number);
  const period = billingPeriod(new Date(y, m - 1, 1));
  const first = toDateString(period.start);
  const last = toDateString(period.end);
  const next = toDateString(new Date(y, m, 1));

  const stored = await readStored();
  const registers = await resolveRegisters(stored);
  // Stanje z datumom D velja ob 00:00, zato je poraba dneva razlika do stanja naslednjega dne.
  const params = new URLSearchParams({ usagePoint: process.env.MOJELEKTRO_USAGE_POINT!, startTime: first, endTime: next });
  for (const code of [registers.VT, registers.MT]) if (code) params.append("option", `ReadingType=${code}`);
  const body = await api<any>("/meter-readings", params);
  const states = new Map<string, Map<string, number>>();
  for (const b of body?.intervalBlocks ?? []) {
    const byDay = states.get(String(b.readingType)) ?? new Map<string, number>();
    for (const r of b?.intervalReadings ?? []) if (Number.isFinite(Number(r.value))) byDay.set(dayOf(r.timestamp), Number(r.value));
    states.set(String(b.readingType), byDay);
  }
  const usedOn = (code: string | undefined, day: string, following: string) => {
    const a = code ? states.get(code)?.get(day) : undefined;
    const b = code ? states.get(code)?.get(following) : undefined;
    return a === undefined || b === undefined || b < a ? null : b - a; // b < a: zamenjan števec
  };

  const days: PeriodDay[] = [];
  for (let n = 1; n <= period.totalDays; n++) {
    const day = toDateString(new Date(y, m - 1, n));
    const following = toDateString(new Date(y, m - 1, n + 1));
    days.push({ day, vt: usedOn(registers.VT, day, following), mt: usedOn(registers.MT, day, following) });
  }
  const full = days.filter((d) => d.vt !== null && d.mt !== null);
  if (!full.length) throw new MojElektroError("no-data");
  const vtKwh = full.reduce((s, d) => s + d.vt!, 0);
  const mtKwh = full.reduce((s, d) => s + d.mt!, 0);

  const usage = await blockUsage(first, last, next);
  const complete = full.length === period.totalDays;
  const powers = usage && complete ? await agreedPowers(stored) : [];
  const bill =
    usage && complete
      ? computeBill({
          vtKwh,
          mtKwh,
          byBlock: usage.kwh,
          days: days.map(({ day }) => ({ day, daysInMonth: period.totalDays, kw: billingPower(powers, day, usage.peaks) })),
        })
      : null;

  const result: ElectricityPeriod = {
    month,
    days,
    totalKwh: vtKwh + mtKwh,
    vtKwh,
    mtKwh,
    daysWithData: full.length,
    peakKw: usage ? Math.max(...Object.values(usage.peaks)) : null,
    bill,
  };
  // Shrani se le popoln mesec; zadnji odčitki prejšnjega meseca lahko še zamujajo.
  if (complete && usage) {
    const latest = await storage.readItems("electricity-periods");
    const months = latest?.version === CALC_VERSION ? latest.months : {};
    await storage.writeItems("electricity-periods", { version: CALC_VERSION, months: { ...months, [month]: result } });
  }
  return result;
}
