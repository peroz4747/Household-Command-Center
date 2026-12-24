"use client";

import { useCallback, useEffect, useState } from "react";
import AddIcon from "@mui/icons-material/Add";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { CountdownItem, CustomEvent } from "../../lib/countdown";
import { useI18n } from "../i18n";

type Data = { items: CountdownItem[]; custom: CustomEvent[] };

/** Lokalni datum naprave kot "YYYY-MM-DD". */
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayDiff = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Slovenska števila: 1 dan, 2 dneva, 3–4 dnevi, 5+ dni (tudi 101, 102 …). */
function slDays(n: number): string {
  const m = n % 100;
  if (m === 1) return `${n} dan`;
  if (m === 2) return `${n} dneva`;
  if (m === 3 || m === 4) return `${n} dnevi`;
  return `${n} dni`;
}

export default function Countdown() {
  const { t, lang, locale } = useI18n();
  const [data, setData] = useState<Data | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: "", date: "", time: "", yearly: false, emoji: "" });
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/countdown", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as Data);
    } catch {
      // obdržimo zadnje znano stanje
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(() => void load(), 15 * 60_000);
    return () => clearInterval(id);
  }, [load]);

  // Ura za odštevanje: vsako sekundo, ko je kaj v naslednjih 48 h, sicer vsako minuto.
  const soon = data?.items.some((i) => !i.allDay && new Date(i.at).getTime() - now < 48 * 3_600_000) ?? false;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), soon ? 1000 : 60_000);
    return () => clearInterval(id);
  }, [soon]);

  const days = (n: number) => (lang === "sl" ? slDays(n) : t("countdown.days", { n }));

  function remaining(item: CountdownItem): { big: string; small?: string; hot: boolean } {
    const today = localDay(new Date(now));
    if (item.allDay) {
      const d = dayDiff(today, item.at);
      if (d <= 0) return { big: t("countdown.today"), hot: true };
      if (d === 1) return { big: t("countdown.tomorrow"), hot: true };
      return { big: days(d), hot: d <= 7 };
    }
    const ms = new Date(item.at).getTime() - now;
    if (ms <= 0) return { big: t("countdown.now"), hot: true };
    const h = Math.floor(ms / 3_600_000);
    const m = Math.floor((ms % 3_600_000) / 60_000);
    const s = Math.floor((ms % 60_000) / 1000);
    if (h < 1) return { big: `${m}:${String(s).padStart(2, "0")}`, small: "min", hot: true };
    if (h < 48) return { big: `${h} h ${m} min`, hot: true };
    return { big: days(dayDiff(today, localDay(new Date(item.at)))), hot: false };
  }

  const when = (item: CountdownItem) => {
    const d = item.allDay ? new Date(`${item.at}T12:00:00`) : new Date(item.at);
    const date = d.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "numeric" });
    return item.allDay ? date : `${date}, ${d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}`;
  };

  const add = async () => {
    setError(null);
    const res = await fetch("/api/countdown", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return setError(body.error ?? `HTTP ${res.status}`);
    setForm({ title: "", date: "", time: "", yearly: false, emoji: "" });
    void load();
  };

  const remove = async (id: string) => {
    await fetch(`/api/countdown?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    void load();
  };

  return (
    <>
      <Card sx={{ mb: 2, flexShrink: 0 }}>
        <CardContent sx={{ pb: "16px !important" }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
            <Typography variant="subtitle2" color="secondary">
              {t("countdown.title")}
            </Typography>
            <Tooltip title={t("countdown.manage")}>
              <IconButton size="small" onClick={() => setOpen(true)} aria-label={t("countdown.manage")}>
                <AddIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>

          {!data ? null : data.items.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              {t("countdown.empty")}
            </Typography>
          ) : (
            <Box sx={{ display: "grid", gap: 1 }}>
              {data.items.map((item) => {
                const r = remaining(item);
                return (
                  <Box key={item.id} sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 1.25, borderRadius: 2, bgcolor: "rgba(148,163,184,0.06)" }}>
                    <Box sx={{ fontSize: 26, lineHeight: 1, width: 32, textAlign: "center", flexShrink: 0 }} aria-hidden>
                      {item.emoji}
                    </Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography sx={{ fontWeight: 700 }} noWrap>
                        {item.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" noWrap component="div">
                        {when(item)}
                      </Typography>
                    </Box>
                    <Typography
                      sx={{ fontWeight: 800, fontSize: "1.1rem", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}
                      color={r.hot ? "warning.main" : "text.primary"}
                      suppressHydrationWarning
                    >
                      {r.big}
                    </Typography>
                  </Box>
                );
              })}
            </Box>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>{t("countdown.manage")}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t("countdown.hint")}
          </Typography>
          <Box sx={{ display: "grid", gap: 1.5 }}>
            <Box sx={{ display: "grid", gridTemplateColumns: "64px 1fr", gap: 1 }}>
              <TextField label="Emoji" value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} size="small" slotProps={{ htmlInput: { maxLength: 8 } }} />
              <TextField label={t("countdown.name")} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} size="small" />
            </Box>
            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
              <TextField type="date" label={t("countdown.date")} value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} size="small" slotProps={{ inputLabel: { shrink: true } }} />
              <TextField type="time" label={t("countdown.time")} value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} size="small" slotProps={{ inputLabel: { shrink: true } }} />
            </Box>
            <FormControlLabel control={<Checkbox checked={form.yearly} onChange={(e) => setForm({ ...form, yearly: e.target.checked })} />} label={t("countdown.yearly")} />
            {error && <Alert severity="error">{error}</Alert>}
            <Button variant="contained" onClick={() => void add()} disabled={!form.title.trim() || !form.date}>
              {t("countdown.add")}
            </Button>
          </Box>

          {data?.custom.length ? (
            <Box sx={{ mt: 3, display: "grid", gap: 0.5 }}>
              <Typography variant="subtitle2" color="text.secondary">
                {t("countdown.mine")}
              </Typography>
              {data.custom.map((e) => (
                <Box key={e.id} sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                  <Box sx={{ width: 28, textAlign: "center" }}>{e.emoji ?? (e.yearly ? "🎂" : "📌")}</Box>
                  <Typography sx={{ flex: 1, minWidth: 0 }} noWrap>
                    {e.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                    {e.yearly ? e.date.slice(5).split("-").reverse().join(". ") + "." : e.date.split("-").reverse().join(". ")}
                    {e.time ? ` ${e.time}` : ""}
                  </Typography>
                  <IconButton size="small" onClick={() => void remove(e.id)} aria-label={t("countdown.delete")}>
                    <DeleteOutlineIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>{t("common.close")}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
