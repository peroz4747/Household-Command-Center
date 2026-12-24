// Iskanje telefona: zvonjenje prek ntfy (ločena tema samo za telefon) in ali je telefon doma na wifiju.
// Googlov »Poišči napravo« nima javnega API-ja, zato zvonjenje sproži aplikacija ntfy na telefonu.
// Eno obvestilo zazvoni le toliko, kolikor je dolg zvok, zato ga ponavljamo, dokler ga kdo ne ustavi
// (gumb »Najdel sem ga« v obvestilu ali na dashboardu) ali ne poteče RING_MS.
import dgram from "node:dgram";
import fs from "node:fs/promises";
import net from "node:net";

const PHONE_HOST = process.env.PHONE_HOST ?? "";
// Android privzeto uporablja naključen (a za posamezno omrežje stalen) MAC, IP pa se spreminja,
// zato telefon raje iščemo po MAC-u v celem /24 omrežju.
const PHONE_MAC = (process.env.PHONE_MAC ?? "").toLowerCase();
const PHONE_SUBNET = process.env.PHONE_SUBNET ?? "192.168.64";
const SWEEP_MS = 60_000;
const PHONE_NAME = process.env.PHONE_NAME ?? "Telefon";
const PHONE_TOPIC = process.env.NTFY_PHONE_TOPIC ?? "";
// Naslov, na katerega pokliče gumb v obvestilu. IP namesto dashboard.home, ker Android pogosto nima domačega DNS.
const STOP_URL = process.env.PHONE_STOP_URL ?? "http://192.168.64.30:3003/api/phone";
const RING_MS = 2 * 60_000;
const REPEAT_MS = 10_000;

export type PhoneStatus = {
  configured: boolean;
  canRing: boolean;
  name: string;
  /** Telefon je zdaj odziven v domačem omrežju. */
  home: boolean;
  /** Trenutni IP doma (če je znan). */
  ip: string | null;
  /** Kdaj smo ga nazadnje zaznali doma (ms), null = še nikoli od zagona. */
  lastSeen: number | null;
  lastRing: number | null;
  /** Do kdaj še zvoni (ms), null = ne zvoni. */
  ringingUntil: number | null;
};

let lastSeen: number | null = null;
let lastSweep = 0;
let lastIp: string | null = null;
let lastRing: number | null = null;
let ringingUntil: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

/** Odziv na TCP (povezava ali zavrnitev) pomeni, da naprava obstaja in je budna. */
function tcpAlive(host: string, port: number, ms = 1200): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.connect({ host, port });
    const done = (ok: boolean) => {
      s.destroy();
      resolve(ok);
    };
    s.setTimeout(ms, () => done(false));
    s.once("connect", () => done(true));
    s.once("error", (e: NodeJS.ErrnoException) => done(e.code === "ECONNREFUSED"));
  });
}

/** Vrstice ARP tabele, ki so dosegljive (kontejner teče v omrežju gostitelja). */
async function arpTable(): Promise<{ ip: string; mac: string }[]> {
  const arp = await fs.readFile("/proc/net/arp", "utf8").catch(() => "");
  return arp
    .split("\n")
    .slice(1)
    .map((l) => l.trim().split(/\s+/))
    .filter((c) => c.length >= 4 && c[2] === "0x2" && c[3] !== "00:00:00:00:00:00")
    .map((c) => ({ ip: c[0], mac: c[3].toLowerCase() }));
}

async function inArp(host: string): Promise<boolean> {
  return (await arpTable()).some((r) => r.ip === host);
}

/** Pošlje prazen UDP paket vsem naslovom v /24, da jedro izvede ARP in napolni tabelo. */
async function sweep(): Promise<void> {
  if (Date.now() - lastSweep < SWEEP_MS) return;
  lastSweep = Date.now();
  const sock = dgram.createSocket("udp4");
  sock.on("error", () => {});
  for (let i = 1; i < 255; i++) sock.send(Buffer.alloc(0), 9, `${PHONE_SUBNET}.${i}`, () => {});
  await new Promise((r) => setTimeout(r, 2500));
  sock.close();
}

/** IP telefona po MAC-u; najprej iz tabele, sicer po iskanju po omrežju. */
async function ipByMac(): Promise<string | null> {
  const find = async () => (await arpTable()).find((r) => r.mac === PHONE_MAC)?.ip ?? null;
  return (await find()) ?? (await sweep().then(find));
}

export async function getPhoneStatus(): Promise<PhoneStatus> {
  let home = false;
  const host = PHONE_MAC ? await ipByMac() : PHONE_HOST || null;
  if (host) {
    // Telefoni v mirovanju pogosto ne odgovorijo takoj; več vrat poveča možnost odziva.
    const probes = await Promise.all([tcpAlive(host, 80), tcpAlive(host, 443), tcpAlive(host, 8080)]);
    home = probes.some(Boolean) || (await inArp(host));
    if (home) {
      lastSeen = Date.now();
      lastIp = host;
    }
  }
  if (ringingUntil && Date.now() > ringingUntil) stopRing();
  return { configured: Boolean(PHONE_HOST || PHONE_MAC || PHONE_TOPIC), canRing: Boolean(PHONE_TOPIC), name: PHONE_NAME, home, ip: home ? lastIp : null, lastSeen, lastRing, ringingUntil };
}

async function sendRing(): Promise<void> {
  const left = Math.max(0, Math.round(((ringingUntil ?? Date.now()) - Date.now()) / 1000));
  const res = await fetch(process.env.NTFY_URL ?? "https://ntfy.sh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      topic: PHONE_TOPIC,
      title: "📱 Tukaj sem!",
      message: `Telefon iščeš z dashboarda. Zvonim še ${left} s — tapni »Najdel sem ga«.`,
      priority: 5,
      tags: ["rotating_light"],
      actions: [{ action: "http", label: "Najdel sem ga", url: STOP_URL, method: "POST", headers: { "Content-Type": "application/json" }, body: '{"action":"stop"}', clear: true }],
    }),
  });
  if (!res.ok) throw new Error(`ntfy HTTP ${res.status}`);
  lastRing = Date.now();
}

/** Začne zvoniti: takoj in nato vsakih REPEAT_MS, največ RING_MS. */
export async function ringPhone(): Promise<void> {
  if (!PHONE_TOPIC) throw new Error("NTFY_PHONE_TOPIC ni nastavljen.");
  stopRing();
  ringingUntil = Date.now() + RING_MS;
  try {
    await sendRing();
  } catch (e) {
    stopRing();
    throw new Error(`ntfy ni dosegljiv: ${(e as Error).message}`);
  }
  timer = setInterval(() => {
    if (!ringingUntil || Date.now() >= ringingUntil) return stopRing();
    void sendRing().catch(() => {});
  }, REPEAT_MS);
}

export function stopRing(): void {
  if (timer) clearInterval(timer);
  timer = null;
  ringingUntil = null;
}
