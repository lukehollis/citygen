"use client";

// Little bottom-screen Roman character (Aurelia Severa) + interactive gameplay onboarding guide.
// On first arrival above living Rome, Aurelia introduces the breathing city (rising smoke, walking
// citizens), spotlights every corner of the HUD step-by-step, and lets you leap straight into a
// playable historical date & event, on foot or from above. Afterwards she stays
// tucked warmly at the bottom as a reactive clickable companion.
import React, { useMemo } from "react";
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
    kicker: "13 March, 44 BC · Rome",
    title: "Welcome to Rome!",
    text: "Salve! I'm Aurelia, a baker. Down there is the Forum, the heart of Rome. Julius Caesar is in town, and in two days something huge will happen. Want a quick tour, or jump right in?",
    mood: "welcome",
    target: null,
  },
  {
    id: "world",
    kicker: "Tour 1 of 4",
    title: "Everyone here is a real person",
    text: "Click anyone walking by to see who they are and where they are going. Click a house to look inside.",
    mood: "point",
    target: "figures",
  },
  {
    id: "clock",
    kicker: "Tour 2 of 4",
    title: "Travel through time",
    text: "The year is in the top right corner. Click it (or press T) to watch Rome grow from a few huts to a city of marble.",
    mood: "point",
    target: "clock",
  },
  {
    id: "views",
    kicker: "Tour 3 of 4",
    title: "Fly above, or walk the streets",
    text: "Next to the map, pick From above or On foot. Double-click any street to land there. On foot, press E to talk to people.",
    mood: "point",
    target: "views",
  },
  {
    id: "dock",
    kicker: "Tour 4 of 4",
    title: "Things to do",
    text: "The bar at the bottom opens your map, your bag, your gear and the arena. Press C to pick a famous day in Rome's history.",
    mood: "proud",
    target: "dock",
  },
  {
    id: "launch",
    kicker: "Your turn",
    title: "Pick a day to visit",
    text: "Choose a famous day below. You will land on foot right in the crowd.",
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
  onGuideTalk,
}: {
  ready: boolean;
  viewMode: ViewMode;
  view?: HudView;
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
  onStartEvent: (eventId: string, mode: "above" | "foot") => void;
  onOpenEventsPanel: () => void;
  onSwitchView?: (mode: HudView) => void;
  onOpenTimeMachine?: () => void;
  onGuideTalk: () => void;
}) {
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

  // Determine Aurelia's live mood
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

  const contextualTip = useMemo(() => {
    if (liveEventDef && activeEvent) {
      const act = liveEventDef.acts[activeEvent.actIndex] ?? liveEventDef.acts[0];
      return {
        kicker: liveEventDef.dateLabel,
        title: liveEventDef.title.split(":")[0],
        body: act.aureliaLine,
      };
    }
    if (viewMode === "walk") {
      return {
        kicker: "On foot",
        title: placeTitle || "On the streets of Rome",
        body: "Walk with W A S D. Press E to talk to someone near you. Hold F to see shops and monuments around you.",
      };
    }
    return {
      kicker: year < 0 ? `${Math.abs(Math.round(year))} BC` : `AD ${Math.round(year)}`,
      title: placeTitle || "Above the seven hills",
      body: "Drag to move, scroll to zoom. Double-click any street to walk there. Press C to watch a famous day in history.",
    };
  }, [liveEventDef, activeEvent, viewMode, placeTitle, year]);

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
            <AureliaMiniFigure mood={mood} size={84} framing="figure" />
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
                      onStartEvent(DEFAULT_OPENING_EVENT_ID, "foot");
                    }}
                  >
                    <Icon name="walk" size={16} />
                    Jump in
                  </button>
                  <button
                    type="button"
                    className="rh-btn"
                    onClick={() => onSetOnboardingStep("world")}
                  >
                    <Icon name="compass" size={15} />
                    Quick tour
                  </button>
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
                    {currentStepIndex === 4 ? "Pick a day" : "Next"}
                    <Icon name="chevron" size={14} />
                  </button>
                </div>
              </div>
            )}

            {/* Step 5 (Launch): Pick your first historical date & perspective! */}
            {currentStep.id === "launch" && (
              <div className="rh-guide-launch">
                <div className="rh-guide-eventgrid">
                  {featuredEvents.map((ev) => (
                    <button
                      key={ev.id}
                      type="button"
                      className="rh-guide-eventcard"
                      onClick={() => {
                        onFinishOnboarding();
                        onStartEvent(ev.id, "foot");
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
                    All {HISTORICAL_EVENTS.length} days
                  </button>
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    onClick={onFinishOnboarding}
                  >
                    Just explore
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
              Famous days ({completedEventCount}/{HISTORICAL_EVENTS.length})
            </button>

            <button
              type="button"
              className="rh-btn rh-btn--small"
              onClick={() => {
                onToggleCompanion();
                onSetOnboardingStep("world");
              }}
            >
              <Icon name="compass" size={14} />
              Tour again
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
              Talk to Aurelia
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
            <AureliaMiniFigure mood={mood} size={54} framing="bust" />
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
