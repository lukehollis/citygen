// Central Tiny Glade Architectural Solid Kit (`TgCityKit`)
// High-craft procedural builder emitting Mused-compatible `Solid[]` enriched with Tiny Glade's signature
// sagging 6-swatch kiln terracotta roofs, concave eaves bell-kicks, alternating travertine/tufa corner quoins,
// Pompeian painted dados, radial brick/stone arch voussoirs, coffered concrete domes & vaults, 3D bryophyte moss
// cushions, climbing Hedera ivy runs, cantilevered timber maeniana balconies, and Roman civic statuary.

import { rotate, type V2 } from "@/worlds/cities/engine/geo";
import type { Placed } from "@/worlds/cities/engine/landmarks";
import { makeRng, type Rng } from "@/worlds/cities/engine/rng";
import {
  FACADE,
  MASONRY,
  mix,
  PAVING,
  PLASTER,
  ROOF,
  shade,
  SURF,
  type Solid,
  type Surface,
} from "@/worlds/cities/engine/solids";
import type { Order } from "@/worlds/cities/engine/types";

export const TG_ROMAN_PALETTE = {
  travertine: "#e8dec8",
  travertineWarm: "#dfd2b7",
  carraraMarble: "#f4efe6",
  gialloAntico: "#dfc082",
  porphyry: "#6e353b",
  cipollino: "#ced8cc",
  peperino: "#9e988c",
  anisTufa: "#cab48b",
  opusBrick: "#be6f4e",
  opusBrickDark: "#a4583c",
  limewashCream: "#f1e4cf",
  limewashOchre: "#e7cea4",
  limewashApricot: "#e4be96",
  limewashRose: "#dfb299",
  pompeianRed: "#9f3f2f",
  pompeianOchre: "#c58d3e",
  kilnTiles: [
    "#c9976d",
    "#c18259",
    "#b86e4d",
    "#af6447",
    "#9f5842",
    "#b07454",
  ] as const,
  leadDome: "#7d858d",
  giltBronze: "#cda342",
  agedBronze: "#7d6238",
  verdigris: "#5c8673",
  agedOak: "#76563b",
  darkTimber: "#563d29",
  silexBasalt: "#575552",
  mossCrown: "#5c832e",
  mossVelvet: "#739c38",
  ivyLeaf: "#3d6432",
  ceruleanWater: "#3c8691",
  awningLinen: "#dfd0b2",
  awningMadder: "#ab4c37",
  awningSaffron: "#cca04e",
  awningWoad: "#4e6984",
} as const;

/** A plant a blueprint asks for: an instanced Art DB foliage prop (props.ts kind) at a world point, its yaw and scale. */
export interface TgPlantSpot { kind: string; x: number; y: number; z: number; r: number; s: number }

/**
 * Plants the vernacular blueprints ask for while the registry builds a house (open), drained per accepted blueprint.
 * Outside a vernacular build (monuments) the kit falls back to its solids.
 */
export const TG_PLANT_SINK: { open: boolean; spots: TgPlantSpot[] } = { open: false, spots: [] };

export const TG_SURF = {
  terracottaRoof: { k: SURF.roof, s: ROOF.terracotta, a: 0.48 } as Surface,
  slateRoof: { k: SURF.roof, s: ROOF.slate, a: 0.4 } as Surface,
  thatchRoof: { k: SURF.roof, s: ROOF.thatch, a: 0.42 } as Surface,
  metalDome: { k: SURF.roof, s: ROOF.metal, a: 1.0 } as Surface,
  travertineAshlar: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.58, b: 1.25 } as Surface,
  grandAshlar: { k: SURF.masonry, s: MASONRY.ashlar, a: 0.88, b: 1.75 } as Surface,
  opusTestaceum: { k: SURF.masonry, s: MASONRY.brick, a: 0.16, b: 0.44 } as Surface,
  rusticAshlar: { k: SURF.masonry, s: MASONRY.rustic, a: 0.72, b: 1.45 } as Surface,
  opusReticulatum: { k: SURF.masonry, s: MASONRY.reticulate, a: 0.24, b: 0.24 } as Surface,
  marblePaving: { k: SURF.paving, s: PAVING.marble, a: 1.2 } as Surface,
  opusSectileSquare: { k: SURF.paving, s: PAVING.pattern, a: 1.35 } as Surface,
  silexBasalt: { k: SURF.paving, s: PAVING.basalt, a: 0.75 } as Surface,
  cobbleCourt: { k: SURF.paving, s: PAVING.cobbles, a: 0.34 } as Surface,
  beatenEarth: { k: SURF.paving, s: PAVING.earth, a: 0.65 } as Surface,
  brickHerringbone: { k: SURF.paving, s: PAVING.brick, a: 0.35 } as Surface,
  /** Lime render over brick on walls with real openings: weathered, spalled and corner-worn by the city shader. */
  limewashRender: { k: SURF.plaster, s: PLASTER.limewash } as Surface,
  tufaRender: { k: SURF.plaster, s: PLASTER.tufaRender } as Surface,
  renderOverBrick: { k: SURF.plaster, s: PLASTER.overBrick } as Surface,
  timberGrain: { k: SURF.wood, s: 0, a: 0.22 } as Surface,
  linenCloth: { k: SURF.cloth, s: 0, a: 0.5 } as Surface,
  shrubFoliage: { k: SURF.foliage, s: 0, a: 0.5 } as Surface,
  ivyFoliage: { k: SURF.foliage, s: 1, a: 0.35 } as Surface,
  mossVelvet: { k: SURF.foliage, s: 2, a: 0.25 } as Surface,
  pineCanopy: { k: SURF.foliage, s: 3, a: 0.65 } as Surface,
} as const;

const normalizeColOrder = (
  o: Order | "plain"
): "doric" | "ionic" | "corinthian" | "tuscan" | "egyptian" | "plain" =>
  o === "composite" ? "corinthian" : o === "none" ? "plain" : o;

export function makeFacadeSurf(
  style: number,
  floorH: number,
  baseY: number,
  bayW = 3.1,
  stoneBase = true
): Surface {
  return {
    k: SURF.facade,
    s: style,
    a: floorH,
    b: bayW,
    base: baseY,
    stoneBase,
  };
}

/**
 * Fluent local-space builder for Tiny Glade Roman & historical monuments and vernacular buildings.
 * Coordinates `(u, v)` are in meters relative to `p.c`, rotated by `p.rot`:
 * - For deep buildings (temples, basilicas, baths, houses), `+u` is forward (front steps) and `v` is lateral width.
 * - `y` is absolute world elevation in meters (`p.y` is ground level at the site).
 */
export class TgCityKit {
  readonly out: Solid[] = [];
  readonly rng: Rng;

  constructor(
    public readonly p: Placed,
    rng?: Rng
  ) {
    this.rng =
      rng ??
      makeRng(
        Math.round(p.c[0] * 17 + p.c[1] * 31 + p.L * 7 + p.W * 13) | 1
      );
  }

  at(u: number, v: number): V2 {
    const q = rotate([u, v], this.p.rot);
    return [this.p.c[0] + q[0], this.p.c[1] + q[1]];
  }

  push(s: Solid, detail = false): Solid {
    if (detail) s.detail = true;
    this.out.push(s);
    return s;
  }

  /** Ask for an instanced plant (see TG_PLANT_SINK); false when no vernacular build is collecting them. */
  plant(kind: string, u: number, v: number, y: number, turn = 0, scale = 1): boolean {
    if (!TG_PLANT_SINK.open) return false;
    const [x, z] = this.at(u, v);
    // a prop's yaw turns its local +x to (cos r, -sin r): the kit's u axis at p.rot + turn is r = -(p.rot + turn)
    TG_PLANT_SINK.spots.push({ kind, x, y, z, r: -(this.p.rot + turn), s: scale });
    return true;
  }

  pickKilnTile(): string {
    return this.rng.pick(TG_ROMAN_PALETTE.kilnTiles);
  }

