// Procedural UI materials for the Rome HUD: every stone, brick, marble, mosaic, bronze and timber
// surface in the interface is generated here at runtime from seeded noise. Each generator fills a
// height field and an albedo, which `renderSurface` lights from the top-left like a carved relief.
// Tiles wrap seamlessly; `frame9` builds 9-slice frames for CSS `border-image`.

export type RGB = readonly [number, number, number];

export function rgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

export const tint = (a: RGB, k: number): RGB => [a[0] * k, a[1] * k, a[2] * k];

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const mod = (n: number, m: number) => ((n % m) + m) % m;

export function smooth(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export function hash2(x: number, y: number, seed: number): number {
  let h =
    Math.imul(x | 0, 374761393) ^
    Math.imul(y | 0, 668265263) ^
    Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value noise on a lattice that repeats every (px, py) cells, so textures tile. */
export function vnoise(
  x: number,
  y: number,
  px: number,
  py: number,
  seed: number
): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const x0 = mod(xi, px);
  const x1 = mod(xi + 1, px);
  const y0 = mod(yi, py);
  const y1 = mod(yi + 1, py);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  const top = a + (b - a) * sx;
  return top + (c + (d - c) * sx - top) * sy;
}

/** Fractal noise over the unit tile: u, v in [0, 1), base lattice (px, py). Returns about [0, 1]. */
export function fbm(
  u: number,
  v: number,
  px: number,
  py: number,
  seed: number,
  octaves = 4,
  gain = 0.5
): number {
  let amp = 0.5;
  let sum = 0;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise(u * px * f, v * py * f, px * f, py * f, seed + o * 17);
    norm += amp;
    amp *= gain;
    f *= 2;
  }
  return sum / norm;
}

export class Surface {
  readonly h: Float32Array;
  readonly c: Float32Array;
  readonly a: Float32Array | null;

  constructor(
    readonly w: number,
    readonly ht: number,
    alpha = false
  ) {
    this.h = new Float32Array(w * ht);
    this.c = new Float32Array(w * ht * 3);
    this.a = alpha ? new Float32Array(w * ht) : null;
  }

  set(x: number, y: number, h: number, col: RGB, a = 1) {
    const i = y * this.w + x;
    this.h[i] = h;
    this.c[i * 3] = col[0];
    this.c[i * 3 + 1] = col[1];
    this.c[i * 3 + 2] = col[2];
    if (this.a) this.a[i] = a;
  }
}

export interface LightOpts {
  /** how strongly the height field tilts the normal (pixels of rise per unit height) */
  relief?: number;
  ambient?: number;
  spec?: number;
  specPow?: number;
  /** tiles wrap at their edges; frames do not */
  wrap?: boolean;
}

const LIGHT = (() => {
  const v = [-0.48, -0.62, 0.62];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l] as const;
})();
const HALF = (() => {
  const v = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l] as const;
})();

/** Light a surface from the top-left and return it as a canvas. */
export function renderSurface(s: Surface, o: LightOpts = {}): HTMLCanvasElement {
  const { w, ht } = s;
  const relief = o.relief ?? 3;
  const ambient = o.ambient ?? 0.42;
  const spec = o.spec ?? 0;
  const specPow = o.specPow ?? 16;
  const wrap = o.wrap ?? true;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = ht;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const img = ctx.createImageData(w, ht);
  const flat = ambient + (1 - ambient) * LIGHT[2];
  const at = (x: number, y: number) => {
    if (wrap) return s.h[mod(y, ht) * w + mod(x, w)];
    const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
    const cy = y < 0 ? 0 : y >= ht ? ht - 1 : y;
    return s.h[cy * w + cx];
  };
  for (let y = 0; y < ht; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const nx = -(at(x + 1, y) - at(x - 1, y)) * relief;
      const ny = -(at(x, y + 1) - at(x, y - 1)) * relief;
      const nl = 1 / Math.hypot(nx, ny, 1);
      const diffuse = Math.max(0, (nx * LIGHT[0] + ny * LIGHT[1] + LIGHT[2]) * nl);
      const shade = (ambient + (1 - ambient) * diffuse) / flat;
      let glint = 0;
      if (spec > 0) {
        const nh = Math.max(0, (nx * HALF[0] + ny * HALF[1] + HALF[2]) * nl);
        glint = Math.pow(nh, specPow) * spec;
      }
      img.data[i * 4] = clamp01(s.c[i * 3] * shade + glint) * 255;
      img.data[i * 4 + 1] = clamp01(s.c[i * 3 + 1] * shade + glint) * 255;
      img.data[i * 4 + 2] = clamp01(s.c[i * 3 + 2] * shade + glint * 0.85) * 255;
      img.data[i * 4 + 3] = s.a ? clamp01(s.a[i]) * 255 : 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export function canvasToUrl(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      resolve(blob ? URL.createObjectURL(blob) : canvas.toDataURL("image/png"));
    }, "image/png");
  });
}

