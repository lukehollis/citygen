"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  eraAt,
  formatYear,
  populationAt,
  timelineOf,
  type CityEvent,
  type CityPlan,
  type Culture,
  type Timeline,
} from "@/worlds/cities/engine";
import { createTimeMachineView, type TimeMachineLabel, type TimeMachineView } from "./timeMachineScene";
import "./time-machine.css";

export interface TimeMachineProps {
  /** the city's plan (already loaded by the main scene) */
  plan: CityPlan;
  /** the year the main city is showing: the playhead starts here */
  year: number;
  minYear: number;
  maxYear: number;
  /** leave without changing the year */
  onClose: () => void;
  /** commit: the main app rebuilds the full city at this year and closes the time machine */
  onEnterYear: (year: number) => void;
}

const SPEEDS = [5, 10, 25, 50, 100] as const;

type Tone = "bad" | "build" | "flood" | "plain";
const KIND_TONE: Record<string, Tone> = {
  fire: "bad",
  sack: "bad",
  war: "bad",
  siege: "bad",
  plague: "bad",
  destruction: "bad",
  earthquake: "bad",
  eruption: "bad",
  famine: "bad",
  construction: "build",
  founding: "build",
  renewal: "build",
  flood: "flood",
};
const TONE_HEX: Record<Tone, string> = { bad: "#ee5a2e", build: "#ffcc55", flood: "#4aa8ea", plain: "#fff4dc" };
const toneOf = (ev: CityEvent): Tone => KIND_TONE[ev.kind] ?? "plain";

const CULTURE_TINT: Partial<Record<Culture, string>> = {
  prehistoric: "#7f8f58",
  roman: "#b4533a",
  byzantine: "#7a5fa0",
  medieval: "#5f7f96",
  renaissance: "#c79a45",
  early_modern: "#a7785a",
  industrial: "#6f6a72",
  modern: "#5a7f8a",
};

const eventKey = (ev: CityEvent) => `${ev.year}:${ev.title}`;

interface TimelineData {
  timeline: Timeline;
  eras: { id: string; name: string; culture: Culture; from: number; to: number }[];
  events: CityEvent[];
  popLine: string;
  popArea: string;
  /** [from, ruin, to] of every landmark */
  landmarks: [number, number, number][];
  /** [from, to] of every documented street */
  streets: [number, number][];
}

function buildTimelineData(plan: CityPlan, minYear: number, maxYear: number): TimelineData {
  const timeline = timelineOf(plan);
  const span = maxYear - minYear;
  const eras = timeline.eras
    .filter((e) => e.to > minYear && e.from < maxYear)
    .map((e) => ({
      id: e.id,
      name: e.name,
      culture: e.culture,
      from: Math.max(e.from, minYear),
      to: Math.min(e.to, maxYear),
    }));
  const events = (timeline.events ?? [])
    .filter((e) => e.year >= minYear && e.year <= maxYear)
    .slice()
    .sort((a, b) => a.year - b.year);
  // the people of the city, on a log scale (a village of 1,500 and a capital of a million on one line)
  const N = 180;
  const logs: number[] = [];
  for (let i = 0; i <= N; i++) logs.push(Math.log(Math.max(1, populationAt(timeline, minYear + (span * i) / N))));
  const lo = Math.min(...logs),
    hi = Math.max(...logs);
  const pts = logs.map(
    (v, i) => `${((i / N) * 1000).toFixed(1)},${(96 - ((v - lo) / (hi - lo || 1)) * 88).toFixed(1)}`
  );
  const popLine = `M${pts.join(" L")}`;
  const popArea = `${popLine} L1000,100 L0,100 Z`;
  const landmarks = (plan.landmarks ?? []).map(
    (l): [number, number, number] => [l.from ?? -Infinity, l.ruin ?? Infinity, l.to ?? Infinity]
  );
  const streets = (plan.streets ?? []).map((s): [number, number] => [s.from ?? -Infinity, s.to ?? Infinity]);
  return { timeline, eras, events, popLine, popArea, landmarks, streets };
}

