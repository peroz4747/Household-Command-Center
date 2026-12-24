"use client";

import { useCallback, useEffect, useState } from "react";
import PhoneAndroidIcon from "@mui/icons-material/PhoneAndroid";
import NotificationsActiveIcon from "@mui/icons-material/NotificationsActive";
import StopCircleIcon from "@mui/icons-material/StopCircle";
import PlaceIcon from "@mui/icons-material/Place";
import { Alert, Box, CircularProgress, IconButton, Snackbar, Tooltip, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import type { PhoneStatus } from "../../lib/phoneFinder";
import { useI18n } from "../i18n";

const REFRESH_MS = 30_000;

function ago(ms: number, t: ReturnType<typeof useI18n>["t"]): string {
  const min = Math.round((Date.now() - ms) / 60_000);
  if (min < 1) return t("phone.justNow");
  if (min < 60) return t("phone.minAgo", { n: min });
  const h = Math.round(min / 60);
  return t("phone.hAgo", { n: h });
}

/** Vrstica s telefonom v kartici Omrežje in energija: ali je doma + gumb »Zazvoni«. */
export default function PhoneFinder() {
  const { t } = useI18n();
  const [status, setStatus] = useState<PhoneStatus | null>(null);
  const [ringing, setRinging] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/phone", { cache: "no-store" });
      if (res.ok) setStatus((await res.json()) as PhoneStatus);
    } catch {
      // ob napaki obdržimo zadnje znano stanje
    }
  }, []);

  useEffect(() => {
    void load();
    // Med zvonjenjem osvežuj pogosteje, da gumb hitro preklopi nazaj.
    const id = setInterval(() => void load(), status?.ringingUntil ? 3_000 : REFRESH_MS);
    return () => clearInterval(id);
  }, [load, status?.ringingUntil]);

  const ring = async (action: "ring" | "stop" = "ring") => {
    setRinging(true);
    try {
      const res = await fetch("/api/phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
      if (action === "ring") setMsg({ ok: true, text: t("phone.ringSent") });
      void load();
    } catch (e) {
      setMsg({ ok: false, text: t("phone.ringError", { error: (e as Error).message }) });
    } finally {
      setRinging(false);
    }
  };

  if (!status?.configured) return null;

  const isRinging = Boolean(status.ringingUntil && status.ringingUntil > Date.now());
  const label = isRinging
    ? t("phone.ringing")
    : status.home
    ? `${t("phone.home")}${status.ip ? ` · ${status.ip}` : ""}`
    : status.lastSeen
      ? t("phone.lastSeen", { when: ago(status.lastSeen, t) })
      : t("phone.notSeen");

  return (
    <>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", bgcolor: "rgba(148,163,184,0.05)", p: 2, borderRadius: 3 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, minWidth: 0 }}>
          <PhoneAndroidIcon color={status.home ? "success" : "disabled"} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 700 }}>{status.name}</Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              {label}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexShrink: 0 }}>
        <Tooltip title={t("phone.locate")}>
          <IconButton
            component="a"
            href="https://www.google.com/android/find"
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t("phone.locate")}
            color="primary"
            sx={(theme) => ({
              bgcolor: alpha(theme.palette.primary.main, 0.12),
              "&:hover": { bgcolor: alpha(theme.palette.primary.main, 0.24) },
            })}
          >
            <PlaceIcon />
          </IconButton>
        </Tooltip>
        {status.canRing && (
          <Tooltip title={t(isRinging ? "phone.stop" : "phone.ring")}>
            <span>
              <IconButton
                onClick={() => void ring(isRinging ? "stop" : "ring")}
                disabled={ringing}
                aria-label={t(isRinging ? "phone.stop" : "phone.ring")}
                color="warning"
                sx={(theme) => ({
                  bgcolor: alpha(theme.palette.warning.main, 0.12),
                  "&:hover": { bgcolor: alpha(theme.palette.warning.main, 0.24) },
                })}
              >
                {ringing ? <CircularProgress size={24} color="warning" /> : isRinging ? <StopCircleIcon /> : <NotificationsActiveIcon />}
              </IconButton>
            </span>
          </Tooltip>
        )}
        </Box>
      </Box>

      <Snackbar open={Boolean(msg)} autoHideDuration={6000} onClose={() => setMsg(null)}>
        <Alert severity={msg?.ok ? "success" : "error"} onClose={() => setMsg(null)}>
          {msg?.text}
        </Alert>
      </Snackbar>
    </>
  );
}
