"use client";

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import {
  createTinyGladeCityPostPipeline,
  registerAllTinyGladeArtShards,
  tinyGladeArtDB,
} from "@/art-db";
import RomeTalkPanel from "@/components/RomeTalkPanel";
import RomeHud from "@/components/rome-hud/RomeHud";
import { hudFontClass } from "@/components/rome-hud/fonts";
import {
  DEFAULT_HUD_THEME,
  isHudThemeId,
  loadThemeTextures,
  preloadOtherThemes,
  type HudThemeId,
} from "@/components/rome-hud/hudThemes";
import type {
  GuidedTourData,
  HudApi,
  HudPlace,
  ViewMode,
} from "@/components/rome-hud/hudTypes";
import { NotableStage } from "@/components/rome-hud/notableStage";
import { SOLID_SITE_TYPES, WalkController } from "@/components/rome-hud/walkController";
import { WalkSurface } from "@/components/rome-hud/walkSurface";
import type { TalkPersona } from "@/worlds/cities/api/musedClient";
import {
  createRomanCharacterRigFactory,
  type CharacterAnimState,
  type RomanCharacterActor,
  type RomanRoleId,
} from "@/scene/romanCharacterRig";
import {
  ACTIVITY_COLORS,
  buildMusedCityScene,
  distToSegment,
  eraAt,
  estimateClockOffsetMs,
  fetchBakedEra,
  fetchBakedWorldState,
  formatLifespan,
  formatTradeLabel,
  formatYear,
  loadMusedCityPlan,
  timelineOf,
  toLocal,
  worldAnimSecondsAt,
  type AgentEconomySnapshot,
  type CityEconomySummary,
  type CityPlan,
  type DayPlanStop,
  type MusedCityCameraSpec,
  type MusedCitySceneController,
  type MusedCitySelection,
  type MusedInteriorView,
  type Person,
  type ProjectedAtlasLabel,
  type ProjectedInteriorRoomLabel,
  type ProjectedRouteBadge,
  type RomanCalendarDay,
  type SharedRumor,
  type WorldClockMode,
  type WorldClockSyncPayload,
} from "@/worlds/cities/engine";

/**
 * Review stations (tiny-glade-city-generation skill): every camera, hour, year, route, and interior
 * is addressable from the URL and from `window.__tgReview` for deterministic visual verification.
 */
export interface RomeReviewHook {
  ready: boolean;
  stats: MusedCitySceneController["city"]["stats"] | null;
  fps: number;
  clockMode: WorldClockMode;
  presets: string[];
  view: (presetId: string) => boolean;
  goto: (spec: MusedCityCameraSpec, landmarkId?: string) => void;
  setHour: (hour: number) => void;
  setClockMode: (mode: WorldClockMode) => void;
  setCalendarDay: (dayIndex: number | null) => void;
  calendar: () => RomanCalendarDay | null;
  cityEconomy: () => CityEconomySummary | null;
  setYear: (year: number) => void;
  setPaused: (paused: boolean) => void;
  setLabels: (visible: boolean) => void;
  selectAtlasPoint: (x: number, z: number) => boolean;
  selectLotAt: (x: number, z: number) => boolean;
  selectResident: (agentIndex?: number) => boolean;
  viewRouteOverhead: () => boolean;
  openInterior: (lotOrSite: number | string, floor?: number) => boolean;
  closeInterior: () => void;
  openTalk: () => boolean;
  setTheme: (theme: string) => boolean;
  setViewMode: (mode: "aerial" | "walk") => void;
  openTimeMachine: (open?: boolean) => void;
  /** street-level player: where they and the camera are, or null from the air */
  walkState: () => Record<string, unknown> | null;
  walkTo: (x: number, z: number) => void;
  renderInfo: () => {
    calls: number;
    triangles: number;
    geometries: number;
    textures: number;
  };
}

const TimeMachine = lazy(() => import("@/components/rome-hud/TimeMachine"));

const HUD_THEME_STORAGE_KEY = "rome-hud-theme";

declare global {
  interface Window {
    __tgReview?: RomeReviewHook;
  }
}

interface RomeDistrictPreset {
  id: string;
  label: string;
  landmarkId?: string;
  spec: MusedCityCameraSpec;
}

const ROME_PLAN_RADIUS = 4500;
const ROME_CITY_ID = "cXNFjbGOE44r";
const MIN_YEAR = -1000;
const MAX_YEAR = 1419;

const ROME_PRESETS: RomeDistrictPreset[] = [
  {
    id: "forum",
    label: "Forum",
    landmarkId: "a-forum-square",
    spec: { distance: 215, pitch: -38, heading: 32 },
  },
  {
    id: "colosseum",
    label: "Colosseum",
    landmarkId: "a3-colosseum",
    spec: { distance: 245, pitch: -36, heading: -42 },
  },
  {
    id: "pantheon",
    label: "Pantheon",
    landmarkId: "a4-pantheon",
    spec: { distance: 165, pitch: -35, heading: 18 },
  },
  {
    id: "trajan",
    label: "Trajan",
    landmarkId: "a3-forum-trajan",
    spec: { distance: 210, pitch: -38, heading: -28 },
  },
  {
    id: "baths",
    label: "Baths",
    landmarkId: "a3-baths-trajan",
    spec: { distance: 250, pitch: -38, heading: 24 },
  },
  {
    id: "circus",
    label: "Circus",
    landmarkId: "a2-circus-maximus",
    spec: { distance: 340, pitch: -36, heading: 48 },
  },
  {
    id: "subura",
    label: "Subura",
    spec: { x: 380, z: -300, distance: 115, pitch: -32, heading: 22 },
  },
  {
    id: "emporium",
    label: "Emporium",
    landmarkId: "a2-emporium",
    spec: { distance: 220, pitch: -32, heading: -55 },
  },
  {
    id: "campus-martius",
    label: "Campus Martius",
    spec: { x: -720, z: -760, distance: 560, pitch: -36, heading: 18 },
  },
  {
    id: "mausoleum",
    label: "Augustus Park",
    landmarkId: "a4-mausoleum-augustus",
    spec: { distance: 260, pitch: -42, heading: 12 },
  },
  {
    id: "trastevere",
    label: "Trastevere",
    spec: { x: -1080, z: 430, distance: 340, pitch: -36, heading: 48 },
  },
  {
    id: "aerial",
    label: "Seven Hills",
    spec: { x: 250, z: 120, distance: 6200, pitch: -58, heading: 24 },
  },
  {
    id: "horizon",
    label: "Horizon",
    spec: { x: -150, z: 200, distance: 2850, pitch: -22, heading: 38 },
  },
  {
    id: "campagna",
    label: "Campagna",
    spec: { x: 380, z: 320, distance: 8200, pitch: -34, heading: 28 },
  },
];

const HUD_PLACES: HudPlace[] = ROME_PRESETS.map(({ id, label }) => ({ id, label }));

interface HourPreset {
  id: string;
  label: string;
  hour: number;
}

const HOUR_PRESETS: HourPreset[] = [
  { id: "morning", label: "Morning", hour: 8.3 },
  { id: "midday", label: "Midday", hour: 12.6 },
  { id: "sunset", label: "Sunset", hour: 17.35 },
  { id: "dusk", label: "Dusk", hour: 19.35 },
  { id: "night", label: "Night", hour: 22.5 },
];

interface HeroCitizenInstance {
  actor: RomanCharacterActor;
  anim: CharacterAnimState;
  agentIndex: number;
  speed: number;
  phase: number;
}

function activeCityCounts(city: MusedCitySceneController["city"], year: number) {
  let buildings = 0;
  const lots = city.lots.f;
  for (let i = 0; i < lots.length; i += 8) {
    if (year >= lots[i + 5] && year < lots[i + 6]) buildings++;
  }
  return {
    buildings,
    landmarks: city.sites.filter((site) => year >= site.from && year < site.to)
      .length,
  };
}

const HERO_ROLES: {
  role: RomanRoleId;
  anim: CharacterAnimState;
  speed: number;
}[] = [
  { role: "dominus", anim: "walk", speed: 0.78 },
  { role: "vilicus", anim: "inspect_tablet", speed: 0.0 },
  { role: "vilica", anim: "carry_walk", speed: 0.85 },
  { role: "cellarius", anim: "carry_walk", speed: 0.82 },
  { role: "aquaria", anim: "walk", speed: 0.9 },
  { role: "agricola", anim: "chat", speed: 0.0 },
  { role: "vindemiator", anim: "walk", speed: 0.88 },
  { role: "pastor", anim: "walk", speed: 0.76 },
  { role: "bubulcus", anim: "carry_walk", speed: 0.8 },
  { role: "puella", anim: "wave", speed: 0.0 },
  { role: "dominus", anim: "chat", speed: 0.0 },
  { role: "vilica", anim: "walk", speed: 0.86 },
  { role: "aquaria", anim: "carry_walk", speed: 0.84 },
  { role: "puella", anim: "walk", speed: 0.92 },
];

