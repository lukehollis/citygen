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
  /**
   * Run the years on the real city instead of the reduced model. `show` is called every frame
   * with the year to show; it returns the name of the age being built while the city is not there
   * yet (the clock holds until it is), or null once the city shows that year.
   */
  live?: { show: (year: number) => string | null };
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

/** Concise timeline strip label sized to its actual pixel band width (full era title stays in readout & tooltip). */
function timelineEraLabel(id: string, name: string, bandPx: number): string {
  // Choose pixel-fitted names so narrow spans never truncate with ellipses at 1280px or wider viewports.
  const tiersById: Record<string, [string, string, string]> = {
    "a-era-villages": ["Iron Age", "Iron Age", "Iron Age Villages"],
    "a-era-archaic": ["Kings", "Kings", "Archaic"],
    "a-era-early-republic": ["E. Rep.", "Early Rep.", "Early Republic"],
    "a-era-middle-republic": ["Mid.", "Mid Rep.", "Mid Rep."],
    "a-era-late-republic": ["L. Rep.", "Late Rep.", "Late Rep."],
    "a-era-early-empire": ["Empire", "Early Empire", "Early Empire"],
    "a-era-severan-tetrarchic": ["Sev.", "Severan", "Severan"],
    "a-era-late-antiquity": ["L. Emp.", "Late Emp.", "Late Empire"],
    "m3-era-gothic-byzantine": ["Gothic", "Byzantine", "Gothic & Byzantine"],
    "m3-era-carolingian": ["Papal", "Carolingian", "Carolingian & Papal"],
    "m3-era-commune": ["Comm.", "Commune", "Tower Commune"],
    "m3-era-avignon": ["Avig.", "Avignon", "Avignon"],
    "m3-era-early-ren": ["Ren.", "Early Ren.", "Early Ren."],
    "m3-era-late-ren": ["L. Ren.", "Late Ren.", "Late Ren."],
    "m3-era-baroque": ["Bar.", "Baroque", "Baroque"],
    "m3-era-settecento": ["18th", "18th C.", "18th C."],
    "m3-era-napoleonic": ["19th", "19th C.", "19th C."],
  };
  const tiers = tiersById[id];
  if (tiers) {
    if (bandPx < 74) return tiers[0];
    if (bandPx < 138) return tiers[1];
    return tiers[2];
  }
  if (bandPx < 74) return name.split(/\s+/)[0] ?? name;
  return name;
}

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
 * The Time Machine: a timeline of the city's whole life. With `live` it lies over the real city, which rises, burns,
 * shrinks and grows again in place as the years run forward or backward; without it, over a reduced model of Rome,
 * and entering a year hands it back to the full city.
 */