  box(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    surf?: Surface,
    top?: Surface,
    turn = 0,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      { t: "box", x, y, z, w, d, h, rot: this.p.rot + turn, c, surf, top },
      detail
    );
  }

  chamferedBlock(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    opts: {
      bevel?: number;
      surf?: Surface;
      top?: Surface;
      turn?: number;
      detail?: boolean;
    } = {}
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      {
        t: "bevel",
        x,
        y,
        z,
        w,
        d,
        h,
        rot: this.p.rot + (opts.turn ?? 0),
        bevel: opts.bevel ?? 0.035,
        c,
        surf: opts.surf,
        top: opts.top,
      },
      opts.detail ?? false
    );
  }

  frustum(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    w2: number,
    d2: number,
    c: string,
    surf?: Surface,
    turn = 0,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      {
        t: "frustum",
        x,
        y,
        z,
        w,
        d,
        h,
        w2,
        d2,
        rot: this.p.rot + turn,
        c,
        surf,
      },
      detail
    );
  }

  cyl(
    u: number,
    v: number,
    y: number,
    r: number,
    h: number,
    c: string,
    seg = 16,
    r2?: number,
    surf?: Surface,
    top?: Surface,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push({ t: "cyl", x, y, z, r, h, r2, seg, c, surf, top }, detail);
  }

  col(
    u: number,
    v: number,
    y: number,
    r: number,
    h: number,
    order: Order | "plain",
    c: string,
    paint?: string,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      {
        t: "column",
        x,
        y,
        z,
        r,
        h,
        order: normalizeColOrder(order),
        c,
        paint,
      },
      detail
    );
  }

  colRow(
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    n: number,
    y: number,
    h: number,
    r: number,
    order: Order | "plain",
    c: string,
    paint?: string
  ): void {
    const count = Math.max(1, Math.round(n));
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      this.col(
        u0 + (u1 - u0) * t,
        v0 + (v1 - v0) * t,
        y,
        r,
        h,
        order,
        c,
        paint
      );
    }
  }

  gable(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    surf: Surface = TG_SURF.terracottaRoof,
    c2?: string,
    turn = 0,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      {
        t: "gable",
        x,
        y,
        z,
        w,
        d,
        h,
        rot: this.p.rot + turn,
        c,
        surf,
        c2,
        top: { k: SURF.plain },
      },
      detail
    );
  }

  hip(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    surf: Surface = TG_SURF.terracottaRoof,
    turn = 0,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      { t: "hip", x, y, z, w, d, h, rot: this.p.rot + turn, c, surf },
      detail
    );
  }

  pyr(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    surf?: Surface,
    turn = 0,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      { t: "pyr", x, y, z, w, d, h, rot: this.p.rot + turn, c, surf },
      detail
    );
  }

  dome(
    u: number,
    v: number,
    y: number,
    r: number,
    h: number,
    c: string,
    seg = 24,
    surf: Surface = TG_SURF.metalDome,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push({ t: "dome", x, y, z, r, h, seg, c, surf }, detail);
  }

  vault(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    c: string,
    turn = 0,
    surf: Surface = TG_SURF.terracottaRoof,
    seg = 10,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      { t: "vault", x, y, z, w, d, h, rot: this.p.rot + turn, seg, c, surf },
      detail
    );
  }

  arcade(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    n: number,
    aw: number,
    ah: number,
    c: string,
    turn = 0,
    surf: Surface = TG_SURF.travertineAshlar,
    detail = false
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      {
        t: "arcade",
        x,
        y,
        z,
        w,
        d,
        h,
        n: Math.max(1, Math.round(n)),
        aw,
        ah,
        rot: this.p.rot + turn,
        c,
        surf,
      },
      detail
    );
  }

  ring(
    u: number,
    v: number,
    y: number,
    rx: number,
    rz: number,
    th: number,
    h: number,
    c: string,
    opts: {
      a0?: number;
      a1?: number;
      seg?: number;
      surf?: Surface;
      top?: Surface;
      turn?: number;
      detail?: boolean;
    } = {}
  ): Solid {
    const [x, z] = this.at(u, v);
    return this.push(
      {
        t: "ring",
        x,
        y,
        z,
        rx,
        rz,
        th,
        h,
        rot: this.p.rot + (opts.turn ?? 0),
        seg: opts.seg ?? 48,
        a0: opts.a0,
        a1: opts.a1,
        c,
        surf: opts.surf,
        top: opts.top,
      },
      opts.detail ?? false
    );
  }

  // --- High-Craft Tiny Glade Architectural Composites -----------------------------------------------

  eaveCourse(
    u: number,
    v: number,
    y: number,
    length: number,
    color: string,
    turn = 0
  ): void {
    this.chamferedBlock(u, v, y, length, 0.18, 0.12, color, {
      bevel: 0.025,
      surf: TG_SURF.terracottaRoof,
      top: TG_SURF.terracottaRoof,
      turn,
      detail: true,
    });
  }

  ridgeTiles(
    u: number,
    v: number,
    y: number,
    length: number,
    color: string,
    turn = 0
  ): void {
    const count = Math.max(1, Math.min(24, Math.ceil(length / 0.84)));
    const tileW = length / count;
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    for (let i = 0; i < count; i++) {
      const offset = -length / 2 + (i + 0.5) * tileW;
      this.vault(
        u + offset * ct,
        v + offset * st,
        y,
        tileW + 0.025,
        0.34,
        0.17,
        shade(color, 0.96 + (i % 3) * 0.025),
        turn,
        TG_SURF.terracottaRoof,
        6,
        true
      );
    }
  }

  hippedTileRoof(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    color: string,
    turn = 0
  ): void {
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    this.box(
      u,
      v,
      y - 0.14,
      w - 0.08,
      d - 0.04,
      0.16,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain,
      undefined,
      turn,
      true
    );
    this.hip(u, v, y, w, d, h, color, TG_SURF.terracottaRoof, turn);
    for (const side of [-1, 1]) {
      const eaveV = side * (d / 2 - 0.09);
      this.eaveCourse(u - eaveV * st, v + eaveV * ct, y - 0.02, w, shade(color, side > 0 ? 1.03 : 0.94), turn);
      const eaveU = side * (w / 2 - 0.09);
      this.eaveCourse(u + eaveU * ct, v + eaveU * st, y - 0.02, d - 0.18, shade(color, side > 0 ? 0.98 : 0.92), turn + Math.PI / 2);
    }
    if (w > d + 0.3) {
      this.ridgeTiles(u, v, y + h - 0.05, w - d + 0.28, shade(color, 0.9), turn);
    }
  }

  /**
   * Sculpted Tiny Glade sagging terracotta gable roof: splits the ridge into `segments` spans with
   * subtle quadratic mid-ridge sag, wide overhanging eaves with exposed oak rafter-tail fascia,
   * discrete 6-swatch kiln tile variation per span, and a continuous terracotta ridge-tile roll.
   */
  saggingGableRoof(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    opts: {
      roofColor?: string;
      gableWallColor?: string;
      turn?: number;
      sagAmount?: number;
      eaveOverhang?: number;
      segments?: number;
      antefixes?: boolean;
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const overhang = opts.eaveOverhang ?? 0.42;
    const totalW = w + overhang * 2;
    const totalD = d + overhang * 2;
    const baseColor = opts.roofColor ?? this.pickKilnTile();
    const gableC = opts.gableWallColor ?? TG_ROMAN_PALETTE.travertine;
    const segs = Math.max(1, Math.min(5, opts.segments ?? (w > 18 ? 3 : 2)));
    const sag = opts.sagAmount ?? Math.min(0.28, h * 0.085);

    // Timber wall-plate & eaves fascia soffit (non-detail so eaves stay visually sealed at mid/far range)
    this.box(
      u,
      v,
      y - 0.14,
      totalW - 0.08,
      totalD - 0.04,
      0.16,
      TG_ROMAN_PALETTE.agedOak,
      TG_SURF.timberGrain,
      undefined,
      turn,
      false
    );

    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const segW = totalW / segs;
    for (let i = 0; i < segs; i++) {
      const tNorm = segs === 1 ? 0 : (i + 0.5) / segs - 0.5; // -0.5..+0.5
      const localX = (i - (segs - 1) / 2) * segW;
      const du = localX * ct;
      const dv = localX * st;
      const midDrop = sag * (1 - 4 * tNorm * tNorm);
      const tileC = mix(baseColor, this.pickKilnTile(), 0.35);
      this.gable(
        u + du,
        v + dv,
        y,
        segW + 0.04,
        totalD,
        Math.max(0.35, h - midDrop),
        tileC,
        TG_SURF.terracottaRoof,
        gableC,
        turn
      );
    }

    // Individual half-round imbrices and thick tegula lips make the silhouette readable up close.
    this.ridgeTiles(u, v, y + h - sag * 0.65 - 0.04, totalW + 0.1, shade(baseColor, 0.88), turn);
    for (const side of [-1, 1]) {
      const eaveV = side * (totalD / 2 - 0.09);
      this.eaveCourse(
        u - eaveV * st,
        v + eaveV * ct,
        y - 0.02,
        totalW,
        shade(baseColor, side > 0 ? 1.03 : 0.94),
        turn
      );
    }

    if (opts.antefixes) {
      const nAnt = Math.max(3, Math.min(14, Math.floor(totalW / 2.2)));
      for (let i = 0; i < nAnt; i++) {
        const lx = -totalW / 2 + 0.5 + ((totalW - 1.0) * i) / Math.max(1, nAnt - 1);
        for (const side of [-1, 1]) {
          const lz = side * (totalD / 2 - 0.08);
          this.box(
            u + lx * ct - lz * st,
            v + lx * st + lz * ct,
            y + 0.02,
            0.22,
            0.16,
            0.32,
            TG_ROMAN_PALETTE.kilnTiles[0],
            undefined,
            undefined,
            turn,
            true
          );
        }
      }
    }
  }

  /**
   * Conical or bell-flared terracotta/lead turret or tholos roof with concave eaves flare & finial.
   */
  bellConicalRoof(
    u: number,
    v: number,
    y: number,
    radius: number,
    height: number,
    color: string = TG_ROMAN_PALETTE.kilnTiles[2],
    surf: Surface = TG_SURF.terracottaRoof,
    seg = 24,
    finialColor: string = TG_ROMAN_PALETTE.giltBronze
  ): void {
    // Lower flared eaves skirt (bell kick)
    const flareH = height * 0.24;
    this.cyl(
      u,
      v,
      y,
      radius * 1.08,
      flareH,
      shade(color, 0.96),
      seg,
      radius * 0.84,
      surf
    );
    // Upper conical cap
    this.cyl(
      u,
      v,
      y + flareH * 0.92,
      radius * 0.85,
      height - flareH * 0.92,
      color,
      seg,
      0,
      surf
    );
    // Molded finial bulb
    this.cyl(u, v, y + height - 0.05, radius * 0.07, height * 0.16, finialColor, 8, radius * 0.02, undefined, undefined, true);
  }

  /**
   * Warm Tiny Glade limewash/brick building body with stone socle, optional Pompeian painted dado,
   * travertine stringcourse belts, and alternating long-and-short stone corner quoins (`detail: true`).
   */
  quoinedWallBox(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    opts: {
      wallColor?: string;
      quoinColor?: string;
      dadoColor?: string;
      surf?: Surface;
      floors?: number;
      turn?: number;
      quoins?: boolean;
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const wallC = opts.wallColor ?? TG_ROMAN_PALETTE.limewashCream;
    const quoinC = opts.quoinColor ?? TG_ROMAN_PALETTE.travertine;
    const floors = opts.floors ?? Math.max(1, Math.round(h / 3.4));
    const fh = h / floors;
    const surf = opts.surf ?? makeFacadeSurf(floors >= 3 ? FACADE.insula : FACADE.domus, fh, y, 3.1, true);

    this.box(u, v, y, w, d, h, wallC, surf, undefined, turn);

    // Pompeian painted dado band at street foot
    if (opts.dadoColor) {
      this.box(
        u,
        v,
        y + 0.04,
        w + 0.08,
        d + 0.08,
        Math.min(1.25, h * 0.32),
        opts.dadoColor,
        undefined,
        undefined,
        turn,
        true
      );
    }

    // Travertine stringcourses between storeys
    for (let fl = 1; fl < floors; fl++) {
      this.box(
        u,
        v,
        y + fl * fh - 0.08,
        w + 0.22,
        d + 0.22,
        0.2,
        quoinC,
        TG_SURF.travertineAshlar,
        undefined,
        turn,
        true
      );
    }

    // Alternating long-and-short stone corner quoins
    if (opts.quoins !== false && h >= 2.6) {
      const ct = Math.cos(turn);
      const st = Math.sin(turn);
      const courseH = 0.58;
      const nCourses = Math.min(18, Math.floor((h - 0.2) / courseH));
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          for (let cIdx = 0; cIdx < nCourses; cIdx++) {
            const longX = cIdx % 2 === 0;
            const qw = longX ? 0.54 : 0.34;
            const qd = longX ? 0.34 : 0.54;
            const lx = sx * (w / 2 - qw / 2 + 0.05);
            const lz = sz * (d / 2 - qd / 2 + 0.05);
            const qc = shade(quoinC, 0.94 + ((cIdx * 7 + sx + sz) % 5) * 0.025);
            this.box(
              u + lx * ct - lz * st,
              v + lx * st + lz * ct,
              y + 0.1 + cIdx * courseH,
              qw,
              qd,
              courseH - 0.05,
              qc,
              TG_SURF.travertineAshlar,
              undefined,
              turn,
              true
            );
          }
        }
      }
    }
  }

  /**
   * Molded Roman temple / civic podium with base plinth, ashlar die, upper cornice, and front stairs
   * flanked by stone cheek-walls (*parotids*) with optional bronze tripods/statues.
   */
  steppedPodium(
    u: number,
    v: number,
    y: number,
    L: number,
    W: number,
    podH: number,
    opts: {
      stoneColor?: string;
      marbleColor?: string;
      frontStairs?: boolean;
      stairWidthFrac?: number;
      parotidStatues?: boolean;
    } = {}
  ): { topY: number; stairDepth: number } {
    const stone = opts.stoneColor ?? TG_ROMAN_PALETTE.travertine;
    const marble = opts.marbleColor ?? TG_ROMAN_PALETTE.carraraMarble;
    const hasStairs = opts.frontStairs !== false;
    const stairD = hasStairs ? Math.min(L * 0.2, Math.max(2.4, podH * 1.65)) : 0;

    // Base plinth
    this.box(u, v, y, L + 0.6, W + 0.6, podH * 0.18, shade(stone, 0.94), TG_SURF.travertineAshlar);
    // Main podium die
    this.box(
      u - stairD / 2,
      v,
      y + podH * 0.18,
      L - stairD,
      W,
      podH * 0.67,
      stone,
      TG_SURF.grandAshlar
    );
    // Crowning podium cornice & marble floor
    this.box(
      u - stairD / 2,
      v,
      y + podH * 0.85,
      L - stairD + 0.5,
      W + 0.5,
      podH * 0.15,
      shade(stone, 1.04),
      TG_SURF.travertineAshlar,
      TG_SURF.marblePaving
    );

    if (hasStairs && stairD > 0.5) {
      const stairW = W * (opts.stairWidthFrac ?? 0.72);
      const cheekW = Math.max(0.6, (W - stairW) / 2);
      for (const sv of [-1, 1]) {
        const cv = v + sv * (W / 2 - cheekW / 2);
        this.box(
          u + L / 2 - stairD / 2,
          cv,
          y + podH * 0.18,
          stairD,
          cheekW,
          podH * 0.82,
          stone,
          TG_SURF.grandAshlar,
          TG_SURF.marblePaving
        );
        if (opts.parotidStatues) {
          this.statue(
            u + L / 2 - Math.min(1.2, stairD * 0.35),
            cv,
            y + podH,
            Math.min(2.6, podH * 0.68),
            TG_ROMAN_PALETTE.agedBronze,
            false,
            false
          );
        }
      }
      const stepsN = Math.max(5, Math.min(22, Math.round(podH / 0.28)));
      for (let i = 0; i < stepsN; i++) {
        const sh = (podH * (i + 1)) / stepsN;
        const run = stairD * (1 - i / stepsN);
        const su = u + L / 2 - stairD + run / 2;
        this.box(su, v, y, run, stairW, sh, shade(marble, 0.97), undefined, TG_SURF.marblePaving);
      }
    }

    return { topY: y + podH, stairDepth: stairD };
  }

  /**
   * Classical entablature (architrave + sculpted frieze + projecting dentil cornice) + pedimented roof.
   */
  pedimentedRoof(
    u: number,
    v: number,
    y: number,
    L: number,
    W: number,
    entH: number,
    opts: {
      marbleColor?: string;
      friezeColor?: string;
      roofColor?: string;
      pitch?: number;
      acroteria?: boolean;
      apexQuadriga?: boolean;
      turn?: number;
    } = {}
  ): number {
    const turn = opts.turn ?? 0;
    const marble = opts.marbleColor ?? TG_ROMAN_PALETTE.carraraMarble;
    const frieze = opts.friezeColor ?? shade(marble, 0.93);
    const roof = opts.roofColor ?? this.pickKilnTile();
    const roofH = W * (opts.pitch ?? 0.17);

    // Architrave, frieze, and projecting cornice
    this.box(u, v, y, L, W, entH * 0.44, marble, TG_SURF.grandAshlar, undefined, turn);
    this.box(u, v, y + entH * 0.44, L + 0.16, W + 0.16, entH * 0.32, frieze, undefined, undefined, turn);
    this.box(u, v, y + entH * 0.76, L + 0.95, W + 0.95, entH * 0.24, shade(marble, 1.04), undefined, undefined, turn);

    // Pediment gable + ridge roll
    this.gable(u, v, y + entH, L + 1.25, W + 1.25, roofH, roof, TG_SURF.terracottaRoof, marble, turn);
    this.box(
      u,
      v,
      y + entH + roofH - 0.14,
      L + 1.35,
      0.48,
      0.3,
      shade(roof, 0.86),
      TG_SURF.terracottaRoof,
      undefined,
      turn,
      true
    );

    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    if (opts.acroteria !== false) {
      for (const su of [-1, 1]) {
        const lx = su * (L / 2 + 0.55);
        // Tympanum relief shadow panel
        this.box(
          u + lx * ct,
          v + lx * st,
          y + entH + 0.14,
          0.26,
          W * 0.48,
          roofH * 0.44,
          shade(marble, 0.94),
          undefined,
          undefined,
          turn,
          true
        );
        for (const sv of [-1, 1]) {
          const lz = sv * (W / 2 + 0.35);
          const ax = u + lx * ct - lz * st;
          const az = v + lx * st + lz * ct;
          this.box(ax, az, y + entH, 0.62, 0.62, 0.48, marble, undefined, undefined, turn, true);
          this.cyl(ax, az, y + entH + 0.48, 0.26, 0.95, TG_ROMAN_PALETTE.giltBronze, 6, 0.08, undefined, undefined, true);
        }
      }
    }
    if (opts.apexQuadriga) {
      const lx = L / 2 + 0.25;
      this.statue(
        u + lx * ct,
        v + lx * st,
        y + entH + roofH * 0.92,
        Math.min(3.8, W * 0.14),
        TG_ROMAN_PALETTE.giltBronze,
        true,
        false
      );
    }
    return y + entH + roofH;
  }

  /**
   * Stepped Roman concrete/lead or gilt-bronze dome on cylindrical rings with optional open oculus rim.
   */
  steppedDome(
    u: number,
    v: number,
    y: number,
    radius: number,
    domeH: number,
    opts: {
      stepCount?: number;
      domeColor?: string;
      stepColor?: string;
      oculusRadius?: number;
      seg?: number;
    } = {}
  ): void {
    const steps = opts.stepCount ?? 4;
    const domeC = opts.domeColor ?? TG_ROMAN_PALETTE.leadDome;
    const stepC = opts.stepColor ?? shade(domeC, 0.94);
    const seg = opts.seg ?? 28;
    const stepH = (domeH * 0.34) / Math.max(1, steps);
    for (let i = 0; i < steps; i++) {
      this.cyl(
        u,
        v,
        y + i * stepH,
        radius - i * (radius * 0.045),
        stepH + 0.05,
        shade(stepC, 0.96 + i * 0.015),
        seg,
        undefined,
        TG_SURF.metalDome
      );
    }
    const capBaseY = y + steps * stepH * 0.86;
    const capR = radius * (1 - steps * 0.042);
    const capH = domeH - (capBaseY - y);
    this.dome(u, v, capBaseY, capR, Math.max(1.2, capH), domeC, seg, TG_SURF.metalDome);
    if (opts.oculusRadius && opts.oculusRadius > 0.4) {
      this.ring(
        u,
        v,
        capBaseY + capH - 0.45,
        opts.oculusRadius + 0.55,
        opts.oculusRadius + 0.55,
        0.65,
        0.65,
        TG_ROMAN_PALETTE.giltBronze,
        { seg: 18, detail: true }
      );
    }
  }

  /**
   * Elliptical arcaded tier (amphitheaters, theaters, stadiums) with engaged classical columns & cornice.
   */
  ellipseArcadeTier(
    u: number,
    v: number,
    y: number,
    rx: number,
    rz: number,
    h: number,
    bays: number,
    wallDepth: number,
    color: string,
    opts: {
      a0?: number;
      a1?: number;
      archW?: number;
      archH?: number;
      order?: Order;
      colColor?: string;
      statuesInArches?: boolean;
      surf?: Surface;
    } = {}
  ): void {
    const a0 = opts.a0 ?? 0;
    const a1 = opts.a1 ?? Math.PI * 2;
    const span = a1 - a0;
    const archW = opts.archW ?? 0.62;
    const archH = opts.archH ?? 0.56;
    const surf = opts.surf ?? TG_SURF.travertineAshlar;
    const pt = (a: number): V2 => [u + Math.cos(a) * rx, v + Math.sin(a) * rz];
    for (let i = 0; i < bays; i++) {
      const t0 = a0 + (span * i) / bays;
      const t1 = a0 + (span * (i + 1)) / bays;
      const p0 = pt(t0);
      const p1 = pt(t1);
      const midU = (p0[0] + p1[0]) / 2;
      const midV = (p0[1] + p1[1]) / 2;
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      this.arcade(midU, midV, y, len + 0.06, wallDepth, h * 0.9, 1, len * archW, h * archH, color, ang, surf);
      if (opts.order) {
        const outK = 1 + (wallDepth * 0.42) / Math.max(4, Math.min(rx, rz));
        this.col(
          u + (p0[0] - u) * outK,
          v + (p0[1] - v) * outK,
          y + h * 0.02,
          Math.max(0.28, len * 0.075),
          h * 0.88,
          opts.order,
          opts.colColor ?? shade(color, 1.03),
          undefined,
          true
        );
      }
      if (opts.statuesInArches && i % 2 === 0) {
        this.statue(midU, midV, y + 0.35, Math.min(2.6, h * 0.38), TG_ROMAN_PALETTE.carraraMarble, false, false);
      }
    }
    // Continuous crowning cornice belt
    this.ring(u, v, y + h * 0.9, rx + 0.45, rz + 0.45, wallDepth + 0.85, h * 0.1, shade(color, 1.05), {
      a0,
      a1,
      seg: Math.min(72, Math.max(24, bays)),
      surf,
    });
  }

  /**
   * Sculpted standing or equestrian bronze/marble statue on a three-part molded ashlar pedestal.
   * All sculpted figure parts carry `detail: true` (no masonry `surf`) so `ruinify()` cleanly leaves
   * a weathered empty pedestal instead of a floating or decapitated statue.
   */
  statue(
    u: number,
    v: number,
    y: number,
    h: number,
    color: string = TG_ROMAN_PALETTE.agedBronze,
    mounted = false,
    pedestal = true
  ): void {
    let base = y;
    if (pedestal) {
      // Three-part classical Roman pedestal: molded travertine base plinth, inscribed die & marble cornice
      this.chamferedBlock(u, v, y, h * 0.58, h * 0.58, h * 0.12, TG_ROMAN_PALETTE.travertine, {
        bevel: 0.03,
        surf: TG_SURF.travertineAshlar,
        detail: true,
      });
      this.chamferedBlock(u, v, y + h * 0.12, h * 0.48, h * 0.48, h * 0.38, shade(TG_ROMAN_PALETTE.travertine, 1.03), {
        bevel: 0.025,
        surf: TG_SURF.grandAshlar,
        detail: true,
      });
      this.chamferedBlock(u, v, y + h * 0.5, h * 0.58, h * 0.58, h * 0.07, TG_ROMAN_PALETTE.carraraMarble, {
        bevel: 0.022,
        surf: TG_SURF.travertineAshlar,
        top: TG_SURF.marblePaving,
        detail: true,
      });
      base = y + h * 0.57;
    }
    const accent = shade(color, 1.09);
    const dark = shade(color, 0.86);
    if (mounted) {
      // Sculpted bronze plinth bar under hooves
      this.chamferedBlock(u, v, base, h * 0.56, h * 0.22, h * 0.035, dark, { bevel: 0.012, detail: true });
      const b0 = base + h * 0.03;
      // Three-part contoured horse barrel (muscular chest, sleek flank, rounded haunches)
      this.chamferedBlock(u, v, b0 + h * 0.24, h * 0.44, h * 0.17, h * 0.18, color, { bevel: 0.045, detail: true });
      this.dome(u + h * 0.16, v, b0 + h * 0.24, h * 0.115, h * 0.2, accent, 9, undefined, true);
      this.dome(u - h * 0.16, v, b0 + h * 0.24, h * 0.115, h * 0.19, color, 9, undefined, true);
      // Four slender tapered cylindrical legs (3 grounded, front-right raised in imperial stride)
      this.cyl(u - h * 0.19, v - h * 0.055, b0, h * 0.026, h * 0.27, dark, 7, h * 0.036, undefined, undefined, true);
      this.cyl(u - h * 0.19, v + h * 0.055, b0, h * 0.026, h * 0.27, dark, 7, h * 0.036, undefined, undefined, true);
      this.cyl(u + h * 0.19, v - h * 0.055, b0, h * 0.025, h * 0.27, dark, 7, h * 0.035, undefined, undefined, true);
      // Raised right foreleg (upper thigh + bent knee + proud lifted hoof)
      this.cyl(u + h * 0.21, v + h * 0.055, b0 + h * 0.14, h * 0.028, h * 0.14, color, 7, h * 0.034, undefined, undefined, true);
      this.chamferedBlock(u + h * 0.27, v + h * 0.055, b0 + h * 0.13, h * 0.12, h * 0.045, h * 0.045, dark, { bevel: 0.012, detail: true });
      // Flowing tail curving down behind haunches
      this.cyl(u - h * 0.26, v, b0 + h * 0.11, h * 0.032, h * 0.24, dark, 7, h * 0.018, undefined, undefined, true);
      // Arched tapered horse neck, crested mane & sculpted head/muzzle
      this.frustum(u + h * 0.23, v, b0 + h * 0.34, h * 0.13, h * 0.1, h * 0.19, h * 0.085, h * 0.07, color, undefined, 0, true);
      this.chamferedBlock(u + h * 0.29, v, b0 + h * 0.47, h * 0.15, h * 0.075, h * 0.08, accent, { bevel: 0.02, detail: true });
      this.dome(u + h * 0.25, v, b0 + h * 0.51, h * 0.048, h * 0.065, accent, 7, undefined, true);
      // Armored imperial rider: draped saddlecloth, cuirass torso, flowing paludamentum cloak, head & adlocutio arm
      this.chamferedBlock(u - h * 0.01, v, b0 + h * 0.36, h * 0.16, h * 0.2, h * 0.09, dark, { bevel: 0.02, detail: true });
      this.cyl(u, v, b0 + h * 0.42, h * 0.072, h * 0.29, accent, 8, h * 0.088, undefined, undefined, true);
      this.chamferedBlock(u - h * 0.06, v - h * 0.02, b0 + h * 0.43, h * 0.11, h * 0.15, h * 0.24, color, { bevel: 0.025, detail: true });
      this.dome(u + h * 0.01, v, b0 + h * 0.71, h * 0.058, h * 0.095, accent, 8, undefined, true);
      this.chamferedBlock(u + h * 0.1, v + h * 0.06, b0 + h * 0.62, h * 0.15, h * 0.042, h * 0.042, accent, { bevel: 0.012, detail: true });
    } else {
      // Draped standing toga/cuirass figure with shoulder fold, head & raised gesture arm
      this.chamferedBlock(u, v, base, h * 0.28, h * 0.28, h * 0.04, dark, { bevel: 0.012, detail: true });
      this.cyl(u, v, base + h * 0.04, h * 0.125, h * 0.56, color, 9, h * 0.095, undefined, undefined, true);
      this.chamferedBlock(u - h * 0.02, v, base + h * 0.38, h * 0.21, h * 0.14, h * 0.22, accent, { bevel: 0.03, detail: true });
      this.dome(u, v, base + h * 0.6, h * 0.068, h * 0.125, accent, 9, undefined, true);
      this.chamferedBlock(u + h * 0.09, v + h * 0.03, base + h * 0.46, h * 0.14, h * 0.055, h * 0.06, color, { bevel: 0.015, detail: true });
    }
  }

  /**
   * Four-horse triumphal bronze quadriga group for arches, mausolea, and temple apexes.
   */
  quadriga(
    u: number,
    v: number,
    y: number,
    scaleM = 3.8,
    turn = 0,
    color: string = TG_ROMAN_PALETTE.giltBronze
  ): void {
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const rotAt = (lx: number, lz: number): V2 => [u + lx * ct - lz * st, v + lx * st + lz * ct];
    const accent = shade(color, 1.08);
    const dark = shade(color, 0.86);
    // Molded travertine plinth
    this.chamferedBlock(u, v, y, scaleM * 0.95, scaleM * 1.45, scaleM * 0.18, TG_ROMAN_PALETTE.travertine, {
      bevel: 0.03,
      surf: TG_SURF.travertineAshlar,
      turn,
      detail: true,
    });
    const by = y + scaleM * 0.18;
    // Four abreast sculpted bronze horses
    for (const horseZ of [-0.48, -0.16, 0.16, 0.48]) {
      const [hx, hz] = rotAt(scaleM * 0.22, horseZ * scaleM);
      this.chamferedBlock(hx, hz, by + scaleM * 0.21, scaleM * 0.42, scaleM * 0.14, scaleM * 0.17, color, { bevel: 0.035, turn, detail: true });
      const [chx, chz] = rotAt(scaleM * 0.36, horseZ * scaleM);
      this.dome(chx, chz, by + scaleM * 0.21, scaleM * 0.095, scaleM * 0.17, accent, 8, undefined, true);
      const [nhx, nhz] = rotAt(scaleM * 0.41, horseZ * scaleM);
      this.frustum(nhx, nhz, by + scaleM * 0.32, scaleM * 0.12, scaleM * 0.09, scaleM * 0.18, scaleM * 0.075, scaleM * 0.06, color, undefined, turn, true);
      const [hdx, hdz] = rotAt(scaleM * 0.47, horseZ * scaleM);
      this.chamferedBlock(hdx, hdz, by + scaleM * 0.45, scaleM * 0.13, scaleM * 0.065, scaleM * 0.07, accent, { bevel: 0.018, turn, detail: true });
      for (const lx of [0.06, 0.36]) {
        const [legX, legZ] = rotAt(lx * scaleM, horseZ * scaleM);
        this.cyl(legX, legZ, by, scaleM * 0.028, scaleM * 0.23, dark, 6, scaleM * 0.036, undefined, undefined, true);
      }
    }
    // Chariot car + victorious imperator
    const [cx, cz] = rotAt(-scaleM * 0.24, 0);
    this.cyl(cx, cz, by + scaleM * 0.1, scaleM * 0.2, scaleM * 0.28, color, 10, scaleM * 0.22, undefined, undefined, true);
    this.cyl(cx, cz, by + scaleM * 0.38, scaleM * 0.085, scaleM * 0.42, accent, 8, scaleM * 0.075, undefined, undefined, true);
    this.dome(cx, cz, by + scaleM * 0.8, scaleM * 0.062, scaleM * 0.1, accent, 8, undefined, true);
  }

  /**
   * Egyptian red-granite obelisk on a travertine stepped pedestal with gilt pyramidion.
   */
  obelisk(
    u: number,
    v: number,
    y: number,
    totalH: number,
    graniteColor = "#b87962"
  ): void {
    const pedH = Math.max(2.4, totalH * 0.2);
    const baseW = Math.max(2.2, totalH * 0.11);
    this.box(u, v, y, baseW * 1.45, baseW * 1.45, pedH * 0.3, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar);
    this.box(u, v, y + pedH * 0.3, baseW * 1.15, baseW * 1.15, pedH * 0.7, TG_ROMAN_PALETTE.carraraMarble, TG_SURF.grandAshlar);
    const shaftH = (totalH - pedH) * 0.9;
    const tipH = (totalH - pedH) * 0.1;
    this.frustum(u, v, y + pedH, baseW * 0.82, baseW * 0.82, shaftH, baseW * 0.5, baseW * 0.5, graniteColor, TG_SURF.grandAshlar);
    this.pyr(u, v, y + pedH + shaftH, baseW * 0.5, baseW * 0.5, tipH, TG_ROMAN_PALETTE.giltBronze);
  }

  /**
   * Plump 3D bryophyte moss cushions (`SURF.foliage, s = 2`) nestled on damp plinths, eaves, or basin rims.
   */
  mossCushions(
    u: number,
    v: number,
    y: number,
    spreadU: number,
    spreadV: number,
    count = 4,
    radius = 0.42
  ): void {
    for (let i = 0; i < count; i++) {
      const du = (this.rng() - 0.5) * spreadU;
      const dv = (this.rng() - 0.5) * spreadV;
      const r = radius * (0.72 + this.rng() * 0.55);
      const c = i % 2 === 0 ? TG_ROMAN_PALETTE.mossCrown : TG_ROMAN_PALETTE.mossVelvet;
      this.dome(u + du, v + dv, y - 0.03, r, r * 0.48, c, 8, TG_SURF.mossVelvet, true);
    }
  }

  /**
   * 3D climbing *Hedera* ivy clusters clinging vertically up a masonry or ruin face.
   */
  climbingIvy(
    u: number,
    v: number,
    baseY: number,
    climbH: number,
    normalAngle = 0
  ): void {
    // A crooked woody runner hugging the wall with flattened, overlapping leaf clumps (never round caps standing off
    // the face): dark mature foliage low down, fresh yellow-green growth toward the tips.
    const puffs = Math.max(4, Math.min(14, Math.round(climbH / 0.55)));
    // a house collecting plants gets the instanced ivy patch with real leaves (its local +z out of the wall); the
    // runner's random draws are made either way so the city's other placements stay where they are
    const asProp = TG_PLANT_SINK.open;
    if (asProp) {
      const [x, z] = this.at(u, v);
      TG_PLANT_SINK.spots.push({ kind: "wall-ivy", x, y: baseY, z, r: Math.PI / 2 - (normalAngle + this.p.rot), s: Math.max(0.6, Math.min(2.4, climbH / 2.6)) });
      for (let i = 0; i < puffs; i++) { this.rng(); this.rng(); this.rng(); this.rng(); this.rng(); }
      return;
    }
    const nx = Math.cos(normalAngle);
    const nz = Math.sin(normalAngle);
    const tx = -nz;
    const tz = nx;
    const IVY_TONES = ["#46733a", "#52823c", "#62923f", "#7aa447"] as const;
    let prevU = u + nx * 0.05, prevV = v + nz * 0.05, prevY = baseY;
    for (let i = 0; i < puffs; i++) {
      const t = i / Math.max(1, puffs - 1);
      const sway = Math.sin(t * 4.2 + u * 0.7) * 0.42 * (1 - t * 0.3) + (this.rng() - 0.5) * 0.25;
      const cu = u + tx * sway, cv = v + tz * sway, cy = baseY + t * climbH;
      // the woody stem from the last clump to this one
      const du = cu - (prevU - nx * 0.05), dv = cv - (prevV - nz * 0.05);
      const len = Math.hypot(du, dv, cy - prevY);
      if (len > 0.05) {
        this.box((prevU + cu) / 2 + nx * 0.03, (prevV + cv) / 2 + nz * 0.03, prevY, 0.05, 0.05, Math.max(0.1, cy - prevY), "#5a4632", undefined, undefined, 0, true);
      }
      prevU = cu + nx * 0.05; prevV = cv + nz * 0.05; prevY = cy;
      const r = (0.38 - t * 0.11) * (0.85 + this.rng() * 0.25);
      const tone = IVY_TONES[Math.min(IVY_TONES.length - 1, Math.floor(t * 3.2 + this.rng() * 0.9))];
      // flattened against the wall: each clump's centre sits inside the wall so only a lens of it stands proud
      {
        const off = (i % 2 === 0 ? -1 : 1) * r * 0.35;
        const [px, pz] = this.at(cu + tx * off - nx * r * 0.3, cv + tz * off - nz * r * 0.3);
        this.push({
          t: "dome",
          x: px,
          y: cy - r * 0.35,
          z: pz,
          r: r * (0.62 + this.rng() * 0.2),
          h: r * 0.9,
          seg: 6,
          c: shade(tone, 0.95 + this.rng() * 0.12),
          surf: TG_SURF.ivyFoliage,
        }, true);
      }
    }
  }

  /**
   * Organic multi-clustered Mediterranean cypress (*Cupressus sempervirens*, `detail: true`) for sacred groves,
   * mausolea (Augustus/Hadrian), and peristyle gardens — layered soft foliage domes, never a faceted traffic cone.
   */
  cypress(u: number, v: number, y: number, h = 9.5): void {
    this.cyl(u, v, y, h * 0.028, h * 0.19, TG_ROMAN_PALETTE.darkTimber, 7, h * 0.02, TG_SURF.timberGrain, undefined, true);
    // Five layered organic foliage puffs creating a painterly flame-shaped Tuscan cypress silhouette
    this.dome(u, v, y + h * 0.12, h * 0.145, h * 0.26, "#2f4a2a", 10, TG_SURF.pineCanopy, true);
    this.dome(u + h * 0.018, v - h * 0.015, y + h * 0.27, h * 0.135, h * 0.27, "#385631", 10, TG_SURF.pineCanopy, true);
    this.dome(u - h * 0.016, v + h * 0.014, y + h * 0.44, h * 0.118, h * 0.26, "#406137", 10, TG_SURF.pineCanopy, true);
    this.dome(u + h * 0.012, v + h * 0.01, y + h * 0.62, h * 0.09, h * 0.23, "#496c3e", 10, TG_SURF.pineCanopy, true);
    this.dome(u, v, y + h * 0.78, h * 0.054, h * 0.22, "#517444", 9, TG_SURF.pineCanopy, true);
  }

  /**
   * Painterly Roman umbrella stone pine (*Pinus pinea*) with furrowed trunk & billowing 5-lobe Mediterranean crown.
   */
  stonePine(u: number, v: number, y: number, h = 13.0): void {
    this.cyl(u, v, y, h * 0.036, h * 0.64, "#6a4c35", 8, h * 0.022, TG_SURF.timberGrain, undefined, true);
    this.dome(u, v, y + h * 0.6, h * 0.36, h * 0.25, "#4a6835", 12, TG_SURF.pineCanopy, true);
    this.dome(u + h * 0.15, v - h * 0.09, y + h * 0.62, h * 0.25, h * 0.2, "#58763e", 10, TG_SURF.pineCanopy, true);
    this.dome(u - h * 0.14, v + h * 0.1, y + h * 0.61, h * 0.24, h * 0.19, "#4e6d38", 10, TG_SURF.pineCanopy, true);
    this.dome(u - h * 0.06, v - h * 0.14, y + h * 0.64, h * 0.21, h * 0.17, "#607f43", 9, TG_SURF.pineCanopy, true);
    this.dome(u + h * 0.05, v + h * 0.12, y + h * 0.67, h * 0.22, h * 0.18, "#678648", 9, TG_SURF.pineCanopy, true);
  }

  layeredCornice(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    color: string,
    opts: {
      projection?: number;
      turn?: number;
      surf?: Surface;
      modillions?: boolean;
    } = {}
  ): void {
    const projection = opts.projection ?? 0.12;
    const turn = opts.turn ?? 0;
    const surf = opts.surf ?? TG_SURF.travertineAshlar;
    const courseH = [0.22, 0.2, 0.25, 0.33];
    const courseProjection = [0.2, 0.02, 0.58, 1];
    let courseY = y;
    for (let i = 0; i < courseH.length; i++) {
      const height = h * courseH[i];
      const offset = projection * courseProjection[i];
      this.chamferedBlock(u, v, courseY, w + offset * 2, d + offset * 2, height, shade(color, 0.96 + i * 0.025), {
        bevel: Math.min(0.035, height * 0.18),
        surf,
        top: surf,
        turn,
        detail: true,
      });
      courseY += height;
    }
    if (opts.modillions) {
      const ct = Math.cos(turn);
      const st = Math.sin(turn);
      const count = Math.max(2, Math.min(24, Math.floor(w / 0.62)));
      for (let i = 0; i < count; i++) {
        const lx = -w / 2 + ((i + 0.5) * w) / count;
        const lz = d / 2 + projection * 0.5;
        this.chamferedBlock(
          u + lx * ct - lz * st,
          v + lx * st + lz * ct,
          y + h * 0.3,
          0.16,
          projection * 0.75 + 0.12,
          h * 0.3,
          shade(color, 0.93),
          { bevel: 0.018, surf, turn, detail: true }
        );
      }
    }
  }

  articulatedPier(
    u: number,
    v: number,
    y: number,
    w: number,
    d: number,
    h: number,
    color: string,
    opts: {
      turn?: number;
      surf?: Surface;
      baseH?: number;
      capH?: number;
      detail?: boolean;
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const surf = opts.surf ?? TG_SURF.travertineAshlar;
    const baseH = Math.min(opts.baseH ?? 0.24, h * 0.18);
    const capH = Math.min(opts.capH ?? 0.22, h * 0.16);
    const shaftH = Math.max(0.08, h - baseH - capH);
    this.chamferedBlock(u, v, y, w + 0.14, d + 0.14, baseH, shade(color, 0.94), {
      bevel: 0.035,
      surf,
      top: surf,
      turn,
      detail: true,
    });
    this.chamferedBlock(u, v, y + baseH, w, d, shaftH, color, {
      bevel: Math.min(0.04, w * 0.12, d * 0.12),
      surf,
      turn,
      detail: opts.detail ?? false,
    });
    this.chamferedBlock(u, v, y + baseH + shaftH, w + 0.18, d + 0.16, capH, shade(color, 1.04), {
      bevel: 0.035,
      surf,
      top: surf,
      turn,
      detail: true,
    });
  }

  romanOpening(
    u: number,
    v: number,
    y: number,
    w: number,
    h: number,
    opts: {
      turn?: number;
      depth?: number;
      frameWidth?: number;
      frameColor?: string;
      recessColor?: string;
      shutterColor?: string;
      relievingColor?: string;
      arched?: boolean;
      door?: boolean;
      mullion?: boolean;
      shutters?: "none" | "open" | "half" | "closed";
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const atFace = (lx: number, lz: number): V2 => [u + lx * ct - lz * st, v + lx * st + lz * ct];
    const depth = Math.max(0.12, Math.min(0.32, opts.depth ?? 0.2));
    const frameW = Math.max(0.08, Math.min(0.28, opts.frameWidth ?? 0.14));
    const frameC = opts.frameColor ?? TG_ROMAN_PALETTE.travertine;
    const recessC = opts.recessColor ?? (opts.door ? TG_ROMAN_PALETTE.darkTimber : "#302a30");
    const shutterC = opts.shutterColor ?? TG_ROMAN_PALETTE.agedOak;
    const [pu, pv] = atFace(0, 0.025);
    this.box(pu, pv, y, w, 0.06, h, recessC, opts.door ? TG_SURF.timberGrain : undefined, undefined, turn, true);

    const roundHead = opts.arched === true && h > w / 2 + 0.35;
    if (roundHead) {
      const [au, av] = atFace(0, depth * 0.48);
      const springH = h - w / 2;
      this.arcade(au, av, y, w + frameW * 2, depth, h + 0.3, 1, w, springH, frameC, turn, TG_SURF.travertineAshlar, true);
      for (const side of [-1, 1]) {
        const [iu, iv] = atFace(side * (w / 2 + frameW / 2), depth * 0.52);
        this.chamferedBlock(iu, iv, y + springH - 0.05, frameW + 0.12, depth + 0.08, 0.11, shade(frameC, 1.04), {
          bevel: 0.018,
          surf: TG_SURF.travertineAshlar,
          turn,
          detail: true,
        });
      }
      const [ku, kv] = atFace(0, depth * 0.56);
      this.chamferedBlock(ku, kv, y + h - 0.07, frameW * 0.92, depth + 0.1, 0.24, shade(frameC, 1.06), {
        bevel: 0.025,
        surf: TG_SURF.travertineAshlar,
        turn,
        detail: true,
      });
    } else {
      for (const side of [-1, 1]) {
        const [ju, jv] = atFace(side * (w / 2 + frameW / 2), depth * 0.5);
        this.chamferedBlock(ju, jv, y, frameW, depth, h + 0.06, frameC, {
          bevel: 0.022,
          surf: TG_SURF.travertineAshlar,
          turn,
          detail: true,
        });
      }
      const [lu, lv] = atFace(0, depth * 0.52);
      this.chamferedBlock(lu, lv, y + h, w + frameW * 2 + 0.14, depth + 0.06, 0.17, shade(frameC, 1.03), {
        bevel: 0.025,
        surf: TG_SURF.travertineAshlar,
        turn,
        detail: true,
      });
      if (opts.relievingColor) {
        const [bu, bv] = atFace(0, depth * 0.44);
        this.chamferedBlock(bu, bv, y + h + 0.17, w + frameW * 2 + 0.2, depth * 0.9, 0.12, opts.relievingColor, {
          bevel: 0.018,
          surf: TG_SURF.opusTestaceum,
          turn,
          detail: true,
        });
      }
    }

    const sillH = opts.door ? 0.08 : 0.12;
    const [su, sv] = atFace(0, depth * 0.52 + 0.03);
    this.chamferedBlock(su, sv, y - (opts.door ? 0.04 : 0.1), w + frameW * 2 + 0.18, depth + 0.12, sillH, shade(frameC, 0.98), {
      bevel: 0.025,
      surf: TG_SURF.travertineAshlar,
      top: TG_SURF.marblePaving,
      turn,
      detail: true,
    });

    if (opts.mullion && w > 0.42 && h > 0.42) {
      const [mu, mv] = atFace(0, 0.085);
      this.box(mu, mv, y + 0.02, 0.055, 0.07, h - 0.04, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
    }

    const shutters = opts.shutters ?? "none";
    if (shutters !== "none" && h > 0.32) {
      const halfSide = this.rng.chance(0.5) ? -1 : 1;
      const shutterW = Math.min(0.42, w * (shutters === "closed" ? 0.48 : 0.42));
      for (const side of [-1, 1]) {
        if (shutters === "half" && side !== halfSide) continue;
        const lx = shutters === "closed"
          ? side * w * 0.25
          : side * (w / 2 + frameW + shutterW / 2 + 0.035);
        const [shu, shv] = atFace(lx, shutters === "closed" ? 0.09 : depth * 0.35);
        this.chamferedBlock(shu, shv, y + 0.025, shutterW, 0.075, h - 0.05, shade(shutterC, side > 0 ? 1.03 : 0.96), {
          bevel: 0.015,
          surf: TG_SURF.timberGrain,
          turn,
          detail: true,
        });
        if (shutters === "closed") {
          const [bu, bv] = atFace(lx, 0.135);
          this.box(bu, bv, y + h * 0.68, shutterW * 0.88, 0.035, 0.045, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, turn, true);
        }
      }
    }

    if (opts.door) {
      const [du, dv] = atFace(0, 0.065);
      this.box(du, dv, y + 0.05, 0.025, 0.025, h - 0.1, "#211b19", undefined, undefined, turn, true);
      for (const side of [-1, 1]) {
        const [hu, hv] = atFace(side * Math.min(0.12, w * 0.12), 0.09);
        this.box(hu, hv, y + h * 0.48, 0.07, 0.05, 0.09, TG_ROMAN_PALETTE.agedBronze, undefined, undefined, turn, true);
      }
    }
  }

  supportedSteps(
    u: number,
    v: number,
    y: number,
    width: number,
    rise: number,
    run: number,
    opts: {
      turn?: number;
      color?: string;
      steps?: number;
      cheeks?: boolean;
      detail?: boolean;
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const color = opts.color ?? TG_ROMAN_PALETTE.travertine;
    const count = Math.max(1, Math.min(18, opts.steps ?? Math.round(rise / 0.16)));
    const stepD = run / count;
    for (let i = 0; i < count; i++) {
      const lz = run / 2 - (i + 0.5) * stepD;
      const stepH = (rise * (i + 1)) / count;
      this.chamferedBlock(u - lz * st, v + lz * ct, y, width, stepD + 0.025, stepH, shade(color, 0.95 + i * 0.012), {
        bevel: 0.025,
        surf: TG_SURF.travertineAshlar,
        top: TG_SURF.marblePaving,
        turn,
        detail: opts.detail ?? false,
      });
      if (opts.cheeks) {
        for (const side of [-1, 1]) {
          const lx = side * (width / 2 + 0.09);
          this.chamferedBlock(u + lx * ct - lz * st, v + lx * st + lz * ct, y, 0.18, stepD + 0.03, stepH + 0.12, color, {
            bevel: 0.025,
            surf: TG_SURF.travertineAshlar,
            turn,
            detail: true,
          });
        }
      }
    }
  }

  groundContact(
    u: number,
    v: number,
    y: number,
    length: number,
    opts: {
      turn?: number;
      color?: string;
      drain?: boolean;
      depth?: number;
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const color = opts.color ?? TG_ROMAN_PALETTE.travertineWarm;
    const depth = Math.max(0.16, Math.min(0.34, opts.depth ?? 0.24));
    this.chamferedBlock(u, v, y, length, depth, 0.14, shade(color, 0.9), {
      bevel: 0.03,
      surf: TG_SURF.rusticAshlar,
      top: TG_SURF.cobbleCourt,
      turn,
      detail: true,
    });
    if (opts.drain !== false) {
      const offset = depth / 2 + 0.065;
      this.box(u - offset * st, v + offset * ct, y + 0.015, Math.max(0.2, length - 0.12), 0.11, 0.035, TG_ROMAN_PALETTE.silexBasalt, TG_SURF.silexBasalt, undefined, turn, true);
    }
    const count = Math.max(2, Math.min(8, Math.floor(length / 1.7)));
    for (let i = 0; i < count; i++) {
      const lx = -length / 2 + ((i + 0.5) * length) / count + this.rng.range(-0.12, 0.12);
      const lz = -depth * 0.28;
      const patchW = Math.min(length / count * 0.68, this.rng.range(0.28, 0.58));
      this.chamferedBlock(u + lx * ct - lz * st, v + lx * st + lz * ct, y + 0.08, patchW, 0.09, this.rng.range(0.09, 0.2), shade(color, this.rng.range(0.84, 1.01)), {
        bevel: 0.018,
        surf: TG_SURF.rusticAshlar,
        turn,
        detail: true,
      });
    }
  }

  /**
   * A Roman roof smoke vent at a ridge: a hooded terracotta vent tile over a short opening, the way a house without a
   * chimney let its brazier and hearth smoke out (domestic chimney stacks are medieval; Roman houses vented through
   * louvred or hooded roof tiles, windows and the lightwell). Returns the world point its smoke rises from.
   */
  roofSmokeVent(
    u: number,
    v: number,
    ridgeY: number,
    turn = 0,
    scale = 1,
    tileColor: string = TG_ROMAN_PALETTE.kilnTiles[3]
  ): [number, number, number] {
    const w = 0.56 * scale;
    const d = 0.42 * scale;
    // two tile cheeks sunk into the ridge, the dark vent mouth between them, and a ridged tile hood
    for (const side of [-1, 1]) {
      const off = side * (w / 2 - 0.05 * scale);
      this.box(u + off * Math.cos(turn), v + off * Math.sin(turn), ridgeY - 0.28 * scale, 0.1 * scale, d, 0.52 * scale, shade(tileColor, 0.92), TG_SURF.terracottaRoof, undefined, turn, true);
    }
    this.box(u, v, ridgeY - 0.2 * scale, w - 0.2 * scale, d * 0.72, 0.36 * scale, "#3a2a22", undefined, undefined, turn, true);
    this.gable(u, v, ridgeY + 0.24 * scale, w + 0.14 * scale, d + 0.16 * scale, 0.17 * scale, tileColor, TG_SURF.terracottaRoof, shade(tileColor, 0.85), turn + Math.PI / 2, true);
    const [x, z] = this.at(u, v);
    return [x, ridgeY + 0.5 * scale, z];
  }

  windowBox(
    u: number,
    v: number,
    y: number,
    width: number,
    opts: {
      turn?: number;
      color?: string;
      blossomColors?: readonly string[];
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const color = opts.color ?? TG_ROMAN_PALETTE.opusBrick;
    this.chamferedBlock(u, v, y, width, 0.28, 0.22, color, {
      bevel: 0.025,
      surf: TG_SURF.opusTestaceum,
      turn,
      detail: true,
    });
    this.chamferedBlock(u, v, y + 0.2, width + 0.06, 0.32, 0.055, shade(color, 1.08), {
      bevel: 0.018,
      turn,
      detail: true,
    });
    this.box(u, v, y + 0.21, width - 0.08, 0.22, 0.035, "#403426", undefined, undefined, turn, true);
    // the box's planting: real leaves, flowers and trailing stems (instanced) when a house is collecting plants; the
    // random draws below are kept either way so the city's other placements do not move
    const planted = this.plant("box-planting", u, v, y + 0.235, turn, Math.max(0.55, Math.min(1.7, width)));
    const count = Math.max(2, Math.min(5, Math.floor(width / 0.22)));
    for (let i = 0; i < count; i++) {
      const lx = -width / 2 + ((i + 0.5) * width) / count + this.rng.range(-0.035, 0.035);
      const lz = this.rng.range(-0.04, 0.04);
      const radius = this.rng.range(0.11, 0.16);
      if (planted) {
        if (opts.blossomColors && (i + count) % 2 === 0) this.rng.pick(opts.blossomColors);
        continue;
      }
      this.dome(
        u + lx * ct - lz * st,
        v + lx * st + lz * ct,
        y + 0.23,
        radius,
        radius * 1.25,
        i % 2 === 0 ? TG_ROMAN_PALETTE.mossVelvet : TG_ROMAN_PALETTE.ivyLeaf,
        7,
        TG_SURF.shrubFoliage,
        true
      );
      if (opts.blossomColors && (i + count) % 2 === 0) {
        this.dome(
          u + lx * ct - lz * st,
          v + lx * st + lz * ct,
          y + 0.23 + radius,
          radius * 0.43,
          radius * 0.36,
          this.rng.pick(opts.blossomColors),
          6,
          TG_SURF.shrubFoliage,
          true
        );
      }
    }
  }

  /**
   * Recessed Roman garden bed (*viridarium* / *xystus* / cloister garth): warm tilled earth
   * (`TG_SURF.beatenEarth`) with layered muted sage/olive/myrtle shrub clusters and optional
   * travertine curb and delicate blossom accents — never a flat lime-green rectangle.
   */
  gardenBed(
    u: number,
    v: number,
    y: number,
    L: number,
    W: number,
    opts: {
      curb?: boolean;
      curbColor?: string;
      curbHeight?: number;
      earthHeight?: number;
      turn?: number;
      blossoms?: boolean;
      density?: number;
      detail?: boolean;
    } = {}
  ): void {
    const turn = opts.turn ?? 0;
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const atLocal = (lx: number, lz: number): V2 => [u + lx * ct - lz * st, v + lx * st + lz * ct];
    const curbH = opts.curb ? (opts.curbHeight ?? 0.24) : 0;
    const earthH = opts.earthHeight ?? 0.14;
    if (opts.curb) {
      this.box(
        u,
        v,
        y,
        L,
        W,
        curbH,
        opts.curbColor ?? TG_ROMAN_PALETTE.travertine,
        TG_SURF.travertineAshlar,
        TG_SURF.marblePaving,
        turn,
        opts.detail ?? false
      );
    }
    const pad = opts.curb ? Math.min(0.42, Math.min(L, W) * 0.08) : 0;
    const innerL = Math.max(0.8, L - pad * 2);
    const innerW = Math.max(0.8, W - pad * 2);
    const soilY = y + Math.max(0, curbH - 0.08);
    this.box(
      u,
      v,
      soilY,
      innerL,
      innerW,
      earthH,
      "#6e5e49",
      TG_SURF.beatenEarth,
      TG_SURF.beatenEarth,
      turn,
      opts.detail ?? false
    );
    const topSoilY = soilY + earthH;
    // Layered organic sage/olive/myrtle shrub pockets with breathing earth space between clusters
    const area = innerL * innerW;
    const density = opts.density ?? 1.0;
    const target = Math.max(4, Math.min(26, Math.round(Math.sqrt(area) * 1.15 * density)));
    const sageSwatches = ["#4f6b3e", "#5b7646", "#668050", "#476138", "#6d8354"];
    const blossomSwatches = ["#c88374", "#d6aa6f", "#b68c9a", "#dfd0b4"];
    const cols = Math.max(2, Math.round(Math.sqrt(target * (innerL / Math.max(1, innerW)))));
    const rows = Math.max(2, Math.ceil(target / cols));
    let placed = 0;
    for (let ci = 0; ci < cols && placed < target; ci++) {
      for (let ri = 0; ri < rows && placed < target; ri++) {
        // Leave occasional organic open tilled-earth pockets inside larger courts
        if (target >= 10 && ((ci * 7 + ri * 13) % 5 === 0) && ci > 0 && ci < cols - 1 && ri > 0 && ri < rows - 1) {
          continue;
        }
        const fx = (ci + 0.5) / cols - 0.5;
        const fz = (ri + 0.5) / rows - 0.5;
        const jx = (this.rng() - 0.5) * (innerL / cols) * 0.58;
        const jz = (this.rng() - 0.5) * (innerW / rows) * 0.58;
        const lx = Math.max(-innerL * 0.44, Math.min(innerL * 0.44, fx * innerL * 0.84 + jx));
        const lz = Math.max(-innerW * 0.44, Math.min(innerW * 0.44, fz * innerW * 0.84 + jz));
        const maxR = Math.min(2.1, Math.max(0.42, Math.min(innerL / cols, innerW / rows) * 0.44));
        const r = maxR * (0.68 + this.rng() * 0.42);
        const h = Math.min(1.15, Math.max(0.28, r * (0.58 + this.rng() * 0.34)));
        const [su, sv] = atLocal(lx, lz);
        this.dome(
          su,
          sv,
          topSoilY - 0.03,
          r,
          h,
          sageSwatches[(ci * 3 + ri * 5 + placed) % sageSwatches.length],
          7,
          TG_SURF.shrubFoliage,
          true
        );
        // Secondary offset foliage puff for soft irregular silhouette
        const offAng = this.rng() * Math.PI * 2;
        const [su2, sv2] = atLocal(lx + Math.cos(offAng) * r * 0.48, lz + Math.sin(offAng) * r * 0.48);
        this.dome(
          su2,
          sv2,
          topSoilY - 0.02,
          r * 0.68,
          h * 0.78,
          sageSwatches[(ci * 5 + ri * 2 + 1) % sageSwatches.length],
          6,
          TG_SURF.shrubFoliage,
          true
        );
        if ((opts.blossoms ?? true) && (ci + ri) % 3 === 0) {
          this.dome(
            su + Math.cos(offAng + 1.4) * r * 0.25,
            sv + Math.sin(offAng + 1.4) * r * 0.25,
            topSoilY + h * 0.68,
            Math.min(0.32, r * 0.32),
            Math.min(0.24, h * 0.34),
            blossomSwatches[(ci + ri * 2) % blossomSwatches.length],
            6,
            TG_SURF.shrubFoliage,
            true
          );
        }
        placed++;
      }
    }
  }

  /**
   * Cantilevered Roman wooden balcony (*maenianum*) with oak brackets, timber balustrade, and terracotta flowerbox.
   */
  maenianum(
    u: number,
    v: number,
    y: number,
    width: number,
    depth = 1.25,
    turn = 0,
    opts: {
      planter?: boolean;
      planterOffset?: number;
      blossomColors?: readonly string[];
    } = {}
  ): void {
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    const atBalcony = (lx: number, lz: number): V2 => [u + lx * ct - lz * st, v + lx * st + lz * ct];
    this.chamferedBlock(u, v, y, width, depth, 0.2, TG_ROMAN_PALETTE.agedOak, {
      bevel: 0.035,
      surf: TG_SURF.timberGrain,
      turn,
    });

    const nBr = Math.max(2, Math.min(8, Math.round(width / 2.2)));
    for (let i = 0; i < nBr; i++) {
      const lx = -width / 2 + 0.35 + ((width - 0.7) * i) / Math.max(1, nBr - 1);
      const [bu, bv] = atBalcony(lx, -depth * 0.04);
      this.box(bu, bv, y - 0.16, 0.16, depth * 0.92, 0.16, TG_ROMAN_PALETTE.darkTimber, TG_SURF.timberGrain, undefined, turn);
      for (let step = 0; step < 2; step++) {
        const bracketD = depth * (0.44 + step * 0.2);
        const lz = -depth / 2 + bracketD / 2 + 0.04;
        const [ku, kv] = atBalcony(lx, lz);
        this.chamferedBlock(ku, kv, y - 0.44 + step * 0.15, 0.18, bracketD, 0.16, TG_ROMAN_PALETTE.darkTimber, {
          bevel: 0.022,
          surf: TG_SURF.timberGrain,
          turn,
          detail: true,
        });
      }
      const [pu, pv] = atBalcony(lx, -depth / 2 + 0.08);
      this.chamferedBlock(pu, pv, y - 0.52, 0.28, 0.26, 0.16, TG_ROMAN_PALETTE.travertine, {
        bevel: 0.025,
        surf: TG_SURF.travertineAshlar,
        turn,
        detail: true,
      });
    }

    const frontZ = depth / 2 - 0.06;
    const [rx, rz] = atBalcony(0, frontZ);
    for (const railY of [y + 0.34, y + 0.94]) {
      this.chamferedBlock(rx, rz, railY, width, 0.11, 0.09, TG_ROMAN_PALETTE.agedOak, {
        bevel: 0.018,
        surf: TG_SURF.timberGrain,
        turn,
        detail: true,
      });
    }
    const balusters = Math.max(3, Math.min(14, Math.round(width / 0.48)));
    for (let i = 0; i < balusters; i++) {
      const lx = -width / 2 + (width * i) / Math.max(1, balusters - 1);
      const [pu, pv] = atBalcony(lx, frontZ);
      const post = i === 0 || i === balusters - 1;
      this.box(pu, pv, y + 0.2, post ? 0.12 : 0.055, post ? 0.12 : 0.065, 0.8, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
    }
    for (const side of [-1, 1]) {
      const [su, sv] = atBalcony(side * (width / 2 - 0.055), 0);
      this.chamferedBlock(su, sv, y + 0.94, 0.11, depth - 0.08, 0.09, TG_ROMAN_PALETTE.agedOak, {
        bevel: 0.018,
        surf: TG_SURF.timberGrain,
        turn,
        detail: true,
      });
      this.box(su, sv, y + 0.2, 0.1, 0.1, 0.8, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
    }

    if ((opts.planter ?? true) && width >= 2.2) {
      const [fu, fv] = atBalcony(opts.planterOffset ?? 0, frontZ - 0.07);
      this.windowBox(fu, fv, y + 0.78, Math.min(1.6, width * 0.45), {
        turn,
        blossomColors: opts.blossomColors,
      });
    }
  }
}
