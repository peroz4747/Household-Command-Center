import GarageIcon from "@mui/icons-material/Garage";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import WeatherSummary from "./components/WeatherSummary";
import CalendarTimeline from "./components/CalendarTimeline";
import TravelHint from "./components/TravelHint";
import WorldEconomies from "./components/WorldEconomies";
import MealPlanner from "./components/MealPlanner";
import ClientDashboard from "./components/ClientDashboard";
import ClimateControl from "./components/ClimateControl";
import ServerStatus from "./components/ServerStatus";
import ServerPower from "./components/ServerPower";
import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import TvIcon from "@mui/icons-material/Tv";
import EnvironmentOverview from "./components/EnvironmentOverview";
import Shortcuts from "./components/Shortcuts";
import NetworkAndEnergy from "./components/NetworkAndEnergy";
import NewsFeed from "./components/NewsFeed";
import NetworkOverview from "./components/NetworkOverview";
import HeaderClock from "./components/HeaderClock";
import UtilityUsage from "./components/UtilityUsage";
import CarStatus from "./components/CarStatus";
import LanguageSwitcher from "./components/LanguageSwitcher";
import MorningReportDialog from "./components/MorningReportDialog";
import NotificationSettings from "./components/NotificationSettings";
import FullscreenButton from "./components/FullscreenButton";
import DailyQuote from "./components/DailyQuote";
import { translator } from "../lib/i18n";
import { getLang } from "../lib/i18n/server";