// --- coursed masonry: ashlar blocks, Roman brick (opus latericium), slabs ---------------------------

export interface MasonryOpts {
  size?: number;
  rows: number;
  blocksPerRow: number;
  /** 0..1 how uneven the block lengths are */
  jitter?: number;
  /** joint width in pixels */
  mortar?: number;
  /** how far the face rounds over into the joint, in pixels */
  bevel?: number;
  palette: string[];
  mortarColor: string;
  /** block-to-block tone variation */
  tone?: number;
  /** chisel marks on the faces */
  grain?: number;
  /** 0..1 share of the face pitted and weathered */
  pits?: number;
  /** pixels the joints wander, for hand-laid courses */
  wobble?: number;
  seed?: number;
}

export function masonry(o: MasonryOpts): Surface {
  const W = o.size ?? 256;
  const rows = o.rows;
  const n = o.blocksPerRow;
  const rowH = W / rows;
  const L = W / n;
  const seed = o.seed ?? 1;
  const jitter = (o.jitter ?? 0.3) * 0.42;
  const mortar = o.mortar ?? 3;
  const bevel = o.bevel ?? 4;
  const tone = o.tone ?? 0.18;
  const grain = o.grain ?? 0.25;
  const pits = o.pits ?? 0.1;
  const wobble = o.wobble ?? 0;
  const palette = o.palette.map(rgb);
  const mortarCol = rgb(o.mortarColor);
  const s = new Surface(W, W);
  const edge = (r: number, k: number) =>
    (k + (hash2(mod(k, n), r, seed) - 0.5) * 2 * jitter) * L;
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const wx = wobble ? (fbm(u, v, 6, 6, seed + 3, 3) - 0.5) * 2 * wobble : 0;
      const wy = wobble ? (fbm(u, v, 6, 6, seed + 5, 3) - 0.5) * 2 * wobble : 0;
      const yy = mod(y + wy, W);
      const r = Math.floor(yy / rowH) % rows;
      const off = (r % 2) * L * 0.5 + hash2(r, 91, seed) * L * 0.25;
      const pos = mod(x + wx - off, W);
      let i = Math.floor(pos / L);
      if (pos < edge(r, i)) i -= 1;
      else if (pos >= edge(r, i + 1)) i += 1;
      const a = edge(r, i);
      const b = edge(r, i + 1);
      const dx = Math.min(pos - a, b - pos);
      const dy = Math.min(yy - r * rowH, (r + 1) * rowH - yy);
      const d = Math.min(dx, dy) - mortar / 2;
      const fine = fbm(u, v, 32, 32, seed + 7, 3);
      if (d <= 0) {
        s.set(x, y, -0.25 + fine * 0.12, tint(mortarCol, 0.82 + fine * 0.36));
        continue;
      }
      const bi = mod(i, n);
      const id = hash2(bi, r, seed + 11);
      const base = palette[Math.floor(id * palette.length) % palette.length];
      const blotch = fbm(u, v, 8, 8, seed + 13, 4);
      const worn = fine > 1 - pits * 0.9 ? 1 : 0;
      const k =
        (1 + (hash2(bi, r, seed + 12) - 0.5) * 2 * tone) *
        (0.86 + blotch * 0.28) *
        (1 - worn * 0.22);
      const face = smooth(0, bevel, d);
      const tilt = ((pos - a) / (b - a) - 0.5) * (hash2(bi, r, seed + 14) - 0.5) * 0.4;
      s.set(
        x,
        y,
        face + tilt * face + (fine - 0.5) * grain - worn * 0.18,
        tint(base, k * (0.94 + fine * 0.12))
      );
    }
  }
  return s;
}

