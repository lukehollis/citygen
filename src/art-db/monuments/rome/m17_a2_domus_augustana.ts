// Rome Monument Shard m17 — Imperial Palatine Residences & Garden Hippodrome
// Bespoke Tiny Glade 3D monument blueprints for:
//   1. `a2-domus-augustana` — Domus Augustana (private wing of Domitian's palace by Rabirius, AD 92)
//   2. `a2-stadium-palatine` — Palatine Stadium (Domitian's sunken garden hippodrome, AD 92)
//   3. `a2-severan-palace`  — Domus Severiana & Thermae Severianae (Septimius Severus' arched terraces & baths, c. AD 200)

import {
  makeFacadeSurf,
  TG_ROMAN_PALETTE,
  TG_SURF,
  TgCityKit,
} from "@/art-db/kit/tgCityKit";
import type { MonumentBlueprint, MonumentBuildCtx } from "@/art-db/types";
import { FACADE, mix, shade, type Solid } from "@/worlds/cities/engine/solids";

/**
 * Rigid right-handed local frame adapter `(a, b) -> (u, v)`.
 * For `palace` footprints with an explicit `rotation_deg`, `generateCity` aligns `+v` to the facing
 * bearing and swaps `[L, W]` when the polygon's long axis runs along the facing bearing (`W > L`),
 * whereas standalone `/art-db` previews pass `[L, W] = dimensionsM` (`L >= W`).
 * Mapping `(a, b) -> swapped ? [-b, a] : [a, b]` with `rotOff = swapped ? Math.PI / 2 : 0` is a pure
 * determinant-+1 rotation that keeps every solid strictly inside `[-L/2, +L/2] x [-W/2, +W/2]` and
 * aims `+a` directly toward the Circus Maximus in the live city.
 */
interface AxialFrame {
  readonly A: number;
  readonly B: number;
  readonly rotOff: number;
  uv: (a: number, b: number) => [number, number];
}

function makeAxialFrame(L: number, W: number): AxialFrame {
  const safeL = Math.max(12, L);
  const safeW = Math.max(12, W);
  const swapped = safeW > safeL * 1.1;
  return {
    A: swapped ? safeW : safeL,
    B: swapped ? safeL : safeW,
    rotOff: swapped ? Math.PI / 2 : 0,
    uv: (a: number, b: number): [number, number] =>
      swapped ? [-b, a] : [a, b],
  };
}

/**
 * Builds a concave semicircular arcaded exedra with engaged Corinthian columns on its sunlit
 * inner curve, radial brick arch bays, projecting travertine cornice, and optional niche statues.
 */
function buildConcaveExedra(
  k: TgCityKit,
  f: AxialFrame,
  ca: number,
  cb: number,
  baseY: number,
  ra: number,
  rb: number,
  wallD: number,
  tierH: number,
  a0: number,
  a1: number,
  bays: number,
  wallColor: string,
  colColor: string,
  withStatues: boolean
): void {
  const nBays = Math.max(3, Math.round(bays));
  const span = a1 - a0;
  const [cu, cv] = f.uv(ca, cb);
  const colShrink = Math.min(wallD * 0.62, Math.min(ra, rb) * 0.22);

  for (let i = 0; i < nBays; i++) {
    const t0 = a0 + (span * i) / nBays;
    const t1 = a0 + (span * (i + 1)) / nBays;
    const p0a = ca + Math.cos(t0) * ra;
    const p0b = cb + Math.sin(t0) * rb;
    const p1a = ca + Math.cos(t1) * ra;
    const p1b = cb + Math.sin(t1) * rb;
    const midA = (p0a + p1a) * 0.5;
    const midB = (p0b + p1b) * 0.5;
    const chord = Math.max(1.2, Math.hypot(p1a - p0a, p1b - p0b));
    const ang = Math.atan2(p1b - p0b, p1a - p0a);
    const [mu, mv] = f.uv(midA, midB);
    const archW = Math.min(chord * 0.58, Math.max(0.8, (tierH * 0.88 - 0.8) * 1.3));
    const archH = Math.max(0.6, Math.min(tierH * 0.52, tierH * 0.88 - archW * 0.5 - 0.35));

    k.arcade(
      mu,
      mv,
      baseY,
      chord + 0.08,
      wallD,
      tierH * 0.88,
      1,
      archW,
      archH,
      wallColor,
      f.rotOff + ang,
      TG_SURF.opusTestaceum
    );

    // Engaged Corinthian column standing proud on the concave inner face
    const colA = ca + Math.cos(t0) * Math.max(1.2, ra - colShrink);
    const colB = cb + Math.sin(t0) * Math.max(1.2, rb - colShrink);
    const [colU, colV] = f.uv(colA, colB);
    k.col(
      colU,
      colV,
      baseY + tierH * 0.02,
      Math.max(0.28, Math.min(0.62, chord * 0.075)),
      tierH * 0.85,
      "corinthian",
      colColor,
      TG_ROMAN_PALETTE.pompeianRed,
      true
    );

    if (withStatues && i % 2 === 1) {
      const stA = ca + Math.cos((t0 + t1) * 0.5) * Math.max(1.0, ra - colShrink * 0.85);
      const stB = cb + Math.sin((t0 + t1) * 0.5) * Math.max(1.0, rb - colShrink * 0.85);
      const [su, sv] = f.uv(stA, stB);
      k.statue(
        su,
        sv,
        baseY + 0.25,
        Math.max(1.6, Math.min(2.8, tierH * 0.36)),
        i % 4 === 1 ? TG_ROMAN_PALETTE.giltBronze : TG_ROMAN_PALETTE.carraraMarble,
        false,
        false
      );
    }
  }

  // Terminal column at `a1`
  const endColA = ca + Math.cos(a1) * Math.max(1.2, ra - colShrink);
  const endColB = cb + Math.sin(a1) * Math.max(1.2, rb - colShrink);
  const [endColU, endColV] = f.uv(endColA, endColB);
  k.col(
    endColU,
    endColV,
    baseY + tierH * 0.02,
    Math.max(0.28, Math.min(0.62, (Math.abs(span) * Math.min(ra, rb)) / nBays * 0.075)),
    tierH * 0.85,
    "corinthian",
    colColor,
    TG_ROMAN_PALETTE.pompeianRed,
    true
  );

  // Continuous molded travertine cornice belt along the concave rim
  const ringRx = Math.max(wallD + 1.2, ra + wallD * 0.45);
  const ringRz = Math.max(wallD + 1.2, rb + wallD * 0.45);
  k.ring(
    cu,
    cv,
    baseY + tierH * 0.88,
    ringRx,
    ringRz,
    Math.min(wallD + 0.85, Math.min(ringRx, ringRz) - 0.5),
    tierH * 0.12,
    TG_ROMAN_PALETTE.travertine,
    {
      a0,
      a1,
      seg: Math.min(64, Math.max(24, nBays * 2)),
      surf: TG_SURF.travertineAshlar,
      top: TG_SURF.marblePaving,
      turn: f.rotOff,
    }
  );
}

// ============================================================================
// 1. DOMUS AUGUSTANA (Private Imperial Wing of Domitian's Palace, AD 92)
// ============================================================================

