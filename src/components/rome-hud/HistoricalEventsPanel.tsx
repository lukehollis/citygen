"use client";

// Left-sidebar Historical Events browser: all 10 live staged events across 2,100 years of Rome,
// each launchable immediately in First Person on the street OR from a bird's-eye diorama vantage.
import React, { useMemo, useState } from "react";
import {
  eventCategoryLabel,
  HISTORICAL_EVENTS,
  type HistoricalEventCategory,
  type HistoricalEventDef,
} from "./historicalEvents";
import type { HistoricalEventSnapshot } from "./historicalEventStage";
import { Icon, type IconName } from "./icons";

type FilterId = "all" | "triumph" | "crisis" | "civic";

const FILTERS: { id: FilterId; label: string }[] = [
  { id: "all", label: `All (${HISTORICAL_EVENTS.length})` },
  { id: "triumph", label: "Triumphs & Rites" },
  { id: "crisis", label: "Fires & Sieges" },
  { id: "civic", label: "Politics & Games" },
];

function categoryIcon(cat: HistoricalEventCategory): IconName {
  switch (cat) {
    case "disaster":
      return "flame";
    case "siege":
      return "crossed_swords";
    case "spectacle":
      return "colosseum";
    case "political":
      return "scroll";
    case "religious":
      return "spark";
    case "founding":
      return "flag";
    default:
      return "laurel";
  }
}

function matchesFilter(ev: HistoricalEventDef, filter: FilterId): boolean {
  if (filter === "all") return true;
  if (filter === "triumph") {
    return ev.category === "triumph" || ev.category === "religious" || ev.category === "founding";
  }
  if (filter === "crisis") {
    return ev.category === "disaster" || ev.category === "siege";
  }
  return ev.category === "political" || ev.category === "spectacle";
}

export function HistoricalEventsPanel({
  activeEvent,
  completedEventIds,
  onStartEvent,
  onStopEvent,
  onClose,
}: {
  activeEvent: HistoricalEventSnapshot | null;
  completedEventIds: ReadonlySet<string>;
  onStartEvent: (eventId: string, mode: "eyes" | "above" | "foot") => void;
  onStopEvent: () => void;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<FilterId>("all");

  const list = useMemo(
    () => HISTORICAL_EVENTS.filter((ev) => matchesFilter(ev, filter)),
    [filter]
  );

  return (
    <div className="rh-events-panel">
      <p className="rh-lede">
        Jump into a living historical date—watch fires sweep the hills, legions enter the Forum,
        and conspirators strike from <b>above</b> or right on the flagstones in <b>first person</b>.
      </p>

      <div className="rh-events-progress">
        <span>
          <Icon name="spark" size={14} /> Witnessed{" "}
          <b>
            {completedEventIds.size} / {HISTORICAL_EVENTS.length}
          </b>{" "}
          moments
        </span>
        {activeEvent && (
          <button type="button" className="rh-btn rh-btn--small" onClick={onStopEvent}>
            End active event
          </button>
        )}
      </div>

      <div className="rh-tabs" role="tablist" aria-label="Filter historical events">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            className="rh-tab"
            aria-selected={filter === f.id}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ul className="rh-events-list">
        {list.map((ev) => {
          const isLive = activeEvent?.eventId === ev.id;
          const isDone = completedEventIds.has(ev.id);
          return (
            <li
              key={ev.id}
              className={`rh-event-row${isLive ? " is-live" : ""}${isDone ? " is-done" : ""}`}
            >
              <div className="rh-event-head">
                <span className={`rh-event-cat is-${ev.category}`}>
                  <Icon name={categoryIcon(ev.category)} size={13} />
                  {eventCategoryLabel(ev.category)}
                </span>
                <span className="rh-event-date">{ev.dateLabel}</span>
                {isLive && <span className="rh-event-livepill">LIVE</span>}
                {!isLive && isDone && (
                  <span className="rh-event-donepill">
                    <Icon name="check" size={12} /> Witnessed
                  </span>
                )}
              </div>

              <h3 className="rh-event-title">{ev.title}</h3>
              <p className="rh-event-summary">{ev.summary}</p>

              <div className="rh-event-meta">
                <span>{ev.eraLabel}</span>
                {ev.notableName && <span>· Features {ev.notableName}</span>}
                {ev.combatHook && <span>· Playable combat</span>}
              </div>

              <div className="rh-event-actions">
                <button
                  type="button"
                  className="rh-btn rh-btn--small rh-btn--primary"
                  onClick={() => {
                    onStartEvent(ev.id, "eyes");
                    onClose();
                  }}
                >
                  <Icon name="eye" size={14} />
                  Play First Person
                </button>
                <button
                  type="button"
                  className="rh-btn rh-btn--small"
                  onClick={() => {
                    onStartEvent(ev.id, "above");
                    onClose();
                  }}
                >
                  <Icon name="eagle" size={14} />
                  Watch from Above
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