// --- opus reticulatum: the diamond net of small tufa blocks ---------------------------------------------

export interface ReticulatumOpts {
  size?: number;
  cells: number;
  palette: string[];
  mortarColor: string;
  mortar?: number;
  seed?: number;
}

export function reticulatum(o: ReticulatumOpts): Surface {
  const W = o.size ?? 256;
  const n = o.cells;
  const p = W / n;
  const seed = o.seed ?? 1;
  const mortar = o.mortar ?? 2.4;
  const palette = o.palette.map(rgb);
  const mortarCol = rgb(o.mortarColor);
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const cu = (x + y) / p;
      const cv = (x - y) / p;
      const iu = Math.floor(cu);
      const iv = Math.floor(cv);
      const fu = cu - iu;
      const fv = cv - iv;
      const d = (Math.min(fu, 1 - fu, fv, 1 - fv) * p) / Math.SQRT2 - mortar / 2;
      const fine = fbm(x / W, y / W, 32, 32, seed + 7, 3);
      if (d <= 0) {
        s.set(x, y, -0.2 + fine * 0.1, tint(mortarCol, 0.85 + fine * 0.3));
        continue;
      }
      const id = hash2(mod(iu, n), mod(iv, n), seed + 3);
      const base = palette[Math.floor(id * palette.length) % palette.length];
      const k = 0.84 + hash2(mod(iu, n), mod(iv, n), seed + 4) * 0.3;
      s.set(
        x,
        y,
        smooth(0, 3.2, d) + (fine - 0.5) * 0.3,
        tint(base, k * (0.92 + fine * 0.16))
      );
    }
  }
  return s;
}

// --- veined marble, and speckled stones (porphyry, granite) --------------------------------------------

export interface MarbleOpts {
  size?: number;
  base: string;
  cloud: string;
  vein: string;
  /** whole-number vein counts across the tile, so the veins wrap */
  bands?: [number, number];
  turbulence?: number;
  sharpness?: number;
  strength?: number;
  seed?: number;
}

export function marble(o: MarbleOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const cloud = rgb(o.cloud);
  const vein = rgb(o.vein);
  const [kx, ky] = o.bands ?? [2, 3];
  const turb = o.turbulence ?? 1.1;
  const sharp = o.sharpness ?? 9;
  const strength = o.strength ?? 0.75;
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const warp = fbm(u, v, 3, 3, seed + 1, 5);
      const warp2 = fbm(u, v, 5, 5, seed + 2, 4);
      const v1 = Math.sin((u * kx + v * ky + warp * turb * 2.2) * Math.PI * 2);
      const v2 = Math.sin((u * ky - v * kx + warp2 * turb * 1.6) * Math.PI * 2);
      const t1 = Math.pow(1 - Math.abs(v1), sharp);
      const t2 = Math.pow(1 - Math.abs(v2), sharp * 1.8) * 0.55;
      const t = clamp01((t1 + t2) * strength);
      const haze = fbm(u, v, 4, 4, seed + 5, 4);
      const fine = fbm(u, v, 48, 48, seed + 9, 2);
      const col = mix(mix(base, cloud, smooth(0.35, 0.75, haze)), vein, t);
      s.set(x, y, -t * 0.25 + (fine - 0.5) * 0.05, tint(col, 0.97 + fine * 0.06));
    }
  }
  return s;
}

export interface SpeckledOpts {
  size?: number;
  base: string;
  flecks: string[];
  /** fleck cell size in pixels */
  cell?: number;
  density?: number;
  seed?: number;
}

