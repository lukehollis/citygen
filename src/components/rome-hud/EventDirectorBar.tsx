"use client";

// The card for a live historical moment: one small card at the top, never a control desk.
// It says when and what (date and title), what is happening now (one short line), lets the player step
// from one live scene to the next (one stepper, never a row of tabs), and offers one thing to do.
// The camera is chosen in one place only (the switch by the map); time runs from the top-right clock.
import React from "react";
import { getHistoricalEvent } from "./historicalEvents";
import type { HistoricalEventSnapshot } from "./historicalEventStage";
import type { HudView } from "./hudTypes";
import { Icon } from "./icons";
import { formatDistance } from "./WorldMarks";

/** the first sentence of a narration, so the card says one thing */
function firstSentence(text: string): string {
  const m = text.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : text).trim();
}

export function EventDirectorBar({
  snapshot,
  view,
  coinLabel,
  hiddenForOverlay,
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
  onSwitchView?: (mode: HudView) => void;
  onTogglePlay?: () => void;
  onJumpAct?: (actIndex: number) => void;
  onRestart?: () => void;
  onOpenEvents?: () => void;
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
  const onFoot = view !== "above";

  // the live scenes as one loop: the whole square first, then each scene in turn
  const scenes = snapshot.vignettes;
  const at = snapshot.activeVignetteId === null ? -1 : scenes.findIndex((v) => v.id === snapshot.activeVignetteId);
  const current = at >= 0 ? scenes[at] : null;
  const step = (dir: 1 | -1) => {
    if (!onWatchVignette || scenes.length === 0) return;
    const n = scenes.length + 1; // the overview is one stop
    const next = (((at + 1 + dir) % n) + n) % n - 1;
    onWatchVignette(next < 0 ? null : scenes[next].id);
  };

  // one line of what is going on, in the scene the player is watching when there is one
  const line = current ? current.subtitle : firstSentence(act.narration);
  const goal = snapshot.completed
    ? `You saw it! +${ev.objective.rewardCoins} ${coinLabel}`
    : onFoot && snapshot.playerDistanceM !== null && !snapshot.reachedHeart
      ? `${ev.objective.reachText} · ${formatDistance(snapshot.playerDistanceM)}`
      : null;

  return (
    <section
      className="rh-evbar"
      aria-label={`Now happening: ${ev.title}`}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
    >
      <header className="rh-evbar-head">
        <span className={`rh-evbar-dot is-${ev.category}`} aria-hidden="true" />
        <span className="rh-evbar-date">{ev.dateLabel}</span>
        <button type="button" className="rh-evbar-x" onClick={onStopEvent} title="Stop watching and explore freely" aria-label="Close">
          <Icon name="close" size={12} />
        </button>
      </header>
      <b className="rh-evbar-title">{ev.title.split(":")[0]}</b>
      <p className="rh-evbar-line">{line}</p>
      <div className="rh-evbar-track" aria-hidden="true">
        <div className="rh-evbar-fill" style={{ width: `${pct.toFixed(1)}%` }} />
      </div>

      {/* from above you step the camera between scenes; on foot you walk to them */}
      {scenes.length > 0 && onWatchVignette && !onFoot && (
        <div className="rh-evbar-step" role="group" aria-label="Live scenes">
          <button type="button" onClick={() => step(-1)} aria-label="Previous scene" title="Previous scene">
            <Icon name="back" size={14} />
          </button>
          <span>
            <b>{current ? current.shortLabel : "The whole square"}</b>
            <small>
              {at + 2} of {scenes.length + 1}
            </small>
          </span>
          <button type="button" onClick={() => step(1)} aria-label="Next scene" title="Next scene">
            <Icon name="chevron" size={14} />
          </button>
        </div>
      )}

      {goal && (
        <span className={`rh-evbar-goal${snapshot.completed ? " is-done" : ""}`}>
          <Icon name={snapshot.completed ? "check" : "target"} size={12} />
          {goal}
        </span>
      )}

      <div className="rh-evbar-ctas">
        {ev.combatHook && onTriggerCombat && onFoot ? (
          <button type="button" className="rh-btn rh-btn--small rh-btn--primary" onClick={onTriggerCombat}>
            <Icon name="crossed_swords" size={13} />
            {ev.combatHook.label}
          </button>
        ) : ev.notableId && onTalkNotable ? (
          <button type="button" className="rh-btn rh-btn--small rh-btn--primary" onClick={() => onTalkNotable(ev.notableId!)}>
            <Icon name="talk" size={13} />
            Talk to {ev.notableName}
          </button>
        ) : null}
        {nextEv && onStartNextEvent && snapshot.actsWitnessed.length >= ev.acts.length - 1 && (
          <button
            type="button"
            className="rh-btn rh-btn--small"
            onClick={() => onStartNextEvent(nextEv.id)}
            title={`${nextEv.dateLabel}: ${nextEv.title}`}
          >
            What happens next
            <Icon name="chevron" size={13} />
          </button>
        )}
      </div>
    </section>
  );
}
