// Hladilnik: seznam izdelkov z roki trajanja (data/fridge.json), iskanje po bar kodi (Open Food Facts)
// ter prepoznava s kamero in predlogi obrokov (Claude API; brez ANTHROPIC_API_KEY ti dve funkciji nista na voljo).
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import storage from "./storage";
import type { FridgeCandidate, FridgeItem, MealSuggestion, NewFridgeItem } from "./fridgeTypes";

const STORE = "fridge";
const MODEL = "claude-opus-5-5";
const OFF_URL = "https://world.openfoodfacts.org/api/v2/product/";
const OFF_FIELDS = "product_name,product_name_sl,product_name_en,generic_name_sl,brands,quantity,image_front_small_url,categories_tags";
const UA = { "User-Agent": "HouseholdCommandCenter/1.0 (home dashboard)" };

export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

/* ---------------- Shramba ---------------- */

export async function getFridge(): Promise<FridgeItem[]> {
  const raw = await storage.readItems(STORE).catch(() => []);
  return Array.isArray(raw) ? (raw as FridgeItem[]) : [];
}

const clean = (s: unknown, max = 120) => (typeof s === "string" ? s.trim().slice(0, max) : "");
const isoDay = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null);

function sanitize(input: Partial<NewFridgeItem>): NewFridgeItem | null {
  const name = clean(input.name);
  if (!name) return null;
  return {
    name,
    brand: clean(input.brand) || null,
    quantity: clean(input.quantity, 40) || null,
    barcode: clean(input.barcode, 32) || null,
    imageUrl: typeof input.imageUrl === "string" && /^https:\/\//.test(input.imageUrl) ? input.imageUrl : null,
    expiresAt: isoDay(input.expiresAt),
    expiryEstimated: Boolean(input.expiryEstimated && isoDay(input.expiresAt)),
    source: input.source === "barcode" || input.source === "camera" ? input.source : "manual",
  };
}

export async function addFridgeItems(items: Partial<NewFridgeItem>[]): Promise<FridgeItem[]> {
  const list = await getFridge();
  const now = new Date().toISOString();
  const added = items
    .map(sanitize)
    .filter((x): x is NewFridgeItem => x !== null)
    .map((x, i) => ({ ...x, id: `${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 6)}`, addedAt: now }));
  await storage.writeItems(STORE, [...list, ...added]);
  return added;
}

export async function updateFridgeItem(id: string, patch: Partial<NewFridgeItem>): Promise<FridgeItem | null> {
  const list = await getFridge();
  const i = list.findIndex((x) => x.id === id);
  if (i < 0) return null;
  const merged = sanitize({ ...list[i], ...patch });
  if (!merged) return null;
  // Ročno popravljen rok ni več ocena.
  if (patch.expiresAt !== undefined && patch.expiryEstimated === undefined) merged.expiryEstimated = false;
  list[i] = { ...list[i], ...merged };
  await storage.writeItems(STORE, list);
  return list[i];
}

export async function removeFridgeItem(id: string): Promise<boolean> {
  const list = await getFridge();
  const next = list.filter((x) => x.id !== id);
  if (next.length === list.length) return false;
  await storage.writeItems(STORE, next);
  return true;
}

/* ---------------- Bar koda: Open Food Facts ---------------- */

type OffProduct = {
  product_name?: string;
  product_name_sl?: string;
  product_name_en?: string;
  generic_name_sl?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
};

