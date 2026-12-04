// Procedural Three.js `BufferGeometry` Kit (`TgGeoBuilder`) for Tiny Glade Urban Props,
// Tiber Watercraft (`corbita`, `navis codicaria`), and Seven-Hills Mediterranean Flora.
// Emits non-indexed or indexed `BufferGeometry` with `position`, `color` (linear RGB floats),
// `aGlow` (for Dusk oil lamps/braziers), `aPropUv` (`-100` sentinel for vertex-color gouache), and normals.

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Vector3,
} from "three";

const tmpColor = new Color();
const vA = new Vector3();
const vB = new Vector3();
const vC = new Vector3();
const cb = new Vector3();
const ab = new Vector3();

export class TgGeoBuilder {
  private positions: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private glows: number[] = [];
  private matClasses: number[] = [];

  private parseLinear(hex: string, shadeFactor = 1.0): [number, number, number] {
    // Three.js ColorManagement converts sRGB hex strings into linear RGB inside `tmpColor.set(hex)`;
    // applying `Math.pow(..., 2.2)` a second time crushed colors by sRGB^4.84 — scale linearly instead!
    tmpColor.set(hex);
    const r = Math.min(1, Math.max(0, tmpColor.r * shadeFactor));
    const g = Math.min(1, Math.max(0, tmpColor.g * shadeFactor));
    const b = Math.min(1, Math.max(0, tmpColor.b * shadeFactor));
    return [r, g, b];
  }

  tri(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    hex: string,
    shadeFactor = 1.0,
    glow = 0.0,
    matClass = 0
  ): this {
    vA.set(ax, ay, az);
    vB.set(bx, by, bz);
    vC.set(cx, cy, cz);
    cb.subVectors(vC, vB);
    ab.subVectors(vA, vB);
    cb.cross(ab).normalize();
    const [r, g, b] = this.parseLinear(hex, shadeFactor);
    const resolvedMatClass = matClass !== 0 ? matClass : glow === -1 ? 8 : glow === -2 ? 5 : glow === -3 ? 9 : glow === 1 ? 10 : 0;
    this.positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    for (let i = 0; i < 3; i++) {
      this.normals.push(cb.x, cb.y, cb.z);
      this.colors.push(r, g, b);
      this.glows.push(glow);
      this.matClasses.push(resolvedMatClass);
    }
    return this;
  }

