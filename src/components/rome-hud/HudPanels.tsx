"use client";

// The bodies of the HUD's panels: world status, economy, resources, map, people, quests, inventory,
// guided tour, display settings and the main menu. Each is a plain function of data computed in
// worldModel.ts from the running city.
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatYear, toLocal } from "@/worlds/cities/engine";
import { HUD_THEMES, type HudThemeId } from "./hudThemes";
import type { GuidedTourData, HudApi, HudPanelId, HudPlace, ViewMode } from "./hudTypes";
import { Icon, type IconName } from "./icons";
import MiniMap from "./MiniMap";
import { NOTABLES, notablesAt, yearInRome, type Notable } from "./notables";
import type { InventoryItem, Quest } from "./quests";
import {
  coinName,
  formatCount,
  listCitizens,
  roundPopulation,
  type CitizenRow,
  type EconomySummary,
  type ResourceSummary,
  type WorldStatus,
} from "./worldModel";

const GOOD_ICONS: Record<string, IconName> = {
  grain: "grain",
  flour: "grain",
  bread: "bread",
  wine: "wine",
  oil: "amphora",
  water: "water",
  stone: "stone",
  timber: "stone",
  produce: "sack",
  meat: "sack",
  fish: "sack",
  fuel: "sack",
  cloth: "sack",
  pottery: "amphora",
  metal: "shield",
  luxuries: "seal",
  books: "scroll",
};

const MODE_WORDS: Record<string, string> = {
  cart: "by cart",
  porter: "on porters' backs",
  boat: "by boat",
  mule: "by mule",
  van: "by van",
};

const HOUR_PRESETS = [
  { id: "dawn", label: "Dawn", hour: 6.2 },
  { id: "morning", label: "Morning", hour: 8.3 },
  { id: "midday", label: "Midday", hour: 12.6 },
  { id: "sunset", label: "Sunset", hour: 17.35 },
  { id: "dusk", label: "Dusk", hour: 19.35 },
  { id: "night", label: "Night", hour: 22.5 },
];

