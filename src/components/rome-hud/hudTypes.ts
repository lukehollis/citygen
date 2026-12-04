// The contract between the 3D Rome app (which owns the renderer, camera and city controller) and
// the HUD drawn over it.
import type { CharacterAnimState } from "@/scene/romanCharacterRig";
import type { MusedCityCameraSpec, MusedCitySceneController } from "@/worlds/cities/engine";
import type {
  ArenaMatchKind,
  CharacterCombatLoadout,
} from "./combatCatalog";
import type { CombatHudSnapshot, CombatRewardEvent } from "./combatSystem";
import type {
  EventWitnessMatch,
  HistoricalEventSnapshot,
  ProjectedSpeechBubble,
} from "./historicalEventStage";
import type { HudThemeId } from "./hudThemes";
import type { StagedNotable } from "./notableStage";
import type { WalkSnapshot } from "./walkController";
import type { WorldGearCacheView } from "./worldGearCaches";

export type ViewMode = "aerial" | "walk";

export type HudPanelId =
  | "menu"
  | "status"
  | "economy"
  | "resources"
  | "map"
  | "people"
  | "quests"
  | "inventory"
  | "arena"
  | "events"
  | "tour"
  | "settings";

export interface GuidedTourStop {
  id: string;
  title: string;
  x?: number;
  z?: number;
  landmark?: string;
  camera?: { distance?: number; pitch?: number; heading?: number };
  say: string[];
}

export interface GuidedTourData {
  guide: { name: string; occupation: string; greeting: string };
  stops: GuidedTourStop[];
}

export interface HudPlace {
  id: string;
  label: string;
}

export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

export interface PlayerHudContext {
  carrying: string[];
  activeErrand?: string;
  placeName?: string;
}

/** The three ways the city is seen: from above, on foot with the camera behind you, or through your own eyes. */
export type HudView = "above" | "foot" | "eyes";

/** Imperative access to the live scene. Every method is safe to call before the city has loaded. */
export interface HudApi {
  getController: () => MusedCitySceneController | null;
  /** where the camera is looking: ground target, distance to it, and the bearing it looks along (radians, 0 = north) */
  getView: () => { x: number; z: number; distance: number; bearing: number } | null;
  flyTo: (spec: MusedCityCameraSpec, landmarkId?: string) => void;
  /**
   * Change how the city is seen. Going down to the street sets you under the middle of the view,
   * or at `at` (the nearest free ground to it) when given.
   */
  setView: (view: HudView, at?: { x: number; z: number }) => void;
  /**
   * Jump in from above: go down to the street at a chosen spot (the nearest free ground to it),
   * in the street camera last used. What a double-click on the city or on the plan does.
   */
  exploreAt: (at: { x: number; z: number }) => void;
  /** told when the scene has something to say about changing view (e.g. "zoom in once more") */
  setViewNoticeHandler: (handler: ((text: string) => void) | null) => void;
  /** select a simulated resident, show their dossier, and optionally fly to and follow them */
  selectAgent: (index: number, opts?: { fly?: boolean; follow?: boolean }) => boolean;
  talkToAgent: (index: number) => boolean;
  talkToNotable: (id: string) => boolean;
  getNotables: () => StagedNotable[];
  getWalk: () => WalkSnapshot | null;
  setWalkEmote: (anim: CharacterAnimState | null) => void;
  setInteractHandler: (handler: (() => void) | null) => void;
  project: (x: number, y: number, z: number) => ScreenPoint | null;
  /** Combat & Minecraft-style 3D equipment hooks */
  getCombatSnapshot: () => CombatHudSnapshot | null;
  syncPlayerEquipment: (loadout: CharacterCombatLoadout) => void;
  startArenaBattle: (opts: {
    kind: ArenaMatchKind;
    opponentArchetype?: string;
    jumpToColosseum?: boolean;
  }) => void;
  leaveArenaBattle: () => void;
  challengeCitizen: (agentIndex: number) => boolean;
  healPlayer: (amount: number, label?: string) => boolean;
  setCombatRewardHandler: (handler: ((ev: CombatRewardEvent) => void) | null) => void;
  /** Discoverable 3D world weapon & armor caches */
  getGearCaches: () => WorldGearCacheView[];
  collectGearCache: (cacheId: string) => WorldGearCacheView | null;
  syncCollectedCaches: (collectedIds: ReadonlySet<string>) => void;
  /** Live staged historical events (playable from top view or first person) */
  getEventSnapshot: () => HistoricalEventSnapshot | null;
  startHistoricalEvent: (eventId: string, mode: HudView) => void;
  stopHistoricalEvent: () => void;
  setEventView: (mode: HudView) => void;
  setEventPlaying: (playing: boolean) => void;
  jumpEventAct: (actIndex: number) => void;
  restartEvent: () => void;
  watchEventVignette: (vignetteId: string | null, mode?: HudView) => void;
  getNearestEventWitness: (x: number, z: number, maxDist?: number) => EventWitnessMatch | null;
}

