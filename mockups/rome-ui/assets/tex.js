(() => {
  var __defProp = Object.defineProperty;
  var __returnValue = (v) => v;
  function __exportSetter(name, newValue) {
    this[name] = __returnValue.bind(null, newValue);
  }
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true,
        set: __exportSetter.bind(all, name)
      });
  };

  // src/components/rome-hud/proceduralTextures.ts
  var exports_proceduralTextures = {};
  __export(exports_proceduralTextures, {
    wood: () => wood,
    wax: () => wax,
    vnoise: () => vnoise,
    tint: () => tint,
    speckled: () => speckled,
    smooth: () => smooth,
    rgb: () => rgb,
    reticulatum: () => reticulatum,
    renderSurface: () => renderSurface,
    plaster: () => plaster,
    papyrus: () => papyrus,
    mosaic: () => mosaic,
    mix: () => mix,
    masonry: () => masonry,
    marble: () => marble,
    hash2: () => hash2,
    frameTessera: () => frameTessera,
    frame9: () => frame9,
    fbm: () => fbm,
    concrete: () => concrete,
    canvasToUrl: () => canvasToUrl,
    brushedMetal: () => brushedMetal,
    bronze: () => bronze,
    blueprint: () => blueprint,
    Surface: () => Surface
  });
  function rgb(hex) {
    const n = parseInt(hex.replace("#", ""), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }
  var mix = (a, b, t) => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t
  ];
  var tint = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  var clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
  var mod = (n, m) => (n % m + m) % m;
  function smooth(a, b, x) {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function hash2(x, y, seed) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
    h = Math.imul(h ^ h >>> 13, 1274126177);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  }
  function vnoise(x, y, px, py, seed) {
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
  function fbm(u, v, px, py, seed, octaves = 4, gain = 0.5) {
    let amp = 0.5;
    let sum = 0;
    let norm = 0;
    let f = 1;
    for (let o = 0;o < octaves; o++) {
      sum += amp * vnoise(u * px * f, v * py * f, px * f, py * f, seed + o * 17);
      norm += amp;
      amp *= gain;
      f *= 2;
    }
    return sum / norm;
  }

  class Surface {
    w;
    ht;
    h;
    c;
    a;
    constructor(w, ht, alpha = false) {
      this.w = w;
      this.ht = ht;
      this.h = new Float32Array(w * ht);
      this.c = new Float32Array(w * ht * 3);
      this.a = alpha ? new Float32Array(w * ht) : null;
    }
    set(x, y, h, col, a = 1) {
      const i = y * this.w + x;
      this.h[i] = h;
      this.c[i * 3] = col[0];
      this.c[i * 3 + 1] = col[1];
      this.c[i * 3 + 2] = col[2];
      if (this.a)
        this.a[i] = a;
    }
  }
  var LIGHT = (() => {
    const v = [-0.48, -0.62, 0.62];
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  })();
  var HALF = (() => {
    const v = [LIGHT[0], LIGHT[1], LIGHT[2] + 1];
    const l = Math.hypot(v[0], v[1], v[2]);
    return [v[0] / l, v[1] / l, v[2] / l];
  })();
  function renderSurface(s, o = {}) {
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
    if (!ctx)
      return canvas;
    const img = ctx.createImageData(w, ht);
    const flat = ambient + (1 - ambient) * LIGHT[2];
    const at = (x, y) => {
      if (wrap)
        return s.h[mod(y, ht) * w + mod(x, w)];
      const cx = x < 0 ? 0 : x >= w ? w - 1 : x;
      const cy = y < 0 ? 0 : y >= ht ? ht - 1 : y;
      return s.h[cy * w + cx];
    };
    for (let y = 0;y < ht; y++) {
      for (let x = 0;x < w; x++) {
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
  function canvasToUrl(canvas) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => {
        resolve(blob ? URL.createObjectURL(blob) : canvas.toDataURL("image/png"));
      }, "image/png");
    });
  }
  function masonry(o) {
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
    const edge = (r, k) => (k + (hash2(mod(k, n), r, seed) - 0.5) * 2 * jitter) * L;
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
        const u = x / W;
        const v = y / W;
        const wx = wobble ? (fbm(u, v, 6, 6, seed + 3, 3) - 0.5) * 2 * wobble : 0;
        const wy = wobble ? (fbm(u, v, 6, 6, seed + 5, 3) - 0.5) * 2 * wobble : 0;
        const yy = mod(y + wy, W);
        const r = Math.floor(yy / rowH) % rows;
        const off = r % 2 * L * 0.5 + hash2(r, 91, seed) * L * 0.25;
        const pos = mod(x + wx - off, W);
        let i = Math.floor(pos / L);
        if (pos < edge(r, i))
          i -= 1;
        else if (pos >= edge(r, i + 1))
          i += 1;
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
        const k = (1 + (hash2(bi, r, seed + 12) - 0.5) * 2 * tone) * (0.86 + blotch * 0.28) * (1 - worn * 0.22);
        const face = smooth(0, bevel, d);
        const tilt = ((pos - a) / (b - a) - 0.5) * (hash2(bi, r, seed + 14) - 0.5) * 0.4;
        s.set(x, y, face + tilt * face + (fine - 0.5) * grain - worn * 0.18, tint(base, k * (0.94 + fine * 0.12)));
      }
    }
    return s;
  }
  function reticulatum(o) {
    const W = o.size ?? 256;
    const n = o.cells;
    const p = W / n;
    const seed = o.seed ?? 1;
    const mortar = o.mortar ?? 2.4;
    const palette = o.palette.map(rgb);
    const mortarCol = rgb(o.mortarColor);
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
        const cu = (x + y) / p;
        const cv = (x - y) / p;
        const iu = Math.floor(cu);
        const iv = Math.floor(cv);
        const fu = cu - iu;
        const fv = cv - iv;
        const d = Math.min(fu, 1 - fu, fv, 1 - fv) * p / Math.SQRT2 - mortar / 2;
        const fine = fbm(x / W, y / W, 32, 32, seed + 7, 3);
        if (d <= 0) {
          s.set(x, y, -0.2 + fine * 0.1, tint(mortarCol, 0.85 + fine * 0.3));
          continue;
        }
        const id = hash2(mod(iu, n), mod(iv, n), seed + 3);
        const base = palette[Math.floor(id * palette.length) % palette.length];
        const k = 0.84 + hash2(mod(iu, n), mod(iv, n), seed + 4) * 0.3;
        s.set(x, y, smooth(0, 3.2, d) + (fine - 0.5) * 0.3, tint(base, k * (0.92 + fine * 0.16)));
      }
    }
    return s;
  }
  function marble(o) {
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
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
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
  function speckled(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const cell = o.cell ?? 7;
    const n = Math.round(W / cell);
    const density = o.density ?? 0.6;
    const base = rgb(o.base);
    const flecks = o.flecks.map(rgb);
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
        const u = x / W;
        const v = y / W;
        const cx = x / W * n;
        const cy = y / W * n;
        const ix = Math.floor(cx);
        const iy = Math.floor(cy);
        let col = tint(base, 0.86 + fbm(u, v, 6, 6, seed + 1, 4) * 0.28);
        let h = 0;
        for (let dy = -1;dy <= 1; dy++) {
          for (let dx = -1;dx <= 1; dx++) {
            const gx = mod(ix + dx, n);
            const gy = mod(iy + dy, n);
            if (hash2(gx, gy, seed + 2) > density)
              continue;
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
  function wood(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const planks = o.planks;
    const ph = W / planks;
    const gap = o.gap ?? 2.4;
    const dark = rgb(o.dark);
    const light = rgb(o.light);
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      const p = Math.floor(y / ph);
      const dy = Math.min(y - p * ph, (p + 1) * ph - y);
      const shiftU = hash2(p, 3, seed);
      const tone = 0.82 + hash2(p, 4, seed) * 0.34;
      for (let x = 0;x < W; x++) {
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
        s.set(x, y, smooth(0, 3, d) * 0.6 + (fibre - 0.5) * 0.35, tint(mix(dark, light, g), tone));
      }
    }
    return s;
  }
  function bronze(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const base = rgb(o.base);
    const bright = rgb(o.bright);
    const patina = rgb(o.patina);
    const amount = o.patinaAmount ?? 0.35;
    const dimples = o.dimples ?? 12;
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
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
  function scratch(s, seed, count, paint) {
    const W = s.w;
    for (let i = 0;i < count; i++) {
      let x = hash2(i, 1, seed) * W;
      let y = hash2(i, 2, seed) * W;
      let ang = hash2(i, 3, seed) * Math.PI * 2;
      const len = 30 + hash2(i, 4, seed) * 120;
      for (let k = 0;k < len; k++) {
        ang += (hash2(i, 100 + k, seed) - 0.5) * 0.55;
        x += Math.cos(ang);
        y += Math.sin(ang);
        paint(mod(Math.round(x), W), mod(Math.round(y), W), 1 - k / len);
      }
    }
  }
  function plaster(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const base = rgb(o.base);
    const shade = rgb(o.shade);
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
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
      const cur = [s.c[i * 3], s.c[i * 3 + 1], s.c[i * 3 + 2]];
      const col = mix(cur, crack, 0.55 * k);
      s.c[i * 3] = col[0];
      s.c[i * 3 + 1] = col[1];
      s.c[i * 3 + 2] = col[2];
    });
    return s;
  }
  function concrete(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const base = rgb(o.base);
    const seam = o.seam ?? 128;
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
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
          hole = Math.hypot(mod(x - seam / 2, seam) - seam / 2, mod(y - seam / 2, seam) - seam / 2);
        }
        const inHole = hole < 5 ? 1 : 0;
        const k = 0.88 + mott * 0.22 + (fine - 0.5) * 0.06 - pore * 0.14 - line * 0.12 - inHole * 0.25;
        s.set(x, y, (fine - 0.5) * 0.12 - pore * 0.3 - line * 0.5 - (hole < 7 ? smooth(7, 3, hole) * 0.9 : 0), tint(base, k));
      }
    }
    return s;
  }
  function brushedMetal(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const base = rgb(o.base);
    const bright = rgb(o.bright);
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
        const u = x / W;
        const v = y / W;
        const streak = fbm(u, v, 2, 128, seed + 1, 3);
        const band = fbm(u, v, 1, 6, seed + 2, 2);
        s.set(x, y, (streak - 0.5) * 0.3, mix(base, bright, clamp01(streak * 0.7 + band * 0.3)));
      }
    }
    return s;
  }
  function wax(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const base = rgb(o.base);
    const light = rgb(o.scratchColor);
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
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
      const cur = [s.c[i * 3], s.c[i * 3 + 1], s.c[i * 3 + 2]];
      const col = mix(cur, light, 0.3 * k);
      s.c[i * 3] = col[0];
      s.c[i * 3 + 1] = col[1];
      s.c[i * 3 + 2] = col[2];
    });
    return s;
  }
  function papyrus(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const base = rgb(o.base);
    const fibre = rgb(o.fibre);
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
        const u = x / W;
        const v = y / W;
        const across = fbm(u, v, 2, 80, seed + 1, 3);
        const down = fbm(u, v, 80, 2, seed + 2, 3);
        const stain = fbm(u, v, 3, 3, seed + 3, 4);
        const weave = Math.max(across, down);
        s.set(x, y, weave * 0.4, tint(mix(base, fibre, smooth(0.45, 0.85, weave)), 0.9 + stain * 0.18));
      }
    }
    return s;
  }
  function blueprint(o) {
    const W = o.size ?? 256;
    const seed = o.seed ?? 1;
    const base = rgb(o.base);
    const line = rgb(o.line);
    const minor = o.minor ?? 16;
    const major = o.major ?? 64;
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
        const u = x / W;
        const v = y / W;
        const grainN = fbm(u, v, 48, 48, seed + 1, 3);
        const wash = fbm(u, v, 3, 3, seed + 2, 4);
        const onMajor = x % major === 0 || y % major === 0;
        const onMinor = x % minor === 0 || y % minor === 0;
        const ink = onMajor ? 0.3 : onMinor ? 0.12 : 0;
        s.set(x, y, (grainN - 0.5) * 0.15, mix(tint(base, 0.86 + wash * 0.26 + (grainN - 0.5) * 0.08), line, ink));
      }
    }
    return s;
  }
  function tesseraAt(fx, fy, q, i, j, seed) {
    const l = 0.5 + hash2(i, j, seed + 1) * 0.9;
    const r = 0.5 + hash2(i, j, seed + 2) * 0.9;
    const t = 0.5 + hash2(i, j, seed + 3) * 0.9;
    const b = 0.5 + hash2(i, j, seed + 4) * 0.9;
    const d = Math.min(fx - l, q - r - fx, fy - t, q - b - fy);
    if (d < 0)
      return null;
    const tiltX = (hash2(i, j, seed + 5) - 0.5) * 0.9;
    const tiltY = (hash2(i, j, seed + 6) - 0.5) * 0.9;
    return {
      h: 0.5 + smooth(0, 1.4, d) * 0.4 + (fx / q - 0.5) * tiltX + (fy / q - 0.5) * tiltY,
      k: 0.84 + hash2(i, j, seed + 7) * 0.3
    };
  }
  function mosaic(o) {
    const W = o.size ?? 256;
    const q = o.tessera;
    const n = Math.round(W / q);
    const seed = o.seed ?? 1;
    const grout = rgb(o.grout);
    const cache = new Map;
    const colorOf = (hex) => {
      let c = cache.get(hex);
      if (!c) {
        c = rgb(hex);
        cache.set(hex, c);
      }
      return c;
    };
    const s = new Surface(W, W);
    for (let y = 0;y < W; y++) {
      for (let x = 0;x < W; x++) {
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
  function frame9(o) {
    const B = o.border;
    const S = o.edge + B * 2;
    const s = new Surface(S, S, true);
    for (let y = 0;y < S; y++) {
      for (let x = 0;x < S; x++) {
        const inX = x >= B && x < S - B;
        const inY = y >= B && y < S - B;
        if (inX && inY) {
          s.set(x, y, 0, [0, 0, 0], 0);
          continue;
        }
        const left = x < B;
        const top = y < B;
        let p;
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
            edge: o.edge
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
            edge: o.edge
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
            edge: o.edge
          };
        }
        const out = o.sample(p);
        s.set(x, y, out.h, out.c, out.a ?? 1);
      }
    }
    return s;
  }
  function frameTessera(p, q, seed) {
    const along = p.corner ? p.cu : p.s;
    const across = p.corner ? p.cv : p.t;
    const i = Math.floor(along / q);
    const j = Math.floor(across / q);
    const face = tesseraAt(along - i * q, across - j * q, q, i + p.side * 97 + (p.corner ? 500 : 0), j, seed);
    return { i, j, face };
  }

  // src/components/rome-hud/hudThemes.ts
  function imperiumFrame(p) {
    const B = p.border;
    const stone = rgb("#b7a583");
    const stoneDark = rgb("#8d7c60");
    const gold = rgb("#dcae3e");
    const goldDeep = rgb("#8f6a1d");
    const boss = rgb("#b98a3a");
    const fine = fbm(p.x / 256, p.y / 256, 32, 32, 7, 3);
    const blotch = fbm(p.x / 256, p.y / 256, 5, 5, 9, 4);
    const stoneAt = (k) => tint(mix(stone, stoneDark, smooth(0.35, 0.8, blotch)), k * (0.92 + fine * 0.16));
    if (p.corner) {
      const d = Math.min(p.cu, p.cv, B - 1 - p.cu, B - 1 - p.cv);
      const face = smooth(0, 5, d);
      const r = Math.hypot(p.cu - (B - 1) / 2, p.cv - (B - 1) / 2) / (B * 0.31);
      if (r < 1) {
        const dome = Math.sqrt(1 - r * r);
        const ringGroove = r > 0.78 ? -0.35 : 0;
        return {
          h: face + dome * 1.5 + ringGroove,
          c: tint(mix(boss, gold, dome * 0.7), 0.9 + fine * 0.2)
        };
      }
      return { h: face + (fine - 0.5) * 0.25 - smooth(1.18, 1, r) * 0.4, c: stoneAt(1) };
    }
    const tn = p.t / (B - 1);
    const block = 64;
    const js = Math.min(p.s % block, block - p.s % block);
    if (tn < 0.5) {
      const edge = Math.min(p.t, js - 1);
      if (js < 1.5)
        return { h: -0.2, c: tint(stoneDark, 0.45) };
      const face = smooth(0, 5, edge);
      const tone = 0.9 + hash2(Math.floor(p.s / block), p.side, 3) * 0.2;
      return { h: face + (fine - 0.5) * 0.3, c: stoneAt(tone) };
    }
    if (tn < 0.56)
      return { h: 0.25, c: tint(stoneDark, 0.5) };
    if (tn < 0.74) {
      const b = (tn - 0.56) / 0.18;
      const bead = Math.sin(b * Math.PI);
      return { h: 0.5 + bead * 0.75, c: tint(mix(goldDeep, gold, bead), 0.92 + fine * 0.16) };
    }
    if (tn < 0.8)
      return { h: 0.25, c: tint(stoneDark, 0.5) };
    const cove = (tn - 0.8) / 0.2;
    return { h: 0.9 - cove * cove * 0.8, c: stoneAt(0.86 - cove * 0.2) };
  }
  function bevelFrame(light, dark, seed, round = 0) {
    const a = rgb(light);
    const b = rgb(dark);
    return (p) => {
      const B = p.border;
      const fine = fbm(p.x / 128, p.y / 128, 24, 24, seed, 3);
      let t = p.t;
      let alpha = 1;
      if (p.corner && round > 0) {
        const r = Math.hypot(Math.max(0, round - p.cu), Math.max(0, round - p.cv));
        if (p.cu < round && p.cv < round) {
          t = round - r;
          alpha = smooth(-0.6, 0.6, t);
        }
      }
      const tn = Math.max(0, t) / (B - 1);
      const rise = smooth(0, 0.55, tn);
      const lip = tn > 0.78 ? (tn - 0.78) / 0.22 : 0;
      return {
        h: rise * 1.1 - lip * 0.5,
        c: tint(mix(b, a, rise), 0.92 + fine * 0.16),
        a: alpha
      };
    };
  }
  function aedileFrame(p) {
    const B = p.border;
    const steel = rgb("#6d7a86");
    const bright = rgb("#b9c5cf");
    const glow = rgb("#58c8ff");
    let t = p.t;
    let alpha = 1;
    let along = p.s;
    if (p.corner) {
      const r = Math.hypot(B - 1 - p.cu, B - 1 - p.cv);
      t = B - 1 - r;
      alpha = smooth(-0.7, 0.7, t);
      along = Math.atan2(B - 1 - p.cv, B - 1 - p.cu) * B;
    }
    const tn = Math.max(0, Math.min(1, t / (B - 1)));
    const brush = fbm((along + p.side * 31) / 256, tn, 96, 2, 5, 3) * 0.6 + fbm(p.x / 128, p.y / 128, 40, 40, 6, 2) * 0.4;
    if (tn > 0.7 && tn < 0.84) {
      return { h: 0.35, c: tint(glow, 0.85 + brush * 0.3), a: alpha };
    }
    const tube = Math.pow(Math.sin(Math.min(1, tn / 0.7) * Math.PI), 0.7);
    const inner = tn >= 0.84 ? 0.55 - (tn - 0.84) / 0.16 * 0.4 : 0;
    return {
      h: tn < 0.7 ? 0.2 + tube * 1.1 : inner,
      c: mix(steel, bright, Math.max(0, Math.min(1, brush * 0.8 + tube * 0.25))),
      a: alpha
    };
  }
  function domusFrame(p) {
    const q = 8;
    const black = rgb("#1f1b1b");
    const white = rgb("#f4efe2");
    const red = rgb("#9c3a28");
    const grout = rgb("#6f665a");
    const { i, j, face } = frameTessera(p, q, 23);
    if (!face)
      return { h: 0, c: tint(grout, 0.85 + hash2(p.x, p.y, 3) * 0.3) };
    let col = white;
    if (p.corner) {
      const ring = Math.min(i, j);
      if (ring === 0 || ring === 5)
        col = black;
      else if (i >= 2 && i <= 3 && j >= 2 && j <= 3)
        col = red;
    } else if (j === 0 || j === 5) {
      col = black;
    } else if (j === 2) {
      if (i % 4 < 2)
        col = black;
    } else if (j === 3) {
      if ((i + 2) % 4 < 2)
        col = black;
    }
    return { h: face.h, c: tint(col, face.k) };
  }
  var STONE = { relief: 2.6, ambient: 0.46 };
  var POLISH = { relief: 1.2, ambient: 0.6, spec: 0.12, specPow: 22 };
  var METAL = { relief: 2.2, ambient: 0.4, spec: 0.38, specPow: 14 };
  var FRAME = { relief: 2.4, ambient: 0.42, spec: 0.14, specPow: 18, wrap: false };
  var RECIPES = {
    imperium: {
      panel: () => ({
        surface: masonry({
          rows: 4,
          blocksPerRow: 3,
          palette: ["#3a312a", "#342c25", "#3f352d", "#2f2822"],
          mortarColor: "#130f0c",
          mortar: 3,
          bevel: 5,
          tone: 0.1,
          grain: 0.3,
          pits: 0.16,
          wobble: 1.4,
          seed: 11
        }),
        light: { relief: 1.8, ambient: 0.5 }
      }),
      bar: () => ({
        surface: wood({ planks: 4, dark: "#20150e", light: "#473120", seed: 21 }),
        light: { relief: 1.6, ambient: 0.5 }
      }),
      head: () => ({
        surface: masonry({
          rows: 8,
          blocksPerRow: 4,
          palette: ["#9a4a32", "#a8553a", "#8c402b", "#b3603f", "#7f3a28"],
          mortarColor: "#c9bb9c",
          mortar: 3.4,
          bevel: 2.6,
          jitter: 0.25,
          tone: 0.2,
          grain: 0.32,
          pits: 0.12,
          wobble: 1,
          seed: 31
        }),
        light: STONE
      }),
      inset: () => ({
        surface: speckled({
          base: "#181514",
          flecks: ["#22201e", "#2b2726", "#0f0d0c"],
          cell: 6,
          density: 0.5,
          seed: 41
        }),
        light: { relief: 1.5, ambient: 0.6 }
      }),
      btn: () => ({
        surface: marble({
          base: "#e0d3b6",
          cloud: "#d1c19f",
          vein: "#a8956f",
          bands: [0, 4],
          turbulence: 0.45,
          sharpness: 4,
          strength: 0.24,
          seed: 51
        }),
        light: { relief: 1.6, ambient: 0.58 }
      }),
      accent: () => ({
        surface: bronze({
          base: "#a8742c",
          bright: "#f2cb63",
          patina: "#6d8f6f",
          patinaAmount: 0.12,
          dimples: 10,
          seed: 61
        }),
        light: METAL
      }),
      extra: () => ({
        surface: reticulatum({
          cells: 8,
          palette: ["#a48a62", "#b0976c", "#97805a", "#8d6f52"],
          mortarColor: "#d2c6aa",
          seed: 71
        }),
        light: STONE
      }),
      frame: () => ({ surface: frame9({ edge: 192, border: 48, sample: imperiumFrame }), light: FRAME }),
      btnframe: () => ({
        surface: frame9({ edge: 32, border: 14, sample: bevelFrame("#d9c8a4", "#7d6c50", 5) }),
        light: FRAME
      })
    },
    aedile: {
      panel: () => ({
        surface: blueprint({ base: "#0e263d", line: "#86d6ff", seed: 12 }),
        light: { relief: 0.8, ambient: 0.7 }
      }),
      bar: () => ({
        surface: brushedMetal({ base: "#1c242b", bright: "#3d4852", seed: 22 }),
        light: { relief: 1.4, ambient: 0.55, spec: 0.1, specPow: 20 }
      }),
      head: () => ({
        surface: concrete({ base: "#5f6a74", seam: 128, seed: 32 }),
        light: { relief: 1.8, ambient: 0.55 }
      }),
      inset: () => ({
        surface: blueprint({ base: "#071726", line: "#5ab4e6", minor: 16, major: 128, seed: 42 }),
        light: { relief: 0.6, ambient: 0.75 }
      }),
      btn: () => ({
        surface: concrete({ base: "#c9d1d7", seam: 0, seed: 52 }),
        light: { relief: 1.4, ambient: 0.6 }
      }),
      accent: () => ({
        surface: brushedMetal({ base: "#1a78cf", bright: "#7ccbff", seed: 62 }),
        light: { relief: 1.2, ambient: 0.6, spec: 0.2, specPow: 18 }
      }),
      extra: () => ({
        surface: masonry({
          rows: 8,
          blocksPerRow: 4,
          palette: ["#8d5a47", "#99634e", "#80503f", "#a36b55"],
          mortarColor: "#b9bdbd",
          mortar: 3,
          bevel: 2.2,
          tone: 0.14,
          grain: 0.2,
          pits: 0.05,
          seed: 72
        }),
        light: STONE
      }),
      frame: () => ({ surface: frame9({ edge: 64, border: 32, sample: aedileFrame }), light: { ...FRAME, spec: 0.32 } }),
      btnframe: () => ({
        surface: frame9({ edge: 24, border: 12, sample: bevelFrame("#d6dde2", "#5b6670", 6, 9) }),
        light: FRAME
      })
    },
    domus: {
      panel: () => ({
        surface: plaster({ base: "#611f19", shade: "#431411", cracks: 6, seed: 13 }),
        light: { relief: 1.3, ambient: 0.6 }
      }),
      bar: () => ({
        surface: mosaic({
          tessera: 8,
          grout: "#8d8375",
          pattern: (i, j) => {
            const r = hash2(i, j, 5);
            return r < 0.08 ? "#ddd5c2" : r < 0.2 ? "#faf7ee" : "#f1ecde";
          },
          seed: 23
        }),
        light: { relief: 2, ambient: 0.5, spec: 0.06, specPow: 12 }
      }),
      head: () => ({
        surface: marble({
          base: "#f8f6f0",
          cloud: "#ece8de",
          vein: "#b3aea6",
          bands: [1, 2],
          turbulence: 1.2,
          sharpness: 11,
          strength: 0.42,
          seed: 33
        }),
        light: POLISH
      }),
      inset: () => ({
        surface: wax({ base: "#1f1611", scratchColor: "#6b5a47", scratches: 16, seed: 43 }),
        light: { relief: 1.6, ambient: 0.55, spec: 0.1, specPow: 10 }
      }),
      btn: () => ({
        surface: bronze({
          base: "#96672d",
          bright: "#e6bd69",
          patina: "#4f8f7f",
          patinaAmount: 0.3,
          dimples: 11,
          seed: 53
        }),
        light: METAL
      }),
      accent: () => ({
        surface: speckled({
          base: "#4a1a29",
          flecks: ["#683040", "#7b4753", "#582535", "#93666f"],
          cell: 5,
          density: 0.5,
          seed: 63
        }),
        light: POLISH
      }),
      extra: () => ({
        surface: papyrus({ base: "#e9dcb8", fibre: "#cdb685", seed: 73 }),
        light: { relief: 1.4, ambient: 0.62 }
      }),
      frame: () => ({ surface: frame9({ edge: 192, border: 48, sample: domusFrame }), light: { ...FRAME, relief: 2 } }),
      btnframe: () => ({
        surface: frame9({ edge: 32, border: 12, sample: bevelFrame("#faf8f2", "#aba498", 8) }),
        light: FRAME
      })
    }
  };
  var cache = new Map;
  var pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  var firstTheme = true;
  function loadThemeTextures(id) {
    let pending = cache.get(id);
    if (!pending) {
      const immediate = firstTheme;
      firstTheme = false;
      if (immediate) {
        const vars = {};
        for (const [name, make] of Object.entries(RECIPES[id])) {
          const { surface, light } = make();
          vars[`--rh-tex-${name}`] = `url("${renderSurface(surface, light).toDataURL("image/png")}")`;
        }
        pending = Promise.resolve(vars);
      } else {
        pending = (async () => {
          const vars = {};
          for (const [name, make] of Object.entries(RECIPES[id])) {
            const { surface, light } = make();
            const url = await canvasToUrl(renderSurface(surface, light));
            vars[`--rh-tex-${name}`] = `url("${url}")`;
            await pause(0);
          }
          return vars;
        })();
      }
      cache.set(id, pending);
    }
    return pending;
  }

  // ../../../../private/tmp/claude-501/-Users-lrh--claude-spares-spare-aIGAVr/d77caf3c-bd21-4d02-bb9d-263bf7422b20/scratchpad/tex-entry.ts
  window.RomeTex = {
    lib: exports_proceduralTextures,
    dress(theme, el = document.documentElement) {
      return loadThemeTextures(theme).then((vars) => {
        for (const [name, value] of Object.entries(vars))
          el.style.setProperty(name, value);
        return vars;
      });
    },
    url(surface, light) {
      return `url("${renderSurface(surface, light).toDataURL("image/png")}")`;
    }
  };
})();
