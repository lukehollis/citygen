"use client";

// The bodies of the HUD's panels: world status, economy, resources, map, people, quests, inventory,
// guided tour, display settings and the main menu. Each is a plain function of data computed in
// worldModel.ts from the running city.
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  getMemoryByRef,
  subscribeConversationMemory,
} from "@/worlds/cities/api/conversationMemory";
import { formatYear, toLocal } from "@/worlds/cities/engine";
import type { HudThemeId } from "./hudThemes";
import { HISTORICAL_EVENTS } from "./historicalEvents";
import type { GuidedTourData, HudApi, HudPanelId, HudPlace, ViewMode } from "./hudTypes";
import { Icon, type IconName } from "./icons";
import { ItemIcon } from "./ItemIcon";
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
      <div className="rh-meter-track" aria-hidden="true">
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

      {status.living && (
        <Section title="Governance & Military Garrison">
          <p className="rh-note">
            <b>{status.living.governance.regimeLabel}</b> — Commanded by{" "}
            {status.living.governance.commanderTitle}.
          </p>
          <dl className="rh-stats">
            <Stat
              label="Urban garrison"
              value={`c. ${status.living.governance.estimatedGarrisonStrength.toLocaleString()}`}
              note={`${status.living.garrisonCount} soldiers active on patrol`}
            />
            <Stat
              label="Treasury"
              value={status.living.treasuryName}
              note={
                status.living.militaryPayrollTodayBase > 0
                  ? `Stipendium today: ${status.living.militaryPayrollTodayFormatted}`
                  : "Unpaid hill-clan hearth levy"
              }
            />
            <Stat
              label="Calendar & Season"
              value={`${status.living.calendar.seasonLabel}`}
              note={`${status.living.calendar.dayLabel}${status.living.calendar.mareClausum ? " · Mare Clausum" : ""}`}
            />
            <Stat
              label="Currency & Prices"
              value={status.living.coinage.eraLabel}
              note={`Price index ${status.living.priceIndexPct}%`}
            />
          </dl>
          {status.living.corpsBreakdown.length > 0 && (
            <ul className="rh-list">
              {status.living.corpsBreakdown.map((corps) => (
                <li key={corps.corpsId}>
                  <div className="rh-list-main">
                    <b>{corps.corpsName}</b>
                    <span>
                      c. {corps.estimatedStrength.toLocaleString()} troops · {corps.agents} simulated ·{" "}
                      {corps.payTier}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="rh-fine">{status.living.governance.doctrineNote}</p>
        </Section>
      )}

      <Section title="Chronicle">
        {status.events.length === 0 && <p className="rh-muted">No recorded events within forty years.</p>}
        <ul className="rh-list rh-list--keyed">
          {status.events.map((ev) => {
            const now = status.year >= ev.year && status.year <= (ev.to ?? ev.year);
            const visitable = ev.year >= minYear && ev.year <= maxYear && ev.year !== status.year;
            return (
              <li key={`${ev.year}-${ev.title}`} className={now ? "is-now" : undefined}>
                <span className="rh-list-key">{formatYear(ev.year)}</span>
                <div className="rh-list-main">
                  <b>{ev.title}</b>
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
        {eco.living && (
          <>
            <Stat
              label="Daily market volume"
              value={eco.living.totalTradeVolumeFormatted}
              note={`${eco.living.transactionsToday.toLocaleString()} live tx · ${eco.living.deliveriesToday} restocks`}
            />
            <Stat
              label="Price index & Currency"
              value={`${eco.living.priceIndexPct}%`}
              note={`${eco.living.coinage.eraLabel}${eco.living.calendar.mareClausum ? " · Winter Mare Clausum" : ""}`}
            />
            <Stat
              label="Customs & Banking"
              value={eco.living.customsRevenueTodayFormatted}
              note={`${eco.living.customsTaxLabel.split(" (")[0]} · Banking ${eco.living.bankingVolumeTodayFormatted}`}
            />
            <Stat
              label="Military stipendium"
              value={eco.living.militaryPayrollTodayFormatted}
              note={`${eco.living.treasuryName} · ${eco.living.garrisonCount} on duty`}
            />
            {eco.living.annonaOfficeName && (
              <Stat
                label="State Annona dole"
                value={`${eco.living.annonaRationsToday.toLocaleString()} rations`}
                note={eco.living.annonaOfficeName}
              />
            )}
            <Stat
              label="Living society"
              value={`${eco.living.socialEdgeCount.toLocaleString()} ties`}
              note={`${eco.living.salutatioQueues} salutatio · ${eco.living.outdoorClusterPairs} street talks · ${eco.living.stockoutsToday} stockouts`}
            />
          </>
        )}
      </dl>
      {eco.living?.coinage.crisisLabel && (
        <div className="rh-alert" role="status">
          <Icon name="scales" size={18} />
          <span>
            <b>{eco.living.coinage.crisisLabel}</b> — nominal prices at {eco.living.priceIndexPct}% of
            baseline ({eco.living.calendar.dayLabel})
          </span>
        </div>
      )}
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
                  <span className="rh-bar-track">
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
                <span className="rh-bar-track">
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
        <ul className="rh-list rh-list--icons">
          {eco.goods.map((g) => (
            <li key={g.id}>
              <span className="rh-list-key">
                <ItemIcon
                  goodId={g.id}
                  year={status.year}
                  fallbackIcon={GOOD_ICONS[g.id] ?? "sack"}
                  size={28}
                />
              </span>
              <div className="rh-list-main">
                <b>{capitalise(g.label)}</b>
                <span>
                  {g.routes} {g.routes === 1 ? "route" : "routes"} · from {g.sources.slice(0, 2).join(", ")}
                </span>
              </div>
              <span className="rh-list-count" title="Deliveries this year">
                {g.places}
              </span>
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
      <div className="rh-bigmap">
        <MiniMap
          api={api}
          theme={theme}
          year={year}
          eraId={eraId}
          size={392}
          span={span}
          follow={spanId === "city" ? "city" : viewMode === "walk" ? "player" : "view"}
          waypoint={waypoint}
          label="Plan of Rome in the year shown. Click to move the camera, double-click to go down and walk there."
          onPick={
            viewMode === "aerial"
              ? (x, z) => api.flyTo({ x, z, distance: Math.max(160, span * 0.18), pitch: -42, heading: 24 })
              : undefined
          }
          onDrop={viewMode === "aerial" ? (x, z) => api.exploreAt({ x, z }) : undefined}
        />
      </div>
      <p className="rh-fine">
        {viewMode === "aerial"
          ? "Click or drag on the plan to move the camera; double-click to go down and walk there. Stars mark named figures; dots are residents out of doors."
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
  const mem = getMemoryByRef(`notable-${who.id}`);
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
          {placed && (
            <small>
              At {placed.place}
              {mem && mem.messageCount > 0
                ? ` · remembers you (${mem.messageCount} ${mem.messageCount === 1 ? "msg" : "msgs"})`
                : ""}
            </small>
          )}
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
  const [, setMemoryTick] = useState(0);

  useEffect(() => {
    return subscribeConversationMemory(() => setMemoryTick((t) => t + 1));
  }, []);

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
      {/* the famous people of this year first; the people living nearby and the famous of other ages sit one
          step inside, each with its own way back (never a row of tabs) */}
      {tab !== "notables" && (
        <div className="rh-subhead">
          <button type="button" className="rh-panel-back" onClick={() => setTab("notables")} aria-label="Back to famous people">
            <Icon name="back" size={15} />
          </button>
          <b>{tab === "citizens" ? "People living nearby" : "Famous Romans of other years"}</b>
        </div>
      )}

      {tab === "notables" && (
        <>
          {alive.length === 0 && (
            <p className="rh-muted">
              No one whose name has come down to us is recorded in Rome in {formatYear(year)}. Try
              &ldquo;Famous Romans of other years&rdquo; below.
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
          <nav className="rh-panel-more" aria-label="More people">
            <button type="button" onClick={() => setTab("citizens")}>
              <Icon name="walk" size={15} />
              People living nearby
              <Icon name="chevron" size={13} />
            </button>
            <button type="button" onClick={() => setTab("ages")}>
              <Icon name="hourglass" size={15} />
              Famous Romans of other years ({others.length})
              <Icon name="chevron" size={13} />
            </button>
          </nav>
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
            {citizens.rows.map((c) => {
              const mem = getMemoryByRef(c.ref);
              return (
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
                        {mem && mem.messageCount > 0
                          ? ` · remembers you (${mem.messageCount})`
                          : ""}
                      </small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="rh-btn rh-btn--small"
                    title={mem && mem.messageCount > 0 ? `Continue talking with ${c.name}` : `Talk with ${c.name}`}
                    onClick={() => api.talkToAgent(c.index)}
                  >
                    <Icon name="talk" size={15} />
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
              );
            })}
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
  // one filled button at most: the first errand on offer when none is in hand
  const firstOffer = quests.find((q) => q.state === "offered")?.id;
  return (
    <>
      {quests.length === 0 && <p className="rh-muted">Looking for errands…</p>}
      <ul className="rh-errands">
        {quests.map((q) => {
          const active = q.id === activeId && q.state === "active";
          return (
            <li key={q.id} className={active ? "rh-errand is-on" : "rh-errand"} data-state={q.state}>
              {active && <span className="rh-flag">In hand</span>}
              <header>
                <h3>{q.title}</h3>
                <span className="rh-pay">
                  {q.reward} {coin}
                </span>
              </header>
              <span className="rh-who">{q.giver}</span>
              <p>{q.brief}</p>
              <ol className="rh-steps">
                {q.objectives.map((o) => (
                  <li key={o.id} className={o.done ? "is-done" : undefined}>
                    <Icon name={o.done ? "check" : "pin"} size={14} />
                    <span>
                      {o.text}
                      {o.need ? ` (${o.have ?? 0}/${o.need})` : ""}
                    </span>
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
                <button
                  type="button"
                  className={
                    !activeId && q.id === firstOffer
                      ? "rh-btn rh-btn--small rh-btn--primary"
                      : "rh-btn rh-btn--small"
                  }
                  onClick={() => onAccept(q.id)}
                >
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

export function InventoryPanel({
  items,
  picked: pickedProp,
  onPick,
}: {
  items: InventoryItem[];
  /** the slot chosen on the satchel bar, when the bar and this panel share one selection */
  picked?: string | null;
  onPick?: (id: string) => void;
}) {
  const [own, setOwn] = useState<string | null>(items[0]?.id ?? null);
  const picked = pickedProp !== undefined ? pickedProp : own;
  const setPicked = (id: string) => {
    setOwn(id);
    onPick?.(id);
  };
  const item = items.find((i) => i.id === picked) ?? items[0];
  const slots = Math.max(15, Math.ceil(items.length / 5) * 5);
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
                  className="rh-slot"
                  aria-pressed={item?.id === it.id}
                  onClick={() => setPicked(it.id)}
                  title={it.name}
                >
                  <ItemIcon itemId={it.id} name={it.name} fallbackIcon={it.icon} size={38} />
                  {it.qty > 1 && <span className="rh-slot-qty">{it.qty}</span>}
                </button>
              ) : (
                <span className="rh-slot is-empty" />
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

export function SettingsPanel(props: {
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
  onReplayGuide,
  onHideHud,
  onClose,
}: {
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  onPanel: (id: HudPanelId) => void;
  onOpenTimeMachine: () => void;
  onReplayGuide: () => void;
  onHideHud: () => void;
  onClose: () => void;
}) {
  const rows: { icon: IconName; label: string; hint?: string; run: () => void }[] = [
    { icon: "play", label: "Return to Rome", hint: "Esc", run: onClose },
    { icon: "flame", label: `Historical Events (${HISTORICAL_EVENTS.length})`, hint: "C", run: () => onPanel("events") },
    {
      icon: "compass",
      label: "Replay Aurelia's Guide",
      hint: "G",
      run: () => {
        onClose();
        onReplayGuide();
      },
    },
    {
      icon: viewMode === "aerial" ? "walk" : "eagle",
      label: viewMode === "aerial" ? "Walk the streets" : "Rise to the bird's-eye view",
      hint: "Tab",
      run: () => {
        onViewMode(viewMode === "aerial" ? "walk" : "aerial");
        onClose();
      },
    },
    { icon: "hourglass", label: "Time control", hint: "T", run: onOpenTimeMachine },
    { icon: "laurel", label: "State of the city", run: () => onPanel("status") },
    { icon: "scales", label: "Economy", run: () => onPanel("economy") },
    { icon: "amphora", label: "Resources", run: () => onPanel("resources") },
    { icon: "map", label: "Map", hint: "M", run: () => onPanel("map") },
    { icon: "people", label: "People", run: () => onPanel("people") },
    { icon: "scroll", label: "Errands", run: () => onPanel("quests") },
    { icon: "helmet", label: "Armory & Satchel", hint: "I", run: () => onPanel("inventory") },
    { icon: "colosseum", label: "Colosseum & Arena", hint: "K", run: () => onPanel("arena") },
    { icon: "flag", label: "Guided tour", run: () => onPanel("tour") },
    { icon: "gear", label: "Display and clock", run: () => onPanel("settings") },
    { icon: "eye", label: "Hide the interface", hint: "H", run: onHideHud },
  ];
  return (
    <>
      <ul className="rh-menu">
        {rows.map((r) => (
          <li key={r.label}>
            <button type="button" onClick={r.run}>
              <Icon name={r.icon} size={18} />
              <span>{r.label}</span>
              {r.hint && <kbd>{r.hint}</kbd>}
            </button>
          </li>
        ))}
      </ul>
      {process.env.NEXT_PUBLIC_ROOT_WORLD === "rome" ? (
        <Section title="Mused">
          <div className="rh-pills">
            <a href="https://mused.com/city/" className="rh-btn rh-btn--small">
              All Cities on Mused
            </a>
            <a href="https://mused.com/" className="rh-btn rh-btn--small">
              Mused Home
            </a>
          </div>
        </Section>
      ) : (
        <Section title="Other worlds">
          <div className="rh-pills">
            <Link href="/" className="rh-btn rh-btn--small">
              Villa Rustica
            </Link>
            <Link href="/art-db" className="rh-btn rh-btn--small">
              Art Database
            </Link>
            <Link href="/items" className="rh-btn rh-btn--small">
              Roman Items (240)
            </Link>
          </div>
        </Section>
      )}
    </>
  );
}
