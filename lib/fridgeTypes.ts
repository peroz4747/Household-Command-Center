// Tipi hladilnika, skupni strežniku in vmesniku (brez strežniških odvisnosti).
export type FridgeItem = {
  id: string;
  name: string;
  brand?: string | null;
  quantity?: string | null; // prosto besedilo: "1 l", "6 kos", "pol paketa"
  barcode?: string | null;
  imageUrl?: string | null;
  expiresAt?: string | null; // YYYY-MM-DD
  expiryEstimated?: boolean; // rok je ocena (ni bil prebran z embalaže)
  addedAt: string; // ISO
  source: "barcode" | "camera" | "manual";
};

export type NewFridgeItem = Omit<FridgeItem, "id" | "addedAt">;

/** Kar vrne prepoznava (kamera ali bar koda), preden uporabnik potrdi. */
export type FridgeCandidate = {
  name: string;
  brand?: string | null;
  quantity?: string | null;
  barcode?: string | null;
  imageUrl?: string | null;
  expiresAt?: string | null;
  expiryEstimated?: boolean;
};

export type MealSuggestion = {
  title: string;
  description: string;
  minutes: number;
  uses: string[]; // izdelki iz hladilnika
  missing: string[]; // kar je treba dokupiti (malo)
  usesExpiring: boolean; // porabi kaj, kar kmalu poteče
};
