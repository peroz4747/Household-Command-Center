"use client";

// Živo ozadje kioska: barve po delu dneva (noč, jutro, dan, večer), počasi premikajoče se "aurora" lise,
// delci glede na vreme (sneg, dež, ponoči zvezde) in rahla vinjeta. Pri prefers-reduced-motion brez animacij.
import { useEffect, useRef } from "react";
import { Box } from "@mui/material";

export type Phase = "night" | "dawn" | "day" | "dusk";
export type Particles = "snow" | "rain" | "stars" | "none";

const PALETTE: Record<Phase, { base: string; blobs: [string, string, string] }> = {
  night: { base: "linear-gradient(160deg, #020617 0%, #070b1f 55%, #0b1026 100%)", blobs: ["#1e3a8a", "#4c1d95", "#0e7490"] },
  dawn: { base: "linear-gradient(160deg, #1e1b4b 0%, #3b1d4a 50%, #7c2d12 100%)", blobs: ["#f97316", "#db2777", "#6366f1"] },
  day: { base: "linear-gradient(160deg, #082f49 0%, #0c4a6e 50%, #155e75 100%)", blobs: ["#0ea5e9", "#14b8a6", "#6366f1"] },
  dusk: { base: "linear-gradient(160deg, #1e1b4b 0%, #4a1d5e 55%, #831843 100%)", blobs: ["#c026d3", "#f43f5e", "#4f46e5"] },
};

export default function Backdrop({ phase, particles, dim = false }: { phase: Phase; particles: Particles; dim?: boolean }) {
  const pal = PALETTE[phase];
  return (
    <Box
      aria-hidden
      sx={{
        position: "absolute",
        inset: 0,
        overflow: "hidden",
        background: dim ? "#000" : pal.base,
        transition: "background 3s ease",
        "@keyframes kioskDriftA": { "0%": { transform: "translate(-10%, -5%) scale(1)" }, "50%": { transform: "translate(15%, 10%) scale(1.25)" }, "100%": { transform: "translate(-10%, -5%) scale(1)" } },
        "@keyframes kioskDriftB": { "0%": { transform: "translate(10%, 10%) scale(1.1)" }, "50%": { transform: "translate(-15%, -10%) scale(0.9)" }, "100%": { transform: "translate(10%, 10%) scale(1.1)" } },
        "@keyframes kioskDriftC": { "0%": { transform: "translate(0, 15%) scale(1)" }, "50%": { transform: "translate(5%, -15%) scale(1.3)" }, "100%": { transform: "translate(0, 15%) scale(1)" } },
        "@media (prefers-reduced-motion: reduce)": { "& *": { animation: "none !important" } },
      }}
    >
      {[
        { color: pal.blobs[0], left: "-10%", top: "-20%", size: "75vmax", anim: "kioskDriftA 70s ease-in-out infinite" },
        { color: pal.blobs[1], left: "45%", top: "30%", size: "70vmax", anim: "kioskDriftB 90s ease-in-out infinite" },
        { color: pal.blobs[2], left: "10%", top: "55%", size: "60vmax", anim: "kioskDriftC 110s ease-in-out infinite" },
      ].map((b, i) => (
        <Box
          key={i}
          sx={{
            position: "absolute",
            left: b.left,
            top: b.top,
            width: b.size,
            height: b.size,
            borderRadius: "50%",
            // Mehak prehod iz samega gradienta (brez filter: blur, ki je drag pri animaciji).
            background: `radial-gradient(circle, ${b.color} 0%, ${b.color}99 18%, ${b.color}33 42%, transparent 68%)`,
            opacity: dim ? 0.12 : 0.42,
            willChange: "transform",
            animation: b.anim,
            transition: "opacity 3s, background 3s",
          }}
        />
      ))}
      <ParticleCanvas kind={particles} dim={dim} />
      {/* vinjeta za berljivost besedila */}
      <Box sx={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 40%, transparent 40%, rgba(0,0,0,0.55) 100%)" }} />
    </Box>
  );
}

function ParticleCanvas({ kind, dim }: { kind: Particles; dim: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || kind === "none" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    // Delci so mehki, zato zadostuje 1× ločljivost in 30 sličic na sekundo.
    const dpr = 1;
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const count = kind === "stars" ? 90 : kind === "snow" ? 80 : 110;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const parts = Array.from({ length: count }, () => ({ x: rnd(0, 1), y: rnd(0, 1), r: rnd(0.6, 2.4), v: rnd(0.3, 1), phase: rnd(0, Math.PI * 2) }));
    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      if (now - last < 32) {
        raf = requestAnimationFrame(draw);
        return;
      }
      const dt = Math.min(0.07, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const p of parts) {
        if (kind === "snow") {
          p.y += (0.025 + p.v * 0.035) * dt * 2;
          p.x += Math.sin(now / 1800 + p.phase) * 0.0006;
          if (p.y > 1.02) Object.assign(p, { y: -0.02, x: Math.random() });
          ctx.globalAlpha = (dim ? 0.25 : 0.7) * (0.4 + p.v * 0.6);
          ctx.fillStyle = "#fff";
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, p.r * 1.3, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === "rain") {
          p.y += (0.7 + p.v * 0.6) * dt;
          p.x += 0.08 * dt;
          if (p.y > 1.02) Object.assign(p, { y: -0.05, x: Math.random() * 1.1 - 0.1 });
          ctx.globalAlpha = (dim ? 0.15 : 0.35) * p.v;
          ctx.strokeStyle = "#bae6fd";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x * w, p.y * h);
          ctx.lineTo(p.x * w + 3, p.y * h + 14 + p.v * 10);
          ctx.stroke();
        } else {
          const tw = 0.5 + 0.5 * Math.sin(now / (900 + p.v * 1500) + p.phase);
          ctx.globalAlpha = (dim ? 0.25 : 0.6) * tw * (p.y < 0.7 ? 1 : 0.4);
          ctx.fillStyle = "#e0e7ff";
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h * 0.8, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [kind, dim]);

  return <Box component="canvas" ref={ref} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
}
