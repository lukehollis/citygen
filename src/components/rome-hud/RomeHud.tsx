"use client";

// The Rome HUD: one structure, three skins (see hudThemes.ts and rome-hud.css). A Menu button, the
// world panels (status, economy, resources, map, people), the bird's-eye / street switch, the
// street-level game (errands, inventory, encounters) and the door to the time control.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { formatYear } from "@/worlds/cities/engine";
import {
  EconomyPanel,
  InventoryPanel,
  MapPanel,
  MenuPanel,
  PeoplePanel,
  QuestPanel,
  ResourcesPanel,
  SettingsPanel,
  StatusPanel,
  TourPanel,
} from "./HudPanels";
import type { HudPanelId, RomeHudProps } from "./hudTypes";
import { Icon, type IconName } from "./icons";
import MiniMap from "./MiniMap";
import {
  addCoins,
  addItem,
  currentObjective,
  generateQuests,
  removeItem,
  residentLine,
  startingInventory,
  stepQuest,
  type InventoryItem,
  type Quest,
  type QuestEvent,
  type QuestStep,
} from "./quests";
import {
  coinName,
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
  economy: "Economy",
  resources: "Resources",
  map: "Map",
  people: "People",
  quests: "Errands",
  inventory: "Inventory",
  tour: "Guided tour",
  settings: "Display and clock",
};

const DOCK: { id: HudPanelId; label: string; icon: IconName; key: string }[] = [
  { id: "status", label: "World", icon: "laurel", key: "1" },
  { id: "economy", label: "Economy", icon: "scales", key: "2" },
  { id: "resources", label: "Resources", icon: "amphora", key: "3" },
  { id: "map", label: "Map", icon: "map", key: "4" },
  { id: "people", label: "People", icon: "people", key: "5" },
  { id: "quests", label: "Errands", icon: "scroll", key: "Q" },
  { id: "inventory", label: "Inventory", icon: "satchel", key: "I" },
];

const COMPASS = [
  { label: "N", bearing: 0 },
  { label: "NE", bearing: 45 },
  { label: "E", bearing: 90 },
  { label: "SE", bearing: 135 },
  { label: "S", bearing: 180 },
  { label: "SW", bearing: 225 },
  { label: "W", bearing: 270 },
  { label: "NW", bearing: 315 },
];

type Prompt =
  | { kind: "agent"; index: number; name: string; sub: string }
  | { kind: "notable"; id: string; name: string; sub: string };

type Encounter =
  | { kind: "agent"; index: number; name: string; sub: string; lines: string[] }
  | { kind: "notable"; id: string; name: string; sub: string; lines: string[] };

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

