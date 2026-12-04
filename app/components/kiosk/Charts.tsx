"use client";

// Lok sonca (vzhod → zahod, s trenutnim položajem) in urna krivulja temperature z verjetnostjo padavin.
import { Box } from "@mui/material";
import WeatherGlyph from "./WeatherGlyph";

export function SunArc({ sunrise, sunset, now }: { sunrise: number; sunset: number; now: number }) {
  const t = Math.max(0, Math.min(1, (now - sunrise) / (sunset - sunrise)));
  const up = now >= sunrise && now <= sunset;
  const angle = Math.PI * (1 - t);
  const cx = 50 + 42 * Math.cos(angle);
  const cy = 46 - 38 * Math.sin(angle);
  return (
    <Box component="svg" viewBox="0 0 100 50" sx={{ width: "100%", height: "auto", overflow: "visible" }}>
      <defs>
        <linearGradient id="arcGrad" x1="0" x2="1">
          <stop offset="0" stopColor="#f97316" />
          <stop offset="0.5" stopColor="#fde047" />
          <stop offset="1" stopColor="#ec4899" />
        </linearGradient>
      </defs>
      <path d="M8 46 A42 38 0 0 1 92 46" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="0.8" strokeDasharray="1.5 2" />
      {up && <path d={`M8 46 A42 38 0 0 1 ${cx.toFixed(2)} ${cy.toFixed(2)}`} fill="none" stroke="url(#arcGrad)" strokeWidth="1.4" strokeLinecap="round" />}
      <line x1="2" y1="46" x2="98" y2="46" stroke="rgba(255,255,255,0.2)" strokeWidth="0.5" />
      <circle cx={up ? cx : 50} cy={up ? cy : 46} r="3" fill={up ? "#fde047" : "#a5b4fc"} style={{ filter: `drop-shadow(0 0 3px ${up ? "#fde047" : "#a5b4fc"})` }} opacity={up ? 1 : 0.6} />
    </Box>
  );
}

export type HourPoint = { time: number; temp: number; precip: number; code: number; isDay: boolean };

/** Glajena krivulja (Catmull-Rom → Bézier). */
function smooth(points: [number, number][]): string {
  if (points.length < 2) return "";
  let d = `M${points[0][0]},${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

export function HourlyChart({ hours, locale, nowLabel }: { hours: HourPoint[]; locale: string; nowLabel: string }) {
  if (hours.length < 2) return null;
  const W = 600;
  const H = 150;
  const top = 46;
  const bottom = 112;
  const temps = hours.map((h) => h.temp);
  const min = Math.min(...temps);
  const max = Math.max(...temps);
  const span = Math.max(4, max - min);
  const x = (i: number) => 24 + (i * (W - 48)) / (hours.length - 1);
  const y = (t: number) => bottom - ((t - (min + max) / 2 + span / 2) / span) * (bottom - top);
  const pts = hours.map((h, i) => [x(i), y(h.temp)] as [number, number]);
  const line = smooth(pts);
  const area = `${line} L${x(hours.length - 1)},${H - 10} L${x(0)},${H - 10} Z`;
  const fmt = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: "2-digit", timeZone: "Europe/Ljubljana" }).replace(/:00$/, "");

  return (
    <Box sx={{ position: "relative", width: "100%" }}>
      <Box component="svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" sx={{ width: "100%", height: "var(--chartH, 13vmin)", display: "block", overflow: "visible" }}>
        <defs>
          <linearGradient id="tempLine" x1="0" x2="1">
            <stop offset="0" stopColor="#7dd3fc" />
            <stop offset="1" stopColor="#c4b5fd" />
          </linearGradient>
          <linearGradient id="tempArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="rgba(125,211,252,0.35)" />
            <stop offset="1" stopColor="rgba(125,211,252,0)" />
          </linearGradient>
        </defs>
        {hours.map((h, i) =>
          h.precip > 0 ? <rect key={`p${i}`} x={x(i) - 9} y={H - 10 - (h.precip / 100) * 34} width="18" height={(h.precip / 100) * 34} rx="3" fill="rgba(56,189,248,0.45)" /> : null,
        )}
        <path d={area} fill="url(#tempArea)" />
        <path d={line} fill="none" stroke="url(#tempLine)" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        {pts.map(([px, py], i) => (i % 2 === 0 ? <circle key={i} cx={px} cy={py} r="3.5" fill="#fff" vectorEffect="non-scaling-stroke" /> : null))}
      </Box>
      {/* Napisi in ikone v HTML, da se ne raztegnejo z grafom. */}
      <Box sx={{ display: "grid", gridTemplateColumns: `repeat(${hours.length}, 1fr)`, mx: "-1vmin", mt: "-0.5vmin" }}>
        {hours.map((h, i) => (
          <Box key={i} sx={{ textAlign: "center", opacity: i % 2 === 0 ? 1 : 0 }}>
            <Box sx={{ display: "flex", justifyContent: "center" }}>
              <WeatherGlyph code={h.code} night={!h.isDay} size="3.6vmin" animate={false} />
            </Box>
            <Box sx={{ fontSize: "2.1vmin", fontWeight: 600 }}>{Math.round(h.temp)}°</Box>
            <Box sx={{ fontSize: "1.7vmin", opacity: 0.6 }}>{i === 0 ? nowLabel : fmt(h.time)}</Box>
          </Box>
        ))}
      </Box>
    </Box>
  );
}
