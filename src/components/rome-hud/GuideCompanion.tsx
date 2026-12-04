"use client";

// Little bottom-screen Roman character (Aurelia Severa) + interactive gameplay onboarding guide.
// On first arrival above living Rome, Aurelia introduces the breathing city (rising smoke, walking
// citizens), spotlights every corner of the HUD step-by-step, and lets you leap straight into a
// playable historical date & event in First Person or Watch from Above. Afterwards she stays
// tucked warmly at the bottom as a reactive clickable companion.
import React, { useMemo, useState } from "react";
import { AureliaMiniFigure, type AureliaMood } from "./AureliaMiniFigure";
import {
  DEFAULT_OPENING_EVENT_ID,
  getHistoricalEvent,
  HISTORICAL_EVENTS,
} from "./historicalEvents";
import type { HistoricalEventSnapshot } from "./historicalEventStage";
import type { HudView, ViewMode } from "./hudTypes";
import { Icon } from "./icons";

export type OnboardingStepId =
  | "welcome"
  | "world"
  | "clock"
  | "views"
  | "dock"
  | "launch";

export type GuideTargetZone = "place" | "figures" | "clock" | "views" | "dock" | null;

interface OnboardingStep {
  id: OnboardingStepId;
  kicker: string;
  title: string;
  text: string;
  mood: AureliaMood;
  target: GuideTargetZone;
}

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "welcome",
    kicker: "13 March, 44 BC · Forum Romanum",
    title: "Two Days Before the Ides — Look Down!",
    text: "Salve, traveler! I'm Aurelia, a baker from the Subura. Look below into the sunlit Forum: oven smoke is rising, Romans crowd the Via Sacra, and five live dramas are unfolding right now—Caesar & his lictors, Brutus's whispered pact, Spurinna at Vesta's flame, and Cicero by the Rostra. Ready for a quick 20-second guide, or want to step straight onto the flagstones?",
    mood: "welcome",
    target: null,
  },
  {
    id: "world",
    kicker: "Guide 1 of 4 · Living City",
    title: "Every citizen, shop & brick is real",
    text: "Up top is Rome's live pulse—population, standing monuments, grain, aqueducts, and your purse. Click any passerby or house below to inspect their family tree, follow their whole day, or slice open every floor inside.",
    mood: "point",
    target: "figures",
  },
  {
    id: "clock",
    kicker: "Guide 2 of 4 · 2,400 Years",
    title: "The clock & Time Machine",
    text: "Top-right shows the year and Roman hour. Click the year—or press T—to open the Time Machine and watch Rome evolve from Iron Age Palatine huts to Imperial marble and medieval towers.",
    mood: "point",
    target: "clock",
  },
  {
    id: "views",
    kicker: "Guide 3 of 4 · Two Ways to Play",
    title: "Float above, or step straight in",
    text: "Bottom-left holds your plan of Rome and your three eyes: Above, On Foot, and First Person. Double-click any street—or press V—to step down onto the stones, and press E to talk with anyone you meet.",
    mood: "point",
    target: "views",
  },
  {
    id: "dock",
    kicker: "Guide 4 of 4 · Events & Action",
    title: "Events, Errands, Armory & Colosseum",
    text: "Along the bottom bar you can open the Map, take street Errands, equip Roman armor, fight in the Colosseum—or open Events (C) to watch ten turning points of history unfold live in 3D!",
    mood: "proud",
    target: "dock",
  },
  {
    id: "launch",
    kicker: "Step Into History",
    title: "Pick a date & jump into Rome",
    text: "Choose a historical moment below and leap straight into the crowd in First Person—or watch the banners, fires, and armies sweep across the city from above!",
    mood: "welcome",
    target: null,
  },
];

const FEATURED_EVENT_IDS = [
  "eve-of-ides-44bc",
  "ides-of-march-44bc",
  "constantine-triumph-312",
  "great-fire-64",
  "colosseum-opening-80",
  "alaric-sack-410",
] as const;

