"use client";

// Famous days: one list of Rome's great moments, oldest first. No filter tabs, no second "stop" button (the
// event card's × does that): each day says when, what, one sentence about it, and two ways in — walk into the
// crowd, or watch it from above.
import React, { useMemo } from "react";
import { eventCategoryLabel, HISTORICAL_EVENTS, type HistoricalEventCategory } from "./historicalEvents";
import type { HistoricalEventSnapshot } from "./historicalEventStage";
import { Icon, type IconName } from "./icons";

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

/** the first sentence of a summary, so each day says one thing */
function firstSentence(text: string): string {
  const m = text.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : text).trim();
}

export function HistoricalEventsPanel({
  activeEvent,
  completedEventIds,
  onStartEvent,
  onClose,
}: {
  activeEvent: HistoricalEventSnapshot | null;
  completedEventIds: ReadonlySet<string>;
  onStartEvent: (eventId: string, mode: "above" | "foot") => void;
  onStopEvent?: () => void;
  onClose: () => void;
}) {
  // oldest first: the list is a walk through time (the sort is stable, so the eve of the Ides stays before the Ides)
  const list = useMemo(() => [...HISTORICAL_EVENTS].sort((a, b) => a.year - b.year), []);

  return (
    <div className="rh-events-panel">
      <p className="rh-lede">
        Pick a famous day in Rome&apos;s history. Walk right into the crowd, or watch it from above.
        <small className="rh-events-seen">
          <Icon name="spark" size={13} /> You have seen{" "}
          <b>
            {completedEventIds.size} of {HISTORICAL_EVENTS.length}
          </b>
        </small>
      </p>

      <ul className="rh-events-list">
        {list.map((ev) => {
          const isLive = activeEvent?.eventId === ev.id;
          const isDone = completedEventIds.has(ev.id);
          return (
            <li key={ev.id} className={`rh-event-row${isLive ? " is-live" : ""}${isDone ? " is-done" : ""}`}>
              <div className="rh-event-head">
                <span className={`rh-event-cat is-${ev.category}`}>
                  <Icon name={categoryIcon(ev.category)} size={13} />
                  {eventCategoryLabel(ev.category)}
                </span>
                <span className="rh-event-date">{ev.dateLabel}</span>
                {isLive && <span className="rh-event-livepill">Now</span>}
                {!isLive && isDone && (
                  <span className="rh-event-donepill">
                    <Icon name="check" size={12} /> Seen
                  </span>
                )}
              </div>

              <h3 className="rh-event-title">{ev.title.split(":")[0]}</h3>
              <p className="rh-event-summary">{firstSentence(ev.summary)}</p>

              <div className="rh-event-actions">
                <button
                  type="button"
                  className="rh-btn rh-btn--small rh-btn--primary"
                  onClick={() => {
                    onStartEvent(ev.id, "foot");
                    onClose();
                  }}
                >
                  <Icon name="walk" size={14} />
                  Go there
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
                  Watch from above
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
