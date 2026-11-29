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
    "#e29c5e",
    "#da8950",
    "#d17046",
    "#c8613e",
    "#b5513a",
    "#bd6545",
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
  brickHerringbone: { k: SURF.paving, s: PAVING.brick, a: 0.35 } as Surface,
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

    // Timber wall-plate & eaves fascia soffit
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
      true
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

    // Plump terracotta ridge imbrex spine
    this.box(
      u,
      v,
      y + h - sag * 0.65 - 0.1,
      totalW + 0.12,
      0.38,
      0.24,
      shade(baseColor, 0.88),
      TG_SURF.terracottaRoof,
      undefined,
      turn,
      true
    );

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
   * Standing or equestrian bronze/marble statue on an ashlar pedestal.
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
      this.box(u, v, y, h * 0.52, h * 0.52, h * 0.54, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, 0, true);
      this.box(u, v, y + h * 0.5, h * 0.6, h * 0.6, h * 0.07, TG_ROMAN_PALETTE.carraraMarble, undefined, undefined, 0, true);
      base = y + h * 0.57;
    }
    if (mounted) {
      this.box(u, v, base + h * 0.24, h * 0.62, h * 0.22, h * 0.24, color, undefined, undefined, 0, true);
      for (const du of [-0.22, 0.22]) {
        for (const dv of [-0.07, 0.07]) {
          this.box(u + du * h, v + dv * h, base, h * 0.06, h * 0.06, h * 0.26, color, undefined, undefined, 0, true);
        }
      }
      this.box(u + h * 0.32, v, base + h * 0.38, h * 0.14, h * 0.11, h * 0.25, color, undefined, undefined, 0, true);
      this.cyl(u, v, base + h * 0.48, h * 0.09, h * 0.32, color, 7, h * 0.07, undefined, undefined, true);
      this.dome(u, v, base + h * 0.8, h * 0.065, h * 0.1, color, 7, undefined, true);
    } else {
      this.cyl(u, v, base, h * 0.14, h * 0.62, color, 7, h * 0.1, undefined, undefined, true);
      this.dome(u, v, base + h * 0.62, h * 0.075, h * 0.14, color, 7, undefined, true);
      this.box(u + h * 0.08, v, base + h * 0.38, h * 0.07, h * 0.07, h * 0.28, color, undefined, undefined, 0, true);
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
    // Plinth
    this.box(u, v, y, scaleM * 0.95, scaleM * 1.45, scaleM * 0.18, TG_ROMAN_PALETTE.travertine, TG_SURF.travertineAshlar, undefined, turn, true);
    const by = y + scaleM * 0.18;
    // Four abreast horses
    for (const horseZ of [-0.48, -0.16, 0.16, 0.48]) {
      const [hx, hz] = rotAt(scaleM * 0.22, horseZ * scaleM);
      this.box(hx, hz, by + scaleM * 0.22, scaleM * 0.48, scaleM * 0.16, scaleM * 0.2, color, undefined, undefined, turn, true);
      const [nhx, nhz] = rotAt(scaleM * 0.44, horseZ * scaleM);
      this.box(nhx, nhz, by + scaleM * 0.36, scaleM * 0.14, scaleM * 0.11, scaleM * 0.22, color, undefined, undefined, turn, true);
      for (const lx of [0.04, 0.38]) {
        const [legX, legZ] = rotAt(lx * scaleM, horseZ * scaleM);
        this.box(legX, legZ, by, scaleM * 0.06, scaleM * 0.12, scaleM * 0.24, color, undefined, undefined, turn, true);
      }
    }
    // Chariot car + victorious imperator
    const [cx, cz] = rotAt(-scaleM * 0.24, 0);
    this.cyl(cx, cz, by + scaleM * 0.1, scaleM * 0.2, scaleM * 0.28, color, 8, scaleM * 0.22, undefined, undefined, true);
    this.cyl(cx, cz, by + scaleM * 0.38, scaleM * 0.09, scaleM * 0.42, color, 7, scaleM * 0.07, undefined, undefined, true);
    this.dome(cx, cz, by + scaleM * 0.8, scaleM * 0.065, scaleM * 0.1, color, 7, undefined, true);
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
    const puffs = Math.max(3, Math.min(9, Math.round(climbH / 1.1)));
    const nx = Math.cos(normalAngle);
    const nz = Math.sin(normalAngle);
    const tx = -nz;
    const tz = nx;
    for (let i = 0; i < puffs; i++) {
      const t = i / Math.max(1, puffs - 1);
      const sway = Math.sin(t * 4.2 + u * 0.7) * 0.45 * (1 - t * 0.35);
      const r = (0.48 - t * 0.16) * (0.85 + this.rng() * 0.3);
      this.dome(
        u + nx * 0.14 + tx * sway,
        v + nz * 0.14 + tz * sway,
        baseY + t * climbH,
        r,
        r * 1.15,
        shade(TG_ROMAN_PALETTE.ivyLeaf, 0.9 + this.rng() * 0.24),
        7,
        TG_SURF.ivyFoliage,
        true
      );
    }
  }

  /**
   * Stylized spindle cypress tree (`detail: true`) for sacred groves, mausolea (Augustus/Hadrian), and peristyle gardens.
   */
  cypress(u: number, v: number, y: number, h = 9.5): void {
    this.cyl(u, v, y, h * 0.025, h * 0.18, TG_ROMAN_PALETTE.darkTimber, 6, h * 0.02, TG_SURF.timberGrain, undefined, true);
    this.cyl(u, v, y + h * 0.14, h * 0.11, h * 0.46, "#3a5734", 8, h * 0.085, TG_SURF.pineCanopy, undefined, true);
    this.cyl(u, v, y + h * 0.56, h * 0.088, h * 0.44, "#46663d", 8, 0.02, TG_SURF.pineCanopy, undefined, true);
  }

  /**
   * Stylized Roman umbrella stone pine (*Pinus pinea*) for hilltops, temple precincts, and gardens.
   */
  stonePine(u: number, v: number, y: number, h = 13.0): void {
    this.cyl(u, v, y, h * 0.032, h * 0.66, "#6e5038", 7, h * 0.02, TG_SURF.timberGrain, undefined, true);
    this.dome(u, v, y + h * 0.62, h * 0.38, h * 0.26, "#56723c", 10, TG_SURF.pineCanopy, true);
    this.dome(u + h * 0.12, v - h * 0.08, y + h * 0.65, h * 0.24, h * 0.18, "#617d44", 8, TG_SURF.pineCanopy, true);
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
    turn = 0
  ): void {
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    // Floor deck
    this.box(u, v, y, width, depth, 0.2, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
    // Supporting knee-brace corbels
    const nBr = Math.max(2, Math.round(width / 2.2));
    for (let i = 0; i < nBr; i++) {
      const lx = -width / 2 + 0.35 + ((width - 0.7) * i) / Math.max(1, nBr - 1);
      this.box(
        u + lx * ct,
        v + lx * st,
        y - 0.42,
        0.16,
        depth * 0.78,
        0.42,
        TG_ROMAN_PALETTE.darkTimber,
        TG_SURF.timberGrain,
        undefined,
        turn,
        true
      );
    }
    // Front railing + flowerbox
    const fz = depth / 2 - 0.06;
    const rx = u - fz * st;
    const rz = v + fz * ct;
    this.box(rx, rz, y + 0.2, width, 0.1, 0.88, TG_ROMAN_PALETTE.agedOak, TG_SURF.timberGrain, undefined, turn, true);
    if (width >= 2.2) {
      this.box(rx, rz, y + 0.88, Math.min(1.6, width * 0.45), 0.26, 0.24, TG_ROMAN_PALETTE.opusBrick, undefined, undefined, turn, true);
      this.box(rx, rz, y + 1.1, Math.min(1.5, width * 0.42), 0.24, 0.18, TG_ROMAN_PALETTE.mossVelvet, TG_SURF.shrubFoliage, undefined, turn, true);
    }
  }
}