function formatClock(h: number): string {
  const normalized = ((h % 24) + 24) % 24;
  const hr = Math.floor(normalized);
  const mins = Math.floor((normalized - hr) * 60);
  return `${String(hr).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export default function RomeTinyGladeApp() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  const [isLoaded, setIsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activePresetId, setActivePresetId] = useState("forum");
  const [year, setYear] = useState(320);
  const [clockMode, setClockMode] = useState<WorldClockMode>("live");
  const [activeVisitors, setActiveVisitors] = useState(1);
  const [, setActiveHourId] = useState("live");
  const [displayHour, setDisplayHour] = useState(17.35);
  const [timeScale, setTimeScale] = useState(1);
  const [showFlows, setShowFlows] = useState(false);
  const [showLabels, setShowLabels] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [followSelected, setFollowSelected] = useState(false);
  const [sunbeams, setSunbeams] = useState(1.0);
  const [tiltShift, setTiltShift] = useState(0.18);
  const [cityStats, setCityStats] = useState<{
    buildings: number;
    landmarks: number;
    artDbCount: number;
    eraName: string;
    totalSimulatedRomans: number;
  }>({
    buildings: 0,
    landmarks: 0,
    artDbCount: 0,
    eraName: "Constantinian Rome",
    totalSimulatedRomans: 0,
  });
  const [selection, setSelection] = useState<MusedCitySelection | null>(null);
  const [talkState, setTalkState] = useState<{
    persona: TalkPersona;
    who: "resident" | "guide";
    agentIndex?: number;
  } | null>(null);
  const [interiorView, setInteriorView] = useState<MusedInteriorView | null>(
    null
  );
  const [interiorError, setInteriorError] = useState<string | null>(null);
  const [routeBadges, setRouteBadges] = useState<ProjectedRouteBadge[]>([]);
  const [roomLabels, setRoomLabels] = useState<ProjectedInteriorRoomLabel[]>(
    []
  );
  const [atlasLabels, setAtlasLabels] = useState<ProjectedAtlasLabel[]>([]);
  const [tour, setTour] = useState<GuidedTourData | null>(null);
  const [tourStopIdx, setTourStopIdx] = useState(0);
  const [hudHidden, setHudHidden] = useState(false);
  const [hudTheme, setHudTheme] = useState<HudThemeId>(DEFAULT_HUD_THEME);
  const [viewMode, setViewMode] = useState<ViewMode>("aerial");
  const [timeMachineOpen, setTimeMachineOpen] = useState(false);
  const [eraBusy, setEraBusy] = useState<string | null>(null);
  const [eraId, setEraId] = useState("");
  const [cityPlan, setCityPlan] = useState<CityPlan | null>(null);

  const controllerRef = useRef<MusedCitySceneController | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<MapControls | null>(null);
  const heroCitizensRef = useRef<HeroCitizenInstance[]>([]);
  const rebindHeroesRef = useRef<(() => void) | null>(null);
  const sessionIdRef = useRef<string>("");
  const sharedRumorsRef = useRef<SharedRumor[]>([]);
  const shellRef = useRef<HTMLElement | null>(null);
  const walkRef = useRef<WalkController | null>(null);
  const stageRef = useRef<NotableStage | null>(null);
  const interactRef = useRef<(() => void) | null>(null);
  const timeReturnRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  const liveRef = useRef({
    year: 320,
    initialHour: 17.35,
    clockMode: "live" as WorldClockMode,
    clockOffsetMs: 0,
    isPaused: false,
    showLabels: true,
    timeScale: 1,
    sunbeams: 1.0,
    tiltShift: 0.18,
    followAgentIndex: -1,
    selectedAgentIndex: -1,
    desiredPos: new THREE.Vector3(),
    desiredTarget: new THREE.Vector3(),
    animatingCam: false,
    /** the time control is open: the main scene stops rendering */
    suspended: false,
  });

  useEffect(() => {
    fetch("/worlds/cities/tours/rome.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: GuidedTourData | null) => {
        if (d) setTour(d);
      });
  }, []);

  const refreshStats = (ctrl: MusedCitySceneController, yr: number) => {
    setCityStats({
      ...activeCityCounts(ctrl.city, yr),
      artDbCount: tinyGladeArtDB.getAllMetadata().length,
      eraName: ctrl.city.era.name,
      totalSimulatedRomans:
        ctrl.demographics.summary?.total_simulated_romans ?? 266877,
    });
  };

  useEffect(() => {
    liveRef.current.year = year;
    liveRef.current.clockMode = clockMode;
    liveRef.current.isPaused = isPaused;
    liveRef.current.timeScale = timeScale;
    liveRef.current.sunbeams = sunbeams;
    liveRef.current.tiltShift = tiltShift;
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.setTimeScale(timeScale);
    const prevEraId = ctrl.city.era.id;
    const targetEraId = eraAt(ctrl.timeline, year).id;
    const finalizeYearSync = () => {
      if (ctrl.city.era.id !== prevEraId) {
        rebindHeroesRef.current?.();
        setSelection((prev) =>
          prev?.kind === "atlas" ? ctrl.selectAtlasPoint(prev.x, prev.z) : null
        );
        setInteriorView(null);
        setRoomLabels([]);
        setFollowSelected(false);
        liveRef.current.followAgentIndex = -1;
        liveRef.current.selectedAgentIndex = -1;
        setRouteBadges([]);
      } else if (liveRef.current.selectedAgentIndex >= 0) {
        // Refresh the inspected person so their age, generation, and evolved rooms update live as year scrubs!
        const updated = ctrl.selectPerson(liveRef.current.selectedAgentIndex);
        if (updated) setSelection(updated);
      } else {
        setSelection((prev) =>
          prev?.kind === "atlas" ? ctrl.selectAtlasPoint(prev.x, prev.z) : prev
        );
      }
      setInteriorView(ctrl.interior);
      if (!ctrl.interior) setRoomLabels([]);
      refreshStats(ctrl, year);
      setEraId(ctrl.city.era.id);
      setEraBusy(null);
    };

    if (targetEraId !== prevEraId) {
      let cancelled = false;
      setEraBusy(`Loading Rome for ${formatYear(year)}`);
      ctrl
        .setYearAsync(year)
        .then(() => {
          if (cancelled) return;
          finalizeYearSync();
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          console.error("Failed to load canonical Rome era", err);
          setEraBusy(null);
          setLoadFailed(true);
        });
      return () => {
        cancelled = true;
      };
    }

    ctrl.setYear(year);
    finalizeYearSync();
  }, [year, clockMode, isPaused, timeScale, sunbeams, tiltShift]);

  // Lightweight networked world-clock anchor + soft talk-presence heartbeat.
  // Core NPC positions are deterministic from UTC world time, so a single tiny HTTP heartbeat
  // every 15s (plus immediate sync on year jump or talk open/close) keeps all visitors in lockstep.
  useEffect(() => {
    if (!isLoaded) return;
    if (!sessionIdRef.current) {
      const raw =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID().replace(/-/g, "").slice(0, 20)
          : `${Date.now().toString(36)}_${Math.floor(Math.random() * 1e9).toString(36)}`;
      sessionIdRef.current = `rome_${raw}`;
    }
    let cancelled = false;
    const engagedAgentIndex =
      talkState?.who === "resident" && typeof talkState.agentIndex === "number"
        ? talkState.agentIndex
        : null;
    const citizenCode = talkState?.persona.ref;

    const pingWorldClock = async () => {
      const ctrl = controllerRef.current;
      if (!ctrl || cancelled) return;
      const sendMs = Date.now();
      try {
        const res = await fetch("/api/rome/world-clock", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            sessionId: sessionIdRef.current,
            year: Math.round(year),
            engagedAgentIndex,
            citizenCode,
          }),
        });
        if (!res.ok || cancelled) return;
        const payload = (await res.json()) as WorldClockSyncPayload;
        const recvMs = Date.now();
        if (cancelled) return;
        const offsetMs = estimateClockOffsetMs(
          sendMs,
          recvMs,
          payload.serverNowMs
        );
        liveRef.current.clockOffsetMs = offsetMs;
        const liveCtrl = controllerRef.current;
        if (liveCtrl) {
          liveCtrl.syncWorldClock(offsetMs, payload.daySeconds, payload.epochMs);
          liveCtrl.setEngagedAgents(
            payload.engagedNpcs
              .filter((lease) => lease.year === Math.round(year))
              .map((lease) => lease.agentIndex)
          );
          if (liveCtrl.clockMode === "live") {
            setDisplayHour(liveCtrl.hour);
          }
        }
        setActiveVisitors(Math.max(1, payload.activeSessions));
        if (Array.isArray(payload.rumors)) {
          sharedRumorsRef.current = payload.rumors;
        }
      } catch {
        // Offline / local fallback: UTC clock with offset 0 still keeps synced sessions aligned.
      }
    };

    void pingWorldClock();
    const timer = window.setInterval(() => {
      void pingWorldClock();
    }, 15_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void pingWorldClock();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [isLoaded, year, talkState]);

  useEffect(() => {
    const leaveSession = () => {
      if (!sessionIdRef.current || typeof navigator === "undefined" || !navigator.sendBeacon)
        return;
      const blob = new Blob(
        [JSON.stringify({ sessionId: sessionIdRef.current, leave: true })],
        { type: "application/json" }
      );
      navigator.sendBeacon("/api/rome/world-clock", blob);
    };
    window.addEventListener("pagehide", leaveSession);
    return () => {
      window.removeEventListener("pagehide", leaveSession);
      leaveSession();
    };
  }, []);

  // Live-refresh the selected resident's inventory/purse/ledger or selected shop's stock/sales
  // every ~3 Roman minutes (~1.5 real seconds) as the shared Roman clock advances.
  const econTick = Math.floor(displayHour * 20);
  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl || !isLoaded) return;
    setSelection((prev) => {
      if (!prev) return prev;
      if (prev.kind === "person") {
        const nextEcon = ctrl.agentEconomy(prev.index) ?? undefined;
        const info = ctrl.crowd.agentInfo(prev.index);
        if (!info) return prev;
        return {
          ...prev,
          activity: info.activity,
          activityShown: info.activityShown,
          carrying: info.carrying,
          inside: info.inside,
          economy: nextEcon,
          x: info.x,
          y: info.y,
          z: info.z,
        };
      }
      if (prev.kind === "lot") {
        const nextShop = ctrl.shopEconomy(prev.index) ?? undefined;
        return { ...prev, shopEconomy: nextShop };
      }
      return prev;
    });
  }, [econTick, isLoaded, year]);

  useEffect(() => {
    liveRef.current.showLabels = showLabels;
  }, [showLabels]);

  useEffect(() => {
    controllerRef.current?.setShowGoodsFlows(showFlows);
  }, [showFlows]);

  useEffect(() => {
    liveRef.current.followAgentIndex =
      followSelected && selection?.kind === "person" ? selection.index : -1;
  }, [followSelected, selection]);

  const flyToSpec = (spec: MusedCityCameraSpec, landmarkId?: string) => {
    const ctrl = controllerRef.current;
    const cam = cameraRef.current;
    if (!ctrl || !cam) return;
    let resolved: MusedCityCameraSpec = { ...spec };
    if (landmarkId) {
      const site = ctrl.city.sites.find((s) => s.id === landmarkId);
      if (site) {
        resolved = { ...spec, x: site.x, z: site.z };
      }
    }
    const tempCam = cam.clone();
    const targetOut = new THREE.Vector3();
    ctrl.placeCamera(tempCam, resolved, targetOut);
    liveRef.current.desiredPos.copy(tempCam.position);
    liveRef.current.desiredTarget.copy(targetOut);
    liveRef.current.animatingCam = true;
  };

  const applyHourChoice = (nextHour: number, presetId = "") => {
    const h = ((nextHour % 24) + 24) % 24;
    liveRef.current.clockMode = "local";
    setClockMode("local");
    setActiveHourId(presetId);
    setDisplayHour(h);
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.setClockMode("local");
      ctrl.setHour(h, true);
      if (liveRef.current.selectedAgentIndex >= 0) {
        const refreshed = ctrl.selectPerson(liveRef.current.selectedAgentIndex);
        if (refreshed) setSelection(refreshed);
      }
      if (ctrl.interior) setInteriorView(ctrl.interior);
    }
  };

  const snapToLiveClock = () => {
    liveRef.current.clockMode = "live";
    liveRef.current.isPaused = false;
    liveRef.current.timeScale = 1;
    setClockMode("live");
    setIsPaused(false);
    setTimeScale(1);
    setActiveHourId("live");
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.setTimeScale(1);
      ctrl.setClockMode("live");
      setDisplayHour(ctrl.hour);
      if (liveRef.current.selectedAgentIndex >= 0) {
        const refreshed = ctrl.selectPerson(liveRef.current.selectedAgentIndex);
        if (refreshed) setSelection(refreshed);
      }
      if (ctrl.interior) setInteriorView(ctrl.interior);
    }
  };

  const openLotInterior = (lot: number, initialFloor = 0) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const data = ctrl.city.lots.f;
    const x = data[lot * 8],
      z = data[lot * 8 + 1];
    const w = data[lot * 8 + 3],
      d = data[lot * 8 + 4];
    setInteriorError(null);
    try {
      const view = ctrl.openInterior(lot, initialFloor);
      setInteriorView(view);
      const targetFloorY =
        view?.floors.find((f) => f.index === (view.activeFloor ?? 0))?.y ??
        ctrl.heightAt(x, z);
      flyToSpec({
        x,
        z,
        targetY: targetFloorY + 1.1,
        distance: Math.max(26, Math.max(w, d) * 1.85 + 12),
        pitch: -50,
        heading: 24 + (data[lot * 8 + 2] * 180) / Math.PI,
      });
    } catch (error) {
      setInteriorError(error instanceof Error ? error.message : String(error));
    }
  };

  const openSiteInterior = (siteId: string, initialFloor = 0) => {
    const ctrl = controllerRef.current;
    const site = ctrl?.city.sites.find((candidate) => candidate.id === siteId);
    if (!ctrl || !site) return;
    setInteriorError(null);
    try {
      const view = ctrl.openInterior(siteId, initialFloor);
      setInteriorView(view);
      const interiorSpan = Math.min(48, Math.max(site.L, site.W));
      const targetFloorY =
        view?.floors.find((f) => f.index === (view.activeFloor ?? 0))?.y ??
        ctrl.heightAt(site.x, site.z);
      flyToSpec({
        x: site.x,
        z: site.z,
        targetY: targetFloorY + 1.25,
        distance: Math.max(36, interiorSpan * 1.75 + 14),
        pitch: -50,
        heading: 24 + (site.rot * 180) / Math.PI,
      });
    } catch (error) {
      setInteriorError(error instanceof Error ? error.message : String(error));
    }
  };

  const openStopInterior = (stop: DayPlanStop) => {
    if (stop.interior.lot !== undefined) {
      openLotInterior(stop.interior.lot, stop.interior.floor);
    } else if (stop.interior.siteId) {
      openSiteInterior(stop.interior.siteId, stop.interior.floor);
    }
  };

  const closeLotInterior = () => {
    controllerRef.current?.closeInterior();
    setInteriorView(null);
    setInteriorError(null);
    setRoomLabels([]);
  };

  const chooseInteriorFloor = (floor: number) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.setInteriorFloor(floor);
    const view = ctrl.interior;
    setInteriorView(view);
    const selectedFloor = view?.floors.find(
      (candidate) => candidate.index === floor
    );
    if (view && selectedFloor) {
      flyToSpec({
        x: view.center[0],
        z: view.center[1],
        targetY: selectedFloor.y + 1.1,
        distance: Math.max(26, Math.max(view.w, view.d) * 1.85 + 12),
        pitch: -50,
        heading: 24 + (view.rot * 180) / Math.PI,
      });
    }
  };

  const frameRouteFromAbove = () => {
    const ctrl = controllerRef.current;
    if (!ctrl) return false;
    const bounds = ctrl.getSelectedRouteBounds();
    if (!bounds) return false;
    closeLotInterior();
    setFollowSelected(false);
    flyToSpec({
      x: bounds.centerX,
      z: bounds.centerZ,
      targetY: bounds.centerY,
      distance: bounds.recommendedDistance,
      pitch: -72,
      heading: 18,
    });
    return true;
  };

  const buildTalkPersona = (
    person: Person,
    opts: {
      ref: string;
      x?: number;
      z?: number;
      activity?: string;
      carrying?: string | null;
      schedule?: DayPlanStop[];
      economy?: AgentEconomySnapshot;
    }
  ): TalkPersona => {
    const ctrl = controllerRef.current;
    const yr = ctrl ? Math.round(ctrl.year) : year;
    const hr = ctrl ? ctrl.hour : displayHour;
    const px = opts.x ?? controlsRef.current?.target.x ?? 0;
    const pz = opts.z ?? controlsRef.current?.target.z ?? 0;

    // Nearest standing landmarks (same pattern as mused/city/client/src/city/CityView.tsx)
    const nearby = ctrl
      ? ctrl.city.sites
          .filter((s) => yr >= s.from && yr < s.to)
          .sort(
            (a, b) =>
              Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz)
          )
          .slice(0, 8)
          .map((s) => `${s.name} (${s.type.replace(/_/g, " ")})`)
      : [];

    // Recent historical events from rome.json within last 35 years
    const recent_events = ctrl?.plan.timeline?.events
      ? ctrl.plan.timeline.events
          .filter((e) => e.year <= yr && e.year >= yr - 35)
          .slice(-8)
          .map((e) => ({ year: e.year, title: e.title }))
      : [];

    const cit = person.citizen;
    const econ = opts.economy;
    const cal = econ?.calendar ?? ctrl?.calendar;
    const facts: string[] = [];
    if (cal) {
      facts.push(
        `Today in Rome: ${cal.seasonLabel} — ${cal.dayLabel} (daytime hora = ${cal.dayHoraMinutes} min${cal.mareClausum ? "; Mare Clausum winter shipping closure in effect" : ""})`
      );
      facts.push(`Word on the streets today: ${cal.gossipHeadline}`);
    }
    if (cit) {
      facts.push(formatLifespan(cit));
      facts.push(`Gens ${cit.gensName} (Generation ${cit.generation})`);
      facts.push(`Religion: ${cit.religion}`);
      if (cit.gensTrait) facts.push(`Family tradition: ${cit.gensTrait}`);
      if (cit.roomTradition) facts.push(`House room history: ${cit.roomTradition}`);
      if (cit.dailyWorry) facts.push(`Current worry: ${cit.dailyWorry}`);
      if (cit.typicalFood) facts.push(`Typical daily meal: ${cit.typicalFood}`);
      if (cit.father) facts.push(`Father: ${cit.father.name} (${formatYear(cit.father.birthYear)}–${formatYear(cit.father.deathYear)})`);
      if (cit.mother) facts.push(`Mother: ${cit.mother.name}`);
      if (cit.spouse) facts.push(`Spouse: ${cit.spouse.name}`);
      if (cit.children.length) {
        facts.push(`Children: ${cit.children.map((ch) => ch.name).join(", ")}`);
      }
    }
    if (econ) {
      facts.push(
        `Purse / stores right now: ${econ.purseFormatted} (${econ.wealthTier}; earned ${econ.earnedTodayFormatted}, spent ${econ.spentTodayFormatted} today)`
      );
      if (econ.collegium) facts.push(`Guild / order: ${econ.collegium}`);
      if (econ.faction) facts.push(`Civic / faction loyalty: ${econ.faction}`);
      if (econ.vicus) facts.push(`Neighborhood shrine / quarter: ${econ.vicus}`);
      if (econ.debtSummary) facts.push(`Debt standing: ${econ.debtSummary}`);
      if (econ.coinage.crisisLabel) {
        facts.push(`Current economic shock: ${econ.coinage.crisisLabel} (prices at ~${Math.round(econ.coinage.crisisMultiplier * 100)}%)`);
      }
      if (econ.items.length) {
        facts.push(
          `Personal inventory carried today: ${econ.items.slice(0, 6).map((it) => (it.qty > 1 ? `${it.qty}× ${it.name}` : it.name)).join("; ")}`
        );
      }
      if (econ.socialGraph.length) {
        facts.push(
          `Living social circle in Rome: ${econ.socialGraph.slice(0, 5).map((e) => `${e.targetName} (${e.label})`).join("; ")}`
        );
      }
      if (econ.encountersToday.length) {
        const lastEnc = econ.encountersToday[econ.encountersToday.length - 1];
        facts.push(`Recent encounter (${formatClock(lastEnc.hour)}): ${lastEnc.note}`);
      }
      if (econ.ledgerToday.length) {
        const lastTx = econ.ledgerToday[econ.ledgerToday.length - 1];
        facts.push(`Recent transaction (${formatClock(lastTx.hour)}): ${lastTx.summary} (${lastTx.formattedAmount})`);
      }
    }
    const districtRumors = sharedRumorsRef.current
      .filter((r) => r.year === yr)
      .slice(-2);
    for (const r of districtRumors) {
      facts.push(r.text);
    }
    if (opts.schedule?.length) {
      for (const stop of opts.schedule.slice(0, 5)) {
        facts.push(
          `${formatClock(stop.from)}–${formatClock(stop.to)} (${stop.horaLabel}): ${stop.interior.roomShown} at ${stop.label}`
        );
      }
    }

    const localLineage: string[] = [];
    if (cit) {
      if (cit.grandparents.length) {
        localLineage.push(
          `Grandparents: ${cit.grandparents.map((g) => `${g.name} (${formatYear(g.birthYear)}–${formatYear(g.deathYear)})`).join(", ")}`
        );
      }
      if (cit.father) {
        localLineage.push(
          `Father: ${cit.father.name} (${formatYear(cit.father.birthYear)}–${formatYear(cit.father.deathYear)})`
        );
      }
      if (cit.mother) {
        localLineage.push(
          `Mother: ${cit.mother.name} (${formatYear(cit.mother.birthYear)}–${formatYear(cit.mother.deathYear)})`
        );
      }
      if (cit.spouse) {
        localLineage.push(
          `Spouse: ${cit.spouse.name} (${formatYear(cit.spouse.birthYear)}–${formatYear(cit.spouse.deathYear)})`
        );
      }
      if (cit.siblings.length) {
        localLineage.push(
          `Siblings: ${cit.siblings.map((s) => `${s.name} (${formatYear(s.birthYear)}–${formatYear(s.deathYear)})`).join(", ")}`
        );
      }
      if (cit.children.length) {
        localLineage.push(
          `Children: ${cit.children.map((c) => `${c.name} (${formatYear(c.birthYear)}–${formatYear(c.deathYear)})`).join(", ")}`
        );
      }
    }

    return {
      name: person.name,
      called: person.given,
      age: person.age,
      sex: person.sex === "f" ? "woman" : "man",
      occupation: person.occupation,
      social_class: person.status,
      home: person.home,
      workplace: person.work,
      family: person.family,
      activity_now: opts.activity,
      carrying: opts.carrying ?? undefined,
      year: yr,
      era_name: ctrl?.city.era.name ?? cityStats.eraName,
      culture: ctrl?.city.era.culture ?? "roman",
      city_name: "Rome",
      ref: opts.ref,
      clock: formatClock(hr),
      nearby,
      recent_events,
      facts: facts.slice(0, 22),
      localLifespan: cit ? formatLifespan(cit) : undefined,
      localLineage,
      localPurse: econ
        ? `${econ.purseFormatted} (${econ.wealthTier}${econ.collegium ? ` · ${econ.collegium}` : ""})`
        : undefined,
      localFaction: econ?.faction,
      localVicus: econ?.vicus,
      localCalendar: cal ? `${cal.seasonLabel} · ${cal.dayLabel}` : undefined,
      localInventory: econ?.items.map((it) =>
        it.qty > 1 ? `${it.qty}× ${it.name}` : it.name
      ),
      localSocialGraph: econ?.socialGraph.map(
        (e) => `${e.targetName} — ${e.label}`
      ),
      localSchedule: opts.schedule?.map((st) => ({
        time: `${formatClock(st.from)}–${formatClock(st.to)}`,
        room: st.interior.roomShown,
        place: st.labelShown,
        note: st.note,
      })),
    };
  };

  const selectAgent = (agentIndex: number, flyOverhead = false, flyToPerson = false) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return false;
    closeLotInterior();
    const picked = ctrl.selectPerson(agentIndex);
    if (!picked || picked.kind !== "person") return false;
    liveRef.current.selectedAgentIndex = picked.index;
    setSelection(picked);
    setTalkState(null);
    if (flyOverhead) {
      frameRouteFromAbove();
    } else if (flyToPerson) {
      setFollowSelected(false);
      flyToSpec({
        x: picked.x,
        z: picked.z,
        targetY: picked.y + 1.2,
        distance: 58,
        pitch: -36,
        heading: 26,
      });
    }
    return true;
  };

  const meetNearestResident = (flyOverhead = false) => {
    const ctrl = controllerRef.current;
    const target = controlsRef.current?.target;
    if (!ctrl) return false;
    closeLotInterior();
    const picked = ctrl.selectNearestResident(target?.x ?? 0, target?.z ?? 0);
    if (!picked || picked.kind !== "person") return false;
    liveRef.current.selectedAgentIndex = picked.index;
    setSelection(picked);
    setTalkState(null);
    if (flyOverhead) frameRouteFromAbove();
    return true;
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    registerAllTinyGladeArtShards();

    let disposed = false;
    let rafId = 0;

    const params = new URLSearchParams(window.location.search);
    const numberParam = (name: string): number | null => {
      const raw = params.get(name);
      if (raw === null || raw.trim() === "") return null;
      const value = Number(raw);
      return Number.isFinite(value) ? value : null;
    };
    const yearParam = numberParam("year");
    const hourParam = numberParam("hour");
    const freezeParam = params.get("freeze") === "1";
    const clockParam = params.get("clock");
    if (yearParam !== null)
      liveRef.current.year = Math.max(
        MIN_YEAR,
        Math.min(MAX_YEAR, Math.round(yearParam))
      );
    if (hourParam !== null)
      liveRef.current.initialHour = ((hourParam % 24) + 24) % 24;
    if (freezeParam) liveRef.current.isPaused = true;
    const startLive =
      clockParam === "live" || (hourParam === null && !freezeParam && clockParam !== "local");
    liveRef.current.clockMode = startLive ? "live" : "local";
    const hudRaw = params.get("hud");
    const wantHudHidden = hudRaw === "0" || hudRaw === "false" || hudRaw === "off";
    const labelsRaw = params.get("labels");
    const wantLabels =
      labelsRaw === "1" || labelsRaw === "true" || labelsRaw === "on"
        ? true
        : labelsRaw === "0" || labelsRaw === "false" || labelsRaw === "off"
          ? false
          : !wantHudHidden;
    liveRef.current.showLabels = wantLabels;
    setShowLabels(wantLabels);
    if (wantHudHidden && host.parentElement) {
      host.parentElement.setAttribute("data-hud", "off");
    }
    const uiParam = params.get("ui");
    let storedTheme: string | null = null;
    try {
      storedTheme = window.localStorage.getItem(HUD_THEME_STORAGE_KEY);
    } catch {
      // storage can be blocked: the default skin is used
    }
    const startTheme = isHudThemeId(uiParam)
      ? uiParam
      : isHudThemeId(storedTheme)
        ? storedTheme
        : null;
    if (startTheme) setHudTheme(startTheme);
    const startWalking = params.get("mode") === "walk";
    const camParam = (params.get("cam") ?? "").split(",").map(Number);
    const camSpec: MusedCityCameraSpec | null =
      camParam.length >= 3 && camParam.every(Number.isFinite)
        ? {
            x: camParam[0],
            z: camParam[1],
            distance: camParam[2],
            pitch: camParam[3] ?? -36,
            heading: camParam[4] ?? 24,
          }
        : null;
    const viewParam =
      ROME_PRESETS.find((preset) => preset.id === params.get("view")) ?? null;
    let smoothedFps = 0;

    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 1.5, 76000);
    cameraRef.current = camera;

    const controls = new MapControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 20;
    controls.maxDistance = Math.min(8800, ROME_PLAN_RADIUS * 1.95);
    controls.maxPolarAngle = Math.PI * 0.475;
    controlsRef.current = controls;

    const cancelFly = () => {
      liveRef.current.animatingCam = false;
    };
    controls.addEventListener("start", cancelFly);

    const post = createTinyGladeCityPostPipeline(
      renderer,
      scene,
      width,
      height,
      dpr
    );

    const rigFactory = createRomanCharacterRigFactory();
    const heroGroup = new THREE.Group();
    heroGroup.name = "Rome_R15_Hero_Citizens";
    scene.add(heroGroup);
    const heroCitizens: HeroCitizenInstance[] = HERO_ROLES.map((spec, idx) => {
      const actor = rigFactory.createActor(spec.role, 300 + idx * 17);
      heroGroup.add(actor.root);
      return {
        actor,
        anim: spec.anim,
        agentIndex: -1,
        speed: spec.speed,
        phase: idx * 0.85,
      };
    });
    heroCitizensRef.current = heroCitizens;

    // The street-level player and the named historical figures use the same blocky rig.
    const playerActor = rigFactory.createActor("vilicus", 4242);
    playerActor.root.name = "Rome_Player";
    scene.add(playerActor.root);
    const stage = new NotableStage(rigFactory);
    scene.add(stage.group);
    stageRef.current = stage;

    let cityCtrl: MusedCitySceneController | null = null;
    let pointerDownPos: { x: number; y: number } | null = null;

    const walkSurface = new WalkSurface();
    // Bridges are drawn along their paths, not as footprints: remember where they run so the player
    // can cross the river, and how high their decks stand (the engine sets them from the banks).
    let bridgeEra = "";
    let bridges: {
      pts: [number, number][];
      half: number;
      from: number;
      to: number;
      deck: number;
    }[] = [];
    const bridgeDeckAt = (x: number, z: number): number | null => {
      const ctrl = cityCtrl;
      if (!ctrl) return null;
      if (bridgeEra !== ctrl.city.era.id) {
        bridgeEra = ctrl.city.era.id;
        bridges = (ctrl.plan.landmarks ?? [])
          .filter((lm) => lm.type === "bridge" && (lm.points?.length ?? 0) >= 2)
          .map((lm) => {
            const pts = (lm.points ?? []).map((p) => toLocal(ctrl.frame, p));
            const first = pts[0];
            const last = pts[pts.length - 1];
            return {
              pts,
              half: (lm.width_m ?? 10) / 2 + 0.4,
              from: lm.begun ?? lm.from ?? -100000,
              to: lm.to ?? 100000,
              deck:
                Math.max(
                  ctrl.heightAt(first[0], first[1]),
                  ctrl.heightAt(last[0], last[1])
                ) + (lm.height_m === undefined ? 2 : 0),
            };
          });
      }
      const yr = ctrl.year;
      for (const b of bridges) {
        if (yr < b.from || yr >= b.to) continue;
        for (let i = 1; i < b.pts.length; i++) {
          if (distToSegment([x, z], b.pts[i - 1], b.pts[i]) <= b.half) return b.deck;
        }
      }
      return null;
    };
    /** The visible surface under the walker: paving slabs, steps and bridge decks, else the terrain. */
    const groundAt = (x: number, z: number) => {
      const ctrl = cityCtrl;
      if (!ctrl) return 0;
      const base = ctrl.heightAt(x, z);
      const feet = walk.grounded ? Math.max(walk.position.y, base) : base;
      const deck = bridgeDeckAt(x, z);
      const ceiling = Math.max(feet + 0.6, deck !== null ? deck + 0.3 : -Infinity);
      const top = walkSurface.highestBelow(ctrl, x, z, ceiling);
      if (top !== null) return Math.max(base, top);
      return deck !== null ? Math.max(base, deck) : base;
    };
    /** Where to set someone down from the air: the lowest surface that is not under the ground. */
    const settleAt = (x: number, z: number) => {
      const ctrl = cityCtrl;
      if (!ctrl) return 0;
      const base = ctrl.heightAt(x, z);
      const top = walkSurface.lowestAbove(ctrl, x, z, base - 0.3);
      if (top !== null) return Math.max(base, top);
      const deck = bridgeDeckAt(x, z);
      return deck !== null ? Math.max(base, deck) : base;
    };
    // Where the player cannot stand: inside a house, inside a solid monument, or in the river
    // (bridges carry them over). Footprints only: porticoes, arenas and baths stay open.
    const walkBlocked = (x: number, z: number) => {
      const ctrl = cityCtrl;
      if (!ctrl) return false;
      const yr = Math.round(ctrl.year);
      if (ctrl.places.lotAt(x, z, yr) >= 0) return true;
      let onBridge = false;
      for (const s of ctrl.city.sites) {
        if (yr < s.from || yr >= s.to) continue;
        const dx = x - s.x;
        const dz = z - s.z;
        const reach = Math.max(s.L, s.W) * 0.75;
        if (dx * dx + dz * dz > reach * reach) continue;
        const c = Math.cos(-s.rot);
        const sn = Math.sin(-s.rot);
        const u = dx * c - dz * sn;
        const v = dx * sn + dz * c;
        if (Math.abs(u) > s.L / 2 || Math.abs(v) > s.W / 2) continue;
        if (s.type === "bridge") onBridge = true;
        else if (SOLID_SITE_TYPES.has(s.type) && yr >= s.built) return true;
      }
      if (!onBridge && bridgeDeckAt(x, z) !== null) onBridge = true;
      if (onBridge) return false;
      if (ctrl.city.wetAt([x, z])) return true;
      // a platform edge or counter at chest height: walk round to its steps
      return (
        walk.grounded &&
        walkSurface.anyBetween(ctrl, x, z, walk.position.y + 0.6, walk.position.y + 1.9)
      );
    };
    const walk: WalkController = new WalkController(
      {
        camera,
        dom: renderer.domElement,
        heightAt: groundAt,
        spawnHeightAt: settleAt,
        blocked: walkBlocked,
      },
      playerActor
    );
    walk.setInteractHandler(() => interactRef.current?.());
    walkRef.current = walk;

    const rebindHeroes = () => {
      if (!cityCtrl) return;
      const heroAgents = new Set<number>();
      const cx = controls.target.x;
      const cz = controls.target.z;
      heroCitizens.forEach((hero, index) => {
        const angle = (index / heroCitizens.length) * Math.PI * 2;
        const radius = 18 + (index % 4) * 16;
        const x = cx + Math.cos(angle) * radius;
        const z = cz + Math.sin(angle) * radius;
        hero.agentIndex = cityCtrl!.crowd.nearest(x, z, 1200, heroAgents);
        hero.actor.root.visible = hero.agentIndex >= 0;
        if (hero.agentIndex >= 0) heroAgents.add(hero.agentIndex);
      });
      cityCtrl.setHeroAgents(heroAgents);
    };
    rebindHeroesRef.current = rebindHeroes;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos || !cityCtrl) return;
      if (walk.enabled) {
        // on foot the pointer turns the view; people are met with the interact key
        pointerDownPos = null;
        return;
      }
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (moved > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const picked = cityCtrl.pick(
        e.clientX - rect.left,
        e.clientY - rect.top,
        camera,
        rect.width,
        rect.height
      );
      if (picked?.kind !== "person") {
        cityCtrl.closeInterior();
        setInteriorView(null);
        setRoomLabels([]);
        liveRef.current.selectedAgentIndex = -1;
        setFollowSelected(false);
        setRouteBadges([]);
      } else {
        liveRef.current.selectedAgentIndex = picked.index;
      }
      setSelection(picked);
      setTalkState(null);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    Promise.all([loadMusedCityPlan("rome"), fetchBakedWorldState("rome")])
      .then(async ([plan, worldState]) => {
        if (disposed) return;
        const tl = timelineOf(plan);
        const initialEra = eraAt(tl, liveRef.current.year);
        if (liveRef.current.clockMode === "live") {
          liveRef.current.clockOffsetMs = worldState.worldClock.serverNowMs - Date.now();
        }
        const initialCity = await fetchBakedEra(
          worldState.manifest,
          worldState.assetBaseUrl,
          initialEra.id
        );
        if (disposed) return;
        cityCtrl = buildMusedCityScene(plan, {
          initialCity,
          bakedOnly: true,
          loadBakedEra: (eraId) =>
            fetchBakedEra(worldState.manifest, worldState.assetBaseUrl, eraId),
          year: liveRef.current.year,
          hour: liveRef.current.clockMode === "local" ? liveRef.current.initialHour : undefined,
          clockMode: liveRef.current.clockMode,
          clockOffsetMs: liveRef.current.clockOffsetMs,
          daySeconds: worldState.worldClock.daySeconds,
          maxPeople: 1600,
          shadowMapSize: 2048,
        });
        controllerRef.current = cityCtrl;
        scene.fog = cityCtrl.fog;
        scene.background = cityCtrl.horizonColor;
        scene.add(cityCtrl.group);

        const forumSite = cityCtrl.city.sites.find(
          (s) => s.id === "a-forum-square"
        );
        const initTarget = new THREE.Vector3();
        cityCtrl.placeCamera(
          camera,
          {
            x: forumSite?.x ?? 0,
            z: forumSite?.z ?? 0,
            distance: 215,
            pitch: -38,
            heading: 32,
          },
          initTarget
        );
        controls.target.copy(initTarget);
        controls.update();
        rebindHeroes();

        const builtCtrl = cityCtrl;
        const jumpTo = (spec: MusedCityCameraSpec, landmarkId?: string) => {
          const site = landmarkId
            ? builtCtrl.city.sites.find((s) => s.id === landmarkId)
            : undefined;
          const target = new THREE.Vector3();
          builtCtrl.placeCamera(
            camera,
            site ? { ...spec, x: site.x, z: site.z } : spec,
            target
          );
          controls.target.copy(target);
          controls.update();
          liveRef.current.animatingCam = false;
        };
        if (camSpec) jumpTo(camSpec);
        else if (viewParam) jumpTo(viewParam.spec, viewParam.landmarkId);
        if (viewParam && !camSpec) setActivePresetId(viewParam.id);
        if (yearParam !== null) setYear(liveRef.current.year);
        setClockMode(liveRef.current.clockMode);
        setDisplayHour(cityCtrl.hour);
        if (liveRef.current.clockMode === "live") {
          setActiveHourId("live");
        } else {
          setActiveHourId(
            HOUR_PRESETS.find(
              (preset) =>
                Math.abs(preset.hour - cityCtrl!.hour) < 0.05
            )?.id ?? ""
          );
        }
        if (liveRef.current.isPaused) setIsPaused(true);
        if (wantHudHidden) setHudHidden(true);
        setCityPlan(plan);
        setEraId(cityCtrl.city.era.id);
        if (startWalking) setViewMode("walk");

        window.__tgReview = {
          ready: true,
          get stats() {
            return controllerRef.current?.city.stats ?? null;
          },
          get fps() {
            return Math.round(smoothedFps * 10) / 10;
          },
          get clockMode() {
            return controllerRef.current?.clockMode ?? liveRef.current.clockMode;
          },
          presets: ROME_PRESETS.map((preset) => preset.id),
          view: (presetId) => {
            const preset = ROME_PRESETS.find(
              (candidate) => candidate.id === presetId
            );
            if (!preset) return false;
            jumpTo(preset.spec, preset.landmarkId);
            setActivePresetId(preset.id);
            return true;
          },
          goto: jumpTo,
          setHour: (nextHour) => applyHourChoice(nextHour, ""),
          setClockMode: (mode) => {
            if (mode === "live") snapToLiveClock();
            else {
              liveRef.current.clockMode = "local";
              setClockMode("local");
              setActiveHourId("");
              controllerRef.current?.setClockMode("local");
            }
          },
          setCalendarDay: (dayIndex) => {
            controllerRef.current?.setCalendarDay(dayIndex);
          },
          calendar: () => controllerRef.current?.calendar ?? null,
          cityEconomy: () => controllerRef.current?.cityEconomy() ?? null,
          setYear: (nextYear) =>
            setYear(
              Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(nextYear)))
            ),
          setPaused: (paused) => {
            if (paused) {
              liveRef.current.clockMode = "local";
              setClockMode("local");
              setActiveHourId("");
              controllerRef.current?.setClockMode("local");
            }
            setIsPaused(paused);
          },
          setLabels: (visible) => setShowLabels(visible),
          selectAtlasPoint: (x, z) => {
            const ctrl = controllerRef.current;
            if (!ctrl) return false;
            const picked = ctrl.selectAtlasPoint(x, z);
            if (!picked) return false;
            ctrl.clearSelectedRoute();
            liveRef.current.selectedAgentIndex = -1;
            setFollowSelected(false);
            setRouteBadges([]);
            setSelection(picked);
            return true;
          },
          selectLotAt: (x, z) => {
            const ctrl = controllerRef.current;
            if (!ctrl) return false;
            const lotIdx = ctrl.places.lotAt(x, z, ctrl.year);
            if (lotIdx < 0) return false;
            const lot = ctrl.places.lot(lotIdx, ctrl.year, ctrl.city.era.culture);
            const f = ctrl.city.lots.f;
            ctrl.clearSelectedRoute();
            liveRef.current.selectedAgentIndex = -1;
            setFollowSelected(false);
            setRouteBadges([]);
            setSelection({
              kind: "lot",
              index: lotIdx,
              lot,
              shopEconomy: ctrl.shopEconomy(lotIdx) ?? undefined,
              x: f[lotIdx * 8],
              z: f[lotIdx * 8 + 1],
            });
            return true;
          },
          selectResident: (agentIndex) => {
            if (agentIndex !== undefined) return selectAgent(agentIndex, false);
            return meetNearestResident(false);
          },
          viewRouteOverhead: () => {
            const ctrl = controllerRef.current;
            if (!ctrl) return false;
            const bounds = ctrl.getSelectedRouteBounds();
            if (!bounds) return false;
            ctrl.closeInterior();
            setInteriorView(null);
            setRoomLabels([]);
            jumpTo({
              x: bounds.centerX,
              z: bounds.centerZ,
              targetY: bounds.centerY,
              distance: bounds.recommendedDistance,
              pitch: -74,
              heading: 18,
            });
            return true;
          },
          openInterior: (lotOrSite, floor = 0) => {
            const ctrl = controllerRef.current;
            if (!ctrl) return false;
            const view = ctrl.openInterior(lotOrSite, floor);
            if (!view) return false;
            setInteriorView(view);
            const fl = view.floors.find((f) => f.index === view.activeFloor);
            jumpTo({
              x: view.center[0],
              z: view.center[1],
              targetY: (fl?.y ?? ctrl.heightAt(view.center[0], view.center[1])) + 1.1,
              distance: Math.max(30, Math.max(view.w, view.d) * 1.85 + 12),
              pitch: -52,
              heading: 24 + (view.rot * 180) / Math.PI,
            });
            return true;
          },
          closeInterior: () => closeLotInterior(),
          openTalk: () => {
            const ctrl = controllerRef.current;
            if (!ctrl) return false;
            const idx =
              liveRef.current.selectedAgentIndex >= 0
                ? liveRef.current.selectedAgentIndex
                : ctrl.crowd.nearestActive(
                    controls.target.x,
                    controls.target.z,
                    2500
                  );
            if (idx < 0) return false;
            const picked = ctrl.selectPerson(idx);
            if (!picked || picked.kind !== "person") return false;
            liveRef.current.selectedAgentIndex = picked.index;
            setSelection(picked);
            setTalkState({
              who: "resident",
              agentIndex: picked.index,
              persona: buildTalkPersona(picked.person, {
                ref: picked.person.citizen?.code ?? `agent-${picked.index}`,
                x: picked.x,
                z: picked.z,
                activity: picked.activity,
                carrying: picked.carrying,
                schedule: picked.schedule,
                economy: picked.economy,
              }),
            });
            return true;
          },
          setTheme: (theme) => {
            if (!isHudThemeId(theme)) return false;
            setHudTheme(theme);
            return true;
          },
          setViewMode: (mode) => setViewMode(mode),
          openTimeMachine: (open = true) => {
            liveRef.current.suspended = open;
            setTimeMachineOpen(open);
          },
          walkState: () =>
            walk.enabled
              ? {
                  ...walk.snapshot(),
                  camera: camera.position.toArray().map((v) => Math.round(v * 100) / 100),
                  actorVisible: playerActor.root.visible,
                  actorY: playerActor.root.position.y,
                  terrain: cityCtrl ? cityCtrl.heightAt(walk.position.x, walk.position.z) : 0,
                }
              : null,
          walkTo: (x, z) => walk.teleport(x, z),
          renderInfo: () => ({
            calls: renderer.info.render.calls,
            triangles: renderer.info.render.triangles,
            geometries: renderer.info.memory.geometries,
            textures: renderer.info.memory.textures,
          }),
        };

        refreshStats(cityCtrl, cityCtrl.year);
        // Refresh stats again once the 266k Roman summary finishes loading
        cityCtrl.demographics.loadSummary().then(() => {
          if (!disposed && cityCtrl) refreshStats(cityCtrl, cityCtrl.year);
        });
        setIsLoaded(true);
      })
      .catch((error: unknown) => {
        if (disposed) return;
        console.error("Unable to load Tiny Glade Rome", error);
        setLoadFailed(true);
      });

    const onResize = () => {
      if (!host) return;
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(w, h);
      post.setSize(w, h, nextDpr);
    };
    window.addEventListener("resize", onResize);

    let lastNow: number | null = null;
    let simElapsed = 0;
    let uiSyncAccum = 0;
    let heroRebindAccum = 0;
    const sunDirVec = new THREE.Vector3();

    const tick = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      if (liveRef.current.suspended) {
        lastNow = now;
        return;
      }
      if (lastNow === null) lastNow = now;
      const frameSeconds = Math.max(0, (now - lastNow) * 0.001);
      if (frameSeconds > 0)
        smoothedFps = smoothedFps
          ? smoothedFps * 0.9 + (1 / frameSeconds) * 0.1
          : 1 / frameSeconds;
      const rawDt = Math.min(0.05, frameSeconds);
      lastNow = now;
      const dt = liveRef.current.isPaused ? 0 : rawDt;
      simElapsed += dt;

      const walking = walk.enabled;
      if (walking) {
        walk.update(rawDt, now * 0.001);
        controls.target.copy(walk.position);
      } else if (liveRef.current.animatingCam) {
        const alpha = 1 - Math.exp(-5.0 * Math.max(0.016, rawDt));
        camera.position.lerp(liveRef.current.desiredPos, alpha);
        controls.target.lerp(liveRef.current.desiredTarget, alpha);
        if (
          camera.position.distanceTo(liveRef.current.desiredPos) < 0.8 &&
          controls.target.distanceTo(liveRef.current.desiredTarget) < 0.8
        ) {
          liveRef.current.animatingCam = false;
        }
      } else if (cityCtrl && liveRef.current.followAgentIndex >= 0) {
        const pos = cityCtrl.crowd.position(liveRef.current.followAgentIndex);
        if (pos) {
          const offset = camera.position.clone().sub(controls.target);
          controls.target.lerp(pos, Math.min(1, rawDt * 6));
          camera.position.copy(controls.target).add(offset);
        }
      }
      if (!walking) controls.update();

      if (cityCtrl) {
        // Advance the live 24-hour Roman clock smoothly (no longer overwritten every frame!)
        cityCtrl.update(dt, camera, controls.target);

        const curHour = cityCtrl.hour;
        const hourRad = ((curHour - 6) / 12) * Math.PI;
        const elev = Math.sin(hourRad);
        sunDirVec
          .set(Math.cos(hourRad), Math.max(-0.35, elev), 0.45)
          .normalize();
        const dayFactor = Math.max(0, Math.min(1, elev * 2.5 + 0.25));

        const camDist = walking ? 6 : camera.position.distanceTo(controls.target);
        heroGroup.visible = camDist < 420 && liveRef.current.year <= 600;
        stage.sync(cityCtrl, cityCtrl.year, walkBlocked);
        stage.group.visible = camDist < 900;
        if (stage.group.visible) stage.update(dt, simElapsed, settleAt);
        if (walking) {
          // keep the detailed figures gathered round the player as they move through the city
          heroRebindAccum += rawDt;
          if (heroRebindAccum > 3) {
            heroRebindAccum = 0;
            rebindHeroes();
          }
        }
        if (heroGroup.visible || stage.group.visible || walking) {
          rigFactory.sharedUniforms.uSunDir.value.copy(sunDirVec);
          if (cityCtrl.sunLight) {
            rigFactory.sharedUniforms.uSunColor.value.copy(
              cityCtrl.sunLight.color
            );
            rigFactory.sharedUniforms.uSunIntensity.value = Math.min(
              2.2,
              cityCtrl.sunLight.intensity * 0.55
            );
          }
          rigFactory.sharedUniforms.uFogColor.value.copy(cityCtrl.horizonColor);
        }
        if (heroGroup.visible) {
          const heroAnimClock =
            cityCtrl.clockMode === "live" && dt > 0
              ? worldAnimSecondsAt(Date.now() + liveRef.current.clockOffsetMs)
              : simElapsed;

          for (const hc of heroCitizens) {
            const info = cityCtrl.crowd.agentInfo(hc.agentIndex);
            if (!info || !info.active) {
              hc.actor.root.visible = false;
              continue;
            }
            hc.actor.root.visible = true;
            hc.actor.root.position.set(info.x, info.y, info.z);
            hc.actor.root.rotation.y = info.heading;
            hc.actor.applyPose(dt, {
              anim: info.walking ? "walk" : info.talking ? "chat" : hc.anim,
              time: heroAnimClock + hc.phase,
              moveSpeed: info.walking ? hc.speed : 0,
              lookYaw: Math.sin(heroAnimClock * 0.7 + hc.phase) * 0.22,
              lookPitch: 0,
              phase: hc.phase,
            });
          }
        }

        // Project floating overhead route pins & cutaway room labels at ~15Hz for crisp HUD alignment
        uiSyncAccum += rawDt;
        if (uiSyncAccum >= 0.08) {
          uiSyncAccum = 0;
          const cw = host.clientWidth || window.innerWidth;
          const ch = host.clientHeight || window.innerHeight;
          setDisplayHour(curHour);
          if (liveRef.current.selectedAgentIndex >= 0 && !cityCtrl.interior) {
            setRouteBadges(cityCtrl.projectSelectedRouteBadges(camera, cw, ch));
          } else {
            setRouteBadges((prev) => (prev.length ? [] : prev));
          }
          if (cityCtrl.interior) {
            setRoomLabels(cityCtrl.projectInteriorRoomLabels(camera, cw, ch));
            setAtlasLabels((prev) => (prev.length ? [] : prev));
          } else {
            setRoomLabels((prev) => (prev.length ? [] : prev));
            if (liveRef.current.showLabels && !walking) {
              setAtlasLabels(cityCtrl.projectAtlasLabels(camera, cw, ch));
            } else {
              setAtlasLabels((prev) => (prev.length ? [] : prev));
            }
          }
        }

        post.updateAndRender({
          camera,
          sunLight: cityCtrl.sunLight,
          sunDirection: sunDirVec,
          dayFactor,
          focusTarget: controls.target,
          elapsed: simElapsed,
          tiltShift: walking ? 0 : liveRef.current.tiltShift,
          sunbeamsIntensity: liveRef.current.sunbeams,
        });
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      delete window.__tgReview;
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.removeEventListener("start", cancelFly);
      controls.dispose();
      walk.dispose();
      walkSurface.reset();
      stage.dispose();
      walkRef.current = null;
      stageRef.current = null;
      cityCtrl?.dispose();
      rigFactory.dispose();
      post.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const goToTourStop = (idx: number) => {
    if (!tour) return;
    const clamped = (idx + tour.stops.length) % tour.stops.length;
    setTourStopIdx(clamped);
    const stop = tour.stops[clamped];
    if (year !== 320) commitYear(320);
    flyToSpec(
      {
        x: stop.x,
        z: stop.z,
        distance: stop.camera?.distance ?? 195,
        pitch: stop.camera?.pitch ?? -36,
        heading: stop.camera?.heading ?? 28,
      },
      stop.landmark
    );
  };

  const openGuideTalk = () => {
    if (!tour) return;
    const stop = tour.stops[tourStopIdx];
    const guidePerson: Person = {
      name: tour.guide.name,
      given: tour.guide.name.split(" ")[0],
      sex: "f",
      age: 34,
      status: "citizen",
      occupation: tour.guide.occupation,
      family: "Born and raised in the Subura; her father kept a bookshop on the Argiletum",
      home: "an insula near the Clivus Suburanus in the Subura",
    };
    setTalkState({
      who: "guide",
      persona: buildTalkPersona(guidePerson, {
        ref: "guide",
        x: stop?.x,
        z: stop?.z,
        activity: stop
          ? `guiding a visitor around ${stop.title}`
          : "guiding a visitor through Rome",
      }),
    });
  };

  // --- HUD wiring -----------------------------------------------------------------------------------------

  /** Change the year. Crossing into another era fetches its canonical pre-baked world bundle. */
  const commitYear = (nextYear: number) => {
    const clamped = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(nextYear)));
    if (clamped === year) return;
    const ctrl = controllerRef.current;
    if (ctrl && eraAt(ctrl.timeline, clamped).id !== ctrl.city.era.id) {
      setEraBusy(`Loading Rome for ${formatYear(clamped)}`);
      setYear(clamped);
    } else {
      setYear(clamped);
    }
  };

  const goToPreset = (id: string) => {
    const preset = ROME_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setActivePresetId(preset.id);
    setFollowSelected(false);
    closeLotInterior();
    flyToSpec(preset.spec, preset.landmarkId);
  };

  const setPausedFromHud = (nextPaused: boolean) => {
    if (nextPaused) {
      liveRef.current.clockMode = "local";
      setClockMode("local");
      setActiveHourId("");
      controllerRef.current?.setClockMode("local");
    }
    setIsPaused(nextPaused);
  };

  const setLocalTimeScale = (scale: number) => {
    liveRef.current.clockMode = "local";
    setClockMode("local");
    setActiveHourId("");
    controllerRef.current?.setClockMode("local");
    setIsPaused(false);
    setTimeScale(scale);
  };

  const changeViewMode = (mode: ViewMode) => {
    if (mode === "walk") {
      // street level starts clean: no dossier, cutaway or followed resident
      closeLotInterior();
      controllerRef.current?.clearSelectedRoute();
      liveRef.current.selectedAgentIndex = -1;
      setFollowSelected(false);
      setRouteBadges([]);
      setSelection(null);
      setTalkState(null);
    }
    setViewMode(mode);
  };

  const hudSelectAgent = (
    index: number,
    opts?: { fly?: boolean; follow?: boolean }
  ) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return false;
    closeLotInterior();
    if (!selectAgent(index, false)) return false;
    if (opts?.fly) {
      const pos = ctrl.crowd.position(index);
      if (pos) {
        flyToSpec({
          x: pos.x,
          z: pos.z,
          targetY: pos.y,
          distance: 70,
          pitch: -30,
          heading: 28,
        });
      }
    }
    setFollowSelected(!!opts?.follow);
    return true;
  };

  const hudTalkToAgent = (index: number) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return false;
    const picked = ctrl.selectPerson(index);
    if (!picked || picked.kind !== "person") return false;
    liveRef.current.selectedAgentIndex = picked.index;
    setSelection(picked);
    setTalkState({
      who: "resident",
      agentIndex: picked.index,
      persona: buildTalkPersona(picked.person, {
        ref: picked.person.citizen?.code ?? `agent-${picked.index}`,
        x: picked.x,
        z: picked.z,
        activity: picked.activity,
        carrying: picked.carrying,
        schedule: picked.schedule,
        economy: picked.economy,
      }),
    });
    return true;
  };

  const hudTalkToNotable = (id: string) => {
    const staged = stageRef.current?.find(id);
    if (!staged) return false;
    const who = staged.now.notable;
    const person: Person = {
      name: staged.now.name,
      given: staged.now.name.split(" ")[0],
      sex: who.sex,
      age: staged.now.age,
      status: /pope|bishop/i.test(who.title) ? "clergy" : "elite",
      occupation: who.title,
      family: who.blurb,
      home: staged.place,
    };
    const persona = buildTalkPersona(person, {
      ref: `notable-${who.id}`,
      x: staged.x,
      z: staged.z,
      activity: staged.now.status.text,
    });
    setTalkState({
      who: "resident",
      persona: {
        ...persona,
        facts: [
          who.blurb,
          ...who.facts,
          `In this year: ${staged.now.status.text}`,
          `${who.legendary ? "Traditional dates" : "Lived"} ${formatYear(who.born)} to ${formatYear(who.died)}`,
        ],
      },
    });
    return true;
  };

  const openTimeMachine = () => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    if (!isLoaded || !cam || !controls || timeMachineOpen) return;
    if (viewMode === "aerial") {
      // pull back from the streets first; the time control picks up from the whole-city view
      timeReturnRef.current = {
        pos: cam.position.clone(),
        target: controls.target.clone(),
      };
      flyToSpec({
        x: controls.target.x,
        z: controls.target.z,
        distance: 5200,
        pitch: -58,
        heading: 24,
      });
      window.setTimeout(() => {
        liveRef.current.suspended = true;
        setTimeMachineOpen(true);
      }, 700);
    } else {
      liveRef.current.suspended = true;
      setTimeMachineOpen(true);
    }
  };

  const closeTimeMachine = () => {
    liveRef.current.suspended = false;
    setTimeMachineOpen(false);
    const back = timeReturnRef.current;
    timeReturnRef.current = null;
    if (back && viewMode === "aerial") {
      liveRef.current.desiredPos.copy(back.pos);
      liveRef.current.desiredTarget.copy(back.target);
      liveRef.current.animatingCam = true;
    }
  };

  const enterYearFromTimeMachine = (nextYear: number) => {
    closeTimeMachine();
    commitYear(nextYear);
  };

  // The HUD holds one stable API object and one stable set of handlers; they reach the latest
  // closures through this ref, so the HUD re-renders only when its data changes.
  const hudActions = useRef<{
    flyToSpec: typeof flyToSpec;
    commitYear: typeof commitYear;
    goToPreset: typeof goToPreset;
    setPausedFromHud: typeof setPausedFromHud;
    setLocalTimeScale: typeof setLocalTimeScale;
    changeViewMode: typeof changeViewMode;
    hudSelectAgent: typeof hudSelectAgent;
    hudTalkToAgent: typeof hudTalkToAgent;
    hudTalkToNotable: typeof hudTalkToNotable;
    openTimeMachine: typeof openTimeMachine;
    applyHourChoice: typeof applyHourChoice;
    snapToLiveClock: typeof snapToLiveClock;
    goToTourStop: typeof goToTourStop;
    openGuideTalk: typeof openGuideTalk;
  } | null>(null);
  useEffect(() => {
    hudActions.current = {
      flyToSpec,
      commitYear,
      goToPreset,
      setPausedFromHud,
      setLocalTimeScale,
      changeViewMode,
      hudSelectAgent,
      hudTalkToAgent,
      hudTalkToNotable,
      openTimeMachine,
      applyHourChoice,
      snapToLiveClock,
      goToTourStop,
      openGuideTalk,
    };
  });

  const hudApi = useMemo<HudApi>(() => {
    const projected = new THREE.Vector3();
    return {
      getController: () => controllerRef.current,
      getView: () => {
        const cam = cameraRef.current;
        const controls = controlsRef.current;
        if (!cam || !controls) return null;
        return {
          x: controls.target.x,
          z: controls.target.z,
          distance: cam.position.distanceTo(controls.target),
          bearing: Math.atan2(
            controls.target.x - cam.position.x,
            -(controls.target.z - cam.position.z)
          ),
        };
      },
      flyTo: (spec, landmarkId) => hudActions.current?.flyToSpec(spec, landmarkId),
      selectAgent: (index, opts) =>
        hudActions.current?.hudSelectAgent(index, opts) ?? false,
      talkToAgent: (index) => hudActions.current?.hudTalkToAgent(index) ?? false,
      talkToNotable: (id) => hudActions.current?.hudTalkToNotable(id) ?? false,
      getNotables: () => stageRef.current?.list() ?? [],
      getWalk: () => {
        const walk = walkRef.current;
        return walk && walk.enabled ? walk.snapshot() : null;
      },
      setWalkEmote: (anim) => {
        if (walkRef.current) walkRef.current.emote = anim;
      },
      setInteractHandler: (handler) => {
        interactRef.current = handler;
      },
      project: (x, y, z) => {
        const cam = cameraRef.current;
        const host = hostRef.current;
        if (!cam || !host) return null;
        projected.set(x, y, z).project(cam);
        return {
          x: (projected.x * 0.5 + 0.5) * host.clientWidth,
          y: (-projected.y * 0.5 + 0.5) * host.clientHeight,
          visible:
            projected.z > -1 &&
            projected.z < 1 &&
            Math.abs(projected.x) < 1.05 &&
            Math.abs(projected.y) < 1.05,
        };
      },
    };
  }, []);

  const hudHandlers = useMemo(
    () => ({
      onTheme: (id: HudThemeId) => {
        setHudTheme(id);
        try {
          window.localStorage.setItem(HUD_THEME_STORAGE_KEY, id);
        } catch {
          // storage can be blocked: the choice simply does not persist
        }
      },
      onViewMode: (mode: ViewMode) => hudActions.current?.changeViewMode(mode),
      onYear: (y: number) => hudActions.current?.commitYear(y),
      onHour: (h: number) => hudActions.current?.applyHourChoice(h, ""),
      onLiveClock: () => hudActions.current?.snapToLiveClock(),
      onPaused: (paused: boolean) => hudActions.current?.setPausedFromHud(paused),
      onTimeScale: (scale: number) => hudActions.current?.setLocalTimeScale(scale),
      onShowFlows: (show: boolean) => setShowFlows(show),
      onShowLabels: (show: boolean) => setShowLabels(show),
      onSunbeams: (value: number) => setSunbeams(value),
      onTiltShift: (value: number) => setTiltShift(value),
      onPlace: (id: string) => hudActions.current?.goToPreset(id),
      onTourStop: (index: number) => hudActions.current?.goToTourStop(index),
      onGuideTalk: () => hudActions.current?.openGuideTalk(),
      onOpenTimeMachine: () => hudActions.current?.openTimeMachine(),
      onHideHud: () => setHudHidden(true),
    }),
    []
  );

  // The skin's stone, brick, marble and bronze are generated in the browser and handed to CSS.
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    let alive = true;
    let applied: string[] = [];
    loadThemeTextures(hudTheme).then((vars) => {
      if (!alive) return;
      applied = Object.keys(vars);
      for (const [name, value] of Object.entries(vars)) {
        shell.style.setProperty(name, value);
      }
      preloadOtherThemes(hudTheme);
    });
    return () => {
      alive = false;
      for (const name of applied) shell.style.removeProperty(name);
    };
  }, [hudTheme]);

  // Bird's-eye <-> street level: hand the camera between the map controls and the walker.
  useEffect(() => {
    const walk = walkRef.current;
    const controls = controlsRef.current;
    const cam = cameraRef.current;
    if (!walk || !controls || !cam || !isLoaded) return;
    if (viewMode === "walk") {
      if (walk.enabled) return;
      liveRef.current.animatingCam = false;
      liveRef.current.followAgentIndex = -1;
      const lookYaw = Math.atan2(
        controls.target.x - cam.position.x,
        controls.target.z - cam.position.z
      );
      controls.enabled = false;
      walk.enter(controls.target.x, controls.target.z, lookYaw);
      rebindHeroesRef.current?.();
    } else if (walk.enabled) {
      const at = walk.snapshot();
      walk.exit();
      controls.enabled = true;
      controls.target.copy(walk.position);
      hudActions.current?.flyToSpec({
        x: at.x,
        z: at.z,
        distance: 170,
        pitch: -36,
        heading: at.bearing,
      });
    }
  }, [viewMode, isLoaded]);

  // With the interface hidden, H or Escape brings it back.
  useEffect(() => {
    if (!hudHidden) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key.toLowerCase() === "h") setHudHidden(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hudHidden]);

  const selectionSummary = useMemo(() => {
    if (!selection) return null;
    switch (selection.kind) {
      case "site":
        return {
          title: selection.site.name,
          subtitle: selection.site.type.replace(/_/g, " "),
        };
      case "person":
        return {
          title: selection.person.name.split(",")[0],
          subtitle: `${selection.person.occupation} · ${selection.activityShown}`,
        };
      case "lot":
        return {
          title: selection.lot.titleShown,
          subtitle: selection.lot.district ?? "Rome",
        };
      case "atlas":
        return {
          title: selection.title,
          subtitle: selection.category.replace(/_/g, " "),
        };
      default:
        return {
          title: `${selection.flow.good} supply`,
          subtitle: `${selection.flow.from.nameShown} to ${selection.flow.to.nameShown}`,
        };
    }
  }, [selection]);

  const selectedCit =
    selection?.kind === "person" ? selection.person.citizen : undefined;

  return (
    <main
      ref={shellRef}
      className={`glade-shell ${hudFontClass}`}
      data-hud={hudHidden ? "off" : undefined}
      data-hud-theme={hudTheme}
      data-view-mode={viewMode}
      aria-label="Urbs Aeterna Tiny Glade 3D Roman City"
    >
      <div ref={hostRef} className="glade-viewport" />

      {/* 3D-Projected Overhead Day-Plan Route Pins (visible when a Roman citizen is selected) */}
      {!hudHidden && routeBadges.length > 0 && !interiorView && (
        <div
          className="glade-overlay-layer"
          aria-label="Selected citizen day-plan route stops"
        >
          {routeBadges.map(
            (badge) =>
              badge.visible && (
                <button
                  key={`${badge.buildingKey}-${badge.index}`}
                  type="button"
                  className={`glade-route-pin ${badge.isCurrent ? "is-current" : ""}`}
                  style={{
                    left: `${badge.x}px`,
                    top: `${badge.y}px`,
                    borderColor: badge.color,
                  }}
                  title={`Open interior: ${badge.room} (${badge.label})`}
                  onClick={() => {
                    if (badge.lot !== undefined)
                      openLotInterior(badge.lot, badge.floor);
                    else if (badge.siteId)
                      openSiteInterior(badge.siteId, badge.floor);
                  }}
                >
                  <span
                    className="glade-route-pin-num"
                    style={{ background: badge.color }}
                  >
                    {badge.index + 1}
                  </span>
                  <span className="glade-route-pin-copy">
                    <strong>{badge.room}</strong>
                    <small>{badge.timeSummary}</small>
                  </span>
                </button>
              )
          )}
        </div>
      )}

      {/* 3D-Projected Floating Room Labels inside Open Cutaway Interiors */}
      {!hudHidden && interiorView && roomLabels.length > 0 && (
        <div
          className="glade-overlay-layer"
          aria-label="Labeled rooms inside open Roman interior"
        >
          {roomLabels.map(
            (rl) =>
              rl.visible && (
                <div
                  key={rl.id}
                  className="glade-room-tag"
                  style={{ left: `${rl.x}px`, top: `${rl.y}px` }}
                >
                  <strong>{rl.nameShown}</strong>
                  <span className="glade-room-occ">{rl.role}</span>
                  {rl.occupantCount > 0 && (
                    <span className="glade-room-occ">
                      {rl.occupantCount} inside
                    </span>
                  )}
                </div>
              )
          )}
        </div>
      )}

      {/* 3D-Projected Urban Atlas Labels: merging villages, guild quarters, parks, streets, piazzas & shops */}
      {!hudHidden && !interiorView && showLabels && atlasLabels.length > 0 && (
        <div
          className="glade-overlay-layer"
          aria-label="Labeled Roman districts, merging villages, guild streets, piazzas, parks, and shops"
        >
          {atlasLabels.map((lbl) => (
            <button
              key={lbl.id}
              type="button"
              className={`glade-atlas-label glade-atlas-label--${lbl.kind}`}
              style={{ left: `${lbl.x}px`, top: `${lbl.y}px` }}
              title={`${lbl.name}${lbl.subtitle ? ` — ${lbl.subtitle}` : ""} (click to inspect)`}
              onClick={() => {
                const ctrl = controllerRef.current;
                if (!ctrl) return;
                ctrl.clearSelectedRoute();
                liveRef.current.selectedAgentIndex = -1;
                setFollowSelected(false);
                setRouteBadges([]);
                setTalkState(null);
                if (lbl.lotIndex !== undefined) {
                  const lot = ctrl.places.lot(lbl.lotIndex, ctrl.year, ctrl.city.era.culture);
                  setSelection({
                    kind: "lot",
                    index: lbl.lotIndex,
                    lot,
                    shopEconomy: ctrl.shopEconomy(lbl.lotIndex) ?? undefined,
                    x: lbl.worldX,
                    z: lbl.worldZ,
                  });
                } else if (lbl.siteIndex !== undefined) {
                  const site = ctrl.city.sites[lbl.siteIndex];
                  if (site) {
                    setSelection({
                      kind: "site",
                      index: lbl.siteIndex,
                      site,
                    });
                  }
                } else {
                  const picked = ctrl.selectAtlasPoint(lbl.worldX, lbl.worldZ);
                  if (picked) setSelection(picked);
                }
              }}
            >
              <strong>{lbl.name}</strong>
              {lbl.subtitle && <small>{lbl.subtitle}</small>}
            </button>
          ))}
        </div>
      )}

      {!isLoaded && !hudHidden && (
        <div
          role={loadFailed ? "alert" : "status"}
          aria-live={loadFailed ? "assertive" : "polite"}
          className="glade-loader"
        >
          <div className="glade-loader-pill">
            {!loadFailed && <span className="glade-spinner" aria-hidden="true" />}
            <span>
              {loadFailed
                ? "Rome couldn’t be loaded. Check your connection and try again."
                : "Sculpting Tiny Glade Rome across the Seven Hills…"}
            </span>
            {loadFailed && (
              <button
                type="button"
                className="glade-btn glade-btn-accent"
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      {/* Selection Dossier Card: shown when not eclipsed by an active Cutaway Interior panel */}
      {selection && !interiorView && (
        <aside
          className="glade-inspect-card glade-inspect-card-rich"
          aria-label="Selected Roman feature"
        >
          <div className="glade-popover-head">
            <div>
              <h2>
                {selection.kind === "site"
                  ? selection.site.name
                  : selection.kind === "person"
                    ? selection.person.name.split(",")[0]
                    : selection.kind === "lot"
                      ? selection.lot.titleShown
                      : selection.kind === "atlas"
                        ? selection.title
                        : `${selection.flow.good} Supply`}
              </h2>
              {selection.kind === "person" && (
                <small className="glade-subline">
                  Age {selection.person.age} · {selection.person.occupation} ·{" "}
                  {selection.person.status}
                  {selectedCit ? ` · Gens ${selectedCit.gensName}` : ""}
                </small>
              )}
              {selection.kind === "atlas" && (
                <small className="glade-subline">
                  {selection.latinTitle ? `${selection.latinTitle} · ` : ""}
                  {selection.category.replace(/_/g, " ")}
                  {selection.activePhase
                    ? ` · ${formatYear(selection.activePhase.from)}–${formatYear(selection.activePhase.to)}`
                    : ""}
                </small>
              )}
              {selection.kind === "lot" && (
                <small className="glade-subline">
                  {selection.lot.atlasZone?.name ?? selection.lot.district ?? "Rome"}
                  {selection.lot.street ? ` · ${selection.lot.street}` : ""}
                  {selection.lot.built !== undefined
                    ? ` · ${formatYear(selection.lot.built)}–${
                        selection.lot.gone !== undefined && selection.lot.gone < 2050
                          ? formatYear(selection.lot.gone)
                          : "present"
                      }`
                    : ""}
                </small>
              )}
            </div>
            <button
              type="button"
              className="glade-btn"
              onClick={() => {
                controllerRef.current?.clearSelectedRoute();
                liveRef.current.selectedAgentIndex = -1;
                setFollowSelected(false);
                setRouteBadges([]);
                setSelection(null);
                setTalkState(null);
              }}
              aria-label="Close feature card"
            >
              Close
            </button>
          </div>

          {selection.kind === "site" && (
            <div className="glade-inspect-body">
              <p>
                <strong>{selection.site.type.replace(/_/g, " ")}</strong> (
                {formatYear(selection.site.built)} –{" "}
                {selection.site.to > 2050
                  ? "present"
                  : formatYear(selection.site.to)}
                ).{" "}
                {selection.site.description ??
                  "Monumental Roman landmark on the Seven Hills."}
              </p>
              <div className="glade-action-row">
                <button
                  type="button"
                  className="glade-btn glade-btn-accent"
                  onClick={() => openSiteInterior(selection.site.id)}
                >
                  Explore Labeled Interior
                </button>
              </div>
            </div>
          )}

          {selection.kind === "person" && (
            <div className="glade-inspect-body">
              {selectedCit && (
                <div className="glade-lifespan-box">
                  <div className="glade-lifespan-head">
                    <span>
                      Born {formatYear(selectedCit.birthYear)} – Died{" "}
                      {formatYear(selectedCit.deathYear)}
                    </span>
                    <small>
                      Gen {selectedCit.generation} · {selectedCit.religion}
                    </small>
                  </div>
                  <div className="glade-lifespan-bar" aria-hidden="true">
                    <div
                      className="glade-lifespan-fill"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.min(
                            100,
                            ((year - selectedCit.birthYear) /
                              Math.max(
                                1,
                                selectedCit.deathYear - selectedCit.birthYear
                              )) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                  <small>
                    Cause of death at age{" "}
                    {selectedCit.deathYear - selectedCit.birthYear}:{" "}
                    {selectedCit.causeOfDeath}
                  </small>
                </div>
              )}

              <p style={{ margin: "0.45rem 0" }}>
                <strong>Now ({formatClock(displayHour)}):</strong>{" "}
                {selection.activityShown}.
                {selection.inside && (
                  <>
                    {" "}
                    Room: <strong>{selection.inside.roomShown}</strong> (Floor{" "}
                    {selection.inside.floor + 1}).
                  </>
                )}
              </p>

              <div className="glade-action-row">
                <button
                  type="button"
                  className="glade-btn glade-btn-accent"
                  onClick={() => frameRouteFromAbove()}
                >
                  View Route from Above
                </button>
                <button
                  type="button"
                  className="glade-btn"
                  aria-pressed={followSelected}
                  onClick={() => setFollowSelected((v) => !v)}
                >
                  {followSelected ? "Following" : "Follow"}
                </button>
                {selection.inside && (
                  <button
                    type="button"
                    className="glade-btn"
                    onClick={() => {
                      if (selection.inside?.lot !== undefined)
                        openLotInterior(
                          selection.inside.lot,
                          selection.inside.floor
                        );
                      else if (selection.inside?.siteId)
                        openSiteInterior(
                          selection.inside.siteId,
                          selection.inside.floor
                        );
                    }}
                  >
                    Enter Room
                  </button>
                )}
                <button
                  type="button"
                  className="glade-btn glade-btn-accent"
                  onClick={() =>
                    setTalkState({
                      who: "resident",
                      agentIndex: selection.index,
                      persona: buildTalkPersona(selection.person, {
                        ref:
                          selectedCit?.code ??
                          `agent-${selection.index}`,
                        x: selection.x,
                        z: selection.z,
                        activity: selection.activity,
                        carrying: selection.carrying,
                        schedule: selection.schedule,
                        economy: selection.economy,
                      }),
                    })
                  }
                >
                  Talk (civs)
                </button>
              </div>

              {/* Live Purse, Guild Standing & Personal Inventory */}
              {selection.economy && (
                <div className="glade-econ-box">
                  <div className="glade-lifespan-head">
                    <span>Purse: {selection.economy.purseFormatted}</span>
                    <small>{selection.economy.wealthTier}</small>
                  </div>
                  <div className="glade-econ-meta">
                    <span className="glade-tx-pos">
                      Earned +{selection.economy.earnedTodayFormatted}
                    </span>
                    <span className="glade-tx-neg">
                      Spent -{selection.economy.spentTodayFormatted}
                    </span>
                    <span>{selection.economy.coinage.eraLabel}</span>
                  </div>
                  {selection.economy.collegium && (
                    <small className="glade-muted-note">
                      Guild / Order: <strong>{selection.economy.collegium}</strong>
                    </small>
                  )}
                  {(selection.economy.faction || selection.economy.vicus) && (
                    <small className="glade-muted-note">
                      {selection.economy.faction && (
                        <>
                          Faction: <strong>{selection.economy.faction}</strong>
                        </>
                      )}
                      {selection.economy.faction && selection.economy.vicus && " · "}
                      {selection.economy.vicus && (
                        <>
                          Vicus: <strong>{selection.economy.vicus}</strong>
                        </>
                      )}
                    </small>
                  )}
                  <small className="glade-muted-note">
                    Calendar:{" "}
                    <strong>
                      {selection.economy.calendar.seasonLabel} ·{" "}
                      {selection.economy.calendar.dayLabel}
                    </strong>{" "}
                    (hora {selection.economy.calendar.dayHoraMinutes}m)
                  </small>
                  {selection.economy.debtSummary && (
                    <small className="glade-muted-note">
                      Credit: <strong>{selection.economy.debtSummary}</strong>
                    </small>
                  )}
                  {selection.economy.coinage.crisisLabel && (
                    <small className="glade-econ-crisis">
                      {selection.economy.coinage.crisisLabel} · prices{" "}
                      {Math.round(selection.economy.coinage.crisisMultiplier * 100)}%
                    </small>
                  )}
                </div>
              )}

              {selection.economy && selection.economy.items.length > 0 && (
                <details className="glade-genealogy" open>
                  <summary>
                    Personal Inventory ({selection.economy.items.length} items)
                  </summary>
                  <ul className="glade-rel-list">
                    {selection.economy.items.map((item) => (
                      <li key={item.id}>
                        <div>
                          <span className={`glade-rel-tag glade-inv-tag--${item.category}`}>
                            {item.category}
                          </span>{" "}
                          <strong>
                            {item.qty > 1 ? `${item.qty}× ` : ""}
                            {item.name}
                          </strong>
                          {item.acquiredAt !== undefined && (
                            <small> · {formatClock(item.acquiredAt)}</small>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {/* Live Cross-NPC Social Graph (clickable to visit any living contact in 3D Rome) */}
              {selection.economy && selection.economy.socialGraph.length > 0 && (
                <details className="glade-genealogy" open>
                  <summary>
                    Social Graph ({selection.economy.socialGraph.length} living ties)
                  </summary>
                  <ul className="glade-rel-list">
                    {selection.economy.socialGraph.map((edge) => (
                      <li key={`${edge.relation}-${edge.targetIndex}`}>
                        <div>
                          <span className={`glade-rel-tag glade-rel-tag--${edge.relation}`}>
                            {edge.relation}
                          </span>{" "}
                          <strong>{edge.targetName.split(",")[0]}</strong>
                          <small>
                            {" "}
                            · {edge.label}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="glade-mini-btn"
                          onClick={() => selectAgent(edge.targetIndex, false, true)}
                          title={`Jump to ${edge.targetName} in Rome`}
                        >
                          Visit
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              {/* Today's Real Transactions & Social Encounters */}
              {selection.economy &&
                (selection.economy.ledgerToday.length > 0 ||
                  selection.economy.encountersToday.length > 0) && (
                  <details className="glade-genealogy">
                    <summary>
                      Today’s Ledger &amp; Encounters (
                      {selection.economy.ledgerToday.length} tx ·{" "}
                      {selection.economy.encountersToday.length} met)
                    </summary>
                    <ul className="glade-rel-list">
                      {selection.economy.ledgerToday.map((ev, i) => (
                        <li key={`tx-${i}-${ev.hour}`}>
                          <div>
                            <strong>{formatClock(ev.hour)}</strong>{" "}
                            <span
                              className={
                                ev.deltaBase > 0
                                  ? "glade-tx-pos"
                                  : ev.deltaBase < 0
                                    ? "glade-tx-neg"
                                    : ""
                              }
                            >
                              {ev.formattedAmount}
                            </span>{" "}
                            · {ev.summary}
                          </div>
                        </li>
                      ))}
                      {selection.economy.encountersToday.map((enc, i) => (
                        <li key={`enc-${i}-${enc.hour}`}>
                          <div>
                            <strong>{formatClock(enc.hour)}</strong> · {enc.note}
                          </div>
                          <button
                            type="button"
                            className="glade-mini-btn"
                            onClick={() => selectAgent(enc.withIndex, false, true)}
                          >
                            Visit
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

              {/* 24-Hour Room-by-Room Roman Horae Day Plan */}
              <details className="glade-day-plan" open>
                <summary>
                  24-Hour Roman Day Plan ({selection.schedule.length} real rooms)
                </summary>
                <ol>
                  {selection.schedule.map((stop, index) => {
                    const isNow =
                      displayHour >= stop.from && displayHour < stop.to;
                    return (
                      <li
                        key={`${stop.from}-${stop.node}-${index}`}
                        className={isNow ? "is-now" : undefined}
                      >
                        <time>
                          <span
                            className="glade-act-dot"
                            style={{
                              background:
                                ACTIVITY_COLORS[stop.activity] ?? "#f3b848",
                            }}
                          />
                          {formatClock(stop.from)}–{formatClock(stop.to)}
                        </time>
                        <button
                          type="button"
                          className="glade-stop-link"
                          onClick={() => openStopInterior(stop)}
                          title={`Open ${stop.interior.roomShown} inside ${stop.labelShown}`}
                        >
                          <strong>{stop.interior.roomShown}</strong>
                          <span>
                            {stop.labelShown} · Floor {stop.interior.floor + 1}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </details>

              {/* Multi-Generational Genealogy Tree */}
              {selectedCit && (
                <details className="glade-genealogy" open>
                  <summary>
                    Genealogy · Gens {selectedCit.gensName}
                  </summary>
                  {selectedCit.gensTrait && (
                    <p className="glade-muted-note">{selectedCit.gensTrait}</p>
                  )}
                  <ul className="glade-rel-list">
                    {[
                      ...selectedCit.grandparents,
                      ...(selectedCit.father ? [selectedCit.father] : []),
                      ...(selectedCit.mother ? [selectedCit.mother] : []),
                      ...(selectedCit.spouse ? [selectedCit.spouse] : []),
                      ...selectedCit.siblings.slice(0, 2),
                      ...selectedCit.children.slice(0, 4),
                    ].map((rel) => {
                      const jumpYear = Math.max(
                        MIN_YEAR,
                        Math.min(
                          MAX_YEAR,
                          Math.round((rel.birthYear + rel.deathYear) / 2)
                        )
                      );
                      return (
                        <li key={`${rel.relation}-${rel.id}`}>
                          <div>
                            <span className="glade-rel-tag">
                              {rel.relation}
                            </span>{" "}
                            <strong>{rel.name}</strong>
                            <small>
                              {" "}
                              ({formatYear(rel.birthYear)}–
                              {formatYear(rel.deathYear)}
                              {rel.aliveAtYear && rel.ageAtYear !== undefined
                                ? ` · age ${rel.ageAtYear}`
                                : " · deceased"}
                              )
                            </small>
                          </div>
                          {!rel.aliveAtYear && (
                            <button
                              type="button"
                              className="glade-mini-btn"
                              onClick={() => commitYear(jumpYear)}
                            >
                              Visit {formatYear(jumpYear)}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              )}

              {/* Life Milestones */}
              {selectedCit && selectedCit.lifeEvents.length > 0 && (
                <details className="glade-genealogy">
                  <summary>Life Chronicle ({selectedCit.lifeEvents.length})</summary>
                  <ul className="glade-rel-list">
                    {selectedCit.lifeEvents.map((ev, i) => (
                      <li key={i}>
                        <span>
                          <strong>{formatYear(ev.year)}</strong> · {ev.event}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}

          {selection.kind === "lot" && (
            <div className="glade-inspect-body">
              <p>
                {selection.lot.titleShown} · {selection.lot.floors}{" "}
                {selection.lot.floors === 1 ? "storey" : "storeys"} in{" "}
                {selection.lot.district ?? "Rome"}
                {selection.lot.street ? ` (${selection.lot.street})` : ""}.
                {selection.lot.built !== undefined &&
                  ` Built ${formatYear(selection.lot.built)}.`}
              </p>

              {selection.lot.atlasZone && (
                <div className="glade-atlas-box">
                  <div className="glade-lifespan-head">
                    <span>{selection.lot.atlasZone.name}</span>
                    <small>{selection.lot.atlasZone.latinName}</small>
                  </div>
                  <p>{selection.lot.atlasZone.prediction}</p>
                </div>
              )}

              <div className="glade-action-row">
                <button
                  type="button"
                  className="glade-btn glade-btn-accent"
                  onClick={() => openLotInterior(selection.index)}
                >
                  Explore All {selection.lot.floors}{" "}
                  {selection.lot.floors === 1 ? "Floor" : "Floors"}
                </button>
                <button
                  type="button"
                  className="glade-btn"
                  onClick={() => {
                    const ctrl = controllerRef.current;
                    if (!ctrl) return;
                    const resident = ctrl.selectResidentForLot(selection.index);
                    if (resident && resident.kind === "person") {
                      liveRef.current.selectedAgentIndex = resident.index;
                      setSelection(resident);
                      frameRouteFromAbove();
                    }
                  }}
                >
                  Highlight Resident Route
                </button>
              </div>

              {selection.shopEconomy && (
                <div className="glade-econ-box">
                  <div className="glade-lifespan-head">
                    <span>Shop Ledger · {selection.shopEconomy.treasuryFormatted}</span>
                    <small>
                      {selection.shopEconomy.salesToday} sales ·{" "}
                      {selection.shopEconomy.deliveriesToday} carts
                    </small>
                  </div>
                  <div className="glade-econ-meta">
                    <span className="glade-tx-pos">
                      Revenue +{selection.shopEconomy.revenueTodayFormatted}
                    </span>
                    {selection.shopEconomy.stockoutsToday > 0 && (
                      <span className="glade-tx-neg">
                        {selection.shopEconomy.stockoutsToday} stockouts
                      </span>
                    )}
                    <span>{selection.shopEconomy.coinage.eraLabel}</span>
                  </div>
                  <small className="glade-muted-note">
                    {selection.shopEconomy.calendar.seasonLabel} ·{" "}
                    {selection.shopEconomy.calendar.dayLabel}
                  </small>
                  {selection.shopEconomy.coinage.crisisLabel && (
                    <small className="glade-econ-crisis">
                      {selection.shopEconomy.coinage.crisisLabel} · prices{" "}
                      {Math.round(selection.shopEconomy.coinage.crisisMultiplier * 100)}%
                    </small>
                  )}
                  {selection.shopEconomy.stock.length > 0 && (
                    <ul className="glade-stock-list">
                      {selection.shopEconomy.stock.map((st) => (
                        <li key={st.goodId}>
                          <div className="glade-stock-head">
                            <span>{st.label}</span>
                            <small>
                              {st.qty}/{st.capacity} · {st.unitPriceFormatted}
                            </small>
                          </div>
                          <div className="glade-stock-bar" aria-hidden="true">
                            <div
                              className="glade-stock-fill"
                              style={{
                                width: `${Math.round((st.qty / Math.max(1, st.capacity)) * 100)}%`,
                                background: st.color,
                              }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(selection.shopEconomy.staff.length > 0 ||
                    selection.shopEconomy.regulars.length > 0) && (
                    <div className="glade-econ-people">
                      {selection.shopEconomy.staff.slice(0, 3).map((person) => (
                        <button
                          key={`staff-${person.index}`}
                          type="button"
                          className="glade-mini-btn"
                          onClick={() => selectAgent(person.index, false, true)}
                        >
                          Staff: {person.name.split(",")[0]}
                        </button>
                      ))}
                      {selection.shopEconomy.regulars.slice(0, 4).map((person) => (
                        <button
                          key={`reg-${person.index}`}
                          type="button"
                          className="glade-mini-btn"
                          onClick={() => selectAgent(person.index, false, true)}
                        >
                          Regular: {person.name.split(",")[0]}
                        </button>
                      ))}
                    </div>
                  )}
                  {selection.shopEconomy.recentEvents.length > 0 && (
                    <details className="glade-genealogy" style={{ marginTop: 6 }}>
                      <summary>
                        Recent Sales &amp; Cart Deliveries (
                        {selection.shopEconomy.recentEvents.length})
                      </summary>
                      <ul className="glade-rel-list">
                        {selection.shopEconomy.recentEvents.map((ev, i) => (
                          <li key={`sh-ev-${i}-${ev.hour}`}>
                            <span>
                              <strong>{formatClock(ev.hour)}</strong>{" "}
                              <span
                                className={
                                  ev.deltaBase > 0
                                    ? "glade-tx-pos"
                                    : ev.deltaBase < 0
                                      ? "glade-tx-neg"
                                      : ""
                                }
                              >
                                {ev.formattedAmount}
                              </span>{" "}
                              · {ev.summary}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </div>
              )}

              {selection.lot.story && (
                <p
                  className="glade-muted-note"
                  style={{ margin: "0.45rem 0 0.5rem", lineHeight: 1.45 }}
                >
                  {selection.lot.story}
                </p>
              )}

              {selection.lot.roomsSummary &&
                selection.lot.roomsSummary.length > 0 && (
                  <details className="glade-genealogy" open>
                    <summary>
                      Labeled Rooms Inside (
                      {selection.lot.roomsSummary.reduce(
                        (sum, fl) => sum + fl.rooms.length,
                        0
                      )}{" "}
                      rooms across {selection.lot.roomsSummary.length}{" "}
                      {selection.lot.roomsSummary.length === 1
                        ? "floor"
                        : "floors"}
                      )
                    </summary>
                    {selection.lot.roomsSummary.map((fl) => (
                      <div key={fl.floor} className="glade-room-dir-floor">
                        <div className="glade-room-dir-head">
                          <strong>Floor {fl.floor + 1}</strong>
                          <button
                            type="button"
                            className="glade-mini-btn"
                            onClick={() =>
                              openLotInterior(selection.index, fl.floor)
                            }
                          >
                            Enter Floor {fl.floor + 1}
                          </button>
                        </div>
                        <ul className="glade-rel-list">
                          {fl.rooms.map((rm) => (
                            <li key={rm.id}>
                              <div>
                                <span className="glade-rel-tag">{rm.role}</span>{" "}
                                <strong>{rm.nameShown}</strong>
                                {rm.from !== undefined && rm.to !== undefined && (
                                  <small>
                                    {" "}
                                    ({formatYear(rm.from)}–{formatYear(rm.to)})
                                  </small>
                                )}
                                <p
                                  className="glade-muted-note"
                                  style={{ margin: "0.14rem 0 0" }}
                                >
                                  {rm.story}
                                </p>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </details>
                )}

              {selection.lot.roomEvolution &&
                selection.lot.roomEvolution.length > 1 && (
                  <details className="glade-genealogy">
                    <summary>
                      Room Purpose Evolution ({selection.lot.roomEvolution.length}{" "}
                      phases)
                    </summary>
                    <ul className="glade-rel-list">
                      {selection.lot.roomEvolution.map((phase, i) => (
                        <li key={i}>
                          <span>
                            <strong>
                              {formatYear(phase.from)}–{formatYear(phase.to)}
                            </strong>
                            : {phase.nameShown} — <small>{phase.purpose}</small>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

              {(selection.lot.keeper || selection.lot.residents.length > 0) && (
                <details className="glade-genealogy" open>
                  <summary>Households &amp; Residents in {formatYear(year)}</summary>
                  <ul className="glade-rel-list">
                    {selection.lot.keeper && (
                      <li>
                        <div>
                          <span className="glade-rel-tag">keeper</span>{" "}
                          <strong>{selection.lot.keeper.name.split(",")[0]}</strong>
                          <small>
                            {" "}
                            · age {selection.lot.keeper.age} ·{" "}
                            {selection.lot.keeper.occupation}
                            {selection.lot.keeper.citizen &&
                              ` (${formatYear(selection.lot.keeper.citizen.birthYear)}–${formatYear(selection.lot.keeper.citizen.deathYear)})`}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="glade-mini-btn"
                          onClick={() =>
                            setTalkState({
                              who: "resident",
                              persona: buildTalkPersona(selection.lot.keeper!, {
                                ref:
                                  selection.lot.keeper!.citizen?.code ??
                                  `lot-${selection.index}-keeper`,
                                x: selection.x,
                                z: selection.z,
                                activity: `tending ${selection.lot.trade?.label ?? "the shop"}`,
                              }),
                            })
                          }
                        >
                          Talk
                        </button>
                      </li>
                    )}
                    {selection.lot.residents.flatMap((fl, flIdx) =>
                      fl.people.slice(0, 3).map((res, rIdx) => (
                        <li key={`${flIdx}-${rIdx}`}>
                          <div>
                            <span className="glade-rel-tag">{fl.floor}</span>{" "}
                            <strong>{res.name.split(",")[0]}</strong>
                            <small>
                              {" "}
                              · age {res.age} · {res.occupation}
                              {res.citizen &&
                                ` (${formatYear(res.citizen.birthYear)}–${formatYear(res.citizen.deathYear)})`}
                            </small>
                          </div>
                          <button
                            type="button"
                            className="glade-mini-btn"
                            onClick={() =>
                              setTalkState({
                                who: "resident",
                                persona: buildTalkPersona(res, {
                                  ref:
                                    res.citizen?.code ??
                                    `lot-${selection.index}-f${flIdx}-${rIdx}`,
                                  x: selection.x,
                                  z: selection.z,
                                  activity: `at home on the ${fl.floor}`,
                                }),
                              })
                            }
                          >
                            Talk
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </details>
              )}
            </div>
          )}

          {selection.kind === "atlas" && (
            <div className="glade-inspect-body">
              <div className="glade-atlas-box">
                <div className="glade-lifespan-head">
                  <span>
                    {selection.activePhase?.label ?? selection.title}
                  </span>
                  {selection.activePhase && (
                    <small>{selection.activePhase.stage}</small>
                  )}
                </div>
                <p>{selection.prediction}</p>
              </div>

              {(selection.street || selection.clearing || selection.zone) && (
                <div className="glade-atlas-pills">
                  {selection.zone && (
                    <span className="glade-atlas-pill">
                      Zone: {selection.zone.name}
                    </span>
                  )}
                  {selection.street && (
                    <span className="glade-atlas-pill">
                      Street: {selection.street.name}
                    </span>
                  )}
                  {selection.clearing && (
                    <span className="glade-atlas-pill">
                      Clearing: {selection.clearing.name}
                    </span>
                  )}
                  {selection.zone?.mergedFrom &&
                    selection.zone.mergedFrom.length > 0 && (
                      <span className="glade-atlas-pill">
                        Merged from {selection.zone.mergedFrom.length} earlier
                        settlements
                      </span>
                    )}
                </div>
              )}

              {selection.dominantTrades.length > 0 && (
                <div className="glade-atlas-pills">
                  {selection.dominantTrades.map((tr) => (
                    <span key={tr} className="glade-atlas-pill">
                      {formatTradeLabel(tr)}
                    </span>
                  ))}
                </div>
              )}

              {selection.phases.length > 0 && (
                <details className="glade-genealogy" open>
                  <summary>
                    Time Evolution &amp; Merging History (
                    {selection.phases.length}{" "}
                    {selection.phases.length === 1 ? "era" : "eras"})
                  </summary>
                  <ul className="glade-rel-list">
                    {selection.phases.map((ph, idx) => {
                      const activeNow = year >= ph.from && year < ph.to;
                      const jumpYear = Math.max(
                        MIN_YEAR,
                        Math.min(
                          MAX_YEAR,
                          Math.round((ph.from + Math.min(ph.to, MAX_YEAR)) / 2)
                        )
                      );
                      return (
                        <li key={`${ph.from}-${ph.to}-${idx}`}>
                          <div>
                            <span className="glade-rel-tag">{ph.stage}</span>{" "}
                            <strong>
                              {formatYear(ph.from)}–
                              {ph.to > 2050 ? "present" : formatYear(ph.to)}
                            </strong>
                            {" · "}
                            <span>{ph.label}</span>
                            <p
                              className="glade-muted-note"
                              style={{ margin: "0.14rem 0 0" }}
                            >
                              {ph.summary}
                            </p>
                          </div>
                          {!activeNow && (
                            <button
                              type="button"
                              className="glade-mini-btn"
                              onClick={() => commitYear(jumpYear)}
                            >
                              Visit {formatYear(jumpYear)}
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              )}
            </div>
          )}

          {selection.kind === "flow" && (
            <p className="glade-inspect-body">
              Moving <strong>{selection.flow.good}</strong> from{" "}
              {selection.flow.from.nameShown} to {selection.flow.to.nameShown}.
            </p>
          )}
        </aside>
      )}

      {/* Cutaway Interior Panel: Labeled Evolving Rooms + Multi-Century Room History + Live Occupants */}
      {(interiorView || interiorError) && (
        <aside
          className="glade-interior-panel"
          aria-label="Procedural Roman interior"
        >
          <div className="glade-popover-head">
            <div>
              <h2>{interiorView?.title ?? "Cutaway Interior"}</h2>
              {interiorView && (
                <small>
                  {formatYear(interiorView.year ?? year)} ·{" "}
                  {interiorView.floors.length}{" "}
                  {interiorView.floors.length === 1 ? "floor" : "floors"} ·{" "}
                  {interiorView.floors.reduce(
                    (sum, fl) => sum + fl.rooms.length,
                    0
                  )}{" "}
                  rooms · {interiorView.occupants.length} visiting now
                </small>
              )}
            </div>
            <button
              type="button"
              className="glade-btn"
              onClick={closeLotInterior}
            >
              Return outside
            </button>
          </div>
          {interiorError && <p role="alert">{interiorError}</p>}
          {interiorView && (
            <div
              className="glade-interior-floors"
              role="group"
              aria-label="Interior floors"
            >
              {interiorView.floors.map((floor) => (
                <button
                  key={floor.index}
                  type="button"
                  className="glade-btn"
                  aria-pressed={interiorView.activeFloor === floor.index}
                  onClick={() => chooseInteriorFloor(floor.index)}
                >
                  Floor {floor.index + 1} ({floor.rooms.length} rooms)
                </button>
              ))}
            </div>
          )}
          {interiorView && (
            <ul className="glade-interior-rooms-rich">
              {interiorView.floors[interiorView.activeFloor]?.rooms.map(
                (room) => (
                  <li key={room.id}>
                    <div className="glade-room-row-head">
                      <strong>{room.nameShown}</strong>
                      <span className="glade-room-kind">{room.role}</span>
                    </div>
                    <p className="glade-room-purpose">{room.story}</p>
                    {room.purposeHistory.length > 1 && (
                      <details className="glade-room-history">
                        <summary>
                          Evolution across time ({room.purposeHistory.length}{" "}
                          phases)
                        </summary>
                        <ul>
                          {room.purposeHistory.map((ph, idx) => (
                            <li key={idx}>
                              <strong>
                                {formatYear(ph.from)}–{formatYear(ph.to)}
                              </strong>
                              : {ph.nameShown} — {ph.purpose}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </li>
                )
              )}
            </ul>
          )}
          {interiorView && interiorView.occupants.length > 0 && (
            <div className="glade-interior-occupants">
              <strong>Citizens inside this floor right now:</strong>
              <div className="glade-era-pills" style={{ marginTop: 4 }}>
                {interiorView.occupants.slice(0, 8).map((occ) => (
                  <button
                    key={occ.index}
                    type="button"
                    className="glade-btn"
                    onClick={() => selectAgent(occ.index, false)}
                  >
                    {occ.name.split(",")[0]} · {occ.room}
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      )}

      {talkState && (
        <RomeTalkPanel
          key={`${talkState.persona.ref ?? ""}:${talkState.persona.name}:${talkState.persona.year}`}
          cityId={ROME_CITY_ID}
          persona={talkState.persona}
          who={talkState.who}
          onVisitorSpoke={(topic) => {
            if (!sessionIdRef.current) return;
            const district =
              selection?.kind === "person"
                ? selection.economy?.vicus ?? selection.person.home ?? "Rome"
                : selection?.kind === "lot"
                  ? selection.lot.district ?? "Rome"
                  : "Rome";
            void fetch("/api/rome/world-clock", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              cache: "no-store",
              body: JSON.stringify({
                sessionId: sessionIdRef.current,
                year: Math.round(year),
                engagedAgentIndex:
                  talkState.who === "resident" && typeof talkState.agentIndex === "number"
                    ? talkState.agentIndex
                    : null,
                citizenCode: talkState.persona.ref,
                rumor: {
                  district,
                  residentName: talkState.persona.name.split(",")[0],
                  topic,
                },
              }),
            })
              .then((res) => (res.ok ? (res.json() as Promise<WorldClockSyncPayload>) : null))
              .then((payload) => {
                if (payload?.rumors) sharedRumorsRef.current = payload.rumors;
              })
              .catch(() => {});
          }}
          onClose={() => setTalkState(null)}
        />
      )}

      {!hudHidden && !timeMachineOpen && (
        <RomeHud
          api={hudApi}
          {...hudHandlers}
          ready={isLoaded}
          eraId={eraId}
          theme={hudTheme}
          viewMode={viewMode}
          year={year}
          minYear={MIN_YEAR}
          maxYear={MAX_YEAR}
          hour={Math.round(displayHour * 12) / 12}
          clockMode={clockMode}
          visitors={activeVisitors}
          paused={isPaused}
          timeScale={timeScale}
          showFlows={showFlows}
          showLabels={showLabels}
          sunbeams={sunbeams}
          tiltShift={tiltShift}
          places={HUD_PLACES}
          activePlaceId={activePresetId}
          tour={tour}
          tourStop={tourStopIdx}
          talkOpen={!!talkState}
          selectionSummary={selectionSummary}
        />
      )}

      {/* Time control: a reduced Rome that grows and changes as the years run */}
      {timeMachineOpen && cityPlan && (
        <Suspense fallback={null}>
          <TimeMachine
            plan={cityPlan}
            year={year}
            minYear={MIN_YEAR}
            maxYear={MAX_YEAR}
            onClose={closeTimeMachine}
            onEnterYear={enterYearFromTimeMachine}
          />
        </Suspense>
      )}

      {eraBusy && (
        <div className="rh-busy" role="status" aria-live="polite">
          <div className="rh-frame">
            <b className="rh-title">{eraBusy}</b>
            <span>
              Raising the streets, houses and monuments of another age. This
              takes about half a minute.
            </span>
          </div>
        </div>
      )}
    </main>
  );
}