export function speckled(o: SpeckledOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const cell = o.cell ?? 7;
  const n = Math.round(W / cell);
  const density = o.density ?? 0.6;
  const base = rgb(o.base);
  const flecks = o.flecks.map(rgb);
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const cx = (x / W) * n;
      const cy = (y / W) * n;
      const ix = Math.floor(cx);
      const iy = Math.floor(cy);
      let col = tint(base, 0.86 + fbm(u, v, 6, 6, seed + 1, 4) * 0.28);
      let h = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const gx = mod(ix + dx, n);
          const gy = mod(iy + dy, n);
          if (hash2(gx, gy, seed + 2) > density) continue;
          const px = ix + dx + hash2(gx, gy, seed + 3);
          const py = iy + dy + hash2(gx, gy, seed + 4);
          const r = 0.16 + hash2(gx, gy, seed + 5) * 0.3;
          const stretch = 0.6 + hash2(gx, gy, seed + 6) * 0.8;
          const dist = Math.hypot((cx - px) * stretch, (cy - py) / stretch);
          if (dist < r) {
            const f = flecks[Math.floor(hash2(gx, gy, seed + 7) * flecks.length) % flecks.length];
            col = mix(col, f, smooth(r, r * 0.55, dist));
            h = 0.04;
          }
        }
      }
      s.set(x, y, h, col);
    }
  }
  return s;
}

// --- timber planks -------------------------------------------------------------------------------

export interface WoodOpts {
  size?: number;
  planks: number;
  dark: string;
  light: string;
  gap?: number;
  seed?: number;
}

export function wood(o: WoodOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const planks = o.planks;
  const ph = W / planks;
  const gap = o.gap ?? 2.4;
  const dark = rgb(o.dark);
  const light = rgb(o.light);
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    const p = Math.floor(y / ph);
    const dy = Math.min(y - p * ph, (p + 1) * ph - y);
    const shiftU = hash2(p, 3, seed);
    const tone = 0.82 + hash2(p, 4, seed) * 0.34;
    for (let x = 0; x < W; x++) {
      const u = mod(x / W + shiftU, 1);
      const v = y / W;
      const d = dy - gap / 2;
      if (d <= 0) {
        s.set(x, y, -0.5, tint(dark, 0.28));
        continue;
      }
      const flow = fbm(u, v, 2, 20, seed + p * 7, 4);
      const ring = Math.sin((v * planks * 9 + flow * 7) * Math.PI * 2);
      const fibre = fbm(u, v, 3, 96, seed + 40, 3);
      const g = clamp01(0.5 + ring * 0.28 + (fibre - 0.5) * 0.7);
      s.set(
        x,
        y,
        smooth(0, 3, d) * 0.6 + (fibre - 0.5) * 0.35,
        tint(mix(dark, light, g), tone)
      );
    }
  }
  return s;
}

// --- hammered bronze with verdigris --------------------------------------------------------------------

export interface BronzeOpts {
  size?: number;
  base: string;
  bright: string;
  patina: string;
  patinaAmount?: number;
  dimples?: number;
  seed?: number;
}

export function bronze(o: BronzeOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const bright = rgb(o.bright);
  const patina = rgb(o.patina);
  const amount = o.patinaAmount ?? 0.35;
  const dimples = o.dimples ?? 12;
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const bump = vnoise(u * dimples, v * dimples, dimples, dimples, seed + 1);
      const bump2 = vnoise(u * dimples * 2.5, v * dimples * 2.5, dimples * 2.5, dimples * 2.5, seed + 2);
      const h = bump * bump * 0.8 + bump2 * 0.25;
      const cloud = fbm(u, v, 4, 4, seed + 3, 4);
      const fine = fbm(u, v, 40, 40, seed + 4, 2);
      const green = smooth(0.56, 0.74, cloud + (1 - bump) * 0.12) * amount;
      const col = mix(mix(base, bright, bump * 0.6), patina, green);
      s.set(x, y, h + (fine - 0.5) * 0.08, tint(col, 0.92 + fine * 0.16));
    }
  }
  return s;
}