const wrap180 = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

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
    talkOpen,
  } = props;

  const [panel, setPanel] = useState<HudPanelId | null>(null);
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

  const talkedRef = useRef<Set<number>>(new Set());
  const promptRef = useRef<Prompt | null>(null);
  const encounterRef = useRef<Encounter | null>(null);
  const questsRef = useRef<Quest[]>([]);
  const activeIdRef = useRef<string | null>(null);
  const plateRefs = useRef(new Map<string, HTMLButtonElement>());
  const waypointRef = useRef<HTMLDivElement | null>(null);
  const compassRefs = useRef(new Map<string, HTMLSpanElement>());
  const compassGoalRef = useRef<HTMLSpanElement | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    questsRef.current = quests;
    activeIdRef.current = activeQuestId;
    encounterRef.current = encounter;
  }, [quests, activeQuestId, encounter]);

  const say = useCallback((text: string) => {
    setToast(text);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4200);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    []
  );

  const togglePanel = useCallback((id: HudPanelId) => {
    setPanel((cur) => (cur === id ? null : id));
  }, []);

  // A conversation takes the side of the screen the panel uses; leaving the streets ends a meeting.
  const [seenTalkOpen, setSeenTalkOpen] = useState(talkOpen);
  if (talkOpen !== seenTalkOpen) {
    setSeenTalkOpen(talkOpen);
    if (talkOpen) setPanel(null);
  }
  const [seenViewMode, setSeenViewMode] = useState(viewMode);
  if (viewMode !== seenViewMode) {
    setSeenViewMode(viewMode);
    if (viewMode !== "walk") {
      setEncounter(null);
      setPrompt(null);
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
  const shownInventory = useMemo(
    () => inventory.map((i) => (i.id === "purse" ? { ...i, name: `Purse (${coin})` } : i)),
    [inventory, coin]
  );

  const activeQuest = quests.find((q) => q.id === activeQuestId && q.state === "active") ?? null;
  const objective = currentObjective(activeQuest);
  const goalX = objective?.x;
  const goalZ = objective?.z;
  const waypoint = goalX !== undefined && goalZ !== undefined ? { x: goalX, z: goalZ } : null;
  const waypointLive = useRef(waypoint);
  useEffect(() => {
    waypointLive.current = waypoint;
  });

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
        const keep = old.filter((q) => q.state === "active" && q.id === activeIdRef.current);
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
      let best = 6.5;
      for (const n of api.getNotables()) {
        const d = Math.hypot(n.x - walk.x, n.z - walk.z);
        if (d < best) {
          best = d;
          next = {
            kind: "notable",
            id: n.now.notable.id,
            name: n.now.name,
            sub: n.now.notable.title,
          };
        }
      }
      if (!next) {
        const idx = ctrl.crowd.nearestActive(walk.x, walk.z, 5);
        const info = idx >= 0 ? ctrl.crowd.agentInfo(idx) : null;
        if (info && info.active) {
          next = {
            kind: "agent",
            index: idx,
            name: (info.citizen?.name ?? `${info.role}`).split(",")[0],
            sub: info.citizen?.occupation ?? info.work?.occupation ?? info.role,
          };
        }
      }
      const prev = promptRef.current;
      const same =
        prev?.kind === next?.kind &&
        (prev?.kind === "agent" && next?.kind === "agent"
          ? prev.index === next.index
          : prev?.kind === "notable" && next?.kind === "notable"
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
      fireQuestEvent({ type: "position", x: walk.x, z: walk.z });
    }, 220);
    return () => window.clearInterval(timer);
  }, [api, ready, viewMode, fireQuestEvent]);

  const closeEncounter = useCallback(() => {
    setEncounter(null);
    api.setWalkEmote(null);
  }, [api]);

  const interact = useCallback(() => {
    if (encounterRef.current) {
      closeEncounter();
      return;
    }
    const p = promptRef.current;
    const ctrl = api.getController();
    if (!p || !ctrl) return;
    setPanel(null);
    api.setWalkEmote("wave");
    if (p.kind === "agent") {
      const info = ctrl.crowd.agentInfo(p.index);
      if (!info) return;
      const cit = info.citizen;
      setEncounter({
        kind: "agent",
        index: p.index,
        name: p.name,
        sub: p.sub,
        lines: residentLine({
          name: p.name,
          occupation: p.sub,
          activity: info.activityShown,
          worry: cit?.dailyWorry,
          food: cit?.typicalFood,
          gens: cit?.gensName,
          carrying: info.carrying,
        }),
      });
      fireQuestEvent({ type: "talk", agentIndex: p.index });
      talkedRef.current.add(p.index);
    } else {
      const staged = api.getNotables().find((n) => n.now.notable.id === p.id);
      if (!staged) return;
      const who = staged.now.notable;
      setEncounter({
        kind: "notable",
        id: p.id,
        name: staged.now.name,
        sub: `${who.title} · at ${staged.place}`,
        lines: [staged.now.status.text + ".", who.blurb, ...who.facts.slice(0, 2)],
      });
      fireQuestEvent({ type: "notable", id: p.id });
    }
  }, [api, closeEncounter, fireQuestEvent]);

  useEffect(() => {
    api.setInteractHandler(viewMode === "walk" ? interact : null);
    return () => api.setInteractHandler(null);
  }, [api, viewMode, interact]);

  // --- name plates, waypoint and compass: positioned every frame without re-rendering ----------------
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
      for (const n of api.getNotables()) {
        const el = plateRefs.current.get(n.now.notable.id);
        if (!el) continue;
        const p = api.project(n.x, n.y + 2.1, n.z);
        if (!p || !p.visible) {
          el.style.display = "none";
        } else {
          el.style.display = "";
          el.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
        }
      }
      const wp = waypointRef.current;
      const walk = api.getWalk();
      const ctrl = api.getController();
      const target = waypointLive.current;
      if (wp) {
        const p = target && ctrl ? api.project(target.x, ctrl.heightAt(target.x, target.z) + 3, target.z) : null;
        if (!p || !p.visible || !walk || !target) {
          wp.style.display = "none";
        } else {
          wp.style.display = "";
          wp.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
          const d = Math.hypot(target.x - walk.x, target.z - walk.z);
          const label = wp.lastElementChild;
          if (label) label.textContent = `${Math.round(d)} m`;
        }
      }
      if (walk) {
        for (const mark of COMPASS) {
          const el = compassRefs.current.get(mark.label);
          if (!el) continue;
          const delta = wrap180(mark.bearing - walk.bearing);
          el.style.display = Math.abs(delta) > 95 ? "none" : "";
          el.style.left = `${50 + (delta / 90) * 50}%`;
        }
        const goal = compassGoalRef.current;
        if (goal) {
          if (target) {
            const bearing = (Math.atan2(target.x - walk.x, -(target.z - walk.z)) * 180) / Math.PI;
            const delta = Math.max(-90, Math.min(90, wrap180(bearing - walk.bearing)));
            goal.style.display = "";
            goal.style.left = `${50 + (delta / 90) * 50}%`;
          } else {
            goal.style.display = "none";
          }
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [api, ready]);

  // --- keyboard ---------------------------------------------------------------------------------------
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        if (encounterRef.current) closeEncounter();
        else setPanel((cur) => (cur ? null : "menu"));
        return;
      }
      if (e.key === "Tab") {
        e.preventDefault();
        onViewMode(viewMode === "aerial" ? "walk" : "aerial");
        return;
      }
      const k = e.key.toLowerCase();
      const dock = DOCK.find((d) => d.key.toLowerCase() === k);
      if (dock) {
        togglePanel(dock.id);
        return;
      }
      if (k === "t") onOpenTimeMachine();
      else if (k === "m") togglePanel("menu");
      else if (k === "h") onHideHud();
      else if (k === " " && viewMode === "aerial") {
        e.preventDefault();
        onPaused(!paused);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeEncounter, onHideHud, onOpenTimeMachine, onPaused, onViewMode, paused, togglePanel, viewMode]);

  // --- pieces -----------------------------------------------------------------------------------------
  const chips: { id: string; icon: IconName; value: string; label: string; title: string; panel: HudPanelId }[] =
    status && economy && resources
      ? [
          {
            id: "pop",
            icon: "people",
            value: formatCount(roundPopulation(status.population)),
            label: "People",
            title: `About ${roundPopulation(status.population).toLocaleString()} people (the plan's estimate for ${status.yearLabel})`,
            panel: "status",
          },
          {
            id: "houses",
            icon: "house",
            value: formatCount(status.buildings),
            label: "Buildings",
            title: `${status.buildings.toLocaleString()} houses and shops standing`,
            panel: "status",
          },
          {
            id: "monuments",
            icon: "column",
            value: String(status.landmarks),
            label: "Monuments",
            title: `${status.landmarks} monuments standing, ${status.ruins} in ruin, ${status.rising} under construction`,
            panel: "status",
          },
          {
            id: "grain",
            icon: "grain",
            value: String(economy.goods.find((g) => g.id === "grain")?.places ?? 0),
            label: "Grain",
            title: "Bakeries and shops supplied with grain this year",
            panel: "resources",
          },
          {
            id: "water",
            icon: "water",
            value: String(resources.infrastructure.find((r) => r.id === "aqueduct")?.count ?? 0),
            label: "Aqueducts",
            title: "Aqueducts running into the city",
            panel: "resources",
          },
          {
            id: "wine",
            icon: "wine",
            value: String(economy.goods.find((g) => g.id === "wine")?.places ?? 0),
            label: "Wine",
            title: "Taverns and shops supplied with wine this year",
            panel: "economy",
          },
          {
            id: "works",
            icon: "stone",
            value: String(status.rising),
            label: "Works",
            title: "Monuments under construction",
            panel: "status",
          },
        ]
      : [];

  const auc = status?.auc ?? null;
  const night = hour < 5.5 || hour > 19;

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
          onHideHud={onHideHud}
          onClose={() => setPanel(null)}
          theme={theme}
          onTheme={props.onTheme}
        />
      );
    }
    if (panel === "settings") {
      return (
        <SettingsPanel
          theme={theme}
          onTheme={props.onTheme}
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
    if (panel === "inventory") return <InventoryPanel items={shownInventory} />;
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
            setActiveQuestId(id);
            api.setWalkEmote("inspect_tablet");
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
    if (panel === "status") {
      return (
        <StatusPanel
          status={status}
          api={api}
          onYear={props.onYear}
          minYear={props.minYear}
          maxYear={props.maxYear}
        />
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

  return (
    <div className="rh-root" data-mode={viewMode} data-panel={panel ?? undefined}>
      {/* Named figures in the world */}
      <div className="rh-plates" aria-label="Named figures in view">
        {plateIds.map((id) => {
          const staged = api.getNotables().find((n) => n.now.notable.id === id);
          if (!staged) return null;
          return (
            <button
              key={id}
              type="button"
              className="rh-plate"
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
              <Icon name="laurel" size={14} />
              <b>{staged.now.name}</b>
            </button>
          );
        })}
        <div ref={waypointRef} className="rh-waypoint" style={{ display: "none" }}>
          <Icon name="pin" size={22} />
          <span />
        </div>
      </div>

      <button
        type="button"
        className="rh-menu-btn rh-btn rh-btn--primary"
        aria-pressed={panel === "menu"}
        aria-haspopup="dialog"
        onClick={() => togglePanel("menu")}
      >
        <Icon name="menu" size={20} />
        <span>Menu</span>
      </button>

      <header className="rh-top rh-bar">
        <button
          type="button"
          className="rh-date"
          onClick={onOpenTimeMachine}
          title="Open the time control"
        >
          <span className="rh-date-year rh-title">{formatYear(year)}</span>
          <span className="rh-date-auc">{auc ? `A·V·C ${toRoman(auc)}` : "ante urbem conditam"}</span>
          <span className="rh-date-era" data-year={`${formatYear(year)} · `}>
            {status?.era.name ?? "Rome"}
          </span>
        </button>
        <ul className="rh-resources" aria-label="The city at a glance">
          {chips.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="rh-chip"
                title={c.title}
                onClick={() => setPanel(c.panel)}
              >
                <Icon name={c.icon} size={17} />
                <b>{c.value}</b>
                <span>{c.label}</span>
              </button>
            </li>
          ))}
          <li>
            <button
              type="button"
              className="rh-chip rh-chip--purse"
              title={`Your purse: ${purse} ${coin}`}
              onClick={() => setPanel("inventory")}
            >
              <Icon name="coins" size={17} />
              <b>{purse}</b>
              <span>{coin}</span>
            </button>
          </li>
        </ul>
        <div className="rh-clock">
          <button
            type="button"
            className="rh-chip rh-chip--clock"
            onClick={() => setPanel("settings")}
            title={
              clockMode === "live"
                ? `Shared live clock${visitors > 1 ? `, ${visitors} visitors in the city` : ""}. Click for time of day and clock speed.`
                : "Your own time of day. Click for time of day and clock speed."
            }
          >
            <Icon name={night ? "moon" : "sun"} size={17} />
            <b>{formatClock(hour)}</b>
            <span>{romanHour(hour)}</span>
          </button>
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
              <Icon name={paused ? "play" : "pause"} size={15} />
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
      </header>

      <div className="rh-console rh-bar">
        <nav className="rh-dock" aria-label="World panels and views">
          {DOCK.map((d) => (
            <button
              key={d.id}
              type="button"
              className="rh-dock-btn rh-btn"
              aria-pressed={panel === d.id}
              onClick={() => togglePanel(d.id)}
              title={`${PANEL_TITLES[d.id]} (${d.key})`}
            >
              <Icon name={d.icon} size={24} />
              <span>{d.label}</span>
              <kbd>{d.key}</kbd>
            </button>
          ))}
          <button
            type="button"
            className="rh-dock-btn rh-btn rh-dock-btn--view"
            aria-pressed={viewMode === "walk"}
            onClick={() => onViewMode(viewMode === "aerial" ? "walk" : "aerial")}
            title={
              viewMode === "aerial"
                ? "Walk the streets as a Roman (Tab)"
                : "Rise back to the bird's-eye view (Tab)"
            }
          >
            <Icon name={viewMode === "aerial" ? "walk" : "eagle"} size={24} />
            <span>{viewMode === "aerial" ? "Walk" : "Fly"}</span>
            <kbd>Tab</kbd>
          </button>
          <button
            type="button"
            className="rh-dock-btn rh-btn rh-dock-btn--time"
            onClick={onOpenTimeMachine}
            title="Time control: watch the city grow and change (T)"
          >
            <Icon name="hourglass" size={24} />
            <span>Time</span>
            <kbd>T</kbd>
          </button>
          <button
            type="button"
            className="rh-dock-btn rh-btn"
            aria-pressed={panel === "tour"}
            onClick={() => togglePanel("tour")}
            title="Guided tour"
          >
            <Icon name="flag" size={24} />
            <span>Tour</span>
          </button>
        </nav>

        <div className="rh-info rh-well">
          {viewMode === "walk" ? (
            <>
              <b className="rh-info-title">{placeName ? placeName[0].toUpperCase() + placeName.slice(1) : "On the streets of Rome"}</b>
              <span>
                {activeQuest
                  ? `${activeQuest.title}: ${objective?.text ?? ""}`
                  : "No errand in hand. Press Q to find one."}
              </span>
              <small className="rh-hint">
                WASD walk · Shift run · drag to look · scroll to zoom · V first person · E talk · Tab fly
              </small>
            </>
          ) : (
            <>
              <b className="rh-info-title">{props.selectionSummary?.title ?? status?.era.name ?? "Rome"}</b>
              <span>
                {props.selectionSummary?.subtitle ??
                  (status
                    ? `About ${roundPopulation(status.population).toLocaleString()} people · ${status.buildings.toLocaleString()} buildings · ${status.landmarks} monuments`
                    : "Raising the city…")}
              </span>
              <small className="rh-hint">
                Drag to move · right-drag to turn · scroll to zoom · click a building or a person
              </small>
            </>
          )}
        </div>

        <div className="rh-minimap rh-frame">
          <MiniMap
            api={api}
            theme={theme}
            year={year}
            eraId={eraId}
            size={132}
            span={viewMode === "walk" ? 520 : 7200}
            follow={viewMode === "walk" ? "player" : "city"}
            waypoint={waypoint}
            round={theme === "domus"}
            label="Plan of Rome. Click to move the camera."
            onPick={
              viewMode === "aerial"
                ? (x, z) => api.flyTo({ x, z, distance: 420, pitch: -42, heading: 24 })
                : undefined
            }
          />
        </div>
      </div>

      {panel && (
        <section
          className="rh-panel rh-frame"
          role="dialog"
          aria-label={PANEL_TITLES[panel]}
          data-panel-id={panel}
        >
          <header className="rh-panel-head">
            <h2 className="rh-title">{PANEL_TITLES[panel]}</h2>
            <button
              type="button"
              className="rh-btn rh-btn--small rh-panel-close"
              onClick={() => setPanel(null)}
              aria-label={`Close ${PANEL_TITLES[panel]}`}
            >
              <Icon name="close" size={16} />
            </button>
          </header>
          <div className="rh-panel-body">{panelBody()}</div>
        </section>
      )}

      {viewMode === "walk" && (
        <>
          <div className="rh-compass rh-well" aria-hidden="true">
            {COMPASS.map((mark) => (
              <span
                key={mark.label}
                className={mark.label.length === 1 ? "rh-compass-mark is-cardinal" : "rh-compass-mark"}
                ref={(el) => {
                  if (el) compassRefs.current.set(mark.label, el);
                  else compassRefs.current.delete(mark.label);
                }}
              >
                {mark.label}
              </span>
            ))}
            <span ref={compassGoalRef} className="rh-compass-goal" style={{ display: "none" }} />
          </div>

          {activeQuest && (
            <aside className="rh-tracker rh-frame" aria-label="Current errand">
              <b className="rh-title">{activeQuest.title}</b>
              <ol>
                {activeQuest.objectives.map((o) => (
                  <li key={o.id} className={o.done ? "is-done" : undefined}>
                    <Icon name={o.done ? "check" : "pin"} size={14} />
                    <span>
                      {o.text}
                      {o.need ? ` (${o.have ?? 0}/${o.need})` : ""}
                    </span>
                  </li>
                ))}
              </ol>
            </aside>
          )}

          <ul className="rh-hotbar" aria-label="Carried items">
            {shownInventory.slice(0, 6).map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  className="rh-slot rh-well"
                  title={`${it.name}: ${it.note}`}
                  onClick={() => setPanel("inventory")}
                >
                  <Icon name={it.icon} size={24} />
                  {it.qty > 1 && <span className="rh-slot-qty">{it.qty}</span>}
                </button>
              </li>
            ))}
          </ul>

          {prompt && !encounter && (
            <div className="rh-prompt rh-frame" role="status">
              <kbd>E</kbd>
              <span>
                Talk to <b>{prompt.name}</b>
                <small>{prompt.sub}</small>
              </span>
            </div>
          )}

          {encounter && (
            <aside className="rh-encounter rh-frame" role="dialog" aria-label={`Meeting ${encounter.name}`}>
              <header className="rh-panel-head">
                <h2 className="rh-title">{encounter.name}</h2>
                <button
                  type="button"
                  className="rh-btn rh-btn--small rh-panel-close"
                  onClick={closeEncounter}
                  aria-label="End the meeting"
                >
                  <Icon name="close" size={16} />
                </button>
              </header>
              <div className="rh-panel-body">
                <p className="rh-muted">{encounter.sub}</p>
                {encounter.lines.map((line) => (
                  <p key={line} className="rh-note">
                    {line}
                  </p>
                ))}
                <div className="rh-toolbar">
                  <button
                    type="button"
                    className="rh-btn rh-btn--small rh-btn--primary"
                    onClick={() => {
                      const ok =
                        encounter.kind === "agent"
                          ? api.talkToAgent(encounter.index)
                          : api.talkToNotable(encounter.id);
                      if (ok) closeEncounter();
                    }}
                  >
                    <Icon name="talk" size={15} />
                    <span>Converse</span>
                  </button>
                  <button type="button" className="rh-btn rh-btn--small" onClick={closeEncounter}>
                    Farewell <kbd>E</kbd>
                  </button>
                </div>
              </div>
            </aside>
          )}
        </>
      )}

      {toast && (
        <div className="rh-toast rh-frame" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default React.memo(RomeHud);
