"use client";

// Sleek top-center Live Historical Event Director Bar.
// Appears whenever a historical event is unfolding in 3D Rome, letting the player scrub/jump
// through all 3 live acts, switch seamlessly between Watch from Above / On Foot / First Person,
// track their street-level objective, or jump straight into event combat / notables.
import React from "react";
import {
  eventCategoryLabel,
  getHistoricalEvent,
} from "./historicalEvents";
import type { HistoricalEventSnapshot } from "./historicalEventStage";
import type { HudView } from "./hudTypes";
import { Icon } from "./icons";
import { formatDistance } from "./WorldMarks";

export function EventDirectorBar({
  snapshot,
  view,
  coinLabel,
  hiddenForOverlay,
  onSwitchView,
  onTogglePlay,
  onJumpAct,
  onRestart,
  onOpenEvents,
  onStopEvent,
  onWatchVignette,
  onStartNextEvent,
  onTriggerCombat,
  onTalkNotable,
}: {
  snapshot: HistoricalEventSnapshot;
  view: HudView;
  coinLabel: string;
  hiddenForOverlay?: boolean;
  onSwitchView: (mode: HudView) => void;
  onTogglePlay: () => void;
  onJumpAct: (actIndex: number) => void;
  onRestart: () => void;
  onOpenEvents: () => void;
  onStopEvent: () => void;
  onWatchVignette?: (vignetteId: string | null) => void;
  onStartNextEvent?: (eventId: string) => void;
  onTriggerCombat?: () => void;
  onTalkNotable?: (notableId: string) => void;
}) {
  const ev = getHistoricalEvent(snapshot.eventId);
  if (!ev || hiddenForOverlay) return null;

  const act = ev.acts[snapshot.actIndex] ?? ev.acts[0];
  const nextEv = ev.nextEventId ? getHistoricalEvent(ev.nextEventId) : null;
  const pct = Math.max(0, Math.min(100, snapshot.progress * 100));

  return (
    <section
      className={`rh-evbar${view === "above" ? " is-aerial" : " is-street"}`}
      aria-label={`Live historical event: ${ev.title}`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="rh-evbar-top">
        <div className="rh-evbar-id">
          <span className={`rh-evbar-dot is-${ev.category}`} aria-hidden="true" />
          <span className="rh-evbar-date">{ev.dateLabel}</span>
          <span className="rh-evbar-sep" aria-hidden="true">·</span>
          <b className="rh-evbar-title">{ev.title}</b>
          <span className="rh-evbar-tag">{eventCategoryLabel(ev.category)}</span>
        </div>

        <div className="rh-evbar-cams" role="group" aria-label="Event camera perspective">
          <button
            type="button"
            className="rh-evbar-cam"
            aria-pressed={view === "above"}
            onClick={() => onSwitchView("above")}
            title="Watch the entire historical event unfold from above"
          >
            <Icon name="eagle" size={13} />
            <span>Top View</span>
          </button>
          <button
            type="button"
            className="rh-evbar-cam"
            aria-pressed={view === "foot"}
            onClick={() => onSwitchView("foot")}
            title="Walk beside the event on foot (third person)"
          >
            <Icon name="walk" size={13} />
            <span>On Foot</span>
          </button>
          <button
            type="button"
            className="rh-evbar-cam is-fp"
            aria-pressed={view === "eyes"}
            onClick={() => onSwitchView("eyes")}
            title="Step right into the scene in First Person"
          >
            <Icon name="eye" size={13} />
            <span>First Person</span>
          </button>
        </div>

        <div className="rh-evbar-ctrl">
          <button
            type="button"
            className="rh-evbar-iconbtn"
            onClick={onTogglePlay}
            title={snapshot.playing ? "Pause event choreography" : "Resume event choreography"}
            aria-label={snapshot.playing ? "Pause event" : "Resume event"}
          >
            <Icon name={snapshot.playing ? "pause" : "play"} size={13} />
          </button>
          <button
            type="button"
            className="rh-evbar-iconbtn"
            onClick={onRestart}
            title="Replay event from Act I"
            aria-label="Replay event"
          >
            <Icon name="replay" size={13} />
          </button>
          <button
            type="button"
            className="rh-evbar-iconbtn"
            onClick={onOpenEvents}
            title="Choose another historical event (C)"
            aria-label="All historical events"
          >
            <Icon name="flame" size={13} />
          </button>
          <button
            type="button"
            className="rh-evbar-iconbtn"
            onClick={onStopEvent}
            title="End event and return to free roam"
            aria-label="End event"
          >
            <Icon name="close" size={13} />
          </button>
        </div>
      </div>

      {/* Live watchable mini-scenes (e.g. 5 simultaneous Forum dramas on 13 March 44 BC) */}
      {snapshot.vignettes.length > 0 && onWatchVignette && (
        <div className="rh-evbar-scenes" role="group" aria-label="Watch live scenes in the Forum">
          <span className="rh-evbar-scenes-lbl">Live Scenes:</span>
          <button
            type="button"
            className={`rh-evbar-scene${snapshot.activeVignetteId === null ? " is-now" : ""}`}
            onClick={() => onWatchVignette(null)}
            title="Wide view over the entire Forum Romanum"
          >
            Overview
          </button>
          {snapshot.vignettes.map((v) => (
            <button
              key={v.id}
              type="button"
              className={`rh-evbar-scene${snapshot.activeVignetteId === v.id ? " is-now" : ""}`}
              onClick={() => onWatchVignette(v.id)}
              title={v.subtitle}
            >
              {v.shortLabel}
            </button>
          ))}
        </div>
      )}

      {/* 3-Act live timeline & clickable act tabs */}
      <div className="rh-evbar-acts">
        <div className="rh-evbar-track" aria-hidden="true">
          <div className="rh-evbar-fill" style={{ width: `${pct.toFixed(1)}%` }} />
        </div>
        <div className="rh-evbar-actbtns" role="tablist" aria-label="Event acts">
          {ev.acts.map((a, idx) => (
            <button
              key={a.title}
              type="button"
              role="tab"
              aria-selected={snapshot.actIndex === idx}
              className={`rh-evbar-act${snapshot.actIndex === idx ? " is-now" : ""}${snapshot.actsWitnessed.includes(idx) ? " is-seen" : ""}`}
              onClick={() => onJumpAct(idx)}
            >
              <i>{idx === 0 ? "I" : idx === 1 ? "II" : "III"}</i>
              <span>{a.title}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="rh-evbar-foot">
        <p className="rh-evbar-narration">
          <b>{act.headline}:</b> {act.narration}
        </p>

        <div className="rh-evbar-playrow">
          <span className={`rh-evbar-obj${snapshot.completed ? " is-done" : ""}`}>
            <Icon name={snapshot.completed ? "check" : "target"} size={13} />
            {snapshot.completed ? (
              <span>
                Witnessed! +{ev.objective.rewardCoins} {coinLabel}
              </span>
            ) : snapshot.reachedHeart ? (
              <span>
                Front row · Acts {snapshot.actsWitnessed.length}/3
              </span>
            ) : snapshot.playerDistanceM !== null ? (
              <span>
                {ev.objective.reachText} ({formatDistance(snapshot.playerDistanceM)})
              </span>
            ) : (
              <span>{ev.objective.title} — drop in to play</span>
            )}
          </span>

          <div className="rh-evbar-ctas">
            {nextEv && onStartNextEvent && (
              <button
                type="button"
                className="rh-btn rh-btn--small rh-btn--primary"
                onClick={() => onStartNextEvent(nextEv.id)}
                title={`Jump forward to ${nextEv.dateLabel}: ${nextEv.title}`}
              >
                <Icon name="flame" size={13} />
                Next: {nextEv.dateLabel.split(",")[0]} ({nextEv.shortTitle})
              </button>
            )}
            {ev.notableId && onTalkNotable && (
              <button
                type="button"
                className="rh-btn rh-btn--small"
                onClick={() => onTalkNotable(ev.notableId!)}
              >
                <Icon name="talk" size={13} />
                Meet {ev.notableName}
              </button>
            )}
            {ev.combatHook && onTriggerCombat && (
              <button
                type="button"
                className="rh-btn rh-btn--small rh-btn--primary"
                onClick={onTriggerCombat}
              >
                <Icon name="crossed_swords" size={13} />
                {ev.combatHook.label}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
