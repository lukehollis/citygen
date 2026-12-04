"use client";

// The detail panel for a monument: what opens when you click its label on the city.
// Pictures first (the article's lead image, then old engravings, plans and reconstructions, then
// more photographs), each with its author, licence and a link to its file page. Then the city
// plan's own account and dates, the opening of the Wikipedia article marked as such, and the
// sources the plan cites for the place. Everything shown says where it comes from.
import React, { useEffect, useState } from "react";
import { formatYear, type CityPlan, type MusedCitySceneController } from "@/worlds/cities/engine";
import { Icon } from "./icons";
import { loadPlaceWiki, type PlaceWiki } from "./placeInfo";

type Site = MusedCitySceneController["city"]["sites"][number];

const SOURCE_KINDS: Record<string, string> = {
  ancient_text: "ancient text",
  archive: "archive",
  dataset: "dataset",
  excavation: "excavation report",
  map: "map",
  reconstruction: "reconstruction",
  reference: "reference work",
  scholarship: "scholarship",
  survey: "survey",
  web: "web",
};

const words = (s: string) => s.replace(/[_-]+/g, " ");

function longDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

export default function PlaceDetail({
  site,
  plan,
  year,
  onInterior,
}: {
  site: Site;
  plan: CityPlan | null;
  year: number;
  onInterior?: () => void;
}) {
  const landmark = plan?.landmarks?.find((l) => l.id === site.id);
  const wikidata = landmark?.wikidata;
  // undefined while it is being read, null when there is nothing to show
  const [wiki, setWiki] = useState<PlaceWiki | null | undefined>(wikidata ? undefined : null);
  const [pick, setPick] = useState(0);

  useEffect(() => {
    if (!wikidata) return;
    let alive = true;
    void loadPlaceWiki(wikidata).then((found) => {
      if (alive) setWiki(found);
    });
    return () => {
      alive = false;
    };
  }, [wikidata]);

  const y = Math.round(year);
  const ruined = site.ruin !== undefined && y >= site.ruin;
  const standing = site.to > 2050;
  const images = wiki?.images ?? [];
  const hero = images[pick] ?? images[0];
  const sources = (plan?.sources ?? []).filter((s) => s.id && (landmark?.cite ?? site.cite ?? []).includes(s.id));
  const size =
    landmark?.length_m && landmark.width_m
      ? `${Math.round(landmark.length_m)} × ${Math.round(landmark.width_m)} m${
          landmark.height_m ? `, ${Math.round(landmark.height_m)} m high` : ""
        }`
      : null;

  return (
    <div className="rh-place">
      <p className="rh-place-kind">
        {words(site.type)} · {formatYear(site.built)} to {standing ? "the present" : formatYear(site.to)}
        {ruined ? " · in ruin now" : ""}
      </p>

      {hero && (
        <figure className="rh-place-hero">
          <a href={hero.page} target="_blank" rel="noreferrer" title="Open this picture's page on Wikimedia Commons">
            {/* a remote Wikimedia thumbnail, already sized by its API: the Next image optimiser is not set up for that host */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={hero.thumb}
              width={hero.width}
              height={hero.height}
              alt={hero.caption || site.name}
              decoding="async"
            />
          </a>
          <figcaption>
            {hero.caption && <span>{hero.caption}</span>}
            <small>
              {hero.author} ·{" "}
              {hero.licenceUrl ? (
                <a href={hero.licenceUrl} target="_blank" rel="noreferrer">
                  {hero.licence}
                </a>
              ) : (
                hero.licence
              )}{" "}
              ·{" "}
              <a href={hero.page} target="_blank" rel="noreferrer">
                Wikimedia Commons
              </a>
            </small>
          </figcaption>
        </figure>
      )}
      {images.length > 1 && (
        <ul className="rh-place-thumbs" aria-label="More pictures">
          {images.map((im, i) => (
            <li key={im.file}>
              <button
                type="button"
                aria-pressed={i === pick}
                aria-label={im.caption || im.file.replace(/^File:/, "")}
                title={`${im.caption || im.file.replace(/^File:/, "")} — ${im.author}, ${im.licence}`}
                onClick={() => setPick(i)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={im.thumb} alt="" loading="lazy" decoding="async" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {wiki === undefined && <p className="rh-muted">Looking for pictures and a summary…</p>}

      <p className="rh-place-text">{landmark?.description ?? site.description ?? "A landmark of the city."}</p>

      {onInterior && (
        <div className="rh-toolbar">
          <button type="button" className="rh-btn rh-btn--small rh-btn--primary" onClick={onInterior}>
            <Icon name="house" size={15} />
            <span>Go inside</span>
          </button>
        </div>
      )}

      <dl className="rh-place-facts">
        {landmark?.begun !== undefined && landmark.begun !== site.built && (
          <div>
            <dt>Begun</dt>
            <dd>{formatYear(landmark.begun)}</dd>
          </div>
        )}
        <div>
          <dt>Built</dt>
          <dd>{formatYear(site.built)}</dd>
        </div>
        {site.ruin !== undefined && (
          <div>
            <dt>In ruin</dt>
            <dd>from {formatYear(site.ruin)}</dd>
          </div>
        )}
        <div>
          <dt>Stood</dt>
          <dd>{standing ? "still standing" : `until ${formatYear(site.to)}`}</dd>
        </div>
        {(landmark?.material || landmark?.order) && (
          <div>
            <dt>Built of</dt>
            <dd>
              {[landmark.material && words(landmark.material), landmark.order && `${words(landmark.order)} order`]
                .filter(Boolean)
                .join(" · ")}
            </dd>
          </div>
        )}
        {size && (
          <div>
            <dt>Size</dt>
            <dd>{size}</dd>
          </div>
        )}
        {(landmark?.dating || landmark?.dating_note) && (
          <div>
            <dt>Dating</dt>
            <dd>
              {landmark.dating ? <b>{words(landmark.dating)}</b> : null}
              {landmark.dating && landmark.dating_note ? ": " : ""}
              {landmark.dating_note}
            </dd>
          </div>
        )}
      </dl>

      {wiki && (
        <section className="rh-section">
          <h3 className="rh-section-title">From Wikipedia</h3>
          <blockquote className="rh-place-quote" cite={wiki.url}>
            {wiki.extract}
          </blockquote>
          <p className="rh-fine">
            &ldquo;
            <a href={wiki.url} target="_blank" rel="noreferrer">
              {wiki.title}
            </a>
            &rdquo;, Wikipedia, read {longDate(wiki.retrieved)}. Text by Wikipedia contributors,{" "}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
              CC BY-SA 4.0
            </a>
            .
          </p>
        </section>
      )}
      {wiki === null && wikidata && (
        <p className="rh-fine">Pictures and the Wikipedia summary could not be loaded just now.</p>
      )}

      {sources.length > 0 && (
        <section className="rh-section">
          <h3 className="rh-section-title">Sources for this place</h3>
          <ol className="rh-place-sources">
            {sources.map((s) => (
              <li key={s.id}>
                <span>
                  {s.author ? `${s.author}, ` : ""}
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noreferrer">
                      <cite>{s.title}</cite>
                    </a>
                  ) : (
                    <cite>{s.title}</cite>
                  )}
                  {s.year !== undefined ? ` (${s.year < 1000 ? formatYear(s.year) : s.year})` : ""}
                </span>
                {s.kind && <small>{SOURCE_KINDS[s.kind] ?? words(s.kind)}</small>}
              </li>
            ))}
          </ol>
          <p className="rh-fine">
            The account and dates above are the city plan&rsquo;s own, compiled from these works.
          </p>
        </section>
      )}
    </div>
  );
}