export function GuideCompanion({
  ready,
  viewMode,
  view,
  year,
  placeTitle,
  onboardingStep,
  companionOpen,
  reactiveLine,
  activeEvent,
  completedEventCount,
  onSetOnboardingStep,
  onFinishOnboarding,
  onToggleCompanion,
  onDismissReactive,
  onStartEvent,
  onOpenEventsPanel,
  onSwitchView,
  onOpenTimeMachine,
  onGuideTalk,
}: {
  ready: boolean;
  viewMode: ViewMode;
  view: HudView;
  year: number;
  placeTitle: string;
  onboardingStep: OnboardingStepId | null;
  companionOpen: boolean;
  reactiveLine: { text: string; mood: AureliaMood } | null;
  activeEvent: HistoricalEventSnapshot | null;
  completedEventCount: number;
  onSetOnboardingStep: (step: OnboardingStepId | null) => void;
  onFinishOnboarding: () => void;
  onToggleCompanion: () => void;
  onDismissReactive: () => void;
  onStartEvent: (eventId: string, mode: "eyes" | "above" | "foot") => void;
  onOpenEventsPanel: () => void;
  onSwitchView: (mode: HudView) => void;
  onOpenTimeMachine: () => void;
  onGuideTalk: () => void;
}) {
  const [launchPerspective, setLaunchPerspective] = useState<"eyes" | "above">("eyes");

  const currentStep = useMemo(
    () => (onboardingStep ? ONBOARDING_STEPS.find((s) => s.id === onboardingStep) ?? null : null),
    [onboardingStep]
  );
  const currentStepIndex = currentStep
    ? ONBOARDING_STEPS.findIndex((s) => s.id === currentStep.id)
    : -1;

  const liveEventDef = activeEvent ? getHistoricalEvent(activeEvent.eventId) : null;

  const featuredEvents = useMemo(
    () =>
      FEATURED_EVENT_IDS.map((id) => getHistoricalEvent(id)).filter(
        (ev): ev is NonNullable<typeof ev> => ev !== null
      ),
    []
  );

  // Determine Aurelia's live mood & speaking state
  const mood: AureliaMood = currentStep
    ? currentStep.mood
    : reactiveLine
      ? reactiveLine.mood
      : companionOpen
        ? liveEventDef?.category === "disaster" || liveEventDef?.category === "siege"
          ? "drama"
          : "welcome"
        : liveEventDef?.category === "disaster" || liveEventDef?.category === "siege"
          ? "drama"
          : "idle";

  const speaking = Boolean(currentStep || companionOpen || reactiveLine);

  const contextualTip = useMemo(() => {
    if (liveEventDef && activeEvent) {
      const act = liveEventDef.acts[activeEvent.actIndex] ?? liveEventDef.acts[0];
      return {
        kicker: `${liveEventDef.dateLabel} · Act ${activeEvent.actIndex + 1}/3`,
        title: liveEventDef.title,
        body: `${act.aureliaLine} ${liveEventDef.aureliaTip}`,
      };
    }
    if (viewMode === "walk") {
      return {
        kicker: view === "eyes" ? "First Person · Street Guide" : "On Foot · Street Guide",
        title: placeTitle || "On the Streets of Rome",
        body: "Walk with WASD, hold Shift to sprint, hold F to reveal nearby shops and monuments, press E to speak with citizens, or press Q for the quick wheel. Want to witness a live historical event right here?",
      };
    }
    return {
      kicker: `Aerial Guide · ${year < 0 ? `${Math.abs(Math.round(year))} BC` : `AD ${Math.round(year)}`}`,
      title: placeTitle || "Above the Seven Hills",
      body: "Drag to pan, scroll to zoom straight down onto the streets, or double-click any plaza to land there. Open Events (C) to watch 10 historical moments unfold live from above or in First Person!",
    };
  }, [liveEventDef, activeEvent, viewMode, view, placeTitle, year]);

  if (!ready) return null;

  return (
    <div
      className={`rh-guide-shell${currentStep ? " is-onboarding" : ""}${companionOpen ? " is-open" : ""}`}
      data-mode={viewMode}
    >
      {/* Active Onboarding Speech Card (centered cleanly above the bottom dock) */}
      {currentStep && (
        <aside
          className="rh-guide-card rh-frame"
          role="dialog"
          aria-label="Aurelia's guide to Rome"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="rh-guide-card-avatar">
            <AureliaMiniFigure mood={mood} speaking size={76} />
            <span className="rh-guide-nametag">Aurelia</span>
          </div>

          <div className="rh-guide-card-main">
            <div className="rh-guide-card-head">
              <div>
                <small className="rh-guide-kicker">{currentStep.kicker}</small>
                <h2 className="rh-guide-title">{currentStep.title}</h2>
              </div>
              <button
                type="button"
                className="rh-guide-skip"
                onClick={onFinishOnboarding}
                title="Dismiss guide (you can click Aurelia at the bottom anytime)"
              >
                Skip <Icon name="close" size={14} />
              </button>
            </div>

            <p className="rh-guide-copy">{currentStep.text}</p>

            {/* Step 0 (Welcome): Immediate entry into history OR 4-step interactive walkthrough */}
            {currentStep.id === "welcome" && (
              <>
                <div className="rh-guide-actions">
                  <button
                    type="button"
                    className="rh-btn rh-btn--primary"
                    onClick={() => {
                      onFinishOnboarding();
                      onStartEvent(DEFAULT_OPENING_EVENT_ID, "eyes");
                    }}
                  >
                    <Icon name="eye" size={16} />
                    Step Into the Forum · 13 March, 44 BC
                  </button>
                  <button
                    type="button"
                    className="rh-btn"
                    onClick={() => onSetOnboardingStep("world")}
                  >
                    <Icon name="compass" size={15} />
                    Show Me What Everything Is
                  </button>
                </div>

                <div className="rh-guide-quickdates" aria-label="Quick jump to historical events">
                  <span>Or leap directly to:</span>
                  {featuredEvents.slice(1, 5).map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className="rh-guide-datepill"
                      onClick={() => {
                        onFinishOnboarding();
                        onStartEvent(ev.id, "eyes");
                      }}
                    >
                      <b>{ev.dateLabel.split(",")[1]?.trim() ?? ev.dateLabel}</b>
                      <i>{ev.shortTitle}</i>
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Walkthrough Steps 1..4 */}
            {currentStepIndex >= 1 && currentStepIndex <= 4 && (
              <div className="rh-guide-navrow">
                <div className="rh-guide-dots" aria-hidden="true">
                  {[1, 2, 3, 4].map((idx) => (
                    <span
                      key={idx}
                      className={`rh-guide-dot${currentStepIndex === idx ? " is-now" : currentStepIndex > idx ? " is-done" : ""}`}
                    />
                  ))}
                </div>
                <div className="rh-guide-actions">
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    onClick={() =>
                      onSetOnboardingStep(ONBOARDING_STEPS[currentStepIndex - 1].id)
                    }
                  >
                    <Icon name="back" size={14} />
                    Back
                  </button>
                  <button
                    type="button"
                    className="rh-btn rh-btn--small rh-btn--primary"
                    onClick={() =>
                      onSetOnboardingStep(ONBOARDING_STEPS[currentStepIndex + 1].id)
                    }
                  >
                    {currentStepIndex === 4 ? "Pick a Historical Moment" : "Next"}
                    <Icon name="chevron" size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* Step 5 (Launch): Pick your first historical date & perspective! */}
            {currentStep.id === "launch" && (
              <div className="rh-guide-launch">
                <div className="rh-guide-persp" role="radiogroup" aria-label="Entry perspective">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={launchPerspective === "eyes"}
                    className="rh-btn rh-btn--small"
                    onClick={() => setLaunchPerspective("eyes")}
                  >
                    <Icon name="eye" size={14} />
                    Play First Person
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={launchPerspective === "above"}
                    className="rh-btn rh-btn--small"
                    onClick={() => setLaunchPerspective("above")}
                  >
                    <Icon name="eagle" size={14} />
                    Watch from Above
                  </button>
                </div>

                <div className="rh-guide-eventgrid">
                  {featuredEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className="rh-guide-eventcard"
                      onClick={() => {
                        onFinishOnboarding();
                        onStartEvent(ev.id, launchPerspective);
                      }}
                    >
                      <small>{ev.dateLabel}</small>
                      <b>{ev.shortTitle}</b>
                    </button>
                  ))}
                </div>

                <div className="rh-guide-navrow">
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    onClick={() => {
                      onFinishOnboarding();
                      onOpenEventsPanel();
                    }}
                  >
                    <Icon name="flame" size={14} />
                    Browse All {HISTORICAL_EVENTS.length} Events
                  </button>
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    onClick={onFinishOnboarding}
                  >
                    Explore Freely
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Reactive 1-line commentary whisper when a new Act begins or objective completes */}
      {!currentStep && !companionOpen && reactiveLine && (
        <div
          className="rh-guide-whisper rh-frame"
          role="status"
          aria-live="polite"
          onClick={onToggleCompanion}
        >
          <span className="rh-guide-whisper-who">Aurelia</span>
          <p>{reactiveLine.text}</p>
          <button
            type="button"
            className="rh-guide-whisper-x"
            onClick={(e) => {
              e.stopPropagation();
              onDismissReactive();
            }}
            aria-label="Dismiss tip"
          >
            <Icon name="close" size={12} />
          </button>
        </div>
      )}

      {/* Expanded Contextual Companion Bubble (when user clicks little Aurelia at the bottom or presses G) */}
      {!currentStep && companionOpen && (
        <aside
          className="rh-guide-popover rh-frame"
          role="dialog"
          aria-label="Aurelia's guide menu"
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => e.stopPropagation()}
          onWheel={(e) => e.stopPropagation()}
        >
          <div className="rh-guide-card-head">
            <div>
              <small className="rh-guide-kicker">{contextualTip.kicker}</small>
              <h3 className="rh-guide-title">{contextualTip.title}</h3>
            </div>
            <button
              type="button"
              className="rh-panel-x"
              onClick={onToggleCompanion}
              aria-label="Close Aurelia's guide"
            >
              <Icon name="close" size={15} />
            </button>
          </div>

          <p className="rh-guide-copy">{contextualTip.body}</p>

          <div className="rh-guide-pop-actions">
            <button
              type="button"
              className="rh-btn rh-btn--small rh-btn--primary"
              onClick={() => {
                onToggleCompanion();
                onOpenEventsPanel();
              }}
            >
              <Icon name="flame" size={14} />
              Historical Events ({completedEventCount}/{HISTORICAL_EVENTS.length})
            </button>

            {viewMode === "aerial" ? (
              <button
                type="button"
                className="rh-btn rh-btn--small"
                onClick={() => {
                  onToggleCompanion();
                  onSwitchView("eyes");
                }}
              >
                <Icon name="eye" size={14} />
                Drop into First Person
              </button>
            ) : (
              <button
                type="button"
                className="rh-btn rh-btn--small"
                onClick={() => {
                  onToggleCompanion();
                  onSwitchView("above");
                }}
              >
                <Icon name="eagle" size={14} />
                Rise Above City
              </button>
            )}

            <button
              type="button"
              className="rh-btn rh-btn--small"
              onClick={() => {
                onToggleCompanion();
                onSetOnboardingStep("world");
              }}
            >
              <Icon name="compass" size={14} />
              What&apos;s Everything?
            </button>

            <button
              type="button"
              className="rh-btn rh-btn--small"
              onClick={() => {
                onToggleCompanion();
                onOpenTimeMachine();
              }}
            >
              <Icon name="hourglass" size={14} />
              Time Machine
            </button>

            <button
              type="button"
              className="rh-btn rh-btn--small"
              onClick={() => {
                onToggleCompanion();
                onGuideTalk();
              }}
            >
              <Icon name="talk" size={14} />
              Chat with Aurelia
            </button>
          </div>
        </aside>
      )}

      {/* Persistent Animated Little Character perched right at the bottom! */}
      {!currentStep && (
        <button
          type="button"
          className={`rh-guide-mascot${companionOpen ? " is-active" : ""}${reactiveLine ? " has-news" : ""}`}
          onClick={onToggleCompanion}
          aria-expanded={companionOpen}
          aria-label="Meet Aurelia, your guide to Rome (G)"
          title="Ask Aurelia what's happening, replay the guide, or pick a historical event (G)"
        >
          <span className="rh-guide-mascot-fig">
            <AureliaMiniFigure mood={mood} speaking={speaking} size={52} />
          </span>
          <span className="rh-guide-mascot-tag">
            <b>Aurelia</b>
            <small>
              Guide <kbd>G</kbd>
            </small>
          </span>
        </button>
      )}
    </div>
  );
}
