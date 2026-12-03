"use client";

// Hladilnik nad tedenskim jedilnikom: tri gumbi (Hladilnik, Predlogi obrokov, +).
// "+" odpre kamero: bar kodo prebere sproti (BarcodeDetector, Chrome na Androidu), fotografija gre v prepoznavo (Claude),
// v najslabšem primeru se izdelek vpiše ročno. Kamera potrebuje HTTPS (https://dashboard.home).
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import KitchenOutlinedIcon from "@mui/icons-material/KitchenOutlined";
import RestaurantMenuIcon from "@mui/icons-material/RestaurantMenu";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlined";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import RefreshIcon from "@mui/icons-material/Refresh";
import QrCodeScannerIcon from "@mui/icons-material/QrCodeScanner";
import { useI18n } from "../i18n";
import type { FridgeCandidate, FridgeItem, MealSuggestion } from "../../lib/fridgeTypes";

type Props = { onPlanMeal: (offsetDays: 0 | 1, title: string) => void };

// BarcodeDetector ni v vseh tipih brskalnika.
type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats: string[] }) => Detector;
  }
}

const DAY = 86_400_000;
const todayIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Ljubljana" });
const addDays = (n: number) => new Date(Date.now() + n * DAY).toLocaleDateString("sv-SE", { timeZone: "Europe/Ljubljana" });
const daysLeft = (iso: string) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${todayIso()}T12:00:00Z`)) / DAY);

function expiryColor(iso: string | null | undefined): "default" | "error" | "warning" | "success" {
  if (!iso) return "default";
  const d = daysLeft(iso);
  return d < 0 ? "error" : d <= 2 ? "warning" : "success";
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data?.error ?? String(res.status)), { code: data?.error as string | undefined });
  return data as T;
}

/* ---------------- Glavna vrstica z gumbi ---------------- */

export default function Fridge({ onPlanMeal }: Props) {
  const { t } = useI18n();
  const [items, setItems] = useState<FridgeItem[]>([]);
  const [ai, setAi] = useState(false);
  const [open, setOpen] = useState<"fridge" | "suggest" | "add" | null>(null);

  const reload = useCallback(() => {
    json<{ items: FridgeItem[]; ai: boolean }>("/api/fridge")
      .then((d) => {
        setItems(d.items);
        setAi(d.ai);
      })
      .catch(() => {});
  }, []);
  useEffect(reload, [reload]);

  const expiring = items.filter((x) => x.expiresAt && daysLeft(x.expiresAt) <= 2).length;

  return (
    <>
      <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 2.5 }}>
        <Badge badgeContent={expiring} color="warning" overlap="rectangular">
          <Button variant="outlined" startIcon={<KitchenOutlinedIcon />} onClick={() => setOpen("fridge")}>
            {t("fridge.open")} {items.length ? `(${items.length})` : ""}
          </Button>
        </Badge>
        <Button variant="outlined" startIcon={<RestaurantMenuIcon />} onClick={() => setOpen("suggest")} disabled={!items.length}>
          {t("fridge.suggest")}
        </Button>
        <Button variant="contained" color="secondary" startIcon={<AddIcon />} onClick={() => setOpen("add")} aria-label={t("fridge.add")}>
          {t("fridge.add")}
        </Button>
      </Box>

      {open === "fridge" && <FridgeDialog items={items} onClose={() => setOpen(null)} onChanged={reload} onAdd={() => setOpen("add")} />}
      {open === "suggest" && <SuggestDialog ai={ai} items={items} onClose={() => setOpen(null)} onPlanMeal={onPlanMeal} />}
      {open === "add" && (
        <AddDialog
          ai={ai}
          onClose={() => {
            setOpen(null);
            reload();
          }}
          onAdded={reload}
        />
      )}
    </>
  );
}

/* ---------------- Hladilnik: seznam z roki ---------------- */

function FridgeDialog({ items, onClose, onChanged, onAdd }: { items: FridgeItem[]; onClose: () => void; onChanged: () => void; onAdd: () => void }) {
  const { t, locale } = useI18n();
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));
  const sorted = [...items].sort((a, b) => (a.expiresAt ?? "9999").localeCompare(b.expiresAt ?? "9999"));

  const remove = async (id: string) => {
    await json("/api/fridge", { method: "DELETE", body: JSON.stringify({ id }) }).catch(() => {});
    onChanged();
  };
  const setExpiry = async (id: string, expiresAt: string) => {
    await json("/api/fridge", { method: "PATCH", body: JSON.stringify({ id, expiresAt: expiresAt || null }) }).catch(() => {});
    onChanged();
  };
  const label = (iso: string) => {
    const d = daysLeft(iso);
    if (d < 0) return t("fridge.expired", { n: -d });
    if (d === 0) return t("fridge.today");
    if (d === 1) return t("fridge.tomorrow");
    return t("fridge.inDays", { n: d });
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen} scroll="paper">
      <DialogTitle sx={{ pr: 6 }}>
        {t("fridge.title")}
        <IconButton aria-label="close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {sorted.length === 0 && <Typography color="text.secondary">{t("fridge.empty")}</Typography>}
        <Stack spacing={1}>
          {sorted.map((x) => (
            <Box key={x.id} sx={{ display: "flex", alignItems: "center", gap: 1.5, p: 1, borderRadius: 2, bgcolor: "rgba(148,163,184,0.06)" }}>
              {x.imageUrl ? (
                <Box component="img" src={x.imageUrl} alt="" sx={{ width: 40, height: 40, objectFit: "contain", borderRadius: 1, bgcolor: "#fff", flexShrink: 0 }} />
              ) : (
                <Box sx={{ width: 40, height: 40, display: "grid", placeItems: "center", fontSize: 22, flexShrink: 0 }}>🧊</Box>
              )}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography noWrap sx={{ fontWeight: 600 }}>
                  {x.name}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap component="div">
                  {[x.brand, x.quantity, t("fridge.added", { date: new Date(x.addedAt).toLocaleDateString(locale, { day: "numeric", month: "numeric" }) })]
                    .filter(Boolean)
                    .join(" · ")}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 0.5 }}>
                {x.expiresAt && (
                  <Chip
                    size="small"
                    color={expiryColor(x.expiresAt)}
                    variant={daysLeft(x.expiresAt) <= 2 ? "filled" : "outlined"}
                    label={`${label(x.expiresAt)}${x.expiryEstimated ? " ~" : ""}`}
                    title={x.expiryEstimated ? t("fridge.estimated") : undefined}
                  />
                )}
                <TextField
                  type="date"
                  size="small"
                  variant="standard"
                  value={x.expiresAt ?? ""}
                  onChange={(e) => void setExpiry(x.id, e.target.value)}
                  slotProps={{ htmlInput: { "aria-label": t("fridge.expiry"), style: { fontSize: 12, padding: 0 } } }}
                  sx={{ width: 120 }}
                />
              </Box>
              <IconButton aria-label={t("fridge.used")} title={t("fridge.used")} onClick={() => void remove(x.id)}>
                <DeleteOutlineIcon />
              </IconButton>
            </Box>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button startIcon={<AddIcon />} onClick={onAdd}>
          {t("fridge.add")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/* ---------------- Predlogi obrokov ---------------- */

function SuggestDialog({ ai, items, onClose, onPlanMeal }: { ai: boolean; items: FridgeItem[]; onClose: () => void; onPlanMeal: Props["onPlanMeal"] }) {
  const { t } = useI18n();
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [meals, setMeals] = useState<MealSuggestion[] | null>(null);
  const [error, setError] = useState<string | null>(ai ? null : "no_key");
  const [planned, setPlanned] = useState<Record<string, string>>({});

  const load = useCallback(() => {
    setMeals(null);
    setError(null);
    json<{ meals: MealSuggestion[] }>("/api/fridge/suggest", { method: "POST" })
      .then((d) => setMeals(d.meals))
      .catch((e: { code?: string }) => setError(e.code ?? "failed"));
  }, []);
  useEffect(() => {
    if (!ai) return;
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [ai, load]);

  const expiringNames = new Set(items.filter((x) => x.expiresAt && daysLeft(x.expiresAt) <= 3).map((x) => x.name.toLowerCase()));

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen} scroll="paper">
      <DialogTitle sx={{ pr: 10 }}>
        {t("fridge.suggestTitle")}
        <Box sx={{ position: "absolute", right: 8, top: 8 }}>
          {ai && (
            <IconButton aria-label={t("fridge.refresh")} onClick={load} disabled={!meals && !error}>
              <RefreshIcon />
            </IconButton>
          )}
          <IconButton aria-label="close" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity={error === "no_key" ? "info" : "error"}>{t(error === "no_key" ? "fridge.noKey" : error === "bad_key" ? "fridge.badKey" : "fridge.aiError")}</Alert>}
        {!error && !meals && (
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, py: 5 }}>
            <CircularProgress />
            <Typography color="text.secondary">{t("fridge.thinking")}</Typography>
          </Box>
        )}
        {meals?.length === 0 && <Typography color="text.secondary">{t("fridge.noSuggestions")}</Typography>}
        <Stack spacing={1.5}>
          {meals?.map((m) => (
            <Box key={m.title} sx={{ p: 1.5, borderRadius: 2, bgcolor: "rgba(148,163,184,0.06)", border: m.usesExpiring ? "1px solid rgba(245,158,11,0.5)" : "1px solid transparent" }}>
              <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
                <Typography sx={{ fontWeight: 700, flex: 1 }}>{m.title}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                  ⏱ {m.minutes} min
                </Typography>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {m.description}
              </Typography>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5, mt: 1 }}>
                {m.uses.map((u) => (
                  <Chip key={u} size="small" label={u} color={expiringNames.has(u.toLowerCase()) ? "warning" : "default"} variant="outlined" />
                ))}
              </Box>
              {m.missing.length > 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 0.75 }}>
                  🛒 {t("fridge.missing", { list: m.missing.join(", ") })}
                </Typography>
              )}
              <Box sx={{ display: "flex", gap: 1, mt: 1, alignItems: "center" }}>
                {planned[m.title] ? (
                  <Typography variant="caption" color="secondary.main">
                    ✓ {planned[m.title]}
                  </Typography>
                ) : (
                  ([0, 1] as const).map((d) => (
                    <Button
                      key={d}
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        onPlanMeal(d, m.title);
                        setPlanned((p) => ({ ...p, [m.title]: t(d === 0 ? "fridge.plannedToday" : "fridge.plannedTomorrow") }));
                      }}
                    >
                      {t(d === 0 ? "fridge.planToday" : "fridge.planTomorrow")}
                    </Button>
                  ))
                )}
              </Box>
            </Box>
          ))}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------- Dodaj: kamera, bar koda, ročno ---------------- */

type Draft = FridgeCandidate & { key: string; include: boolean; source: "barcode" | "camera" | "manual" };

function AddDialog({ ai, onClose, onAdded }: { ai: boolean; onClose: () => void; onAdded: () => void }) {
  const { t } = useI18n();
  const fullScreen = useMediaQuery(useTheme().breakpoints.down("sm"));
  const [tab, setTab] = useState<"camera" | "manual">("camera");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [status, setStatus] = useState<{ kind: "info" | "error" | "success"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [manual, setManual] = useState({ name: "", quantity: "", expiresAt: "" });
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const lastCode = useRef<string>("");
  const scanning = useRef(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const hasDetector = typeof window !== "undefined" && Boolean(window.BarcodeDetector);

  const pushDrafts = (list: FridgeCandidate[], source: Draft["source"]) =>
    setDrafts((d) => [...d, ...list.map((c, i) => ({ ...c, key: `${Date.now()}-${i}`, include: true, source }))]);

  const lookup = useCallback(
    async (code: string) => {
      setBusy(true);
      setStatus({ kind: "info", text: t("fridge.lookingUp", { code }) });
      try {
        const { product } = await json<{ product: FridgeCandidate | null }>(`/api/fridge/barcode?code=${encodeURIComponent(code)}`);
        if (product) {
          pushDrafts([{ ...product, expiresAt: null }], "barcode");
          setStatus({ kind: "success", text: t("fridge.found", { name: product.name }) });
        } else {
          pushDrafts([{ name: "", barcode: code, expiresAt: null }], "barcode");
          setStatus({ kind: "info", text: t("fridge.unknownCode", { code }) });
        }
      } catch {
        setStatus({ kind: "error", text: t("fridge.lookupError") });
      } finally {
        setBusy(false);
      }
    },
    [t],
  );

  // Kamera: zadnja (environment); sprotno branje bar kode, kjer ga brskalnik podpira.
  useEffect(() => {
    if (tab !== "camera") return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const detector = window.BarcodeDetector ? new window.BarcodeDetector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e", "code_128"] }) : null;
    const scan = async () => {
      if (!alive) return;
      const v = video.current;
      if (detector && v && v.readyState >= 2 && scanning.current) {
        const codes = await detector.detect(v).catch(() => []);
        const code = codes[0]?.rawValue;
        if (code && code !== lastCode.current) {
          lastCode.current = code;
          navigator.vibrate?.(60);
          await lookup(code);
        }
      }
      timer = setTimeout(scan, 350);
    };
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (!alive) return s.getTracks().forEach((tr) => tr.stop());
        stream.current = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().catch(() => {});
        }
        void scan();
      })
      .catch(() => alive && setCameraError(true));
    if (!navigator.mediaDevices) setTimeout(() => alive && setCameraError(true), 0);
    return () => {
      alive = false;
      clearTimeout(timer);
      stream.current?.getTracks().forEach((tr) => tr.stop());
      stream.current = null;
    };
  }, [tab, lookup]);

  const recognize = async (blob: Blob) => {
    if (!ai) return setStatus({ kind: "info", text: t("fridge.noKey") });
    setBusy(true);
    setStatus({ kind: "info", text: t("fridge.recognizing") });
    try {
      const image = await toJpegBase64(blob);
      const { items } = await json<{ items: FridgeCandidate[] }>("/api/fridge/recognize", { method: "POST", body: JSON.stringify({ image, mediaType: "image/jpeg" }) });
      if (items.length) {
        pushDrafts(items, "camera");
        setStatus({ kind: "success", text: t("fridge.recognized", { n: items.length }) });
      } else setStatus({ kind: "info", text: t("fridge.nothingFound") });
    } catch (e) {
      const code = (e as { code?: string }).code;
      setStatus({ kind: "error", text: t(code === "bad_key" ? "fridge.badKey" : "fridge.aiError") });
    } finally {
      setBusy(false);
    }
  };

  const snap = () => {
    const v = video.current;
    if (!v || v.readyState < 2) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")!.drawImage(v, 0, 0);
    canvas.toBlob((b) => b && void recognize(b), "image/jpeg", 0.9);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    // Najprej poskusi bar kodo na sliki, sicer prepoznava hrane.
    if (window.BarcodeDetector) {
      const bmp = await createImageBitmap(file).catch(() => null);
      const codes = bmp ? await new window.BarcodeDetector().detect(bmp).catch(() => []) : [];
      if (codes[0]?.rawValue) return void lookup(codes[0].rawValue);
    }
    void recognize(file);
  };

  const save = async () => {
    const chosen = drafts.filter((d) => d.include && d.name.trim());
    if (!chosen.length) return;
    setBusy(true);
    try {
      await json("/api/fridge", {
        method: "POST",
        body: JSON.stringify({
          items: chosen.map(({ name, brand, quantity, barcode, imageUrl, expiresAt, expiryEstimated, source }) => ({ name, brand, quantity, barcode, imageUrl, expiresAt, expiryEstimated, source })),
        }),
      });
      setDrafts([]);
      lastCode.current = "";
      onAdded();
      setStatus({ kind: "success", text: t("fridge.saved", { n: chosen.length }) });
    } catch {
      setStatus({ kind: "error", text: t("fridge.saveError") });
    } finally {
      setBusy(false);
    }
  };

  const addManual = () => {
    if (!manual.name.trim()) return;
    pushDrafts([{ name: manual.name.trim(), quantity: manual.quantity.trim() || null, expiresAt: manual.expiresAt || null }], "manual");
    setManual({ name: "", quantity: "", expiresAt: "" });
  };

  const update = (key: string, patch: Partial<Draft>) => setDrafts((d) => d.map((x) => (x.key === key ? { ...x, ...patch, ...(patch.expiresAt !== undefined ? { expiryEstimated: false } : {}) } : x)));
  const quick = [
    { label: t("fridge.plusDays", { n: 3 }), days: 3 },
    { label: t("fridge.plusDays", { n: 7 }), days: 7 },
    { label: t("fridge.plusDays", { n: 14 }), days: 14 },
    { label: t("fridge.plusMonth"), days: 30 },
  ];
  const count = drafts.filter((d) => d.include && d.name.trim()).length;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" fullScreen={fullScreen} scroll="paper">
      <DialogTitle sx={{ pr: 6, pb: 0 }}>
        {t("fridge.addTitle")}
        <IconButton aria-label="close" onClick={onClose} sx={{ position: "absolute", right: 8, top: 8 }}>
          <CloseIcon />
        </IconButton>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mt: 1 }}>
          <Tab value="camera" icon={<PhotoCameraIcon />} iconPosition="start" label={t("fridge.tabCamera")} />
          <Tab value="manual" label={t("fridge.tabManual")} />
        </Tabs>
      </DialogTitle>
      <DialogContent dividers>
        {tab === "camera" && (
          <Box>
            {!cameraError ? (
              <Box sx={{ position: "relative", borderRadius: 2, overflow: "hidden", bgcolor: "#000", aspectRatio: "4 / 3" }}>
                <Box component="video" ref={video} playsInline muted sx={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                {hasDetector && (
                  <Box sx={{ position: "absolute", left: "15%", right: "15%", top: "38%", height: "24%", border: "2px solid rgba(34,197,94,0.8)", borderRadius: 2, pointerEvents: "none" }} />
                )}
                {busy && (
                  <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", bgcolor: "rgba(0,0,0,0.35)" }}>
                    <CircularProgress />
                  </Box>
                )}
              </Box>
            ) : (
              <Alert severity="info" sx={{ mb: 1 }}>
                {t("fridge.noCamera")}
              </Alert>
            )}
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              {hasDetector ? t("fridge.cameraHelp") : t("fridge.cameraHelpNoScan")}
            </Typography>
            <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>
              {!cameraError && (
                <Button variant="contained" startIcon={<PhotoCameraIcon />} onClick={snap} disabled={busy || !ai}>
                  {t("fridge.snap")}
                </Button>
              )}
              <Button variant="outlined" onClick={() => fileInput.current?.click()} disabled={busy}>
                {t("fridge.photo")}
              </Button>
              <input ref={fileInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
            </Box>
            {!ai && (
              <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>
                {t("fridge.noKeyShort")}
              </Typography>
            )}
            <Box sx={{ display: "flex", gap: 1, mt: 2, alignItems: "center" }}>
              <QrCodeScannerIcon color="action" />
              <TextField
                size="small"
                label={t("fridge.typeCode")}
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value.replace(/\D/g, ""))}
                onKeyDown={(e) => e.key === "Enter" && manualCode && void lookup(manualCode)}
                slotProps={{ htmlInput: { inputMode: "numeric" } }}
                sx={{ flex: 1 }}
              />
              <Button onClick={() => void lookup(manualCode)} disabled={!manualCode || busy}>
                {t("fridge.find")}
              </Button>
            </Box>
          </Box>
        )}

        {tab === "manual" && (
          <Stack spacing={1.5}>
            <TextField label={t("fridge.name")} value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} autoFocus />
            <TextField label={t("fridge.quantity")} value={manual.quantity} onChange={(e) => setManual({ ...manual, quantity: e.target.value })} placeholder="1 l, 6 kos…" />
            <TextField type="date" label={t("fridge.expiry")} value={manual.expiresAt} onChange={(e) => setManual({ ...manual, expiresAt: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
            <Box sx={{ display: "flex", gap: 0.5, flexWrap: "wrap" }}>
              {quick.map((q) => (
                <Chip key={q.days} label={q.label} size="small" onClick={() => setManual({ ...manual, expiresAt: addDays(q.days) })} />
              ))}
            </Box>
            <Button variant="outlined" onClick={addManual} disabled={!manual.name.trim()}>
              {t("fridge.addToList")}
            </Button>
          </Stack>
        )}

        {status && (
          <Alert severity={status.kind} sx={{ mt: 2 }}>
            {status.text}
          </Alert>
        )}

        {drafts.length > 0 && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="overline" color="secondary">
              {t("fridge.review")}
            </Typography>
            <Stack spacing={1}>
              {drafts.map((d) => (
                <Box key={d.key} sx={{ p: 1, borderRadius: 2, bgcolor: "rgba(148,163,184,0.06)", opacity: d.include ? 1 : 0.5 }}>
                  <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                    <Checkbox checked={d.include} onChange={() => update(d.key, { include: !d.include })} sx={{ p: 0.5 }} />
                    <TextField
                      size="small"
                      variant="standard"
                      value={d.name}
                      placeholder={t("fridge.name")}
                      error={!d.name.trim()}
                      onChange={(e) => update(d.key, { name: e.target.value })}
                      sx={{ flex: 2 }}
                    />
                    <TextField size="small" variant="standard" value={d.quantity ?? ""} placeholder={t("fridge.quantity")} onChange={(e) => update(d.key, { quantity: e.target.value })} sx={{ flex: 1 }} />
                  </Box>
                  <Box sx={{ display: "flex", gap: 0.5, alignItems: "center", flexWrap: "wrap", mt: 0.75, pl: 4.5 }}>
                    <TextField
                      type="date"
                      size="small"
                      variant="standard"
                      value={d.expiresAt ?? ""}
                      onChange={(e) => update(d.key, { expiresAt: e.target.value || null })}
                      slotProps={{ htmlInput: { "aria-label": t("fridge.expiry") } }}
                      sx={{ width: 140 }}
                    />
                    {d.expiresAt && d.expiryEstimated && <Chip size="small" label={t("fridge.estimatedShort")} variant="outlined" />}
                    {!d.expiresAt && <Typography variant="caption" color="warning.main">{t("fridge.setExpiry")}</Typography>}
                    {quick.map((q) => (
                      <Chip key={q.days} label={q.label} size="small" onClick={() => update(d.key, { expiresAt: addDays(q.days) })} />
                    ))}
                  </Box>
                </Box>
              ))}
            </Stack>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("fridge.done")}</Button>
        <Button variant="contained" color="secondary" disabled={!count || busy} onClick={() => void save()}>
          {t("fridge.saveN", { n: count })}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Pomanjša fotografijo (najdaljša stranica 1600 px) in vrne JPEG v base64 brez predpone. */
async function toJpegBase64(blob: Blob): Promise<string> {
  const bmp = await createImageBitmap(blob);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const url = canvas.toDataURL("image/jpeg", 0.85);
  return url.slice(url.indexOf(",") + 1);
}