  quad(
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    hex: string,
    shadeFactor = 1.0,
    glow = 0.0,
    matClass = 0
  ): this {
    this.tri(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2], hex, shadeFactor, glow, matClass);
    this.tri(p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2], hex, shadeFactor, glow, matClass);
    return this;
  }

  /**
   * Oriented box centered at `(cx, baseY + h/2, cz)` (base sits at `baseY`), rotated around Y by `rotY`.
   */
  box(
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    hex: string,
    rotY = 0,
    glow = 0.0,
    matClass = 0
  ): this {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const hw = w / 2;
    const hd = d / 2;
    const pt = (lx: number, ly: number, lz: number): [number, number, number] => [
      cx + lx * c - lz * s,
      baseY + ly,
      cz + lx * s + lz * c,
    ];
    const b0 = pt(-hw, 0, -hd);
    const b1 = pt(hw, 0, -hd);
    const b2 = pt(hw, 0, hd);
    const b3 = pt(-hw, 0, hd);
    const t0 = pt(-hw, h, -hd);
    const t1 = pt(hw, h, -hd);
    const t2 = pt(hw, h, hd);
    const t3 = pt(-hw, h, hd);

    this.quad(b3, b2, t2, t3, hex, 1.0, glow, matClass); // +z front
    this.quad(b1, b0, t0, t1, hex, 0.92, glow, matClass); // -z back
    this.quad(b2, b1, t1, t2, hex, 0.96, glow, matClass); // +x right
    this.quad(b0, b3, t3, t0, hex, 0.94, glow, matClass); // -x left
    this.quad(t3, t2, t1, t0, hex, 1.06, glow, matClass); // +y top
    this.quad(b0, b1, b2, b3, hex, 0.78, glow, matClass); // -y bottom
    return this;
  }

  /**
   * Vertical cylinder or tapered frustum/cone with base at `(cx, baseY, cz)` and outward CCW normals.
   */
  cylinder(
    cx: number,
    baseY: number,
    cz: number,
    rBottom: number,
    rTop: number,
    h: number,
    hex: string,
    segs = 12,
    glow = 0.0,
    matClass = 0
  ): this {
    const n = Math.max(4, segs);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      const b0: [number, number, number] = [cx + c0 * rBottom, baseY, cz + s0 * rBottom];
      const b1: [number, number, number] = [cx + c1 * rBottom, baseY, cz + s1 * rBottom];
      const t0: [number, number, number] = [cx + c0 * rTop, baseY + h, cz + s0 * rTop];
      const t1: [number, number, number] = [cx + c1 * rTop, baseY + h, cz + s1 * rTop];
      const sh = 0.94 + 0.08 * Math.cos(a0 - 0.6);
      // Outward CCW winding around +Y (in right-handed X/Z plane where +a runs +X -> +Z, outward normal points +r!)
      if (rTop > 0.002) {
        this.quad(b1, b0, t0, t1, hex, sh, glow, matClass);
        this.tri(cx, baseY + h, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, 1.05, glow, matClass);
      } else {
        this.tri(b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], cx, baseY + h, cz, hex, sh, glow, matClass);
      }
      if (rBottom > 0.002) {
        this.tri(cx, baseY, cz, b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], hex, 0.78, glow, matClass);
      }
    }
    return this;
  }

  /**
   * Tapered limb / post / spar between arbitrary 3D endpoints `a` and `b`.
   */
  limb(
    a: [number, number, number],
    b: [number, number, number],
    r0: number,
    r1: number,
    hex: string,
    sides = 6,
    glow = 0.0,
    matClass = 0
  ): this {
    const dir = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    if (len < 1e-4) return this;
    dir.divideScalar(len);
    const ref = Math.abs(dir.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const u = new Vector3().crossVectors(dir, ref).normalize();
    const v = new Vector3().crossVectors(dir, u).normalize();
    const ring = (pt: [number, number, number], r: number): [number, number, number][] =>
      Array.from({ length: sides }, (_, i) => {
        const ang = (i / sides) * Math.PI * 2;
        const cs = Math.cos(ang) * r;
        const sn = Math.sin(ang) * r;
        return [
          pt[0] + u.x * cs + v.x * sn,
          pt[1] + u.y * cs + v.y * sn,
          pt[2] + u.z * cs + v.z * sn,
        ];
      });
    const rA = ring(a, r0);
    const rB = ring(b, r1);
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.quad(rA[i], rA[j], rB[j], rB[i], hex, 0.94 + (i % 2) * 0.08, glow, matClass);
    }
    return this;
  }

  /**
   * Gable roof prism centered at `(cx, baseY, cz)` with ridge along local X.
   */
  gableRoof(
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    roofHex: string,
    gableHex: string,
    rotY = 0
  ): this {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const hw = w / 2;
    const hd = d / 2;
    const pt = (lx: number, ly: number, lz: number): [number, number, number] => [
      cx + lx * c - lz * s,
      baseY + ly,
      cz + lx * s + lz * c,
    ];
    const e0 = pt(-hw, 0, -hd);
    const e1 = pt(hw, 0, -hd);
    const e2 = pt(hw, 0, hd);
    const e3 = pt(-hw, 0, hd);
    const r0 = pt(-hw, h, 0);
    const r1 = pt(hw, h, 0);
    this.quad(e3, e2, r1, r0, roofHex, 1.03);
    this.quad(e1, e0, r0, r1, roofHex, 0.91);
    this.tri(e2[0], e2[1], e2[2], e1[0], e1[1], e1[2], r1[0], r1[1], r1[2], gableHex, 0.96);
    this.tri(e0[0], e0[1], e0[2], e3[0], e3[1], e3[2], r0[0], r0[1], r0[2], gableHex, 0.94);
    return this;
  }

  /**
   * Pillowy Tiny Glade spherical-normal gouache foliage/moss puff centered at `(cx, cy, cz)`.
   * Uses outward radial normals from the puff center so foliage lights like soft gouache velvet!
   */
  foliagePuff(
    cx: number,
    cy: number,
    cz: number,
    rx: number,
    ry: number,
    rz: number,
    hex: string,
    rings = 6,
    segs = 10,
    seed = 1,
    glow = 0
  ): this {
    const pt = (rIdx: number, sIdx: number): { p: [number, number, number]; n: [number, number, number] } => {
      const phi = (rIdx / rings) * Math.PI;
      const theta = (sIdx / segs) * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const nx = sinP * Math.cos(theta);
      const ny = cosP;
      const nz = sinP * Math.sin(theta);
      const wobble = 1.0 + 0.12 * Math.sin(theta * 3 + seed) * Math.sin(phi * 2 + seed * 0.7);
      const flatBot = ny < -0.25 ? 0.78 : 1.0;
      return {
        p: [cx + nx * rx * wobble, cy + ny * ry * wobble * flatBot, cz + nz * rz * wobble],
        n: [nx, Math.max(-0.35, ny), nz],
      };
    };

    for (let r = 0; r < rings; r++) {
      for (let s = 0; s < segs; s++) {
        const sNext = (s + 1) % segs;
        const a = pt(r, s);
        const b = pt(r + 1, s);
        const c = pt(r + 1, sNext);
        const d = pt(r, sNext);
        const sunLift = 0.88 + 0.22 * ((a.n[1] + b.n[1]) * 0.25 + 0.5);
        const [cr, cg, cbCol] = this.parseLinear(hex, sunLift);
        const pushVert = (v: { p: [number, number, number]; n: [number, number, number] }) => {
          const nl = Math.hypot(v.n[0], v.n[1], v.n[2]) || 1;
          this.positions.push(v.p[0], v.p[1], v.p[2]);
          this.normals.push(v.n[0] / nl, v.n[1] / nl, v.n[2] / nl);
          this.colors.push(cr, cg, cbCol);
          this.glows.push(glow);
          this.matClasses.push(glow === -1 ? 8 : glow === -2 ? 5 : 0);
        };
        // Outward-facing CCW triangles (theta runs +X -> +Z, phi runs +Y -> -Y):
        // At r = 0 (North Pole), a === d so (a, c, b) seals the top cap;
        // at r = rings - 1 (South Pole), b === c so (a, d, c) seals the bottom cap!
        if (r < rings - 1) {
          pushVert(a);
          pushVert(c);
          pushVert(b);
        }
        if (r > 0) {
          pushVert(a);
          pushVert(d);
          pushVert(c);
        }
      }
    }
    return this;
  }

  /**
   * Sculpted Roman terracotta amphora (foot spike, ovoid belly, neck, rim, and twin handles).
   */
  amphora(
    cx: number,
    baseY: number,
    cz: number,
    height = 0.92,
    hex = "#c96e46"
  ): this {
    const profile: [number, number][] = [
      [0.0, 0.03],
      [0.14, 0.09],
      [0.44, 0.22],
      [0.68, 0.20],
      [0.78, 0.08],
      [0.94, 0.075],
      [1.0, 0.105],
    ];
    for (let i = 0; i < profile.length - 1; i++) {
      const [y0, r0] = profile[i];
      const [y1, r1] = profile[i + 1];
      this.cylinder(
        cx,
        baseY + y0 * height,
        cz,
        r0 * height,
        r1 * height,
        (y1 - y0) * height,
        hex,
        10
      );
    }
    // Twin handles
    for (const sx of [-1, 1]) {
      this.box(
        cx + sx * height * 0.14,
        baseY + height * 0.68,
        cz,
        height * 0.05,
        height * 0.22,
        height * 0.04,
        hex
      );
    }
    return this;
  }

  build(): BufferGeometry {
    const geo = new BufferGeometry();
    const vCount = this.positions.length / 3;
    geo.setAttribute("position", new BufferAttribute(new Float32Array(this.positions), 3));
    geo.setAttribute("normal", new BufferAttribute(new Float32Array(this.normals), 3));
    geo.setAttribute("color", new BufferAttribute(new Float32Array(this.colors), 3));
    geo.setAttribute("aGlow", new BufferAttribute(new Float32Array(this.glows), 1));
    geo.setAttribute("aMatClass", new BufferAttribute(new Float32Array(this.matClasses), 1));
    const uvs = new Float32Array(vCount * 2).fill(-100);
    geo.setAttribute("aPropUv", new BufferAttribute(uvs, 2));
    geo.computeBoundingSphere();
    return geo;
  }
}
