"use client";

import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import {
  createTinyGladeCityPostPipeline,
  registerAllTinyGladeArtShards,
  tinyGladeArtDB,
} from "@/art-db";
import RomeTalkPanel, { type LiveTalkPayload } from "@/components/RomeTalkPanel";
import PlaceDetail from "@/components/rome-hud/PlaceDetail";
import RomeHud from "@/components/rome-hud/RomeHud";
import {
  RomeLoadingScreen,
  type RomeLoadStage,
} from "@/components/rome-hud/RomeLoadingScreen";
import DropPin from "@/components/rome-hud/DropPin";
import { ItemIcon } from "@/components/rome-hud/ItemIcon";
import {
  CompanionController,
  findFreeSpotNear,
  type CompanionMode,
  type PlayerSpatialState,
} from "@/components/rome-hud/companionController";
import {
  defaultPlayerEquipment,
  type ArenaMatchKind,
  type CharacterCombatLoadout,
} from "@/components/rome-hud/combatCatalog";
import {
  resolveArenaBounds,
  RomanCombatSystem,
  type CombatHudSnapshot,
  type CombatRewardEvent,
} from "@/components/rome-hud/combatSystem";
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
  HudView,
  PlayerHudContext,
  ViewMode,
} from "@/components/rome-hud/hudTypes";
import {
  defaultOpeningEvent,
  eventForYear,
  getHistoricalEvent,
  HISTORICAL_EVENTS,
  type HistoricalEventDef,
} from "@/components/rome-hud/historicalEvents";
import {
  HistoricalEventStage,
  type HistoricalEventSnapshot,
  type ProjectedSpeechBubble,
  type StagedActorAuditSample,
} from "@/components/rome-hud/historicalEventStage";
import { NotableStage } from "@/components/rome-hud/notableStage";
import {
  SOLID_SITE_TYPES,
  WALK_FOLLOW_FAR,
  WalkController,
} from "@/components/rome-hud/walkController";
import { WalkSurface } from "@/components/rome-hud/walkSurface";
import {
  WorldGearCacheLayer,
  type WorldGearCacheView,
} from "@/components/rome-hud/worldGearCaches";
import { withBasePath } from "@/lib/appBasePath";
import { romeAnalytics } from "@/worlds/cities/api/analytics";
import {
  buildEnrichedTalkContext,
  computeResidentKey,
  getCharacterMemory,
  listKnownCharacterMemories,
  subscribeConversationMemory,
  syncMusedUserIdentity,
} from "@/worlds/cities/api/conversationMemory";
import {
  clearMusedToken,
  getMusedMe,
  getMusedToken,
  MusedApiError,
  signInWithMused,
  type CompanionInteractionMode,
  type TalkMessage,
  type TalkPersona,
} from "@/worlds/cities/api/musedClient";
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
  type InnerLifeSnapshot,
  type MusedCityCameraSpec,
  type MusedCitySceneController,
  type MusedCitySelection,
  type MusedInteriorView,
  type Person,
  type ProjectedAtlasLabel,
  type ProjectedInteriorRoomLabel,
  type ProjectedRouteBadge,
  type RealityPresetId,
  type RealityVisualStats,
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
  talkToNotable: (id: string) => boolean;
  setCompanionMode: (mode: CompanionMode) => void;
  companionState: () => Record<string, unknown> | null;
  setTheme: (theme: string) => boolean;
  setViewMode: (mode: "aerial" | "walk") => void;
  openTimeMachine: (open?: boolean) => void;
  /** Internal testing-only counterfactual hooks (no counterfactual UI chrome) */
  forkRealityPreset: (preset: RealityPresetId, forkYear: number) => string | null;
  setReality: (branchId: string) => boolean;
  activeRealityId: () => string;
  realityVisualStats: () => RealityVisualStats | null;
  /** street-level player: where they and the camera are, or null from the air */
  walkState: () => Record<string, unknown> | null;
  walkTo: (x: number, z: number) => void;
  /** Roman combat & Colosseum arena verification hooks */
  enterColosseumBattle: (kind?: ArenaMatchKind, opponentArchetype?: string) => boolean;
  combatState: () => CombatHudSnapshot | null;
  equipLoadout: (loadout: Partial<CharacterCombatLoadout>) => void;
  getPlayerLoadout: () => CharacterCombatLoadout;
  getGearCaches: () => WorldGearCacheView[];
  collectNearestCache: () => WorldGearCacheView | null;
  resetPlayerGear: () => void;
  attackOnce: () => boolean;
  auditArmoryGeometries: () => Record<string, number> | null;
  /** Playable historical events & onboarding guide verification hooks */
  eventIds: string[];
  startEvent: (eventId: string, mode?: HudView) => boolean;
  stopEvent: () => void;
  eventState: () => HistoricalEventSnapshot | null;
  jumpEventAct: (actIndex: number) => void;
  watchVignette: (vignetteId: string | null, mode?: HudView) => void;
  eventAuditActors: () => StagedActorAuditSample[];
  eventCostumeDiagnostics: () => { id: string; triangles: number; hasNaN: boolean }[];
  openOnboarding: (step?: string | null) => void;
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
  { role: "dominus", anim: "loiter_gaze", speed: 0.92 },
  { role: "vilicus", anim: "inspect_tablet", speed: 1.02 },
  { role: "vilica", anim: "loiter_gaze", speed: 0.96 },
  { role: "cellarius", anim: "idle", speed: 0.94 },
  { role: "aquaria", anim: "draw_water", speed: 1.0 },
  { role: "agricola", anim: "chat", speed: 0.96 },
  { role: "vindemiator", anim: "loiter_gaze", speed: 0.98 },
  { role: "pastor", anim: "idle", speed: 0.88 },
  { role: "bubulcus", anim: "idle", speed: 0.92 },
  { role: "puella", anim: "cheer_react", speed: 1.12 },
  { role: "dominus", anim: "chat", speed: 0.9 },
  { role: "vilica", anim: "loiter_gaze", speed: 0.95 },
  { role: "aquaria", anim: "loiter_gaze", speed: 0.98 },
  { role: "puella", anim: "loiter_gaze", speed: 1.1 },
  { role: "vilicus", anim: "loiter_gaze", speed: 0.96 },
  { role: "agricola", anim: "sit_rest", speed: 0.94 },
  { role: "cellarius", anim: "eat_drink", speed: 0.92 },
  { role: "pastor", anim: "loiter_gaze", speed: 0.86 },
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
  const [loadStage, setLoadStage] = useState<RomeLoadStage>("plan");
  const [activePresetId, setActivePresetId] = useState("forum");
  const [year, setYear] = useState(-44);
  const [clockMode, setClockMode] = useState<WorldClockMode>("local");
  const [activeVisitors, setActiveVisitors] = useState(1);
  const [, setActiveHourId] = useState("");
  const [displayHour, setDisplayHour] = useState(10.25);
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
    eraName: "Late Republic Rome",
    totalSimulatedRomans: 0,
  });
  const [selection, setSelection] = useState<MusedCitySelection | null>(null);
  const [talkState, setTalkState] = useState<{
    persona: TalkPersona;
    who: "resident" | "guide";
    agentIndex?: number;
    notableId?: string;
    originX?: number;
    originZ?: number;
  } | null>(null);
  const [companionMode, setCompanionMode] = useState<CompanionMode>("walk_with_me");
  const [speechBubble, setSpeechBubble] = useState<{
    x: number;
    y: number;
    speaker: string;
    text: string;
    thinking: boolean;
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
  const [activeEvent, setActiveEvent] = useState<HistoricalEventSnapshot | null>(null);
  const [eventSpeechBubbles, setEventSpeechBubbles] = useState<ProjectedSpeechBubble[]>([]);
  const [skipAutoOnboarding, setSkipAutoOnboarding] = useState(false);
  const [forceOnboarding, setForceOnboarding] = useState(false);

  const controllerRef = useRef<MusedCitySceneController | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<MapControls | null>(null);
  const heroCitizensRef = useRef<HeroCitizenInstance[]>([]);
  const rebindHeroesRef = useRef<(() => void) | null>(null);
  const sessionIdRef = useRef<string>("");
  const sharedRumorsRef = useRef<SharedRumor[]>([]);
  const shellRef = useRef<HTMLElement | null>(null);
  const walkRef = useRef<WalkController | null>(null);
  const playerActorRef = useRef<RomanCharacterActor | null>(null);
  const combatRef = useRef<RomanCombatSystem | null>(null);
  const gearCachesRef = useRef<WorldGearCacheLayer | null>(null);
  const rebuildCachesRef = useRef<(() => void) | null>(null);
  const playerLoadoutRef = useRef<CharacterCombatLoadout>({
    ...defaultPlayerEquipment(),
    mainHand: null,
  });
  const combatRewardHandlerRef = useRef<((ev: CombatRewardEvent) => void) | null>(null);
  const pendingArenaSpawnRef = useRef<{
    x: number;
    z: number;
    lookYaw: number;
  } | null>(null);
  /** where and how to arrive the next time the view goes down to the street */
  const pendingWalkRef = useRef<{
    x?: number;
    z?: number;
    /** a point to face on arrival (the thing that was clicked) */
    face?: { x: number; z: number };
    /** "far": the camera as far behind the walker as it goes; "eyes": straight into first person */
    camera?: "follow" | "eyes" | "far";
    /** keep the view from above remembered before (the time control rose only to show the years) */
    keepAerialPose?: boolean;
  } | null>(null);
  const viewNoticeRef = useRef<((text: string) => void) | null>(null);
  /** the current setHudView, for the scene's own pointer and wheel handlers */
  const setHudViewRef = useRef<
    | ((
        view: HudView,
        at?: { x: number; z: number; face?: { x: number; z: number } },
        camera?: "follow" | "eyes" | "far"
      ) => void)
    | null
  >(null);
  /** the spot picked from above (a click on the city), offered as a place to go down and walk */
  const [dropSpot, setDropSpot] = useState<{ x: number; z: number } | null>(null);
  const dropSpotRef = useRef<{ x: number; z: number } | null>(null);
  useEffect(() => {
    dropSpotRef.current = dropSpot;
  }, [dropSpot]);
  /** go down to the street at a spot, for the scene's own pointer handlers */
  const exploreAtRef = useRef<((at: { x: number; z: number }) => void) | null>(null);
  /** the street camera last used, so going down again arrives the same way (always behind the walker) */
  const groundCamRef = useRef<"follow" | "eyes">("follow");
  /** how the city was seen from above before going down, so rising again returns to that view */
  const aerialPoseRef = useRef<{ distance: number; pitch: number; heading: number } | null>(null);
  /** the next rise from the street stops close above the walker (it came from zooming out) */
  const riseNearRef = useRef(false);
  const pendingAerialSpecRef = useRef<MusedCityCameraSpec | null>(null);
  const interiorOpenRef = useRef(false);
  const stageRef = useRef<NotableStage | null>(null);
  const eventStageRef = useRef<HistoricalEventStage | null>(null);
  const walkSurfaceRef = useRef<WalkSurface | null>(null);
  const lastSpeechUiKeyRef = useRef("");
  const pendingEventLaunchRef = useRef<{ eventId: string; mode: HudView } | null>(null);
  const userEndedEventRef = useRef(false);
  const introDriftRef = useRef(false);
  const lastEventUiKeyRef = useRef("");
  const companionRef = useRef<CompanionController | null>(null);
  const walkBlockedRef = useRef<((x: number, z: number) => boolean) | null>(null);
  /** where nobody can be set down from the air: walkBlocked, plus anything solid at body height */
  const landBlockedRef = useRef<((x: number, z: number) => boolean) | null>(null);
  const groundAtRef = useRef<((x: number, z: number) => number) | null>(null);
  const settleAtRef = useRef<((x: number, z: number) => number) | null>(null);
  const focusChatInputRef = useRef<(() => void) | null>(null);
  const playerHudCtxRef = useRef<PlayerHudContext>({ carrying: [] });
  const talkSpeechRef = useRef<{
    speaker: string;
    text: string;
    thinking: boolean;
    expiresAt: number;
  } | null>(null);
  const talkStateRef = useRef(talkState);
  const companionModeRef = useRef<CompanionMode>(companionMode);
  const viewModeRef = useRef<ViewMode>(viewMode);
  const knownCitizenRefsRef = useRef<Set<string>>(new Set());
  const talkToNotableRef = useRef<((id: string) => boolean) | null>(null);
  const activateEventNowRef = useRef<((ev: HistoricalEventDef, mode: HudView) => void) | null>(null);
  const startHistoricalEventRef = useRef<((eventId: string, mode: HudView) => void) | null>(null);
  const stopHistoricalEventRef = useRef<(() => void) | null>(null);
  const watchEventVignetteRef = useRef<((vignetteId: string | null, mode?: HudView) => void) | null>(null);
  const startArenaBattleRef = useRef<
    | ((opts: {
        kind: ArenaMatchKind;
        opponentArchetype?: string;
        jumpToColosseum?: boolean;
      }) => void)
    | null
  >(null);
  const interactRef = useRef<(() => void) | null>(null);
  const timeReturnRef = useRef<{
    pos: THREE.Vector3;
    target: THREE.Vector3;
    /** opened on foot: where the walker stood, the way they faced, and through which camera */
    street?: { x: number; z: number; face: { x: number; z: number }; camera: "follow" | "eyes" };
  } | null>(null);
  /** the time control running on the real city: what it is waiting for */
  const timeLiveRef = useRef<{
    /** the age being fetched and built (its name), while the clock holds */
    building: string | null;
    /** resolves when that age stands */
    pending: Promise<void> | null;
    /** the age the playhead rests in while the city still shows another, and since when */
    wantEra: string | null;
    wantSince: number;
    /** an age that could not be loaded: not tried again */
    failedEra: string | null;
    /** the staged event that was playing when the control opened, put back if its age is rebuilt */
    eventId: string | null;
    /** the control has been closed and the city is being settled */
    leaving: boolean;
  } | null>(null);
  const afterEraRebuiltRef = useRef<(() => void) | null>(null);
  const leaveTimeControlRef = useRef<((toYear: number | null) => void) | null>(null);
  const openTimeControlRef = useRef<(() => void) | null>(null);
  const restageEventRef = useRef<((eventId: string) => void) | null>(null);

  const liveRef = useRef({
    year: -44,
    initialHour: 10.25,
    clockMode: "local" as WorldClockMode,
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
    /** the main scene stops rendering (nothing sets it now that the time control runs on the city itself) */
    suspended: false,
    /** the time control is open over the city: its years run on the scene, and clicks on the city pick nothing */
    timeControl: false,
    /** active left HUD drawer & right inspector panel states for zero-overlap 3D label clamping */
    leftPanelOpen: false,
    rightPanelOpen: false,
  });

  useEffect(() => {
    fetch(withBasePath("/worlds/cities/tours/rome.json"))
      .then((r) => (r.ok ? r.json() : null))
      .then((d: GuidedTourData | null) => {
        if (d) setTour(d);
      });
  }, []);

  // Begin Mused City Activity + PostHog/GA analytics session for Rome (cXNFjbGOE44r)
  useEffect(() => {
    romeAnalytics.begin(ROME_CITY_ID, {
      slug: "rome",
      featured: true,
      year: Math.round(liveRef.current.year),
    });
    return () => {
      romeAnalytics.end();
    };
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
    talkStateRef.current = talkState;
    companionModeRef.current = companionMode;
    viewModeRef.current = viewMode;
  }, [talkState, companionMode, viewMode]);

  // Hydrate real Mused account identity on startup (including seamless cookie exchange on mused.com).
  useEffect(() => {
    let alive = true;
    const hydrate = async () => {
      if (getMusedToken()) {
        try {
          const { user } = await getMusedMe();
          if (alive) {
            syncMusedUserIdentity(user);
            romeAnalytics.flush();
          }
          return;
        } catch (err: unknown) {
          if (err instanceof MusedApiError && err.status === 401) {
            clearMusedToken();
          } else {
            return;
          }
        }
      }
      const host = window.location.hostname.toLowerCase();
      if (host === "mused.com" || host === "www.mused.com" || host.endsWith(".mused.com")) {
        const res = await signInWithMused();
        if (alive && res.state === "signed-in") {
          syncMusedUserIdentity(res.user);
          romeAnalytics.flush();
        }
      }
    };
    void hydrate();
    return () => {
      alive = false;
    };
  }, []);

  // Keep 3D recognition sets (notables & crowd citizens you've spoken to on civs.mused.com) live.
  useEffect(() => {
    const syncKnown = () => {
      const memories = listKnownCharacterMemories();
      const refs = new Set<string>();
      const notableIds: string[] = [];
      for (const rec of memories) {
        if (rec.ref) {
          refs.add(rec.ref);
          if (rec.ref.startsWith("notable-")) {
            notableIds.push(rec.ref.slice("notable-".length));
          }
        }
      }
      knownCitizenRefsRef.current = refs;
      stageRef.current?.setKnownNotableIds(notableIds);
    };
    syncKnown();
    return subscribeConversationMemory(syncKnown);
  }, [isLoaded]);

  // Bind the active talking character to the interactive 3D companion / notable controller.
  useEffect(() => {
    const walk = walkRef.current;
    const companion = companionRef.current;
    const stage = stageRef.current;
    const ctrl = controllerRef.current;
    walk?.setChatMode(Boolean(talkState), () => focusChatInputRef.current?.());

    if (!talkState || !isLoaded) {
      companion?.stop();
      stage?.setActiveConversation(null);
      if (walk) walk.lookTarget = null;
      talkSpeechRef.current = null;
      rebindHeroesRef.current?.();
      return;
    }

    const effectiveMode: CompanionMode =
      viewMode === "walk"
        ? companionMode
        : companionMode === "walk_with_me"
          ? "wait_here"
          : companionMode;

    const metBefore = Boolean(getCharacterMemory(ROME_CITY_ID, talkState.persona)?.messageCount);
    let startX = talkState.originX ?? controlsRef.current?.target.x ?? 0;
    let startZ = talkState.originZ ?? controlsRef.current?.target.z ?? 0;
    let startY = ctrl ? ctrl.heightAt(startX, startZ) : 0;
    let startHeading = 0;

    if (talkState.notableId) {
      const staged = stage?.find(talkState.notableId);
      if (staged) {
        startX = staged.x;
        startY = staged.y;
        startZ = staged.z;
      }
    } else if (typeof talkState.agentIndex === "number" && ctrl) {
      const info = ctrl.crowd.agentInfo(talkState.agentIndex);
      if (info) {
        startX = info.x;
        startY = info.y;
        startZ = info.z;
        startHeading = info.heading;
        if ((info.inside || walkBlockedRef.current?.(startX, startZ)) && effectiveMode !== "follow_their_day") {
          const baseX = walk?.enabled ? walk.position.x + 1.8 : startX;
          const baseZ = walk?.enabled ? walk.position.z + 1.8 : startZ;
          const free = findFreeSpotNear(baseX, baseZ, walkBlockedRef.current ?? undefined, 20);
          startX = free.x;
          startZ = free.z;
          startY = groundAtRef.current ? groundAtRef.current(startX, startZ) : ctrl.heightAt(startX, startZ);
        }
      }
    } else if (walk?.enabled) {
      const free = findFreeSpotNear(
        walk.position.x + Math.sin(walk.snapshot().facing + 0.55) * 2.1,
        walk.position.z + Math.cos(walk.snapshot().facing + 0.55) * 2.1,
        walkBlockedRef.current ?? undefined,
        16
      );
      startX = free.x;
      startZ = free.z;
      startY = groundAtRef.current ? groundAtRef.current(startX, startZ) : startY;
    }

    const key = computeResidentKey(ROME_CITY_ID, talkState.persona);
    companion?.start(
      {
        key,
        who: talkState.who,
        agentIndex: talkState.agentIndex,
        notableId: talkState.notableId,
        persona: talkState.persona,
        startX,
        startY,
        startZ,
        startHeading,
        metBefore,
      },
      effectiveMode
    );
    rebindHeroesRef.current?.();
  }, [talkState, companionMode, viewMode, isLoaded]);

  useEffect(() => {
    liveRef.current.rightPanelOpen = Boolean(selection || interiorView || talkState);
  }, [selection, interiorView, talkState]);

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
    // the time control holds the city's year while it is open, and settles it when it closes
    if (timeLiveRef.current) return;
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
      if (ctrl.city.era.id !== prevEraId) {
        rebuildCachesRef.current?.();
        setTalkState(null);
        setSelection(null);
        const pendingEv = pendingEventLaunchRef.current;
        if (!pendingEv) {
          eventStageRef.current?.clearStage();
          setActiveEvent(null);
          lastEventUiKeyRef.current = "";
        }
      }
      const pendingEv = pendingEventLaunchRef.current;
      if (pendingEv) {
        const ev = getHistoricalEvent(pendingEv.eventId);
        if (ev && eraAt(ctrl.timeline, ev.year).id === ctrl.city.era.id) {
          pendingEventLaunchRef.current = null;
          activateEventNowRef.current?.(ev, pendingEv.mode);
        }
      }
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
      talkState?.who === "resident" &&
      typeof talkState.agentIndex === "number" &&
      companionMode !== "follow_their_day"
        ? talkState.agentIndex
        : null;
    const citizenCode = talkState?.persona.ref;
    if (controllerRef.current) {
      controllerRef.current.setEngagedAgents(
        engagedAgentIndex !== null ? [engagedAgentIndex] : []
      );
    }

    const pingWorldClock = async () => {
      const ctrl = controllerRef.current;
      if (!ctrl || cancelled) return;
      const sendMs = Date.now();
      try {
        const res = await fetch(withBasePath("/api/rome/world-clock"), {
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
  }, [isLoaded, year, talkState, companionMode]);

  useEffect(() => {
    const leaveSession = () => {
      if (!sessionIdRef.current || typeof navigator === "undefined" || !navigator.sendBeacon)
        return;
      const blob = new Blob(
        [JSON.stringify({ sessionId: sessionIdRef.current, leave: true })],
        { type: "application/json" }
      );
      navigator.sendBeacon(withBasePath("/api/rome/world-clock"), blob);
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
          innerLife: info.innerLife,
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

  const interiorCameraSpec = (
    view: MusedInteriorView,
    fallbackX: number,
    fallbackZ: number,
    fallbackY: number,
    fallbackRot: number,
    fallbackW: number,
    fallbackD: number,
    isSite: boolean
  ) => {
    const floor = view.floors.find((f) => f.index === (view.activeFloor ?? 0));
    const targetFloorY = floor?.y ?? fallbackY;
    // buildSiteInterior clamps rendered cutaway geometry to 48 m × 44 m while preserving raw site.L/W on view.
    const actualW = isSite ? Math.max(6, Math.min(48, view.w || fallbackW)) : Math.max(4, view.w || fallbackW);
    const actualD = isSite ? Math.max(8, Math.min(44, view.d || fallbackD)) : Math.max(4, view.d || fallbackD);
    const isRoundTemple = view.buildingKind === "round_temple" || view.siteId === "a4-pantheon";
    const span = Math.max(actualW, actualD);
    const distance = isRoundTemple
      ? Math.max(36, Math.min(58, span * 1.12 + 4))
      : isSite
        ? Math.max(32, Math.min(68, span * 1.25 + 8))
        : Math.max(22, Math.min(54, span * 1.55 + 9));
    // Slight screen-left target nudge when the right-hand room dossier panel is open keeps the cutaway centered in the free viewport
    const cx = view.center?.[0] ?? fallbackX;
    const cz = view.center?.[1] ?? fallbackZ;
    const rot = Number.isFinite(view.rot) ? view.rot : fallbackRot;
    return {
      x: cx,
      z: cz,
      targetY: targetFloorY + (isRoundTemple ? 2.2 : 1.25),
      distance,
      pitch: isRoundTemple ? -44 : -48,
      heading: 24 + (rot * 180) / Math.PI,
    };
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
      if (view) {
        flyToSpec(interiorCameraSpec(view, x, z, ctrl.heightAt(x, z), data[lot * 8 + 2], w, d, false));
      }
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
      if (view) {
        flyToSpec(interiorCameraSpec(view, site.x, site.z, ctrl.heightAt(site.x, site.z), site.rot, site.L, site.W, true));
      }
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
      innerLife?: InnerLifeSnapshot;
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
    if (opts.innerLife) {
      const il = opts.innerLife;
      facts.push(
        `Inner temperament & live mood: ${il.temperament} nature, currently feeling ${il.mood} (energy ${Math.round(il.energy * 100)}%, hunger ${Math.round(il.hunger * 100)}%, social ${Math.round(il.social * 100)}%)`
      );
      facts.push(`Private thought right now: "${il.thought}"`);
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
    if (yearParam !== null) {
      liveRef.current.year = Math.max(
        MIN_YEAR,
        Math.min(MAX_YEAR, Math.round(yearParam))
      );
      setYear(liveRef.current.year);
    }
    if (hourParam !== null)
      liveRef.current.initialHour = ((hourParam % 24) + 24) % 24;
    if (freezeParam) {
      liveRef.current.isPaused = true;
      setIsPaused(true);
    }
    const startLive =
      clockParam === "live" ||
      (hourParam === null && !freezeParam && clockParam !== "local" && yearParam !== null);
    liveRef.current.clockMode = startLive ? "live" : "local";
    setClockMode(liveRef.current.clockMode);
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
    const startWalking = params.get("mode") === "walk" || params.get("mode") === "eyes";
    // there is no first-person view any more: ?mode=eyes lands on foot like ?mode=walk
    const startFirstPerson = false;
    const eventParam = params.get("event");
    const onboardParam = params.get("onboard");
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
    const isDirectCapture =
      wantHudHidden ||
      freezeParam ||
      Boolean(camSpec) ||
      Boolean(viewParam) ||
      startWalking ||
      Boolean(eventParam);
    if (onboardParam === "1") {
      setForceOnboarding(true);
    } else if (isDirectCapture || onboardParam === "0") {
      setSkipAutoOnboarding(true);
    }
    if (eventParam) {
      const requestedEv = getHistoricalEvent(eventParam);
      if (requestedEv && yearParam === null) {
        liveRef.current.year = requestedEv.year;
        liveRef.current.initialHour = requestedEv.hour;
        liveRef.current.clockMode = "local";
      }
    }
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
    controls.minDistance = 11;
    controls.maxDistance = Math.min(8800, ROME_PLAN_RADIUS * 1.95);
    controls.maxPolarAngle = Math.PI * 0.475;
    controlsRef.current = controls;

    const cancelFly = () => {
      liveRef.current.animatingCam = false;
      introDriftRef.current = false;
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
    playerActorRef.current = playerActor;

    const combat = new RomanCombatSystem(rigFactory);
    scene.add(combat.group);
    combatRef.current = combat;
    combat.armory.equipActor(playerActor, playerLoadoutRef.current);
    combat.setCallbacks({
      onReward: (ev) => combatRewardHandlerRef.current?.(ev),
    });
    const fpViewmodel = combat.armory.createFirstPersonViewmodel();
    scene.add(fpViewmodel.group);
    const gearCaches = new WorldGearCacheLayer(combat.armory);
    scene.add(gearCaches.group);
    gearCachesRef.current = gearCaches;

    const stage = new NotableStage(rigFactory);
    scene.add(stage.group);
    stageRef.current = stage;
    const eventStage = new HistoricalEventStage(rigFactory, combat.armory);
    scene.add(eventStage.group);
    eventStageRef.current = eventStage;
    const companion = new CompanionController(rigFactory);
    scene.add(companion.group);
    companionRef.current = companion;

    let cityCtrl: MusedCitySceneController | null = null;
    let pointerDownPos: { x: number; y: number } | null = null;

    const walkSurface = new WalkSurface();
    walkSurfaceRef.current = walkSurface;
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
    /** The visible surface under the walker: baked slabs, steps, bridge decks, and rendered near triangles. */
    const groundAt = (x: number, z: number) => {
      const ctrl = cityCtrl;
      if (!ctrl) return 0;
      const base = ctrl.heightAt(x, z);
      const baked = ctrl.walkHeightAt(x, z, walk.grounded ? walk.position.y : undefined);
      const feet = walk.grounded ? Math.max(walk.position.y, base) : Math.max(baked, base);
      const deck = bridgeDeckAt(x, z);
      const ceiling = Math.max(feet + 0.6, baked + 0.25, deck !== null ? deck + 0.3 : -Infinity);
      const top = walkSurface.highestBelow(ctrl, x, z, ceiling);
      if (top !== null) return Math.max(base, baked, top);
      return Math.max(base, baked, deck ?? -Infinity);
    };
    /** Where to set someone down from the air: canonical baked walkable floor, refined by rendered near slabs. */
    const settleAt = (x: number, z: number) => {
      const ctrl = cityCtrl;
      if (!ctrl) return 0;
      const base = ctrl.heightAt(x, z);
      const baked = ctrl.walkHeightAt(x, z);
      const top = walkSurface.highestBelow(ctrl, x, z, baked + 0.35);
      if (top !== null && top >= base - 0.3) return Math.max(base, baked, top);
      const deck = bridgeDeckAt(x, z);
      return Math.max(base, baked, deck ?? -Infinity);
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
      if (ctrl.city.wetAt([x, z])) {
        const ws = ctrl.walkSurface.sample(x, z, yr);
        if (!ws.walkable || (!ws.onStructure && !ws.onBridge)) return true;
      }
      // Baked solid props (noticeboards, stalls, planters, fountains, benches) & low walls/balustrades:
      // block pedestrian walk-through with a small 0.28 m player radius around the current floor elevation.
      const refY = walk.grounded ? walk.position.y : undefined;
      const wsCenter = ctrl.walkSurface.sample(x, z, yr, refY);
      if (wsCenter.blocked) return true;
      const pPad = 0.28;
      for (const [ox, oz] of [[pPad, 0], [-pPad, 0], [0, pPad], [0, -pPad]] as const) {
        if (ctrl.walkSurface.sample(x + ox, z + oz, yr, refY).blocked) return true;
      }
      // a platform edge or counter at chest height: walk round to its steps
      return (
        walk.grounded &&
        walkSurface.anyBetween(ctrl, x, z, walk.position.y + 0.6, walk.position.y + 1.9)
      );
    };
    // Where the player cannot be set down from the air: the same, and anywhere that is not under
    // open sky. Anything above knee height over the ground there (a pedestal, a column, a wall, a
    // roof) means arriving inside or under it.
    const landBlocked = (x: number, z: number) => {
      if (walkBlocked(x, z)) return true;
      const ctrl = cityCtrl;
      if (!ctrl) return false;
      const floor = settleAt(x, z);
      // Check human headroom + low overhangs/stalls (4.8 m) without rejecting open-air amphitheatre velaria
      return walkSurface.anyBetween(ctrl, x, z, floor + 0.6, floor + 4.8);
    };
    walkBlockedRef.current = walkBlocked;
    landBlockedRef.current = landBlocked;
    groundAtRef.current = groundAt;
    settleAtRef.current = settleAt;
    const walk: WalkController = new WalkController(
      {
        camera,
        dom: renderer.domElement,
        heightAt: groundAt,
        spawnHeightAt: settleAt,
        blocked: walkBlocked,
        spawnBlocked: landBlocked,
      },
      playerActor
    );
    walk.setInteractHandler(() => interactRef.current?.());
    walk.setCombatCallbacks({
      onPrimaryAttack: () => {
        const snap = walk.snapshot();
        combat.triggerPrimaryAttack({
          weaponId: playerLoadoutRef.current.mainHand,
          airborne: snap.airborne,
          vy: snap.vy,
          x: snap.x,
          y: snap.y,
          z: snap.z,
          facing: snap.facing,
        });
      },
      onSecondaryChange: (held) => {
        const snap = walk.snapshot();
        combat.setSecondaryAction(held, {
          weaponId: playerLoadoutRef.current.mainHand,
          offHandId: playerLoadoutRef.current.offHand,
          x: snap.x,
          y: snap.y,
          z: snap.z,
          aimYaw: snap.aimYaw,
          aimPitch: snap.aimPitch,
        });
      },
      onDodge: () => {
        const snap = walk.snapshot();
        combat.triggerDodgeOrBash({
          x: snap.x,
          y: snap.y,
          z: snap.z,
          facing: snap.facing,
          offHandId: playerLoadoutRef.current.offHand,
          applyPlayerImpulse: (vx, vz) => walk.applyImpulse(vx, vz),
        });
      },
      stepCombat: (ctx) => {
        const loadout = playerLoadoutRef.current;
        const out = combat.update({
          dt: ctx.dt,
          time: ctx.time,
          x: ctx.x,
          y: ctx.y,
          z: ctx.z,
          facing: ctx.facing,
          aimYaw: ctx.aimYaw,
          aimPitch: ctx.aimPitch,
          moving: ctx.moving,
          running: ctx.running,
          airborne: ctx.airborne,
          vy: ctx.vy,
          equipment: loadout,
          mainHand: loadout.mainHand,
          heightAt: groundAt,
          blocked: walkBlocked,
          applyPlayerImpulse: (vx, vz) => walk.applyImpulse(vx, vz),
        });
        fpViewmodel.syncEquipment(loadout.mainHand, loadout.offHand);
        fpViewmodel.update({
          camera,
          visible: walk.enabled && walk.firstPerson,
          time: ctx.time,
          moving: ctx.moving,
          attackProgress: out.attackProgress,
          attacking: out.attacking,
          blocking: out.blocking,
          bowDraw: out.bowDraw,
        });
        const bounds = combat.getActiveArenaBounds();
        return {
          anim: out.anim,
          attackProgress: out.attackProgress,
          shieldRaised: out.shieldRaised,
          speedMult: out.speedMult,
          arenaClamp:
            bounds && bounds.kind !== "open"
              ? (pos) => {
                  const dx = pos.x - bounds.cx;
                  const dz = pos.z - bounds.cz;
                  const c = Math.cos(-bounds.rot);
                  const s = Math.sin(-bounds.rot);
                  const u = dx * c - dz * s;
                  const v = dx * s + dz * c;
                  const norm = Math.hypot(
                    u / Math.max(1, bounds.rx),
                    v / Math.max(1, bounds.rz)
                  );
                  if (norm > 1.0) {
                    const cu = u / norm;
                    const cv = v / norm;
                    const rc = Math.cos(bounds.rot);
                    const rs = Math.sin(bounds.rot);
                    pos.x = bounds.cx + cu * rc - cv * rs;
                    pos.z = bounds.cz + cu * rs + cv * rc;
                  }
                }
              : undefined,
        };
      },
    });
    walkRef.current = walk;

    const rebindHeroes = () => {
      if (!cityCtrl) return;
      const heroAgents = new Set<number>();
      const hiddenCompanionIdx = companion.hiddenCrowdAgentIndex;
      if (hiddenCompanionIdx !== null) heroAgents.add(hiddenCompanionIdx);
      for (const combatIdx of combat.getHiddenCrowdAgentIndices()) {
        heroAgents.add(combatIdx);
      }

      // During an enclosed Colosseum or Ludus Magnus match, keep stray civilian crowd
      // pedestrians and hero citizens off the fighting sand (zero change to crowd lockstep!).
      const activeBounds = combat.getActiveArenaBounds();
      if (activeBounds && activeBounds.kind !== "open") {
        const searchR = Math.max(activeBounds.rx, activeBounds.rz) + 14;
        const c = Math.cos(-activeBounds.rot);
        const s = Math.sin(-activeBounds.rot);
        for (let k = 0; k < 28; k++) {
          const idx = cityCtrl.crowd.nearest(activeBounds.cx, activeBounds.cz, searchR, heroAgents);
          if (idx < 0) break;
          const info = cityCtrl.crowd.agentInfo(idx);
          if (!info) break;
          const dx = info.x - activeBounds.cx;
          const dz = info.z - activeBounds.cz;
          const u = dx * c - dz * s;
          const v = dx * s + dz * c;
          const norm = Math.hypot(
            u / Math.max(1, activeBounds.rx + 4),
            v / Math.max(1, activeBounds.rz + 4)
          );
          if (norm <= 1.05) {
            heroAgents.add(idx);
          } else {
            break;
          }
        }
        heroCitizens.forEach((hero) => {
          hero.agentIndex = -1;
          hero.actor.root.visible = false;
        });
        cityCtrl.setHeroAgents(heroAgents);
        return;
      }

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

    const rebuildGearCaches = () => {
      if (!cityCtrl) return;
      gearCaches.rebuild({
        ctrl: cityCtrl,
        year: cityCtrl.year,
        heightAt: settleAt,
        blocked: walkBlocked,
      });
    };
    rebuildCachesRef.current = rebuildGearCaches;

    // The ground under the pointer: march down the pointer's ray until it passes under the
    // ground, then close in on the crossing.
    const walkRay = new THREE.Raycaster();
    const walkNdc = new THREE.Vector2();
    const groundUnder = (clientX: number, clientY: number): { x: number; z: number } | null => {
      const ctrl = cityCtrl;
      if (!ctrl) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      walkNdc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      walkRay.setFromCamera(walkNdc, camera);
      const o = walkRay.ray.origin;
      const d = walkRay.ray.direction;
      if (d.y > -1e-3) return null;
      const under = (t: number) => o.y + d.y * t <= ctrl.heightAt(o.x + d.x * t, o.z + d.z * t);
      let near = 0;
      let far = -1;
      for (let t = 2; t < 60000; t += Math.max(2, t * 0.02)) {
        if (under(t)) {
          far = t;
          break;
        }
        near = t;
      }
      if (far < 0) return null;
      for (let i = 0; i < 14; i++) {
        const mid = (near + far) / 2;
        if (under(mid)) far = mid;
        else near = mid;
      }
      return { x: o.x + d.x * far, z: o.z + d.z * far };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.target !== renderer.domElement) return;
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (e.target !== renderer.domElement) {
        pointerDownPos = null;
        return;
      }
      if (!pointerDownPos || !cityCtrl) return;
      if (walk.enabled || liveRef.current.timeControl) {
        // on foot the pointer turns the view; people are met with the interact key.
        // Under the time control it only moves the camera: the city is between years.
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
      // mark the spot itself too, with the way down to it (a resident's card has its own)
      setDropSpot(picked?.kind === "person" ? null : groundUnder(e.clientX, e.clientY));
      if (picked) {
        romeAnalytics.track("select", {
          kind: picked.kind,
          name:
            picked.kind === "site"
              ? picked.site.name
              : picked.kind === "person"
                ? picked.person.occupation ?? "resident"
                : picked.kind === "lot"
                  ? picked.lot.district ?? "building"
                  : picked.kind === "atlas"
                    ? picked.title
                    : picked.flow.good,
        });
      }
      setTalkState(null);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    // where the pointer is over the view: the place under it is named on demand (see projectAtlasLabels)
    let pointerOver: { x: number; y: number } | null = null;
    const onPointerTrack = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const r = renderer.domElement.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      pointerOver = x >= 0 && y >= 0 && x <= r.width && y <= r.height ? { x, y } : null;
    };
    const onPointerGone = () => {
      pointerOver = null;
    };
    window.addEventListener("pointermove", onPointerTrack, { passive: true });
    document.documentElement.addEventListener("pointerleave", onPointerGone);

    // One zoom from the whole city down to your own eyes. Zooming in past the closest the map
    // camera goes sets you down on the street; zooming out past the farthest the street camera
    // goes lifts you back above. Only a scroll that starts at the limit does it, so a long zoom
    // never changes view on its own momentum: running into the limit just says what comes next.
    let zoomLastAt = 0;
    let zoomStartedAtLimit = false;
    let zoomPush = 0;
    let zoomToldAt = 0;
    const onZoomThrough = (e: WheelEvent) => {
      const now = performance.now();
      const fresh = now - zoomLastAt > 260;
      zoomLastAt = now;
      if (liveRef.current.suspended || liveRef.current.timeControl || interiorOpenRef.current) return;
      const delta = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
      const down = !walk.enabled;
      const atLimit = down
        ? delta < 0 && camera.position.distanceTo(controls.target) <= controls.minDistance * 1.05
        : delta > 0 && walk.cameraDistance >= WALK_FOLLOW_FAR - 0.05;
      if (fresh) {
        zoomStartedAtLimit = atLimit;
        zoomPush = 0;
      }
      if (!atLimit) {
        zoomStartedAtLimit = false;
        return;
      }
      if (!zoomStartedAtLimit) {
        if (now - zoomToldAt > 6000) {
          zoomToldAt = now;
          viewNoticeRef.current?.(
            down ? "Zoom in once more to step down onto the street" : "Zoom out once more to rise above the city"
          );
        }
        return;
      }
      zoomPush += Math.abs(delta);
      if (zoomPush < 60) return;
      zoomPush = 0;
      zoomStartedAtLimit = false;
      if (down) {
        setHudViewRef.current?.("foot", undefined, "far");
      } else {
        // rise only a little way, so the zoom reads as one continuous move
        riseNearRef.current = true;
        setHudViewRef.current?.("above");
      }
    };

    // Double-click the city to stand there: on the ground under the pointer, or in front of the
    // building you clicked (on the camera's side of it), facing it.
    const onDoubleClick = (e: MouseEvent) => {
      if (walk.enabled || !cityCtrl || liveRef.current.suspended || liveRef.current.timeControl) return;
      const spot = groundUnder(e.clientX, e.clientY);
      if (spot) exploreAtRef.current?.(spot);
    };
    renderer.domElement.addEventListener("wheel", onZoomThrough, { passive: true });
    renderer.domElement.addEventListener("dblclick", onDoubleClick);

    Promise.all([loadMusedCityPlan("rome"), fetchBakedWorldState("rome")])
      .then(async ([plan, worldState]) => {
        if (disposed) return;
        const tl = timelineOf(plan);
        const initialEra = eraAt(tl, liveRef.current.year);
        if (liveRef.current.clockMode === "live") {
          liveRef.current.clockOffsetMs = worldState.worldClock.serverNowMs - Date.now();
        }
        setLoadStage("era");
        const initialCity = await fetchBakedEra(
          worldState.manifest,
          worldState.assetBaseUrl,
          initialEra.id
        );
        if (disposed) return;
        setLoadStage("scene");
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
          maxPeople: 6800,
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
            x: (forumSite?.x ?? 0) + 12,
            z: (forumSite?.z ?? 0) + 18,
            distance: 138,
            pitch: -33,
            heading: 28,
          },
          initTarget
        );
        controls.target.copy(initTarget);
        controls.update();
        introDriftRef.current = !isDirectCapture;
        rebindHeroes();
        rebuildGearCaches();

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
        if (eventParam) {
          const requestedEv = getHistoricalEvent(eventParam);
          if (requestedEv) {
            if (yearParam === null) setYear(requestedEv.year);
            window.setTimeout(() => {
              if (!disposed) {
                startHistoricalEventRef.current?.(
                  requestedEv.id,
                  startFirstPerson ? "eyes" : startWalking ? "foot" : "above"
                );
              }
            }, 60);
          } else if (startWalking) {
            setViewMode("walk");
          }
        } else if (startWalking) {
          if (startFirstPerson) pendingWalkRef.current = { camera: "eyes" };
          setViewMode("walk");
        } else if (!isDirectCapture && yearParam === null) {
          // Fresh arrival on 13 March, 44 BC: stage all five live Forum Romanum scenes
          // immediately below the opening aerial camera so the user watches them unfold live!
          const openingEv = defaultOpeningEvent();
          const openingSnap = eventStage.loadEvent(openingEv, cityCtrl, walkSurface);
          setActiveEvent(openingSnap);
          lastEventUiKeyRef.current = `${openingSnap.eventId}:0:init`;
        }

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
          setYear: (nextYear) => {
            const clamped = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(nextYear)));
            if (clamped !== Math.round(liveRef.current.year)) {
              romeAnalytics.track("year", { from: Math.round(liveRef.current.year), to: clamped });
            }
            setYear(clamped);
          },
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
            jumpTo(
              interiorCameraSpec(
                view,
                view.center[0],
                view.center[1],
                ctrl.heightAt(view.center[0], view.center[1]),
                view.rot,
                view.w,
                view.d,
                typeof lotOrSite === "string"
              )
            );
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
              originX: picked.x,
              originZ: picked.z,
              persona: buildTalkPersona(picked.person, {
                ref: picked.person.citizen?.code ?? `agent-${picked.index}`,
                x: picked.x,
                z: picked.z,
                activity: picked.activity,
                carrying: picked.carrying,
                schedule: picked.schedule,
                economy: picked.economy,
                innerLife: picked.innerLife,
              }),
            });
            return true;
          },
          talkToNotable: (id) => talkToNotableRef.current?.(id) ?? false,
          setCompanionMode: (mode) => setCompanionMode(mode),
          companionState: () => {
            const activeTalk = talkStateRef.current;
            if (!activeTalk) return null;
            if (activeTalk.notableId) {
              const staged = stage.find(activeTalk.notableId);
              if (!staged) return null;
              return {
                kind: "notable",
                id: activeTalk.notableId,
                name: staged.now.name,
                mode: companionModeRef.current,
                x: staged.x,
                y: staged.y,
                z: staged.z,
              };
            }
            const pose = companion.snapshot();
            return pose
              ? {
                  kind: activeTalk.who,
                  name: activeTalk.persona.name,
                  ...pose,
                }
              : null;
          },
          setTheme: (theme) => {
            if (!isHudThemeId(theme)) return false;
            setHudTheme(theme);
            return true;
          },
          setViewMode: (mode) => setViewMode(mode),
          openTimeMachine: (open = true) => {
            if (open) openTimeControlRef.current?.();
            else leaveTimeControlRef.current?.(null);
          },
          forkRealityPreset: (preset, forkYear) => {
            const ctrl = controllerRef.current;
            if (!ctrl) return null;
            const branch = ctrl.forkRealityPreset(preset, { forkYear });
            ctrl.setReality(branch.id);
            return branch.id;
          },
          setReality: (branchId) => {
            const ctrl = controllerRef.current;
            if (!ctrl) return false;
            ctrl.setReality(branchId);
            return true;
          },
          activeRealityId: () => controllerRef.current?.activeRealityId ?? "baseline",
          realityVisualStats: () => controllerRef.current?.realityVisualStats() ?? null,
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
          enterColosseumBattle: (kind = "waves", opponentArchetype = "murmillo") => {
            startArenaBattleRef.current?.({
              kind,
              opponentArchetype,
              jumpToColosseum: true,
            });
            return true;
          },
          combatState: () => combat.snapshot(),
          equipLoadout: (patch) => {
            const next: CharacterCombatLoadout = {
              ...playerLoadoutRef.current,
              ...patch,
            };
            playerLoadoutRef.current = next;
            combat.armory.equipActor(playerActor, next);
          },
          getPlayerLoadout: () => ({ ...playerLoadoutRef.current }),
          getGearCaches: () => gearCaches.getCaches(),
          collectNearestCache: () => {
            const origin = walk.enabled
              ? { x: walk.position.x, z: walk.position.z }
              : { x: controls.target.x, z: controls.target.z };
            const near = gearCaches.nearestUncollected(origin.x, origin.z);
            if (!near) return null;
            window.dispatchEvent(
              new CustomEvent("rome-cache-collect", { detail: { cacheId: near.id } })
            );
            return near;
          },
          resetPlayerGear: () => {
            const empty: CharacterCombatLoadout = {
              ...defaultPlayerEquipment(),
              mainHand: null,
            };
            playerLoadoutRef.current = empty;
            combat.armory.equipActor(playerActor, empty);
            gearCaches.syncCollected(new Set());
            window.dispatchEvent(new Event("rome-gear-reset"));
          },
          attackOnce: () => {
            const snap = walk.enabled
              ? walk.snapshot()
              : { x: playerActor.root.position.x, y: playerActor.root.position.y, z: playerActor.root.position.z, facing: playerActor.root.rotation.y, airborne: false, vy: 0 };
            return combat.triggerPrimaryAttack({
              weaponId: playerLoadoutRef.current.mainHand,
              airborne: snap.airborne,
              vy: snap.vy,
              x: snap.x,
              y: snap.y,
              z: snap.z,
              facing: snap.facing,
            });
          },
          auditArmoryGeometries: () => combat.armory.auditAllGeometries(),
          eventIds: HISTORICAL_EVENTS.map((ev) => ev.id),
          startEvent: (eventId, mode = "foot") => {
            const ev = getHistoricalEvent(eventId);
            if (!ev) return false;
            startHistoricalEventRef.current?.(eventId, mode);
            return true;
          },
          stopEvent: () => stopHistoricalEventRef.current?.(),
          eventState: () => eventStage.getSnapshot(),
          jumpEventAct: (actIndex) => eventStage.jumpToAct(actIndex),
          watchVignette: (vignetteId, mode) =>
            watchEventVignetteRef.current?.(vignetteId, mode),
          eventAuditActors: () => eventStage.getAuditActors(),
          eventCostumeDiagnostics: () => eventStage.getCostumeDiagnostics(),
          openOnboarding: (step = "welcome") => {
            window.dispatchEvent(
              new CustomEvent("rome-guide-open", { detail: { step } })
            );
          },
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
        romeAnalytics.track("ready", {
          load_ms: Math.round(romeAnalytics.elapsed() * 1000),
          era: cityCtrl.city.era.id,
          year: Math.round(cityCtrl.year),
          buildings: cityCtrl.city.stats.buildings,
          landmarks: cityCtrl.city.sites.length,
        });
      })
      .catch((error: unknown) => {
        if (disposed) return;
        console.error("Unable to load Historical Rome", error);
        romeAnalytics.track("error", {
          stage: "world_load",
          message: error instanceof Error ? error.message.slice(0, 120) : "load_failed",
        });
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
      } else if (introDriftRef.current && dt > 0) {
        const offset = camera.position.clone().sub(controls.target);
        const angle = dt * 0.028;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const nx = offset.x * cosA - offset.z * sinA;
        const nz = offset.x * sinA + offset.z * cosA;
        offset.x = nx;
        offset.z = nz;
        camera.position.copy(controls.target).add(offset);
      }
      if (!walking) controls.update();

      if (cityCtrl) {
        // Advance the live 24-hour Roman clock smoothly (no longer overwritten every frame!)
        cityCtrl.update(dt, camera, controls.target);

        const curHour = cityCtrl.hour;
        sunDirVec.copy(cityCtrl.sunDirection);
        const dayFactor = cityCtrl.dayFactor;

        const camDist = walking ? 6 : camera.position.distanceTo(controls.target);
        heroGroup.visible = camDist < 420 && liveRef.current.year <= 600;
        stage.sync(cityCtrl, cityCtrl.year, walkBlocked);
        stage.group.visible = camDist < 900;
        if (eventStage.currentEvent) {
          eventStage.update(
            rawDt,
            walking
              ? { x: walk.position.x, y: walk.position.y, z: walk.position.z }
              : null
          );
        }
        gearCaches.group.visible = camDist < 650;
        if (gearCaches.group.visible) gearCaches.update(now * 0.001);

        const playerSpatial: PlayerSpatialState | null = walking
          ? (() => {
              const snap = walk.snapshot();
              return {
                x: snap.x,
                y: snap.y,
                z: snap.z,
                facing: snap.facing,
                moving: snap.moving,
                running: snap.running,
              };
            })()
          : null;

        const activeTalkNow = talkStateRef.current;
        const activeModeNow: CompanionMode = walking
          ? companionModeRef.current
          : companionModeRef.current === "walk_with_me"
            ? "wait_here"
            : companionModeRef.current;

        const crowdSchedulePose =
          activeTalkNow &&
          !activeTalkNow.notableId &&
          typeof activeTalkNow.agentIndex === "number"
            ? (() => {
                const inf = cityCtrl.crowd.agentInfo(activeTalkNow.agentIndex);
                return inf
                  ? {
                      x: inf.x,
                      y: inf.y,
                      z: inf.z,
                      heading: inf.heading,
                      walking: inf.walking,
                      talking: inf.talking,
                      inside: Boolean(inf.inside),
                    }
                  : null;
              })()
            : null;

        const companionPose = companion.update({
          dt: rawDt,
          time: now * 0.001,
          player: playerSpatial,
          cameraPos: !walking ? camera.position : null,
          crowdSchedulePose,
          heightAt: groundAt,
          blocked: walkBlocked,
        });

        if (activeTalkNow?.notableId) {
          const em = companion.getEmoteState();
          stage.setActiveConversation({
            notableId: activeTalkNow.notableId,
            mode: activeModeNow,
            emote: em.emote,
            emoteRemaining: em.remaining,
          });
        } else {
          stage.setActiveConversation(null);
        }

        if (stage.group.visible || activeTalkNow?.notableId) {
          stage.update(rawDt, activeTalkNow?.notableId ? now * 0.001 : simElapsed, settleAt, {
            player: playerSpatial,
            cameraFocus: !walking ? { x: camera.position.x, z: camera.position.z } : null,
            blocked: walkBlocked,
          });
        }

        if (walking) {
          if (activeTalkNow?.notableId) {
            const st = stage.find(activeTalkNow.notableId);
            walk.lookTarget = st ? { x: st.x, z: st.z } : null;
          } else if (companionPose) {
            walk.lookTarget = { x: companionPose.x, z: companionPose.z };
          } else {
            walk.lookTarget = null;
          }
          // keep the detailed figures gathered round the player as they move through the city
          heroRebindAccum += rawDt;
          const rebindInterval = combat.getActiveArenaBounds()?.kind !== "open" ? 1.0 : 3.0;
          if (heroRebindAccum > rebindInterval) {
            heroRebindAccum = 0;
            rebindHeroes();
          }
        }
        if (!walking) {
          fpViewmodel.group.visible = false;
          if (combat.getActiveNpcCount() > 0) {
            const loadout = playerLoadoutRef.current;
            combat.update({
              dt: rawDt,
              time: now * 0.001,
              x: controls.target.x,
              y: groundAt(controls.target.x, controls.target.z),
              z: controls.target.z,
              facing: 0,
              aimYaw: 0,
              aimPitch: 0,
              moving: false,
              running: false,
              airborne: false,
              vy: 0,
              equipment: loadout,
              mainHand: loadout.mainHand,
              heightAt: groundAt,
              blocked: walkBlocked,
              applyPlayerImpulse: () => {},
            });
          }
        }
        if (
          heroGroup.visible ||
          stage.group.visible ||
          eventStage.currentEvent !== null ||
          walking ||
          companion.activeSpec ||
          combat.getActiveNpcCount() > 0
        ) {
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
            let heading = info.heading;
            let anim: CharacterAnimState;
            let lookYaw = Math.sin(heroAnimClock * 0.55 + hc.phase) * 0.28;
            let lookPitch = 0;

            if (info.walking) {
              const heavyCarry =
                Boolean(info.carrying) ||
                info.carriedProp === "amphora" ||
                info.carriedProp === "sack" ||
                info.carriedProp === "basket";
              anim = heavyCarry ? "carry_walk" : "walk";
              lookYaw = Math.sin(heroAnimClock * 0.45 + hc.phase) * 0.18;
            } else {
              switch (info.behavior) {
                case "sleeping":
                case "dozing":
                  anim = "sleep_recline";
                  lookYaw = 0;
                  lookPitch = 0.24;
                  break;
                case "sitting_resting":
                  anim = "sit_rest";
                  lookYaw = Math.sin(heroAnimClock * 0.42 + hc.phase) * 0.36;
                  break;
                case "eating_meal":
                case "snacking":
                case "drinking_tavern":
                  anim = "eat_drink";
                  lookPitch = 0.14;
                  break;
                case "praying":
                  anim = "pray_offering";
                  lookYaw = 0;
                  lookPitch = -0.14;
                  break;
                case "cheering":
                case "playing_games":
                  anim = info.posture === "sit" ? "sit_rest" : "cheer_react";
                  lookPitch = info.behavior === "playing_games" ? 0.22 : -0.10;
                  break;
                case "reading_notice":
                  anim = "inspect_tablet";
                  lookPitch = 0.14;
                  break;
                case "drawing_water":
                  anim = "draw_water";
                  lookPitch = 0.18;
                  break;
                case "chatting_pair":
                case "social_circle":
                case "haggling":
                case "salutatio_queue":
                  anim = info.talking ? "chat" : info.posture === "cheer" ? "cheer_react" : "loiter_gaze";
                  break;
                case "browsing_stall":
                  anim = info.talking ? "chat" : "loiter_gaze";
                  lookPitch = 0.12;
                  break;
                case "tending_work":
                  anim = hc.anim === "inspect_tablet" || hc.anim === "draw_water" ? hc.anim : "chat";
                  break;
                case "dallying":
                case "people_watching":
                case "listening_orator":
                default:
                  anim = info.talking ? "chat" : "loiter_gaze";
                  lookYaw = Math.sin(heroAnimClock * 0.48 + hc.phase) * 0.44;
                  break;
              }
            }

            // Passing player social awareness: familiar residents wave warmly; curious strangers glance over!
            if (playerSpatial) {
              const dist = Math.hypot(playerSpatial.x - info.x, playerSpatial.z - info.z);
              const known = Boolean(info.citizen?.code && knownCitizenRefsRef.current.has(info.citizen.code));
              if (known && dist < 6.5) {
                const toPlayer = Math.atan2(playerSpatial.x - info.x, playerSpatial.z - info.z);
                const rel = Math.atan2(Math.sin(toPlayer - heading), Math.cos(toPlayer - heading));
                lookYaw = Math.max(-0.75, Math.min(0.75, rel));
                if (!info.walking && info.behavior !== "sleeping" && info.behavior !== "dozing") {
                  heading = toPlayer;
                  anim = "wave";
                }
              } else if (!known && dist < 4.5 && info.behavior !== "sleeping" && info.behavior !== "dozing") {
                const toPlayer = Math.atan2(playerSpatial.x - info.x, playerSpatial.z - info.z);
                const rel = Math.atan2(Math.sin(toPlayer - heading), Math.cos(toPlayer - heading));
                if (Math.abs(rel) < 1.15) {
                  lookYaw = Math.max(-0.65, Math.min(0.65, rel * 0.72));
                }
              }
            }

            hc.actor.root.rotation.y = heading;
            hc.actor.applyPose(dt, {
              anim,
              time: heroAnimClock + hc.phase,
              moveSpeed: info.walking ? (info.moveSpeed > 0.1 ? info.moveSpeed : hc.speed) : 0,
              lookYaw,
              lookPitch,
              phase: hc.phase,
            });
          }
        }

        // Project floating overhead route pins, cutaway room labels & live 3D speech bubble at ~15Hz
        uiSyncAccum += rawDt;
        if (uiSyncAccum >= 0.08) {
          uiSyncAccum = 0;
          const cw = host.clientWidth || window.innerWidth;
          const ch = host.clientHeight || window.innerHeight;
          // Quantize React clock state to rendered minute boundaries so walking at 60 FPS doesn't trigger 12.5 Hz full-tree re-renders
          setDisplayHour((prev) =>
            Math.floor(prev * 60) === Math.floor(curHour * 60) ? prev : curHour
          );

          const evSnap = eventStage.getSnapshot();
          const evKey = evSnap && evSnap.eventId
            ? `${evSnap.eventId}:${evSnap.actIndex}:${evSnap.playing ? 1 : 0}:${Math.round(evSnap.progress * 40)}:${evSnap.playerDistanceM !== null ? Math.round(evSnap.playerDistanceM) : -1}:${evSnap.reachedHeart ? 1 : 0}:${evSnap.completed ? 1 : 0}:${evSnap.actsWitnessed.length}:${evSnap.activeVignetteId ?? ""}`
            : "";
          if (evKey !== lastEventUiKeyRef.current) {
            lastEventUiKeyRef.current = evKey;
            setActiveEvent(evSnap && evSnap.eventId ? evSnap : null);
          }

          if (eventStage.currentEvent && !interiorOpenRef.current) {
            let bubbles = eventStage.getProjectedSpeechBubbles(camera, cw, ch);
            // the "Explore here" pin is the player's own mark: a bubble never sits on it
            const pin = dropSpotRef.current;
            if (pin && !walking && bubbles.length) {
              const pv = new THREE.Vector3(pin.x, cityCtrl ? cityCtrl.heightAt(pin.x, pin.z) : 0, pin.z).project(camera);
              const px = (pv.x * 0.5 + 0.5) * cw;
              const py = (-pv.y * 0.5 + 0.5) * ch;
              bubbles = bubbles.filter((b) => Math.abs(b.screenX - px) > 220 || b.screenY < py - 150 || b.screenY > py + 110);
            }
            const speechKey = bubbles
              .map((b) => `${b.id}@${Math.round(b.screenX / 4)},${Math.round(b.screenY / 4)}`)
              .join("|");
            if (speechKey !== lastSpeechUiKeyRef.current) {
              lastSpeechUiKeyRef.current = speechKey;
              setEventSpeechBubbles(bubbles);
            }
          } else if (lastSpeechUiKeyRef.current !== "") {
            lastSpeechUiKeyRef.current = "";
            setEventSpeechBubbles([]);
          }

          const speech = talkSpeechRef.current;
          if (speech && activeTalkNow && (speech.thinking || now < speech.expiresAt)) {
            let bx: number | null = null;
            let by = 0;
            let bz = 0;
            if (activeTalkNow.notableId) {
              const st = stage.find(activeTalkNow.notableId);
              if (st) {
                bx = st.x;
                by = st.y + 2.25;
                bz = st.z;
              }
            } else if (companionPose) {
              bx = companionPose.x;
              by = companionPose.y + 2.25;
              bz = companionPose.z;
            } else if (typeof activeTalkNow.agentIndex === "number") {
              const inf = cityCtrl.crowd.agentInfo(activeTalkNow.agentIndex);
              if (inf) {
                bx = inf.x;
                by = inf.y + 2.25;
                bz = inf.z;
              }
            }
            if (bx !== null) {
              const pv = new THREE.Vector3(bx, by, bz).project(camera);
              if (pv.z >= -1 && pv.z <= 1 && Math.abs(pv.x) <= 0.96 && Math.abs(pv.y) <= 0.92) {
                setSpeechBubble({
                  x: (pv.x * 0.5 + 0.5) * cw,
                  y: (-pv.y * 0.5 + 0.5) * ch,
                  speaker: speech.speaker,
                  text: speech.text,
                  thinking: speech.thinking,
                });
              } else {
                setSpeechBubble((prev) => (prev ? null : prev));
              }
            } else {
              setSpeechBubble((prev) => (prev ? null : prev));
            }
          } else {
            if (speech && !speech.thinking && now >= speech.expiresAt) {
              talkSpeechRef.current = null;
            }
            setSpeechBubble((prev) => (prev ? null : prev));
          }
          if (liveRef.current.selectedAgentIndex >= 0 && !cityCtrl.interior) {
            setRouteBadges(cityCtrl.projectSelectedRouteBadges(camera, cw, ch));
          } else {
            setRouteBadges((prev) => (prev.length ? [] : prev));
          }
          const talkEl = document.querySelector(".glade-talk-panel");
          const talkRect = talkEl ? talkEl.getBoundingClientRect() : null;
          const leftInset = Math.max(
            liveRef.current.leftPanelOpen ? 454 : 24,
            talkRect && talkRect.width > 0 && talkRect.left < cw * 0.5 ? Math.ceil(talkRect.right + 12) : 0
          );
          const rightInset = Math.max(
            liveRef.current.rightPanelOpen ? 424 : 24,
            talkRect && talkRect.width > 0 && talkRect.left >= cw * 0.5 ? Math.ceil(cw - talkRect.left + 12) : 0
          );
          if (cityCtrl.interior) {
            setRoomLabels(
              cityCtrl.projectInteriorRoomLabels(camera, cw, ch, {
                leftInset,
                rightInset,
              })
            );
            setAtlasLabels((prev) => (prev.length ? [] : prev));
          } else {
            setRoomLabels((prev) => (prev.length ? [] : prev));
            if (liveRef.current.showLabels && !walking) {
              const avoidBoxes: { x: number; y: number; hw: number; hh: number }[] = [];
              // Keep world labels cleanly clear of ALL active HUD chrome & prominent world marks (panels, talk drawer, guide card, director bar, corners, dock, time machine, goals, notable plates, caches)
              for (const el of document.querySelectorAll(
                ".tm-read, .tm-slab, .rh-guide-card, .rh-guide-popover, .rh-guide-toast, .rh-evbar, .rh-evspeech, .glade-speech-bubble, .glade-talk-panel, .rh-panel, .rh-place, .rh-figures, .rh-tl, .rh-tr, .rh-bl, .rh-br, .rh-dock, .rh-toast, .rh-wm.is-goal, .rh-wm.rh-plate, .rh-wm.is-cache"
              )) {
                const r = el.getBoundingClientRect();
                if (r.width < 2 || r.height < 2) continue;
                avoidBoxes.push({
                  x: r.left + r.width / 2,
                  y: r.top + r.height / 2,
                  hw: r.width / 2 + 8,
                  hh: r.height / 2 + 8,
                });
              }
              if (stage.group.visible) {
                const pv = new THREE.Vector3();
                for (const n of stage.list()) {
                  pv.set(n.x, n.y + 2.1, n.z).project(camera);
                  if (pv.z >= -1 && pv.z <= 1 && pv.x >= -1 && pv.x <= 1 && pv.y >= -1 && pv.y <= 1) {
                    const sx = (pv.x * 0.5 + 0.5) * cw;
                    const sy = (-pv.y * 0.5 + 0.5) * ch;
                    // a named figure is a diamond over its head (its name shows on hover)
                    avoidBoxes.push({ x: sx, y: sy - 16, hw: 28, hh: 26 });
                  }
                }
              }
              setAtlasLabels(
                cityCtrl.projectAtlasLabels(camera, cw, ch, {
                  leftInset,
                  rightInset,
                  avoidBoxes,
                  pointer: pointerOver,
                })
              );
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
      window.removeEventListener("pointermove", onPointerTrack);
      document.documentElement.removeEventListener("pointerleave", onPointerGone);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("wheel", onZoomThrough);
      renderer.domElement.removeEventListener("dblclick", onDoubleClick);
      controls.removeEventListener("start", cancelFly);
      controls.dispose();
      walk.dispose();
      walkSurface.reset();
      stage.dispose();
      eventStage.dispose();
      companion.dispose();
      gearCaches.dispose();
      combat.dispose();
      walkRef.current = null;
      playerActorRef.current = null;
      combatRef.current = null;
      gearCachesRef.current = null;
      rebuildCachesRef.current = null;
      stageRef.current = null;
      eventStageRef.current = null;
      companionRef.current = null;
      walkBlockedRef.current = null;
      landBlockedRef.current = null;
      groundAtRef.current = null;
      settleAtRef.current = null;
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
    romeAnalytics.track("tour_step", { stop_index: clamped, stop_id: stop.id });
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
      originX: stop?.x,
      originZ: stop?.z,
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

  /** Resolve live world position & place label for whoever the user is currently talking to. */
  const resolveTalkLocation = () => {
    const activeTalk = talkStateRef.current;
    const ctrl = controllerRef.current;
    const walk = walkRef.current;
    let x = activeTalk?.originX ?? controlsRef.current?.target.x ?? 0;
    let z = activeTalk?.originZ ?? controlsRef.current?.target.z ?? 0;
    if (activeTalk?.notableId) {
      const staged = stageRef.current?.find(activeTalk.notableId);
      if (staged) {
        x = staged.x;
        z = staged.z;
      }
    } else {
      const pose = companionRef.current?.snapshot();
      if (pose) {
        x = pose.x;
        z = pose.z;
      } else if (typeof activeTalk?.agentIndex === "number" && ctrl) {
        const inf = ctrl.crowd.agentInfo(activeTalk.agentIndex);
        if (inf) {
          x = inf.x;
          z = inf.z;
        }
      } else if (walk?.enabled) {
        x = walk.position.x;
        z = walk.position.z;
      }
    }
    let currentPlace = playerHudCtxRef.current.placeName;
    if (ctrl) {
      const yr = Math.round(ctrl.year);
      const siteIdx = ctrl.places.siteAt(x, z, yr);
      if (siteIdx >= 0) {
        currentPlace = ctrl.city.sites[siteIdx].name.replace(/\s*\(.*\)$/, "");
      } else {
        const atlas = ctrl.selectAtlasPoint(x, z);
        if (atlas?.kind === "atlas") {
          currentPlace = atlas.street?.name ?? atlas.zone?.name ?? atlas.title;
        }
      }
    }
    return { x, z, currentPlace };
  };

  /** Build fresh live persona + visitor identity + civs.mused.com memory + 3D walking state on every turn. */
  const buildLiveTalkPayload = (messages: TalkMessage[]): LiveTalkPayload => {
    const activeTalk = talkStateRef.current;
    if (!activeTalk) {
      return {
        persona: { name: "Resident", year, city_name: "Rome" },
      };
    }
    const ctrl = controllerRef.current;
    const walk = walkRef.current;
    const yr = ctrl ? Math.round(ctrl.year) : year;
    const hr = ctrl ? ctrl.hour : displayHour;
    const { x, z, currentPlace } = resolveTalkLocation();

    const nearby = ctrl
      ? ctrl.city.sites
          .filter((s) => yr >= s.from && yr < s.to)
          .sort(
            (a, b) =>
              Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)
          )
          .slice(0, 8)
          .map((s) => `${s.name} (${s.type.replace(/_/g, " ")})`)
      : activeTalk.persona.nearby;

    const livePersona: TalkPersona = {
      ...activeTalk.persona,
      year: yr,
      clock: formatClock(hr),
      nearby,
    };

    const walking = Boolean(walk?.enabled);
    const snap = walking && walk ? walk.snapshot() : null;
    const modeNow = companionModeRef.current;
    const interactionMode: CompanionInteractionMode = !walking
      ? modeNow === "follow_their_day"
        ? "strolling"
        : "aerial"
      : modeNow === "walk_with_me"
        ? "walking_together"
        : modeNow === "follow_their_day"
          ? "strolling"
          : "standing_together";

    const distance_m = snap
      ? Math.round(Math.hypot(snap.x - x, snap.z - z) * 10) / 10
      : undefined;

    const enriched = buildEnrichedTalkContext({
      cityId: ROME_CITY_ID,
      persona: livePersona,
      messages,
      runtime: {
        carrying: playerHudCtxRef.current.carrying,
        activeErrand: playerHudCtxRef.current.activeErrand,
        currentPlace,
      },
      interaction: {
        mode: interactionMode,
        distance_m,
        player_moving: snap?.moving ?? false,
        companion_following: walking && modeNow === "walk_with_me",
        current_place: currentPlace,
      },
    });

    return {
      ...enriched,
      currentPlace,
    };
  };

  /** Drop straight into Walk Mode beside the character you're talking to without closing the chat. */
  const walkWithActiveCharacter = () => {
    setCompanionMode("walk_with_me");
    companionModeRef.current = "walk_with_me";
    if (viewModeRef.current !== "walk") {
      closeLotInterior();
      controllerRef.current?.clearSelectedRoute();
      liveRef.current.selectedAgentIndex = -1;
      setFollowSelected(false);
      setRouteBadges([]);
      setSelection(null);
      setViewMode("walk");
    }
  };

  // --- HUD wiring -----------------------------------------------------------------------------------------

  /** Change the year. Crossing into another era fetches its canonical pre-baked world bundle. */
  const commitYear = (nextYear: number) => {
    const clamped = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(nextYear)));
    if (clamped === year) return;
    romeAnalytics.track("year", { from: Math.round(year), to: clamped });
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
      // Street level clears the aerial dossier/cutaway, but keeps an active conversation open
      // so you can step straight onto the street and walk around with the character!
      closeLotInterior();
      controllerRef.current?.clearSelectedRoute();
      liveRef.current.selectedAgentIndex = -1;
      setFollowSelected(false);
      setRouteBadges([]);
      setSelection(null);
      setDropSpot(null);
      if (talkStateRef.current) {
        setCompanionMode("walk_with_me");
      }
    } else if (walkRef.current?.enabled) {
      // rising again: leave the mark where you stood, so one click sets you back down there
      const stood = walkRef.current.snapshot();
      setDropSpot({ x: stood.x, z: stood.z });
    }
    setViewMode(mode);
  };

  const activateEventNow = (ev: HistoricalEventDef, mode: HudView) => {
    const ctrl = controllerRef.current;
    const evStage = eventStageRef.current;
    if (!ctrl || !evStage) return;
    introDriftRef.current = false;
    closeLotInterior();
    setSelection(null);
    setTalkState(null);
    applyHourChoice(ev.hour, "");
    const snap = evStage.loadEvent(ev, ctrl, walkSurfaceRef.current ?? undefined);
    lastEventUiKeyRef.current = `${snap.eventId}:${snap.actIndex}:init`;
    setActiveEvent(snap);
    romeAnalytics.track("historical_event", {
      event_id: ev.id,
      year: ev.year,
      mode,
    });
    if (mode === "above") {
      const spec = evStage.resolveWatchCameraSpec(null);
      if (spec) {
        const wasWalking = Boolean(walkRef.current?.enabled);
        if (wasWalking) {
          pendingAerialSpecRef.current = spec;
          changeViewMode("aerial");
        } else {
          flyToSpec(spec);
        }
      }
    } else {
      const clearPose = evStage.resolveFirstPersonSpawn(null);
      const faceX = snap.vignettes[0]?.x ?? snap.center.x;
      const faceZ = snap.vignettes[0]?.z ?? snap.center.z;
      const spawn = clearPose
        ? { x: clearPose.x, z: clearPose.z, face: { x: faceX, z: faceZ } }
        : { x: snap.center.x + 8, z: snap.center.z + 8, face: { x: faceX, z: faceZ } };
      setHudView(mode, spawn);
    }
  };

  const startHistoricalEvent = (eventId: string, mode: HudView) => {
    const ev = getHistoricalEvent(eventId);
    const ctrl = controllerRef.current;
    if (!ev || !ctrl) return;
    userEndedEventRef.current = false;
    introDriftRef.current = false;
    const targetEraId = eraAt(ctrl.timeline, ev.year).id;
    if (targetEraId === ctrl.city.era.id) {
      pendingEventLaunchRef.current = null;
      if (Math.round(ctrl.year) !== ev.year) {
        ctrl.setYear(ev.year);
      }
      if (Math.round(year) !== ev.year) {
        commitYear(ev.year);
      }
      activateEventNow(ev, mode);
    } else {
      pendingEventLaunchRef.current = { eventId: ev.id, mode };
      commitYear(ev.year);
    }
  };

  const stopHistoricalEvent = () => {
    userEndedEventRef.current = true;
    pendingEventLaunchRef.current = null;
    eventStageRef.current?.clearStage();
    lastEventUiKeyRef.current = "";
    lastSpeechUiKeyRef.current = "";
    setActiveEvent(null);
    setEventSpeechBubbles([]);
  };

  const watchEventVignette = (vignetteId: string | null, mode?: HudView) => {
    const evStage = eventStageRef.current;
    const ctrl = controllerRef.current;
    if (!evStage || !ctrl || !evStage.currentEvent) return;
    introDriftRef.current = false;
    evStage.setActiveVignette(vignetteId);
    const snap = evStage.getSnapshot();
    if (!snap) return;
    setActiveEvent(snap);
    const targetMode: HudView =
      mode ?? (walkRef.current?.enabled ? (walkRef.current.firstPerson ? "eyes" : "foot") : "above");
    if (targetMode === "above") {
      const spec = evStage.resolveWatchCameraSpec(vignetteId);
      if (spec) {
        if (walkRef.current?.enabled) {
          pendingAerialSpecRef.current = spec;
          changeViewMode("aerial");
        } else {
          flyToSpec(spec);
        }
      }
      return;
    }
    const clearPose = evStage.resolveFirstPersonSpawn(vignetteId);
    const vig = vignetteId ? snap.vignettes.find((v) => v.id === vignetteId) : snap.vignettes[0];
    const faceX = vig?.x ?? snap.center.x;
    const faceZ = vig?.z ?? snap.center.z;
    const spawn = clearPose
      ? { x: clearPose.x, z: clearPose.z, face: { x: faceX, z: faceZ } }
      : { x: faceX + 6, z: faceZ + 6, face: { x: faceX, z: faceZ } };
    setHudView(targetMode, spawn);
  };

  const setEventView = (mode: HudView) => {
    const ctrl = controllerRef.current;
    const evStage = eventStageRef.current;
    const ev = evStage?.currentEvent;
    if (!ctrl || !evStage || !ev) {
      setHudView(mode);
      return;
    }
    const snap = evStage.getSnapshot();
    if (!snap) return;
    if (mode === "above") {
      const spec = evStage.resolveWatchCameraSpec(snap.activeVignetteId);
      const wasWalking = Boolean(walkRef.current?.enabled);
      if (spec) {
        if (wasWalking) {
          pendingAerialSpecRef.current = spec;
          changeViewMode("aerial");
        } else {
          flyToSpec(spec);
        }
      } else if (wasWalking) {
        changeViewMode("aerial");
      }
      return;
    }
    if (walkRef.current?.enabled) {
      walkRef.current.setFirstPerson(mode === "eyes");
      return;
    }
    const clearPose = evStage.resolveFirstPersonSpawn(snap.activeVignetteId);
    const vig = snap.activeVignetteId
      ? snap.vignettes.find((v) => v.id === snap.activeVignetteId)
      : snap.vignettes[0];
    const faceX = vig?.x ?? snap.center.x;
    const faceZ = vig?.z ?? snap.center.z;
    const spawn = clearPose
      ? { x: clearPose.x, z: clearPose.z, face: { x: faceX, z: faceZ } }
      : { x: faceX + 6, z: faceZ + 6, face: { x: faceX, z: faceZ } };
    setHudView(mode, spawn);
  };

  /**
   * Every way of changing how the city is seen ends here: the view switch, a double-click on the
   * city, zooming past the limit, a card's "Walk here". `at` sets you down at that spot (or the
   * nearest free ground), facing `face`; without it you land under the middle of the view.
   */
  const setHudView = (
    view: HudView,
    at?: { x: number; z: number; face?: { x: number; z: number } },
    camera?: "follow" | "eyes" | "far"
  ) => {
    introDriftRef.current = false;
    if (view === "above") {
      changeViewMode("aerial");
      return;
    }
    const want = camera ?? (view === "eyes" ? "eyes" : "follow");
    const walk = walkRef.current;
    if (walk?.enabled) {
      if (at) walk.teleport(at.x, at.z, at.face);
      if (want === "far") walk.setCameraDistance(WALK_FOLLOW_FAR);
      else walk.setFirstPerson(want === "eyes");
      return;
    }
    // First time jumping into the scene from the aerial view (via First Person / On Foot):
    // immediately immerse the player in the era's live historical date & unfolding event!
    if (
      !at &&
      !eventStageRef.current?.currentEvent &&
      !userEndedEventRef.current &&
      !pendingEventLaunchRef.current &&
      !pendingArenaSpawnRef.current &&
      !talkStateRef.current &&
      controllerRef.current
    ) {
      const yr = Math.round(controllerRef.current.year);
      const chosen =
        yr >= -50 && yr <= -40 ? defaultOpeningEvent() : eventForYear(yr);
      if (eraAt(controllerRef.current.timeline, chosen.year).id === controllerRef.current.city.era.id) {
        startHistoricalEvent(chosen.id, view);
        return;
      }
    }
    let spot = at ? { x: at.x, z: at.z } : null;
    let face = at?.face;
    const cam = cameraRef.current;
    const blocked = landBlockedRef.current;
    if (spot && cam && blocked?.(spot.x, spot.z)) {
      // a building or the river was picked: stand in front of it on the camera's side, facing it
      const dx = cam.position.x - spot.x;
      const dz = cam.position.z - spot.z;
      const len = Math.hypot(dx, dz) || 1;
      for (let back = 2; back <= 160; back += 2) {
        const px = at!.x + (dx / len) * back;
        const pz = at!.z + (dz / len) * back;
        if (!blocked(px, pz)) {
          spot = { x: px, z: pz };
          face = face ?? { x: at!.x, z: at!.z };
          break;
        }
      }
    }
    pendingWalkRef.current = { x: spot?.x, z: spot?.z, face, camera: want };
    changeViewMode("walk");
  };

  /**
   * Jump in: go down to the street at a spot chosen from above (its pin, a double-click on the
   * city or on the plan, a card's "Walk here"). You arrive in the street camera you last used,
   * through your own eyes the first time, and are told the way back out.
   */
  const exploreAt = (at: { x: number; z: number }) => {
    const fromAbove = !walkRef.current?.enabled;
    setHudView(groundCamRef.current === "eyes" ? "eyes" : "foot", at);
    if (fromAbove) {
      viewNoticeRef.current?.("You are on foot. Tab, or Above at the bottom left, lifts you back out.");
    }
  };

  /** Where "Walk here" on the open card sets you down. */
  const selectionSpot = (): { x: number; z: number } | null => {
    if (!selection) return null;
    if (selection.kind === "site") return { x: selection.site.x, z: selection.site.z };
    if (selection.kind === "person" || selection.kind === "lot") {
      return { x: selection.x, z: selection.z };
    }
    // a street, quarter or square of the city itself; not the far country round it
    if (selection.kind === "atlas" && (selection.street || selection.zone || selection.clearing)) {
      return { x: selection.x, z: selection.z };
    }
    return null;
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
    if (viewModeRef.current !== "walk") {
      liveRef.current.selectedAgentIndex = picked.index;
      setSelection(picked);
    }
    setCompanionMode(viewModeRef.current === "walk" ? "walk_with_me" : "wait_here");
    setTalkState({
      who: "resident",
      agentIndex: picked.index,
      originX: picked.x,
      originZ: picked.z,
      persona: buildTalkPersona(picked.person, {
        ref: picked.person.citizen?.code ?? `agent-${picked.index}`,
        x: picked.x,
        z: picked.z,
        activity: picked.activity,
        carrying: picked.carrying,
        schedule: picked.schedule,
        economy: picked.economy,
        innerLife: picked.innerLife,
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
    setCompanionMode(viewModeRef.current === "walk" ? "walk_with_me" : "wait_here");
    setTalkState({
      who: "resident",
      notableId: who.id,
      originX: staged.x,
      originZ: staged.z,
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

  /**
   * What must be let go when the scene has been rebuilt for another age outside the year effect
   * (the time control does it under its own clock): everything that pointed into the old one.
   */
  const afterEraRebuilt = () => {
    rebindHeroesRef.current?.();
    rebuildCachesRef.current?.();
    setSelection(null);
    setInteriorView(null);
    setRoomLabels([]);
    setFollowSelected(false);
    liveRef.current.followAgentIndex = -1;
    liveRef.current.selectedAgentIndex = -1;
    setRouteBadges([]);
    setTalkState(null);
    eventStageRef.current?.clearStage();
    lastEventUiKeyRef.current = "";
    lastSpeechUiKeyRef.current = "";
    setActiveEvent(null);
    setEventSpeechBubbles([]);
  };

  /**
   * The time control runs on the city itself: the camera pulls back to see it whole, the timeline
   * lies over it, and the years it shows are drawn on the real streets and buildings.
   */
  const openTimeMachine = () => {
    const cam = cameraRef.current;
    const controls = controlsRef.current;
    const ctrl = controllerRef.current;
    if (!isLoaded || !cam || !controls || !ctrl || timeMachineOpen) return;
    romeAnalytics.track("time_machine", { open: true, year: Math.round(year) });
    introDriftRef.current = false;
    closeLotInterior();
    ctrl.clearSelectedRoute();
    liveRef.current.selectedAgentIndex = -1;
    setFollowSelected(false);
    setRouteBadges([]);
    setSelection(null);
    setDropSpot(null);
    setTalkState(null);
    timeLiveRef.current = {
      building: null,
      pending: null,
      wantEra: null,
      wantSince: 0,
      failedEra: null,
      eventId: userEndedEventRef.current ? null : (eventStageRef.current?.currentEvent?.id ?? null),
      leaving: false,
    };
    liveRef.current.timeControl = true;
    const walk = walkRef.current;
    if (walk?.enabled) {
      // from the street: rise first, and come back down over the same spot afterwards
      const stood = walk.snapshot();
      const backCam = cam.clone();
      const backTarget = new THREE.Vector3();
      ctrl.placeCamera(
        backCam,
        { x: stood.x, z: stood.z, distance: 170, pitch: -36, heading: stood.bearing },
        backTarget
      );
      timeReturnRef.current = {
        pos: backCam.position.clone(),
        target: backTarget,
        street: {
          x: stood.x,
          z: stood.z,
          face: { x: stood.x + Math.sin(stood.aimYaw) * 6, z: stood.z + Math.cos(stood.aimYaw) * 6 },
          camera: stood.firstPerson ? "eyes" : "follow",
        },
      };
      pendingAerialSpecRef.current = { x: stood.x, z: stood.z, distance: 5200, pitch: -58, heading: 24 };
      changeViewMode("aerial");
    } else {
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
    }
    setTimeMachineOpen(true);
  };

  /**
   * Leave the time control: stay in the year it shows (`toYear`), or go back to the year it was
   * opened from (null). Either way the city's people and trade are settled for that year, and the
   * camera returns to where it was: opened on foot, you are set down again where you stood.
   */
  const leaveTimeControl = (toYear: number | null) => {
    const live = timeLiveRef.current;
    if (!live || live.leaving) return;
    live.leaving = true;
    liveRef.current.timeControl = false;
    setTimeMachineOpen(false);
    const back = timeReturnRef.current;
    timeReturnRef.current = null;
    const flyBack = () => {
      if (!back) return;
      liveRef.current.desiredPos.copy(back.pos);
      liveRef.current.desiredTarget.copy(back.target);
      liveRef.current.animatingCam = true;
    };
    const street = back?.street ?? null;
    // opened on foot: down to the same spot, facing the same way, once the city stands for the year
    const comeDown = () => {
      if (!street) return;
      const setView = setHudViewRef.current;
      if (!setView) {
        flyBack();
        return;
      }
      setView(
        street.camera === "eyes" ? "eyes" : "foot",
        { x: street.x, z: street.z, face: street.face },
        street.camera
      );
      if (pendingWalkRef.current) pendingWalkRef.current.keepAerialPose = true;
    };
    if (!street) flyBack();
    const target =
      toYear === null ? year : Math.max(MIN_YEAR, Math.min(MAX_YEAR, Math.round(toYear)));
    const settle = () => {
      timeLiveRef.current = null;
      const ctrl = controllerRef.current;
      if (!ctrl) return;
      if (target !== year) {
        // the year effect settles the city for it (it is already drawn at that year)
        const standing = eraAt(ctrl.timeline, target).id === ctrl.city.era.id;
        commitYear(target);
        // an age that must still be built is waited for from above, under its busy notice
        if (standing) comeDown();
        else if (street) flyBack();
        return;
      }
      // the same year as before: put the city itself back
      if (eraAt(ctrl.timeline, year).id !== ctrl.city.era.id) {
        setEraBusy(`Returning to ${formatYear(year)}`);
        ctrl
          .setYearAsync(year)
          .then(() => {
            afterEraRebuiltRef.current?.();
            if (live.eventId) restageEventRef.current?.(live.eventId);
            comeDown();
          })
          .catch((err: unknown) => {
            console.error("Failed to return to the canonical Rome era", err);
            if (street) flyBack();
            setLoadFailed(true);
          })
          .finally(() => setEraBusy(null));
      } else {
        ctrl.setYear(year);
        // the age was left and built again on the way: the scene that was playing goes back on
        if (live.eventId && !eventStageRef.current?.currentEvent) {
          restageEventRef.current?.(live.eventId);
        }
        comeDown();
      }
    };
    // an age still being built finishes first, or it would arrive after the city was put back
    if (live.pending) {
      setEraBusy(`Loading Rome for ${formatYear(target)}`);
      live.pending.then(() => {
        setEraBusy(null);
        settle();
      });
    } else {
      settle();
    }
  };

  /** Put a staged event back on after its age was rebuilt (its scenes start again from the top). */
  const restageEvent = (eventId: string) => {
    const ctrl = controllerRef.current;
    const evStage = eventStageRef.current;
    const opening = defaultOpeningEvent();
    const ev = opening.id === eventId ? opening : getHistoricalEvent(eventId);
    if (!ctrl || !evStage || !ev || userEndedEventRef.current) return;
    if (eraAt(ctrl.timeline, ev.year).id !== ctrl.city.era.id) return;
    const snap = evStage.loadEvent(ev, ctrl, walkSurfaceRef.current ?? undefined);
    lastEventUiKeyRef.current = `${snap.eventId}:${snap.actIndex}:init`;
    setActiveEvent(snap);
  };

  const hudStartArenaBattle = (opts: {
    kind: ArenaMatchKind;
    opponentArchetype?: string;
    jumpToColosseum?: boolean;
  }) => {
    const ctrl = controllerRef.current;
    const combat = combatRef.current;
    const walk = walkRef.current;
    if (!ctrl || !combat) return;
    setTalkState(null);

    const wantLudus = opts.kind === "ludus";
    const wantColosseum =
      opts.jumpToColosseum !== false &&
      (opts.kind === "waves" || opts.kind === "duel" || opts.kind === "skirmish");
    const bounds = wantLudus
      ? resolveArenaBounds(ctrl, "ludus", ctrl.year)
      : wantColosseum
        ? resolveArenaBounds(ctrl, "colosseum", ctrl.year)
        : null;

    let spawnX = walk?.enabled ? walk.position.x : controlsRef.current?.target.x ?? 0;
    let spawnZ = walk?.enabled ? walk.position.z : controlsRef.current?.target.z ?? 0;
    let lookYaw = 0;

    if (bounds && bounds.available) {
      // Place player clearly inside the golden Colosseum / Ludus Magnus sand oval facing the center!
      const u = 0;
      const v = -Math.min(11, bounds.rz * 0.34);
      const rc = Math.cos(bounds.rot);
      const rs = Math.sin(bounds.rot);
      spawnX = bounds.cx + u * rc - v * rs;
      spawnZ = bounds.cz + u * rs + v * rc;
      lookYaw = Math.atan2(bounds.cx - spawnX, bounds.cz - spawnZ);
    }

    const heightFn = groundAtRef.current ?? ((x: number, z: number) => ctrl.heightAt(x, z));
    const blockedFn = walkBlockedRef.current ?? undefined;

    if (walk?.enabled) {
      walk.teleport(spawnX, spawnZ, bounds ? { x: bounds.cx, z: bounds.cz } : undefined);
    } else {
      pendingArenaSpawnRef.current = { x: spawnX, z: spawnZ, lookYaw };
      changeViewMode("walk");
    }

    combat.startBattle({
      kind: opts.kind,
      opponentArchetype: opts.opponentArchetype,
      playerPos: { x: spawnX, z: spawnZ },
      bounds: bounds && bounds.available ? bounds : null,
      heightAt: heightFn,
      blocked: blockedFn,
    });
    romeAnalytics.track("arena_start", {
      kind: opts.kind,
      opponent: opts.opponentArchetype ?? "default",
      year: Math.round(ctrl.year),
    });
    rebindHeroesRef.current?.();
  };

  const hudLeaveArenaBattle = () => {
    combatRef.current?.clearBattle();
    romeAnalytics.track("arena_leave", { year: Math.round(liveRef.current.year) });
    rebindHeroesRef.current?.();
  };

  const hudChallengeCitizen = (agentIndex: number) => {
    const ctrl = controllerRef.current;
    const combat = combatRef.current;
    const walk = walkRef.current;
    if (!ctrl || !combat) return false;
    const info = ctrl.crowd.agentInfo(agentIndex);
    if (!info || !info.active) return false;
    const heightFn = groundAtRef.current ?? ((x: number, z: number) => ctrl.heightAt(x, z));
    const blockedFn = walkBlockedRef.current ?? undefined;
    const playerPos = walk?.enabled
      ? { x: walk.position.x, z: walk.position.z }
      : { x: info.x + 2.5, z: info.z + 2.5 };
    combat.challengeStreetCitizen({
      name: (info.citizen?.name ?? info.role).split(",")[0],
      occupation: info.citizen?.occupation ?? info.work?.occupation ?? info.role,
      agentIndex,
      x: info.x,
      z: info.z,
      playerPos,
      heightAt: heightFn,
      blocked: blockedFn,
    });
    rebindHeroesRef.current?.();
    return true;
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
    setHudView: typeof setHudView;
    hudSelectAgent: typeof hudSelectAgent;
    hudTalkToAgent: typeof hudTalkToAgent;
    hudTalkToNotable: typeof hudTalkToNotable;
    openTimeMachine: typeof openTimeMachine;
    applyHourChoice: typeof applyHourChoice;
    snapToLiveClock: typeof snapToLiveClock;
    goToTourStop: typeof goToTourStop;
    openGuideTalk: typeof openGuideTalk;
    hudStartArenaBattle: typeof hudStartArenaBattle;
    hudLeaveArenaBattle: typeof hudLeaveArenaBattle;
    hudChallengeCitizen: typeof hudChallengeCitizen;
    activateEventNow: typeof activateEventNow;
    startHistoricalEvent: typeof startHistoricalEvent;
    stopHistoricalEvent: typeof stopHistoricalEvent;
    setEventView: typeof setEventView;
    watchEventVignette: typeof watchEventVignette;
  } | null>(null);
  useEffect(() => {
    talkToNotableRef.current = hudTalkToNotable;
    activateEventNowRef.current = activateEventNow;
    startHistoricalEventRef.current = startHistoricalEvent;
    stopHistoricalEventRef.current = stopHistoricalEvent;
    watchEventVignetteRef.current = watchEventVignette;
    startArenaBattleRef.current = hudStartArenaBattle;
    setHudViewRef.current = setHudView;
    exploreAtRef.current = exploreAt;
    afterEraRebuiltRef.current = afterEraRebuilt;
    leaveTimeControlRef.current = leaveTimeControl;
    openTimeControlRef.current = openTimeMachine;
    restageEventRef.current = restageEvent;
    hudActions.current = {
      flyToSpec,
      commitYear,
      goToPreset,
      setPausedFromHud,
      setLocalTimeScale,
      changeViewMode,
      setHudView,
      hudSelectAgent,
      hudTalkToAgent,
      hudTalkToNotable,
      openTimeMachine,
      applyHourChoice,
      snapToLiveClock,
      goToTourStop,
      openGuideTalk,
      hudStartArenaBattle,
      hudLeaveArenaBattle,
      hudChallengeCitizen,
      activateEventNow,
      startHistoricalEvent,
      stopHistoricalEvent,
      setEventView,
      watchEventVignette,
    };
  });

  /**
   * The time control's hold on the real city. Inside the age that stands, the year is drawn at
   * once (the buildings' life windows: one uniform). In another age the city is held at the near
   * edge of its own until the playhead has rested there a moment, then that age is fetched and
   * built, which takes seconds: the name returned is what the clock waits for.
   */
  const timeLive = useMemo(
    () => ({
      show: (y: number): string | null => {
        const ctrl = controllerRef.current;
        const live = timeLiveRef.current;
        if (!ctrl || !live || live.leaving) return null;
        if (live.building) return live.building;
        const standingId = ctrl.city.era.id;
        const target = eraAt(ctrl.timeline, y);
        if (target.id === standingId) {
          live.wantEra = null;
          ctrl.setViewYear(y);
          return null;
        }
        // held at the near edge of the age that stands, until the other one is built
        const era = ctrl.timeline.eras.find((e) => e.id === standingId);
        if (era) ctrl.setViewYear(y < era.from ? era.from : era.to - 0.51);
        if (live.failedEra === target.id) return null;
        const now = performance.now();
        if (live.wantEra !== target.id) {
          live.wantEra = target.id;
          live.wantSince = now;
        }
        if (now - live.wantSince < 320) return target.name;
        live.building = target.name;
        const at = Math.max(target.from, Math.min(target.to - 1, Math.round(y)));
        live.pending = new Promise<void>((resolve) => {
          // a moment first, so the line that says what is being built is on screen before the work
          window.setTimeout(() => {
            ctrl
              .setYearAsync(at)
              .then(() => {
                if (timeLiveRef.current === live) afterEraRebuiltRef.current?.();
              })
              .catch((err: unknown) => {
                console.error("Time control: the age could not be loaded", err);
                live.failedEra = target.id;
              })
              .finally(() => {
                live.building = null;
                live.pending = null;
                live.wantEra = null;
                resolve();
              });
          }, 90);
        });
        return target.name;
      },
    }),
    []
  );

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
      setView: (view, at) => hudActions.current?.setHudView(view, at),
      exploreAt: (at) => exploreAtRef.current?.(at),
      setViewNoticeHandler: (handler) => {
        viewNoticeRef.current = handler;
      },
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
      getCombatSnapshot: () => combatRef.current?.snapshot() ?? null,
      syncPlayerEquipment: (loadout) => {
        playerLoadoutRef.current = loadout;
        if (playerActorRef.current && combatRef.current) {
          combatRef.current.armory.equipActor(playerActorRef.current, loadout);
        }
      },
      startArenaBattle: (opts) => hudActions.current?.hudStartArenaBattle(opts),
      leaveArenaBattle: () => hudActions.current?.hudLeaveArenaBattle(),
      challengeCitizen: (agentIndex) =>
        hudActions.current?.hudChallengeCitizen(agentIndex) ?? false,
      healPlayer: (amount, label) =>
        combatRef.current?.healPlayer(amount, label) ?? false,
      setCombatRewardHandler: (handler) => {
        combatRewardHandlerRef.current = handler;
      },
      getGearCaches: () => gearCachesRef.current?.getCaches() ?? [],
      collectGearCache: (cacheId) => {
        const found = gearCachesRef.current?.markCollected(cacheId) ?? null;
        if (found) {
          combatRef.current?.spawnDiscoveryBurst(found.x, found.y, found.z, found.name);
        }
        return found;
      },
      syncCollectedCaches: (collectedIds) => {
        gearCachesRef.current?.syncCollected(collectedIds);
      },
      getEventSnapshot: () => eventStageRef.current?.getSnapshot() ?? null,
      startHistoricalEvent: (eventId, mode) =>
        hudActions.current?.startHistoricalEvent(eventId, mode),
      stopHistoricalEvent: () => hudActions.current?.stopHistoricalEvent(),
      setEventView: (mode) => hudActions.current?.setEventView(mode),
      setEventPlaying: (playing) => {
        eventStageRef.current?.setPlaying(playing);
        setActiveEvent(eventStageRef.current?.getSnapshot() ?? null);
      },
      jumpEventAct: (actIndex) => {
        eventStageRef.current?.jumpToAct(actIndex);
        setActiveEvent(eventStageRef.current?.getSnapshot() ?? null);
      },
      restartEvent: () => {
        eventStageRef.current?.restart();
        setActiveEvent(eventStageRef.current?.getSnapshot() ?? null);
      },
      watchEventVignette: (vignetteId, mode) =>
        hudActions.current?.watchEventVignette(vignetteId, mode),
      getNearestEventWitness: (x, z, maxDist) =>
        eventStageRef.current?.nearestWitness(x, z, maxDist) ?? null,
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
      onPlayerContextChange: (ctx: PlayerHudContext) => {
        playerHudCtxRef.current = ctx;
      },
      onPanelChange: (p: string | null) => {
        liveRef.current.leftPanelOpen = p !== null;
      },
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
      romeAnalytics.track("walk", { on: true, year: Math.round(liveRef.current.year) });
      liveRef.current.animatingCam = false;
      liveRef.current.followAgentIndex = -1;
      let spawnX = controls.target.x;
      let spawnZ = controls.target.z;
      let lookYaw = Math.atan2(
        controls.target.x - cam.position.x,
        controls.target.z - cam.position.z
      );

      // If launching straight into a Colosseum / Ludus Magnus battle from aerial view, drop right onto the arena sand!
      const pendingArena = pendingArenaSpawnRef.current;
      if (pendingArena) {
        pendingArenaSpawnRef.current = null;
        spawnX = pendingArena.x;
        spawnZ = pendingArena.z;
        lookYaw = pendingArena.lookYaw;
      }

      // Asked for a particular spot or camera (double-click, a card's "Walk here", the view switch)
      const pendingWalk = pendingWalkRef.current;
      pendingWalkRef.current = null;
      const landAt =
        !pendingArena && pendingWalk?.x !== undefined && pendingWalk.z !== undefined
          ? { x: pendingWalk.x, z: pendingWalk.z }
          : null;
      if (landAt) {
        spawnX = landAt.x;
        spawnZ = landAt.z;
        const face = pendingWalk?.face;
        if (face && Math.hypot(face.x - spawnX, face.z - spawnZ) > 1.5) {
          lookYaw = Math.atan2(face.x - spawnX, face.z - spawnZ);
        }
      }

      // If switching to street level while talking to a character, drop right beside them facing each other!
      const activeTalk = pendingArena || landAt ? null : talkStateRef.current;
      if (activeTalk) {
        const ctrl = controllerRef.current;
        let charX = activeTalk.originX ?? spawnX;
        let charZ = activeTalk.originZ ?? spawnZ;
        if (activeTalk.notableId) {
          const st = stageRef.current?.find(activeTalk.notableId);
          if (st) {
            charX = st.x;
            charZ = st.z;
          }
        } else {
          const pose = companionRef.current?.snapshot();
          if (pose) {
            charX = pose.x;
            charZ = pose.z;
          } else if (typeof activeTalk.agentIndex === "number" && ctrl) {
            const inf = ctrl.crowd.agentInfo(activeTalk.agentIndex);
            if (inf) {
              charX = inf.x;
              charZ = inf.z;
            }
          }
        }
        const freeChar = findFreeSpotNear(charX, charZ, walkBlockedRef.current ?? undefined, 24);
        const freePlayer = findFreeSpotNear(
          freeChar.x + 2.4,
          freeChar.z + 1.4,
          walkBlockedRef.current ?? undefined,
          24
        );
        spawnX = freePlayer.x;
        spawnZ = freePlayer.z;
        lookYaw = Math.atan2(freeChar.x - spawnX, freeChar.z - spawnZ);
        if (!activeTalk.notableId && groundAtRef.current) {
          companionRef.current?.placeBeside(
            freeChar.x,
            freeChar.z,
            groundAtRef.current,
            walkBlockedRef.current ?? undefined
          );
        }
      }

      // remember how the city was seen from above, so rising again returns to that view
      const off = cam.position.clone().sub(controls.target);
      const offLen = off.length();
      if (offLen > 1 && !pendingWalk?.keepAerialPose) {
        aerialPoseRef.current = {
          distance: offLen,
          pitch: (-Math.asin(Math.min(1, Math.max(-1, off.y / offLen))) * 180) / Math.PI,
          heading: (Math.atan2(-off.x, off.z) * 180) / Math.PI,
        };
      }

      controls.enabled = false;
      if (pendingWalk?.camera === "far") walk.setCameraDistance(WALK_FOLLOW_FAR);
      else if (pendingWalk?.camera) walk.setFirstPerson(pendingWalk.camera === "eyes");
      // the camera travels down from where it was, so you see where you land
      walk.enter(spawnX, spawnZ, lookYaw, true);
      // never land nose to a wall: when the way ahead is shut, turn to the most open way round
      const shut = landBlockedRef.current;
      if (shut && !pendingArena && !activeTalk && !(landAt && pendingWalk?.face)) {
        const px = walk.position.x;
        const pz = walk.position.z;
        const open = (yaw: number) => {
          let d = 1;
          while (d < 24 && !shut(px + Math.sin(yaw) * d, pz + Math.cos(yaw) * d)) d += 1;
          return d;
        };
        if (open(lookYaw) < 10) {
          let best = lookYaw;
          let bestScore = -Infinity;
          for (let k = 0; k < 16; k++) {
            const turn = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
            // room ahead to see, a little room behind for the camera, and as small a turn as will do
            const score =
              open(lookYaw + turn) +
              0.5 * Math.min(6, open(lookYaw + turn + Math.PI)) -
              Math.abs(turn) * 1.6;
            if (score > bestScore) {
              bestScore = score;
              best = lookYaw + turn;
            }
          }
          walk.facePoint(px + Math.sin(best) * 4, pz + Math.cos(best) * 4);
        }
      }
      rebindHeroesRef.current?.();
    } else if (walk.enabled) {
      const at = walk.snapshot();
      groundCamRef.current = at.firstPerson ? "eyes" : "follow";
      walk.exit();
      controls.enabled = true;
      controls.target.copy(walk.position);
      const near = riseNearRef.current;
      riseNearRef.current = false;
      const pendingAerial = pendingAerialSpecRef.current;
      pendingAerialSpecRef.current = null;
      const pose = aerialPoseRef.current;
      if (pendingAerial) {
        hudActions.current?.flyToSpec(pendingAerial);
      } else if (pose && !near) {
        // jump back out: the view of the city you came down from, over where you stand now
        hudActions.current?.flyToSpec({
          x: at.x,
          z: at.z,
          distance: Math.min(controls.maxDistance, Math.max(170, pose.distance)),
          pitch: Math.min(-24, Math.max(-85, pose.pitch)),
          heading: pose.heading,
        });
      } else {
        hudActions.current?.flyToSpec({
          x: at.x,
          z: at.z,
          distance: near ? 64 : 170,
          pitch: near ? -32 : -36,
          heading: at.bearing,
        });
      }
    }
  }, [viewMode, isLoaded]);

  useEffect(() => {
    interiorOpenRef.current = !!interiorView;
  }, [interiorView]);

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
      data-time-control={timeMachineOpen ? "on" : undefined}
      aria-label="Urbs Aeterna — Interactive 3D Historical Rome"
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
              className={`glade-atlas-label glade-atlas-label--${lbl.kind}${lbl.focus ? " is-focus" : ""}`}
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
        <RomeLoadingScreen
          year={year}
          stage={loadStage}
          failed={loadFailed}
          onRetry={() => window.location.reload()}
        />
      )}

      {/* The speaker's words over their head, on foot only: from above the conversation panel already says it */}
      {!hudHidden && talkState && speechBubble && viewMode === "walk" && (
        <div
          className={`glade-speech-bubble ${speechBubble.thinking ? "is-thinking" : ""}`}
          style={{ left: `${speechBubble.x}px`, top: `${speechBubble.y}px` }}
          role="status"
          aria-live="polite"
        >
          <strong>{speechBubble.speaker}</strong>
          <span>{speechBubble.text}</span>
        </div>
      )}

      {/* Selection Dossier Card: shown in aerial view when not eclipsed by an active Cutaway Interior panel */}
      {selection && !interiorView && viewMode !== "walk" && (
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
            <div className="glade-popover-actions">
              {selectionSpot() && (
                <button
                  type="button"
                  className="glade-btn glade-btn-walk"
                  onClick={() => {
                    const spot = selectionSpot();
                    if (spot) exploreAt(spot);
                  }}
                  title="Go down and walk here (or double-click the city)"
                >
                  Explore here
                </button>
              )}
              <button
                type="button"
                className="glade-btn"
                onClick={() => {
                  controllerRef.current?.clearSelectedRoute();
                  liveRef.current.selectedAgentIndex = -1;
                  setFollowSelected(false);
                  setRouteBadges([]);
                  setSelection(null);
                  setDropSpot(null);
                  setTalkState(null);
                }}
                aria-label="Close feature card"
              >
                Close
              </button>
            </div>
          </div>

          {selection.kind === "site" && (
            <PlaceDetail
              key={selection.site.id}
              site={selection.site}
              plan={cityPlan}
              year={year}
              onInterior={() => openSiteInterior(selection.site.id)}
            />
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

              {selection.innerLife && (
                <div className="glade-econ-box" style={{ marginBottom: "0.55rem" }}>
                  <div className="glade-lifespan-head">
                    <span>
                      Inner Life · <strong>{selection.innerLife.mood}</strong>
                    </span>
                    <small>{selection.innerLife.temperament}</small>
                  </div>
                  <p
                    style={{
                      margin: "0.28rem 0 0.42rem",
                      fontStyle: "italic",
                      fontSize: "0.84rem",
                      opacity: 0.92,
                    }}
                  >
                    &ldquo;{selection.innerLife.thought}&rdquo;
                  </p>
                  <div className="glade-econ-meta">
                    <span>Energy {Math.round(selection.innerLife.energy * 100)}%</span>
                    <span>Satiety {Math.round((1 - selection.innerLife.hunger) * 100)}%</span>
                    <span>Social {Math.round(selection.innerLife.social * 100)}%</span>
                    <span>Curiosity {Math.round(selection.innerLife.curiosity * 100)}%</span>
                  </div>
                </div>
              )}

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
                  onClick={() => {
                    setCompanionMode(viewModeRef.current === "walk" ? "walk_with_me" : "wait_here");
                    setTalkState({
                      who: "resident",
                      agentIndex: selection.index,
                      originX: selection.x,
                      originZ: selection.z,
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
                        innerLife: selection.innerLife,
                      }),
                    });
                  }}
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
                          {/^(Pagus|Rione)\b/i.test(selection.economy.vicus) ? "Quarter" : "Vicus"}:{" "}
                          <strong>{selection.economy.vicus}</strong>
                        </>
                      )}
                    </small>
                  )}
                  <small className="glade-muted-note">
                    Calendar:{" "}
                    <strong>
                      {selection.economy.calendar.seasonLabel} ·{" "}
                      {selection.economy.calendar.dayLabel}
                    </strong>
                    {year >= -625 && year < 550 && (
                      <> (hora {selection.economy.calendar.dayHoraMinutes}m)</>
                    )}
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
                        <div className="glade-inv-item-row">
                          <ItemIcon
                            itemId={item.id}
                            name={item.name}
                            goodId={item.goodId}
                            year={year}
                            size={26}
                            className="glade-inv-item-icon"
                          />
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
                    Genealogy · {year < -625 ? "Clan" : year >= 550 ? "House" : "Gens"}{" "}
                    {selectedCit.gensName}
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
                            <span className="glade-stock-label-with-icon">
                              <ItemIcon goodId={st.goodId} name={st.label} year={year} size={22} />
                              <span>{st.label}</span>
                            </span>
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
                          onClick={() => {
                            const ctrl = controllerRef.current;
                            const lotAgent = ctrl ? ctrl.crowd.agentForLot(selection.index) : -1;
                            setCompanionMode(viewModeRef.current === "walk" ? "walk_with_me" : "wait_here");
                            setTalkState({
                              who: "resident",
                              agentIndex: lotAgent >= 0 ? lotAgent : undefined,
                              originX: selection.x,
                              originZ: selection.z,
                              persona: buildTalkPersona(selection.lot.keeper!, {
                                ref:
                                  selection.lot.keeper!.citizen?.code ??
                                  `lot-${selection.index}-keeper`,
                                x: selection.x,
                                z: selection.z,
                                activity: `tending ${selection.lot.trade?.label ?? "the shop"}`,
                              }),
                            });
                          }}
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
                            onClick={() => {
                              setCompanionMode(viewModeRef.current === "walk" ? "walk_with_me" : "wait_here");
                              setTalkState({
                                who: "resident",
                                originX: selection.x,
                                originZ: selection.z,
                                persona: buildTalkPersona(res, {
                                  ref:
                                    res.citizen?.code ??
                                    `lot-${selection.index}-f${flIdx}-${rIdx}`,
                                  x: selection.x,
                                  z: selection.z,
                                  activity: `at home on the ${fl.floor}`,
                                }),
                              });
                            }}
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
          viewMode={viewMode}
          companionMode={companionMode}
          isNotable={Boolean(talkState.notableId)}
          onCompanionModeChange={setCompanionMode}
          onWalkWithCharacter={walkWithActiveCharacter}
          getLiveTalkPayload={buildLiveTalkPayload}
          focusInputRef={focusChatInputRef}
          onHistoryLoaded={({ metBefore }) => {
            if (metBefore) {
              companionRef.current?.triggerGreet();
            }
          }}
          onThinkingChange={(thinking) => {
            companionRef.current?.setThinking(thinking);
            const speaker = talkState.persona.called ?? talkState.persona.name.split(",")[0];
            if (thinking) {
              walkRef.current?.playTimedEmote("chat", 2.0);
              talkSpeechRef.current = {
                speaker,
                text: "…",
                thinking: true,
                expiresAt: performance.now() + 25_000,
              };
            } else if (talkSpeechRef.current?.thinking) {
              talkSpeechRef.current = null;
            }
          }}
          onCharacterReplied={(reply) => {
            companionRef.current?.triggerReplyReaction(reply);
            const speaker = talkState.persona.called ?? talkState.persona.name.split(",")[0];
            const snippet = reply.length > 155 ? `${reply.slice(0, 152).trimEnd()}…` : reply;
            talkSpeechRef.current = {
              speaker,
              text: snippet,
              thinking: false,
              expiresAt: performance.now() + 9_500,
            };
          }}
          onVisitorSpoke={(topic) => {
            if (!sessionIdRef.current) return;
            const district =
              selection?.kind === "person"
                ? selection.economy?.vicus ?? selection.person.home ?? "Rome"
                : selection?.kind === "lot"
                  ? selection.lot.district ?? "Rome"
                  : playerHudCtxRef.current.placeName ?? "Rome";
            void fetch(withBasePath("/api/rome/world-clock"), {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              cache: "no-store",
              body: JSON.stringify({
                sessionId: sessionIdRef.current,
                year: Math.round(year),
                engagedAgentIndex:
                  talkState.who === "resident" &&
                  typeof talkState.agentIndex === "number" &&
                  companionModeRef.current !== "follow_their_day"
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
          onCloseTalk={() => setTalkState(null)}
          interiorOpen={!!interiorView}
          onCloseInterior={closeLotInterior}
          hasSelection={!!selection || (viewMode === "aerial" && !!dropSpot)}
          onClearSelection={() => {
            controllerRef.current?.clearSelectedRoute();
            liveRef.current.selectedAgentIndex = -1;
            setFollowSelected(false);
            setRouteBadges([]);
            setSelection(null);
            setDropSpot(null);
            setTalkState(null);
          }}
          activeTalkRef={talkState?.persona.ref ?? null}
          selectionSummary={selectionSummary}
          activeEvent={activeEvent}
          eventSpeechBubbles={eventSpeechBubbles}
          skipAutoOnboarding={skipAutoOnboarding}
          forceOnboarding={forceOnboarding}
        />
      )}

      {/* The spot picked from above, marked on the city with the way down to it */}
      {!hudHidden &&
        !timeMachineOpen &&
        isLoaded &&
        viewMode === "aerial" &&
        dropSpot &&
        !interiorView && (
          <DropPin api={hudApi} spot={dropSpot} onExplore={() => exploreAt(dropSpot)} />
        )}

      {/* Time control: the years run on the real city, which grows and changes under the timeline */}
      {timeMachineOpen && cityPlan && (
        <Suspense fallback={null}>
          <TimeMachine
            plan={cityPlan}
            year={year}
            minYear={MIN_YEAR}
            maxYear={MAX_YEAR}
            onClose={() => leaveTimeControl(null)}
            onEnterYear={(y) => leaveTimeControl(y)}
            live={timeLive}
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
