// Odštevanje do najpomembnejših prihajajočih dogodkov: lastni dogodki (data/countdowns.json),
// pomembni dogodki iz Google koledarja (⭐ ali "!" na začetku naslova ali rdeča barva) in slovenski prazniki.
// Osebni dogodki imajo prednost; prazniki zapolnijo preostala mesta.
import crypto from "node:crypto";
import storage from "./storage";
import { calendarId, getGoogleCalendar } from "./googleCalendar";

const TZ = "Europe/Ljubljana";
const TOP = 3;
const DAY = 86_400_000;

export type CountdownSource = "custom" | "calendar" | "holiday";
export type CountdownItem = {
  id: string;
  title: string;
  /** Celodnevni: "YYYY-MM-DD"; z uro: ISO čas. */
  at: string;
  allDay: boolean;
  source: CountdownSource;
  emoji: string;
};
export type CustomEvent = { id: string; title: string; date: string; time?: string; yearly: boolean; emoji?: string };

/** Današnji datum v Ljubljani kot "YYYY-MM-DD". */
function todayLocal(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// ---- Prazniki (Nager.Date, brez ključa) ----
let holidayCache: { at: number; items: CountdownItem[] } | null = null;
const HOLIDAY_EMOJI: Record<string, string> = { "01-01": "🎆", "01-02": "🎆", "02-08": "📚", "05-01": "🛠️", "05-02": "🛠️", "06-25": "🇸🇮", "11-01": "🕯️", "12-25": "🎄", "12-26": "🇸🇮" };

async function holidays(): Promise<CountdownItem[]> {
  if (holidayCache && Date.now() - holidayCache.at < DAY) return holidayCache.items;
  const year = Number(todayLocal().slice(0, 4));
  const lists = await Promise.all(
    [year, year + 1].map((y) =>
      fetch(`https://date.nager.at/api/v3/PublicHolidays/${y}/SI`, { cache: "no-store", signal: AbortSignal.timeout(10_000) })
        .then((r) => (r.ok ? (r.json() as Promise<{ date: string; localName: string; name: string }[]>) : []))
        .catch(() => []),
    ),
  );
  const items = lists.flat().map((h) => ({
    id: `hol-${h.date}`,
    title: h.localName.charAt(0).toLocaleUpperCase("sl") + h.localName.slice(1),
    at: h.date,
    allDay: true,
    source: "holiday" as const,
    emoji: /velikonoč|binkošt/i.test(h.localName) ? "🐣" : (HOLIDAY_EMOJI[h.date.slice(5)] ?? "🇸🇮"),
  }));
  // Pri napaki ne shranimo prazne zaloge za cel dan.
  if (items.length) holidayCache = { at: Date.now(), items };
  return items;
}

// ---- Google koledar ----
let calCache: { at: number; items: CountdownItem[] } | null = null;
const IMPORTANT = /^\s*(⭐|!)/;

async function calendarImportant(): Promise<CountdownItem[]> {
  if (calCache && Date.now() - calCache.at < 10 * 60_000) return calCache.items;
  try {
    const res = await getGoogleCalendar().events.list({
      calendarId,
      timeMin: new Date().toISOString(),
      timeMax: new Date(Date.now() + 400 * DAY).toISOString(),
      maxResults: 500,
      singleEvents: true,
      orderBy: "startTime",
    });
    const items = (res.data.items ?? [])
      .filter((e) => (e.summary && (IMPORTANT.test(e.summary) || e.summary.includes("⭐"))) || e.colorId === "11")
      .map((e) => {
        const allDay = Boolean(e.start?.date);
        return {
          id: `cal-${e.id}`,
          title: (e.summary ?? "").replace(/^\s*(⭐|!)+\s*/, "").trim() || "Dogodek",
          at: (allDay ? e.start?.date : e.start?.dateTime) ?? "",
          allDay,
          source: "calendar" as const,
          emoji: "⭐",
        };
      })
      .filter((e) => e.at);
    calCache = { at: Date.now(), items };
    return items;
  } catch {
    return calCache?.items ?? [];
  }
}

// ---- Lastni dogodki ----
export async function getCustom(): Promise<CustomEvent[]> {
  const raw = await storage.readItems("countdowns");
  return Array.isArray(raw) ? (raw as CustomEvent[]) : [];
}

export async function addCustom(input: { title: string; date: string; time?: string; yearly?: boolean; emoji?: string }): Promise<CustomEvent> {
  const title = input.title.trim().slice(0, 80);
  if (!title) throw new Error("Manjka naslov.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error("Datum mora biti YYYY-MM-DD.");
  if (input.time && !/^\d{2}:\d{2}$/.test(input.time)) throw new Error("Ura mora biti HH:MM.");
  const ev: CustomEvent = { id: crypto.randomUUID(), title, date: input.date, yearly: Boolean(input.yearly), ...(input.time ? { time: input.time } : {}), ...(input.emoji?.trim() ? { emoji: input.emoji.trim().slice(0, 8) } : {}) };
  const list = await getCustom();
  list.push(ev);
  await storage.writeItems("countdowns", list);
  return ev;
}

export async function deleteCustom(id: string): Promise<void> {
  const list = await getCustom();
  await storage.writeItems("countdowns", list.filter((e) => e.id !== id));
}

/** ISO čas za lokalni datum + uro v Ljubljani (upošteva poletni čas). */
function localToIso(date: string, time: string): string {
  const guess = new Date(`${date}T${time}:00Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(guess)
      .map((p) => [p.type, p.value]),
  );
  const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess.getTime() - (shown - guess.getTime())).toISOString();
}

function customItems(list: CustomEvent[], today: string): CountdownItem[] {
  const year = Number(today.slice(0, 4));
  return list.map((e) => {
    let date = e.date;
    if (e.yearly) {
      date = `${year}${e.date.slice(4)}`;
      if (date < today) date = `${year + 1}${e.date.slice(4)}`;
    }
    return {
      id: `custom-${e.id}`,
      title: e.title,
      at: e.time ? localToIso(date, e.time) : date,
      allDay: !e.time,
      source: "custom" as const,
      emoji: e.emoji ?? (e.yearly ? "🎂" : "📌"),
    };
  });
}

/** Je dogodek še pred nami (celodnevni velja do konca dneva). */
function upcoming(item: CountdownItem, today: string): boolean {
  return item.allDay ? item.at >= today : new Date(item.at).getTime() > Date.now();
}
const sortKey = (i: CountdownItem) => (i.allDay ? `${i.at}T00:00` : new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(new Date(i.at)).replace(" ", "T"));

export async function getCountdown(): Promise<{ items: CountdownItem[]; custom: CustomEvent[] }> {
  const today = todayLocal();
  const [custom, cal, hol] = await Promise.all([getCustom(), calendarImportant(), holidays()]);
  const byDate = (a: CountdownItem, b: CountdownItem) => sortKey(a).localeCompare(sortKey(b));
  const personal = [...customItems(custom, today), ...cal].filter((i) => upcoming(i, today)).sort(byDate).slice(0, TOP);
  const fill = hol.filter((i) => upcoming(i, today)).sort(byDate).slice(0, TOP - personal.length);
  return { items: [...personal, ...fill].sort(byDate), custom };
}
