"use client";

// Gumb za cel zaslon (Fullscreen API). Skrit, kjer ga brskalnik ne podpira (npr. Safari na iPhonu)
// ali kadar je dashboard nameščen kot aplikacija in že teče čez cel zaslon.
import { useSyncExternalStore } from "react";
import { IconButton, Tooltip } from "@mui/material";
import FullscreenIcon from "@mui/icons-material/Fullscreen";
import FullscreenExitIcon from "@mui/icons-material/FullscreenExit";
import { useI18n } from "../i18n";

function subscribe(onChange: () => void) {
  document.addEventListener("fullscreenchange", onChange);
  const mq = window.matchMedia("(display-mode: fullscreen)");
  mq.addEventListener("change", onChange);
  return () => {
    document.removeEventListener("fullscreenchange", onChange);
    mq.removeEventListener("change", onChange);
  };
}

// "hidden" | "on" | "off"
function getSnapshot(): string {
  if (!document.fullscreenEnabled) return "hidden";
  if (document.fullscreenElement) return "on";
  return window.matchMedia("(display-mode: fullscreen)").matches ? "hidden" : "off";
}

export default function FullscreenButton() {
  const { t } = useI18n();
  const state = useSyncExternalStore(subscribe, getSnapshot, () => "hidden");
  if (state === "hidden") return null;

  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  };
  const label = t(state === "on" ? "fullscreen.exit" : "fullscreen.enter");

  return (
    <Tooltip title={label}>
      <IconButton size="small" aria-label={label} onClick={toggle}>
        {state === "on" ? <FullscreenExitIcon fontSize="small" /> : <FullscreenIcon fontSize="small" />}
      </IconButton>
    </Tooltip>
  );
}
