"use client";

import { useEffect, useRef, useState } from "react";
import { Box, Dialog, DialogContent, DialogTitle, IconButton, Typography, useMediaQuery, useTheme } from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import { useI18n } from "../i18n";
import { billingPeriod, toDateString } from "../../lib/billing";
import type { ElectricityErrorCode } from "../../lib/electricity";
import type { ElectricityPeriod, PeriodDay } from "../../lib/electricityHistory";

// Iste barve kot graf interneta (preverjen par za temno ozadje).
const C = { vt: "#d95926", mt: "#3987e5", grid: "rgba(148,163,184,0.14)", axis: "rgba(148,163,184,0.7)", text: "#c3c2b7" };
const H = 240;
const PAD = { top: 24, right: 8, bottom: 26, left: 36 };
const MAX_MONTHS = 24;

type Result = { month: string; data: ElectricityPeriod | null; error: { code: ElectricityErrorCode; detail?: string } | null };

const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

function DailyChart({ days }: { days: PeriodDay[] }) {
  const { t, locale } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const kwh = (n: number) => n.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const max = Math.max(1, ...days.map((d) => (d.vt ?? 0) + (d.mt ?? 0)));
  const step = [1, 2, 5, 10, 20, 50, 100].find((s) => max / s <= 5) ?? 200;
  const yMax = Math.ceil(max / step) * step;
  const plotW = Math.max(100, width - PAD.left - PAD.right);
  const plotH = H - PAD.top - PAD.bottom;
  const slot = plotW / days.length;
  const barW = Math.min(24, Math.max(3, slot - 2));
  const h = (v: number) => (v / yMax) * plotH;
  const base = PAD.top + plotH;
  const bar = (x: number, top: number, height: number, rounded: boolean) => {
    const r = rounded ? Math.min(4, barW / 2, height) : 0;
    return `M${x},${top + height}V${top + r}Q${x},${top} ${x + r},${top}H${x + barW - r}Q${x + barW},${top} ${x + barW},${top + r}V${top + height}Z`;
  };
  const day = hover !== null ? days[hover] : null;

  return (
    <Box>
      <Box sx={{ display: "flex", gap: 2, mb: 1, flexWrap: "wrap" }}>
        {[
          [C.mt, t("billing.history.mt")],
          [C.vt, t("billing.history.vt")],
        ].map(([color, label]) => (
          <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <Box sx={{ width: 10, height: 10, bgcolor: color, borderRadius: 0.5 }} />
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
          </Box>
        ))}
      </Box>
      <Box ref={ref} sx={{ position: "relative" }}>
        <svg
          width={width}
          height={H}
          style={{ display: "block", touchAction: "pan-y" }}
          role="img"
          aria-label={t("billing.history.chartAria")}
          onPointerMove={(e) => {
            const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / slot);
            setHover(i >= 0 && i < days.length ? i : null);
          }}
          onPointerDown={(e) => {
            const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left) / slot);
            setHover(i >= 0 && i < days.length ? i : null);
          }}
          onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
        >
          <text x={4} y={11} fontSize={10} fill={C.axis}>
            kWh
          </text>
          {Array.from({ length: yMax / step + 1 }, (_, i) => i * step).map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={PAD.left + plotW} y1={base - h(v)} y2={base - h(v)} stroke={C.grid} />
              <text x={PAD.left - 6} y={base - h(v) + 4} textAnchor="end" fontSize={11} fill={C.text}>
                {v}
              </text>
            </g>
          ))}
          {hover !== null && <rect x={PAD.left + hover * slot} y={PAD.top} width={slot} height={plotH} fill={C.grid} />}
          {days.map((d, i) => {
            const x = PAD.left + i * slot + (slot - barW) / 2;
            const mt = h(d.mt ?? 0);
            const vt = h(d.vt ?? 0);
            const gap = mt > 0 && vt > 3 ? 2 : 0;
            return (
              <g key={d.day}>
                {mt > 0 && <path d={bar(x, base - mt, mt, vt <= 0)} fill={C.mt} />}
                {vt > 0 && <path d={bar(x, base - mt - vt, vt - gap, true)} fill={C.vt} />}
                {(i === 0 || (i + 1) % 5 === 0) && (
                  <text x={PAD.left + i * slot + slot / 2} y={H - 8} textAnchor="middle" fontSize={11} fill={C.text}>
                    {i + 1}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {day && hover !== null && (
          <Box
            sx={{
              position: "absolute",
              top: 4,
              left: Math.max(0, hover < days.length / 2 ? PAD.left + (hover + 1) * slot + 6 : PAD.left + hover * slot - 166),
              width: 160,
              p: 1,
              borderRadius: 1,
              bgcolor: "rgba(15,23,42,0.95)",
              border: "1px solid rgba(148,163,184,0.25)",
              pointerEvents: "none",
            }}
          >
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {parseDay(day.day).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "long" })}
            </Typography>
            {day.vt === null || day.mt === null ? (
              <Typography variant="caption">{t("billing.history.noDay")}</Typography>
            ) : (
              <>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {kwh(day.vt + day.mt)} kWh
                </Typography>
                <Typography variant="caption" sx={{ display: "block" }}>
                  VT {kwh(day.vt)} · MT {kwh(day.mt)}
                </Typography>
              </>
            )}
          </Box>
        )}
      </Box>
    </Box>
  );
}

function Summary({ data }: { data: ElectricityPeriod }) {
  const { t, locale } = useI18n();
  const num = (n: number, d = 0) => n.toLocaleString(locale, { minimumFractionDigits: d, maximumFractionDigits: d });
  const eur = (n: number) => n.toLocaleString(locale, { style: "currency", currency: "EUR" });
  const { bill } = data;
  return (
    <>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" }, gap: 2, mb: 2 }}>
        {[
          [t("billing.history.used"), `${num(data.totalKwh)} kWh`],
          [t("billing.history.cost"), bill ? `≈ ${eur(bill.total)}` : "–"],
          [t("billing.history.perDay"), `${num(data.totalKwh / data.daysWithData, 1)} kWh`],
          [t("billing.history.peak"), data.peakKw !== null ? `${num(data.peakKw, 1)} kW` : "–"],
        ].map(([label, value]) => (
          <Box key={label}>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
              {label}
            </Typography>
            <Typography sx={{ fontWeight: 700, fontSize: 18 }}>{value}</Typography>
          </Box>
        ))}
      </Box>
      <DailyChart days={data.days} />
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        VT {num(data.vtKwh)} kWh · MT {num(data.mtKwh)} kWh
      </Typography>
      {bill ? (
        <Box sx={{ mt: 2, display: "grid", gridTemplateColumns: "1fr auto", rowGap: 0.5, maxWidth: 360 }}>
          {[
            [t("billing.bill.supply"), bill.supply],
            [t("billing.history.networkEnergy"), bill.networkEnergy],
            [t("billing.history.networkPower"), bill.networkPower],
            [t("billing.bill.contributions"), bill.contributions + bill.excise],
            [t("billing.bill.fees"), bill.fees],
            [t("billing.bill.vat"), bill.vat],
            [t("billing.bill.total"), bill.total],
          ].map(([label, v], i) => (
            <Box key={label} sx={{ display: "contents", "& > *": { fontWeight: i === 6 ? 700 : 400 } }}>
              <Typography variant="body2">{label}</Typography>
              <Typography variant="body2" sx={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>
                {eur(v as number)}
              </Typography>
            </Box>
          ))}
        </Box>
      ) : (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
          {t("billing.history.noBill")}
        </Typography>
      )}
    </>
  );
}

export default function ElectricityHistoryDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const [ago, setAgo] = useState(1); // koliko mesecev nazaj
  const [result, setResult] = useState<Result | null>(null);
  const start = billingPeriod(new Date(), -ago).start;
  const month = toDateString(start).slice(0, 7);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/electricity/period?month=${month}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((r) => !cancelled && setResult({ month, ...r }))
      .catch(() => !cancelled && setResult({ month, data: null, error: { code: "other" } }));
    return () => {
      cancelled = true;
    };
  }, [month]);

  const current = result?.month === month ? result : null;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md" fullScreen={fullScreen}>
      <DialogTitle sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", pr: 1.5, gap: 1 }}>
        {t("billing.history.title")}
        <IconButton onClick={onClose} aria-label={t("common.close")}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ minHeight: 420 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
          <IconButton onClick={() => setAgo(ago + 1)} disabled={ago >= MAX_MONTHS} aria-label={t("billing.history.prev")}>
            <ChevronLeftIcon />
          </IconButton>
          <Typography variant="h6" sx={{ fontWeight: 700, minWidth: 170, textAlign: "center" }}>
            {start.toLocaleDateString(locale, { month: "long", year: "numeric" })}
          </Typography>
          <IconButton onClick={() => setAgo(ago - 1)} disabled={ago <= 1} aria-label={t("billing.history.next")}>
            <ChevronRightIcon />
          </IconButton>
        </Box>
        {!current ? (
          <Typography color="text.secondary">{t("common.loading")}</Typography>
        ) : current.data ? (
          <Summary key={month} data={current.data} />
        ) : (
          <Typography color="text.secondary">
            {t(`billing.err.${current.error?.code ?? "other"}`, { detail: current.error?.detail ?? "" })}
          </Typography>
        )}
      </DialogContent>
    </Dialog>
  );
}