// --- fresco plaster, concrete, brushed metal, wax, papyrus, blueprint ------------------------------------

function scratch(
  s: Surface,
  seed: number,
  count: number,
  paint: (x: number, y: number, k: number) => void
) {
  const W = s.w;
  for (let i = 0; i < count; i++) {
    let x = hash2(i, 1, seed) * W;
    let y = hash2(i, 2, seed) * W;
    let ang = hash2(i, 3, seed) * Math.PI * 2;
    const len = 30 + hash2(i, 4, seed) * 120;
    for (let k = 0; k < len; k++) {
      ang += (hash2(i, 100 + k, seed) - 0.5) * 0.55;
      x += Math.cos(ang);
      y += Math.sin(ang);
      paint(mod(Math.round(x), W), mod(Math.round(y), W), 1 - k / len);
    }
  }
}

export interface PlasterOpts {
  size?: number;
  base: string;
  shade: string;
  cracks?: number;
  crackColor?: string;
  seed?: number;
}

export function plaster(o: PlasterOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const shade = rgb(o.shade);
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const mott = fbm(u, v, 3, 3, seed + 1, 5);
      const brush = fbm(u, v, 4, 28, seed + 2, 3);
      const fine = fbm(u, v, 64, 64, seed + 3, 2);
      const col = mix(base, shade, smooth(0.3, 0.8, mott * 0.7 + brush * 0.3));
      s.set(x, y, brush * 0.25 + (fine - 0.5) * 0.18, tint(col, 0.93 + fine * 0.14));
    }
  }
  const crack = rgb(o.crackColor ?? "#1c1210");
  scratch(s, seed + 50, o.cracks ?? 5, (x, y, k) => {
    const i = y * W + x;
    s.h[i] -= 0.5 * k;
    const cur: RGB = [s.c[i * 3], s.c[i * 3 + 1], s.c[i * 3 + 2]];
    const col = mix(cur, crack, 0.55 * k);
    s.c[i * 3] = col[0];
    s.c[i * 3 + 1] = col[1];
    s.c[i * 3 + 2] = col[2];
  });
  return s;
}

export interface ConcreteOpts {
  size?: number;
  base: string;
  /** formwork seams every `seam` pixels, with a tie hole at each crossing; 0 for none */
  seam?: number;
  seed?: number;
}

export function concrete(o: ConcreteOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const seam = o.seam ?? 128;
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const mott = fbm(u, v, 4, 4, seed + 1, 5);
      const fine = hash2(x, y, seed + 2);
      const pore = fbm(u, v, 40, 40, seed + 3, 2) > 0.76 ? 1 : 0;
      let line = 0;
      let hole = 99;
      if (seam > 0) {
        const sx = Math.min(mod(x, seam), seam - mod(x, seam));
        const sy = Math.min(mod(y, seam), seam - mod(y, seam));
        line = Math.min(sx, sy) < 1 ? 1 : 0;
        hole = Math.hypot(
          mod(x - seam / 2, seam) - seam / 2,
          mod(y - seam / 2, seam) - seam / 2
        );
      }
      const inHole = hole < 5 ? 1 : 0;
      const k = 0.88 + mott * 0.22 + (fine - 0.5) * 0.06 - pore * 0.14 - line * 0.12 - inHole * 0.25;
      s.set(
        x,
        y,
        (fine - 0.5) * 0.12 - pore * 0.3 - line * 0.5 - (hole < 7 ? smooth(7, 3, hole) * 0.9 : 0),
        tint(base, k)
      );
    }
  }
  return s;
}

export interface BrushedOpts {
  size?: number;
  base: string;
  bright: string;
  seed?: number;
}

export function brushedMetal(o: BrushedOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const bright = rgb(o.bright);
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const streak = fbm(u, v, 2, 128, seed + 1, 3);
      const band = fbm(u, v, 1, 6, seed + 2, 2);
      s.set(
        x,
        y,
        (streak - 0.5) * 0.3,
        mix(base, bright, clamp01(streak * 0.7 + band * 0.3))
      );
    }
  }
  return s;
}

