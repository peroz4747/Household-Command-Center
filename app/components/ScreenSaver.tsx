"use client";

// Ohranjevalnik zaslona: po nastavljenem času brez dotika/miške/tipk se čez dashboard mehko prikaže kiosk.
// Nazaj: poteg navzgor (zaslon sledi prstu ali miški), tipka ↑ ali Esc. Nastavitev velja za to napravo
// (localStorage), da ima lahko tablica ohranjevalnik, računalnik pa ne.
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Link,
  MenuItem,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import SettingsSystemDaydreamIcon from "@mui/icons-material/SettingsSystemDaydream";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import Kiosk from "./Kiosk";
import { useI18n } from "../i18n";

type Settings = { enabled: boolean; minutes: number };

const STORAGE_KEY = "screensaver";
const DEFAULTS: Settings = { enabled: true, minutes: 5 };
const MINUTE_OPTIONS = [1, 2, 3, 5, 10, 15, 30, 60];
const ACTIVITY = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
const ENTER_MS = 1200;
const EXIT_MS = 550;
const SWIPE_PX = 90; // dovolj dolg poteg navzgor za izhod
const HINT_MS = 6000;

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<Settings> | null;
    return {
      enabled: typeof raw?.enabled === "boolean" ? raw.enabled : DEFAULTS.enabled,
      minutes: MINUTE_OPTIONS.includes(raw?.minutes as number) ? (raw!.minutes as number) : DEFAULTS.minutes,
    };
  } catch {
    return DEFAULTS;
  }
}

function save(s: Settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* zasebni način: nastavitev velja do osvežitve */
  }
}

type Phase = "off" | "entering" | "on" | "leaving";