export default function TimeMachine({ plan, year, minYear, maxYear, onClose, onEnterYear, live }: TimeMachineProps) {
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
  /** the real city is being built for another age: the clock waits for it */
  const holdRef = useRef(false);
  const buildingRef = useRef<string | null>(null);
  const [building, setBuilding] = useState<string | null>(null);

  const [shown, setShown] = useState(() => Math.round(Math.max(minYear, Math.min(maxYear, year))));
  const [playing, setPlaying] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const [speed, setSpeed] = useState<number>(25);
  const [failed, setFailed] = useState(false);
  const [mapLabels, setMapLabels] = useState<TimeMachineLabel[]>([]);
  const [stripWidth, setStripWidth] = useState(() =>
    typeof window !== "undefined" ? Math.max(640, window.innerWidth - 64) : 1440
  );
  useEffect(() => {
    const el = trackRef.current;
    const sync = () => {
      const w = el?.clientWidth || (typeof window !== "undefined" ? window.innerWidth - 64 : 1440);
      if (w > 100) setStripWidth(w);
    };
    sync();
    window.addEventListener("resize", sync);
    const ro = typeof ResizeObserver !== "undefined" && el ? new ResizeObserver(sync) : null;
    if (ro && el) ro.observe(el);
    return () => {
      window.removeEventListener("resize", sync);
      ro?.disconnect();
    };
  }, []);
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
    let view: TimeMachineView | null = null;
    let resize: ResizeObserver | null = null;
    if (!live) {
      if (!canvas || !stage) return;
      try {
        view = createTimeMachineView(canvas, plan, { minYear, maxYear, year: yearRef.current });
      } catch (error) {
        console.error("Time machine: the model could not be drawn", error);
        requestAnimationFrame(() => setFailed(true));
      }
      resize = new ResizeObserver(() => view?.resize(stage.clientWidth, stage.clientHeight));
      resize.observe(stage);
    }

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
      if (p.playing && !draggingRef.current && !holdRef.current) {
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
      if (live) {
        // the real city: it follows at once within its age, and is built anew for another
        const age = live.show(y);
        holdRef.current = age !== null;
        if (age !== buildingRef.current) {
          buildingRef.current = age;
          setBuilding(age);
        }
      } else if (view) {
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
      resize?.disconnect();
      view?.dispose();
    };
  }, [plan, minYear, maxYear, data, live]);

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
      className={live ? "tm-root tm-root--live" : "tm-root"}
      role="dialog"
      aria-modal={live ? undefined : "true"}
      aria-label={`Time machine: ${plan.name} through the centuries`}
      tabIndex={-1}
    >
      {!live && (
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
      )}
      {!live && <div className="tm-vignette" aria-hidden="true" />}
      {failed && (
        <p className="tm-failed" role="alert">
          The model of the city could not be drawn here (WebGL is unavailable). The timeline below still works.
        </p>
      )}

      {/* The reading, top left: the year, the age, the city in one line, and what has just happened */}
      <section className="tm-read rh-frame" aria-label="The year shown">
        <p className="tm-kicker">Time control</p>
        <h2 className="tm-year">{formatYear(shown)}</h2>
        <p className="tm-era-name">{era.name}</p>
        <p className="tm-figures">
          c. {population.toLocaleString("en-US")} people · {counts.monuments} monuments
          {counts.ruins > 0 ? ` · ${counts.ruins} in ruins` : ""} · {counts.streets} great streets
        </p>
        {building && (
          <p className="tm-building" role="status">
            Building the city of {building}…
          </p>
        )}
        {chronicle.length > 0 && (
          <ol className="tm-events" aria-label="What has just happened">
            {chronicle.slice(0, 3).map((ev) => (
              <li key={eventKey(ev)}>
                <button
                  type="button"
                  className={`tm-event tm-event--${toneOf(ev)}`}
                  onClick={() => jumpTo(ev.year)}
                  title={ev.summary ? `${ev.summary} (go to ${formatYear(ev.year)})` : `Go to ${formatYear(ev.year)}`}
                >
                  <span className="tm-event-year">{formatYear(ev.year)}</span>
                  <span className="tm-event-title">{ev.title}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* The timeline, along the foot: one slab with the controls above the strip of the ages */}
      <footer className="tm-slab rh-frame" aria-label="Timeline">
        <div className="tm-top">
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
              className="rh-btn rh-btn--primary tm-ibtn"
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
            <span className="tm-speed-unit">years a second</span>
          </div>

          <span className="tm-sp" />
          {newEra && !live && <span className="tm-note">another age: the city is rebuilt, about half a minute</span>}
          {live && <span className="tm-note">drag the city to look round it · scroll to zoom</span>}
          <button
            type="button"
            className="rh-btn rh-btn--primary tm-enter"
            disabled={!!building}
            onClick={() => onEnterYear(shown)}
          >
            {live ? `Stay in ${formatYear(shown)}` : `Enter ${plan.name} in ${formatYear(shown)}`}
          </button>
          <button
            type="button"
            className="rh-btn"
            onClick={onClose}
            title={live ? `Leave the time control and return to ${formatYear(Math.round(year))} (Esc)` : "Close (Esc)"}
          >
            {live ? `Back to ${formatYear(Math.round(year))}` : "Close"}
          </button>
        </div>

        <div
          ref={trackRef}
          className="tm-strip"
          title="Drag along the years. Space plays and pauses, ← → one year (Shift 25), [ ] eras."
          onPointerDown={onTrackDown}
          onPointerMove={onTrackMove}
          onPointerUp={onTrackUp}
          onPointerCancel={onTrackUp}
        >
          <div className="tm-eras" aria-hidden="true">
            {data.eras.map((e) => {
              const widthPct = ((e.to - e.from) / span) * 100;
              return (
                <span
                  key={e.id}
                  className={e.id === era.id ? "is-now" : undefined}
                  title={`${e.name} (${formatYear(e.from)} – ${formatYear(e.to)})`}
                  style={{ left: pct(e.from), width: `${widthPct}%` }}
                >
                  {timelineEraLabel(e.id, e.name, (widthPct / 100) * stripWidth)}
                </span>
              );
            })}
          </div>
          <svg className="tm-pop" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            <path className="tm-pop-area" d={data.popArea} />
            <path className="tm-pop-line" d={data.popLine} />
          </svg>
          <div className="tm-ticks">
            {data.events.map((ev) => (
              <button
                key={eventKey(ev)}
                type="button"
                className="tm-tick"
                style={{ left: pct(ev.year) }}
                title={`${formatYear(ev.year)} — ${ev.title}`}
                aria-label={`${formatYear(ev.year)}: ${ev.title}`}
                onClick={() => jumpTo(ev.year)}
              />
            ))}
          </div>
          <div className="tm-axis" aria-hidden="true">
            {axisYears.map((y) => (
              <span key={y} style={{ left: pct(y) }}>
                {formatYear(y)}
              </span>
            ))}
          </div>
          <div className="tm-here" style={{ left: pct(year) }} title={`The city is showing ${formatYear(year)}`} />
          <div ref={playheadRef} className="tm-hand" style={{ left: pct(year) }} aria-hidden="true">
            <b>{formatYear(shown)}</b>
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
      </footer>
    </div>
  );
}