export interface WaxOpts {
  size?: number;
  base: string;
  scratchColor: string;
  scratches?: number;
  seed?: number;
}

export function wax(o: WaxOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const light = rgb(o.scratchColor);
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const swell = fbm(u, v, 3, 3, seed + 1, 4);
      const fine = fbm(u, v, 60, 60, seed + 2, 2);
      s.set(x, y, swell * 0.5, tint(base, 0.85 + swell * 0.3 + (fine - 0.5) * 0.08));
    }
  }
  scratch(s, seed + 9, o.scratches ?? 14, (x, y, k) => {
    const i = y * W + x;
    s.h[i] -= 0.35 * k;
    const cur: RGB = [s.c[i * 3], s.c[i * 3 + 1], s.c[i * 3 + 2]];
    const col = mix(cur, light, 0.3 * k);
    s.c[i * 3] = col[0];
    s.c[i * 3 + 1] = col[1];
    s.c[i * 3 + 2] = col[2];
  });
  return s;
}

export interface PapyrusOpts {
  size?: number;
  base: string;
  fibre: string;
  seed?: number;
}

export function papyrus(o: PapyrusOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const fibre = rgb(o.fibre);
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const across = fbm(u, v, 2, 80, seed + 1, 3);
      const down = fbm(u, v, 80, 2, seed + 2, 3);
      const stain = fbm(u, v, 3, 3, seed + 3, 4);
      const weave = Math.max(across, down);
      s.set(
        x,
        y,
        weave * 0.4,
        tint(mix(base, fibre, smooth(0.45, 0.85, weave)), 0.9 + stain * 0.18)
      );
    }
  }
  return s;
}

export interface BlueprintOpts {
  size?: number;
  base: string;
  line: string;
  minor?: number;
  major?: number;
  seed?: number;
}

export function blueprint(o: BlueprintOpts): Surface {
  const W = o.size ?? 256;
  const seed = o.seed ?? 1;
  const base = rgb(o.base);
  const line = rgb(o.line);
  const minor = o.minor ?? 16;
  const major = o.major ?? 64;
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const v = y / W;
      const grainN = fbm(u, v, 48, 48, seed + 1, 3);
      const wash = fbm(u, v, 3, 3, seed + 2, 4);
      const onMajor = x % major === 0 || y % major === 0;
      const onMinor = x % minor === 0 || y % minor === 0;
      const ink = onMajor ? 0.3 : onMinor ? 0.12 : 0;
      s.set(
        x,
        y,
        (grainN - 0.5) * 0.15,
        mix(tint(base, 0.86 + wash * 0.26 + (grainN - 0.5) * 0.08), line, ink)
      );
    }
  }
  return s;
}

// --- opus tessellatum mosaic ----------------------------------------------------------------------------

export interface MosaicOpts {
  size?: number;
  /** tessera size in pixels; must divide the tile */
  tessera: number;
  grout: string;
  /** colour of the tessera at grid cell (i, j) */
  pattern: (i: number, j: number, cols: number, rows: number) => string;
  seed?: number;
}

/** One tessera's contribution at local pixel (fx, fy): null in the grout. */
function tesseraAt(
  fx: number,
  fy: number,
  q: number,
  i: number,
  j: number,
  seed: number
): { h: number; k: number } | null {
  const l = 0.5 + hash2(i, j, seed + 1) * 0.9;
  const r = 0.5 + hash2(i, j, seed + 2) * 0.9;
  const t = 0.5 + hash2(i, j, seed + 3) * 0.9;
  const b = 0.5 + hash2(i, j, seed + 4) * 0.9;
  const d = Math.min(fx - l, q - r - fx, fy - t, q - b - fy);
  if (d < 0) return null;
  const tiltX = (hash2(i, j, seed + 5) - 0.5) * 0.9;
  const tiltY = (hash2(i, j, seed + 6) - 0.5) * 0.9;
  return {
    h: 0.5 + smooth(0, 1.4, d) * 0.4 + (fx / q - 0.5) * tiltX + (fy / q - 0.5) * tiltY,
    k: 0.84 + hash2(i, j, seed + 7) * 0.3,
  };
}