export default function ScreenSaver() {
  const { t } = useI18n();
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [phase, setPhase] = useState<Phase>("off");
  const [drag, setDrag] = useState(0); // px navzgor med potegom
  const [hint, setHint] = useState(false);
  const [dialog, setDialog] = useState(false);
  const startY = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dragging, setDragging] = useState(false);
  const phaseRef = useRef<Phase>("off");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // Nastavitve iz localStorage šele v brskalniku (strežnik jih ne pozna).
  useEffect(() => {
    const id = setTimeout(() => setSettings(load()), 0);
    return () => clearTimeout(id);
  }, []);

  const start = useCallback(() => {
    if (phaseRef.current !== "off") return;
    phaseRef.current = "entering";
    setDrag(0);
    setPhase("entering");
    setHint(true);
    // Dve sličici zamika, da se začetno stanje izriše in prehod steče.
    requestAnimationFrame(() => requestAnimationFrame(() => setPhase("on")));
  }, []);

  const stop = useCallback(() => {
    if (phaseRef.current === "off" || phaseRef.current === "leaving") return;
    phaseRef.current = "leaving";
    setPhase("leaving");
    setTimeout(() => {
      setPhase("off");
      setDrag(0);
    }, EXIT_MS);
  }, []);

  // Štoparica mirovanja: vsaka aktivnost na dashboardu jo ponastavi.
  // Teče le, ko je ohranjevalnik ugasnjen; ob zaprtju (phase → off) se štoparica znova zažene.
  useEffect(() => {
    if (!settings.enabled || phase !== "off") return;
    const arm = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        // Ne čez odprto okno (npr. vnos opravila) in ne v ozadju.
        if (document.visibilityState === "visible" && !document.querySelector('[role="dialog"]')) start();
        else arm();
      }, settings.minutes * 60_000);
    };
    const onActivity = () => arm();
    ACTIVITY.forEach((e) => window.addEventListener(e, onActivity, { passive: true, capture: true }));
    arm();
    return () => {
      ACTIVITY.forEach((e) => window.removeEventListener(e, onActivity, { capture: true }));
      if (timer.current) clearTimeout(timer.current);
    };
  }, [settings, start, phase]);

  // Tipka ↑ (tudi daljinec) ali Esc zapre ohranjevalnik.
  useEffect(() => {
    if (phase === "off") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowUp" || e.key === "Escape" || e.key === "PageUp") {
        e.preventDefault();
        stop();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, stop]);

  // Ko ohranjevalnik pokriva zaslon (in se ga ne vleče), dashboard pod njim ne riše: globus se ustavi,
  // vsebina strani je skrita. Med potegom navzgor je spet vidna.
  useEffect(() => {
    const covered = phase === "on" && !dragging;
    const id = setTimeout(
      () => {
        document.documentElement.toggleAttribute("data-saver", covered);
        window.dispatchEvent(new CustomEvent("hcc:screensaver", { detail: { active: covered } }));
      },
      covered ? ENTER_MS + 300 : 0,
    );
    return () => clearTimeout(id);
  }, [phase, dragging]);

  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(id);
  }, [hint]);

  const update = (patch: Partial<Settings>) =>
    setSettings((s) => {
      const next = { ...s, ...patch };
      save(next);
      return next;
    });

  const onPointerDown = (e: React.PointerEvent) => {
    startY.current = e.clientY;
    setDragging(true);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (startY.current === null) return;
    const dy = startY.current - e.clientY;
    setDrag(Math.max(0, dy));
    if (dy > 10) setHint(true);
  };
  const onPointerUp = () => {
    if (startY.current === null) return;
    startY.current = null;
    setDragging(false);
    if (drag >= SWIPE_PX) stop();
    else setDrag(0);
  };

  const visible = phase === "on";
  const transform =
    phase === "leaving" ? "translateY(-100%)" : phase === "entering" ? "scale(1.04)" : drag ? `translateY(${-drag}px)` : "none";
  const transition =
    phase === "leaving"
      ? `transform ${EXIT_MS}ms cubic-bezier(0.4, 0, 0.2, 1), opacity ${EXIT_MS}ms ease`
      : dragging
        ? "none"
        : `opacity ${ENTER_MS}ms ease, transform ${ENTER_MS}ms cubic-bezier(0.2, 0, 0, 1)`;

  return (
    <>
      <Tooltip title={t("saver.open")}>
        <IconButton size="small" aria-label={t("saver.open")} onClick={() => setDialog(true)}>
          <SettingsSystemDaydreamIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      <Dialog open={dialog} onClose={() => setDialog(false)} fullWidth maxWidth="xs">
        <DialogTitle>{t("saver.title")}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("saver.help")}
          </Typography>
          <FormControlLabel control={<Switch checked={settings.enabled} onChange={() => update({ enabled: !settings.enabled })} />} label={t("saver.enabled")} />
          <TextField
            select
            fullWidth
            size="small"
            sx={{ mt: 2 }}
            label={t("saver.after")}
            value={settings.minutes}
            disabled={!settings.enabled}
            onChange={(e) => update({ minutes: Number(e.target.value) })}
          >
            {MINUTE_OPTIONS.map((m) => (
              <MenuItem key={m} value={m}>
                {t(m === 60 ? "saver.hour" : "saver.minutes", { n: m })}
              </MenuItem>
            ))}
          </TextField>
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 2 }}>
            {t("saver.deviceOnly")}{" "}
            <Link href="/kiosk" underline="hover">
              {t("saver.standalone")}
            </Link>
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setDialog(false);
              setTimeout(start, 300);
            }}
          >
            {t("saver.preview")}
          </Button>
          <Button variant="contained" onClick={() => setDialog(false)}>
            {t("saver.close")}
          </Button>
        </DialogActions>
      </Dialog>

      {phase !== "off" && (
        <Box
          role="presentation"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          sx={{
            position: "fixed",
            inset: 0,
            // Dashboard (starš) je med ohranjevalnikom skrit; ta plast mora ostati vidna.
            visibility: "visible",
            zIndex: (theme) => theme.zIndex.modal + 10,
            // Med potegom ostane neprosojen in se kot zavesa umika navzgor.
            opacity: visible || drag ? 1 : 0,
            boxShadow: drag ? "0 12px 40px rgba(0,0,0,0.6)" : "none",
            transform,
            transition,
            touchAction: "none",
            userSelect: "none",
            bgcolor: "#05101a",
          }}
        >
          <Kiosk embedded />
          <Box
            sx={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: "3vmin",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              color: "rgba(226,232,240,0.7)",
              opacity: hint ? 1 : 0,
              transition: "opacity 1s",
              pointerEvents: "none",
              "@keyframes saverNudge": { "0%, 100%": { transform: "translateY(0)" }, "50%": { transform: "translateY(-8px)" } },
            }}
          >
            <KeyboardArrowUpIcon sx={{ fontSize: "5vmin", animation: "saverNudge 1.6s ease-in-out infinite" }} />
            <Typography sx={{ fontSize: "2.4vmin" }}>{t("saver.swipeHint")}</Typography>
          </Box>
        </Box>
      )}
    </>
  );
}