function roundPopulation(v: number): number {
  if (v < 1000) return Math.round(v / 50) * 50;
  const mag = 10 ** (Math.floor(Math.log10(v)) - 1);
  return Math.round(v / mag) * mag;
}

function Icon({ d, flip = false }: { d: string; flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      aria-hidden="true"
      focusable="false"
      style={flip ? { transform: "scaleX(-1)" } : undefined}
    >
      <path d={d} fill="currentColor" />
    </svg>
  );
}
const ICON = {
  play: "M7 4.5v15l13-7.5z",
  pause: "M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z",
  fast: "M3 5v14l9-7zM12 5v14l9-7z",
  era: "M4 5v14l11-7zM17 5h3v14h-3z",
  close: "M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z",
};

/**
 * The Time Machine: a timeline of the city's whole life over a reduced model of Rome that rises, burns, shrinks and
 * grows again as the years run forward or backward. Entering a year hands it back to the full city.
 */
export default function TimeMachine({ plan, year, minYear, maxYear, onClose, onEnterYear }: TimeMachineProps) {
  const data = useMemo(() => buildTimelineData(plan, minYear, maxYear), [plan, minYear, maxYear]);
  const span = maxYear - minYear;
  const pct = (y: number) => `${((Math.max(minYear, Math.min(maxYear, y)) - minYear) / span) * 100}%`;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const yearRef = useRef(Math.max(minYear, Math.min(maxYear, year)));
  const playRef = useRef<{ playing: boolean; dir: 1 | -1; speed: number }>({ playing: false, dir: 1, speed: 25 });
  const draggingRef = useRef(false);

  const [shown, setShown] = useState(() => Math.round(Math.max(minYear, Math.min(maxYear, year))));
  const [playing, setPlaying] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const [speed, setSpeed] = useState<number>(25);
  const [failed, setFailed] = useState(false);
  const [mapLabels, setMapLabels] = useState<TimeMachineLabel[]>([]);
  const [chronicle, setChronicle] = useState<CityEvent[]>(() =>
    data.events
      .filter((e) => e.year <= year)
      .slice(-3)
      .reverse()
  );

  const seek = useCallback(
    (y: number) => {
      const c = Math.max(minYear, Math.min(maxYear, y));
      yearRef.current = c;
      setShown(Math.round(c));
    },
    [minYear, maxYear]
  );

  /** run time forward or backward, or stop it; from the end of the line it starts again at the other end */
  const setPlay = useCallback(
    (on: boolean, direction?: 1 | -1) => {
      const p = playRef.current;
      if (direction) {
        p.dir = direction;
        setDir(direction);
      }
      if (on) {
        if (p.dir === 1 && yearRef.current >= maxYear) seek(minYear);
        else if (p.dir === -1 && yearRef.current <= minYear) seek(maxYear);
      }
      p.playing = on;
      setPlaying(on);
    },
    [minYear, maxYear, seek]
  );

  const chooseSpeed = useCallback((s: number) => {
    playRef.current.speed = s;
    setSpeed(s);
  }, []);

  const jumpEra = useCallback(
    (direction: 1 | -1) => {
      const y = yearRef.current;
      const starts = data.eras.map((e) => e.from);
      if (direction === 1) {
        seek(starts.find((s) => s > y + 0.5) ?? maxYear);
      } else {
        const before = starts.filter((s) => s < y - 0.5);
        seek(before.length ? before[before.length - 1] : minYear);
      }
    },
    [data, minYear, maxYear, seek]
  );

  const jumpTo = useCallback(
    (y: number) => {
      setPlay(false);
      seek(y);
    },
    [seek, setPlay]
  );

  // the model, and the clock that drives it
  useEffect(() => {
    const canvas = canvasRef.current,
      stage = stageRef.current;
    if (!canvas || !stage) return;
    let view: TimeMachineView | null = null;
    try {
      view = createTimeMachineView(canvas, plan, { minYear, maxYear, year: yearRef.current });
    } catch (error) {
      console.error("Time machine: the model could not be drawn", error);
      requestAnimationFrame(() => setFailed(true));
    }
    const resize = new ResizeObserver(() => view?.resize(stage.clientWidth, stage.clientHeight));
    resize.observe(stage);

    let raf = 0;
    let last = performance.now();
    let lastUi = 0;
    let prevYear = yearRef.current;
    const pending: CityEvent[] = [];
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      const p = playRef.current;
      if (p.playing && !draggingRef.current) {
        let y = yearRef.current + p.dir * p.speed * dt;
        if (y >= maxYear || y <= minYear) {
          y = Math.max(minYear, Math.min(maxYear, y));
          p.playing = false;
          setPlaying(false);
        }
        yearRef.current = y;
      }
      const y = yearRef.current;
      if (y !== prevYear) {
        // what happened in the years just passed over (in either direction)
        const lo = Math.min(prevYear, y),
          hi = Math.max(prevYear, y);
        const crossed = data.events.filter((e) => e.year > lo && e.year <= hi);
        if (crossed.length) {
          const inOrder = y > prevYear ? crossed : crossed.slice().reverse();
          const recent = inOrder.slice(-4);
          // a leap over centuries is not a fireworks show: only the last thing passed flashes
          const flash = hi - lo > 60 ? recent.slice(-1) : recent;
          for (const ev of flash) if (ev.at) view?.pulse(ev.at, TONE_HEX[toneOf(ev)]);
          pending.push(...recent);
        }
        prevYear = y;
      }
      if (playheadRef.current) playheadRef.current.style.left = `${((y - minYear) / (maxYear - minYear)) * 100}%`;
      if (view) {
        // every change stays on screen about a third of a second, however fast the years run
        view.setSpan(p.playing ? Math.max(3, Math.min(30, p.speed * 0.4)) : 4);
        view.setYear(y);
        view.render(dt);
      }
      if (now - lastUi > 66) {
        lastUi = now;
        const r = Math.round(y);
        setShown((prev) => (prev === r ? prev : r));
        if (view) setMapLabels(view.projectLabels(y));
        if (pending.length) {
          const batch = pending.splice(0).reverse();
          setChronicle((prev) => {
            const seen = new Set<string>();
            const out: CityEvent[] = [];
            for (const ev of [...batch, ...prev]) {
              const k = eventKey(ev);
              if (seen.has(k)) continue;
              seen.add(k);
              out.push(ev);
            }
            return out.slice(0, 6);
          });
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      view?.dispose();
    };
  }, [plan, minYear, maxYear, data]);

  // keys: Space play/pause, arrows step, brackets jump eras, Escape closes
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName ?? "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.key === " " || e.code === "Space") {
        if (tag === "BUTTON") return;
        e.preventDefault();
        setPlay(!playRef.current.playing);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        jumpTo(yearRef.current - (e.shiftKey ? 25 : 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        jumpTo(yearRef.current + (e.shiftKey ? 25 : 1));
      } else if (e.key === "[") {
        e.preventDefault();
        jumpEra(-1);
      } else if (e.key === "]") {
        e.preventDefault();
        jumpEra(1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, setPlay, jumpTo, jumpEra]);

  useEffect(() => {
    rootRef.current?.focus();
  }, []);

  const yearAtPointer = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return yearRef.current;
    return minYear + Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) * span;
  };
  const onTrackDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    // an event's tick is a button of its own
    if ((e.target as HTMLElement).closest(".tm-tick")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    seek(yearAtPointer(e.clientX));
  };
  const onTrackMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) seek(yearAtPointer(e.clientX));
  };
  const onTrackUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const era = eraAt(data.timeline, shown);
  const population = roundPopulation(populationAt(data.timeline, shown));
  const counts = useMemo(() => {
    let monuments = 0,
      ruins = 0,
      streets = 0;
    for (const [from, ruin, to] of data.landmarks) {
      if (shown < from || shown >= to) continue;
      if (shown >= ruin) ruins++;
      else monuments++;
    }
    for (const [from, to] of data.streets) if (shown >= from && shown < to) streets++;
    return { monuments, ruins, streets };
  }, [data, shown]);
  const newEra = eraAt(data.timeline, year).id !== era.id;

  const axisYears: number[] = [];
  for (let y = Math.ceil(minYear / 200) * 200; y <= maxYear; y += 200) axisYears.push(y);

  return (
    <div
      ref={rootRef}
      className="tm-root"
      role="dialog"
      aria-modal="true"
      aria-label={`Time machine: ${plan.name} through the centuries`}
      tabIndex={-1}
    >
      <div ref={stageRef} className="tm-stage">
        <canvas ref={canvasRef} className="tm-canvas" aria-hidden="true" />
        {mapLabels.length > 0 && (
          <div className="glade-overlay-layer" style={{ pointerEvents: "none" }} aria-hidden="true">
            {mapLabels.map((lbl) => (
              <div
                key={lbl.id}
                className={`glade-atlas-label glade-atlas-label--${lbl.kind}`}
                style={{ left: `${lbl.x}px`, top: `${lbl.y}px`, pointerEvents: "none" }}
              >
                <strong>{lbl.name}</strong>
                {lbl.subtitle && <small>{lbl.subtitle}</small>}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="tm-vignette" aria-hidden="true" />
      {failed && (
        <p className="tm-failed" role="alert">
          The model of the city could not be drawn here (WebGL is unavailable). The timeline below still works.
        </p>
      )}

      <div className="tm-readout">
        <section className="rh-frame" aria-label="The year shown">
          <div className="tm-inner">
            <p className="tm-kicker">Time Machine · {plan.name}</p>
            <h2 className="tm-year rh-title">{formatYear(shown)}</h2>
            <p className="tm-era-name">{era.name}</p>
            <p className="tm-people">
              <strong>c. {population.toLocaleString("en-US")}</strong> people
            </p>
            <div className="tm-chips">
              <span className="rh-chip">
                <strong>{counts.monuments}</strong> monuments
              </span>
              <span className="rh-chip">
                <strong>{counts.ruins}</strong> in ruins
              </span>
              <span className="rh-chip">
                <strong>{counts.streets}</strong> great streets
              </span>
            </div>
            {era.summary && <p className="tm-era-summary">{era.summary}</p>}
          </div>
        </section>
      </div>

      <div className="tm-chronicle">
        <aside className="rh-frame" aria-label="Chronicle of events">
          <div className="tm-inner">
            <h3 className="tm-chronicle-title rh-title">Chronicle</h3>
            {chronicle.length === 0 ? (
              <p className="tm-empty rh-well">Run the years: what happened in the city appears here as it passes.</p>
            ) : (
              <ol className="tm-events rh-well">
                {chronicle.map((ev, i) => (
                  <li key={eventKey(ev)}>
                    <button
                      type="button"
                      className={`tm-event tm-event--${toneOf(ev)}`}
                      onClick={() => jumpTo(ev.year)}
                      title={`Go to ${formatYear(ev.year)}`}
                    >
                      <span className="tm-event-year">{formatYear(ev.year)}</span>
                      <span className="tm-event-title">{ev.title}</span>
                      {i === 0 && ev.summary && <span className="tm-event-summary">{ev.summary}</span>}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </aside>
      </div>

      <button type="button" className="rh-btn tm-close" onClick={onClose} aria-label="Close the time machine">
        <Icon d={ICON.close} />
      </button>

      <div className="tm-console">
        <section className="rh-frame" aria-label="Timeline">
          <div className="tm-inner">
            <div className="tm-bar">
              <div className="tm-transport" role="group" aria-label="Playback">
                <button
                  type="button"
                  className="rh-btn tm-ibtn"
                  onClick={() => jumpEra(-1)}
                  aria-label="Previous era"
                  title="Previous era ( [ )"
                >
                  <Icon d={ICON.era} flip />
                </button>
                <button
                  type="button"
                  className="rh-btn tm-ibtn"
                  aria-pressed={playing && dir === -1}
                  onClick={() => setPlay(true, -1)}
                  aria-label="Run time backward"
                  title="Run time backward"
                >
                  <Icon d={ICON.fast} flip />
                </button>
                <button
                  type="button"
                  className="rh-btn rh-btn--primary tm-ibtn tm-ibtn--play"
                  onClick={() => setPlay(!playing)}
                  aria-label={playing ? "Pause" : dir === 1 ? "Play forward" : "Play backward"}
                  title="Play / pause (Space)"
                >
                  <Icon d={playing ? ICON.pause : ICON.play} flip={!playing && dir === -1} />
                </button>
                <button
                  type="button"
                  className="rh-btn tm-ibtn"
                  aria-pressed={playing && dir === 1}
                  onClick={() => setPlay(true, 1)}
                  aria-label="Run time forward"
                  title="Run time forward"
                >
                  <Icon d={ICON.fast} />
                </button>
                <button
                  type="button"
                  className="rh-btn tm-ibtn"
                  onClick={() => jumpEra(1)}
                  aria-label="Next era"
                  title="Next era ( ] )"
                >
                  <Icon d={ICON.era} />
                </button>
              </div>

              <div className="tm-speeds" role="group" aria-label="Years per second">
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="rh-btn tm-speed"
                    aria-pressed={speed === s}
                    onClick={() => chooseSpeed(s)}
                    aria-label={`${s} years per second`}
                  >
                    {s}
                  </button>
                ))}
                <span className="tm-speed-unit">years / s</span>
              </div>

              <div className="tm-actions">
                {newEra && <span className="tm-note">new era — the city is rebuilt, about half a minute</span>}
                <button type="button" className="rh-btn rh-btn--primary tm-enter" onClick={() => onEnterYear(shown)}>
                  Enter {plan.name} in {formatYear(shown)}
                </button>
                <button type="button" className="rh-btn" onClick={onClose}>
                  Close
                </button>
              </div>
            </div>

            <div
              ref={trackRef}
              className="tm-track"
              onPointerDown={onTrackDown}
              onPointerMove={onTrackMove}
              onPointerUp={onTrackUp}
              onPointerCancel={onTrackUp}
            >
              <div className="tm-track-bed rh-well" aria-hidden="true" />
              <div className="tm-eras" aria-hidden="true">
                {data.eras.map((e) => (
                  <div
                    key={e.id}
                    className={`tm-era-band${e.id === era.id ? " is-now" : ""}`}
                    title={`${e.name} (${formatYear(e.from)} – ${formatYear(e.to)})`}
                    style={
                      {
                        left: pct(e.from),
                        width: `${((e.to - e.from) / span) * 100}%`,
                        "--tm-era": CULTURE_TINT[e.culture] ?? "#8a8480",
                      } as React.CSSProperties
                    }
                  >
                    <span>{e.name}</span>
                  </div>
                ))}
              </div>
              <svg className="tm-pop" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
                <path className="tm-pop-area" d={data.popArea} />
                <path className="tm-pop-line" d={data.popLine} />
              </svg>
              <span className="tm-pop-label" aria-hidden="true">
                population
              </span>
              <div className="tm-ticks">
                {data.events.map((ev) => (
                  <button
                    key={eventKey(ev)}
                    type="button"
                    className={`tm-tick tm-tick--${toneOf(ev)}`}
                    style={{ left: pct(ev.year) }}
                    title={`${formatYear(ev.year)} — ${ev.title}`}
                    aria-label={`${formatYear(ev.year)}: ${ev.title}`}
                    onClick={() => jumpTo(ev.year)}
                  />
                ))}
              </div>
              <div className="tm-here" style={{ left: pct(year) }} title={`The city is showing ${formatYear(year)}`} />
              <div ref={playheadRef} className="tm-playhead" style={{ left: pct(year) }} aria-hidden="true">
                <span className="tm-flag">{formatYear(shown)}</span>
              </div>
              <input
                type="range"
                className="tm-range"
                min={minYear}
                max={maxYear}
                step={1}
                value={shown}
                onChange={(e) => jumpTo(Number(e.target.value))}
                aria-label="Year"
                aria-valuetext={`${formatYear(shown)}, ${era.name}`}
              />
            </div>
            <div className="tm-axis" aria-hidden="true">
              {axisYears.map((y) => (
                <span key={y} style={{ left: pct(y) }}>
                  {formatYear(y)}
                </span>
              ))}
            </div>
            <p className="tm-hint">
              Drag the model to turn it, scroll to zoom · Space plays and pauses · ← → one year (Shift 25) · [ ] eras · Esc
              closes
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
