import type { MetadataRoute } from "next";

// Namestitev kot aplikacija (Chrome → Namesti aplikacijo): odpre se čez cel zaslon, brez vrstice z naslovom
// in brez sistemskih vrstic. Za namestitev mora biti stran na HTTPS (https://dashboard.home, Caddy z lokalnim CA).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Household Command Center",
    short_name: "Dom",
    description: "Pregled pametnega doma",
    start_url: "/",
    scope: "/",
    display: "fullscreen",
    display_override: ["fullscreen", "standalone"],
    orientation: "any",
    background_color: "#05101a",
    theme_color: "#07101e",
    lang: "sl",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