/** Izdelek po bar kodi (EAN/UPC). null = baza ga ne pozna (uporabnik ga vpiše ročno). */
export async function lookupBarcode(code: string): Promise<FridgeCandidate | null> {
  if (!/^\d{6,14}$/.test(code)) return null;
  const res = await fetch(`${OFF_URL}${code}.json?fields=${OFF_FIELDS}`, { headers: UA, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Open Food Facts ${res.status}`);
  const data = (await res.json()) as { status?: number; product?: OffProduct };
  const p = data.product;
  if (!data.status || !p) return null;
  const name = p.product_name_sl || p.generic_name_sl || p.product_name || p.product_name_en || "";
  if (!name.trim()) return null;
  return {
    name: name.trim(),
    brand: p.brands?.split(",")[0]?.trim() || null,
    // Oznaka ℮ (ocenjena količina) je včasih zapisana kot "e" na koncu.
    quantity: p.quantity?.replace(/\s*[e℮]\s*$/i, "").trim() || null,
    barcode: code,
    imageUrl: p.image_front_small_url || null,
  };
}

/* ---------------- Claude: prepoznava in predlogi ---------------- */

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

// Strežniški nadomestni model, če bi glavni zavrnil zahtevo (za hrano malo verjetno).
const FALLBACK = { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const };

const RecognizedSchema = z.object({
  items: z.array(
    z.object({
      name: z.string().describe("Kratko slovensko ime izdelka, npr. 'Mleko 3,5 %', 'Jajca', 'Paprika rdeča'"),
      brand: z.string().nullable().describe("Blagovna znamka, če je vidna, sicer null"),
      quantity: z.string().nullable().describe("Količina, npr. '1 l', '10 kos', '3 kos', ali null"),
      expiresAt: z.string().nullable().describe("Rok uporabe YYYY-MM-DD, če je na embalaži čitljiv, sicer ocena"),
      expiryEstimated: z.boolean().describe("true, če rok ni prebran z embalaže, ampak ocenjen"),
    }),
  ),
});

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Ljubljana" });

/** Prepozna hrano na fotografiji (lahko več izdelkov) in prebere ali oceni rok trajanja. */
export async function recognizeFood(imageBase64: string, mediaType: "image/jpeg" | "image/png" | "image/webp"): Promise<FridgeCandidate[]> {
  const response = await anthropic().beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    ...FALLBACK,
    output_config: { effort: "low", format: betaZodOutputFormat(RecognizedSchema) },
    system:
      "Pomagaš voditi seznam hrane v domačem hladilniku. Na fotografiji poišči živila in pijače, ki bi jih kdo shranil doma " +
      "(ne posode, rok ali ozadja). Vsak različen izdelek naštej enkrat, z imenom v slovenščini. Če je na embalaži čitljiv " +
      "datum roka uporabe, ga zapiši in nastavi expiryEstimated na false. Če ga ni, oceni običajen rok za tak izdelek v hladilniku " +
      `od danes (${today()}) in nastavi expiryEstimated na true. Če na sliki ni hrane, vrni prazen seznam.`,
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
          { type: "text", text: "Katera živila so na sliki?" },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal") return [];
  return (response.parsed_output?.items ?? []).map((x) => ({
    name: x.name,
    brand: x.brand,
    quantity: x.quantity,
    expiresAt: isoDay(x.expiresAt),
    expiryEstimated: x.expiryEstimated || !isoDay(x.expiresAt),
  }));
}

const SuggestionSchema = z.object({
  meals: z.array(
    z.object({
      title: z.string(),
      description: z.string().describe("Ena do dve povedi: kako se pripravi"),
      minutes: z.number().describe("Približen čas priprave v minutah"),
      uses: z.array(z.string()).describe("Imena izdelkov iz hladilnika, točno kot so na seznamu"),
      missing: z.array(z.string()).describe("Kar je treba dokupiti; čim manj, osnovne začimbe, olje, sol se ne štejejo"),
      usesExpiring: z.boolean().describe("true, če porabi izdelek, ki poteče v 3 dneh"),
    }),
  ),
});

/** Predlogi obrokov iz tega, kar je v hladilniku; prednost imajo izdelki, ki kmalu potečejo. */
export async function suggestMeals(items: FridgeItem[]): Promise<MealSuggestion[]> {
  if (!items.length) return [];
  const list = [...items]
    .sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"))
    .map((x) => `- ${x.name}${x.quantity ? ` (${x.quantity})` : ""}${x.expiresAt ? `, rok ${x.expiresAt}` : ""}`)
    .join("\n");
  const response = await anthropic().beta.messages.parse({
    model: MODEL,
    max_tokens: 6000,
    ...FALLBACK,
    output_config: { effort: "medium", format: betaZodOutputFormat(SuggestionSchema) },
    system:
      "Si praktičen domači kuhar. Predlagaj 5 različnih obrokov (zajtrk, kosilo ali večerja), ki jih je mogoče skuhati " +
      "predvsem iz naštetih izdelkov, z najmanj dokupa. Najprej predlagaj jedi, ki porabijo izdelke s skorajšnjim rokom. " +
      "Domače osnovne stvari (sol, poper, olje, kis, moka, sladkor, osnovne začimbe) imamo vedno. Piši v slovenščini, " +
      `kratko in jedrnato. Danes je ${today()}.`,
    messages: [{ role: "user", content: `V hladilniku imam:\n${list}` }],
  });
  if (response.stop_reason === "refusal") return [];
  return (response.parsed_output?.meals ?? []).map((m) => ({ ...m, minutes: Math.round(m.minutes) }));
}
