"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

export type RomeLoadStage = "plan" | "era" | "scene";

interface RomeLoadingScreenProps {
  year: number;
  stage: RomeLoadStage;
  failed: boolean;
  onRetry: () => void;
}

interface EraLoadingLore {
  eraTitle: string;
  latinSubtitle: string;
  stageLines: Record<RomeLoadStage, string>;
  chronicles: string[];
}

function toRomanNumeral(num: number): string {
  const n = Math.max(1, Math.min(3999, Math.round(num)));
  const table: [number, string][] = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let rem = n;
  let out = "";
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

function formatYearBanner(year: number): { calendar: string; auc: string } {
  const y = Math.round(year);
  const calendar = y < 0 ? `${Math.abs(y)} BC` : y === 0 ? "1 AD" : `AD ${y}`;
  const aucNum = y < 0 ? 754 + y : 753 + y;
  const auc =
    aucNum >= 1 ? `A·V·C ${toRomanNumeral(aucNum)}` : "ANTE VRBEM CONDITAM";
  return { calendar, auc };
}

function loreForYear(year: number): EraLoadingLore {
  if (year < -509) {
    return {
      eraTitle: "Archaic Rome of the Seven Hills",
      latinSubtitle: "Septimontium · Tiber Ford & Palatine Hearths",
      stageLines: {
        plan: "Surveying the Palatine ridge and the Tiber marshland…",
        era: "Raising timber-and-thatch huts, sacred groves, and the wooden Pons Sublicius…",
        scene: "Lighting hearth fires and waking shepherds along the Via Salaria…",
      },
      chronicles: [
        "Before marble forums, timber huts crown the Palatine while salt caravans ford the Tiber below the island.",
        "Drainage ditches begin to dry the Forum marsh between the Capitoline citadel and the Velian ridge.",
        "Pastoral clans trade wool, salt, and bronze along dirt tracks linking the Seven Hills.",
      ],
    };
  }
  if (year < -27) {
    const isIdes = Math.round(year) === -44;
    return {
      eraTitle: isIdes ? "Late Republican Rome · March 44 BC" : "The Roman Republic",
      latinSubtitle: isIdes
        ? "Consulship of C. Julius Caesar & M. Antonius"
        : "Senatus Populusque Romanus · Servian Walls & Forum Romanum",
      stageLines: {
        plan: "Unrolling the censor’s survey of the Republic’s wards and tribes…",
        era: "Dressing the Forum Romanum, Rostra, Servian walls, and Campus Martius…",
        scene: "Opening tabernae shutters and gathering citizens along the Via Sacra…",
      },
      chronicles: [
        isIdes
          ? "March 44 BC: Senators, lictors, and citizens crowd the Forum Romanum as Caesar prepares to convene the Senate at Pompey’s Curia."
          : "Along the Via Sacra and Argiletum, money-changers, scribes, and bakers open timber shutters at the first Roman hour.",
        "Tufa blocks of the Servian Wall ring the Seven Hills while marble porticoes rise across the floodplains of the Campus Martius.",
        "Basalt paving stones of the Via Appia carry grain carts, mules, and travelers through the southern gates into the city.",
      ],
    };
  }
  if (year < 476) {
    return {
      eraTitle: year >= 284 ? "Late Antique Imperial Rome" : "Imperial Rome at its Zenith",
      latinSubtitle:
        year >= 275
          ? "Quattuordecim Regiones · Inside the Aurelian Walls"
          : "Caput Mundi · Fourteen Augustan Regions",
      stageLines: {
        plan: "Consulting the Forma Urbis Romae marble street plan…",
        era: "Erecting the Imperial Fora, Pantheon, Saepta Julia, baths, and aqueducts…",
        scene: "Opening the markets, filling the fountains, and waking thousands of citizens…",
      },
      chronicles: [
        "Eleven stone aqueducts pour cool Sabine spring water into public nymphaea, imperial thermae, and neighborhood fountains across all fourteen regions.",
        "Inside the Saepta Julia and the Forum Romanum, silk merchants, booksellers, advocates, and patrician retainers keep pace with the solar horae.",
        "Brick-and-travertine insulae rise four and five storeys above bustling ground-floor thermopolia, bakeries, and artisan workshops.",
      ],
    };
  }
  return {
    eraTitle: year >= 1143 ? "Medieval Commune of Rome" : "Medieval Rome of the Rioni",
    latinSubtitle: "Abitato in the Tiber Bend · Guilds, Towers & Pilgrim Roads",
    stageLines: {
      plan: "Tracing the rioni wards, pilgrim itineraries, and river crossings…",
      era: "Raising noble brick tower-houses, parish basilicas, and weathered classical ruins…",
      scene: "Ringing the morning bells and opening workshops across Parione and Trastevere…",
    },
    chronicles: [
      "The living city clusters within the Tiber bend (the Abitato), while vineyards, pastures, and monumental ruins quiet the ancient outer hills.",
      "Brick tower-houses of rival baronial clans overlook tight guild alleys of smiths, bakers, stone-cutters, and wool-dyers.",
      "Pilgrims cross Ponte Sant’Angelo toward Old St. Peter’s while river barges unload timber, oil, and grain along the Ripa.",
    ],
  };
}

const STAGE_STEPS: { id: RomeLoadStage; numeral: string; label: string }[] = [
  { id: "plan", numeral: "I", label: "Forma Urbis" },
  { id: "era", numeral: "II", label: "Seven Hills" },
  { id: "scene", numeral: "III", label: "Citizens" },
];

function subscribeReducedMotion(cb: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

function useTypedText(
  text: string,
  stepMs: number,
  stepChars: number,
  instant: boolean
): number {
  const [progress, setProgress] = useState<{ source: string; count: number }>(
    () => ({ source: text, count: 0 })
  );

  useEffect(() => {
    if (instant) return;
    const id = window.setInterval(() => {
      setProgress((prev) => {
        const base = prev.source === text ? prev.count : 0;
        if (base >= text.length) {
          window.clearInterval(id);
          return { source: text, count: text.length };
        }
        return { source: text, count: Math.min(text.length, base + stepChars) };
      });
    }, stepMs);
    return () => window.clearInterval(id);
  }, [text, stepMs, stepChars, instant]);

  if (instant) return text.length;
  return progress.source === text ? progress.count : 0;
}

export function RomeLoadingScreen({
  year,
  stage,
  failed,
  onRetry,
}: RomeLoadingScreenProps) {
  const banner = useMemo(() => formatYearBanner(year), [year]);
  const lore = useMemo(() => loreForYear(year), [year]);
  const stageIndex = STAGE_STEPS.findIndex((s) => s.id === stage);
  const targetStageText = lore.stageLines[stage];
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const [chronicleIdx, setChronicleIdx] = useState(0);
  const headingText = "LOADING ROME";
  const activeChronicle = lore.chronicles[chronicleIdx % lore.chronicles.length];

  const typedTitleCount = useTypedText(headingText, 52, 1, reducedMotion);
  const typedStageCount = useTypedText(targetStageText, 22, 1, reducedMotion);
  const typedLoreCount = useTypedText(activeChronicle, 24, 2, reducedMotion);

  // Rotate era-specific historical chronicles gently every ~5.8s while loading
  useEffect(() => {
    const rotateId = window.setInterval(() => {
      setChronicleIdx((idx) => (idx + 1) % lore.chronicles.length);
    }, 5800);
    return () => window.clearInterval(rotateId);
  }, [lore.chronicles.length]);

  return (
    <div
      role={failed ? "alert" : "status"}
      aria-live={failed ? "assertive" : "polite"}
      className="glade-loader rome-loader"
    >
      <div className="rome-loader-tablet">
        <div className="rome-loader-inner">
          <div className="rome-loader-crest" aria-hidden="true">
            <svg viewBox="0 0 160 44" width="128" height="36" fill="none">
              <path
                d="M28 34 C19 26 19 14 30 8 M33 36 C25 29 26 18 35 12 M39 37 C33 32 34 23 40 18"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <path
                d="M132 34 C141 26 141 14 130 8 M127 36 C135 29 134 18 125 12 M121 37 C127 32 126 23 120 18"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
              />
              <line x1="46" y1="36" x2="114" y2="36" stroke="currentColor" strokeWidth="0.9" opacity="0.5" />
              <text
                x="80"
                y="26"
                textAnchor="middle"
                fill="currentColor"
                fontSize="11.5"
                fontFamily="Cinzel, Georgia, serif"
                letterSpacing="3.2"
              >
                S·P·Q·R
              </text>
            </svg>
          </div>

          <div className="rome-loader-date">
            <span>{banner.calendar}</span>
            <span className="rome-loader-dot" aria-hidden="true">·</span>
            <span>{banner.auc}</span>
          </div>

          <h1 className="rome-loader-title" aria-label={headingText}>
            <span>{headingText.slice(0, typedTitleCount)}</span>
            {!failed && typedTitleCount < headingText.length && (
              <span className="rome-loader-caret" aria-hidden="true" />
            )}
          </h1>

          <p className="rome-loader-era">
            <strong>{lore.eraTitle}</strong>
            <span>{lore.latinSubtitle}</span>
          </p>

          <div className="rome-loader-rule" aria-hidden="true" />

          {failed ? (
            <div className="rome-loader-error">
              <p>
                The gates of Rome could not be opened. Check your connection and try again.
              </p>
              <button
                type="button"
                className="glade-btn glade-btn-accent"
                onClick={onRetry}
              >
                Retry Loading Rome
              </button>
            </div>
          ) : (
            <>
              <div className="rome-loader-stage-line">
                <span className="rome-loader-stylus" aria-hidden="true">❖</span>
                <span className="rome-loader-typed">
                  {targetStageText.slice(0, typedStageCount)}
                  <span className="rome-loader-caret" aria-hidden="true" />
                </span>
              </div>

              <ol className="rome-loader-steps" aria-label="City reconstruction progress">
                {STAGE_STEPS.map((s, idx) => {
                  const state =
                    idx < stageIndex ? "done" : idx === stageIndex ? "active" : "pending";
                  return (
                    <li key={s.id} className={`rome-loader-step is-${state}`}>
                      <span className="rome-loader-step-num">{s.numeral}</span>
                      <span className="rome-loader-step-lbl">{s.label}</span>
                    </li>
                  );
                })}
              </ol>

              <p className="rome-loader-chronicle" aria-live="off">
                {activeChronicle.slice(0, typedLoreCount)}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
