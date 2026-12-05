"use client";

// The Rome HUD in the dark Roman kit (rome-hud.css). The four corners never move: menu and place top
// left, the year and clock top right, the round plan bottom left, the keys bottom right. One sidebar
// opens on the left for every panel. The bottom middle holds one bar: from above the panels and views,
// on foot the nine satchel slots. On foot, where to go is marked in the world (WorldMarks.tsx), a held
// key opens a wheel for everything that is not walking, and another names what is around you.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getMemoryByRef,
  subscribeConversationMemory,
} from "@/worlds/cities/api/conversationMemory";
import { romeAnalytics } from "@/worlds/cities/api/analytics";
import { formatYear } from "@/worlds/cities/engine";
import {
  EconomyPanel,
  MapPanel,
  MenuPanel,
  PeoplePanel,
  QuestPanel,
  ResourcesPanel,
  SettingsPanel,
  StatusPanel,
  TourPanel,
} from "./HudPanels";
import CombatHudOverlay from "./CombatHudOverlay";
import { ArenaPanel, EquipmentPanel } from "./CombatPanels";
import type { AureliaMood } from "./AureliaMiniFigure";
import { EventDirectorBar } from "./EventDirectorBar";
import {
  GuideCompanion,
  ONBOARDING_STEPS,
  type OnboardingStepId,
} from "./GuideCompanion";
import { HistoricalEventsPanel } from "./HistoricalEventsPanel";
import { getHistoricalEvent } from "./historicalEvents";
import type { EventWitnessMatch } from "./historicalEventStage";
import {
  ARMOR_BY_ID,
  defaultPlayerEquipment,
  gearDisplayName,
  gearPurchaseCost,
  isArmorItemId,
  isGearItemId,
  isOffHandId,
  isWeaponId,
  OFFHAND_BY_ID,
  starterOwnedGearIds,
  WEAPON_BY_ID,
  type ArmorItemId,
  type ArmorSlot,
  type GearItemId,
  type LoadoutPreset,
  type OffHandId,
  type PlayerEquipmentState,
  type WeaponId,
} from "./combatCatalog";
import { formatCacheContents } from "./worldGearCaches";
import type { CombatHudSnapshot } from "./combatSystem";
import { notableDialogue, residentDialogue, type DialogueReply } from "./dialogue";
import type { HudPanelId, HudView, RomeHudProps, ScreenPoint, ViewMode } from "./hudTypes";
import { Icon, type IconName } from "./icons";
import { ItemIcon } from "./ItemIcon";
import MiniMap from "./MiniMap";
import {
  ROMAN_ITEM_BY_ID,
  ROMAN_ITEM_CATEGORIES,
  type RomanItemDef,
} from "./romanItemCatalog";
import WorldMarks, { formatDistance, inHudCorner, type WorldGoal } from "./WorldMarks";
import {
  addCoins,
  addItem,
  currentObjective,
  generateQuests,
  removeItem,
  startingInventory,
  stepQuest,
  type InventoryItem,
  type Quest,
  type QuestEvent,
  type QuestStep,
} from "./quests";
import {
  coinName,
  coinShortName,
  computeEconomy,
  computeResources,
  computeWorldStatus,
  formatCount,
  romanHour,
  roundPopulation,
  toRoman,
} from "./worldModel";
import "./rome-hud.css";

const PANEL_TITLES: Record<HudPanelId, string> = {
  menu: "Menu",
  status: "State of the city",
  economy: "Trade and goods",
  resources: "Food, water and supplies",
  map: "Map",
  people: "People",
  quests: "Errands",
  inventory: "Armory & Satchel",
  arena: "Colosseum & Arena",
  events: "Famous days",
  tour: "Guided tour",
  settings: "Display and clock",
};

const DOCK: { id: HudPanelId; label: string; icon: IconName; key: string; inCity?: boolean }[] = [
  { id: "status", label: "City", icon: "laurel", key: "1" },
  { id: "economy", label: "Trade", icon: "scales", key: "2", inCity: true },
  { id: "resources", label: "Supplies", icon: "amphora", key: "3", inCity: true },
  { id: "map", label: "Map", icon: "map", key: "4" },
  { id: "people", label: "People", icon: "people", key: "5" },
  { id: "quests", label: "Errands", icon: "scroll", key: "Q" },
  { id: "inventory", label: "Armory", icon: "helmet", key: "I" },
  { id: "arena", label: "Arena", icon: "colosseum", key: "K" },
];

/** The view switch: two ways to see Rome, flying over it or walking it (there is no first-person view). */
const VIEWS: { id: HudView; label: string; icon: IconName; title: string }[] = [
  { id: "above", label: "From above", icon: "eagle", title: "Fly over the city (Tab)" },
  {
    id: "foot",
    label: "On foot",
    icon: "walk",
    title: "Walk the streets (Tab). Or double-click any street to land right there.",
  },
];

/** The wheel on foot: eight wedges, clockwise from the top. */
const WHEEL: { id: HudPanelId | "time" | "fly"; label: string; note: string; icon: IconName }[] = [
  { id: "map", label: "Map", note: "The plan of the city", icon: "map" },
  { id: "events", label: "Events", note: "Live historical moments", icon: "flame" },
  { id: "arena", label: "Arena", note: "Colosseum games and duels", icon: "colosseum" },
  { id: "time", label: "Time", note: "Watch the city grow and change", icon: "hourglass" },
  { id: "fly", label: "Fly", note: "Rise to the bird's-eye view", icon: "eagle" },
  { id: "people", label: "People", note: "Who is in Rome this year", icon: "people" },
  { id: "quests", label: "Errands", note: "Work to be had nearby", icon: "scroll" },
  { id: "inventory", label: "Armory", note: "Armor, weapons and satchel", icon: "helmet" },
];

const GEAR_STORAGE_KEY = "rome_player_gear_v1";
const ONBOARDING_STORAGE_KEY = "rome_onboarding_seen_v1";
const EVENTS_STORAGE_KEY = "rome_events_witnessed_v1";

const INITIAL_HOTBAR: (string | null)[] = [
  "bread",
  "tablet",
  "purse",
  null,
  null,
  null,
  null,
  null,
  null,
];

type Prompt =
  | {
      kind: "cache";
      id: string;
      name: string;
      sub: string;
      x: number;
      y: number;
      z: number;
      rememberedCount?: undefined;
    }
  | {
      kind: "witness";
      id: string;
      name: string;
      sub: string;
      witness: EventWitnessMatch;
      rememberedCount?: undefined;
    }
  | {
      kind: "agent";
      index: number;
      ref?: string;
      name: string;
      sub: string;
      rememberedCount?: number;
      lastPlace?: string;
    }
  | {
      kind: "notable";
      id: string;
      ref: string;
      name: string;
      sub: string;
      rememberedCount?: number;
      lastPlace?: string;
    };

/** A meeting in the street: what the person has just said, and what you can say back. */
type Encounter = {
  name: string;
  sub: string;
  said: string;
  /** their own words (shown in quotation marks) rather than what is known of them */
  spoken: boolean;
  replies: DialogueReply[];
  asked: string[];
  /** the reply E will say */
  pick: number;
  memoryNote?: string;
} & (
  | { kind: "agent"; index: number }
  | { kind: "notable"; id: string }
  | { kind: "witness"; id: string; x: number; y: number; z: number }
);

