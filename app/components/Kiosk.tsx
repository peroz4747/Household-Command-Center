"use client";

// Stenski prikaz / ohranjevalnik zaslona: živo ozadje po delu dneva in vremenu, velika ura z lokom sonca,
// vreme z urno krivuljo in 4-dnevno napovedjo, kartice (koledar, hladilnik, avto, dom) in misel dneva.
// Ponoči (22–6) se zatemni v mirno nočno uro. Velikosti so v vmin, da je ista stran berljiva na tablici in na TV-ju.
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Box, Typography } from "@mui/material";
import EventIcon from "@mui/icons-material/Event";
import ScheduleIcon from "@mui/icons-material/Schedule";
import KitchenOutlinedIcon from "@mui/icons-material/KitchenOutlined";
import DirectionsCarIcon from "@mui/icons-material/DirectionsCar";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LockOpenOutlinedIcon from "@mui/icons-material/LockOpenOutlined";
import { useI18n } from "../i18n";
import type { MessageKey } from "../../lib/i18n";
import type { WeatherWarning } from "../../lib/warnings";
import type { FuelData } from "../../lib/fuel";
import type { CarResponse } from "../../lib/car";
import type { FridgeItem } from "../../lib/fridgeTypes";
import { formatWindow, nextCheapWindow } from "../../lib/cheapPower";
import { CAR_MANUAL } from "../../lib/carManual";
import { quoteFor } from "../../lib/quotes";
import Backdrop, { type Particles, type Phase } from "./kiosk/Backdrop";
import WeatherGlyph, { weatherKind } from "./kiosk/WeatherGlyph";
import { HourlyChart, SunArc, type HourPoint } from "./kiosk/Charts";

const TZ = "Europe/Ljubljana";
const LAT = 46.5547;
const LON = 15.6459;
const NIGHT_FROM = 22;
const NIGHT_TO = 6;
const REFRESH_MS = 10 * 60_000;
const RELOAD_MS = 6 * 3_600_000; // nova različica dashboarda brez ročnega osveževanja
const HOURS = 13; // zdaj + 12 ur

type Weather = { current: { temperature: number; windspeed: number; weathercode: number }; forecast: { date: string; high: number; low: number; weathercode: number }[] };
type CalEvent = { id: string; title: string; start: string; end: string };
type Meteo = {
  current: { apparent_temperature: number; relative_humidity_2m: number; is_day: number };
  hourly: { time: string[]; temperature_2m: number[]; precipitation_probability: (number | null)[]; weather_code: number[]; is_day: number[] };
  daily: { sunrise: string[]; sunset: string[]; daylight_duration: number[] };
};
type Air = { current: { european_aqi: number | null } };
type Server = { online: boolean; cpuTemps: { temp: number }[] | null; pools: { name: string; percent: number }[] };

const subscribe = (cb: () => void) => {
  const id = setInterval(cb, 1000);
  return () => clearInterval(id);
};
const getMinute = () => String(Math.floor(Date.now() / 60_000));
// Open-Meteo vrača lokalne čase brez pasu (timezone=Europe/Ljubljana) - pretvorimo jih v pravi trenutek.
const ljTime = (local: string) => {
  for (const off of ["+01:00", "+02:00"]) {
    const t = Date.parse(`${local}:00${off}`);
    if (new Date(t).toLocaleString("sv-SE", { timeZone: TZ }).slice(0, 16).replace(" ", "T") === local) return t;
  }
  return Date.parse(local);
};

function useJson<T>(url: string, ms = REFRESH_MS): T | null {
  const [data, setData] = useState<T | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(url, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => alive && d && !d.error && setData(d))
        .catch(() => {});
    void load();
    const id = setInterval(load, ms);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [url, ms]);
  return data;
}

const METEO_URL = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&current=apparent_temperature,relative_humidity_2m,is_day&hourly=temperature_2m,precipitation_probability,weather_code,is_day&daily=sunrise,sunset,daylight_duration&past_days=1&forecast_days=2&timezone=Europe%2FLjubljana`;
const AIR_URL = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${LAT}&longitude=${LON}&current=european_aqi&timezone=Europe%2FLjubljana`;

