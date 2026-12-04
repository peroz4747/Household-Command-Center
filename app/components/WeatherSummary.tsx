"use client";

import WeatherWarnings from "./WeatherWarnings";
import { useEffect, useState } from "react";
import { Box, Button, Card, CardContent, CircularProgress, Typography, Divider } from "@mui/material";
import RadarIcon from "@mui/icons-material/Radar";
import RadarDialog from "./RadarDialog";
import WbSunnyIcon from "@mui/icons-material/WbSunny";
import CloudIcon from "@mui/icons-material/Cloud";
import AcUnitIcon from "@mui/icons-material/AcUnit";
import FlashOnIcon from "@mui/icons-material/FlashOn";
import { useI18n } from "../i18n";
import type { MessageKey } from "../../lib/i18n";

interface ForecastItem {
  date: string;
  high: number;
  low: number;
  weathercode: number;
}

interface WeatherPayload {
  current: {
    temperature: number;
    windspeed: number;
    weathercode: number;
    description: string;
  };
  forecast: ForecastItem[];
}

const getWeatherIcon = (weathercode: number) => {
  if (weathercode === 0) return <WbSunnyIcon sx={{ fontSize: 48, color: "#facc15" }} />;
  if (weathercode === 1 || weathercode === 2) return <CloudIcon sx={{ fontSize: 48, color: "#94a3b8" }} />;
  if (weathercode === 3) return <CloudIcon sx={{ fontSize: 48, color: "#64748b" }} />;
  if (weathercode === 45 || weathercode === 48) return <CloudIcon sx={{ fontSize: 48, color: "#cbd5e1" }} />;
  if (weathercode >= 51 && weathercode <= 67) return <CloudIcon sx={{ fontSize: 48, color: "#0ea5e9" }} />;
  if (weathercode >= 71 && weathercode <= 86) return <AcUnitIcon sx={{ fontSize: 48, color: "#06b6d4" }} />;
  if (weathercode >= 80 && weathercode <= 82) return <CloudIcon sx={{ fontSize: 48, color: "#3b82f6" }} />;
  if (weathercode >= 85 && weathercode <= 86) return <AcUnitIcon sx={{ fontSize: 48, color: "#1e40af" }} />;
  if (weathercode >= 95 && weathercode <= 99) return <FlashOnIcon sx={{ fontSize: 48, color: "#f59e0b" }} />;
  return <CloudIcon sx={{ fontSize: 48, color: "#94a3b8" }} />;
};

export default function WeatherSummary() {
  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [radarOpen, setRadarOpen] = useState(false);
  const { t, locale } = useI18n();
  const describe = (code: number) => {
    const key = `weather.code.${code}` as MessageKey;
    const text = t(key);
    return text === key ? t("weather.code.unknown") : text;
  };

  // Notranja temperatura: senzor klime v dnevni sobi (MELCloud), osvežimo vsakih 5 minut.
  const [indoor, setIndoor] = useState<number | null>(null);
  useEffect(() => {
    const load = () =>
      fetch("/api/climate", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setIndoor(d && !d.error && typeof d.roomTemperature === "number" ? d.roomTemperature : null))
        .catch(() => {});
    void load();
    const id = setInterval(load, 5 * 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let mounted = true;

    fetch("/api/weather")
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return;
        if (data.error) {
          setError("load");
        } else {
          setWeather(data);
        }
      })
      .catch(() => setError("load"))
      .finally(() => mounted && setLoading(false));

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <Card sx={{ minHeight: 205, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
      <CardContent>
        <WeatherWarnings />
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Box>
            <Typography variant="subtitle2" color="secondary">
              {t("weather.overline")}
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mt: 1 }}>
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                Maribor
              </Typography>
              <Button size="small" variant="outlined" color="secondary" startIcon={<RadarIcon />} onClick={() => setRadarOpen(true)}>
                {t("radar.open")}
              </Button>
            </Box>
          </Box>
          {loading ? <CircularProgress size={32} color="inherit" /> : weather ? getWeatherIcon(weather.current.weathercode) : null}
        </Box>
        {radarOpen && <RadarDialog open onClose={() => setRadarOpen(false)} />}

        {error ? (
          <Typography color="error" sx={{ mt: 3 }}>
            {t("weather.loadError")}
          </Typography>
        ) : (
          <>
            <Box sx={{ display: "flex", alignItems: "flex-end", gap: 3, mt: 2 }}>
              <Typography variant="h2" sx={{ fontWeight: 700 }}>
                {weather ? `${Math.round(weather.current.temperature)}°` : "—"}
              </Typography>
              {indoor !== null && (
                <Box sx={{ pl: 3, pb: 0.75, borderLeft: "1px solid rgba(148,163,184,0.25)" }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.2 }}>
                    🏠 {t("weather.indoor")} · {t("room.livingRoom")}
                  </Typography>
                  <Typography sx={{ fontSize: 30, fontWeight: 600, lineHeight: 1.15 }}>
                    {indoor.toLocaleString(locale, { maximumFractionDigits: 1 })}°
                  </Typography>
                </Box>
              )}
            </Box>
            <Typography color="text.secondary" sx={{ mt: 1, fontSize: 14 }}>
              {weather
                ? `${describe(weather.current.weathercode)} • ${t("weather.wind", { n: Math.round(weather.current.windspeed) })}`
                : ""}
            </Typography>
          </>
        )}
      </CardContent>
      <Box sx={{ px: 3, pb: 3 }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1, gap: 1 }}>
          {(weather?.forecast ?? []).slice(0, 4).map((item) => (
            <Box key={item.date} sx={{ textAlign: "center", flex: 1 }}>
              <Typography variant="subtitle2" color="text.secondary" sx={{ fontSize: 12 }}>
                {new Date(item.date).toLocaleDateString(locale, { weekday: "short" })}
              </Typography>
              <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
                {getWeatherIcon(item.weathercode)}
              </Box>
              <Typography sx={{ fontWeight: 700, fontSize: 13, mt: 1 }}>
                {Math.round(item.high)}° / {Math.round(item.low)}°
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
    </Card>
  );
}
