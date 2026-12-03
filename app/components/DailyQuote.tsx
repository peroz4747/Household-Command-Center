"use client";

// Misel dneva v glavi dashboarda. Zamenja se ob polnoči tudi, če je stran odprta ves dan (tablica, kiosk).
import { useSyncExternalStore } from "react";
import { Box, Typography } from "@mui/material";
import { useI18n } from "../i18n";
import { quoteFor } from "../../lib/quotes";

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Ljubljana" });

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 60_000);
  return () => clearInterval(id);
}

export default function DailyQuote() {
  const { lang } = useI18n();
  const day = useSyncExternalStore(subscribe, today, () => null);
  if (!day) return null;
  const q = quoteFor(day);
  return (
    <Box component="figure" sx={{ m: 0, mt: 1.5, maxWidth: 640, borderLeft: "2px solid", borderColor: "secondary.main", pl: 1.5 }}>
      <Typography component="blockquote" variant="body2" sx={{ m: 0, fontStyle: "italic", color: "text.secondary" }}>
        „{q[lang]}“
      </Typography>
      <Typography component="figcaption" variant="caption" sx={{ color: "text.disabled" }}>
        — {q.author[lang]}
      </Typography>
    </Box>
  );
}
