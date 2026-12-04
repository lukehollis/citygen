"use client";

// Hand-crafted animated Tiny Glade gouache miniature figurine of Aurelia Severa —
// baker of the Subura and your bottom-screen guide across Rome's eras and live events.
import React from "react";

export type AureliaMood = "welcome" | "point" | "drama" | "proud" | "idle";

export function AureliaMiniFigure({
  mood = "idle",
  speaking = false,
  size = 68,
}: {
  mood?: AureliaMood;
  speaking?: boolean;
  size?: number;
}) {
  const waving = mood === "welcome" || mood === "proud";
  const pointing = mood === "point";
  const dramatic = mood === "drama";

  return (
    <svg
      className={`rh-aurelia-svg is-mood-${mood}${speaking ? " is-speaking" : ""}`}
      width={size}
      height={Math.round(size * 1.16)}
      viewBox="0 0 84 98"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <radialGradient id="aurGlow" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stopColor="#f0c869" stopOpacity="0.32" />
          <stop offset="70%" stopColor="#d9b062" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#d9b062" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="aurStola" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b84a42" />
          <stop offset="100%" stopColor="#842e29" />
        </linearGradient>
        <linearGradient id="aurPalla" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3c5273" />
          <stop offset="100%" stopColor="#26354d" />
        </linearGradient>
        <linearGradient id="aurSkin" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f2cba5" />
          <stop offset="100%" stopColor="#dfae83" />
        </linearGradient>
        <linearGradient id="aurLoaf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#e8b86a" />
          <stop offset="100%" stopColor="#b97b36" />
        </linearGradient>
      </defs>

      {/* Warm golden miniature pedestal aura */}
      <circle cx="42" cy="52" r="38" fill="url(#aurGlow)" />
      {/* Grounded stone shadow disc */}
      <ellipse cx="42" cy="91" rx="22" ry="5" fill="#0d0605" fillOpacity="0.55" />

      <g className="rh-aurelia-body">
        {/* Little sandals peeking beneath hem */}
        <rect x="31" y="84" width="8" height="5" rx="2.5" fill="#6b4528" />
        <rect x="45" y="84" width="8" height="5" rx="2.5" fill="#6b4528" />

        {/* Cream linen subucula under-hem */}
        <path
          d="M26 78 Q42 83 58 78 L59 86 Q42 90 25 86 Z"
          fill="#efe4cf"
          stroke="#2a1612"
          strokeWidth="1.2"
        />

        {/* Madder-rose Roman stola dress (chunky Tiny Glade silhouette) */}
        <path
          d="M28 48 Q42 45 56 48 L60 80 Q42 85 24 80 Z"
          fill="url(#aurStola)"
          stroke="#2a1612"
          strokeWidth="1.35"
        />
        {/* Ochre woven instita hem band */}
        <path d="M25 74 Q42 79 59 74" stroke="#e4bc68" strokeWidth="2.4" strokeLinecap="round" />

        {/* Baker's flour-dusted cream apron */}
        <path
          d="M33 56 Q42 58 51 56 L53 77 Q42 80 31 77 Z"
          fill="#f4ead6"
          fillOpacity="0.9"
          stroke="#cbb899"
          strokeWidth="0.9"
        />

        {/* Indigo palla shawl draped across left shoulder */}
        <path
          d="M27 48 Q35 55 43 60 L34 73 Q25 66 24 54 Z"
          fill="url(#aurPalla)"
          stroke="#1b2638"
          strokeWidth="1.1"
        />
        {/* Golden fibula brooch */}
        <circle cx="32" cy="51" r="2.6" fill="#e8c166" stroke="#422a10" strokeWidth="0.9" />

        {/* Left arm holding warm Roman panis quadratus bread loaf (or map scroll when pointing!) */}
        <g className="rh-aurelia-arm-l">
          <path
            d="M27 51 C21 55 20 63 26 67"
            stroke="url(#aurSkin)"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          {pointing ? (
            /* Rolled bronze-tipped Roman parchment scroll */
            <g transform="translate(15, 57) rotate(-18)">
              <rect x="0" y="2" width="16" height="9" rx="2.5" fill="#f3e5c3" stroke="#6c4b27" strokeWidth="1.1" />
              <circle cx="0" cy="6.5" r="2.2" fill="#d9b062" />
              <circle cx="16" cy="6.5" r="2.2" fill="#d9b062" />
            </g>
          ) : (
            /* Warm scored Roman round loaf with tiny rising steam wisps */
            <g transform="translate(15, 56)">
              <ellipse cx="10" cy="10" rx="9" ry="6.2" fill="url(#aurLoaf)" stroke="#5b3718" strokeWidth="1.1" />
              <path d="M5 7 L15 13 M15 7 L5 13" stroke="#7d4c20" strokeWidth="1" strokeLinecap="round" />
              <path className="rh-aurelia-steam" d="M7 2 Q6 -2 8 -5" stroke="#f4ebdc" strokeWidth="1.15" strokeLinecap="round" opacity="0.7" />
              <path className="rh-aurelia-steam is-b" d="M12 1 Q14 -3 12 -6" stroke="#f4ebdc" strokeWidth="1.15" strokeLinecap="round" opacity="0.6" />
            </g>
          )}
        </g>

        {/* Right arm: waves warmly, points upward toward HUD callouts, or raises in amazement */}
        <g className={`rh-aurelia-arm-r${waving ? " is-waving" : ""}${pointing ? " is-pointing" : ""}`}>
          {waving ? (
            <>
              <path
                d="M55 51 C63 45 67 36 69 27"
                stroke="url(#aurSkin)"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <circle cx="69" cy="25" r="4" fill="#f2cba5" stroke="#5b3718" strokeWidth="0.9" />
            </>
          ) : pointing ? (
            <>
              <path
                d="M55 50 C63 42 66 31 64 21"
                stroke="url(#aurSkin)"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <circle cx="64" cy="19" r="3.6" fill="#f2cba5" stroke="#5b3718" strokeWidth="0.9" />
              <path d="M64 15 L64 11" stroke="#f2cba5" strokeWidth="2.8" strokeLinecap="round" />
            </>
          ) : dramatic ? (
            <>
              <path
                d="M55 51 C62 49 64 41 59 37"
                stroke="url(#aurSkin)"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <circle cx="58" cy="36" r="3.8" fill="#f2cba5" stroke="#5b3718" strokeWidth="0.9" />
            </>
          ) : (
            <>
              <path
                d="M55 51 C61 56 62 64 56 68"
                stroke="url(#aurSkin)"
                strokeWidth="6.2"
                strokeLinecap="round"
              />
              <circle cx="55" cy="68" r="3.7" fill="#f2cba5" stroke="#5b3718" strokeWidth="0.9" />
            </>
          )}
        </g>

        {/* Neck */}
        <rect x="38" y="40" width="8" height="9" rx="3" fill="#dfae83" />

        {/* Expressive Head & Braided Roman Coiffure */}
        <g className="rh-aurelia-head">
          {/* Back braided bun */}
          <circle cx="42" cy="15" r="8.5" fill="#4f2f1f" stroke="#24130b" strokeWidth="1.2" />
          {/* Golden acus crinalis hairpin */}
          <path d="M32 13 L53 16" stroke="#e4bc68" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="53.5" cy="16" r="2.1" fill="#f3d689" />

          {/* Round painterly Tiny Glade face */}
          <rect
            x="27"
            y="18"
            width="30"
            height="27"
            rx="13.5"
            fill="url(#aurSkin)"
            stroke="#3a2014"
            strokeWidth="1.35"
          />

          {/* Parted chestnut waves framing brow */}
          <path
            d="M27 31 C26 21 33 16 42 16 C51 16 58 21 57 31 C54 24 48 22 42 23 C36 22 30 24 27 31 Z"
            fill="#5d3724"
            stroke="#24130b"
            strokeWidth="1.1"
          />

          {/* Warm rosy cheeks */}
          <ellipse cx="32.5" cy="34.5" rx="3.2" ry="1.8" fill="#e06f58" fillOpacity="0.42" />
          <ellipse cx="51.5" cy="34.5" rx="3.2" ry="1.8" fill="#e06f58" fillOpacity="0.42" />

          {/* Animated blinking eyes */}
          <g className="rh-aurelia-eyes">
            {mood === "proud" ? (
              <>
                <path d="M33 30 Q36 27.2 39 30" stroke="#26140c" strokeWidth="2.1" strokeLinecap="round" />
                <path d="M45 30 Q48 27.2 51 30" stroke="#26140c" strokeWidth="2.1" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="36" cy="30.5" r={dramatic ? 2.6 : 2.2} fill="#26140c" />
                <circle cx="48" cy="30.5" r={dramatic ? 2.6 : 2.2} fill="#26140c" />
                <circle cx="36.8" cy="29.6" r="0.8" fill="#fff7ea" />
                <circle cx="48.8" cy="29.6" r="0.8" fill="#fff7ea" />
              </>
            )}
          </g>

          {/* Expressive eyebrows */}
          {dramatic ? (
            <>
              <path d="M33 26.2 Q36 24.4 39 26" stroke="#4a2b1b" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M45 26 Q48 24.4 51 26.2" stroke="#4a2b1b" strokeWidth="1.4" strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d="M33.5 27 Q36 26 38.8 26.8" stroke="#4a2b1b" strokeWidth="1.3" strokeLinecap="round" />
              <path d="M45.2 26.8 Q48 26 50.5 27" stroke="#4a2b1b" strokeWidth="1.3" strokeLinecap="round" />
            </>
          )}

          {/* Mouth: talking, surprised drama, or warm baker's smile */}
          {speaking ? (
            <ellipse className="rh-aurelia-mouth" cx="42" cy="37.2" rx="3.4" ry="2.2" fill="#6b2820" />
          ) : dramatic ? (
            <ellipse cx="42" cy="37.4" rx="2.4" ry="2.6" fill="#6b2820" />
          ) : (
            <path d="M37.8 36.4 Q42 40.2 46.2 36.4" stroke="#6b2820" strokeWidth="1.75" strokeLinecap="round" />
          )}
        </g>
      </g>
    </svg>
  );
}