export function mosaic(o: MosaicOpts): Surface {
  const W = o.size ?? 256;
  const q = o.tessera;
  const n = Math.round(W / q);
  const seed = o.seed ?? 1;
  const grout = rgb(o.grout);
  const cache = new Map<string, RGB>();
  const colorOf = (hex: string) => {
    let c = cache.get(hex);
    if (!c) {
      c = rgb(hex);
      cache.set(hex, c);
    }
    return c;
  };
  const s = new Surface(W, W);
  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const i = Math.floor(x / q) % n;
      const j = Math.floor(y / q) % n;
      const cell = tesseraAt(x - i * q, y - j * q, q, i, j, seed);
      if (!cell) {
        s.set(x, y, 0, tint(grout, 0.8 + hash2(x, y, seed) * 0.3));
        continue;
      }
      s.set(x, y, cell.h, tint(colorOf(o.pattern(i, j, n, n)), cell.k));
    }
  }
  return s;
}

// --- 9-slice frames for CSS border-image ----------------------------------------------------------------

export interface FrameSample {
  h: number;
  c: RGB;
  a?: number;
}

export interface FramePoint {
  /** pixels along the side, from the end of the corner square */
  s: number;
  /** pixels in from the outer edge: 0 at the rim, `border` at the panel */
  t: number;
  side: 0 | 1 | 2 | 3;
  corner: boolean;
  /** in a corner: pixels from the outer corner along each axis */
  cu: number;
  cv: number;
  /** absolute pixel, for noise */
  x: number;
  y: number;
  border: number;
  edge: number;
}

export interface FrameOpts {
  /** length of each edge strip between the corners; the strip is repeated along the panel's sides */
  edge: number;
  border: number;
  sample: (p: FramePoint) => FrameSample;
}

/** A square frame image: corners `border` px, edges `edge` px long, transparent in the middle. */
export function frame9(o: FrameOpts): Surface {
  const B = o.border;
  const S = o.edge + B * 2;
  const s = new Surface(S, S, true);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const inX = x >= B && x < S - B;
      const inY = y >= B && y < S - B;
      if (inX && inY) {
        s.set(x, y, 0, [0, 0, 0], 0);
        continue;
      }
      const left = x < B;
      const top = y < B;
      let p: FramePoint;
      if (!inX && !inY) {
        const cu = left ? x : S - 1 - x;
        const cv = top ? y : S - 1 - y;
        p = {
          s: 0,
          t: Math.min(cu, cv),
          side: top ? 0 : 2,
          corner: true,
          cu,
          cv,
          x,
          y,
          border: B,
          edge: o.edge,
        };
      } else if (inX) {
        p = {
          s: x - B,
          t: top ? y : S - 1 - y,
          side: top ? 0 : 2,
          corner: false,
          cu: 0,
          cv: 0,
          x,
          y,
          border: B,
          edge: o.edge,
        };
      } else {
        p = {
          s: y - B,
          t: left ? x : S - 1 - x,
          side: left ? 3 : 1,
          corner: false,
          cu: 0,
          cv: 0,
          x,
          y,
          border: B,
          edge: o.edge,
        };
      }
      const out = o.sample(p);
      s.set(x, y, out.h, out.c, out.a ?? 1);
    }
  }
  return s;
}

/** Tessera lookup for mosaic frames: quantises a frame point to its tessera and shades the face. */
export function frameTessera(
  p: FramePoint,
  q: number,
  seed: number
): { i: number; j: number; face: { h: number; k: number } | null } {
  const along = p.corner ? p.cu : p.s;
  const across = p.corner ? p.cv : p.t;
  const i = Math.floor(along / q);
  const j = Math.floor(across / q);
  const face = tesseraAt(
    along - i * q,
    across - j * q,
    q,
    i + p.side * 97 + (p.corner ? 500 : 0),
    j,
    seed
  );
  return { i, j, face };
}
