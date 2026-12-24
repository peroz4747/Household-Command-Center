// Iskanje telefona: zvonjenje prek ntfy (ločena tema samo za telefon) in ali je telefon doma na wifiju.
// Googlov »Poišči napravo« nima javnega API-ja, zato zvonjenje sproži aplikacija ntfy na telefonu
// (najvišja prioriteta + v ntfy vklopljeno »Keep alerting for highest priority« = zvoni, dokler ga ne potrdiš).
import fs from "node:fs/promises";
import net from "node:net";

const PHONE_HOST = process.env.PHONE_HOST ?? "";
const PHONE_NAME = process.env.PHONE_NAME ?? "Telefon";
const PHONE_TOPIC = process.env.NTFY_PHONE_TOPIC ?? "";

export type PhoneStatus = {
  configured: boolean;
  canRing: boolean;
  name: string;
  /** Telefon je zdaj odziven v domačem omrežju. */
  home: boolean;
  /** Kdaj smo ga nazadnje zaznali doma (ms), null = še nikoli od zagona. */
  lastSeen: number | null;
  lastRing: number | null;
};

let lastSeen: number | null = null;
let lastRing: number | null = null;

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

/** Ali je IP v tabeli ARP kot dosegljiv (kontejner teče v omrežju gostitelja). */
async function inArp(host: string): Promise<boolean> {
  const arp = await fs.readFile("/proc/net/arp", "utf8").catch(() => "");
  return arp.split("\n").some((l) => {
    const c = l.trim().split(/\s+/);
    return c[0] === host && c[2] === "0x2" && c[3] !== "00:00:00:00:00:00";
  });
}

export async function getPhoneStatus(): Promise<PhoneStatus> {
  let home = false;
  if (PHONE_HOST) {
    // Telefoni v mirovanju pogosto ne odgovorijo takoj; več vrat poveča možnost odziva.
    const probes = await Promise.all([tcpAlive(PHONE_HOST, 80), tcpAlive(PHONE_HOST, 443), tcpAlive(PHONE_HOST, 8080)]);
    home = probes.some(Boolean) || (await inArp(PHONE_HOST));
    if (home) lastSeen = Date.now();
  }
  return { configured: Boolean(PHONE_HOST || PHONE_TOPIC), canRing: Boolean(PHONE_TOPIC), name: PHONE_NAME, home, lastSeen, lastRing };
}

/** Pošlje obvestilo z najvišjo prioriteto na temo telefona (ne gre skozi tihe ure ali nastavitve obvestil). */
export async function ringPhone(): Promise<void> {
  if (!PHONE_TOPIC) throw new Error("NTFY_PHONE_TOPIC ni nastavljen.");
  const res = await fetch(process.env.NTFY_URL ?? "https://ntfy.sh/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      topic: PHONE_TOPIC,
      title: "📱 Tukaj sem!",
      message: "Telefon iščeš z dashboarda. Potrdi obvestilo, da utihne.",
      priority: 5,
      tags: ["rotating_light"],
    }),
  }).catch((e: Error) => {
    throw new Error(`ntfy ni dosegljiv: ${e.message}`);
  });
  if (!res.ok) throw new Error(`ntfy HTTP ${res.status}`);
  lastRing = Date.now();
}