export interface RomeHudProps {
  api: HudApi;
  ready: boolean;
  /** changes whenever the city is rebuilt for another era */
  eraId: string;
  theme: HudThemeId;
  onTheme: (id: HudThemeId) => void;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  year: number;
  minYear: number;
  maxYear: number;
  onYear: (year: number) => void;
  hour: number;
  onHour: (hour: number) => void;
  /** "live" follows the shared world clock; "local" is this visitor's own time of day */
  clockMode: "live" | "local";
  onLiveClock: () => void;
  /** visitors sharing the live clock right now */
  visitors: number;
  paused: boolean;
  onPaused: (paused: boolean) => void;
  timeScale: number;
  onTimeScale: (scale: number) => void;
  showFlows: boolean;
  onShowFlows: (show: boolean) => void;
  showLabels: boolean;
  onShowLabels: (show: boolean) => void;
  sunbeams: number;
  onSunbeams: (value: number) => void;
  tiltShift: number;
  onTiltShift: (value: number) => void;
  places: HudPlace[];
  activePlaceId: string;
  onPlace: (id: string) => void;
  onPanelChange?: (panel: HudPanelId | null) => void;
  tour: GuidedTourData | null;
  tourStop: number;
  onTourStop: (index: number) => void;
  onGuideTalk: () => void;
  onOpenTimeMachine: () => void;
  onHideHud: () => void;
  /** a dossier, interior or conversation is open: the HUD keeps its own panel out of the way */
  talkOpen: boolean;
  /** close an open resident/guide conversation (e.g. on Escape) */
  onCloseTalk?: () => void;
  /** true when a building cutaway interior is currently open */
  interiorOpen?: boolean;
  /** close an open building cutaway interior (e.g. on Escape) */
  onCloseInterior?: () => void;
  /** true when a place/building/resident inspection drawer is currently open */
  hasSelection?: boolean;
  /** close the open place/building/resident inspection drawer (e.g. on Escape) */
  onClearSelection?: () => void;
  /** ref of the character currently conversing with the player (e.g. citizen code or notable-<id>) */
  activeTalkRef?: string | null;
  /** live player inventory/errand/place updates for grounding character conversations */
  onPlayerContextChange?: (ctx: PlayerHudContext) => void;
  /** summary of whatever is selected in the scene, for the console's info well */
  selectionSummary: { title: string; subtitle: string } | null;
  /** live staged historical event snapshot & completion notifications */
  activeEvent: HistoricalEventSnapshot | null;
  /** projected 3D in-world speech bubbles from active staged actors */
  eventSpeechBubbles?: ProjectedSpeechBubble[];
  /** skip auto-opening first-visit onboarding (e.g. direct deep links or headless audits) */
  skipAutoOnboarding?: boolean;
  /** force-open onboarding on load (?onboard=1) */
  forceOnboarding?: boolean;
}
