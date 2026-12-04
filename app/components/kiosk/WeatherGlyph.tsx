"use client";

// Animirane vremenske ikone (SVG) po WMO kodi Open-Meteo: sonce se vrti, oblaki plujejo, dež in sneg padata.
import { Box } from "@mui/material";

type Kind = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "snow" | "storm";

export function weatherKind(code: number): Kind {
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 51 && code <= 57) return "drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95) return "storm";
  return "cloudy";
}

const CLOUD = "M20 46h26a11 11 0 0 0 0-22 15 15 0 0 0-28-4 10 10 0 0 0 2 26z";

export default function WeatherGlyph({ code, night = false, size = "10vmin", animate = true }: { code: number; night?: boolean; size?: string; animate?: boolean }) {
  const kind = weatherKind(code);
  const a = (name: string, dur: string) => (animate ? `${name} ${dur} linear infinite` : "none");
  const sunOrMoon =
    kind === "clear" || kind === "partly" ? (
      night ? (
        <path d="M44 10a17 17 0 1 0 14 26A15 15 0 0 1 44 10z" fill="url(#gMoon)" transform={kind === "partly" ? "translate(-6 -6) scale(0.85)" : undefined} />
      ) : (
        <g style={{ transformOrigin: kind === "partly" ? "24px 22px" : "32px 32px", animation: a("glyphSpin", "40s") }} transform={kind === "partly" ? "translate(-8 -10)" : undefined}>
          <circle cx="32" cy="32" r="11" fill="url(#gSun)" />
          {Array.from({ length: 8 }, (_, i) => (
            <line key={i} x1="32" y1="13" x2="32" y2="7" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" transform={`rotate(${i * 45} 32 32)`} />
          ))}
        </g>
      )
    ) : null;
  const cloud = kind !== "clear" && (
    <g style={{ animation: a("glyphFloat", "6s") }}>
      <path d={CLOUD} fill={kind === "storm" || kind === "rain" ? "url(#gCloudDark)" : "url(#gCloud)"} transform={kind === "partly" ? "translate(6 6)" : "translate(0 -2)"} />
    </g>
  );
  return (
    <Box
      component="svg"
      viewBox="0 0 64 64"
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        overflow: "visible",
        filter: "drop-shadow(0 0.6vmin 1.2vmin rgba(0,0,0,0.35))",
        "@keyframes glyphSpin": { to: { transform: "rotate(360deg)" } },
        "@keyframes glyphFloat": { "0%, 100%": { transform: "translateX(-1.5px)" }, "50%": { transform: "translateX(1.5px)" } },
        "@keyframes glyphFall": { "0%": { transform: "translateY(-4px)", opacity: 0 }, "30%": { opacity: 1 }, "100%": { transform: "translateY(10px)", opacity: 0 } },
        "@keyframes glyphFlash": { "0%, 88%, 100%": { opacity: 0 }, "90%, 94%": { opacity: 1 } },
      }}
    >
      <defs>
        <radialGradient id="gSun" cx="40%" cy="35%">
          <stop offset="0" stopColor="#fef3c7" />
          <stop offset="1" stopColor="#f59e0b" />
        </radialGradient>
        <linearGradient id="gMoon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f8fafc" />
          <stop offset="1" stopColor="#a5b4fc" />
        </linearGradient>
        <linearGradient id="gCloud" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f8fafc" />
          <stop offset="1" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id="gCloudDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cbd5e1" />
          <stop offset="1" stopColor="#64748b" />
        </linearGradient>
      </defs>
      {sunOrMoon}
      {cloud}
      {kind === "fog" &&
        [50, 56].map((y, i) => <line key={y} x1={14 + i * 4} y1={y} x2={50 - i * 2} y2={y} stroke="#e2e8f0" strokeWidth="3" strokeLinecap="round" opacity="0.8" style={{ animation: a("glyphFloat", `${5 + i}s`) }} />)}
      {(kind === "rain" || kind === "drizzle" || kind === "storm") &&
        [22, 32, 42].map((x, i) => (
          <line key={x} x1={x} y1="48" x2={x - 2} y2={kind === "drizzle" ? 52 : 55} stroke="#7dd3fc" strokeWidth="2.5" strokeLinecap="round" style={{ animation: a("glyphFall", `${1 + i * 0.2}s`), animationDelay: `${i * 0.3}s` }} />
        ))}
      {kind === "snow" &&
        [22, 32, 42].map((x, i) => <circle key={x} cx={x} cy="51" r="2.4" fill="#f0f9ff" style={{ animation: a("glyphFall", `${2 + i * 0.4}s`), animationDelay: `${i * 0.6}s` }} />)}
      {kind === "storm" && <path d="M34 40l-6 10h6l-4 10 10-13h-6l4-7z" fill="#facc15" style={{ animation: a("glyphFlash", "4s") }} />}
    </Box>
  );
}