function Glass({ children, sx }: { children: ReactNode; sx?: object }) {
  return (
    <Box
      sx={{
        position: "relative",
        p: "2vmin",
        borderRadius: "2.4vmin",
        // Brez backdrop-filter: zameglitev animiranega ozadja pri vsaki sličici je bila za tablico predraga.
        // Temnejša polprosojna podlaga da skoraj enak videz "stekla".
        background: "linear-gradient(145deg, rgba(30,41,59,0.55), rgba(15,23,42,0.35))",
        border: "1px solid rgba(255,255,255,0.14)",
        boxShadow: "0 1vmin 4vmin rgba(0,0,0,0.25), inset 0 1px 0 rgba(255,255,255,0.12)",
        minWidth: 0,
        overflow: "hidden",
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}

function CardTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "1vmin", mb: "1.2vmin", opacity: 0.7, "& svg": { fontSize: "2.6vmin" } }}>
      {icon}
      <Typography sx={{ fontSize: "1.8vmin", letterSpacing: "0.25em", textTransform: "uppercase", fontWeight: 600 }}>{children}</Typography>
    </Box>
  );
}

/** embedded: kiosk kot ohranjevalnik zaslona nad dashboardom (brez občasnega osveževanja strani). */
export default function Kiosk({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, locale, lang } = useI18n();
  const tr = t as unknown as (key: string, vars?: Record<string, string | number>) => string;
  const minute = useSyncExternalStore(subscribe, getMinute, () => null);
  const now = minute ? new Date(Number(minute) * 60_000) : null;
  const weather = useJson<Weather>("/api/weather");
  const meteo = useJson<Meteo>(METEO_URL, 30 * 60_000);
  const air = useJson<Air>(AIR_URL, 60 * 60_000);
  const warnings = useJson<{ items: WeatherWarning[] }>("/api/weather/warnings");
  const calendar = useJson<{ events: CalEvent[] }>("/api/calendar");
  const fuel = useJson<FuelData>("/api/fuel", 60 * 60_000);
  const car = useJson<CarResponse>("/api/car", 30 * 60_000);
  const fridge = useJson<{ items: FridgeItem[] }>("/api/fridge", 30 * 60_000);
  const server = useJson<Server>("/api/server", 5 * 60_000);
  const internet = useJson<{ online: boolean; latencyMs: number | null }>("/api/internet", 5 * 60_000);
  const climate = useJson<{ roomTemperature: number | null; power: boolean }>("/api/climate", 5 * 60_000);
  const [wakeUntil, setWakeUntil] = useState(0);

  const nowMs = now?.getTime() ?? 0;
  const hour = now ? Number(now.toLocaleString("en-GB", { timeZone: TZ, hour: "numeric", hourCycle: "h23" })) % 24 : 12;
  const night = (hour >= NIGHT_FROM || hour < NIGHT_TO) && nowMs > wakeUntil;

  // Zaslon naj ne ugasne (Wake Lock, kjer ga brskalnik podpira) in samostojna stran se občasno osveži.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const request = () =>
      (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock
        ?.request("screen")
        .then((l) => (lock = l))
        .catch(() => {});
    void request();
    const onVisible = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", onVisible);
    const reload = embedded ? undefined : setTimeout(() => location.reload(), RELOAD_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearTimeout(reload);
      void lock?.release();
    };
  }, [embedded]);

  /* ---------- Izpeljani podatki ---------- */
  const today = now ? now.toLocaleDateString("sv-SE", { timeZone: TZ }) : "";
  const dayIdx = meteo ? meteo.daily.sunrise.findIndex((s) => s.startsWith(today)) : -1;
  const sunrise = dayIdx >= 0 ? ljTime(meteo!.daily.sunrise[dayIdx]) : null;
  const sunset = dayIdx >= 0 ? ljTime(meteo!.daily.sunset[dayIdx]) : null;
  const daylightMin = dayIdx >= 0 ? Math.round(meteo!.daily.daylight_duration[dayIdx] / 60) : null;
  const daylightChange = dayIdx > 0 ? Math.round((meteo!.daily.daylight_duration[dayIdx] - meteo!.daily.daylight_duration[dayIdx - 1]) / 60) : null;

  const phase: Phase = (() => {
    if (!sunrise || !sunset) return hour >= 7 && hour < 17 ? "day" : "night";
    const h = 3_600_000;
    if (nowMs < sunrise - h || nowMs > sunset + h) return "night";
    if (nowMs < sunrise + h) return "dawn";
    if (nowMs > sunset - h) return "dusk";
    return "day";
  })();
  const code = weather?.current.weathercode ?? 0;
  const kind = weatherKind(code);
  const particles: Particles = kind === "snow" ? "snow" : kind === "rain" || kind === "drizzle" || kind === "storm" ? "rain" : phase === "night" ? "stars" : "none";
  const isDay = meteo ? meteo.current.is_day === 1 : phase !== "night";

  const hours: HourPoint[] = (() => {
    if (!meteo) return [];
    const start = meteo.hourly.time.findIndex((x) => ljTime(x) + 3_600_000 > nowMs);
    if (start < 0) return [];
    return meteo.hourly.time.slice(start, start + HOURS).map((x, i) => ({
      time: ljTime(x),
      temp: meteo.hourly.temperature_2m[start + i],
      precip: meteo.hourly.precipitation_probability[start + i] ?? 0,
      code: meteo.hourly.weather_code[start + i],
      isDay: meteo.hourly.is_day[start + i] === 1,
    }));
  })();

  const describe = (c: number) => {
    const key = `weather.code.${c}` as MessageKey;
    return t(key) === key ? t("weather.code.unknown") : t(key);
  };
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: TZ });
  const time = now ? now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", timeZone: TZ }) : "--:--";
  const date = now ? now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: TZ }) : "";

  const upcoming = (calendar?.events ?? []).filter((e) => now && new Date(e.end).getTime() > nowMs && new Date(e.start).getTime() < nowMs + 2 * 86_400_000).slice(0, 3);
  const dayLabel = (iso: string) => {
    const d = new Date(iso);
    const allDay = /^\d{4}-\d{2}-\d{2}$/.test(iso);
    const when = d.toLocaleDateString("sv-SE", { timeZone: TZ }) === today ? t("kiosk.today") : t("kiosk.tomorrow");
    return allDay ? when : `${when} ${clock(d.getTime())}`;
  };
  const daysTo = (iso: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
  const fridgeItems = fridge?.items ?? [];
  const expiring = fridgeItems.filter((x) => x.expiresAt && daysTo(x.expiresAt) <= 3).sort((a, b) => a.expiresAt!.localeCompare(b.expiresAt!));
  const cheap = now ? nextCheapWindow(now) : null;
  const live = car?.live ?? null;
  const fillCost = live?.fuelPercent != null && fuel ? CAR_MANUAL.tankLiters * (1 - live.fuelPercent / 100) * fuel.price : null;
  const cpuTemp = server?.cpuTemps?.length ? Math.max(...server.cpuTemps.map((c) => c.temp)) : null;
  const aqi = air?.current.european_aqi ?? null;
  const aqiInfo = aqi === null ? null : aqi <= 20 ? ["report.aqi.good", "#4ade80"] : aqi <= 40 ? ["report.aqi.fair", "#a3e635"] : aqi <= 60 ? ["report.aqi.moderate", "#facc15"] : aqi <= 80 ? ["report.aqi.poor", "#fb923c"] : ["report.aqi.veryPoor", "#f87171"];
  const quote = today ? quoteFor(today) : null;
  // Zaščita pred zažigom zaslona: vsebina se vsakih nekaj minut premakne za drobec.
  const shift = minute ? Number(minute) % 6 : 0;
  const drift = { transform: `translate(${(shift % 3) - 1}vmin, ${Math.floor(shift / 3) * 0.8 - 0.4}vmin)`, transition: "transform 4s ease" };
  const warnKind = (e: string) => (/thunder/i.test(e) ? "storm" : /wind/i.test(e) ? "wind" : /snow/i.test(e) ? "snow" : /rain/i.test(e) ? "rain" : /ice/i.test(e) ? "ice" : /flood/i.test(e) ? "flood" : "other");

  /* ---------- Noč: mirna ura ---------- */
  if (night) {
    return (
      <Box onClick={() => setWakeUntil(Date.now() + 2 * 60_000)} sx={{ position: "relative", height: embedded ? "100dvh" : undefined, minHeight: "100dvh", overflow: "hidden", color: "rgba(203,213,225,0.6)", cursor: "pointer" }}>
        <Backdrop phase="night" particles="stars" dim />
        <Box sx={{ position: "relative", height: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", ...drift }}>
          <Typography suppressHydrationWarning sx={{ fontSize: "26vmin", fontWeight: 100, lineHeight: 0.9, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>
            {time}
          </Typography>
          <Typography suppressHydrationWarning sx={{ fontSize: "3.6vmin", mt: "2vmin", opacity: 0.7, "&::first-letter": { textTransform: "uppercase" } }}>
            {date}
          </Typography>
          {weather && (
            <Box sx={{ display: "flex", alignItems: "center", gap: "2vmin", mt: "3vmin", opacity: 0.8 }}>
              <WeatherGlyph code={weather.current.weathercode} night size="7vmin" animate={false} />
              <Typography sx={{ fontSize: "5vmin", fontWeight: 200 }}>{Math.round(weather.current.temperature)}°</Typography>
              {weather.forecast[1] && (
                <Typography sx={{ fontSize: "2.6vmin", opacity: 0.7, ml: "2vmin" }}>
                  {t("kiosk.tomorrow")}: {Math.round(weather.forecast[1].low)}° / {Math.round(weather.forecast[1].high)}° · {describe(weather.forecast[1].weathercode)}
                </Typography>
              )}
            </Box>
          )}
        </Box>
      </Box>
    );
  }

  /* ---------- Dan ---------- */
  return (
    <Box
      sx={{
        position: "relative",
        height: embedded ? "100dvh" : undefined,
        minHeight: "100dvh",
        overflow: "hidden",
        color: "#f1f5f9",
        "@keyframes kioskIn": { from: { opacity: 0, transform: "translateY(2vmin)" }, to: { opacity: 1, transform: "none" } },
        "@keyframes kioskColon": { "0%, 100%": { opacity: 1 }, "50%": { opacity: 0.35 } },
      }}
    >
      <Backdrop phase={phase} particles={particles} />
      <Box
        sx={{
          position: "relative",
          height: "100dvh",
          p: "3.5vmin",
          display: "grid",
          gap: "2vmin",
          gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
          // Pokončno: ura | vreme v prvi vrsti, nato urna krivulja, 4 dni, kartice 2 × 2 in misel.
          gridTemplateRows: "auto auto auto minmax(0, 1fr) auto",
          gridTemplateAreas:
            '"clock clock clock clock clock clock clock weather weather weather weather weather" ' +
            ["hourly", "days", "cards", "quote"].map((a) => `"${Array(12).fill(a).join(" ")}"`).join(" "),
          "--chartH": "10vmin",
          "@media (orientation: portrait)": {
            "& .kiosk-clock": { fontSize: "15vmin" },
            "& .kiosk-sun": { display: "none" },
            "& .kiosk-wglyph": { width: "11vmin", height: "11vmin" },
            "& .kiosk-temp": { fontSize: "10vmin" },
          },
          "@media (orientation: landscape)": {
            "--chartH": "17vmin",
            gridTemplateRows: "auto minmax(0, 1fr) auto auto",
            gridTemplateAreas:
              '"clock clock clock clock clock clock clock weather weather weather weather weather" "hourly hourly hourly hourly hourly hourly hourly days days days days days" "cards cards cards cards cards cards cards cards cards cards cards cards" "quote quote quote quote quote quote quote quote quote quote quote quote"',
          },
          "& > *": { animation: "kioskIn 1.2s cubic-bezier(0.2, 0, 0, 1) both" },
          "& > *:nth-of-type(2)": { animationDelay: "0.1s" },
          "& > *:nth-of-type(3)": { animationDelay: "0.2s" },
          "& > *:nth-of-type(4)": { animationDelay: "0.3s" },
          "& > *:nth-of-type(5)": { animationDelay: "0.4s" },
          ...drift,
        }}
      >
        {/* Ura, datum, sonce */}
        <Box sx={{ gridArea: "clock", display: "flex", gap: "3vmin", alignItems: "flex-end", minWidth: 0 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              suppressHydrationWarning
              className="kiosk-clock"
              sx={{
                fontSize: "19vmin",
                fontWeight: 200,
                lineHeight: 0.85,
                letterSpacing: "-0.04em",
                fontVariantNumeric: "tabular-nums",
                background: "linear-gradient(180deg, #ffffff 30%, rgba(255,255,255,0.55) 100%)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
                textShadow: "0 0 6vmin rgba(255,255,255,0.12)",
              }}
            >
              {time.split(":")[0]}
              <Box component="span" sx={{ animation: "kioskColon 2s ease-in-out infinite", WebkitTextFillColor: "rgba(255,255,255,0.7)" }}>
                :
              </Box>
              {time.split(":")[1]}
            </Typography>
            <Typography suppressHydrationWarning sx={{ fontSize: "3.6vmin", mt: "1.5vmin", fontWeight: 300, opacity: 0.9, "&::first-letter": { textTransform: "uppercase" } }}>
              {date}
            </Typography>
          </Box>
          {sunrise && sunset && (
            <Box className="kiosk-sun" sx={{ width: "22vmin", flexShrink: 0, pb: "0.5vmin" }}>
              <SunArc sunrise={sunrise} sunset={sunset} now={nowMs} />
              <Box sx={{ display: "flex", justifyContent: "space-between", fontSize: "1.9vmin", opacity: 0.8, mt: "0.5vmin" }}>
                <span>↑ {clock(sunrise)}</span>
                <span>↓ {clock(sunset)}</span>
              </Box>
              {daylightMin !== null && (
                <Typography sx={{ fontSize: "1.7vmin", opacity: 0.6, textAlign: "center", mt: "0.3vmin" }}>
                  {t("report.daylight", { h: Math.floor(daylightMin / 60), m: daylightMin % 60 })}
                  {daylightChange ? ` (${daylightChange > 0 ? "+" : "−"}${Math.abs(daylightChange)} min)` : ""}
                </Typography>
              )}
            </Box>
          )}
        </Box>

        {/* Trenutno vreme */}
        <Box sx={{ gridArea: "weather", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "2.5vmin", minWidth: 0 }}>
          {weather && (
            <>
              <Box className="kiosk-wglyph" sx={{ width: "17vmin", height: "17vmin", flexShrink: 0, "& svg": { width: "100% !important", height: "100% !important" } }}>
                <WeatherGlyph code={code} night={!isDay} size="100%" />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography className="kiosk-temp" sx={{ fontSize: "13vmin", fontWeight: 200, lineHeight: 0.9, letterSpacing: "-0.03em" }}>
                  {Math.round(weather.current.temperature)}°
                </Typography>
                <Typography sx={{ fontSize: "2.6vmin", fontWeight: 500, mt: "0.6vmin" }}>{describe(code)}</Typography>
                <Typography sx={{ fontSize: "2vmin", opacity: 0.75 }}>
                  {[
                    meteo && tr("kiosk.feels", { n: Math.round(meteo.current.apparent_temperature) }),
                    t("weather.wind", { n: Math.round(weather.current.windspeed) }),
                    meteo && tr("kiosk.humidity", { n: Math.round(meteo.current.relative_humidity_2m) }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </Typography>
                <Box sx={{ display: "flex", gap: "1vmin", mt: "1vmin", flexWrap: "wrap" }}>
                  {aqiInfo && (
                    <Box sx={{ fontSize: "1.8vmin", px: "1.2vmin", py: "0.3vmin", borderRadius: "99px", border: `1px solid ${aqiInfo[1]}`, color: aqiInfo[1] }}>
                      {tr("kiosk.air")}: {tr(aqiInfo[0])}
                    </Box>
                  )}
                  {(warnings?.items ?? []).slice(0, 2).map((w) => (
                    <Box key={w.id} sx={{ display: "flex", alignItems: "center", gap: "0.6vmin", fontSize: "1.8vmin", px: "1.2vmin", py: "0.3vmin", borderRadius: "99px", bgcolor: w.severity === "Moderate" ? "rgba(234,179,8,0.25)" : "rgba(239,68,68,0.3)", border: `1px solid ${w.severity === "Moderate" ? "#eab308" : "#ef4444"}` }}>
                      <WarningAmberIcon sx={{ fontSize: "2vmin" }} />
                      {tr(`warnings.kind.${warnKind(w.event)}`)} · {tr(`warnings.level.${w.severity}`)}
                    </Box>
                  ))}
                </Box>
              </Box>
            </>
          )}
        </Box>

        {/* Urna napoved */}
        <Glass sx={{ gridArea: "hourly" }}>
          <CardTitle icon={<ScheduleIcon />}>{tr("kiosk.next12")}</CardTitle>
          <HourlyChart hours={hours} locale={locale} nowLabel={tr("kiosk.now")} />
        </Glass>

        {/* 4 dni */}
        <Glass sx={{ gridArea: "days", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "0.8vmin" }}>
          {(weather?.forecast ?? []).slice(0, 4).map((d, i) => {
            const all = (weather?.forecast ?? []).slice(0, 4);
            const lo = Math.min(...all.map((x) => x.low));
            const hi = Math.max(...all.map((x) => x.high));
            const span = Math.max(1, hi - lo);
            return (
              <Box key={d.date} sx={{ display: "grid", gridTemplateColumns: "9vmin 5vmin 4vmin 1fr 4vmin", alignItems: "center", gap: "1vmin" }}>
                <Typography sx={{ fontSize: "2.2vmin", fontWeight: i === 0 ? 700 : 400, "&::first-letter": { textTransform: "uppercase" } }}>
                  {i === 0 ? t("kiosk.today") : new Date(`${d.date}T12:00:00`).toLocaleDateString(locale, { weekday: "short" })}
                </Typography>
                <WeatherGlyph code={d.weathercode} size="4.6vmin" animate={false} />
                <Typography sx={{ fontSize: "2.1vmin", opacity: 0.65, textAlign: "right" }}>{Math.round(d.low)}°</Typography>
                <Box sx={{ position: "relative", height: "0.8vmin", borderRadius: "99px", bgcolor: "rgba(255,255,255,0.12)" }}>
                  <Box sx={{ position: "absolute", top: 0, bottom: 0, borderRadius: "99px", left: `${((d.low - lo) / span) * 100}%`, right: `${100 - ((d.high - lo) / span) * 100}%`, background: "linear-gradient(90deg, #7dd3fc, #fcd34d)" }} />
                </Box>
                <Typography sx={{ fontSize: "2.1vmin", fontWeight: 600 }}>{Math.round(d.high)}°</Typography>
              </Box>
            );
          })}
        </Glass>

        {/* Kartice */}
        <Box sx={{ gridArea: "cards", display: "grid", gap: "2vmin", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))" }, "@media (orientation: landscape)": { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }, minHeight: 0 }}>
          <Glass>
            <CardTitle icon={<EventIcon />}>{t("kiosk.events")}</CardTitle>
            {upcoming.length === 0 && <Typography sx={{ fontSize: "2.4vmin", opacity: 0.7 }}>{t("kiosk.noEvents")}</Typography>}
            {upcoming.map((e) => (
              <Box key={e.id} sx={{ display: "flex", gap: "1.2vmin", mb: "1vmin", alignItems: "stretch" }}>
                <Box sx={{ width: "0.5vmin", borderRadius: "99px", background: "linear-gradient(#60a5fa, #a78bfa)" }} />
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap sx={{ fontSize: "2.3vmin", fontWeight: 600 }}>
                    {e.title}
                  </Typography>
                  <Typography sx={{ fontSize: "1.8vmin", opacity: 0.7 }}>{dayLabel(e.start)}</Typography>
                </Box>
              </Box>
            ))}
          </Glass>

          <Glass>
            <CardTitle icon={<KitchenOutlinedIcon />}>{tr("fridge.open")}</CardTitle>
            {fridgeItems.length === 0 ? (
              <Typography sx={{ fontSize: "2.2vmin", opacity: 0.7 }}>{tr("kiosk.fridgeEmpty")}</Typography>
            ) : expiring.length === 0 ? (
              <>
                <Typography sx={{ fontSize: "4vmin", fontWeight: 300, lineHeight: 1 }}>{fridgeItems.length}</Typography>
                <Typography sx={{ fontSize: "1.9vmin", opacity: 0.7 }}>{tr("kiosk.fridgeOk")}</Typography>
              </>
            ) : (
              expiring.slice(0, 3).map((x) => {
                const d = daysTo(x.expiresAt!);
                return (
                  <Box key={x.id} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1vmin", mb: "0.8vmin" }}>
                    <Typography noWrap sx={{ fontSize: "2.2vmin", fontWeight: 500 }}>
                      {x.name}
                    </Typography>
                    <Box sx={{ fontSize: "1.7vmin", px: "1vmin", borderRadius: "99px", flexShrink: 0, bgcolor: d < 0 ? "rgba(239,68,68,0.35)" : "rgba(245,158,11,0.3)" }}>
                      {d < 0 ? tr("kiosk.expired") : d === 0 ? tr("kiosk.today") : tr("kiosk.inDays", { n: d })}
                    </Box>
                  </Box>
                );
              })
            )}
          </Glass>

          <Glass>
            <CardTitle icon={<DirectionsCarIcon />}>{CAR_MANUAL.model}</CardTitle>
            {live?.renderUrl && (
              <Box component="img" src={live.renderUrl} alt="" sx={{ position: "absolute", right: "-3vmin", bottom: "-2vmin", width: "50%", opacity: 0.85, pointerEvents: "none", filter: "drop-shadow(0 1vmin 1.5vmin rgba(0,0,0,0.5))" }} />
            )}
            <Box sx={{ position: "relative" }}>
              {live?.fuelPercent != null && (
                <>
                  <Typography sx={{ fontSize: "4vmin", fontWeight: 300, lineHeight: 1 }}>
                    {live.fuelPercent}
                    <Box component="span" sx={{ fontSize: "2vmin", opacity: 0.7 }}>
                      {" "}
                      %
                    </Box>
                  </Typography>
                  <Box sx={{ width: "45%", height: "0.7vmin", borderRadius: "99px", bgcolor: "rgba(255,255,255,0.15)", mt: "0.8vmin" }}>
                    <Box sx={{ width: `${live.fuelPercent}%`, height: "100%", borderRadius: "99px", background: live.fuelPercent < 20 ? "#f87171" : "linear-gradient(90deg, #22c55e, #a3e635)" }} />
                  </Box>
                  <Typography sx={{ fontSize: "1.8vmin", opacity: 0.75, mt: "0.8vmin" }}>{live.rangeKm != null ? tr("kiosk.range", { km: live.rangeKm }) : ""}</Typography>
                </>
              )}
              {fillCost !== null && fuel && (
                <Typography sx={{ fontSize: "1.8vmin", opacity: 0.75 }}>
                  {tr("kiosk.fill", { cost: fillCost.toLocaleString(locale, { maximumFractionDigits: 0 }), price: fuel.price.toLocaleString(locale, { minimumFractionDigits: 3 }) })}
                </Typography>
              )}
              {live?.locked != null && (
                <Box sx={{ display: "flex", alignItems: "center", gap: "0.6vmin", mt: "0.8vmin", fontSize: "1.8vmin", color: live.locked ? "rgba(255,255,255,0.75)" : "#fbbf24", "& svg": { fontSize: "2.2vmin" } }}>
                  {live.locked ? <LockOutlinedIcon /> : <LockOpenOutlinedIcon />}
                  {tr(live.locked ? "report.carLocked" : "kiosk.unlocked")}
                </Box>
              )}
            </Box>
          </Glass>

          <Glass>
            <CardTitle icon={<HomeOutlinedIcon />}>{tr("kiosk.home")}</CardTitle>
            {[
              climate?.roomTemperature != null && {
                ok: true,
                neutral: true,
                label: "🏠",
                value: `${tr("room.livingRoom")} ${climate.roomTemperature.toLocaleString(locale, { maximumFractionDigits: 1 })}°${climate.power ? ` · ${tr("kiosk.acOn")}` : ""}`,
              },
              server && {
                ok: server.online,
                label: tr("kiosk.server"),
                value: server.online ? [cpuTemp !== null ? `${Math.round(cpuTemp)} °C` : null, server.pools[0] ? `${server.pools[0].name} ${Math.round(server.pools[0].percent)} %` : null].filter(Boolean).join(" · ") : tr("kiosk.offline"),
              },
              internet && { ok: internet.online, label: "Internet", value: internet.online ? `${internet.latencyMs ?? "–"} ms` : tr("kiosk.offline") },
              cheap && {
                ok: cheap.active,
                neutral: !cheap.active,
                label: "⚡",
                value: cheap.active ? (cheap.window.to - cheap.window.from >= 24 ? t("kiosk.allDay") : `${t("kiosk.cheapNow")} ${formatWindow(cheap.window).split("–")[1] ? `→ ${formatWindow(cheap.window).split("–")[1]}` : ""}`) : `${t("kiosk.cheapNext")} ${formatWindow(cheap.window)}`,
              },
            ]
              .filter((r): r is { ok: boolean; neutral?: boolean; label: string; value: string } => Boolean(r))
              .map((r) => (
                <Box key={r.label} sx={{ display: "flex", alignItems: "center", gap: "1vmin", mb: "0.9vmin", minWidth: 0 }}>
                  <Box sx={{ width: "1.2vmin", height: "1.2vmin", borderRadius: "50%", flexShrink: 0, bgcolor: r.neutral ? "#94a3b8" : r.ok ? "#4ade80" : "#f87171", boxShadow: r.neutral ? "none" : `0 0 1.2vmin ${r.ok ? "#4ade80" : "#f87171"}` }} />
                  <Typography sx={{ fontSize: "2vmin", fontWeight: 600, flexShrink: 0 }}>{r.label}</Typography>
                  <Typography sx={{ fontSize: "1.9vmin", opacity: 0.75, lineHeight: 1.25, minWidth: 0 }}>
                    {r.value}
                  </Typography>
                </Box>
              ))}
          </Glass>
        </Box>

        {/* Misel dneva */}
        {quote && (
          <Box sx={{ gridArea: "quote", textAlign: "center", px: "6vmin" }}>
            <Typography sx={{ fontSize: "2.3vmin", fontStyle: "italic", fontWeight: 300, opacity: 0.85 }}>„{quote[lang]}“</Typography>
            <Typography sx={{ fontSize: "1.7vmin", opacity: 0.55, mt: "0.3vmin", letterSpacing: "0.1em" }}>— {quote.author[lang]}</Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