export default async function Home() {
  const t = translator(await getLang());

  const cameraZones = [
    // Javna spletna kamera Pohorske vzpenjače (zgornja postaja), vir: visitpohorje.si/spletne-kamere
    { label: "Pohorje", active: true, stream: "si_mbpohorje10", source: "KKŽ Vzpenjača – ZGORAJ (WhatsUpCams, Visit Pohorje)" },
    // DARS objavlja le slike (nova ~1x na minuto); lib/snapCams.ts jih zbira za "v živo" in časovni zamik.
    { label: "Tržaška", active: false, snapshot: "trzaska", source: "DARS · Maribor, Tržaška (nova slika ~1× na minuto)" },
    { label: t("room.hallway"), active: false },
    { label: t("room.kitchen"), active: false },
    { label: t("room.livingRoom"), active: false },
    { label: t("room.office"), active: false },
    { label: t("room.bedroom"), active: false },
    { label: t("room.balcony"), active: false },
  ];

  const rooms = [
    { name: t("room.hallway"), temp: "24", status: t("room.status.ok"), color: "success" },
    { name: t("room.kitchen"), temp: "24", status: t("room.status.idle"), color: "success" },
    { name: t("room.livingRoom"), temp: "24", status: t("room.status.cool"), color: "success", climate: true },
    { name: t("room.office"), temp: "24", status: t("room.status.idle"), color: "success" },
    { name: t("room.bedroom"), temp: "24", status: t("room.status.ok"), color: "success" },
  ];

  const networkAndEnergyItems = [
    { title: t("home.lights"), subtitle: t("home.lightsOff"), icon: LightbulbIcon, color: "success" },
  ];

  return (
    <Box
      sx={{
        minHeight: "100vh",
        px: { xs: 2, md: 4 },
        py: { xs: 3, md: 4 },
        background: "linear-gradient(180deg, #07101e 0%, #05101a 100%)",
      }}
    >
      {/* HEADER */}
      <Box
        sx={{
          display: "grid",
          // Tablica: naslov dobi preostali prostor, statusi in ura le toliko, kot rabijo.
          gridTemplateColumns: { xs: "1fr", md: "minmax(0, 1fr) auto auto" },
          gap: 2,
          mb: 3,
          width: "100%",
          alignItems: "center",
        }}
      >
        <Box>
          <Typography variant="overline" color="secondary" sx={{ letterSpacing: 2 }}>
            {t("header.overline")}
          </Typography>

          <Typography variant="h4" sx={{ mt: 1, fontWeight: 700 }}>
            {t("header.title")}
          </Typography>
          <DailyQuote />
        </Box>
        <Box>
          <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap", alignItems: "center", justifyContent: { xs: "center", md: "flex-end" } }}>
            <ServerStatus />
            <NetworkOverview />
            <ServerPower />
          </Box>
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", alignItems: { xs: "center", md: "flex-end" }, whiteSpace: "nowrap" }}>
          <HeaderClock />
          <Box sx={{ mt: 1, display: "flex", alignItems: "center", gap: 1 }}>
            <MorningReportDialog />
            <NotificationSettings />
            <FullscreenButton />
            <Tooltip title={t("kiosk.open")}>
              <IconButton href="/kiosk" size="small" aria-label={t("kiosk.open")}>
                <TvIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <LanguageSwitcher />
          </Box>
        </Box>
      </Box>

      {/* PAGE GRID: vsaka kartica je svoj del mreže, razporeditev določajo področja (grid areas) po širini zaslona. */}
      <Box
        sx={{
          display: "grid",
          gap: 3,
          alignItems: "start",
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            sm: "repeat(2, minmax(0, 1fr))",
            lg: "repeat(2, minmax(0, 1fr)) 420px",
            xl: "repeat(3, minmax(0, 1fr)) 420px",
          },
          gridTemplateAreas: {
            xs: '"top" "rooms" "shortcuts" "network" "car" "meals" "side"',
            sm: '"top top" "rooms shortcuts" "network network" "car car" "meals meals" "side side"',
            // Tablica ležeče / prenosnik: "Današnji fokus" le ob zgornjih karticah, spodnje gredo čez celo širino.
            lg: '"top top side" "rooms shortcuts side" "network network network" "car car car" "meals meals meals"',
            xl: '"top top top side" "rooms shortcuts network side" "car car car side" "meals meals meals side"',
          },
        }}
      >
        {/* TOP ROW */}
        <Box
          sx={{
            gridArea: "top",
            minWidth: 0,
            display: "grid",
            // md (tablica ležeče, 900–1199 px): kamera in vreme pol-pol, da imata Klima in Obračun dovolj prostora.
            gridTemplateColumns: {
              xs: "1fr",
              md: "1fr 1fr",
              lg: "5fr 3fr",
            },
            gap: 3,
          }}
        >
          <ClientDashboard cameraZones={cameraZones} />

          <Box sx={{ display: "grid", gap: 3 }}>
            <WeatherSummary />
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "1fr", xl: "1fr 1fr" }, gap: 3 }}>
              <ClimateControl />
              <UtilityUsage />
            </Box>
          </Box>
        </Box>

        <Box sx={{ gridArea: "rooms", minWidth: 0, alignSelf: "stretch", display: "grid" }}>
          <EnvironmentOverview rooms={rooms} />
        </Box>

        <Box sx={{ gridArea: "shortcuts", minWidth: 0, alignSelf: "stretch", display: "grid" }}>
          <Shortcuts />
        </Box>

        <Box sx={{ gridArea: "network", minWidth: 0, alignSelf: "stretch", display: "grid" }}>
          <NetworkAndEnergy items={networkAndEnergyItems} overline={t("home.overline")} title={t("home.title")} notConnected={t("common.notConnected")} />
        </Box>

        <Box sx={{ gridArea: "car", minWidth: 0 }}>
          <CarStatus />
        </Box>

        <Box sx={{ gridArea: "meals", minWidth: 0 }}>
          <MealPlanner />
        </Box>

        {/* DESNI STOLPEC: na širših zaslonih je visok toliko kot vrstice ob njem (vsebina se po potrebi drsi),
            zato ne raztegne mreže. */}
        <Box sx={{ gridArea: "side", minWidth: 0, alignSelf: "stretch", position: "relative", minHeight: { lg: 400 } }}>
          <Box sx={{ position: { xs: "static", lg: "absolute" }, inset: 0, display: "flex", flexDirection: "column", overflow: "hidden" }}>
            <TravelHint />
            <Box sx={{ flex: 1, minHeight: 0 }}>
              <CalendarTimeline />
            </Box>
          </Box>
        </Box>
      </Box>

      {/* GOSPODARSTVA SVETA (cela širina) */}
      <Box sx={{ mt: 3 }}>
        <WorldEconomies />
      </Box>

      {/* FULL WIDTH NEWS SECTION */}
      <Box sx={{ mt: 4 }}>
        <Box sx={{ width: "100vw", ml: "calc(50% - 50vw)", backgroundColor: "rgba(255,255,255,0.03)", py: 3 }}>
          <Box sx={{ maxWidth: 1200, mx: "auto", px: 2 }}>
            <NewsFeed />
          </Box>
        </Box>
      </Box>

    </Box>
  );
}