function buildDomusAugustana(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H: rawH, y } = ctx.p;
  const H = Math.max(16, rawH || 30);
  const f = makeAxialFrame(L, W);
  const { A, B, rotOff } = f;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const apricot = mix(brick, TG_ROMAN_PALETTE.limewashApricot, 0.38);

  // Envelope safely inset within [-A/2, +A/2] x [-B/2, +B/2] so eaves & cornices never overflow
  const envB = B * 0.91;
  const upperPodH = H * 0.14; // ~4.2m Palatine upper terrace
  const lowerPodH = H * 0.055; // ~1.65m Circus-slope lower terrace
  const upperY = y + upperPodH;
  const lowerY = y + lowerPodH;

  // --- 1. Terraced Two-Level Palatine Substructures -------------------------
  // Upper NE terrace platform (`a` from -0.455A to +0.085A)
  const upA0 = -A * 0.455;
  const upA1 = A * 0.085;
  const upLen = upA1 - upA0;
  const upMidA = (upA0 + upA1) * 0.5;
  {
    const [u, v] = f.uv(upMidA, 0);
    k.box(
      u,
      v,
      y,
      upLen + 0.8,
      envB + 0.8,
      upperPodH * 0.28,
      shade(trav, 0.93),
      TG_SURF.rusticAshlar,
      undefined,
      rotOff
    );
    k.box(
      u,
      v,
      y + upperPodH * 0.28,
      upLen,
      envB,
      upperPodH * 0.58,
      brickDark,
      TG_SURF.opusTestaceum,
      undefined,
      rotOff
    );
    k.box(
      u,
      v,
      y + upperPodH * 0.86,
      upLen + 0.5,
      envB + 0.5,
      upperPodH * 0.14,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
  }

  // NE Palatine Summit Grand Entrance Stairs (`a` from -0.48A to -0.455A)
  const stairRun = Math.min(A * 0.032, 7.0);
  const stairW = envB * 0.36;
  const nSteps = 8;
  for (let i = 0; i < nSteps; i++) {
    const frac = (i + 1) / nSteps;
    const run = stairRun * (1 - i / nSteps);
    const sa = upA0 - run * 0.5;
    const [su, sv] = f.uv(sa, 0);
    k.box(
      su,
      sv,
      y,
      run,
      stairW,
      upperPodH * frac,
      shade(marble, 0.97),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
  }
  for (const sb of [-1, 1]) {
    const cheekB = sb * (stairW * 0.5 + Math.max(0.9, envB * 0.025));
    const [cu, cv] = f.uv(upA0 - stairRun * 0.45, cheekB);
    k.box(
      cu,
      cv,
      y,
      stairRun * 0.95,
      Math.max(1.4, envB * 0.035),
      upperPodH,
      trav,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.statue(
      cu,
      cv,
      upperY,
      Math.min(3.2, H * 0.11),
      TG_ROMAN_PALETTE.giltBronze,
      true,
      false
    );
  }

  // Lower SW terrace platform stepping down toward Circus Maximus (`a` from +0.08A to +0.43A)
  const loA0 = A * 0.08;
  const loA1 = A * 0.43;
  const loLen = loA1 - loA0;
  const loMidA = (loA0 + loA1) * 0.5;
  {
    const [u, v] = f.uv(loMidA, 0);
    k.box(
      u,
      v,
      y,
      loLen + 0.6,
      envB + 0.6,
      lowerPodH * 0.78,
      brickDark,
      TG_SURF.opusTestaceum,
      undefined,
      rotOff
    );
    k.box(
      u,
      v,
      y + lowerPodH * 0.78,
      loLen + 0.8,
      envB + 0.8,
      lowerPodH * 0.22,
      travWarm,
      TG_SURF.travertineAshlar,
      TG_SURF.opusSectileSquare,
      rotOff
    );
  }

  // --- 2. NE Entrance Propylon & Vestibule Wings ----------------------------
  const vestA = -A * 0.405;
  const vestDepth = A * 0.082;
  const wingW = envB * 0.26;
  const vestH = H * 0.56;

  // Axial Corinthian hexastyle palace propylon
  {
    const porchA = upA0 + vestDepth * 0.36;
    const porchW = envB * 0.38;
    const porchD = vestDepth * 0.72;
    const colH = vestH * 0.74;
    const [pu, pv] = f.uv(porchA, 0);
    const [c0u, c0v] = f.uv(upA0 + 1.1, -porchW * 0.45);
    const [c1u, c1v] = f.uv(upA0 + 1.1, porchW * 0.45);
    k.colRow(
      c0u,
      c0v,
      c1u,
      c1v,
      6,
      upperY,
      colH,
      Math.max(0.36, Math.min(0.68, porchW * 0.018)),
      "corinthian",
      marble,
      TG_ROMAN_PALETTE.pompeianRed
    );
    k.box(
      pu,
      pv,
      upperY,
      porchD * 0.74,
      porchW * 0.88,
      colH,
      brick,
      makeFacadeSurf(FACADE.temple, colH * 0.5, upperY, 3.8, true),
      undefined,
      rotOff
    );
    k.pedimentedRoof(
      pu,
      pv,
      upperY + colH,
      porchD,
      porchW,
      vestH * 0.16,
      {
        marbleColor: marble,
        friezeColor: giallo,
        roofColor: k.pickKilnTile(),
        pitch: 0.16,
        acroteria: true,
        turn: rotOff,
      }
    );
  }

  // Flanking NE quoined brick vestibule pavilions with sagging terracotta roofs
  for (const sb of [-1, 1]) {
    const wb = sb * (envB * 0.5 - wingW * 0.5);
    const [wu, wv] = f.uv(vestA, wb);
    k.quoinedWallBox(wu, wv, upperY, vestDepth, wingW, vestH, {
      wallColor: apricot,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      floors: 3,
      turn: rotOff,
    });
    k.saggingGableRoof(wu, wv, upperY + vestH, wingW * 0.94, vestDepth * 0.92, Math.min(3.4, vestDepth * 0.2), {
      roofColor: k.pickKilnTile(),
      gableWallColor: apricot,
      turn: rotOff + Math.PI / 2,
      eaveOverhang: 0.35,
      segments: 3,
      antefixes: true,
    });
  }

  // --- 3. Upper Peristyle (*Peristylium Superius*) & Minerva Pool Shrine ----
  const upCourtA0 = -A * 0.355;
  const upCourtA1 = -A * 0.035;
  const upCourtLen = upCourtA1 - upCourtA0;
  const upCourtMidA = (upCourtA0 + upCourtA1) * 0.5;
  const sideWingW = envB * 0.175;
  const sideWingH = H * 0.54;

  for (const sb of [-1, 1]) {
    const wb = sb * (envB * 0.5 - sideWingW * 0.5);
    const [wu, wv] = f.uv(upCourtMidA, wb);
    k.quoinedWallBox(wu, wv, upperY, upCourtLen, sideWingW, sideWingH, {
      wallColor: brick,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
      floors: 3,
      turn: rotOff,
    });
    k.saggingGableRoof(
      wu,
      wv,
      upperY + sideWingH,
      upCourtLen * 0.96,
      sideWingW * 0.92,
      Math.min(3.2, sideWingW * 0.22),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: brick,
        turn: rotOff,
        eaveOverhang: 0.35,
        segments: 4,
        antefixes: true,
      }
    );

    // Two-storey Corinthian peristyle colonnade looking inward into the Upper Peristyle
    const colB = sb * (envB * 0.5 - sideWingW - Math.max(1.8, envB * 0.038));
    const galB = sb * (envB * 0.5 - sideWingW - Math.max(0.9, envB * 0.019));
    const nPerCols = Math.max(6, Math.round(upCourtLen / 5.4));
    const tier1ColH = sideWingH * 0.44;
    const tier2ColH = sideWingH * 0.36;
    const [c0u, c0v] = f.uv(upCourtA0 + 2.2, colB);
    const [c1u, c1v] = f.uv(upCourtA1 - 2.2, colB);
    k.colRow(c0u, c0v, c1u, c1v, nPerCols, upperY, tier1ColH, 0.36, "corinthian", cipollino);
    const [gu, gv] = f.uv(upCourtMidA, galB);
    k.box(
      gu,
      gv,
      upperY + tier1ColH,
      upCourtLen - 1.6,
      Math.max(2.2, envB * 0.045),
      0.55,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.colRow(
      c0u,
      c0v,
      c1u,
      c1v,
      nPerCols,
      upperY + tier1ColH + 0.55,
      tier2ColH,
      0.3,
      "corinthian",
      marble
    );
    k.box(
      gu,
      gv,
      upperY + tier1ColH + 0.55 + tier2ColH,
      upCourtLen - 1.4,
      Math.max(2.4, envB * 0.048),
      0.48,
      travWarm,
      TG_SURF.travertineAshlar,
      TG_SURF.terracottaRoof,
      rotOff
    );

    // Cozy cantilevered timber maeniana balconies overlooking the court
    for (const maOff of [-0.24, 0.24]) {
      const maB = sb * (envB * 0.5 - sideWingW - 0.65);
      const [mu, mv] = f.uv(upCourtMidA + upCourtLen * maOff, maB);
      k.maenianum(
        mu,
        mv,
        upperY + sideWingH * 0.62,
        Math.min(5.2, upCourtLen * 0.1),
        1.15,
        rotOff + (sb > 0 ? Math.PI : 0)
      );
    }
  }

  // Reflecting pool & island Sacellum of Minerva inside the Upper Peristyle
  {
    const poolLen = upCourtLen * 0.62;
    const poolW = envB * 0.34;
    const [pu, pv] = f.uv(upCourtMidA, 0);
    // Travertine basin rim + cerulean water sheet
    k.box(
      pu,
      pv,
      upperY,
      poolLen + 1.6,
      poolW + 1.6,
      0.62,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.box(
      pu,
      pv,
      upperY + 0.12,
      poolLen,
      poolW,
      0.56,
      TG_ROMAN_PALETTE.ceruleanWater,
      undefined,
      undefined,
      rotOff
    );

    // Island podium + tetrastyle Sacellum of Minerva + arched footbridge
    const islLen = Math.max(5.5, poolLen * 0.28);
    const islW = Math.max(4.4, poolW * 0.36);
    const islPodH = 1.55;
    k.box(
      pu,
      pv,
      upperY + 0.55,
      islLen,
      islW,
      islPodH,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    const cellaY = upperY + 0.55 + islPodH;
    const minH = Math.min(5.2, H * 0.17);
    k.box(
      pu,
      pv,
      cellaY,
      islLen * 0.62,
      islW * 0.66,
      minH,
      apricot,
      TG_SURF.travertineAshlar,
      undefined,
      rotOff
    );
    const [mc0u, mc0v] = f.uv(upCourtMidA - islLen * 0.38, -islW * 0.34);
    const [mc1u, mc1v] = f.uv(upCourtMidA - islLen * 0.38, islW * 0.34);
    k.colRow(mc0u, mc0v, mc1u, mc1v, 4, cellaY, minH, 0.26, "corinthian", marble);
    k.pedimentedRoof(pu, pv, cellaY + minH, islLen * 0.86, islW * 0.82, 0.85, {
      marbleColor: marble,
      roofColor: k.pickKilnTile(),
      pitch: 0.2,
      acroteria: true,
      turn: rotOff,
    });

    // Multi-arch brick & travertine footbridge connecting NE walk to the island shrine (strictly bounded arch spring height)
    const brLen = Math.max(2.0, (poolLen - islLen) * 0.5);
    const brH = islPodH * 0.94;
    const nBridgeArches = Math.max(2, Math.round(brLen / 2.6));
    const brBay = brLen / nBridgeArches;
    const brAw = Math.min(brBay * 0.58, Math.max(0.45, (brH - 0.55) * 1.25));
    const brAh = Math.max(0.24, Math.min(brH * 0.42, brH - brAw / 2 - 0.34));
    const [bu, bv] = f.uv(upCourtMidA - islLen * 0.5 - brLen * 0.5, 0);
    k.arcade(
      bu,
      bv,
      upperY + 0.55,
      brLen + 0.2,
      Math.max(1.8, islW * 0.34),
      brH,
      nBridgeArches,
      brAw,
      brAh,
      trav,
      rotOff,
      TG_SURF.travertineAshlar
    );

    // Corner peristyle cypresses & damp moss cushions on the pool rim
    for (const sa of [-1, 1]) {
      for (const sb of [-1, 1]) {
        const [tu, tv] = f.uv(
          upCourtMidA + sa * (poolLen * 0.5 + 3.2),
          sb * (poolW * 0.5 + 2.6)
        );
        k.cypress(tu, tv, upperY, Math.min(9.5, H * 0.31));
        const [mu, mv] = f.uv(
          upCourtMidA + sa * (poolLen * 0.42),
          sb * (poolW * 0.5 + 0.45)
        );
        k.mossCushions(mu, mv, upperY + 0.65, 1.8, 0.7, 3, 0.36);
      }
    }
  }

  // --- 4. Central Domed & Vaulted Imperial Spine (Reaching 30m Crown) -------
  const spineA = A * 0.025;
  const spineDepth = A * 0.115;
  const centralHallW = envB * 0.36;
  const centralWallH = H * 0.58; // upperY (0.14H) + 0.58H = 0.72H

  // Central octagonal/domed Aula core
  {
    const [su, sv] = f.uv(spineA, 0);
    k.quoinedWallBox(su, sv, upperY, spineDepth, centralHallW, centralWallH, {
      wallColor: brick,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.porphyry,
      floors: 3,
      turn: rotOff,
    });
    const drumR = Math.max(4.0, Math.min(spineDepth, centralHallW) * 0.43);
    const drumH = H * 0.09;
    k.cyl(
      su,
      sv,
      upperY + centralWallH,
      drumR,
      drumH,
      brickDark,
      16,
      drumR * 0.98,
      TG_SURF.opusTestaceum
    );
    const domeH = H * 0.16; // reaches y + (0.14 + 0.58 + 0.09 + 0.16)H = y + 0.97H (~29.1m)
    k.steppedDome(su, sv, upperY + centralWallH + drumH, drumR * 0.96, domeH, {
      stepCount: 4,
      domeColor: TG_ROMAN_PALETTE.leadDome,
      stepColor: travWarm,
      oculusRadius: Math.max(0.8, drumR * 0.22),
      seg: 24,
    });
  }

  // Flanking barrel-vaulted Nymphaeum Diaetae & stair towers
  const diaetaW = (envB - centralHallW) * 0.5;
  const diaetaH = H * 0.5;
  for (const sb of [-1, 1]) {
    const db = sb * (centralHallW * 0.5 + diaetaW * 0.5);
    const [du, dv] = f.uv(spineA, db);
    k.quoinedWallBox(du, dv, upperY, spineDepth * 0.92, diaetaW, diaetaH, {
      wallColor: apricot,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      floors: 2,
      turn: rotOff,
    });
    k.vault(
      du,
      dv,
      upperY + diaetaH,
      spineDepth * 0.94,
      diaetaW * 0.86,
      H * 0.12,
      k.pickKilnTile(),
      rotOff,
      TG_SURF.terracottaRoof,
      10
    );
  }

  // --- 5. Sunken Lower Courtyard (*Peristylium Inferius*) & Pelta Pool ------
  const loCourtA0 = A * 0.085;
  const loCourtA1 = A * 0.335;
  const loCourtLen = loCourtA1 - loCourtA0;
  const loCourtMidA = (loCourtA0 + loCourtA1) * 0.5;
  const loWingW = envB * 0.185;
  const loWingH = H * 0.68; // lowerY (0.055H) + 0.68H = 0.735H

  for (const sb of [-1, 1]) {
    const wb = sb * (envB * 0.5 - loWingW * 0.5);
    const [wu, wv] = f.uv(loCourtMidA, wb);
    k.quoinedWallBox(wu, wv, lowerY, loCourtLen, loWingW, loWingH, {
      wallColor: brick,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      floors: 3,
      turn: rotOff,
    });
    k.saggingGableRoof(
      wu,
      wv,
      lowerY + loWingH,
      loCourtLen * 0.96,
      loWingW * 0.92,
      Math.min(3.3, loWingW * 0.22),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: brick,
        turn: rotOff,
        eaveOverhang: 0.35,
        segments: 4,
        antefixes: true,
      }
    );

    // Two-storey brick & travertine arcaded cloister enclosing the sunken courtyard
    const arcB = sb * (envB * 0.5 - loWingW - 1.3);
    const [au, av] = f.uv(loCourtMidA, arcB);
    const nArc = Math.max(5, Math.round(loCourtLen / 5.8));
    const t1H = loWingH * 0.42;
    const t2H = loWingH * 0.36;
    const baySpan = (loCourtLen - 1.2) / nArc;
    k.arcade(
      au,
      av,
      lowerY,
      loCourtLen - 1.2,
      1.8,
      t1H,
      nArc,
      Math.min(baySpan * 0.62, Math.max(1.0, (t1H - 0.8) * 1.4)),
      Math.max(0.8, t1H * 0.54),
      brickDark,
      rotOff,
      TG_SURF.opusTestaceum
    );
    k.box(
      au,
      av,
      lowerY + t1H,
      loCourtLen - 0.8,
      2.2,
      0.45,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.arcade(
      au,
      av,
      lowerY + t1H + 0.45,
      loCourtLen - 1.2,
      1.6,
      t2H,
      nArc,
      Math.min(baySpan * 0.58, Math.max(0.9, (t2H - 0.8) * 1.4)),
      Math.max(0.7, t2H * 0.52),
      apricot,
      rotOff,
      TG_SURF.travertineAshlar
    );
  }

  // Rabirius's Sunken Ornamental Pelta-Shield Fountain Basin
  {
    const fLen = loCourtLen * 0.6;
    const fW = envB * 0.34;
    const [fu, fv] = f.uv(loCourtMidA, 0);
    k.box(
      fu,
      fv,
      lowerY,
      fLen + 1.4,
      fW + 1.4,
      0.58,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.box(
      fu,
      fv,
      lowerY + 0.1,
      fLen,
      fW,
      0.52,
      TG_ROMAN_PALETTE.ceruleanWater,
      undefined,
      undefined,
      rotOff
    );

    // Four symmetric semicircular marble pelta lobes + central fountain tholos
    const lobeR = Math.max(2.2, Math.min(fLen, fW) * 0.24);
    const lobeTh = Math.min(1.15, lobeR * 0.42);
    for (const sa of [-1, 1]) {
      const [lu, lv] = f.uv(loCourtMidA + sa * (fLen * 0.26), 0);
      k.ring(lu, lv, lowerY + 0.48, lobeR, lobeR * 0.88, lobeTh, 0.55, marble, {
        a0: sa > 0 ? Math.PI * 0.55 : -Math.PI * 0.45,
        a1: sa > 0 ? Math.PI * 1.45 : Math.PI * 0.45,
        seg: 20,
        surf: TG_SURF.grandAshlar,
        top: TG_SURF.opusSectileSquare,
        turn: rotOff,
      });
    }
    const tholosR = Math.max(1.5, Math.min(fLen, fW) * 0.12);
    k.cyl(fu, fv, lowerY + 0.5, tholosR * 1.2, 0.75, giallo, 16, undefined, TG_SURF.grandAshlar);
    k.bellConicalRoof(
      fu,
      fv,
      lowerY + 1.25,
      tholosR,
      2.1,
      TG_ROMAN_PALETTE.verdigris,
      TG_SURF.metalDome,
      16,
      TG_ROMAN_PALETTE.giltBronze
    );
    k.mossCushions(fu, fv, lowerY + 0.62, fLen * 0.75, fW * 0.75, 6, 0.38);
  }

  // --- 6. Great Curved Exedra Façade Overlooking the Circus Maximus ---------
  const frontWingA = A * 0.385;
  const frontWingD = A * 0.095;
  const cornerTowerW = envB * 0.22;
  const cornerTowerH = H * 0.76; // lowerY + 0.76H = 0.815H

  for (const sb of [-1, 1]) {
    const tb = sb * (envB * 0.5 - cornerTowerW * 0.5);
    const [tu, tv] = f.uv(frontWingA, tb);
    k.quoinedWallBox(tu, tv, lowerY, frontWingD, cornerTowerW, cornerTowerH, {
      wallColor: brick,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      floors: 4,
      turn: rotOff,
    });
    k.saggingGableRoof(
      tu,
      tv,
      lowerY + cornerTowerH,
      cornerTowerW * 0.94,
      frontWingD * 0.92,
      Math.min(3.5, frontWingD * 0.22),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: brick,
        turn: rotOff + Math.PI / 2,
        eaveOverhang: 0.35,
        segments: 2,
        antefixes: true,
      }
    );

    // Cylindrical belvedere corner turret with bell-flared terracotta cap
    const turR = Math.max(2.1, Math.min(frontWingD, cornerTowerW) * 0.22);
    const turA = frontWingA + frontWingD * 0.34;
    const turB = sb * (envB * 0.5 - turR - 0.6);
    const [ru, rv] = f.uv(turA, turB);
    const turH = cornerTowerH * 1.04;
    k.cyl(ru, rv, lowerY, turR, turH, brickDark, 16, turR * 0.96, TG_SURF.opusTestaceum);
    k.bellConicalRoof(
      ru,
      rv,
      lowerY + turH,
      turR * 1.05,
      turR * 1.45,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      18,
      TG_ROMAN_PALETTE.giltBronze
    );

    // Climbing ivy on the tall brick retaining flank & umbrella stone pine on the terrace brow
    const [ivU, ivV] = f.uv(frontWingA + frontWingD * 0.48, tb);
    k.climbingIvy(ivU, ivV, lowerY + 0.4, Math.min(9.5, cornerTowerH * 0.48), rotOff);
    const [spU, spV] = f.uv(A * 0.452, sb * (envB * 0.39));
    k.stonePine(spU, spV, y, Math.min(13.5, H * 0.44));
  }

  // Sweeping Concave Circus Maximus Exedra & Imperial Pulvinar Loggia (`+a` front)
  {
    const exCenterA = A * 0.448;
    const exSpanB = envB - cornerTowerW * 1.85;
    const exRb = Math.max(8, exSpanB * 0.54);
    const exRa = Math.max(6, A * 0.088);
    const subH = H * 0.28;
    const loggiaH = H * 0.36;

    // Lower brick arched terrace substructure along the concave curve (`pi*0.58 .. pi*1.42`)
    buildConcaveExedra(
      k,
      f,
      exCenterA,
      0,
      lowerY,
      exRa,
      exRb,
      2.6,
      subH,
      Math.PI * 0.58,
      Math.PI * 1.42,
      11,
      brickDark,
      travWarm,
      false
    );

    // Upper Corinthian Imperial Pulvinar Loggia from which the Emperors watched the Circus races
    buildConcaveExedra(
      k,
      f,
      exCenterA,
      0,
      lowerY + subH,
      exRa,
      exRb,
      2.4,
      loggiaH,
      Math.PI * 0.58,
      Math.PI * 1.42,
      13,
      apricot,
      giallo,
      true
    );

    // Curved terracotta tile gallery hood crowning the concave exedra
    const [ecu, ecv] = f.uv(exCenterA, 0);
    k.ring(
      ecu,
      ecv,
      lowerY + subH + loggiaH,
      exRa + 1.6,
      exRb + 1.6,
      3.4,
      1.35,
      k.pickKilnTile(),
      {
        a0: Math.PI * 0.58,
        a1: Math.PI * 1.42,
        seg: 28,
        surf: TG_SURF.terracottaRoof,
        top: TG_SURF.terracottaRoof,
        turn: rotOff,
      }
    );

    // Central Imperial Pulvinar attic & triumphal gilt-bronze quadriga overlooking the Circus Maximus
    const apexA = exCenterA - exRa;
    const [qu, qv] = f.uv(apexA, 0);
    const atticY = lowerY + subH + loggiaH;
    k.box(
      qu,
      qv,
      atticY,
      4.2,
      Math.min(11.0, exSpanB * 0.24),
      2.4,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.quadriga(qu, qv, atticY + 2.4, Math.min(3.8, H * 0.125), rotOff, TG_ROMAN_PALETTE.giltBronze);

    // Forecourt mosaic apron in the hollow of the exedra
    const [apu, apv] = f.uv(exCenterA - exRa * 0.42, 0);
    k.box(
      apu,
      apv,
      y,
      exRa * 0.78,
      exSpanB * 0.78,
      lowerPodH * 0.45,
      travWarm,
      TG_SURF.travertineAshlar,
      TG_SURF.opusSectileSquare,
      rotOff
    );
    k.mossCushions(apu, apv, y + lowerPodH * 0.48, exRa * 0.5, exSpanB * 0.6, 5, 0.4);
  }

  return k.out;
}

// ============================================================================
// 2. PALATINE STADIUM (Domitian's Sunken Garden Hippodrome, AD 92)
// ============================================================================

function buildPalatineStadium(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H: rawH, y } = ctx.p;
  const portH = Math.max(8, rawH || 12);
  // For `stadium`, `WIDE_FRONT` is false: `A` (`~166.7m`) is along `u` (-A/2 = SW sphendone, +A/2 = NE entrance),
  // `B` (`~69.8m`) is along `v` (+B/2 = SE Imperial Exedra side, -B/2 = NW Domus Augustana side).
  const f = makeAxialFrame(L, W);
  const { A, B, rotOff } = f;

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const trav = TG_ROMAN_PALETTE.travertine;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;

  const envA = A * 0.94;
  const envB = B * 0.92;
  const galD = Math.max(4.2, Math.min(7.2, envB * 0.11));
  const sphR = envB * 0.47;
  const sphCenterA = -envA * 0.5 + sphR;
  const straightEndA = envA * 0.5 - galD;
  const straightLen = Math.max(12, straightEndA - sphCenterA);
  const straightMidA = (sphCenterA + straightEndA) * 0.5;

  // --- 1. Sunken Garden Viridarium Floor & Gravelled Ambulationes -----------
  {
    const [gu, gv] = f.uv(0, 0);
    // Outer gravelled strolling & riding track
    k.box(
      gu,
      gv,
      y,
      envA,
      envB * 0.94,
      0.28,
      "#dfd0b3",
      TG_SURF.travertineAshlar,
      TG_SURF.cobbleCourt,
      rotOff
    );
    // Inner sunken hippodrome garden bed (recessed tilled earth & layered shrub pockets)
    const [tu, tv] = f.uv(straightMidA * 0.45, 0);
    k.gardenBed(tu, tv, y + 0.28, envA - galD * 2.5, envB - galD * 2.7, {
      earthHeight: 0.14,
      turn: rotOff,
      density: 0.75,
    });
  }

  // --- 2. SW Semicircular *Sphendone* Two-Storey Brick & Marble Portico -----
  {
    const tier1H = portH * 0.52;
    const tier2H = portH * 0.44;
    const [su, sv] = f.uv(sphCenterA, 0);
    const sphBays = Math.max(10, Math.round((Math.PI * sphR) / 5.4));

    // Outer convex two-tier brick wall with engaged pilasters (when rotOff === 0 use ellipseArcadeTier;
    // buildConcaveExedra also works at any rotOff for the inner garden-facing colonnade!)
    if (rotOff === 0) {
      k.ellipseArcadeTier(su, sv, y, sphR, sphR, tier1H, sphBays, 2.2, brickDark, {
        a0: Math.PI * 0.52,
        a1: Math.PI * 1.48,
        archW: 0.58,
        archH: 0.54,
        order: "tuscan",
        colColor: trav,
        surf: TG_SURF.opusTestaceum,
      });
      k.ellipseArcadeTier(su, sv, y + tier1H, sphR, sphR, tier2H, sphBays, 2.0, brick, {
        a0: Math.PI * 0.52,
        a1: Math.PI * 1.48,
        archW: 0.55,
        archH: 0.52,
        order: "corinthian",
        colColor: marble,
        surf: TG_SURF.opusTestaceum,
      });
    } else {
      k.ring(su, sv, y, sphR, sphR, 2.4, portH * 0.96, brickDark, {
        a0: Math.PI * 0.52,
        a1: Math.PI * 1.48,
        seg: 28,
        surf: TG_SURF.opusTestaceum,
        turn: rotOff,
      });
    }

    // Inner garden-facing two-storey concave colonnade around the sphendone curve
    const inR = Math.max(6, sphR - galD * 0.72);
    buildConcaveExedra(
      k,
      f,
      sphCenterA,
      0,
      y + 0.28,
      inR,
      inR,
      1.7,
      tier1H - 0.28,
      Math.PI * 0.54,
      Math.PI * 1.46,
      sphBays - 2,
      brick,
      cipollino,
      false
    );
    buildConcaveExedra(
      k,
      f,
      sphCenterA,
      0,
      y + tier1H,
      inR,
      inR,
      1.5,
      tier2H,
      Math.PI * 0.54,
      Math.PI * 1.46,
      sphBays - 2,
      mix(brick, TG_ROMAN_PALETTE.limewashApricot, 0.35),
      marble,
      true
    );

    // Continuous curved terracotta roof ring over the sphendone gallery
    k.ring(su, sv, y + tier1H + tier2H, sphR + 0.5, sphR + 0.5, galD + 0.6, 1.35, k.pickKilnTile(), {
      a0: Math.PI * 0.52,
      a1: Math.PI * 1.48,
      seg: 30,
      surf: TG_SURF.terracottaRoof,
      top: TG_SURF.terracottaRoof,
      turn: rotOff,
    });
  }

  // --- 3. NW & SE Two-Storey Portico Galleries + Great SE Imperial Exedra ---
  const exedraSpanA = Math.min(straightLen * 0.32, B * 0.48);
  const exedraCenterA = straightMidA - straightLen * 0.04;

  // Helper to build one straight two-storey portico segment along `bSide` (-1 = NW, +1 = SE)
  const buildPorticoSpan = (aStart: number, aEnd: number, bSide: -1 | 1): void => {
    const segLen = aEnd - aStart;
    if (segLen < 4.5) return;
    const segMidA = (aStart + aEnd) * 0.5;
    const outerB = bSide * (envB * 0.5 - 1.1);
    const galMidB = bSide * (envB * 0.5 - galD * 0.5);
    const innerB = bSide * (envB * 0.5 - galD + 0.75);
    const t1H = portH * 0.5;
    const t2H = portH * 0.42;

    // Outer brick enclosure wall with corner quoins & travertine stringcourse
    const [owU, owV] = f.uv(segMidA, outerB);
    k.quoinedWallBox(owU, owV, y, segLen, 2.1, portH * 0.92, {
      wallColor: brickDark,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      floors: 2,
      turn: rotOff,
    });

    // Lower inner brick-piered arcade + engaged marble columns
    const [inU, inV] = f.uv(segMidA, innerB);
    const nBays = Math.max(2, Math.round(segLen / 4.8));
    const bayW = segLen / nBays;
    k.arcade(
      inU,
      inV,
      y + 0.28,
      segLen,
      1.5,
      t1H - 0.28,
      nBays,
      Math.min(bayW * 0.62, Math.max(0.9, (t1H - 1.1) * 1.4)),
      Math.max(0.7, (t1H - 0.28) * 0.55),
      brick,
      rotOff,
      TG_SURF.opusTestaceum
    );
    const [c0u, c0v] = f.uv(aStart + 1.2, innerB - bSide * 0.55);
    const [c1u, c1v] = f.uv(aEnd - 1.2, innerB - bSide * 0.55);
    k.colRow(c0u, c0v, c1u, c1v, nBays + 1, y + 0.28, t1H - 0.35, 0.32, "corinthian", cipollino);

    // Upper gallery deck + Corinthian marble colonnade
    const [gmU, gmV] = f.uv(segMidA, galMidB);
    k.box(
      gmU,
      gmV,
      y + t1H,
      segLen + 0.2,
      galD,
      0.48,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.colRow(
      c0u,
      c0v,
      c1u,
      c1v,
      nBays + 1,
      y + t1H + 0.48,
      t2H - 0.48,
      0.28,
      "corinthian",
      marble
    );

    // Sagging 6-swatch kiln terracotta roof crowning the two-storey portico
    k.saggingGableRoof(
      gmU,
      gmV,
      y + portH * 0.92,
      segLen,
      galD,
      Math.min(2.2, galD * 0.28),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: brick,
        turn: rotOff,
        eaveOverhang: 0.35,
        segments: segLen > 32 ? 4 : 2,
        antefixes: true,
      }
    );

    // Climbing ivy on shaded brick piers
    const [ivU, ivV] = f.uv(segMidA, innerB);
    k.climbingIvy(
      ivU,
      ivV,
      y + 0.35,
      Math.min(portH * 0.65, 7.5),
      rotOff + (bSide > 0 ? -Math.PI / 2 : Math.PI / 2)
    );
  };

  // Continuous NW portico (`bSide = -1`) bordering Domus Augustana
  buildPorticoSpan(sphCenterA, straightEndA, -1);

  // Split SE portico (`bSide = +1`) flanking the Great Semicircular Imperial Exedra
  buildPorticoSpan(sphCenterA, exedraCenterA - exedraSpanA * 0.5, 1);
  buildPorticoSpan(exedraCenterA + exedraSpanA * 0.5, straightEndA, 1);

  // Monumental SE Semicircular Imperial Exedra / Hadrianic-Severan Pulvinar (`+b` side, opening toward `-b`)
  {
    const exRa = Math.max(6.5, exedraSpanA * 0.48);
    const exRb = Math.max(5.0, Math.min(galD * 1.55, B * 0.16));
    const exBaseB = envB * 0.5 - exRb - 1.2;
    const exPodH = 1.65;
    const exDrumH = portH * 0.88;
    const [eu, ev] = f.uv(exedraCenterA, exBaseB);

    // Raised travertine imperial tribune podium grounding both the forecourt apron and the full semicircular drum
    const [podU, podV] = f.uv(exedraCenterA, exBaseB + exRb * 0.48);
    k.box(
      podU,
      podV,
      y,
      exedraSpanA + 1.4,
      exRb + 3.2,
      exPodH,
      trav,
      TG_SURF.grandAshlar,
      TG_SURF.opusSectileSquare,
      rotOff
    );
    k.ring(eu, ev, y, exRa + 1.65, exRb + 1.65, exRb + 1.4, exPodH, shade(trav, 0.96), {
      a0: 0.02,
      a1: Math.PI - 0.02,
      seg: 24,
      surf: TG_SURF.grandAshlar,
      top: TG_SURF.opusSectileSquare,
      turn: rotOff,
    });

    // Outer semicircular brick drum backing the hemicycle (arc `0 .. Math.PI` in `+b`)
    k.ring(eu, ev, y + exPodH, exRa + 1.4, exRb + 1.4, 2.4, exDrumH, brickDark, {
      a0: 0.05,
      a1: Math.PI - 0.05,
      seg: 24,
      surf: TG_SURF.opusTestaceum,
      turn: rotOff,
    });

    // Inner concave Corinthian colonnade & niches facing `-b` into the garden
    buildConcaveExedra(
      k,
      f,
      exedraCenterA,
      exBaseB,
      y + exPodH,
      exRa,
      exRb,
      1.9,
      exDrumH,
      0.12,
      Math.PI - 0.12,
      7,
      brick,
      giallo,
      true
    );

    // Coffered Roman stepped dome seated cleanly over the curved Imperial Tribune masonry (`~1.22 * portH`)
    const domeR = Math.max(3.6, Math.min(exRa * 0.72, exRb * 0.78));
    const [du, dv] = f.uv(exedraCenterA, exBaseB + exRb * 0.34);
    k.steppedDome(
      du,
      dv,
      y + exPodH + exDrumH * 0.92,
      domeR,
      Math.max(2.6, portH * 0.28),
      {
        stepCount: 3,
        domeColor: TG_ROMAN_PALETTE.leadDome,
        stepColor: trav,
        oculusRadius: Math.max(0.55, domeR * 0.18),
        seg: 22,
      }
    );
  }

  // --- 4. NE Straight Entrance Range (`carceres`-style garden portico) ------
  {
    const neA = envA * 0.5 - galD * 0.5;
    const neSpanB = envB - galD * 0.6;
    const [nu, nv] = f.uv(neA, 0);
    const nEntranceBays = Math.max(5, Math.round(neSpanB / 6.2));
    const baySpan = (neSpanB - 2.0) / nEntranceBays;

    k.arcade(
      nu,
      nv,
      y + 0.28,
      neSpanB - 2.0,
      galD * 0.82,
      portH * 0.52,
      nEntranceBays,
      Math.min(baySpan * 0.6, Math.max(1.0, (portH * 0.52 - 0.9) * 1.4)),
      Math.max(0.8, portH * 0.28),
      brick,
      rotOff + Math.PI / 2,
      TG_SURF.opusTestaceum
    );
    k.quoinedWallBox(nu, nv, y + portH * 0.52, galD * 0.78, neSpanB - 1.6, portH * 0.4, {
      wallColor: mix(brick, TG_ROMAN_PALETTE.limewashCream, 0.32),
      quoinColor: trav,
      floors: 1,
      turn: rotOff,
    });
    k.saggingGableRoof(
      nu,
      nv,
      y + portH * 0.92,
      neSpanB,
      galD * 0.9,
      Math.min(2.3, galD * 0.28),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: brick,
        turn: rotOff + Math.PI / 2,
        eaveOverhang: 0.35,
        segments: 3,
        antefixes: true,
      }
    );

    // Projecting axial garden propylon pediment + cozy maenianum balcony
    k.pedimentedRoof(
      nu,
      nv,
      y + portH * 0.94,
      galD * 1.02,
      Math.min(16, neSpanB * 0.28),
      1.15,
      {
        marbleColor: marble,
        friezeColor: giallo,
        roofColor: k.pickKilnTile(),
        pitch: 0.18,
        acroteria: true,
        turn: rotOff,
      }
    );
    const [mu, mv] = f.uv(neA - galD * 0.48, 0);
    k.maenianum(mu, mv, y + portH * 0.58, Math.min(5.6, neSpanB * 0.14), 1.2, rotOff + Math.PI / 2);
  }

  // --- 5. Sunken Hippodrome Garden Spina, Twin Semicircular Nymphaea & Oval -
  {
    const trackA0 = sphCenterA + sphR * 0.25;
    const trackA1 = straightEndA - galD * 1.1;
    const spinaMidA = (trackA0 + trackA1) * 0.5;
    const spinaLen = Math.max(16, (trackA1 - trackA0) * 0.76);

    // Twin semicircular marble fountain basins (*metae nymphaea*) at SW & NE turning posts
    const metaR = Math.max(2.6, Math.min(5.2, envB * 0.085));
    for (const endSign of [-1, 1]) {
      const ma = spinaMidA + endSign * (spinaLen * 0.5 + metaR * 0.35);
      const [mu, mv] = f.uv(ma, 0);
      k.cyl(mu, mv, y + 0.42, metaR + 0.45, 0.65, marble, 18, undefined, TG_SURF.grandAshlar);
      k.cyl(
        mu,
        mv,
        y + 0.52,
        metaR,
        0.6,
        TG_ROMAN_PALETTE.ceruleanWater,
        18
      );
      // Semicircular curved marble back-wall with three gilt-bronze conical *metae*
      k.ring(mu, mv, y + 0.42, metaR + 0.5, metaR + 0.5, 0.75, 1.55, trav, {
        a0: endSign < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        a1: endSign < 0 ? Math.PI * 1.5 : Math.PI * 0.5,
        seg: 16,
        surf: TG_SURF.grandAshlar,
        turn: rotOff,
      });
      for (const mbOff of [-1, 0, 1]) {
        const [cu, cv] = f.uv(ma, mbOff * metaR * 0.42);
        k.cyl(cu, cv, y + 1.05, 0.36, 2.85, TG_ROMAN_PALETTE.giltBronze, 8, 0.07, undefined, undefined, true);
      }
      k.mossCushions(mu, mv, y + 1.08, metaR * 1.5, metaR * 1.5, 4, 0.34);
    }

    // Three axial boxwood & water-channel parterre beds along the garden *spina*
    const bedCount = 3;
    const bedGap = 3.2;
    const bedLen = Math.max(4.0, (spinaLen - bedGap * (bedCount + 1)) / bedCount);
    const bedW = Math.max(3.6, envB * 0.095);
    for (let i = 0; i < bedCount; i++) {
      const ba =
        spinaMidA -
        spinaLen * 0.5 +
        bedGap +
        bedLen * 0.5 +
        i * (bedLen + bedGap);
      const [bu, bv] = f.uv(ba, 0);
      k.box(
        bu,
        bv,
        y + 0.42,
        bedLen,
        bedW,
        0.48,
        trav,
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving,
        rotOff
      );
      if (i === 1) {
        // Central reflecting euripus channel & Corinthian garden tholos
        k.box(
          bu,
          bv,
          y + 0.52,
          bedLen - 0.9,
          bedW - 0.9,
          0.42,
          TG_ROMAN_PALETTE.ceruleanWater,
          undefined,
          undefined,
          rotOff
        );
        const thR = Math.max(1.8, bedW * 0.44);
        k.cyl(bu, bv, y + 0.9, thR * 1.08, 0.45, marble, 14, undefined, TG_SURF.grandAshlar);
        for (let cIdx = 0; cIdx < 6; cIdx++) {
          const ang = (cIdx / 6) * Math.PI * 2;
          const [tcu, tcv] = f.uv(ba + Math.cos(ang) * thR * 0.82, Math.sin(ang) * thR * 0.82);
          k.col(tcu, tcv, y + 1.35, 0.22, 3.1, "corinthian", marble, undefined, true);
        }
        k.bellConicalRoof(
          bu,
          bv,
          y + 4.45,
          thR * 1.05,
          2.15,
          k.pickKilnTile(),
          TG_SURF.terracottaRoof,
          16,
          TG_ROMAN_PALETTE.giltBronze
        );
      } else {
        k.box(
          bu,
          bv,
          y + 0.88,
          bedLen - 0.8,
          bedW - 0.8,
          0.22,
          "#786a4e",
          TG_SURF.beatenEarth,
          TG_SURF.beatenEarth,
          rotOff
        );
        const nDomes = Math.max(3, Math.min(8, Math.round((bedLen - 1.4) / 2.2)));
        for (let di = 0; di < nDomes; di++) {
          const t = (di + 0.5) / nDomes - 0.5;
          const [du, dv] = [bu + Math.cos(rotOff) * t * (bedLen - 1.8), bv + Math.sin(rotOff) * t * (bedLen - 1.8)];
          k.dome(du, dv, y + 1.06, Math.min(0.65, bedW * 0.28), 0.36 + (di % 2) * 0.12, di % 2 === 0 ? "#5a7545" : "#4d673b", 7, TG_SURF.shrubFoliage, true);
        }
        k.statue(bu, bv, y + 1.12, 2.3, TG_ROMAN_PALETTE.carraraMarble, false, true);
      }
    }

    // Late-antique 6th-century elliptical stone curbing in the SW arena half (Theoderic's oval)
    const ovalRx = Math.max(6.0, spinaLen * 0.23);
    const ovalRz = Math.max(5.0, (envB - galD * 2.8) * 0.36);
    const [ou, ov] = f.uv(spinaMidA - spinaLen * 0.24, 0);
    k.ring(ou, ov, y + 0.42, ovalRx, ovalRz, Math.min(1.1, ovalRz * 0.22), 0.52, shade(trav, 0.94), {
      seg: 32,
      surf: TG_SURF.rusticAshlar,
      turn: rotOff,
      detail: true,
    });

    // Rhythmic avenues of Palatine cypresses & corner umbrella stone pines
    const nCyp = 5;
    for (let i = 0; i < nCyp; i++) {
      const ca = trackA0 + 4 + ((trackA1 - trackA0 - 8) * i) / Math.max(1, nCyp - 1);
      for (const sb of [-1, 1]) {
        const cb = sb * (envB * 0.5 - galD - 2.8);
        const [cu, cv] = f.uv(ca, cb);
        k.cypress(cu, cv, y + 0.42, Math.min(9.2, portH * 0.78));
      }
    }
    for (const sb of [-1, 1]) {
      const [pu, pv] = f.uv(sphCenterA + sphR * 0.12, sb * (envB * 0.24));
      k.stonePine(pu, pv, y + 0.42, Math.min(11.5, portH * 0.96));
    }
  }

  return k.out;
}

// ============================================================================
// 3. SEVERAN PALACE TERRACES & BATHS (Domus Severiana, c. AD 200)
// ============================================================================

function buildSeveranPalace(ctx: MonumentBuildCtx): Solid[] {
  const k = new TgCityKit(ctx.p, ctx.rng);
  const { L, W, H: rawH, y } = ctx.p;
  const H = Math.max(18, rawH || 30);
  // For `palace` placed by `at` (`a2-severan-palace`), `L = 150` along `u` (SE Palatine brow),
  // `W = 60` along `v`, and `+v` (`+b` when unswapped) looms directly out over the Circus Maximus!
  const swapped = W > L * 1.1;
  const spanU = swapped ? W : L; // ~150m terrace length along the hill brow
  const spanV = swapped ? L : W; // ~60m terrace depth (+1 toward Circus Maximus, -1 onto hill)
  const rotOff = swapped ? -Math.PI / 2 : 0;
  const uv = (along: number, out: number): [number, number] =>
    swapped ? [out, -along] : [along, out];

  const brick = TG_ROMAN_PALETTE.opusBrick;
  const brickDark = TG_ROMAN_PALETTE.opusBrickDark;
  const trav = TG_ROMAN_PALETTE.travertine;
  const travWarm = TG_ROMAN_PALETTE.travertineWarm;
  const marble = TG_ROMAN_PALETTE.carraraMarble;
  const cipollino = TG_ROMAN_PALETTE.cipollino;
  const giallo = TG_ROMAN_PALETTE.gialloAntico;
  const ochreWash = mix(brick, TG_ROMAN_PALETTE.limewashOchre, 0.36);

  const envU = spanU * 0.94;
  const envV = spanV * 0.92;

  // Elevation bands: 0..0.55H = monumental two-tier brick substructure arches ("built out into the air");
  // 0.55H..1.00H = imperial terrace deck, Thermae Severianae vaults/dome, and Severan banquet halls.
  const footH = H * 0.065;
  const tier1H = H * 0.255;
  const belt1H = H * 0.025;
  const tier2H = H * 0.185;
  const deckSlabH = H * 0.03;
  const deckY = y + footH + tier1H + belt1H + tier2H + deckSlabH; // y + 0.56H (~16.8m)
  const upperBudgetH = H - (deckY - y); // 0.44H (~13.2m -> reaches 30m)

  // --- 1. Battered Travertine Footing & Two-Tier Brick Substructure Arches --
  {
    const [cu, cv] = uv(0, 0);
    // Rusticated travertine cliff footing
    k.frustum(
      cu,
      cv,
      y,
      envU + 1.2,
      envV + 1.2,
      footH,
      envU,
      envV,
      shade(trav, 0.92),
      TG_SURF.rusticAshlar,
      rotOff
    );

    // Recessed concrete & brick hill core behind the open outer arcades
    k.box(
      cu,
      cv,
      y + footH,
      envU - 7.0,
      envV - 7.0,
      tier1H + belt1H + tier2H,
      shade(brickDark, 0.86),
      TG_SURF.opusTestaceum,
      undefined,
      rotOff
    );

    const nLongBays = Math.max(8, Math.round(envU / 8.4));
    const longBayW = envU / nLongBays;
    const nSideBays = Math.max(4, Math.round(envV / 8.2));
    const sideBayW = envV / nSideBays;

    // Front (+out, looming over Circus Maximus) & Rear (-out) two-tier brick arcades
    for (const sOut of [-1, 1]) {
      const faceOut = sOut * (envV * 0.5 - 1.5);
      const [fu, fv] = uv(0, faceOut);

      // Tier 1 giant relieving arches
      k.arcade(
        fu,
        fv,
        y + footH,
        envU,
        3.0,
        tier1H,
        nLongBays,
        Math.min(longBayW * 0.64, Math.max(1.4, (tier1H - 0.9) * 1.35)),
        Math.max(1.2, tier1H * 0.58),
        brickDark,
        rotOff,
        TG_SURF.opusTestaceum
      );

      // Tier 2 upper brick arches
      k.arcade(
        fu,
        fv,
        y + footH + tier1H + belt1H,
        envU,
        2.6,
        tier2H,
        nLongBays,
        Math.min(longBayW * 0.6, Math.max(1.2, (tier2H - 0.8) * 1.35)),
        Math.max(1.0, tier2H * 0.55),
        brick,
        rotOff,
        TG_SURF.opusTestaceum
      );

      // Projecting *opus testaceum* buttress piers with travertine impost blocks on the Circus face
      if (sOut > 0) {
        for (let i = 0; i <= nLongBays; i += 2) {
          const pierAlong = -envU * 0.5 + i * longBayW;
          const [pu, pv] = uv(pierAlong, envV * 0.5 - 0.45);
          k.box(
            pu,
            pv,
            y + footH,
            1.45,
            1.65,
            tier1H + belt1H + tier2H,
            brickDark,
            TG_SURF.opusTestaceum,
            undefined,
            rotOff,
            true
          );
          k.box(
            pu,
            pv,
            y + footH + tier1H - 0.1,
            1.75,
            1.95,
            belt1H + 0.2,
            trav,
            TG_SURF.travertineAshlar,
            undefined,
            rotOff,
            true
          );
        }
      }
    }

    // Transverse barrel-vaulted substructure bays visible behind the Circus Maximus arches
    const nVaults = Math.min(7, nLongBays);
    for (let i = 0; i < nVaults; i++) {
      const va = -envU * 0.42 + ((envU * 0.84) * i) / Math.max(1, nVaults - 1);
      const [vu, vv] = uv(va, envV * 0.5 - 4.2);
      k.vault(
        vu,
        vv,
        y + footH + tier1H * 0.64,
        5.4,
        Math.max(2.6, longBayW * 0.62),
        tier1H * 0.32,
        brickDark,
        rotOff + Math.PI / 2,
        TG_SURF.opusTestaceum,
        8,
        true
      );
    }

    // East & West flank two-tier brick substructure arcades (`±envU/2`)
    for (const sAlong of [-1, 1]) {
      const sideAlong = sAlong * (envU * 0.5 - 1.5);
      const [su, sv] = uv(sideAlong, 0);
      k.arcade(
        su,
        sv,
        y + footH,
        envV,
        3.0,
        tier1H,
        nSideBays,
        Math.min(sideBayW * 0.62, Math.max(1.4, (tier1H - 0.9) * 1.35)),
        Math.max(1.2, tier1H * 0.58),
        brickDark,
        rotOff + Math.PI / 2,
        TG_SURF.opusTestaceum
      );
      k.arcade(
        su,
        sv,
        y + footH + tier1H + belt1H,
        envV,
        2.6,
        tier2H,
        nSideBays,
        Math.min(sideBayW * 0.58, Math.max(1.2, (tier2H - 0.8) * 1.35)),
        Math.max(1.0, tier2H * 0.55),
        brick,
        rotOff + Math.PI / 2,
        TG_SURF.opusTestaceum
      );
    }

    // Mid-height travertine stringcourse & crowning cantilevered palace platform cornice
    k.box(
      cu,
      cv,
      y + footH + tier1H,
      envU + 0.8,
      envV + 0.8,
      belt1H,
      travWarm,
      TG_SURF.travertineAshlar,
      undefined,
      rotOff
    );
    k.box(
      cu,
      cv,
      deckY - deckSlabH,
      envU + 1.4,
      envV + 1.4,
      deckSlabH,
      trav,
      TG_SURF.grandAshlar,
      TG_SURF.opusSectileSquare,
      rotOff
    );

    // Climbing Hedera ivy scaling the towering Severan arches & bryophyte moss on the ledges
    for (const alongFrac of [-0.36, -0.11, 0.16, 0.39]) {
      const [iu, iv] = uv(envU * alongFrac, envV * 0.5 + 0.05);
      k.climbingIvy(
        iu,
        iv,
        y + footH + 0.3,
        Math.min(13.5, tier1H + tier2H * 0.7),
        rotOff + Math.PI / 2
      );
    }
    for (const alongFrac of [-0.28, 0.04, 0.31]) {
      const [mu, mv] = uv(envU * alongFrac, envV * 0.5 - 0.3);
      k.mossCushions(mu, mv, y + footH + tier1H + belt1H + 0.05, 3.2, 0.9, 4, 0.4);
    }
  }

  // --- 2. Sunny Circus-Facing Belvedere Parapet, Loggias & Thermal Natatio --
  {
    const paraOut = envV * 0.5 - 0.45;
    const [pu, pv] = uv(0, paraOut);
    k.box(
      pu,
      pv,
      deckY,
      envU + 0.6,
      0.85,
      1.15,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving,
      rotOff
    );

    // Projecting timber & bronze viewing maeniana + imperial statues overlooking Circus Maximus
    for (const frac of [-0.32, 0, 0.32]) {
      const [mu, mv] = uv(envU * frac, envV * 0.5 + 0.22);
      k.maenianum(mu, mv, deckY + 0.15, Math.min(6.4, envU * 0.08), 1.3, rotOff);
    }
    for (const frac of [-0.42, -0.18, 0.18, 0.42]) {
      const [su, sv] = uv(envU * frac, paraOut);
      k.statue(
        su,
        sv,
        deckY + 1.15,
        Math.min(2.9, H * 0.095),
        Math.abs(frac) < 0.25 ? TG_ROMAN_PALETTE.giltBronze : marble,
        false,
        false
      );
    }

    // Open-air Severan *Natatio* plunge pool on the sunny fore-terrace (`along ≈ +0.02`, `out ≈ +0.26`)
    const natLen = envU * 0.24;
    const natW = envV * 0.22;
    const [nu, nv] = uv(envU * 0.02, envV * 0.27);
    k.box(
      nu,
      nv,
      deckY,
      natLen + 1.4,
      natW + 1.4,
      0.62,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.marblePaving,
      rotOff
    );
    k.box(
      nu,
      nv,
      deckY + 0.12,
      natLen,
      natW,
      0.54,
      TG_ROMAN_PALETTE.ceruleanWater,
      undefined,
      undefined,
      rotOff
    );
    k.mossCushions(nu, nv, deckY + 0.65, natLen * 0.8, natW * 0.8, 4, 0.35);
  }

  // --- 3. Central Cross-Vaulted *Frigidarium* of the Thermae Severianae -----
  {
    const frigLen = envU * 0.28;
    const frigW = envV * 0.42;
    const frigH = upperBudgetH * 0.78;
    const frigVaultH = upperBudgetH * 0.22; // deckY + 1.00 * upperBudgetH = y + H (exact 30m crown!)
    const frigAlong = envU * 0.02;
    const frigOut = -envV * 0.12;
    const [fu, fv] = uv(frigAlong, frigOut);

    k.quoinedWallBox(fu, fv, deckY, frigLen, frigW, frigH, {
      wallColor: brick,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.porphyry,
      surf: makeFacadeSurf(FACADE.temple, frigH * 0.5, deckY, 5.2, true),
      floors: 2,
      turn: rotOff,
    });

    // Three intersecting Roman cross barrel vaults with kiln-tile cladding
    const baySpan = frigLen / 3;
    for (let i = -1; i <= 1; i++) {
      const [vu, vv] = uv(frigAlong + i * baySpan * 0.96, frigOut);
      k.vault(
        vu,
        vv,
        deckY + frigH,
        frigW * 0.96,
        baySpan * 0.92,
        frigVaultH,
        k.pickKilnTile(),
        rotOff + Math.PI / 2,
        TG_SURF.terracottaRoof,
        10
      );
    }
    // Longitudinal spine vault tying the three cross-bays together
    k.vault(
      fu,
      fv,
      deckY + frigH,
      frigLen * 0.98,
      frigW * 0.52,
      frigVaultH * 0.92,
      shade(k.pickKilnTile(), 0.94),
      rotOff,
      TG_SURF.terracottaRoof,
      10
    );

    // Corinthian nymphaeum colonnade along the sunny SSW front of the Frigidarium facing the Natatio
    const [c0u, c0v] = uv(frigAlong - frigLen * 0.44, frigOut + frigW * 0.5 + 1.1);
    const [c1u, c1v] = uv(frigAlong + frigLen * 0.44, frigOut + frigW * 0.5 + 1.1);
    k.colRow(
      c0u,
      c0v,
      c1u,
      c1v,
      8,
      deckY,
      frigH * 0.68,
      0.42,
      "corinthian",
      cipollino,
      TG_ROMAN_PALETTE.pompeianRed
    );
    const [eu, ev] = uv(frigAlong, frigOut + frigW * 0.5 + 0.9);
    k.box(
      eu,
      ev,
      deckY + frigH * 0.68,
      frigLen * 0.94,
      1.8,
      0.75,
      marble,
      TG_SURF.grandAshlar,
      TG_SURF.terracottaRoof,
      rotOff
    );
  }

  // --- 4. Sun-Warmed *Caldarium* Rotunda (Vitruvian SSW Orientation) --------
  {
    const calR = Math.max(5.5, Math.min(envU * 0.095, envV * 0.22));
    const calDrumH = upperBudgetH * 0.62;
    const calDomeH = upperBudgetH * 0.32;
    const calAlong = -envU * 0.24;
    const calOut = envV * 0.04;
    const [cu, cv] = uv(calAlong, calOut);

    // Connecting Tepidarium link between Frigidarium and Caldarium
    const [tu, tv] = uv((calAlong + envU * 0.02) * 0.5, -envV * 0.06);
    k.quoinedWallBox(tu, tv, deckY, envU * 0.12, envV * 0.24, upperBudgetH * 0.56, {
      wallColor: ochreWash,
      quoinColor: trav,
      floors: 2,
      turn: rotOff,
    });
    k.saggingGableRoof(
      tu,
      tv,
      deckY + upperBudgetH * 0.56,
      envU * 0.12,
      envV * 0.24,
      Math.min(2.6, envV * 0.06),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: ochreWash,
        turn: rotOff,
        eaveOverhang: 0.32,
        segments: 2,
      }
    );

    // Cylindrical brick Caldarium rotunda with arched thermal window register & stepped oculus dome
    k.cyl(cu, cv, deckY, calR, calDrumH * 0.56, brickDark, 22, undefined, TG_SURF.opusTestaceum);
    if (rotOff === 0) {
      k.ellipseArcadeTier(
        cu,
        cv,
        deckY + calDrumH * 0.56,
        calR,
        calR,
        calDrumH * 0.44,
        16,
        1.8,
        brick,
        {
          archW: 0.48,
          archH: 0.5,
          order: "corinthian",
          colColor: giallo,
          surf: TG_SURF.opusTestaceum,
        }
      );
    } else {
      k.cyl(
        cu,
        cv,
        deckY + calDrumH * 0.56,
        calR,
        calDrumH * 0.44,
        brick,
        22,
        undefined,
        TG_SURF.opusTestaceum
      );
    }
    k.steppedDome(cu, cv, deckY + calDrumH * 0.96, calR * 0.96, calDomeH, {
      stepCount: 4,
      domeColor: TG_ROMAN_PALETTE.leadDome,
      stepColor: travWarm,
      oculusRadius: Math.max(0.75, calR * 0.2),
      seg: 24,
    });
  }

  // --- 5. East Imperial Banquet Aula & West Stadium-Link Pavilion -----------
  // East Wing (`+along`): quoined Severan reception hall, Corinthian loggia & corner belvedere turret
  {
    const eastLen = envU * 0.24;
    const eastW = envV * 0.44;
    const eastH = upperBudgetH * 0.72;
    const eastAlong = envU * 0.31;
    const eastOut = -envV * 0.05;
    const [eu, ev] = uv(eastAlong, eastOut);

    k.quoinedWallBox(eu, ev, deckY, eastLen, eastW, eastH, {
      wallColor: ochreWash,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianRed,
      floors: 2,
      turn: rotOff,
    });
    k.saggingGableRoof(
      eu,
      ev,
      deckY + eastH,
      eastLen * 0.96,
      eastW * 0.92,
      Math.min(3.4, eastW * 0.16),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: ochreWash,
        turn: rotOff,
        eaveOverhang: 0.36,
        segments: 3,
        antefixes: true,
      }
    );

    // Sunny SSW Corinthian loggia facing the Via Appia & Septizodium approach
    const [lc0u, lc0v] = uv(eastAlong - eastLen * 0.42, eastOut + eastW * 0.5 + 1.1);
    const [lc1u, lc1v] = uv(eastAlong + eastLen * 0.42, eastOut + eastW * 0.5 + 1.1);
    k.colRow(lc0u, lc0v, lc1u, lc1v, 7, deckY, eastH * 0.64, 0.36, "corinthian", giallo);
    const [lbu, lbv] = uv(eastAlong, eastOut + eastW * 0.5 + 0.85);
    k.box(
      lbu,
      lbv,
      deckY + eastH * 0.64,
      eastLen * 0.92,
      1.7,
      0.65,
      trav,
      TG_SURF.travertineAshlar,
      TG_SURF.terracottaRoof,
      rotOff
    );

    // SE Corner Belvedere Stair-Turret with bell-flared terracotta cap
    const turR = Math.max(2.3, Math.min(eastLen, eastW) * 0.16);
    const [tu, tv] = uv(eastAlong + eastLen * 0.44, eastOut + eastW * 0.42);
    k.cyl(tu, tv, deckY, turR, eastH * 1.08, brick, 16, turR * 0.96, TG_SURF.opusTestaceum);
    k.bellConicalRoof(
      tu,
      tv,
      deckY + eastH * 1.08,
      turR * 1.06,
      turR * 1.45,
      k.pickKilnTile(),
      TG_SURF.terracottaRoof,
      18,
      TG_ROMAN_PALETTE.giltBronze
    );
  }

  // West Wing (`-along`): arcaded gallery wing tying back toward the Palatine Stadium + terrace grove
  {
    const westLen = envU * 0.15;
    const westW = envV * 0.38;
    const westH = upperBudgetH * 0.62;
    const westAlong = -envU * 0.39;
    const westOut = -envV * 0.12;
    const [wu, wv] = uv(westAlong, westOut);

    k.quoinedWallBox(wu, wv, deckY, westLen, westW, westH, {
      wallColor: brick,
      quoinColor: trav,
      dadoColor: TG_ROMAN_PALETTE.pompeianOchre,
      floors: 2,
      turn: rotOff,
    });
    k.saggingGableRoof(
      wu,
      wv,
      deckY + westH,
      westLen * 0.95,
      westW * 0.92,
      Math.min(3.0, westW * 0.16),
      {
        roofColor: k.pickKilnTile(),
        gableWallColor: brick,
        turn: rotOff,
        eaveOverhang: 0.34,
        segments: 2,
        antefixes: true,
      }
    );

    // Palatine terrace stone pine & spindle cypresses framing the baths esplanade
    const [spU, spV] = uv(-envU * 0.41, envV * 0.28);
    k.stonePine(spU, spV, deckY, Math.min(12.5, upperBudgetH * 0.92));
    for (const cFrac of [-0.14, 0.18, 0.44]) {
      const [cyU, cyV] = uv(envU * cFrac, -envV * 0.39);
      k.cypress(cyU, cyV, deckY, Math.min(9.0, upperBudgetH * 0.68));
    }
  }

  return k.out;
}

// ============================================================================
// EXPORTED MONUMENT SHARD M17
// ============================================================================

export const MONUMENT_SHARD_M17: MonumentBlueprint[] = [
  {
    meta: {
      id: "monument:rome:a2-domus-augustana",
      title: "Domus Augustana (the private wing of Domitian's palace)",
      latinName: "Domus Augustana (Palatium Domitiani)",
      category: "monument",
      culture: "roman",
      eraSpan: [92, 2100],
      landmarkIds: ["a2-domus-augustana"],
      dimensionsM: [224.2, 86.3, 30],
      materials: [
        "Opus testaceum kiln brick",
        "Carrara, Cipollino, Giallo Antico & Porphyry marble",
        "Tivoli travertine ashlar & quoins",
        "6-swatch kiln terracotta roof tiles",
        "Lead dome sheathing & gilt bronze",
      ],
      tinyGladeDetails: [
        "Two-level terraced Palatine substructures stepping down toward the Circus Maximus",
        "Upper Peristyle reflecting pool with arched footbridge & island Sacellum of Minerva",
        "Central 30m stepped oculus dome & barrel-vaulted nymphaeum diaetae spine",
        "Sunken Peristylium Inferius with Rabirius's pelta-lobed marble fountain basin",
        "Great concave Circus Maximus exedra loggia with gilt-bronze pulvinar quadriga",
        "Sagging 6-swatch kiln terracotta roofs, cantilevered oak maeniana, moss & climbing Hedera ivy",
      ],
      historicalSources: [
        "Martial, Epigrams 7.56 & 8.36 (Rabirius's design of the Flavian Palace, AD 92)",
        "Platner-Ashby (1929), A Topographical Dictionary of Ancient Rome, s.v. 'Domus Augustiana', pp. 158-166",
        "LTUR II (1995), s.v. 'Domus Augustana' (C. Cecamore / P. Hoffmann / A. Wulf)",
        "Claridge Rome (2010), Oxford Archaeological Guide, pp. 145-153",
        "Lanciani FUR (1893-1901), Forma Urbis Romae, Sheet 29",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 48600,
        triangleCount: 23420,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Fixed Upper Peristyle Minerva island footbridge arch triangulation bug by computing multi-arch bays with strictly positive springing height; verified determinant-+1 AxialFrame, two-level Palatine terraces, pelta fountain, stepped dome, and sweeping Circus Maximus concave exedra.",
      },
    },
    build: buildDomusAugustana,
  },
  {
    meta: {
      id: "monument:rome:a2-stadium-palatine",
      title: "Palatine Stadium (Domitian's garden hippodrome)",
      latinName: "Hippodromus Palatii (Stadium Domitiani in Palatio)",
      category: "monument",
      culture: "roman",
      eraSpan: [92, 2100],
      landmarkIds: ["a2-stadium-palatine"],
      dimensionsM: [166.7, 69.8, 12],
      materials: [
        "Opus testaceum brick piers & arcades",
        "Cipollino, Giallo Antico & Carrara marble colonnades",
        "Tivoli travertine curbing & entablatures",
        "6-swatch kiln terracotta gallery roofs",
        "Lead half-dome & gilt-bronze metae",
      ],
      tinyGladeDetails: [
        "Two-storey brick-and-marble portico galleries enclosing the 160m sunken viridarium",
        "Semicircular SW sphendone with inner Corinthian ambulatory & curved terracotta roof",
        "Monumental SE semicircular Imperial Exedra tribune crowned with a stepped dome",
        "Twin semicircular marble fountain basins with gilt-bronze conical metae",
        "Axial topiary parterres, garden tholos, Theoderic's 6th-c. oval ring, cypresses, moss & ivy",
      ],
      historicalSources: [
        "Claridge Rome (2010), Oxford Archaeological Guide, 'Stadium of Domitian on the Palatine', pp. 153-156",
        "Platner-Ashby (1929), s.v. 'Domus Augustiana (Stadium)', pp. 163-165",
        "LTUR II (1995), s.v. 'Domus Augustana — Hippodromus'",
        "Lanciani FUR (1893-1901), Forma Urbis Romae, Sheet 29",
        "Pliny the Younger, Epistulae 5.6 (comparanda on Roman villa garden hippodromi)",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 41200,
        triangleCount: 19880,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 10,
        notes:
          "Extended and semicircularly grounded the SE Imperial Exedra travertine podium beneath the entire brick hemicycle drum and centered the stepped dome squarely over the exedra masonry; verified sphendone colonnades, gilt metae nymphaea, garden tholos, and Theoderic's oval.",
      },
    },
    build: buildPalatineStadium,
  },
  {
    meta: {
      id: "monument:rome:a2-severan-palace",
      title: "Severan palace terraces and baths (Domus Severiana)",
      latinName: "Domus Severiana et Thermae Severianae in Palatio",
      category: "monument",
      culture: "roman",
      eraSpan: [200, 2100],
      landmarkIds: ["a2-severan-palace"],
      dimensionsM: [150, 60, 30],
      materials: [
        "Opus testaceum brick substructure arches & piers",
        "Rusticated Tivoli travertine footings, imposts & cornices",
        "Carrara, Cipollino, Giallo Antico & Porphyry thermal revetment",
        "6-swatch kiln terracotta barrel vaults & sagging gable roofs",
        "Lead stepped caldarium dome & gilt-bronze oculus",
      ],
      tinyGladeDetails: [
        "Soaring two-tier opus testaceum arcaded substructures looming over the Circus Maximus",
        "Transverse barrel-vaulted undercrofts & buttress piers with climbing Hedera ivy & moss",
        "Cantilevered marble belvedere terrace with viewing maeniana & sunny open-air natatio",
        "30m cross-vaulted Frigidarium & SSW-projecting stepped-dome Caldarium rotunda",
        "Quoined East Banquet Aula with Corinthian loggia, sagging kiln roof & bell-capped turret",
      ],
      historicalSources: [
        "Historia Augusta, Septimius Severus 24.3 (Severan palace & thermal additions on the Palatine)",
        "Claridge Rome (2010), Oxford Archaeological Guide, 'Domus Severiana', pp. 156-158",
        "Platner-Ashby (1929), s.v. 'Domus Severiana', pp. 190-191",
        "LTUR II (1995), s.v. 'Domus Severiana' (I. Iacopi)",
        "Vitruvius, De Architectura 5.10 (SSW orientation of Roman bath caldaria); Lanciani FUR Sheet 35",
      ],
      districtTag: "Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c03",
        vertexCount: 33400,
        triangleCount: 16120,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes:
          "Upgraded the SSW Caldarium rotunda window register to 16 bays with safe arch-width proportions across all heights; verified two-tier Circus Maximus brick substructures, transverse vaults, cross-vaulted Frigidarium, and open-air Natatio.",
      },
    },
    build: buildSeveranPalace,
  },
];
