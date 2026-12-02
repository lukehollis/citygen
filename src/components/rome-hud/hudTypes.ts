// The contract between the 3D Rome app (which owns the renderer, camera and city controller) and
// the HUD drawn over it.
import type { CharacterAnimState } from "@/scene/romanCharacterRig";
import type { MusedCityCameraSpec, MusedCitySceneController } from "@/worlds/cities/engine";
import type { HudThemeId } from "./hudThemes";
import type { StagedNotable } from "./notableStage";
import type { WalkSnapshot } from "./walkController";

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

/** Imperative access to the live scene. Every method is safe to call before the city has loaded. */
export interface HudApi {
  getController: () => MusedCitySceneController | null;
  /** where the camera is looking: ground target, distance to it, and the bearing it looks along (radians, 0 = north) */
  getView: () => { x: number; z: number; distance: number; bearing: number } | null;
  flyTo: (spec: MusedCityCameraSpec, landmarkId?: string) => void;
  /** select a simulated resident, show their dossier, and optionally fly to and follow them */
  selectAgent: (index: number, opts?: { fly?: boolean; follow?: boolean }) => boolean;
  talkToAgent: (index: number) => boolean;
  talkToNotable: (id: string) => boolean;
  getNotables: () => StagedNotable[];
  getWalk: () => WalkSnapshot | null;
  setWalkEmote: (anim: CharacterAnimState | null) => void;
  setInteractHandler: (handler: (() => void) | null) => void;
  project: (x: number, y: number, z: number) => ScreenPoint | null;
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
  tour: GuidedTourData | null;
  tourStop: number;
  onTourStop: (index: number) => void;
  onGuideTalk: () => void;
  onOpenTimeMachine: () => void;
  onHideHud: () => void;
  /** a dossier, interior or conversation is open: the HUD keeps its own panel out of the way */
  talkOpen: boolean;
  /** summary of whatever is selected in the scene, for the console's info well */
  selectionSummary: { title: string; subtitle: string } | null;
}