function formatClock(h: number): string {
  const normalized = ((h % 24) + 24) % 24;
  const hr = Math.floor(normalized);
  const mins = Math.floor((normalized - hr) * 60);
  return `${String(hr).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function RomeHud(props: RomeHudProps) {
  const {
    api,
    ready,
    eraId,
    theme,
    viewMode,
    year,
    hour,
    paused,
    timeScale,
    clockMode,
    visitors,
    onLiveClock,
    onViewMode,
    onOpenTimeMachine,
    onHideHud,
    onPaused,
    onTimeScale,
    onPanelChange,
    talkOpen,
    onCloseTalk,
    interiorOpen = false,
    onCloseInterior,
    hasSelection = false,
    onClearSelection,
    activeTalkRef,
    onPlayerContextChange,
    activeEvent,
    eventSpeechBubbles,
    skipAutoOnboarding,
    forceOnboarding,
  } = props;

  const [panel, setPanel] = useState<HudPanelId | null>(null);
  const [memoryTick, setMemoryTick] = useState(0);
  useEffect(() => {
    return subscribeConversationMemory(() => setMemoryTick((t) => t + 1));
  }, []);
  useEffect(() => {
    onPanelChange?.(panel);
    if (panel) romeAnalytics.track("panel", { name: panel, view: viewMode });
  }, [panel, onPanelChange, viewMode]);
  const [statusTick, setStatusTick] = useState(0);
  const [inventory, setInventory] = useState<InventoryItem[]>(() => startingInventory(year));
  const [quests, setQuests] = useState<Quest[]>([]);
  const [activeQuestId, setActiveQuestId] = useState<string | null>(null);
  const [questRound, setQuestRound] = useState(0);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [placeName, setPlaceName] = useState<string>("");
  const [plateIds, setPlateIds] = useState<string[]>([]);
  // which panel the sidebar handle opens, remembered for each stance
  const [handlePanel, setHandlePanel] = useState<Record<ViewMode, HudPanelId>>({
    aerial: "status",
    walk: "quests",
  });
  const [slot, setSlot] = useState(0);
  const [equipment, setEquipment] = useState<PlayerEquipmentState>(() => defaultPlayerEquipment());
  const [hotbar, setHotbar] = useState<(string | null)[]>(() => [...INITIAL_HOTBAR]);
  const [ownedGear, setOwnedGear] = useState<Set<GearItemId>>(() => new Set(starterOwnedGearIds()));
  const [collectedCaches, setCollectedCaches] = useState<Set<string>>(() => new Set());
  const [gearHydrated, setGearHydrated] = useState(false);
  const [cacheGoal, setCacheGoal] = useState<{
    id: string;
    x: number;
    z: number;
    title: string;
    note: string;
  } | null>(null);
  const [combatSnap, setCombatSnap] = useState<CombatHudSnapshot | null>(null);
  const [wheel, setWheel] = useState(false);
  const [wheelIndex, setWheelIndex] = useState<number | null>(null);
  const [sight, setSight] = useState(false);
  const [found, setFound] = useState<{ name: string; note: string } | null>(null);
  const [onboardingStep, setOnboardingStep] = useState<OnboardingStepId | null>(null);
  const [companionOpen, setCompanionOpen] = useState(false);
  const [reactiveLine, setReactiveLine] = useState<{ text: string; mood: AureliaMood } | null>(null);
  const [completedEvents, setCompletedEvents] = useState<Set<string>>(() => new Set());
  const onboardingCheckedRef = useRef(false);
  const reactiveTimerRef = useRef<number | null>(null);
  const lastEventStampRef = useRef<string>("");
  const onboardingStepRef = useRef<OnboardingStepId | null>(null);
  const companionOpenRef = useRef(false);

  useEffect(() => {
    onboardingStepRef.current = onboardingStep;
    companionOpenRef.current = companionOpen;
  }, [onboardingStep, companionOpen]);

  const whisperAurelia = useCallback((text: string, mood: AureliaMood = "welcome", durationMs = 7200) => {
    setReactiveLine({ text, mood });
    if (reactiveTimerRef.current !== null) window.clearTimeout(reactiveTimerRef.current);
    reactiveTimerRef.current = window.setTimeout(() => setReactiveLine(null), durationMs);
  }, []);

  // Hydrate witnessed historical events from localStorage without SSR mismatch
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(EVENTS_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            setCompletedEvents(new Set(parsed.filter((x): x is string => typeof x === "string")));
          }
        }
      } catch {
        // ignore storage restrictions
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Launch interactive onboarding smoothly on first visit above living Rome
  useEffect(() => {
    if (!ready || onboardingCheckedRef.current) return;
    onboardingCheckedRef.current = true;
    let shouldOpen = Boolean(forceOnboarding);
    if (!shouldOpen && !skipAutoOnboarding) {
      try {
        shouldOpen = window.localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "1";
      } catch {
        shouldOpen = true;
      }
    }
    if (!shouldOpen) return;
    const timer = window.setTimeout(() => setOnboardingStep("welcome"), 220);
    return () => window.clearTimeout(timer);
  }, [ready, skipAutoOnboarding, forceOnboarding]);

  // Allow window.__tgReview.openOnboarding() to open or close onboarding deterministically
  useEffect(() => {
    const onGuideCmd = (ev: Event) => {
      const detail = (ev as CustomEvent<{ step?: OnboardingStepId | null }>).detail;
      if (detail?.step === null) {
        setOnboardingStep(null);
      } else {
        setCompanionOpen(false);
        setOnboardingStep(detail?.step ?? "welcome");
      }
    };
    window.addEventListener("rome-guide-open", onGuideCmd);
    return () => window.removeEventListener("rome-guide-open", onGuideCmd);
  }, []);

  const finishOnboarding = useCallback(() => {
    setOnboardingStep(null);
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }, []);

  // Auto-dismiss the initial 44 BC welcome card if the player moves to another era or steps onto the street
  useEffect(() => {
    if (onboardingStep !== "welcome") return;
    if (viewMode === "walk" || Math.round(year) !== -44) {
      const timer = window.setTimeout(() => finishOnboarding(), 0);
      return () => window.clearTimeout(timer);
    }
  }, [onboardingStep, viewMode, year, finishOnboarding]);

  // React warmly as live historical events begin, advance acts, or complete!
  useEffect(() => {
    if (!activeEvent) {
      lastEventStampRef.current = "";
      return;
    }
    const ev = getHistoricalEvent(activeEvent.eventId);
    if (!ev) return;
    const stamp = `${activeEvent.eventId}:${activeEvent.actIndex}`;
    const shouldWhisperAct = stamp !== lastEventStampRef.current;
    const isNewEvent = !lastEventStampRef.current.startsWith(`${activeEvent.eventId}:`);
    const isUserLaunchedEvent = isNewEvent && activeEvent.eventId !== "eve-of-ides-44bc";
    if (shouldWhisperAct) {
      lastEventStampRef.current = stamp;
    }
    const shouldAward = activeEvent.completed && !completedEvents.has(activeEvent.eventId);
    if (!shouldWhisperAct && !shouldAward) return;

    const timer = window.setTimeout(() => {
      if (isUserLaunchedEvent) {
        if (onboardingStepRef.current) finishOnboarding();
        setPanel((cur) => (cur === "menu" || cur === "events" ? null : cur));
      }
      if (shouldWhisperAct && (!onboardingStepRef.current || isUserLaunchedEvent)) {
        const act = ev.acts[activeEvent.actIndex] ?? ev.acts[0];
        const mood: AureliaMood =
          ev.category === "disaster" || ev.category === "siege"
            ? "drama"
            : activeEvent.actIndex === 2
              ? "proud"
              : "welcome";
        whisperAurelia(isNewEvent ? ev.aureliaIntro : act.aureliaLine, mood, 8200);
      }
      if (shouldAward) {
        setCompletedEvents((prev) => {
          if (prev.has(activeEvent.eventId)) return prev;
          const next = new Set(prev);
          next.add(activeEvent.eventId);
          try {
            window.localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify(Array.from(next)));
          } catch {
            // ignore storage errors
          }
          return next;
        });
        setInventory((items) => addCoins(items, ev.objective.rewardCoins));
        whisperAurelia(
          `You witnessed ${ev.title} (${ev.dateLabel})! +${ev.objective.rewardCoins} ${coinName(year)} for your chronicle.`,
          "proud",
          8600
        );
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeEvent, completedEvents, finishOnboarding, whisperAurelia, year]);

  useEffect(
    () => () => {
      if (reactiveTimerRef.current !== null) window.clearTimeout(reactiveTimerRef.current);
    },
    []
  );

  // Hydrate discovered weapons, armor, and collected caches from localStorage (fresh visitors start unarmed!)
  useEffect(() => {
    const hydrateFromStorage = () => {
      try {
        const raw = window.localStorage.getItem(GEAR_STORAGE_KEY);
        if (!raw) {
          setOwnedGear(new Set(starterOwnedGearIds()));
          setCollectedCaches(new Set());
          setEquipment(defaultPlayerEquipment());
          setHotbar([...INITIAL_HOTBAR]);
          setGearHydrated(true);
          return;
        }
        const parsed = JSON.parse(raw) as {
          owned?: unknown;
          caches?: unknown;
          equipment?: Partial<PlayerEquipmentState>;
          hotbar?: unknown;
          slot?: unknown;
        };
        const owned = new Set<GearItemId>();
        if (Array.isArray(parsed.owned)) {
          for (const id of parsed.owned) {
            if (typeof id === "string" && isGearItemId(id)) owned.add(id);
          }
        }
        const caches = new Set<string>();
        if (Array.isArray(parsed.caches)) {
          for (const id of parsed.caches) {
            if (typeof id === "string" && id.length > 0 && id.length < 80) caches.add(id);
          }
        }
        const eq = defaultPlayerEquipment();
        if (parsed.equipment) {
          const pe = parsed.equipment;
          if (pe.head && isArmorItemId(pe.head) && ARMOR_BY_ID[pe.head].slot === "head" && owned.has(pe.head)) {
            eq.head = pe.head;
          }
          if (pe.chest && isArmorItemId(pe.chest) && ARMOR_BY_ID[pe.chest].slot === "chest" && owned.has(pe.chest)) {
            eq.chest = pe.chest;
          }
          if (pe.legs && isArmorItemId(pe.legs) && ARMOR_BY_ID[pe.legs].slot === "legs" && owned.has(pe.legs)) {
            eq.legs = pe.legs;
          }
          if (pe.feet && isArmorItemId(pe.feet) && ARMOR_BY_ID[pe.feet].slot === "feet" && owned.has(pe.feet)) {
            eq.feet = pe.feet;
          }
          if (pe.offHand && isOffHandId(pe.offHand) && owned.has(pe.offHand)) {
            eq.offHand = pe.offHand;
          }
        }
        const bar = [...INITIAL_HOTBAR];
        if (Array.isArray(parsed.hotbar)) {
          for (let i = 0; i < 9; i++) {
            const entry = parsed.hotbar[i];
            if (entry === null) {
              bar[i] = null;
            } else if (typeof entry === "string") {
              if (isWeaponId(entry)) {
                bar[i] = owned.has(entry) ? entry : null;
              } else {
                bar[i] = entry;
              }
            }
          }
        }
        setOwnedGear(owned);
        setCollectedCaches(caches);
        setEquipment(eq);
        setHotbar(bar);
        if (typeof parsed.slot === "number" && Number.isInteger(parsed.slot) && parsed.slot >= 0 && parsed.slot < 9) {
          setSlot(parsed.slot);
        }
      } catch {
        setOwnedGear(new Set(starterOwnedGearIds()));
        setCollectedCaches(new Set());
        setEquipment(defaultPlayerEquipment());
        setHotbar([...INITIAL_HOTBAR]);
      }
      setGearHydrated(true);
    };
    hydrateFromStorage();
    const onReset = () => {
      try {
        window.localStorage.removeItem(GEAR_STORAGE_KEY);
      } catch {
        // ignore storage restrictions
      }
      setOwnedGear(new Set(starterOwnedGearIds()));
      setCollectedCaches(new Set());
      setEquipment(defaultPlayerEquipment());
      setHotbar([...INITIAL_HOTBAR]);
      setCacheGoal(null);
      setSlot(0);
    };
    window.addEventListener("rome-gear-reset", onReset);
    return () => window.removeEventListener("rome-gear-reset", onReset);
  }, []);

  useEffect(() => {
    if (!gearHydrated) return;
    try {
      window.localStorage.setItem(
        GEAR_STORAGE_KEY,
        JSON.stringify({
          owned: Array.from(ownedGear),
          caches: Array.from(collectedCaches),
          equipment,
          hotbar,
          slot,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [gearHydrated, ownedGear, collectedCaches, equipment, hotbar, slot]);

  // Keep 3D world gear cache collected state in sync with HUD state on era or collection changes
  useEffect(() => {
    if (!ready) return;
    api.syncCollectedCaches(collectedCaches);
  }, [api, ready, eraId, collectedCaches]);

  const worldCaches = useMemo(
    () =>
      ready && eraId
        ? api.getGearCaches().map((c) => ({
            ...c,
            collected: c.collected || collectedCaches.has(c.id),
          }))
        : [],
    [api, ready, eraId, collectedCaches]
  );

  const talkedRef = useRef<Set<number>>(new Set());
  const promptRef = useRef<Prompt | null>(null);
  const encounterRef = useRef<Encounter | null>(null);
  const questsRef = useRef<Quest[]>([]);
  const activeIdRef = useRef<string | null>(null);
  const plateRefs = useRef(new Map<string, HTMLButtonElement>());
  const plateDimsRef = useRef(new Map<string, { w: number; h: number }>());
  const talkAnchorRef = useRef<HTMLDivElement | null>(null);
  const seenPlaces = useRef(new Set<string>());
  const wheelOpen = useRef(false);
  const wheelPick = useRef<number | null>(null);
  const wheelDownAt = useRef(0);
  const foundTimer = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);
  const talkOpenRef = useRef(talkOpen);
  const panelRef = useRef(panel);
  const interiorOpenRef = useRef(interiorOpen);
  const hasSelectionRef = useRef(hasSelection);
  const hotbarRef = useRef(hotbar);
  const ownedGearRef = useRef(ownedGear);
  const wasArenaMatchRef = useRef(false);

  useEffect(() => {
    questsRef.current = quests;
    activeIdRef.current = activeQuestId;
    encounterRef.current = encounter;
    wheelOpen.current = wheel;
    talkOpenRef.current = talkOpen;
    panelRef.current = panel;
    interiorOpenRef.current = interiorOpen;
    hasSelectionRef.current = hasSelection;
    hotbarRef.current = hotbar;
    ownedGearRef.current = ownedGear;
  }, [quests, activeQuestId, encounter, wheel, talkOpen, panel, interiorOpen, hasSelection, hotbar, ownedGear]);

  const say = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  /** A place reached for the first time is announced across the top for a few seconds. */
  useEffect(() => {
    api.setViewNoticeHandler(say);
    return () => api.setViewNoticeHandler(null);
  }, [api, say]);

  // two views only: flying above the city or walking it
  const view: HudView = viewMode === "aerial" ? "above" : "foot";

  const announce = useCallback((place: { name: string; note: string }) => {
    setFound(place);
    if (foundTimer.current !== null) window.clearTimeout(foundTimer.current);
    foundTimer.current = window.setTimeout(() => setFound(null), 5200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
      if (foundTimer.current !== null) window.clearTimeout(foundTimer.current);
    },
    []
  );

  const togglePanel = useCallback(
    (id: HudPanelId) => {
      if (onboardingStepRef.current === "welcome") finishOnboarding();
      setPanel((cur) => (cur === id ? null : id));
    },
    [finishOnboarding]
  );

  const [seenPanel, setSeenPanel] = useState<HudPanelId | null>(null);
  if (panel !== seenPanel) {
    setSeenPanel(panel);
    if (panel && panel !== "menu" && panel !== "settings") {
      setHandlePanel((cur) => (cur[viewMode] === panel ? cur : { ...cur, [viewMode]: panel }));
    }
  }

  // A conversation takes the side of the screen the panel uses; leaving the streets ends a meeting.
  const [seenTalkOpen, setSeenTalkOpen] = useState(talkOpen);
  if (talkOpen !== seenTalkOpen) {
    setSeenTalkOpen(talkOpen);
    if (talkOpen) setPanel(null);
  }
  const [seenViewMode, setSeenViewMode] = useState(viewMode);
  if (viewMode !== seenViewMode) {
    setSeenViewMode(viewMode);
    if (viewMode === "walk" && panel === "menu") {
      setPanel(null);
    }
    if (viewMode !== "walk") {
      setEncounter(null);
      setPrompt(null);
      setWheel(false);
      setWheelIndex(null);
      setSight(false);
      setFound(null);
    }
  }

  // --- world figures for the bar and the panels -------------------------------------------------------
  useEffect(() => {
    if (panel !== "status") return;
    const timer = window.setInterval(() => setStatusTick((t) => t + 1), 5000);
    return () => window.clearInterval(timer);
  }, [panel]);

  // the era's simulated cohorts load after the city: recount once they are in
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    void api
      .getController()
      ?.demographics.loadSummary()
      .then(() => {
        if (alive) setStatusTick((t) => t + 1);
      });
    return () => {
      alive = false;
    };
  }, [api, ready, eraId]);

  const status = useMemo(() => {
    const ctrl = ready ? api.getController() : null;
    return ctrl ? computeWorldStatus(ctrl, year) : null;
    // statusTick and eraId re-read the live scene, which React cannot see change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ready, year, eraId, statusTick]);

  // recomputed on the hour, not every clock tick
  const wholeHour = Math.floor(hour);
  const economy = useMemo(() => {
    const ctrl = ready ? api.getController() : null;
    return ctrl ? computeEconomy(ctrl, year, wholeHour) : null;
    // eraId re-reads the live scene, which React cannot see change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ready, year, eraId, wholeHour]);

  const resources = useMemo(() => {
    const ctrl = ready ? api.getController() : null;
    return ctrl && status ? computeResources(ctrl, year, status.population) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, ready, year, eraId, status?.population]);

  const purse = inventory.find((i) => i.id === "purse")?.qty ?? 0;
  const coin = coinName(year);
  const shownInventory = useMemo(() => {
    const base = startingInventory(year);
    const byId = new Map(base.map((b) => [b.id, b]));
    return inventory.map((item) => {
      const fresh = byId.get(item.id);
      return fresh ? { ...item, name: fresh.name, note: fresh.note } : item;
    });
  }, [inventory, year]);

  const activeQuest = quests.find((q) => q.id === activeQuestId && q.state === "active") ?? null;
  const objective = currentObjective(activeQuest);
  const objX = objective?.x;
  const objZ = objective?.z;
  const eventGoal = activeEvent && !activeEvent.reachedHeart ? activeEvent : null;
  const goalX = cacheGoal ? cacheGoal.x : objX ?? eventGoal?.center.x;
  const goalZ = cacheGoal ? cacheGoal.z : objZ ?? eventGoal?.center.z;
  const waypoint = goalX !== undefined && goalZ !== undefined ? { x: goalX, z: goalZ } : null;
  const questTitle = activeQuest?.title;
  const goal = useMemo<WorldGoal | null>(
    () =>
      cacheGoal
        ? { x: cacheGoal.x, z: cacheGoal.z, title: cacheGoal.title, note: cacheGoal.note }
        : objX !== undefined && objZ !== undefined
          ? { x: objX, z: objZ, title: questTitle ?? "Your errand", note: "your errand" }
          : eventGoal
            ? {
                x: eventGoal.center.x,
                z: eventGoal.center.z,
                title: eventGoal.title,
                note: eventGoal.dateLabel,
              }
            : null,
    [cacheGoal, objX, objZ, questTitle, eventGoal]
  );

  const activeHotbarId = hotbar[slot] ?? null;
  const activeWeaponId: WeaponId | null =
    activeHotbarId && isWeaponId(activeHotbarId) && ownedGear.has(activeHotbarId) ? activeHotbarId : null;

  /** Unlock found/bought/won gear IDs and auto-equip into any empty armor/shield/hotbar slots. */
  const grantGearItems = useCallback((ids: readonly GearItemId[], autoEquip = true) => {
    if (!ids.length) return;
    setOwnedGear((prev) => {
      let changed = false;
      const next = new Set(prev);
      for (const id of ids) {
        if (!next.has(id)) {
          next.add(id);
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    if (!autoEquip) return;

    const firstWeapon = ids.find((id): id is WeaponId => isWeaponId(id)) ?? null;
    const armorPatch: Partial<PlayerEquipmentState> = {};
    for (const id of ids) {
      if (isArmorItemId(id)) {
        const s = ARMOR_BY_ID[id].slot;
        if (!armorPatch[s]) armorPatch[s] = id as never;
      } else if (isOffHandId(id)) {
        if (!armorPatch.offHand) armorPatch.offHand = id;
      }
    }
    if (Object.keys(armorPatch).length > 0) {
      setEquipment((prev) => {
        const next = { ...prev };
        let changed = false;
        if (armorPatch.head && !prev.head) { next.head = armorPatch.head; changed = true; }
        if (armorPatch.chest && !prev.chest) { next.chest = armorPatch.chest; changed = true; }
        if (armorPatch.legs && !prev.legs) { next.legs = armorPatch.legs; changed = true; }
        if (armorPatch.feet && !prev.feet) { next.feet = armorPatch.feet; changed = true; }
        if (armorPatch.offHand && !prev.offHand) { next.offHand = armorPatch.offHand; changed = true; }
        return changed ? next : prev;
      });
    }
    if (firstWeapon) {
      const existing = hotbar.indexOf(firstWeapon);
      const emptyIdx = hotbar.findIndex((x) => x === null);
      const target = existing >= 0 ? existing : emptyIdx >= 0 ? emptyIdx : 0;
      if (existing < 0) {
        setHotbar((prev) => {
          if (prev.includes(firstWeapon)) return prev;
          const idx = prev.findIndex((x) => x === null);
          const next = [...prev];
          next[idx >= 0 ? idx : 0] = firstWeapon;
          return next;
        });
      }
      setSlot((cur) => {
        const curId = hotbar[cur];
        return !curId || !isWeaponId(curId) ? target : cur;
      });
    }
  }, [hotbar]);

  // Sync live Minecraft-style armor & weapon loadout directly onto the 3D Roblox R15 Roman player!
  useEffect(() => {
    if (!ready) return;
    api.syncPlayerEquipment({
      ...equipment,
      mainHand: activeWeaponId,
    });
  }, [api, ready, equipment, activeWeaponId]);

  // Receive purse & loot rewards from Colosseum rounds and duels!
  useEffect(() => {
    if (!ready) return;
    api.setCombatRewardHandler((ev) => {
      if (ev.coins > 0) {
        setInventory((items) => addCoins(items, ev.coins));
      }
      const msg = ev.message.replace(/\bcoins\b/gi, coinName(year));
      if (ev.gearDrop) {
        grantGearItems([ev.gearDrop], true);
        romeAnalytics.track("gear_found", { source: "arena", gear_id: ev.gearDrop, era: eraId });
        say(`${msg} · Found ${gearDisplayName(ev.gearDrop)}!`);
      } else {
        say(msg);
      }
    });
    return () => api.setCombatRewardHandler(null);
  }, [api, ready, say, grantGearItems, eraId, year]);

  // Poll live combat HUD snapshot cleanly while on foot or viewing the Arena panel.
  useEffect(() => {
    if (!ready || (viewMode !== "walk" && panel !== "arena")) return;
    const sync = () => {
      const snap = api.getCombatSnapshot();
      setCombatSnap(snap);
      const activeMatch = Boolean(snap?.match?.active);
      if (activeMatch && !wasArenaMatchRef.current) {
        if (onboardingStepRef.current) finishOnboarding();
        setPanel(null);
        const bar = hotbarRef.current;
        const owned = ownedGearRef.current;
        setSlot((cur) => {
          const curId = bar[cur];
          if (curId && isWeaponId(curId) && owned.has(curId)) return cur;
          const weaponIdx = bar.findIndex((x) => Boolean(x && isWeaponId(x) && owned.has(x)));
          return weaponIdx >= 0 ? weaponIdx : cur;
        });
      }
      wasArenaMatchRef.current = activeMatch;
    };
    sync();
    const timer = window.setInterval(sync, 110);
    return () => window.clearInterval(timer);
  }, [api, ready, viewMode, panel, finishOnboarding]);

  const handleEquipArmor = useCallback((armorSlot: ArmorSlot, id: ArmorItemId | null) => {
    if (id && !ownedGear.has(id)) {
      say(`Find or buy ${ARMOR_BY_ID[id].name} before equipping it.`);
      return;
    }
    setEquipment((prev) => ({ ...prev, [armorSlot]: id }));
    if (id) {
      romeAnalytics.track("gear_equip", { slot: armorSlot, gear_id: id });
      say(`Equipped ${ARMOR_BY_ID[id].name}`);
    }
  }, [ownedGear, say]);

  const handleEquipOffHand = useCallback((id: OffHandId | null) => {
    if (id && !ownedGear.has(id)) {
      say(`Find or buy ${OFFHAND_BY_ID[id].name} before equipping it.`);
      return;
    }
    setEquipment((prev) => ({ ...prev, offHand: id }));
    if (id) {
      romeAnalytics.track("gear_equip", { slot: "offHand", gear_id: id });
      say(`Off-Hand: ${OFFHAND_BY_ID[id].name}`);
    }
  }, [ownedGear, say]);

  const handleAssignHotbar = useCallback((slotIndex: number, itemId: string | null) => {
    if (itemId && isWeaponId(itemId) && !ownedGear.has(itemId)) {
      say(`Find or buy ${WEAPON_BY_ID[itemId].name} first.`);
      return;
    }
    setHotbar((prev) => {
      const next = [...prev];
      if (itemId) {
        const dup = next.indexOf(itemId);
        if (dup >= 0 && dup !== slotIndex) next[dup] = prev[slotIndex] ?? null;
      }
      next[slotIndex] = itemId;
      return next;
    });
    setSlot(slotIndex);
    if (itemId && isWeaponId(itemId)) {
      romeAnalytics.track("gear_equip", { slot: "mainHand", gear_id: itemId });
      say(`Readied ${WEAPON_BY_ID[itemId].name}`);
    }
  }, [ownedGear, say]);

  const handleApplyPreset = useCallback((preset: LoadoutPreset) => {
    const nextEq: PlayerEquipmentState = {
      head: preset.equipment.head && ownedGear.has(preset.equipment.head) ? preset.equipment.head : null,
      chest: preset.equipment.chest && ownedGear.has(preset.equipment.chest) ? preset.equipment.chest : null,
      legs: preset.equipment.legs && ownedGear.has(preset.equipment.legs) ? preset.equipment.legs : null,
      feet: preset.equipment.feet && ownedGear.has(preset.equipment.feet) ? preset.equipment.feet : null,
      offHand: preset.equipment.offHand && ownedGear.has(preset.equipment.offHand) ? preset.equipment.offHand : null,
    };
    const hasWeapon = ownedGear.has(preset.weapon);
    const equippedPieces =
      (hasWeapon ? 1 : 0) +
      (nextEq.head ? 1 : 0) +
      (nextEq.chest ? 1 : 0) +
      (nextEq.legs ? 1 : 0) +
      (nextEq.feet ? 1 : 0) +
      (nextEq.offHand ? 1 : 0);
    if (equippedPieces === 0) {
      say(`You haven't found any ${preset.name} gear yet.`);
      return;
    }
    setEquipment(nextEq);
    if (hasWeapon) {
      setHotbar((prev) => {
        const next = [...prev];
        const existing = next.indexOf(preset.weapon);
        if (existing >= 0) {
          setSlot(existing);
          return next;
        }
        const emptyIdx = next.findIndex((x) => x === null);
        const idx = emptyIdx >= 0 ? emptyIdx : 0;
        next[idx] = preset.weapon;
        setSlot(idx);
        return next;
      });
    }
    say(`Equipped owned ${preset.name} pieces (${equippedPieces}).`);
  }, [ownedGear, say]);

  const handleBuyGear = useCallback((gearId: GearItemId) => {
    if (ownedGear.has(gearId)) {
      say(`You already own ${gearDisplayName(gearId)}.`);
      return;
    }
    const cost = gearPurchaseCost(gearId);
    if (purse < cost) {
      say(`Need ${cost} ${coin} to buy ${gearDisplayName(gearId)} (you have ${purse}).`);
      return;
    }
    setInventory((items) => addCoins(items, -cost));
    grantGearItems([gearId], true);
    romeAnalytics.track("gear_bought", { gear_id: gearId, cost, year: Math.round(year) });
    say(`Bought ${gearDisplayName(gearId)} for ${cost} ${coin}!`);
  }, [ownedGear, purse, coin, grantGearItems, year, say]);

  const handleLocateCache = useCallback((cacheId?: string) => {
    const caches = api.getGearCaches().filter((c) => !c.collected);
    if (!caches.length) {
      say("You have discovered every weapon and armor cache in Rome!");
      return;
    }
    const origin = api.getWalk() ?? api.getView() ?? { x: 0, z: 0 };
    const picked =
      (cacheId ? caches.find((c) => c.id === cacheId) : undefined) ??
      [...caches].sort(
        (a, b) => Math.hypot(a.x - origin.x, a.z - origin.z) - Math.hypot(b.x - origin.x, b.z - origin.z)
      )[0];
    if (!picked) return;
    setCacheGoal({
      id: picked.id,
      x: picked.x,
      z: picked.z,
      title: picked.name,
      note: "gear cache",
    });
    setPanel(null);
    if (viewMode === "aerial") {
      api.flyTo({ x: picked.x, z: picked.z, distance: 120, pitch: -34, heading: 22 });
    }
    const distM = Math.hypot(picked.x - origin.x, picked.z - origin.z);
    say(`Marked ${picked.name} (${formatDistance(distM)}) — ${formatCacheContents(picked.gearIds)}`);
  }, [api, viewMode, say]);

  const handleBuyCatalogItem = useCallback((def: RomanItemDef, cost: number) => {
    if (purse < cost) {
      say(`Need ${cost} ${coin} to buy ${def.name}.`);
      return;
    }
    setInventory((items) => {
      const charged = addCoins(items, -cost);
      const catMeta = ROMAN_ITEM_CATEGORIES.find((c) => c.id === def.category);
      const invItem: InventoryItem = {
        id: def.id,
        name: def.name,
        icon: catMeta?.fallbackIcon ?? "sack",
        qty: 1,
        note: def.note,
      };
      return addItem(charged, invItem, 1);
    });
    say(`Bought ${def.name} for ${cost} ${coin}.`);
  }, [purse, coin, say]);

  const handleConsumeItem = useCallback((itemId: string) => {
    const entry = shownInventory.find((it) => it.id === itemId);
    const def = ROMAN_ITEM_BY_ID[itemId];
    const consumable = def?.consumable ?? (itemId === "bread" ? { hp: 6, verb: "Eat" } : undefined);
    if (!consumable) return;
    if (!entry || entry.qty <= 0) {
      say(`No ${def?.name ?? itemId} left in your satchel.`);
      return;
    }
    const healed = api.healPlayer(consumable.hp, `${consumable.verb}: ${entry.name}`);
    if (!healed) {
      say("You are already at full health.");
      return;
    }
    setInventory((items) =>
      items
        .map((it) => (it.id === itemId ? { ...it, qty: it.qty - 1 } : it))
        .filter((it) => it.qty > 0 || it.id === "purse" || it.id === "tablet")
    );
  }, [api, say, shownInventory]);

  useEffect(() => {
    if (!onPlayerContextChange) return;
    const carrying = shownInventory
      .filter((it) => it.qty > 0)
      .map((it) =>
        it.id === "purse"
          ? `${it.qty} ${coin}`
          : it.qty > 1
            ? `${it.qty}× ${it.name}`
            : it.name
      );
    if (activeWeaponId) carrying.unshift(WEAPON_BY_ID[activeWeaponId].name);
    if (equipment.offHand) carrying.push(OFFHAND_BY_ID[equipment.offHand].name);
    if (equipment.chest) carrying.push(ARMOR_BY_ID[equipment.chest].name);
    onPlayerContextChange({
      carrying,
      activeErrand: activeQuest ? `${activeQuest.title} (${objective?.text ?? activeQuest.brief})` : undefined,
      placeName: placeName || undefined,
    });
  }, [onPlayerContextChange, shownInventory, coin, activeQuest, objective, placeName, activeWeaponId, equipment]);

  // --- errands ----------------------------------------------------------------------------------------
  const applyStep = useCallback(
    (step: QuestStep) => {
      setQuests((list) => list.map((q) => (q.id === step.quest.id ? step.quest : q)));
      for (const done of step.completed) {
        if (done.kind === "pickup" && done.item) {
          const item = done.item;
          setInventory((items) => addItem(items, item));
          say(`Collected: ${item.name}`);
        } else if (done.kind === "deliver" && done.item) {
          const item = done.item;
          setInventory((items) => removeItem(items, item.id));
          say(`Delivered: ${item.name}`);
        } else if (!step.finished) {
          say(`Done: ${done.text}`);
        }
      }
      if (step.finished) {
        const reward = step.quest.reward;
        const gift = step.quest.rewardItem;
        setInventory((items) => {
          const paid = addCoins(items, reward);
          return gift ? addItem(paid, gift) : paid;
        });
        setActiveQuestId(null);
        romeAnalytics.track("quest_complete", { quest_id: step.quest.id, reward });
        say(`Errand done: ${step.quest.title}. +${reward} ${coinName(year)}${gift ? `, ${gift.name}` : ""}`);
      }
    },
    [say, year]
  );

  const fireQuestEvent = useCallback(
    (event: QuestEvent) => {
      const quest = questsRef.current.find(
        (q) => q.id === activeIdRef.current && q.state === "active"
      );
      if (!quest) return;
      const step = stepQuest(quest, event, talkedRef.current);
      if (step) applyStep(step);
    },
    [applyStep]
  );

  useEffect(() => {
    if (viewMode !== "walk" || !ready) return;
    const timer = window.setTimeout(() => {
      const ctrl = api.getController();
      const walk = api.getWalk();
      if (!ctrl || !walk) return;
      const fresh = generateQuests(ctrl, year, walk, api.getNotables(), questRound);
      setQuests((old) => {
        const keep = old.filter(
          (q) => (q.state === "active" && q.id === activeIdRef.current) || q.state === "done"
        );
        const ids = new Set(keep.map((q) => q.id));
        return [...keep, ...fresh.filter((q) => !ids.has(q.id))];
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [api, ready, viewMode, year, eraId, questRound]);

  // --- street level: who is near, where we are, errand progress ----------------------------------------
  useEffect(() => {
    if (viewMode !== "walk" || !ready) {
      promptRef.current = null;
      return;
    }
    const timer = window.setInterval(() => {
      const ctrl = api.getController();
      const walk = api.getWalk();
      if (!ctrl || !walk) return;
      let next: Prompt | null = null;
      let bestCache = 5.0;
      for (const c of api.getGearCaches()) {
        if (c.collected) continue;
        const d = Math.hypot(c.x - walk.x, c.z - walk.z);
        if (d < bestCache) {
          bestCache = d;
          next = {
            kind: "cache",
            id: c.id,
            name: c.name,
            sub: `${formatCacheContents(c.gearIds)}${c.bonusCoins > 0 ? ` · +${c.bonusCoins} ${coin}` : ""}`,
            x: c.x,
            y: c.y,
            z: c.z,
          };
        }
      }
      if (!next) {
        const witness = api.getNearestEventWitness(walk.x, walk.z, 6.5);
        if (witness) {
          next = {
            kind: "witness",
            id: witness.id,
            name: witness.name,
            sub: witness.role,
            witness,
          };
        }
      }
      let best = 6.5;
      if (!next) {
        for (const n of api.getNotables()) {
          const ref = `notable-${n.now.notable.id}`;
          if (activeTalkRef && activeTalkRef === ref) continue;
          const d = Math.hypot(n.x - walk.x, n.z - walk.z);
          if (d < best) {
            best = d;
            const mem = getMemoryByRef(ref);
            next = {
              kind: "notable",
              id: n.now.notable.id,
              ref,
              name: n.now.name,
              sub: n.now.notable.title,
              rememberedCount: mem?.messageCount,
              lastPlace: mem?.lastPlace,
            };
          }
        }
      }
      if (!next) {
        const idx = ctrl.crowd.nearestActive(walk.x, walk.z, 5);
        const info = idx >= 0 ? ctrl.crowd.agentInfo(idx) : null;
        const ref = info ? (info.citizen?.code ?? `agent-${idx}`) : undefined;
        if (info && info.active && (!activeTalkRef || activeTalkRef !== ref)) {
          const mem = getMemoryByRef(ref);
          next = {
            kind: "agent",
            index: idx,
            ref,
            name: (info.citizen?.name ?? `${info.role}`).split(",")[0],
            sub: info.citizen?.occupation ?? info.work?.occupation ?? info.role,
            rememberedCount: mem?.messageCount,
            lastPlace: mem?.lastPlace,
          };
        }
      }
      const prev = promptRef.current;
      const same =
        prev?.kind === next?.kind &&
        prev?.rememberedCount === next?.rememberedCount &&
        (prev?.kind === "agent" && next?.kind === "agent"
          ? prev.index === next.index
          : (prev?.kind === "notable" && next?.kind === "notable") ||
              (prev?.kind === "cache" && next?.kind === "cache") ||
              (prev?.kind === "witness" && next?.kind === "witness")
            ? prev.id === next.id
            : prev === next);
      if (!same) {
        promptRef.current = next;
        setPrompt(next);
      }
      const yr = Math.round(ctrl.year);
      const siteIdx = ctrl.places.siteAt(walk.x, walk.z, yr);
      let where = siteIdx >= 0 ? ctrl.city.sites[siteIdx].name.replace(/\s*\(.*\)$/, "") : "";
      if (!where) {
        let near = 90;
        for (const s of ctrl.city.sites) {
          if (yr < s.from || yr >= s.to) continue;
          const d = Math.hypot(s.x - walk.x, s.z - walk.z) - Math.max(s.L, s.W) / 2;
          if (d < near) {
            near = d;
            where = `near ${s.name.replace(/\s*\(.*\)$/, "")}`;
          }
        }
      }
      setPlaceName((cur) => (cur === where ? cur : where));
      if (siteIdx >= 0 && where && !seenPlaces.current.has(where)) {
        seenPlaces.current.add(where);
        const site = ctrl.city.sites[siteIdx];
        const kind = site.type.replace(/[_-]+/g, " ");
        announce({
          name: where,
          note:
            site.ruin !== undefined && yr >= site.ruin
              ? `${kind} · in ruin`
              : `${kind} · built ${formatYear(site.built)}`,
        });
      }
      fireQuestEvent({ type: "position", x: walk.x, z: walk.z });
    }, 220);
    return () => window.clearInterval(timer);
  }, [api, ready, viewMode, fireQuestEvent, activeTalkRef, memoryTick, announce, coin]);

  const closeEncounter = useCallback(() => {
    setEncounter(null);
    api.setWalkEmote(null);
  }, [api]);

  /** Say one of the replies: a question swaps what they have said for the answer; the last two end the meeting. */
  const answerReply = useCallback(
    (index: number) => {
      const enc = encounterRef.current;
      const reply = enc?.replies[index];
      if (!enc || !reply) return;
      if (reply.act === "leave") {
        closeEncounter();
        return;
      }
      if (reply.act === "spar") {
        if (enc.kind === "agent") {
          const ok = api.challengeCitizen(enc.index);
          if (ok) {
            closeEncounter();
            say(`${enc.name} accepts your challenge! En garde!`);
          }
        }
        return;
      }
      if (reply.act === "talk") {
        if (enc.kind === "witness") {
          closeEncounter();
          return;
        }
        const ok = enc.kind === "agent" ? api.talkToAgent(enc.index) : api.talkToNotable(enc.id);
        if (ok) closeEncounter();
        return;
      }
      setEncounter((cur) => {
        if (!cur) return cur;
        const asked = cur.asked.includes(reply.id) ? cur.asked : [...cur.asked, reply.id];
        // E moves on to the next thing not yet asked, and comes to rest on the longer conversation
        let next = cur.replies.findIndex((r, i) => i > index && !r.act && !asked.includes(r.id));
        if (next < 0) next = cur.replies.findIndex((r) => r.act === "talk");
        return {
          ...cur,
          said: reply.answer ?? cur.said,
          spoken: reply.spoken ?? false,
          asked,
          pick: next < 0 ? index : next,
        };
      });
    },
    [api, closeEncounter, say]
  );

  const collectCacheById = useCallback(
    (cacheId: string) => {
      const found = api.collectGearCache(cacheId);
      if (!found) return false;
      setCollectedCaches((prev) => {
        const next = new Set(prev);
        next.add(found.id);
        return next;
      });
      grantGearItems(found.gearIds, true);
      if (found.bonusCoins > 0) {
        setInventory((items) => addCoins(items, found.bonusCoins));
      }
      setCacheGoal((cur) => (cur?.id === found.id ? null : cur));
      promptRef.current = null;
      setPrompt(null);
      api.setWalkEmote("wave");
      romeAnalytics.track("gear_found", {
        source: "cache",
        cache_id: found.id,
        items_count: found.gearIds.length,
        gear_id: found.gearIds[0],
        era: eraId,
      });
      say(
        `Found ${formatCacheContents(found.gearIds)}${found.bonusCoins > 0 ? ` + ${found.bonusCoins} ${coin}` : ""}!`
      );
      return true;
    },
    [api, grantGearItems, eraId, coin, say]
  );

  // Allow window.__romeScene.collectNearestCache() QA helper to trigger the full HUD collection flow
  useEffect(() => {
    const onExternalCollect = (ev: Event) => {
      const detail = (ev as CustomEvent<{ cacheId?: string }>).detail;
      if (detail?.cacheId) collectCacheById(detail.cacheId);
    };
    window.addEventListener("rome-cache-collect", onExternalCollect);
    return () => window.removeEventListener("rome-cache-collect", onExternalCollect);
  }, [collectCacheById]);

  const interact = useCallback(() => {
    if (encounterRef.current) {
      answerReply(encounterRef.current.pick);
      return;
    }
    const p = promptRef.current;
    const ctrl = api.getController();
    if (!p || !ctrl) return;
    if (p.kind === "cache") {
      setPanel(null);
      collectCacheById(p.id);
      return;
    }
    if (p.kind === "witness") {
      setPanel(null);
      api.setWalkEmote("wave");
      const w = p.witness;
      const evDef = activeEvent ? getHistoricalEvent(activeEvent.eventId) : null;
      setEncounter({
        kind: "witness",
        id: w.id,
        x: w.x,
        y: w.y,
        z: w.z,
        name: w.name,
        sub: evDef ? `${w.role} · ${evDef.dateLabel}` : w.role,
        said: w.line,
        spoken: true,
        replies: [
          {
            id: "what-happens",
            text: "What happens next?",
            icon: "spark",
            spoken: true,
            answer:
              evDef?.acts[Math.min(2, (activeEvent?.actIndex ?? 0) + 1)]?.narration ??
              "Keep your eyes on the square—the crowd is surging forward.",
          },
          {
            id: "leave",
            text: "Stay safe—I must watch this unfold",
            icon: "walk",
            act: "leave",
          },
        ],
        asked: [],
        pick: 0,
      });
      return;
    }
    setPanel(null);
    api.setWalkEmote("wave");
    const mem = getMemoryByRef(p.ref);
    const metBefore = !!mem && mem.messageCount > 0;
    const memoryNote = mem && metBefore
      ? `You have spoken before${mem.lastPlace ? `, near ${mem.lastPlace}` : ""}${mem.discussedTopics.length ? `, about ${mem.discussedTopics.slice(0, 2).join(" and ")}` : ""}.`
      : undefined;
    if (p.kind === "agent") {
      const info = ctrl.crowd.agentInfo(p.index);
      if (!info) return;
      const cit = info.citizen;
      const talk = residentDialogue(
        {
          name: p.name,
          occupation: p.sub,
          activity: info.activityShown,
          worry: cit?.dailyWorry,
          food: cit?.typicalFood,
          gens: cit?.gensName,
          carrying: info.carrying,
          mood: info.innerLife?.mood,
          thought: info.innerLife?.thought,
        },
        Math.round(ctrl.year),
        metBefore
      );
      setEncounter({ kind: "agent", index: p.index, name: p.name, sub: p.sub, ...talk, asked: [], pick: 0, memoryNote });
      fireQuestEvent({ type: "talk", agentIndex: p.index });
      talkedRef.current.add(p.index);
    } else {
      const staged = api.getNotables().find((n) => n.now.notable.id === p.id);
      if (!staged) return;
      const who = staged.now.notable;
      const talk = notableDialogue(
        { status: staged.now.status.text, blurb: who.blurb, facts: who.facts },
        Math.round(ctrl.year)
      );
      setEncounter({
        kind: "notable",
        id: p.id,
        name: staged.now.name,
        sub: `${who.title} · at ${staged.place}`,
        ...talk,
        asked: [],
        pick: 0,
        memoryNote,
      });
      fireQuestEvent({ type: "notable", id: p.id });
    }
  }, [api, answerReply, fireQuestEvent, collectCacheById, activeEvent]);

  useEffect(() => {
    api.setInteractHandler(viewMode === "walk" ? interact : null);
    return () => api.setInteractHandler(null);
  }, [api, viewMode, interact]);

  // --- named figures and the person you are facing: positioned every frame without re-rendering --------
  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => {
      const ids = api.getNotables().map((n) => n.now.notable.id);
      setPlateIds((cur) => (cur.join("|") === ids.join("|") ? cur : ids));
    }, 700);
    return () => window.clearInterval(timer);
  }, [api, ready]);

  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const walk = api.getWalk();
      const activeQ = questsRef.current.find((q) => q.id === activeIdRef.current && q.state === "active");
      const activeGoalNotableId = walk
        ? activeQ?.objectives.find((o) => !o.done && o.kind === "notable")?.notableId ?? null
        : null;
      const focusedNotableId =
        encounterRef.current?.kind === "notable"
          ? encounterRef.current.id
          : promptRef.current?.kind === "notable"
            ? promptRef.current.id
            : null;
      const takenPlates: { x: number; y: number; halfW: number; h: number }[] = [];
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      for (const n of api.getNotables()) {
        const el = plateRefs.current.get(n.now.notable.id);
        if (!el) continue;
        if (
          (activeGoalNotableId && n.now.notable.id === activeGoalNotableId) ||
          (focusedNotableId && n.now.notable.id === focusedNotableId)
        ) {
          el.style.display = "none";
          continue;
        }
        const p = api.project(n.x, n.y + 2.1, n.z);
        // keep named figure plates clear of HUD corners, live overlays, viewport edges, caches/goals, and neighboring plates
        const away = walk ? Math.hypot(n.x - walk.x, n.z - walk.z) : 0;
        const measuredW = el.offsetWidth;
        const measuredH = el.offsetHeight;
        if (measuredW > 20 && measuredH > 20) {
          plateDimsRef.current.set(n.now.notable.id, { w: measuredW, h: measuredH });
        }
        const cached = plateDimsRef.current.get(n.now.notable.id);
        const estW = Math.max(220, n.now.notable.name.length * 12.5 + 48);
        const halfW = Math.max(110, (measuredW > 20 ? measuredW : (cached?.w ?? estW)) * 0.5);
        const plateH = Math.max(96, measuredH > 20 ? measuredH : (cached?.h ?? 98));
        const offEdge = !p || p.x - halfW < 18 || p.x + halfW > vw - 18 || p.y - plateH < 64 || p.y > vh - 118;
        const collides = p
          ? takenPlates.some(
              (t) => Math.abs(t.x - p.x) < t.halfW + halfW + 14 && Math.abs(t.y - p.y) < Math.max(t.h, plateH) + 12
            )
          : true;
        const crowded = offEdge || collides || (p ? inHudCorner(p.x, p.y, halfW, plateH, true) : true) || (walk ? away > 600 : false);
        if (!p || !p.visible || crowded) {
          el.style.display = "none";
        } else {
          takenPlates.push({ x: p.x, y: p.y, halfW, h: plateH });
          el.style.display = "";
          el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
          const dist = el.querySelector("small > i");
          if (dist && walk) dist.textContent = ` · ${formatDistance(away)}`;
        }
      }
      // the prompt and the meeting sit beside the person, kept clear of the screen edges
      const anchor = talkAnchorRef.current;
      if (anchor) {
        const who = encounterRef.current ?? promptRef.current;
        const ctrl = api.getController();
        let p: ScreenPoint | null = null;
        if (who && ctrl) {
          if (who.kind === "cache") {
            p = api.project(who.x, who.y + 1.55, who.z);
          } else if (who.kind === "witness") {
            const wx = "witness" in who ? who.witness.x : who.x;
            const wy = "witness" in who ? who.witness.y : who.y;
            const wz = "witness" in who ? who.witness.z : who.z;
            p = api.project(wx, wy + 2.05, wz);
          } else if (who.kind === "agent") {
            const pos = ctrl.crowd.position(who.index);
            if (pos) p = api.project(pos.x, pos.y + 2.05, pos.z);
          } else {
            const staged = api.getNotables().find((n) => n.now.notable.id === who.id);
            if (staged) p = api.project(staged.x, staged.y + 2.1, staged.z);
          }
        }
        const w = window.innerWidth;
        const h = window.innerHeight;
        const meeting = encounterRef.current !== null;
        const padX = Math.min(w / 2, meeting ? 450 : 210);
        const x = p && p.visible ? clamp(p.x, padX, w - padX) : w / 2;
        const y = p && p.visible ? clamp(p.y, meeting ? 190 : 120, h - (meeting ? 300 : 210)) : h * 0.44;
        anchor.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [api, ready]);

  // --- the wheel: everything that is not walking, on one held key ----------------------------------------
  const closeWheel = useCallback(() => {
    wheelOpen.current = false;
    wheelPick.current = null;
    setWheel(false);
    setWheelIndex(null);
  }, []);

  const runWheel = useCallback(
    (index: number) => {
      const item = WHEEL[index];
      closeWheel();
      if (!item) return;
      if (item.id === "time") onOpenTimeMachine();
      else if (item.id === "fly") onViewMode("aerial");
      else setPanel(item.id);
    },
    [closeWheel, onOpenTimeMachine, onViewMode]
  );

  useEffect(() => {
    if (!wheel) return;
    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - window.innerWidth / 2;
      const dy = e.clientY - window.innerHeight * 0.46;
      const pick =
        Math.hypot(dx, dy) < 44
          ? null
          : ((Math.round((Math.atan2(dx, -dy) * 180) / Math.PI / 45) % 8) + 8) % 8;
      if (pick !== wheelPick.current) {
        wheelPick.current = pick;
        setWheelIndex(pick);
      }
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, [wheel]);

  // --- keyboard ---------------------------------------------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        if (wheelOpen.current) closeWheel();
        else if (onboardingStepRef.current) finishOnboarding();
        else if (companionOpenRef.current) setCompanionOpen(false);
        else if (encounterRef.current) closeEncounter();
        else if (talkOpenRef.current && onCloseTalk) onCloseTalk();
        else if (panelRef.current) setPanel(null);
        else if (interiorOpenRef.current && onCloseInterior) onCloseInterior();
        else if (hasSelectionRef.current && onClearSelection) onClearSelection();
        else setPanel("menu");
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        onViewMode(viewMode === "aerial" ? "walk" : "aerial");
        return;
      }
      const k = e.key.toLowerCase();
      if (viewMode === "walk") {
        // on foot the number keys pick a satchel slot, Q holds the wheel open, F holds sight, V goes back up
        if (k === "v") {
          onViewMode("aerial");
          return;
        }
        if (k === "q") {
          if (e.repeat) return;
          if (wheelOpen.current) {
            closeWheel();
          } else {
            wheelOpen.current = true;
            wheelPick.current = null;
            wheelDownAt.current = performance.now();
            setWheelIndex(null);
            setWheel(true);
          }
          return;
        }
        if (k === "f") {
          if (!e.repeat) setSight(true);
          return;
        }
        if (k.length === 1 && k >= "1" && k <= "9") {
          // in a meeting the numbers say a reply; otherwise they pick a satchel slot
          if (encounterRef.current) answerReply(Number(k) - 1);
          else setSlot(Number(k) - 1);
          return;
        }
      } else {
        const dock = DOCK.find((d) => d.key.toLowerCase() === k);
        if (dock) {
          togglePanel(dock.id);
          return;
        }
        if (k === " ") {
          e.preventDefault();
          onPaused(!paused);
          return;
        }
        if (k === "v") {
          api.setView("foot");
          return;
        }
      }
      if (k === "t") {
        if (onboardingStepRef.current === "welcome") finishOnboarding();
        onOpenTimeMachine();
      }
      else if (k === "c") togglePanel("events");
      else if (k === "g") {
        if (onboardingStepRef.current) finishOnboarding();
        else setCompanionOpen((open) => !open);
      }
      else if (k === "m") togglePanel("map");
      else if (k === "i") togglePanel("inventory");
      else if (k === "k") togglePanel("arena");
      else if (k === "u" && viewMode === "walk") handleConsumeItem("bread");
      else if (k === "j") setPanel((cur) => (cur ? null : handlePanel[viewMode]));
      else if (k === "h") onHideHud();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "f") setSight(false);
      if (k === "q" && wheelOpen.current) {
        // let go over a wedge to open it; a quick tap leaves the wheel up to be clicked
        if (wheelPick.current !== null) runWheel(wheelPick.current);
        else if (performance.now() - wheelDownAt.current > 280) closeWheel();
      }
    };
    const onBlur = () => setSight(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [
    answerReply,
    api,
    closeEncounter,
    closeWheel,
    finishOnboarding,
    handleConsumeItem,
    handlePanel,
    onClearSelection,
    onCloseInterior,
    onCloseTalk,
    onHideHud,
    onOpenTimeMachine,
    onPaused,
    onViewMode,
    paused,
    runWheel,
    togglePanel,
    viewMode,
  ]);

  // --- pieces -----------------------------------------------------------------------------------------
  // the city at a glance: three numbers anyone can read, plus your own coins. Goods, water and works live in the
  // City panel, one click away; a row of eight unlabeled figures was a spreadsheet, not a glance.
  const chips: { id: string; icon: IconName; value: string; label: string; title: string; panel: HudPanelId }[] =
    status
      ? [
          {
            id: "pop",
            icon: "people",
            value: formatCount(roundPopulation(status.population)),
            label: "People",
            title: `About ${roundPopulation(status.population).toLocaleString()} people live in Rome in ${status.yearLabel}`,
            panel: "status",
          },
          {
            id: "houses",
            icon: "house",
            value: formatCount(status.buildings),
            label: "Buildings",
            title: `${status.buildings.toLocaleString()} houses, shops and halls standing`,
            panel: "status",
          },
          {
            id: "monuments",
            icon: "column",
            value: String(status.landmarks),
            label: status.landmarks === 1 ? "Monument" : "Monuments",
            title: `${status.landmarks} ${status.landmarks === 1 ? "monument" : "monuments"} standing, ${status.ruins} in ruin, ${status.rising} under construction`,
            panel: "status",
          },
        ]
      : [];

  const auc = status?.auc ?? null;
  const night = hour < 5.5 || hour > 19;
  const activeSpotTarget = useMemo(
    () =>
      onboardingStep
        ? ONBOARDING_STEPS.find((s) => s.id === onboardingStep)?.target ?? null
        : null,
    [onboardingStep]
  );

  const panelBody = () => {
    if (!panel) return null;
    if (panel === "menu") {
      return (
        <MenuPanel
          viewMode={viewMode}
          onViewMode={onViewMode}
          onPanel={setPanel}
          onOpenTimeMachine={() => {
            setPanel(null);
            onOpenTimeMachine();
          }}
          onReplayGuide={() => {
            setCompanionOpen(false);
            setOnboardingStep("welcome");
          }}
          onHideHud={onHideHud}
          onClose={() => setPanel(null)}
        />
      );
    }
    if (panel === "events") {
      return (
        <HistoricalEventsPanel
          activeEvent={activeEvent}
          completedEventIds={completedEvents}
          onStartEvent={(eventId, mode) => {
            finishOnboarding();
            api.startHistoricalEvent(eventId, mode);
          }}
          onClose={() => setPanel(null)}
        />
      );
    }
    if (panel === "settings") {
      return (
        <SettingsPanel
          hour={hour}
          onHour={props.onHour}
          timeScale={timeScale}
          onTimeScale={onTimeScale}
          showLabels={props.showLabels}
          onShowLabels={props.onShowLabels}
          showFlows={props.showFlows}
          onShowFlows={props.onShowFlows}
          sunbeams={props.sunbeams}
          onSunbeams={props.onSunbeams}
          tiltShift={props.tiltShift}
          onTiltShift={props.onTiltShift}
        />
      );
    }
    if (panel === "tour") {
      return (
        <TourPanel
          tour={props.tour}
          stop={props.tourStop}
          onStop={props.onTourStop}
          onGuideTalk={props.onGuideTalk}
        />
      );
    }
    if (panel === "inventory") {
      return (
        <EquipmentPanel
          year={year}
          purse={purse}
          coinLabel={coin}
          equipment={equipment}
          hotbar={hotbar}
          activeSlot={slot}
          ownedGear={ownedGear}
          satchelItems={shownInventory}
          worldCaches={worldCaches}
          onSelectSlot={setSlot}
          onEquipArmor={handleEquipArmor}
          onEquipOffHand={handleEquipOffHand}
          onAssignHotbar={handleAssignHotbar}
          onApplyPreset={handleApplyPreset}
          onConsumeItem={handleConsumeItem}
          onBuyGear={handleBuyGear}
          onLocateCache={handleLocateCache}
          onBuyCatalogItem={handleBuyCatalogItem}
        />
      );
    }
    if (panel === "arena") {
      return (
        <ArenaPanel
          api={api}
          year={year}
          viewMode={viewMode}
          combat={combatSnap}
          ownedGearCount={ownedGear.size}
          onYear={props.onYear}
          onOpenEquipment={() => setPanel("inventory")}
          onLocateCache={() => handleLocateCache()}
          onClose={() => setPanel(null)}
        />
      );
    }
    if (panel === "quests") {
      return (
        <QuestPanel
          quests={quests}
          activeId={activeQuestId}
          year={year}
          viewMode={viewMode}
          onAccept={(id) => {
            setQuests((list) =>
              list.map((q) =>
                q.id === id
                  ? { ...q, state: "active" as const }
                  : q.state === "active"
                    ? { ...q, state: "offered" as const }
                    : q
              )
            );
            setCacheGoal(null);
            setActiveQuestId(id);
            api.setWalkEmote("inspect_tablet");
            romeAnalytics.track("quest_accept", { quest_id: id, year: Math.round(year) });
            say("Errand taken. Follow the marker.");
          }}
          onAbandon={() => {
            setQuests((list) =>
              list.map((q) => (q.state === "active" ? { ...q, state: "offered" as const } : q))
            );
            setActiveQuestId(null);
          }}
          onMore={() => setQuestRound((r) => r + 1)}
          onWalk={() => onViewMode("walk")}
        />
      );
    }
    if (!status || !economy || !resources) {
      return <p className="rh-muted">The city is still being built…</p>;
    }
    // City is one panel; trade and supplies sit one step inside it (never a row of tabs, never three medals)
    if (panel === "status") {
      return (
        <>
          <StatusPanel
            status={status}
            api={api}
            onYear={props.onYear}
            minYear={props.minYear}
            maxYear={props.maxYear}
          />
          <nav className="rh-panel-more" aria-label="More about the city">
            <button type="button" onClick={() => setPanel("economy")}>
              <Icon name="scales" size={15} />
              Trade and goods
              <Icon name="chevron" size={13} />
            </button>
            <button type="button" onClick={() => setPanel("resources")}>
              <Icon name="amphora" size={15} />
              Food, water and supplies
              <Icon name="chevron" size={13} />
            </button>
          </nav>
        </>
      );
    }
    if (panel === "economy") {
      return (
        <EconomyPanel
          eco={economy}
          api={api}
          showFlows={props.showFlows}
          onShowFlows={props.onShowFlows}
        />
      );
    }
    if (panel === "resources") return <ResourcesPanel res={resources} eco={economy} status={status} />;
    if (panel === "map") {
      return (
        <MapPanel
          api={api}
          theme={theme}
          year={year}
          eraId={eraId}
          viewMode={viewMode}
          places={props.places}
          activePlaceId={props.activePlaceId}
          onPlace={props.onPlace}
          showLabels={props.showLabels}
          onShowLabels={props.onShowLabels}
          showFlows={props.showFlows}
          onShowFlows={props.onShowFlows}
          waypoint={waypoint}
        />
      );
    }
    return (
      <PeoplePanel
        api={api}
        year={year}
        eraId={eraId}
        minYear={props.minYear}
        maxYear={props.maxYear}
        onYear={props.onYear}
        viewMode={viewMode}
      />
    );
  };

  const eraName = status?.era.name ?? "Rome";
  const placeTitle =
    viewMode === "walk"
      ? placeName
        ? placeName[0].toUpperCase() + placeName.slice(1)
        : "On the streets of Rome"
      : eraName;
  // from above, whatever is selected has its own card on the right: this corner names the age
  const placeNote =
    viewMode === "walk" ? eraName : auc ? `A·V·C ${toRoman(auc)}` : "ante urbem conditam";
  // The keys: one or two that matter right now, the rest behind a small "?" (hover or focus opens it)
  const hints: { now: [string, string][]; more: [string, string][] } =
    viewMode === "walk" && encounter
      ? {
          now: [
            ["1–" + encounter.replies.length, "Choose"],
            ["Esc", "Leave"],
          ],
          more: [],
        }
      : viewMode === "walk"
      ? {
          // the person or chest in front of you carries its own E prompt: never say it twice
          now: prompt ? [] : [["W A S D", "Walk"]],
          more: [
            ...(prompt ? ([["W A S D", "Walk"]] as [string, string][]) : []),
            ["Click", "Attack"],
            ["Right-click", "Block"],
            ["R", "Dodge"],
            ["I", "Your gear"],
            ["Tab", "Fly up"],
          ],
        }
      : {
          now: [["Double-click", "Walk here"]],
          more: [
            ["Drag", "Move"],
            ["Scroll", "Zoom"],
            ["C", "Famous days"],
            ["T", "Time travel"],
            ["G", "Guide"],
            ["Tab", "On foot"],
          ],
        };

  return (
    <div
      className="rh-root"
      data-mode={viewMode}
      data-panel={panel ?? undefined}
      data-side={panel ? "open" : "closed"}
      data-talk={talkOpen ? "" : undefined}
      data-meet={encounter ? "on" : undefined}
      data-sight={sight ? "on" : undefined}
      data-wheel={wheel ? "on" : undefined}
    >
      {viewMode === "walk" && sight && <div className="rh-sight-veil" aria-hidden="true" />}

      {/* In the world: waymarks, the trail to the errand, what sight names */}
      <WorldMarks
        api={api}
        ready={ready}
        viewMode={viewMode}
        year={year}
        eraId={eraId}
        minYear={props.minYear}
        maxYear={props.maxYear}
        goal={goal}
        sight={viewMode === "walk" && sight}
        onYear={props.onYear}
      />

      {/* Named figures in the world */}
      <div className="rh-plates" aria-label="Named figures in view">
        {plateIds.map((id) => {
          const staged = api.getNotables().find((n) => n.now.notable.id === id);
          if (!staged) return null;
          return (
            <button
              key={id}
              type="button"
              className="rh-wm rh-plate"
              ref={(el) => {
                if (el) plateRefs.current.set(id, el);
                else plateRefs.current.delete(id);
              }}
              style={{ display: "none" }}
              onClick={() => {
                setPanel("people");
                if (viewMode === "aerial") {
                  api.flyTo({ x: staged.x, z: staged.z, distance: 46, pitch: -24, heading: 30 });
                }
              }}
              title={`${staged.now.name} — ${staged.now.status.text}`}
            >
              <b>{staged.now.name}</b>
              <small>
                {staged.now.notable.title}
                {viewMode === "walk" && <i />}
              </small>
              <span className="rh-wm-d">
                <Icon name="laurel" size={13} />
              </span>
            </button>
          );
        })}
      </div>

      {/* Top left: the menu, where you are, what you are doing */}
      <div className="rh-tl">
        <button
          type="button"
          className="rh-seal"
          aria-pressed={panel === "menu"}
          aria-haspopup="dialog"
          aria-label="Menu"
          title="Menu (Esc)"
          onClick={() => togglePanel("menu")}
        >
          <Icon name="menu" size={20} />
        </button>
        <div className="rh-stack">
          <div className="rh-place rh-lit">
            <b>{placeTitle}</b>
            <small>{placeNote}</small>
          </div>
          {viewMode === "walk" && activeQuest && objective && !combatSnap?.match?.active && (
            <div className="rh-objective rh-lit" aria-label="Current errand">
              <small>
                Errand · {activeQuest.reward} {coin}
              </small>
              <b>{activeQuest.title}</b>
              <span>
                {objective.text}
                {objective.need ? ` (${objective.have ?? 0}/${objective.need})` : ""}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Top centre: the city at a glance from above; arrivals and the sight legend on foot */}
      {viewMode === "aerial" && chips.length > 0 && (
        <ul
          className="rh-figures"
          data-guide-spot={activeSpotTarget === "figures" ? "on" : undefined}
          aria-label="The city at a glance"
        >
          {chips.map((c) => (
            <li key={c.id}>
              <button type="button" className="rh-chip" title={c.title} onClick={() => setPanel(c.panel)}>
                <Icon name={c.icon} size={16} />
                <b>{c.value}</b>
                <span>{c.label}</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="rh-chip"
              title={year < -625 ? `Your barter pouch: ${purse} ${coin}` : `Your purse: ${purse} ${coin}`}
              onClick={() => setPanel("inventory")}
            >
              <Icon name="coins" size={16} />
              <b>{purse}</b>
              <span>{coinShortName(year)}</span>
            </button>
          </li>
        </ul>
      )}
      {activeEvent && (
        <EventDirectorBar
          snapshot={activeEvent}
          view={view}
          coinLabel={coin}
          hiddenForOverlay={Boolean(
            (viewMode === "walk" && (sight || encounter || combatSnap?.match?.active)) ||
              onboardingStep === "welcome" ||
              onboardingStep === "launch"
          )}
          onSwitchView={(mode) => api.setEventView(mode === "eyes" ? "foot" : mode)}
          onTogglePlay={() => api.setEventPlaying(!activeEvent.playing)}
          onJumpAct={(actIdx) => api.jumpEventAct(actIdx)}
          onRestart={() => api.restartEvent()}
          onOpenEvents={() => setPanel("events")}
          onStopEvent={() => api.stopHistoricalEvent()}
          onWatchVignette={(vid) => api.watchEventVignette(vid)}
          onStartNextEvent={(nextId) => api.startHistoricalEvent(nextId, view)}
          onTriggerCombat={(() => {
            const ev = getHistoricalEvent(activeEvent.eventId);
            if (!ev?.combatHook) return undefined;
            const hook = ev.combatHook;
            return () =>
              api.startArenaBattle({
                kind: hook.kind,
                opponentArchetype: hook.opponentArchetype,
                jumpToColosseum: hook.jumpToColosseum,
              });
          })()}
          onTalkNotable={(notableId) => {
            const ok = api.talkToNotable(notableId);
            if (!ok) say("Step closer or open the People panel to meet them.");
          }}
        />
      )}
      {activeEvent &&
        eventSpeechBubbles &&
        eventSpeechBubbles.length > 0 &&
        !talkOpen &&
        !encounter &&
        !sight &&
        !combatSnap?.match?.active &&
        onboardingStep === null && (
          <div className="rh-evspeech-layer" aria-hidden="true">
            {eventSpeechBubbles.map((b) => (
              <div
                key={b.id}
                className="rh-evspeech"
                style={{ left: `${b.screenX}px`, top: `${b.screenY}px` }}
              >
                <div className="rh-evspeech-head">
                  <b>{b.speaker}</b>
                  <span>{b.role}</span>
                </div>
                <p className="rh-evspeech-text">&ldquo;{b.text}&rdquo;</p>
              </div>
            ))}
          </div>
        )}
      {viewMode === "walk" && (sight || (found && !combatSnap?.match?.active)) && (
        <div className="rh-tc">
          {sight && (
            <div className="rh-sightbar" aria-hidden="true">
              <b>Sight</b>
              <span className="is-person">People</span>
              <span className="is-door">Shops</span>
              <span className="is-site">Monuments</span>
              <span className="is-goal">Your errand</span>
            </div>
          )}
          {found && !sight && !combatSnap?.match?.active && !activeEvent && (
            <div className="rh-found" role="status" aria-live="polite">
              <small>Arrived</small>
              <b>{found.name}</b>
              <span>{found.note}</span>
            </div>
          )}
        </div>
      )}

      {/* Top right: the year (opens the time control) and the clock */}
      <div
        className="rh-tr"
        data-guide-spot={activeSpotTarget === "clock" ? "on" : undefined}
      >
        <div className="rh-when rh-lit">
          <button
            type="button"
            className="rh-when-year"
            onClick={onOpenTimeMachine}
            title={`${auc ? `A·V·C ${toRoman(auc)} · ` : ""}${eraName}. Open the time control (T)`}
          >
            {formatYear(year)}
          </button>
          <button
            type="button"
            className="rh-when-hour"
            onClick={() => setPanel("settings")}
            title={
              clockMode === "live"
                ? `Shared live clock${visitors > 1 ? `, ${visitors} visitors in the city` : ""}. Click for time of day and clock speed.`
                : "Your own time of day. Click for time of day and clock speed."
            }
          >
            <Icon name={night ? "moon" : "sun"} size={14} />
            {formatClock(hour)} · {romanHour(hour, year, status?.living?.calendar)}
          </button>
        </div>
        <div className="rh-speed" role="group" aria-label="Clock">
          <button
            type="button"
            className="rh-btn rh-btn--small rh-live-btn"
            aria-pressed={clockMode === "live" && !paused}
            onClick={onLiveClock}
            title="Follow the shared live clock all visitors see"
          >
            <i className="rh-live-dot" aria-hidden="true" />
            Live{visitors > 1 ? ` · ${visitors}` : ""}
          </button>
          <button
            type="button"
            className="rh-btn rh-btn--small"
            aria-pressed={paused}
            onClick={() => onPaused(!paused)}
            title={paused ? "Resume" : "Pause"}
          >
            <Icon name={paused ? "play" : "pause"} size={14} />
          </button>
          {[1, 6, 24].map((s) => (
            <button
              key={s}
              type="button"
              className="rh-btn rh-btn--small"
              aria-pressed={clockMode === "local" && !paused && timeScale === s}
              onClick={() => onTimeScale(s)}
              title={`Your own clock at ${s}×`}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      {/* The sidebar: one surface on the left, opened from the dock, the wheel or a key */}
      {panel && (
        <section className="rh-panel" role="dialog" aria-label={PANEL_TITLES[panel]} data-panel-id={panel}>
          <header className="rh-panel-head">
            {(panel === "economy" || panel === "resources") && (
              <button type="button" className="rh-panel-back" onClick={() => setPanel("status")} aria-label="Back to City">
                <Icon name="back" size={15} />
              </button>
            )}
            <h2 className="rh-title">{PANEL_TITLES[panel]}</h2>
            <button
              type="button"
              className="rh-panel-x"
              onClick={() => setPanel(null)}
              aria-label={`Close ${PANEL_TITLES[panel]}`}
            >
              <Icon name="close" size={16} />
            </button>
          </header>
          <div className="rh-panel-body" key={panel}>
            {panelBody()}
          </div>
        </section>
      )}

      {/* Bottom left: the plan */}
      <div
        className="rh-bl"
        data-guide-spot={activeSpotTarget === "views" ? "on" : undefined}
      >
        <div className="rh-tondo">
          <MiniMap
            api={api}
            theme={theme}
            year={year}
            eraId={eraId}
            size={132}
            span={viewMode === "walk" ? 520 : 7200}
            follow={viewMode === "walk" ? "player" : "city"}
            waypoint={waypoint}
            round
            label="Plan of Rome. Click to move the camera, double-click to go down and walk there."
            onPick={
              viewMode === "aerial"
                ? (x, z) => api.flyTo({ x, z, distance: 420, pitch: -42, heading: 24 })
                : undefined
            }
            onDrop={viewMode === "aerial" ? (x, z) => api.exploreAt({ x, z }) : undefined}
          />
        </div>
        {/* How you see the city: the same two stops, in the same place, in both views */}
        <div className="rh-views" role="radiogroup" aria-label="View">
          {VIEWS.map((v) => {
            const on = view === v.id;
            const key = on ? null : "Tab";
            return (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={on}
                className="rh-view"
                title={v.title}
                onClick={() => api.setView(v.id)}
              >
                <Icon name={v.icon} size={15} />
                <span>{v.label}</span>
                {key && <kbd>{key}</kbd>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom centre: one bar. On foot the Minecraft off-hand + nine weapon/satchel slots; from above the dock */}
      {viewMode === "walk" ? (
        <>
          <CombatHudOverlay
            api={api}
            combat={combatSnap}
            equipment={equipment}
            activeWeaponId={activeWeaponId}
            activeItemLabel={
              activeWeaponId
                ? WEAPON_BY_ID[activeWeaponId].name
                : shownInventory.find((it) => it.id === activeHotbarId)?.name ?? null
            }
            onLeaveArena={() => {
              api.leaveArenaBattle();
              say("Left the arena.");
            }}
            onOpenArena={() => togglePanel("arena")}
            onOpenEquipment={() => togglePanel("inventory")}
          />
          <div className="rh-hot-bar-wrap">
            {(() => {
              const off = equipment.offHand ? OFFHAND_BY_ID[equipment.offHand] : null;
              return (
                <button
                  type="button"
                  className={off ? "rh-offhand-dock" : "rh-offhand-dock is-empty"}
                  title={off ? `Off-Hand: ${off.name} (Click to change)` : "Off-Hand empty (Click to equip shield/net)"}
                  onClick={() => togglePanel("inventory")}
                >
                  {off ? (
                    <ItemIcon itemId={off.id} year={year} fallbackIcon={off.icon} size={38} showRarityGlow />
                  ) : (
                    <Icon name="shield" size={24} />
                  )}
                  <small>OFF</small>
                </button>
              );
            })()}
            <ul className="rh-hot" aria-label="Weapons and satchel, slots 1 to 9">
              {Array.from({ length: 9 }, (_, i) => {
                const id = hotbar[i] ?? null;
                const weapon = id && isWeaponId(id) ? WEAPON_BY_ID[id] : null;
                const sat = !weapon && id ? shownInventory.find((it) => it.id === id) ?? null : null;
                const iconName: IconName | null = weapon ? weapon.icon : sat ? sat.icon : null;
                const label = weapon ? weapon.name : sat ? sat.name : null;
                const note = weapon ? weapon.note : sat ? sat.note : undefined;
                const qty = sat && sat.qty > 1 ? sat.qty : null;
                const isConsumable = Boolean(sat && ROMAN_ITEM_BY_ID[sat.id]?.consumable);
                return (
                  <li key={i}>
                    <button
                      type="button"
                      className={iconName ? "rh-hot-slot" : "rh-hot-slot is-empty"}
                      aria-pressed={slot === i}
                      aria-label={label ? `Slot ${i + 1}: ${label}` : `Slot ${i + 1}: empty`}
                      title={label ? `${label}: ${note ?? ""}` : `Slot ${i + 1} (empty)`}
                      onClick={() => {
                        if (slot === i && sat && isConsumable) {
                          handleConsumeItem(sat.id);
                        } else if (slot === i && label) {
                          setPanel("inventory");
                        } else {
                          setSlot(i);
                        }
                      }}
                    >
                      <kbd>{i + 1}</kbd>
                      {id && iconName && (
                        <ItemIcon
                          itemId={id}
                          name={label ?? undefined}
                          year={year}
                          fallbackIcon={iconName}
                          size={40}
                          showRarityGlow={Boolean(weapon)}
                        />
                      )}
                      {qty !== null && <span>{qty}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      ) : (
        <nav
          className="rh-dock"
          data-guide-spot={activeSpotTarget === "dock" ? "on" : undefined}
          aria-label="World panels and views"
        >
          {DOCK.filter((d) => !d.inCity).map((d) => (
            <React.Fragment key={d.id}>
              {d.id === "quests" && <span className="rh-dock-sep" aria-hidden="true" />}
              <button
                type="button"
                className="rh-medal"
                aria-pressed={panel === d.id}
                aria-label={PANEL_TITLES[d.id]}
                onClick={() => togglePanel(d.id)}
              >
                <span>
                  <Icon name={d.icon} size={21} />
                </span>
                <i>
                  {d.label} <kbd>{d.key}</kbd>
                </i>
              </button>
            </React.Fragment>
          ))}
          <button
            type="button"
            className={`rh-medal${activeEvent ? " is-event-live" : ""}`}
            aria-pressed={panel === "events"}
            aria-label="Famous days"
            onClick={() => togglePanel("events")}
          >
            <span>
              <Icon name="flame" size={21} />
            </span>
            <i>
              Famous days <kbd>C</kbd>
            </i>
          </button>
          <span className="rh-dock-sep" aria-hidden="true" />
          <button
            type="button"
            className="rh-medal"
            aria-label="Time control: watch the city grow and change"
            onClick={onOpenTimeMachine}
          >
            <span>
              <Icon name="hourglass" size={21} />
            </span>
            <i>
              Time <kbd>T</kbd>
            </i>
          </button>
        </nav>
      )}

      {/* Little bottom character guide (Aurelia) & interactive onboarding walkthrough */}
      {!talkOpen && (
        <GuideCompanion
          ready={ready}
          viewMode={viewMode}
          view={view}
          year={year}
          placeTitle={placeTitle}
          onboardingStep={onboardingStep}
          companionOpen={companionOpen}
          reactiveLine={reactiveLine}
          activeEvent={activeEvent}
          completedEventCount={completedEvents.size}
          onSetOnboardingStep={(step) => {
            setCompanionOpen(false);
            setPanel(null);
            setOnboardingStep(step);
          }}
          onFinishOnboarding={finishOnboarding}
          onToggleCompanion={() => setCompanionOpen((open) => !open)}
          onDismissReactive={() => setReactiveLine(null)}
          onStartEvent={(eventId, mode) => {
            finishOnboarding();
            setCompanionOpen(false);
            api.startHistoricalEvent(eventId, mode);
          }}
          onOpenEventsPanel={() => {
            setCompanionOpen(false);
            setPanel("events");
          }}
          onSwitchView={(mode) => {
            const m = mode === "eyes" ? "foot" : mode;
            if (activeEvent) api.setEventView(m);
            else api.setView(m);
          }}
          onOpenTimeMachine={onOpenTimeMachine}
          onGuideTalk={() => {
            setCompanionOpen(false);
            props.onGuideTalk();
          }}
        />
      )}

      {/* Bottom right: the key that matters now, the rest behind "?" */}
      <div className="rh-br rh-keys rh-lit">
        {hints.more.length > 0 && (
          <div className="rh-keys-more" role="note" aria-label="More keys">
            {hints.more.map(([key, label]) => (
              <span key={key}>
                {label} <kbd>{key}</kbd>
              </span>
            ))}
          </div>
        )}
        {hints.now.map(([key, label]) => (
          <span key={key}>
            {label} <kbd>{key}</kbd>
          </span>
        ))}
        {hints.more.length > 0 && (
          <button type="button" className="rh-keys-q" aria-label="Show all keys" title="All keys">
            ?
          </button>
        )}
      </div>

      {viewMode === "walk" && (
        <>
          {/* Beside the person: who they are, then what they say and what you can answer */}
          <div className="rh-talk" ref={talkAnchorRef}>
            {prompt && !encounter && !talkOpen && !(combatSnap?.match?.active && combatSnap.match.kind !== "street") && (
              <div className="rh-nameplate rh-lit" role="status">
                <b>{prompt.name}</b>
                <small>
                  {prompt.sub}
                  {prompt.rememberedCount
                    ? ` · remembers you (${prompt.rememberedCount} ${prompt.rememberedCount === 1 ? "msg" : "msgs"})`
                    : ""}
                </small>
                <span className="rh-keys">
                  <span>
                    <kbd>E</kbd>{" "}
                    {prompt.kind === "cache"
                      ? "Take gear"
                      : prompt.rememberedCount
                        ? "Talk again"
                        : "Talk"}
                  </span>
                </span>
              </div>
            )}
            {encounter && (
              <aside className="rh-parley" role="dialog" aria-label={`Meeting ${encounter.name}`}>
                <div className="rh-nameplate rh-lit">
                  <b>{encounter.name}</b>
                  <small>{encounter.sub}</small>
                </div>
                <p className={encounter.spoken ? "rh-say rh-lit is-spoken" : "rh-say rh-lit"} aria-live="polite">
                  {encounter.spoken ? `\u201c${encounter.said}\u201d` : encounter.said}
                  {encounter.memoryNote && encounter.asked.length === 0 && <small>{encounter.memoryNote}</small>}
                </p>
                <ol className="rh-replies">
                  {encounter.replies.map((r, i) => (
                    <li key={r.id}>
                      <button
                        type="button"
                        className={`${i === encounter.pick ? "is-on" : ""}${encounter.asked.includes(r.id) ? " is-asked" : ""}`}
                        onClick={() => answerReply(i)}
                        onPointerEnter={() => setEncounter((cur) => (cur && cur.pick !== i ? { ...cur, pick: i } : cur))}
                      >
                        <Icon name={r.icon} size={16} />
                        <span>{r.act ? r.text : `\u201c${r.text}\u201d`}</span>
                        <small>{r.note ?? ""}</small>
                        <kbd>{i + 1}</kbd>
                      </button>
                    </li>
                  ))}
                </ol>
              </aside>
            )}
          </div>

          {wheel && (
            <>
              <div className="rh-wheel-veil" onClick={closeWheel} />
              <div className="rh-wheel" role="menu" aria-label="Wheel">
                <span className="rh-wheel-rim" aria-hidden="true" />
                {WHEEL.map((w, i) => (
                  <button
                    key={w.id}
                    type="button"
                    role="menuitem"
                    className={`${i === wheelIndex ? "is-on" : ""}${i === 0 || i === 1 || i === 7 ? " is-up" : ""}`}
                    style={{ "--a": `${i * 45}deg` } as React.CSSProperties}
                    onClick={() => runWheel(i)}
                  >
                    <Icon name={w.icon} size={24} />
                    <i>{w.label}</i>
                  </button>
                ))}
                <div className="rh-wheel-hub">
                  <b>{wheelIndex !== null ? WHEEL[wheelIndex].label : "Wheel"}</b>
                  <span>{wheelIndex !== null ? WHEEL[wheelIndex].note : "Move to choose"}</span>
                  <kbd>{wheelIndex !== null ? "Release Q" : "Q"}</kbd>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {toast && (
        <div className="rh-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default React.memo(RomeHud);