function capitalise(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

function Stat({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="rh-stat">
      <dt>{label}</dt>
      <dd>
        {value}
        {note && <small>{note}</small>}
      </dd>
    </div>
  );
}

function Meter({
  label,
  value,
  text,
  tone = "accent",
}: {
  label: string;
  /** 0..1 */
  value: number;
  text: string;
  tone?: "accent" | "good" | "bad";
}) {
  return (
    <div className="rh-meter" data-tone={tone}>
      <div className="rh-meter-head">
        <span>{label}</span>
        <b>{text}</b>
      </div>
      <div className="rh-meter-track rh-well" aria-hidden="true">
        <div className="rh-meter-fill" style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rh-section">
      <h3 className="rh-section-title">{title}</h3>
      {children}
    </section>
  );
}

// --- world status ---------------------------------------------------------------------------------------

export function StatusPanel({
  status,
  api,
  onYear,
  minYear,
  maxYear,
}: {
  status: WorldStatus;
  api: HudApi;
  onYear: (year: number) => void;
  minYear: number;
  maxYear: number;
}) {
  const intact = status.landmarks + status.ruins > 0 ? status.landmarks / (status.landmarks + status.ruins) : 1;
  const growth = status.growthPerDecade;
  return (
    <>
      <p className="rh-lede">
        <b>{status.era.name}</b>
        {status.era.summary ? ` — ${status.era.summary}` : ""}
      </p>
      {status.crisis && (
        <div className="rh-alert" role="status">
          <Icon name="shield" size={18} />
          <span>
            <b>{status.crisis.label}</b> ({formatYear(status.crisis.from)}
            {status.crisis.to !== status.crisis.from ? ` to ${formatYear(status.crisis.to)}` : ""})
          </span>
        </div>
      )}
      <dl className="rh-stats">
        <Stat
          label="People"
          value={`c. ${roundPopulation(status.population).toLocaleString()}`}
          note={
            status.popLow && status.popHigh
              ? `${formatCount(status.popLow)} to ${formatCount(status.popHigh)} (estimate for ${formatYear(status.popYear ?? status.year)})`
              : undefined
          }
        />
        <Stat
          label="Trend"
          value={`${growth >= 0 ? "+" : ""}${growth.toFixed(1)}% a decade`}
          note={growth > 1 ? "growing" : growth < -1 ? "shrinking" : "steady"}
        />
        <Stat label="Houses and shops" value={status.buildings.toLocaleString()} />
        <Stat
          label="Monuments"
          value={status.landmarks}
          note={`${status.ruins} in ruin · ${status.rising} rising`}
        />
        <Stat label="Streets" value={`${Math.round(status.streetsKm)} km`} />
        <Stat
          label="Residents followed"
          value={status.simulated.toLocaleString()}
          note={`${status.outdoors.toLocaleString()} out of doors now`}
        />
      </dl>
      <Meter
        label="Monuments standing"
        value={intact}
        text={`${Math.round(intact * 100)}%`}
        tone={intact > 0.75 ? "good" : intact > 0.4 ? "accent" : "bad"}
      />
      {status.demo && (
        <Meter
          label="Life expectancy at birth"
          value={status.demo.avgLifespan / 50}
          text={`${status.demo.avgLifespan.toFixed(1)} yrs · ${status.demo.adultAvgLifespan.toFixed(0)} for those who reach adulthood`}
        />
      )}
      <Meter
        label="Population trend"
        value={0.5 + Math.max(-0.5, Math.min(0.5, growth / 20))}
        text={growth > 1 ? "rising" : growth < -1 ? "falling" : "level"}
        tone={growth < -1 ? "bad" : "good"}
      />

      <Section title="Chronicle">
        {status.events.length === 0 && <p className="rh-muted">No recorded events within forty years.</p>}
        <ul className="rh-list">
          {status.events.map((ev) => {
            const now = status.year >= ev.year && status.year <= (ev.to ?? ev.year);
            const visitable = ev.year >= minYear && ev.year <= maxYear && ev.year !== status.year;
            return (
              <li key={`${ev.year}-${ev.title}`} className={now ? "is-now" : undefined}>
                <div className="rh-list-main">
                  <b>
                    {formatYear(ev.year)} · {ev.title}
                  </b>
                  {ev.summary && <span>{ev.summary}</span>}
                </div>
                <div className="rh-list-actions">
                  {ev.at && (
                    <button
                      type="button"
                      className="rh-btn rh-btn--small"
                      title="Fly to where it happened"
                      onClick={() => {
                        const ctrl = api.getController();
                        if (!ctrl || !ev.at) return;
                        const [x, z] = toLocal(ctrl.frame, ev.at);
                        api.flyTo({ x, z, distance: 260, pitch: -40, heading: 24 });
                      }}
                    >
                      <Icon name="target" size={15} />
                    </button>
                  )}
                  {visitable && (
                    <button
                      type="button"
                      className="rh-btn rh-btn--small"
                      onClick={() => onYear(ev.year)}
                      title={`Rebuild the city as it stood in ${formatYear(ev.year)}`}
                    >
                      {formatYear(ev.year)}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Section>

      {status.demo && (status.demo.concerns.length > 0 || status.demo.religions.length > 0) && (
        <Section title="Life in these years">
          {status.demo.concerns.slice(0, 2).map((c) => (
            <p key={c} className="rh-note">
              {c}
            </p>
          ))}
          {status.demo.religions.length > 0 && (
            <p className="rh-muted">
              <b>Worship:</b> {status.demo.religions.slice(0, 3).map((r) => r.split(" (")[0]).join("; ")}.
            </p>
          )}
          <p className="rh-fine">
            Lifespans are averages over the {status.cohort.toLocaleString()} simulated lives of this era.
          </p>
        </Section>
      )}
    </>
  );
}

// --- economy ------------------------------------------------------------------------------------------

export function EconomyPanel({
  eco,
  api,
  showFlows,
  onShowFlows,
}: {
  eco: EconomySummary;
  api: HudApi;
  showFlows: boolean;
  onShowFlows: (show: boolean) => void;
}) {
  const max = Math.max(1, ...eco.goods.map((g) => g.places));
  const maxTrade = Math.max(1, ...eco.trades.map((t) => t.count));
  const showRoute = (flowIndex: number) => {
    const ctrl = api.getController();
    const flow = ctrl?.flows[flowIndex];
    if (!ctrl || !flow) return;
    onShowFlows(true);
    window.setTimeout(() => ctrl.setShowGoodsFlows(true, flowIndex), 30);
    const cx = (flow.from.x + flow.to.x) / 2;
    const cz = (flow.from.z + flow.to.z) / 2;
    const run = Math.hypot(flow.to.x - flow.from.x, flow.to.z - flow.from.z);
    api.flyTo({ x: cx, z: cz, distance: Math.max(260, run * 1.5), pitch: -62, heading: 18 });
  };
  return (
    <>
      <div className="rh-toolbar">
        <button
          type="button"
          className="rh-btn"
          aria-pressed={showFlows}
          onClick={() => onShowFlows(!showFlows)}
        >
          <Icon name="routes" size={17} />
          <span>{showFlows ? "Trade routes shown" : "Show trade routes"}</span>
        </button>
      </div>
      <dl className="rh-stats">
        <Stat label="Supply routes" value={eco.routes} />
        <Stat label="Deliveries" value={eco.places.toLocaleString()} note="shops and sites supplied" />
        <Stat
          label="Shops and workshops"
          value={eco.shops.toLocaleString()}
          note={`${Math.round(eco.workshopsShare * 100)}% of buildings`}
        />
      </dl>
      {eco.goods.length === 0 && (
        <p className="rh-muted">No supply routes are running in this year.</p>
      )}
      <Section title="Goods moving through the city">
        <ul className="rh-bars">
          {eco.goods.map((g) => {
            const mode = Object.entries(g.modes).sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))[0]?.[0];
            return (
              <li key={g.id}>
                <button
                  type="button"
                  className="rh-bar-row"
                  onClick={() => showRoute(g.topFlow)}
                  title={`Show the largest ${g.label} route`}
                >
                  <span className="rh-bar-label">
                    <i className="rh-swatch" style={{ background: g.color }} />
                    {capitalise(g.label)}
                    {g.movingNow && <em className="rh-live">moving now</em>}
                  </span>
                  <span className="rh-bar-track rh-well">
                    <span
                      className="rh-bar-fill"
                      style={{ width: `${(g.places / max) * 100}%`, background: g.color }}
                    />
                  </span>
                  <span className="rh-bar-note">
                    {g.places} deliveries on {g.routes} {g.routes === 1 ? "route" : "routes"}
                    {mode ? `, ${MODE_WORDS[mode] ?? mode}` : ""} · from {g.sources.slice(0, 2).join(", ")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {eco.nightCarts && (
          <p className="rh-fine">
            Heavy goods go by cart at night: from Caesar&apos;s time most wagons were kept off the streets
            for the first ten hours of daylight.
          </p>
        )}
      </Section>
      {eco.nodes.length > 0 && (
        <Section title="Where goods come in">
          <ul className="rh-list">
            {eco.nodes.slice(0, 10).map((n) => (
              <li key={n.id}>
                <div className="rh-list-main">
                  <b>{n.name}</b>
                  <span>
                    {n.kind} · {n.routes} {n.routes === 1 ? "route" : "routes"} · {n.sends.slice(0, 5).join(", ")}
                  </span>
                </div>
                <div className="rh-list-actions">
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    title={`Fly to ${n.name}`}
                    onClick={() => api.flyTo({ x: n.x, z: n.z, distance: 200, pitch: -36, heading: 30 })}
                  >
                    <Icon name="target" size={15} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {eco.trades.length > 0 && (
        <Section title="Trades">
          <ul className="rh-bars rh-bars--compact">
            {eco.trades.slice(0, 12).map((t) => (
              <li key={t.id}>
                <span className="rh-bar-label">{capitalise(t.label)}</span>
                <span className="rh-bar-track rh-well">
                  <span className="rh-bar-fill" style={{ width: `${(t.count / maxTrade) * 100}%` }} />
                </span>
                <span className="rh-bar-count">{t.count}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}

// --- resources ----------------------------------------------------------------------------------------

export function ResourcesPanel({
  res,
  eco,
  status,
}: {
  res: ResourceSummary;
  eco: EconomySummary;
  status: WorldStatus;
}) {
  return (
    <>
      <p className="rh-lede">
        A city of about <b>{roundPopulation(status.population).toLocaleString()}</b> eats roughly{" "}
        <b>{res.grainTonnes.toLocaleString()} tonnes</b> of grain a year (reckoned at 200 kg a head).
      </p>
      <Section title="Stores">
        <ul className="rh-cards">
          {eco.goods.map((g) => (
            <li key={g.id} className="rh-card rh-well">
              <span className="rh-card-icon">
                <Icon name={GOOD_ICONS[g.id] ?? "sack"} size={22} />
                <i className="rh-swatch" style={{ background: g.color }} />
              </span>
              <b>{capitalise(g.label)}</b>
              <span>
                {g.places} deliveries · {g.routes} {g.routes === 1 ? "route" : "routes"}
              </span>
              <small>from {g.sources.slice(0, 2).join(", ")}</small>
            </li>
          ))}
        </ul>
        {eco.goods.length === 0 && <p className="rh-muted">Nothing is being carried in this year.</p>}
      </Section>
      <Section title="Works that keep the city fed and watered">
        <ul className="rh-list">
          {res.infrastructure
            .filter((row) => row.count > 0)
            .map((row) => (
              <li key={row.id}>
                <div className="rh-list-main">
                  <b>
                    {row.count} · {row.label}
                  </b>
                  <span>
                    {row.names.join(", ")}
                    {row.count > row.names.length ? ", and more" : ""}
                  </span>
                </div>
              </li>
            ))}
          <li>
            <div className="rh-list-main">
              <b>{res.gates} · City gates</b>
              <span>where the countryside&apos;s produce, meat and firewood come in</span>
            </div>
          </li>
        </ul>
      </Section>
    </>
  );
}

// --- map ----------------------------------------------------------------------------------------------

const SPANS = [
  { id: "city", label: "Whole city", span: 9000 },
  { id: "centre", label: "Centre", span: 3600 },
  { id: "quarter", label: "Quarter", span: 1200 },
];

export function MapPanel({
  api,
  theme,
  year,
  eraId,
  viewMode,
  places,
  activePlaceId,
  onPlace,
  showLabels,
  onShowLabels,
  showFlows,
  onShowFlows,
  waypoint,
}: {
  api: HudApi;
  theme: HudThemeId;
  year: number;
  eraId: string;
  viewMode: ViewMode;
  places: HudPlace[];
  activePlaceId: string;
  onPlace: (id: string) => void;
  showLabels: boolean;
  onShowLabels: (show: boolean) => void;
  showFlows: boolean;
  onShowFlows: (show: boolean) => void;
  waypoint: { x: number; z: number } | null;
}) {
  const [spanId, setSpanId] = useState("centre");
  const span = SPANS.find((s) => s.id === spanId)?.span ?? 3600;
  return (
    <>
      <div className="rh-toolbar" role="group" aria-label="Map scale">
        {SPANS.map((s) => (
          <button
            key={s.id}
            type="button"
            className="rh-btn rh-btn--small"
            aria-pressed={spanId === s.id}
            onClick={() => setSpanId(s.id)}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div className="rh-bigmap rh-well">
        <MiniMap
          api={api}
          theme={theme}
          year={year}
          eraId={eraId}
          size={336}
          span={span}
          follow={spanId === "city" ? "city" : viewMode === "walk" ? "player" : "view"}
          waypoint={waypoint}
          label="Plan of Rome in the year shown. Click to move the camera."
          onPick={
            viewMode === "aerial"
              ? (x, z) => api.flyTo({ x, z, distance: Math.max(160, span * 0.18), pitch: -42, heading: 24 })
              : undefined
          }
        />
      </div>
      <p className="rh-fine">
        {viewMode === "aerial"
          ? "Click or drag on the plan to move the camera. Stars mark named figures; dots are residents out of doors."
          : "The arrow is you. Stars mark named figures; the ring is your errand."}
      </p>
      <div className="rh-toolbar">
        <button type="button" className="rh-btn rh-btn--small" aria-pressed={showLabels} onClick={() => onShowLabels(!showLabels)}>
          <Icon name="tag" size={15} />
          <span>Place names</span>
        </button>
        <button type="button" className="rh-btn rh-btn--small" aria-pressed={showFlows} onClick={() => onShowFlows(!showFlows)}>
          <Icon name="routes" size={15} />
          <span>Trade routes</span>
        </button>
      </div>
      {viewMode === "aerial" && (
        <Section title="Go to">
          <div className="rh-pills">
            {places.map((p) => (
              <button
                key={p.id}
                type="button"
                className="rh-btn rh-btn--small"
                aria-pressed={activePlaceId === p.id}
                onClick={() => onPlace(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </Section>
      )}
    </>
  );
}

// --- people -------------------------------------------------------------------------------------------

function NotableCard({
  n,
  year,
  api,
  placed,
  onZoom,
}: {
  n: ReturnType<typeof notablesAt>[number];
  year: number;
  api: HudApi;
  placed: { x: number; z: number; place: string } | null;
  onZoom: (x: number, z: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const who = n.notable;
  return (
    <li className={n.inRome ? "rh-person" : "rh-person is-away"}>
      <button
        type="button"
        className="rh-person-main"
        onClick={() => {
          if (placed) onZoom(placed.x, placed.z);
          setOpen((v) => !v);
        }}
        aria-expanded={open}
        title={placed ? `Zoom to ${n.name}` : `${n.name} is not in the city`}
      >
        <span className="rh-portrait" data-sex={who.sex}>
          <Icon name={who.legendary ? "laurel" : who.role === "pastor" ? "column" : "people"} size={20} />
        </span>
        <span className="rh-person-copy">
          <b>{n.name}</b>
          <span>
            {who.title} · {who.approx || who.legendary ? "about " : ""}
            {n.age}
          </span>
          <em>{n.status.text}</em>
          {placed && <small>At {placed.place}</small>}
        </span>
      </button>
      {open && (
        <div className="rh-person-more">
          <p>{who.blurb}</p>
          <ul>
            {who.facts.map((f) => (
              <li key={f}>{f}</li>
            ))}
            <li>
              {who.legendary ? "Traditional dates: " : who.approx ? "About " : ""}
              {formatYear(who.born)} to {formatYear(who.died)}
              {year === who.died ? " — this is the last year of their life" : ""}
            </li>
          </ul>
          {placed && (
            <div className="rh-toolbar">
              <button type="button" className="rh-btn rh-btn--small" onClick={() => onZoom(placed.x, placed.z)}>
                <Icon name="target" size={15} />
                <span>Zoom to</span>
              </button>
              <button type="button" className="rh-btn rh-btn--small rh-btn--primary" onClick={() => api.talkToNotable(who.id)}>
                <Icon name="talk" size={15} />
                <span>Talk</span>
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

export function PeoplePanel({
  api,
  year,
  eraId,
  minYear,
  maxYear,
  onYear,
  viewMode,
}: {
  api: HudApi;
  year: number;
  eraId: string;
  minYear: number;
  maxYear: number;
  onYear: (year: number) => void;
  viewMode: ViewMode;
}) {
  const [tab, setTab] = useState<"notables" | "citizens" | "ages">("notables");
  const [query, setQuery] = useState("");
  const [tick, setTick] = useState(0);

  const alive = useMemo(() => notablesAt(year), [year]);
  const staged = api.getNotables();

  useEffect(() => {
    if (tab !== "citizens") return;
    const timer = window.setInterval(() => setTick((t) => t + 1), 2500);
    return () => window.clearInterval(timer);
  }, [tab]);

  const citizens = useMemo<{ rows: CitizenRow[]; total: number; outdoors: number }>(() => {
    const ctrl = tab === "citizens" ? api.getController() : null;
    if (!ctrl) return { rows: [], total: 0, outdoors: 0 };
    const near = api.getWalk() ?? api.getView() ?? { x: 0, z: 0 };
    return listCitizens(ctrl, near, query);
    // tick, year and eraId re-read the live crowd, which React cannot see change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, tab, query, tick, year, eraId]);

  const zoom = (x: number, z: number) => {
    if (viewMode === "walk") return;
    api.flyTo({ x, z, distance: 46, pitch: -24, heading: 30 });
  };

  const others = useMemo(() => {
    const here = new Set(alive.map((a) => a.notable.id));
    return NOTABLES.filter((n) => !here.has(n.id));
  }, [alive]);

  return (
    <>
      <div className="rh-tabs" role="tablist" aria-label="People">
        {(
          [
            ["notables", `Named (${alive.length})`],
            ["citizens", "Residents"],
            ["ages", "Other ages"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className="rh-tab"
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "notables" && (
        <>
          {alive.length === 0 && (
            <p className="rh-muted">
              No one whose name has come down to us is recorded in Rome in {formatYear(year)}. Try
              &ldquo;Other ages&rdquo;.
            </p>
          )}
          <ul className="rh-people">
            {alive.map((n) => {
              const spot = staged.find((s) => s.now.notable.id === n.notable.id);
              return (
                <NotableCard
                  key={n.notable.id}
                  n={n}
                  year={year}
                  api={api}
                  placed={spot ? { x: spot.x, z: spot.z, place: spot.place } : null}
                  onZoom={zoom}
                />
              );
            })}
          </ul>
          <p className="rh-fine">
            Named figures stand where the sources place them. Dates marked &ldquo;about&rdquo; are
            estimates; the kings follow tradition.
          </p>
        </>
      )}

      {tab === "citizens" && (
        <>
          <label className="rh-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, trade or activity"
              aria-label="Search residents"
            />
          </label>
          <p className="rh-fine">
            {citizens.total.toLocaleString()} residents followed · {citizens.outdoors.toLocaleString()} out of doors ·
            nearest first
          </p>
          <ul className="rh-people">
            {citizens.rows.map((c) => (
              <li key={c.index} className={c.out ? "rh-person" : "rh-person is-away"}>
                <button
                  type="button"
                  className="rh-person-main"
                  onClick={() => api.selectAgent(c.index, { fly: viewMode === "aerial" })}
                  title={`Open ${c.name}'s day and zoom to them`}
                >
                  <span className="rh-portrait">
                    <Icon name={c.out ? "walk" : "house"} size={18} />
                  </span>
                  <span className="rh-person-copy">
                    <b>{c.name}</b>
                    <span>
                      {c.occupation}
                      {c.rank ? ` · ${c.rank}` : ""}
                    </span>
                    <em>{c.activity}</em>
                    <small>
                      {capitalise(c.where)} · {Math.round(c.distance)} m away
                    </small>
                  </span>
                </button>
                {viewMode === "aerial" && (
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    title={`Follow ${c.name}`}
                    onClick={() => api.selectAgent(c.index, { fly: true, follow: true })}
                  >
                    <Icon name="eye" size={15} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          {citizens.rows.length === 0 && <p className="rh-muted">No one matches.</p>}
        </>
      )}

      {tab === "ages" && (
        <ul className="rh-people">
          {others.map((n: Notable) => {
            const target = yearInRome(n, minYear, maxYear);
            return (
              <li key={n.id} className="rh-person is-away">
                <div className="rh-person-main">
                  <span className="rh-portrait" data-sex={n.sex}>
                    <Icon name="hourglass" size={18} />
                  </span>
                  <span className="rh-person-copy">
                    <b>{n.name}</b>
                    <span>{n.title}</span>
                    <small>
                      {formatYear(n.born)} to {formatYear(n.died)}
                    </small>
                  </span>
                </div>
                {target !== null && (
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    onClick={() => onYear(target)}
                    title={`Rebuild the city as it stood in ${formatYear(target)}`}
                  >
                    {formatYear(target)}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// --- quests and inventory -----------------------------------------------------------------------------

export function QuestPanel({
  quests,
  activeId,
  year,
  viewMode,
  onAccept,
  onAbandon,
  onMore,
  onWalk,
}: {
  quests: Quest[];
  activeId: string | null;
  year: number;
  viewMode: ViewMode;
  onAccept: (id: string) => void;
  onAbandon: () => void;
  onMore: () => void;
  onWalk: () => void;
}) {
  const coin = coinName(year);
  if (viewMode !== "walk") {
    return (
      <>
        <p className="rh-lede">Errands are run on foot. Step down into the streets to take one.</p>
        <button type="button" className="rh-btn rh-btn--primary" onClick={onWalk}>
          <Icon name="walk" size={18} />
          <span>Walk the streets</span>
        </button>
      </>
    );
  }
  return (
    <>
      {quests.length === 0 && <p className="rh-muted">Looking for errands…</p>}
      <ul className="rh-quests">
        {quests.map((q) => {
          const active = q.id === activeId && q.state === "active";
          return (
            <li key={q.id} className="rh-quest rh-well" data-state={q.state}>
              <div className="rh-quest-head">
                <span className="rh-card-icon">
                  <Icon name={q.icon} size={22} />
                </span>
                <div>
                  <b>{q.title}</b>
                  <small>{q.giver}</small>
                </div>
                <span className="rh-quest-reward">
                  <Icon name="coins" size={15} /> {q.reward} {coin}
                </span>
              </div>
              <p>{q.brief}</p>
              <ol>
                {q.objectives.map((o) => (
                  <li key={o.id} className={o.done ? "is-done" : undefined}>
                    <Icon name={o.done ? "check" : "pin"} size={14} />
                    {o.text}
                    {o.need ? ` (${o.have ?? 0}/${o.need})` : ""}
                  </li>
                ))}
              </ol>
              {q.state === "done" ? (
                <em className="rh-live">Done</em>
              ) : active ? (
                <button type="button" className="rh-btn rh-btn--small" onClick={onAbandon}>
                  Set aside
                </button>
              ) : (
                <button type="button" className="rh-btn rh-btn--small rh-btn--primary" onClick={() => onAccept(q.id)}>
                  {activeId ? "Take this instead" : "Take it"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <button type="button" className="rh-btn" onClick={onMore}>
        <Icon name="scroll" size={17} />
        <span>Ask around for more</span>
      </button>
    </>
  );
}

export function InventoryPanel({ items }: { items: InventoryItem[] }) {
  const [picked, setPicked] = useState<string | null>(items[0]?.id ?? null);
  const item = items.find((i) => i.id === picked) ?? items[0];
  const slots = Math.max(12, Math.ceil(items.length / 4) * 4);
  return (
    <>
      <ul className="rh-inventory" aria-label="Inventory">
        {Array.from({ length: slots }, (_, i) => {
          const it = items[i];
          return (
            <li key={i}>
              {it ? (
                <button
                  type="button"
                  className="rh-slot rh-well"
                  aria-pressed={item?.id === it.id}
                  onClick={() => setPicked(it.id)}
                  title={it.name}
                >
                  <Icon name={it.icon} size={26} />
                  {it.qty > 1 && <span className="rh-slot-qty">{it.qty}</span>}
                </button>
              ) : (
                <span className="rh-slot rh-well is-empty" />
              )}
            </li>
          );
        })}
      </ul>
      {item && (
        <div className="rh-item">
          <b>
            {item.name}
            {item.qty > 1 ? ` × ${item.qty}` : ""}
          </b>
          <p>{item.note}</p>
        </div>
      )}
    </>
  );
}

// --- guided tour ----------------------------------------------------------------------------------------

export function TourPanel({
  tour,
  stop,
  onStop,
  onGuideTalk,
}: {
  tour: GuidedTourData | null;
  stop: number;
  onStop: (index: number) => void;
  onGuideTalk: () => void;
}) {
  if (!tour) return <p className="rh-muted">Loading the tour…</p>;
  const current = tour.stops[stop];
  return (
    <>
      <p className="rh-lede">
        <b>{tour.guide.name}</b>, {tour.guide.occupation} · stop {stop + 1} of {tour.stops.length}
      </p>
      <h3 className="rh-section-title">{current?.title}</h3>
      {current?.say.map((para) => (
        <p key={para} className="rh-note">
          {para}
        </p>
      ))}
      <div className="rh-toolbar">
        <button type="button" className="rh-btn rh-btn--small" onClick={() => onStop(stop - 1)}>
          <Icon name="back" size={15} />
          <span>Previous</span>
        </button>
        <button type="button" className="rh-btn rh-btn--small rh-btn--primary" onClick={() => onStop(stop)}>
          <Icon name="target" size={15} />
          <span>Fly here</span>
        </button>
        <button type="button" className="rh-btn rh-btn--small" onClick={() => onStop(stop + 1)}>
          <span>Next</span>
          <Icon name="chevron" size={15} />
        </button>
        <button type="button" className="rh-btn rh-btn--small" onClick={onGuideTalk}>
          <Icon name="talk" size={15} />
          <span>Talk to {tour.guide.name.split(" ")[0]}</span>
        </button>
      </div>
      <p className="rh-fine">The tour is set in AD 320.</p>
    </>
  );
}

// --- settings and menu --------------------------------------------------------------------------------

export function ThemePicker({ theme, onTheme }: { theme: HudThemeId; onTheme: (id: HudThemeId) => void }) {
  return (
    <div className="rh-themes" role="radiogroup" aria-label="Interface style">
      {HUD_THEMES.map((t) => (
        <button
          key={t.id}
          type="button"
          role="radio"
          aria-checked={theme === t.id}
          className="rh-theme-card rh-well"
          data-preview={t.id}
          onClick={() => onTheme(t.id)}
        >
          <span className="rh-theme-swatch" aria-hidden="true" />
          <b>{t.label}</b>
          <small>{t.genre}</small>
          <span>{t.blurb}</span>
        </button>
      ))}
    </div>
  );
}

export function SettingsPanel(props: {
  theme: HudThemeId;
  onTheme: (id: HudThemeId) => void;
  hour: number;
  onHour: (hour: number) => void;
  timeScale: number;
  onTimeScale: (scale: number) => void;
  showLabels: boolean;
  onShowLabels: (show: boolean) => void;
  showFlows: boolean;
  onShowFlows: (show: boolean) => void;
  sunbeams: number;
  onSunbeams: (value: number) => void;
  tiltShift: number;
  onTiltShift: (value: number) => void;
}) {
  return (
    <>
      <Section title="Interface style">
        <ThemePicker theme={props.theme} onTheme={props.onTheme} />
      </Section>
      <Section title="Time of day">
        <div className="rh-pills">
          {HOUR_PRESETS.map((h) => (
            <button
              key={h.id}
              type="button"
              className="rh-btn rh-btn--small"
              aria-pressed={Math.abs(props.hour - h.hour) < 0.4}
              onClick={() => props.onHour(h.hour)}
            >
              {h.label}
            </button>
          ))}
        </div>
        <label className="rh-field">
          <span>Hour</span>
          <input
            type="range"
            min="0"
            max="23.95"
            step="0.25"
            value={props.hour}
            onChange={(e) => props.onHour(parseFloat(e.target.value))}
          />
        </label>
        <div className="rh-pills" role="group" aria-label="Clock speed">
          {[1, 6, 24].map((s) => (
            <button
              key={s}
              type="button"
              className="rh-btn rh-btn--small"
              aria-pressed={props.timeScale === s}
              onClick={() => props.onTimeScale(s)}
            >
              {s}× clock
            </button>
          ))}
        </div>
      </Section>
      <Section title="On the map">
        <div className="rh-pills">
          <button type="button" className="rh-btn rh-btn--small" aria-pressed={props.showLabels} onClick={() => props.onShowLabels(!props.showLabels)}>
            <Icon name="tag" size={15} />
            <span>Place names</span>
          </button>
          <button type="button" className="rh-btn rh-btn--small" aria-pressed={props.showFlows} onClick={() => props.onShowFlows(!props.showFlows)}>
            <Icon name="routes" size={15} />
            <span>Trade routes</span>
          </button>
        </div>
      </Section>
      <Section title="Picture">
        <label className="rh-field">
          <span>Sunbeams {Math.round(props.sunbeams * 100)}%</span>
          <input
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={props.sunbeams}
            onChange={(e) => props.onSunbeams(parseFloat(e.target.value))}
          />
        </label>
        <label className="rh-field">
          <span>Miniature blur {Math.round(props.tiltShift * 100)}%</span>
          <input
            type="range"
            min="0"
            max="0.9"
            step="0.02"
            value={props.tiltShift}
            onChange={(e) => props.onTiltShift(parseFloat(e.target.value))}
          />
        </label>
      </Section>
    </>
  );
}

export function MenuPanel({
  viewMode,
  onViewMode,
  onPanel,
  onOpenTimeMachine,
  onHideHud,
  onClose,
  theme,
  onTheme,
}: {
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  onPanel: (id: HudPanelId) => void;
  onOpenTimeMachine: () => void;
  onHideHud: () => void;
  onClose: () => void;
  theme: HudThemeId;
  onTheme: (id: HudThemeId) => void;
}) {
  return (
    <>
      <div className="rh-menu-list">
        <button type="button" className="rh-btn rh-btn--primary rh-btn--wide" onClick={onClose}>
          <Icon name="play" size={18} />
          <span>Return to Rome</span>
        </button>
        <button
          type="button"
          className="rh-btn rh-btn--wide"
          onClick={() => {
            onViewMode(viewMode === "aerial" ? "walk" : "aerial");
            onClose();
          }}
        >
          <Icon name={viewMode === "aerial" ? "walk" : "eagle"} size={18} />
          <span>{viewMode === "aerial" ? "Walk the streets" : "Rise to the bird's-eye view"}</span>
        </button>
        <button type="button" className="rh-btn rh-btn--wide" onClick={onOpenTimeMachine}>
          <Icon name="hourglass" size={18} />
          <span>Time control</span>
        </button>
        <button type="button" className="rh-btn rh-btn--wide" onClick={() => onPanel("tour")}>
          <Icon name="flag" size={18} />
          <span>Guided tour</span>
        </button>
        <button type="button" className="rh-btn rh-btn--wide" onClick={() => onPanel("settings")}>
          <Icon name="gear" size={18} />
          <span>Display and clock</span>
        </button>
        <button type="button" className="rh-btn rh-btn--wide" onClick={onHideHud}>
          <Icon name="eye" size={18} />
          <span>Hide the interface (H brings it back)</span>
        </button>
      </div>
      <Section title="Interface style">
        <ThemePicker theme={theme} onTheme={onTheme} />
      </Section>
      <Section title="Other worlds">
        <div className="rh-pills">
          <Link href="/" className="rh-btn rh-btn--small">
            Villa Rustica
          </Link>
          <Link href="/art-db" className="rh-btn rh-btn--small">
            Art Database
          </Link>
        </div>
      </Section>
    </>
  );
}
