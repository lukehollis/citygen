# Minkowski SDF Hair Shells, Conformal R15 Couture Garments, Two-Hand Tool Kinematics & Deadlock-Free Estate Traffic AI

Battle-tested mathematical derivations, failure-mode diagnostics, and reusable TypeScript recipes distilled from `src/scene/romanCharacterRig.ts` and `src/scene/romanVillagers.ts`. Every formula and guard below solves a concrete 3D clipping, Z-fighting, blade-twisting, or multi-agent deadlock bug observed at macro `2.5 m` camera inspection.

---

## 1. Exact Minkowski 3-Zone $C^1$ Head-Clearance Shell (`pointAtHeadClearance` + `addSculptedHairCap`)

### 1.1 Why Spherical `cos(u)^p` Profiles & `apexZ < 0` Shifts Cause Bald Crown Penetration

The iconic Roblox R15 head (`createRobloxCylinderHeadGeometry`) centered at `HEAD_CENTER_Y = 0.168 m` on `neckPivot` is **not** a sphere — it is the **Minkowski sum** of a flat-topped upright core cylinder `(coreR = 0.088 m, coreY = 0.081 m)` and a sphere of radius `bev = 0.050 m`:

- Total outer barrel radius: `r = coreR + bev = 0.138 m` across `y ∈ [headY - 0.081, headY + 0.081]`.
- Upper toroidal bevel shoulder: sweeps a quarter-circle of radius `0.050 m` centered at `(r = 0.088, y = headY + 0.081)` up to `skinTopY = headY + 0.131 m` (`0.299 m`).
- Flat circular crown plateau: spans `r ∈ [0, 0.088 m]` at `y = skinTopY = headY + 0.131 m`.

Two intuitive hair/kerchief parameterizations **catastrophically fail** on this geometry:
1. **Power-Cosine Radial Collapse (`rOuter * Math.pow(Math.cos(u * Math.PI * 0.5), 0.72)`):** Starting an inward cosine taper down near the brow hairline (`y ≈ headY + 0.06..0.08 m`) pinches the hair radius inward while the underlying Roblox head barrel is still `r = 0.138 m` wide and its upper toroidal shoulder still bulges out to `(0.088 + 0.050 cos φ, headY + 0.081 + 0.050 sin φ)`. Around `45°` overhead, flesh-colored tonsure and upper-temple bald patches poke straight through curls, coifs, and kerchiefs.
2. **Negative Crown-Apex Shifts (`apexZ < 0`, e.g. `-0.015 m`):** Shifting the crown convergence pole backward toward `-Z` tilts every front meridian `(θ ≈ 0)` backward across the `+Z` forehead bevel shoulder, slicing skin through the front fringe.

### 1.2 Exact Head Signed Distance Function & Euclidean Normal Projection (`pointAtHeadClearance`)

In cylindrical coordinates `(r = hypot(x, z), dy = y - HEAD_CENTER_Y)`, the exact signed distance from any 3D point `(x, y, z)` in `neckPivot` space to the Roblox beveled-cylinder skin surface is the 2D rounded-box SDF:

$$\text{sdf}_{\text{head}}(x, y, z) = \left\|\bigl(\max(q_r, 0),\; \max(q_y, 0)\bigr)\right\|_2 + \min\bigl(\max(q_r, q_y), 0\bigr) - r_{\text{bev}}, \quad q_r = \sqrt{x^2 + z^2} - 0.088,\quad q_y = |y - y_{\text{head}}| - 0.081,\quad r_{\text{bev}} = 0.050$$

Projecting any angular/vertical target `(theta, yTarget)` onto the exact outward Euclidean offset surface at signed distance `+clearance` (`effR = 0.050 + clearance`) guarantees zero skin penetration for headbands, temple locks, chin cords, and beards:

```ts
export const HEAD_CENTER_Y = 0.168;
export const HEAD_CORE_R = 0.088;
export const HEAD_CORE_Y = 0.081;
export const HEAD_BEVEL_R = 0.050; // Total headR = 0.138 m, total height = 0.262 m, skinTopY = HEAD_CENTER_Y + 0.131

/** Exact signed distance (meters) from a `neckPivot`-local vertex `(x, y, z)` to the Roblox head skin. */
export function evalRobloxHeadSkinSDF(x: number, y: number, z: number, headCenterY = HEAD_CENTER_Y): number {
  const qr = Math.hypot(x, z) - HEAD_CORE_R;
  const qy = Math.abs(y - headCenterY) - HEAD_CORE_Y;
  return Math.hypot(Math.max(qr, 0), Math.max(qy, 0)) + Math.min(Math.max(qr, qy), 0) - HEAD_BEVEL_R;
}

/**
 * Projects `(theta, yTarget)` onto the exact Euclidean offset shell at signed distance
 * `+clearance` outside the Roblox beveled cylinder head (`theta = 0` is `+Z` forehead, `±pi` is `-Z` nape).
 */
export function pointAtHeadClearance(
  theta: number,
  yTarget: number,
  clearance: number,
  headCenterY = HEAD_CENTER_Y
): [number, number, number] {
  const effR = HEAD_BEVEL_R + clearance;
  const dy = yTarget - headCenterY;
  let rOut: number;
  let yOut: number;

  if (Math.abs(dy) <= HEAD_CORE_Y) {
    rOut = HEAD_CORE_R + effR;
    yOut = yTarget;
  } else if (dy > HEAD_CORE_Y) {
    const phi = Math.atan2(dy - HEAD_CORE_Y, HEAD_BEVEL_R);
    rOut = HEAD_CORE_R + effR * Math.cos(phi);
    yOut = headCenterY + HEAD_CORE_Y + effR * Math.sin(phi);
  } else {
    const phi = Math.atan2(-HEAD_CORE_Y - dy, HEAD_BEVEL_R);
    rOut = HEAD_CORE_R + effR * Math.cos(phi);
    yOut = headCenterY - HEAD_CORE_Y - effR * Math.sin(phi);
  }

  return [rOut * Math.sin(theta), yOut, rOut * Math.cos(theta)];
}
```

### 1.3 Exact 3-Zone $C^1$ Arc-Length Hair & Kerchief Cap (`addSculptedHairCap`)

To sculpt unified, watertight gouache hair caps and draped kerchiefs (*mitra*) that hug varied hairlines (center parts, sideburns, ear arches, low napes) without ever dipping inside `evalRobloxHeadSkinSDF`:

1. **Rolled Hairline Lip (`v ∈ [0, 1 / vSegs]`):** Row `0` starts at `+8.5 mm` proud of skin and rolls smoothly out to full `dClearance` (`+13..+19 mm`) at row `1` (`u = 0`), giving the brow and nape a soft, tangible 3D hairline edge instead of a paper-thin shell.
2. **Zone 1 — Straight Vertical Sidewall (`s ∈ [0, lenWall]`):** Climbs vertically at `rOuter = coreR + effR` (`effR = 0.050 + dClearance`) up to `y = headY + coreY`.
3. **Zone 2 — Concentric Upper Toroidal Bevel (`s ∈ (lenWall, lenWall + lenArc]`):** Sweeps `phi ∈ [phiStart, π/2]` along `(coreR + effR cos φ, headY + coreY + effR sin φ)`. Because it shares the exact center `(coreR, headY + coreY)` with the head's `0.050 m` bevel, its Euclidean clearance is identically `dClearance` (`+13..+19 mm`) at every angle, arriving at `(r = coreR, y = skinTopY + dClearance)` with a strictly horizontal tangent `dy/dr = 0`.
4. **Zone 3 — Centered $C^1$-Tangent Cosine Crown Dome (`s ∈ (lenWall + lenArc, totalArc]`, `apexZ = 0`):** Sweeps `uCrown ∈ [0, 1]` inward from `r = coreR` to `(0, skinTopY + basePuff + domeRise, 0)` (`domeRise >= 0.014 m`) via `domeAdd = 0.5 * domeRise * (1 - cos(uCrown * π))`. Because `d(domeAdd)/duCrown = 0` at both `uCrown = 0` and `uCrown = 1`, Zone 2 joins Zone 3 with exact $C^1$ slope continuity and closes at a smooth rounded crown with normal `(0, 1, 0)` and **zero** conical pinch.

```ts
export interface SculptedHairCapSpec {
  radialSegs?: number;
  vSegs?: number;
  crownTopY: number;
  puffOut: number; // >= 0.0155 m nominal clearance
  backFullness?: number;
  hairlineYFn: (theta: number) => number;
  waveOffsetFn?: (theta: number, u: number) => number;
}

export function buildMinkowskiHairCapGeometry(opts: SculptedHairCapSpec): THREE.BufferGeometry {
  const radialSegs = opts.radialSegs ?? 40;
  const vSegs = opts.vSegs ?? 16;
  const cols = radialSegs + 1;
  const rows = vSegs + 1;

  const skinTopY = HEAD_CENTER_Y + HEAD_CORE_Y + HEAD_BEVEL_R; // HEAD_CENTER_Y + 0.131
  const basePuff = Math.max(0.0155, opts.puffOut);
  const minCrownTop = Math.max(opts.crownTopY, skinTopY + basePuff + 0.014);
  const domeRise = Math.max(0.014, minCrownTop - (skinTopY + basePuff));
  const backFull = Math.max(0, opts.backFullness ?? 0);

  const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
  const smoothstep = (e0: number, e1: number, x: number) => {
    const t = clamp((x - e0) / Math.max(1e-6, e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };

  const evalPoint = (theta: number, v: number, out: THREE.Vector3): void => {
    const yStart = clamp(opts.hairlineYFn(theta), HEAD_CENTER_Y - 0.08, HEAD_CENTER_Y + 0.104);
    if (v >= 0.9995) {
      out.set(0, skinTopY + basePuff + domeRise, 0); // Strictly centered apexZ = 0!
      return;
    }

    const lenWall = Math.max(0, HEAD_CENTER_Y + HEAD_CORE_Y - yStart);
    const phiStart =
      yStart > HEAD_CENTER_Y + HEAD_CORE_Y
        ? Math.asin(clamp((yStart - (HEAD_CENTER_Y + HEAD_CORE_Y)) / HEAD_BEVEL_R, 0, 0.85))
        : 0;
    const lenArc = (Math.PI * 0.5 - phiStart) * (HEAD_BEVEL_R + basePuff);
    const lenCrown = HEAD_CORE_R;
    const totalArc = lenWall + lenArc + lenCrown;

    const lipStep = 1.0 / vSegs;
    const u = v <= lipStep ? 0.0 : clamp((v - lipStep) / (1.0 - lipStep), 0, 1);
    const s = u * totalArc;

    const wave = opts.waveOffsetFn ? opts.waveOffsetFn(theta, u) : 0;
    const backLift = backFull * smoothstep(0.0, -1.0, Math.cos(theta)) * Math.sin(u * Math.PI * 0.88);
    const fullClearance = Math.max(0.0125, basePuff + wave) + backLift;
    const dClearance =
      v < lipStep
        ? 0.0085 + (fullClearance - 0.0085) * smoothstep(0.0, lipStep, v)
        : fullClearance;
    const effR = HEAD_BEVEL_R + dClearance;

    let rOuter: number;
    let yOuter: number;
    if (s <= lenWall) {
      rOuter = HEAD_CORE_R + effR;
      yOuter = yStart + s;
    } else if (s <= lenWall + lenArc) {
      const arcFrac = (s - lenWall) / Math.max(1e-5, lenArc);
      const phi = phiStart + arcFrac * (Math.PI * 0.5 - phiStart);
      rOuter = HEAD_CORE_R + effR * Math.cos(phi);
      yOuter = HEAD_CENTER_Y + HEAD_CORE_Y + effR * Math.sin(phi);
    } else {
      const uCrown = clamp((s - lenWall - lenArc) / lenCrown, 0, 1);
      rOuter = HEAD_CORE_R * (1.0 - uCrown);
      const domeAdd = domeRise * 0.5 * (1.0 - Math.cos(uCrown * Math.PI));
      yOuter = HEAD_CENTER_Y + HEAD_CORE_Y + effR + domeAdd;
    }

    out.set(rOuter * Math.sin(theta), yOuter, rOuter * Math.cos(theta));
  };

  const totalVerts = rows * cols;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const bevels = new Float32Array(totalVerts);
  const indices: number[] = [];

  const p0 = new THREE.Vector3();
  const pT = new THREE.Vector3();
  const pV = new THREE.Vector3();
  const dT = new THREE.Vector3();
  const dV = new THREE.Vector3();
  const nV = new THREE.Vector3();

  for (let iv = 0; iv < rows; iv++) {
    const v = iv / vSegs;
    for (let it = 0; it < cols; it++) {
      const theta = (it / radialSegs) * Math.PI * 2;
      evalPoint(theta, v, p0);
      if (iv === vSegs) {
        nV.set(0, 1, 0);
      } else {
        evalPoint(theta + 0.03, v, pT);
        evalPoint(theta, Math.min(0.998, v + 0.03), pV);
        dT.subVectors(pT, p0);
        dV.subVectors(pV, p0);
        nV.crossVectors(dT, dV);
        if (nV.lengthSq() < 1e-10) nV.set(Math.sin(theta), 0.35, Math.cos(theta)).normalize();
        else nV.normalize();
      }
      const idx = iv * cols + it;
      positions[idx * 3 + 0] = p0.x;
      positions[idx * 3 + 1] = p0.y;
      positions[idx * 3 + 2] = p0.z;
      normals[idx * 3 + 0] = nV.x;
      normals[idx * 3 + 1] = nV.y;
      normals[idx * 3 + 2] = nV.z;
      bevels[idx] = iv <= 1 ? 0.58 : iv === 2 ? 0.32 : 0.16;
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    for (let it = 0; it < radialSegs; it++) {
      const a = iv * cols + it;
      const b = a + 1;
      const c = a + cols + 1;
      const d = a + cols;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("aBevelMask", new THREE.BufferAttribute(bevels, 1));
  geo.setIndex(indices);
  return geo;
}
```

### 1.4 Headwear Pivots, Outward Chignon Buns & Normal-Projected Hair Accessories

1. **Local-Head-Center Hat Pivots (`pos: [0, headY + 0.094, -0.002]` — NEVER Rotate Around `y = 0`!):**
   - On `neckPivot`, `y = 0` is the base of the neck, while the straw *petasus* or felt *pilos* hatband sits at `y ≈ headY + 0.094 = 0.262 m`.
   - If you author a hat lathe at absolute `y ≈ 0.262 m` with default `pos: [0, 0, 0]` and pitch it jauntily backward by `rot: [-0.11, 0, 0]`, the `0.262 m` lever arm swings the entire hatband backward along `-Z` by $\Delta z = 0.262 \sin(-0.11) \approx -0.0288\text{ m}$ (`-2.88 cm`), driving the front straw hatband straight inside the forehead skin!
   - **Mandatory Rule:** Author every hat lathe around local `yHat = 0` at the hatband seat (`rInner = 0.159..0.163 m`, clearing the `0.154 m` hair shell) and place its transform pivot directly at **`pos: [0, headY + 0.094, -0.002]`**, `rot: [-0.075, 0, 0]`.
2. **Outward Chignon Bun Orientation (`rot: [-Math.PI * 0.48, 0, 0]`):**
   - A lathe bun revolved around `+Y` from `y = 0` (flat base) to `y = +0.056` (rounded dome) points its dome along `+Y`. In Three.js right-handed coordinates (`+Y` up, `+Z` front, `-Z` nape), rotating by `rot.x = -Math.PI * 0.48` maps `(0, +y, 0) -> (0, 0, -y)`, pointing the braided dome **outward (`-Z`)** from the nape (`pos: [0, headY - 0.008, -headR - 0.014]`). Using `+Math.PI * 0.5` points the dome forward (`+Z`) inside the skull and exposes the flat lathe base!
3. **Normal-Projected *Vitta* / *Fascia* Bands, Temple Locks, Pigtails & Smile-Safe Beards:**
   - Seat woven wool *vittae*, *mitra* fillets, sweatbands (*fascia*), and *petasus* chin cords (*amentum*) along `pointAtHeadClearance(th, yLine, 0.0185..0.022)` paired with a matching `-3.2 mm` Gaussian groove in `waveOffsetFn` so bands sit flush in the hair without Z-fighting.
   - Modulate braided pigtails with `r(u) = 0.022 * (1 - 0.32 * u) * (1 + 0.13 * sin(9π u))` starting outside the hair cap (`x = ±0.166 m`).
   - Keep chin/jaw beards (*Pastor*, *Bubulcus*) strictly at **`y <= headY - 0.070 m`** along `pointAtHeadClearance(th, headY - 0.095 + 0.022 * u^2, beardRad + 0.009)` so the friendly curved 3D smile arc (`headY - 0.032 .. -0.045 m`) is never covered!

### 1.5 Standalone Programmatic Multi-Role Head-to-Hair SDF Audit (`minVertSDF >= +6.0 mm`)

Run this deterministic check across all cast roles (zero `try/catch`, failing loudly on any violation) whenever editing hair caps, kerchiefs, hats, or headbands:

```ts
import * as THREE from "three";
import { createRomanCharacterRigFactory, type RomanRoleId } from "./romanCharacterRig";

const ALL_ROLES: readonly RomanRoleId[] = [
  "vilicus", "vilica", "vindemiator", "agricola", "cellarius",
  "aquaria", "pastor", "bubulcus", "dominus", "puella",
];

/**
 * Verifies that 100% of sculpted hair-cap & headwear shell vertices across all 10 roles
 * maintain `evalRobloxHeadSkinSDF(x, y, z) >= +0.006 m` (+6.0 mm hard minimum).
 */
export function auditAllRolesHeadToHairSDF(): void {
  const factory = createRomanCharacterRigFactory();
  // Exact deterministic vertex count of neck (76) + cylinder head (660) + 3D eyes/catchlights/brows/blush (1728) + smile (91):
  const HEAD_SKIN_AND_FACE_PREFIX_VERTS = 2555;

  for (const role of ALL_ROLES) {
    const actor = factory.createActor(role, 101);
    const headMesh = actor.root.getObjectByName("Head") as THREE.Mesh | undefined;
    if (!headMesh) {
      throw new Error(`Missing Head mesh on role "${role}"`);
    }
    const pos = headMesh.geometry.getAttribute("position") as THREE.BufferAttribute;
    let minSDF = Infinity;
    let worstVert: [number, number, number] = [0, 0, 0];

    for (let i = HEAD_SKIN_AND_FACE_PREFIX_VERTS; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Audit all crown, brow, temple, and upper-nape hair/hat vertices above ear/nape level:
      if (y < HEAD_CENTER_Y + 0.015) continue;
      const sdf = evalRobloxHeadSkinSDF(x, y, z);
      if (sdf < minSDF) {
        minSDF = sdf;
        worstVert = [x, y, z];
      }
    }

    if (minSDF < 0.006) {
      throw new Error(
        `Head-to-hair SDF violation on role "${role}": minVertSDF = ${(minSDF * 1000).toFixed(2)} mm ` +
        `(< +6.0 mm) at (${worstVert.map((n) => n.toFixed(4)).join(", ")})`
      );
    }
  }

  factory.dispose();
}
```
*(Tip: When building new roles, also assert `evalRobloxHeadSkinSDF >= +0.006` directly inside `addSculptedHairCap` before merging into `BoneGeometryBuilder` so vertex prefix counts never drift!)*

---

## 2. Conformal Arc-Length Rounded-Rectangle R15 Torso Wraps & *Tiny Glade* Couture Patina

### 2.1 Why Rotated `addBlock` Boxes Slice R15 Chests & Z-Fight Vertical *Clavi*

The R15 `UpperTorso` (`0.356 × 0.415 × 0.190 m` centered at `y = 0.195 m` on `chestPivot`, tapering `0.96 -> 1.06` in `X` and `0.96 -> 1.04` in `Z`) has broad **flat** `+Z` chest and `-Z` back planes (`halfW ≈ 0.171..0.189 m`, `halfD ≈ 0.091..0.099 m`).
- **Rotated-Box Failure:** Placing a rigid chamfered box tilted by `rot.z = ±0.35 rad` to fake an oblique *pallium*, *palla*, or cross-strap cuts straight inside the flat chest midpoint (Z-fighting against `+2.5 mm` *clavi* stripes) while thrusting `3–5 cm` boxy corners out into empty space past the ribs!
- **Elliptical-Cylinder Failure:** Scaling a circular lathe by `scaleZ = 0.55` rounds away the flat chest corners, leaving oval skin/tunic patches poking out near `(x = ±0.13 m, z = ±0.095 m)`.

### 2.2 Exact Arc-Length Rounded-Rectangle Contour & Conformal Wrap (`addConformalTorsoWrap`)

Parameterize the exact rounded-rectangle cross-section `(halfW(y), halfD(y), cornerR)` by normalized perimeter arc-length `sNorm ∈ [0, 1)`:
- `s = 0.00`: `(0, +halfD)` (`+Z` Front chest center)
- `s = 0.25`: `(+halfW, 0)` (`+X` Character-Left shoulder/rib flank)
- `s = 0.50`: `(0, -halfD)` (`-Z` Back spine center)
- `s = 0.75`: `(-halfW, 0)` (`-X` Character-Right shoulder/rib flank)

```ts
export function evalUpperTorsoHalfExtents(y: number): [number, number] {
  const u = Math.max(0, Math.min(1, (y - (0.195 - 0.415 * 0.5)) / 0.415));
  const halfW = 0.178 * (0.96 + (1.06 - 0.96) * u);
  const halfD = 0.095 * (0.96 + (1.04 - 0.96) * u);
  return [halfW, halfD];
}

export function evalLowerTorsoHalfExtents(_y: number): [number, number] {
  return [0.172, 0.093]; // Matches LowerTorso 0.344 x 0.156 x 0.186 m
}

/**
 * Exact 9-segment arc-length rounded-rectangle contour `[cx, cz, nx, nz, cornerMask]`.
 */
export function sampleRoundedRectContour(
  sNorm: number,
  halfW: number,
  halfD: number,
  cornerR: number
): [number, number, number, number, number] {
  const s = ((sNorm % 1) + 1) % 1;
  const r = Math.min(cornerR, halfW * 0.85, halfD * 0.85);
  const cw = Math.max(1e-4, halfW - r);
  const cd = Math.max(1e-4, halfD - r);
  const arc = Math.PI * 0.5 * r;
  const perim = 4 * cw + 4 * cd + 4 * arc;
  let d = s * perim;

  if (d <= cw) return [d, halfD, 0, 1, 0];
  d -= cw;
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    return [cw + r * Math.sin(a), cd + r * Math.cos(a), Math.sin(a), Math.cos(a), Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;
  if (d <= 2 * cd) return [halfW, cd - d, 1, 0, 0];
  d -= 2 * cd;
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    return [cw + r * Math.cos(a), -cd - r * Math.sin(a), Math.cos(a), -Math.sin(a), Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;
  if (d <= 2 * cw) return [cw - d, -halfD, 0, -1, 0];
  d -= 2 * cw;
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    return [-cw - r * Math.sin(a), -cd - r * Math.cos(a), -Math.sin(a), -Math.cos(a), Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;
  if (d <= 2 * cd) return [-halfW, -cd + d, -1, 0, 0];
  d -= 2 * cd;
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    return [-cw - r * Math.cos(a), cd + r * Math.sin(a), -Math.cos(a), Math.sin(a), Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;
  return [-cw + Math.min(cw, d), halfD, 0, 1, 0];
}
```

Sweeping `sVal ∈ [sStart, sEnd]` and `vY ∈ [0, 1]` between arbitrary curves `yBotFn(s)` and `yTopFn(s)` at radial clearance `offsetOut` (`+11..+22 mm` outside `extFn(y)`) with solid inward wall `thickness` (`12..18 mm`) and watertight selvedge/lapel caps produces every draped garment cleanly:

| Period Garment | `sStart .. sEnd` | `offsetOut` / `thickness` | `yTopFn(s)` & `yBotFn(s)` Recipe |
| :--- | :--- | :--- | :--- |
| ***Sagum* Cloak** (*Vilicus*) | `0.0 .. 1.0` (closed) | `0.013 m` / `0.015 m` | `yTop = 0.398 - max(0, cos(2πs)) * 0.018`; `yBot = 0.275 - (0.5 - 0.5 cos(2πs)) * 0.255 - 0.08 * exp(-((s - 0.22)/0.14)^2)` + right-shoulder (`-X`) bronze penannular *fibula* |
| ***Palla* Shawl** (*Vilica*) | `0.0 .. 1.0` (closed) | `0.0125 m` / `0.015 m` | `diag(s) = cos((s - 0.24) * 2π)`; `yTop = 0.295 + 0.106 * diag(s)`; `yBot = max(-0.006, 0.055 + 0.052 * diag(s) - 0.085 * (0.5 - 0.5 cos(2πs)))` |
| ***Pallium* Wrap** (*Dominus*) | `0.0 .. 1.0` + *sinus* `0.14 .. 0.34` | `0.014 m` / `0.016 m` | `diag(s) = cos((s - 0.25) * 2π)`; `yTop = 0.292 + 0.112 * diag(s)`; `yBot = 0.082 + 0.095 * diag(s)` + ochre selvedge band |
| **Hooded *Cucullus*** (*Pastor*) | `0.045 .. 0.955` (V-slit front) | `0.018 m` / `0.017 m` | `yTop = 0.402`; `yBot = 0.205 - 0.065 * (0.5 - 0.5 cos(2πs))` + folded peaked hood at `[0, 0.376, -0.108]` (`rotX = -0.48`) + oak throat toggle |
| ***Scortea* Leather Jerkin** (*Bubulcus*) | `0.052 .. 0.948` (laced chest gap) | `0.0125 m` / `0.016 m` | `yTop = 0.396 - 0.065 * exp(-((s - 0.25)/0.075)^2) - 0.065 * exp(-((s - 0.75)/0.075)^2)` (scooped armholes!) + 4 rawhide chest X-laces |
| **Bib Work Apron** (*Cellarius*) | `-0.16 .. +0.16` (front chest) | `0.011 m` / `0.012 m` | `yBot = -0.01, yTop = 0.145` on `UpperTorso` + curved front skirt apron with pocket & burgundy *mustum* press stains |
| ***Subligaculum* Loincloth** (Hot-Climate / Quarry / Kiln / Egyptian / Mesoamerican) | `0.0 .. 1.0` on `LowerTorso` (`evalLowerTorsoHalfExtents`) | `0.010 m` / `0.013 m` | Waist-to-groin wrap `yTop = 0.115, yBot = -0.018 + 0.038 * (exp(-((s - 0.25)/0.09)^2) + exp(-((s - 0.75)/0.09)^2))` (high-cut leg arches at `±X`) + central pleated front loin-tab (`w = 0.135 m, h = 0.195 m`) on `skirtFrontPivot` |

- **Slope-Matched Conformal *Clavi* Stripes:** Match the `UpperTorso` Z-taper via `slopeTilt = Math.atan2(hdTop - hdBot, 0.408)` (`rot: [zSide * -slopeTilt, 0, 0]`, `zMid = 0.5 * (hdBot + hdTop) + 0.0025`) so madder-red / Tyrian-plum *clavi* maintain exact `+2.5 mm` proud relief from collar to belt without sinking into the upper chest.

### 2.3 Tapered `wrapBackDepth` on `addCurvedSkirtPanel` & Hinge-Safe Belt Knots

Articulated `skirtFrontPivot` (`z = +0.068 m`) and `skirtBackPivot` (`z = -0.068 m`) pitch dynamically with leg swing (`skirtFrontPivot.rotation.x = min(0, hipL, hipR) * 0.90 - 0.045`).
1. **Tapered U-Wrap Return Depth (`v -> 1`):** If the U-wrap return wings (`wrapT = smoothstep(0.54, 1.0, |uSigned|)`) keep full `wrapBackDepth = 0.064 m` up near the waist (`v -> 1`), pitching the front skirt forward levers its upper side edges into the waist belt! Tapering return depth via **`wrapDepthV = wrapDepth * (1.0 - v * 0.48)`** keeps deep `6.4 cm` wrap-around overlap against the lateral hip gussets (`±0.166 m`) at the hem (`v = 0`) while slimming cleanly into the hip crease at `v = 1`:
   ```ts
   const hw = halfWTop * (flareScale + (1.0 - flareScale) * v);
   const wrapT = smoothstep(0.54, 1.0, Math.abs(uSigned));
   const wrapDepthV = wrapDepth * (1.0 - v * 0.48); // Tapers near waist hinge v -> 1!
   const pleatAmp = (1.0 - v * 0.68) * (1.0 - wrapT * 0.65) * 0.0034;
   const pleat = pleatCount > 0 ? Math.sin(xDir * Math.PI * pleatCount) * pleatAmp : 0;
   out.set(
     xDir * hw * (1.0 - wrapT * wrapT * 0.055),
     yBot + (yTop - yBot) * v - (1.0 - v) * Math.abs(pleat) * 0.45,
     frontSign * (zFront - wrapT * wrapT * wrapDepthV + pleat)
   );
   ```
2. **Hinge-Safe Belt Knots & Hanging Strap-Ends:**
   - **Cord/Cloth *Zona* Knots (*Vilica*, *Aquaria*, *Puella*):** Place the knot (`y = 0.098, z = +0.105`) and short tucked cord ends (`y = 0.092 -> 0.048`) strictly on `pelvisMesh` **above** the skirt hinge — **never** hang rigid cord tails down the back (`-Z`) where `skirtBackPivot` pitches upward through them!
   - **Long Riveted Leather Belt Strap-Ends (*Vilicus*):** Split at the hinge! Put the upper keeper loop on `pelvisMesh` (`y = 0.092, z = +0.106`) and attach the lower hanging bronze-tipped strap (`y = -0.026`) onto **`bFront` (`skirtFrontMesh`)** so it swings forward in unison with the tunic skirt.

### 2.4 Shader-Level Couture Micro-Grain & Lived-In Wear-Marks (`vWearData` / `vPatinaData`)

Pack per-vertex couture materiality into two zero-texture attributes (`aWearData` / `vWearData` — the 4-channel `vWearMask` vector — and `aPatinaData` / `vPatinaData`) inside a single shared `onBeforeCompile` `MeshStandardMaterial`:
- `vWearData = vec4(bevelMask, plumMask, hemMudWear, materialType)`:
  - `materialType`: `0.0` = matte gouache skin/terracotta/wax (`roughness 0.88`), `1.0` = homespun warp-weft wool/linen (`roughness 0.905`), `2.0` = oiled pebble-grain leather (`roughness 0.78`), `3.0` = forged iron/bronze (`roughness 0.52, metalness 0.30`), `4.0` = braided straw/osier wicker/ash wood (`roughness 0.87`).
- `vPatinaData = vec3(brushStrength, charRestY, creaseSunMask)`:
  - **Woven Warp-Weft Grain:** `warp = sin((pos.x + pos.z) * 285.0 + dab * 2.1)`, `weft = sin(pos.y * 270.0 + dab * 1.7)` phase-warped by 2-octave 3D gouache brush noise (`36 Hz + 96 Hz`) so weave reads hand-loomed rather than Moiré-striped.
  - **Sun-Bleached Shoulders & Hat Crowns (`creaseSun > 0`):** Blends upper shoulder caps and straw crowns (`topSunBleach = 0.32..0.55`) toward warm chalk (`#f6ecda`).
  - **Belt & *Kolpos* Fold-Crease AO (`creaseSun < 0`):** Darkens tucked waist creases and under-collar folds (`bottomCreaseAO = 0.35..0.65`) toward `#3b263e` plum shadow.
  - **Dusty/Muddy Lower-Hem & Boot Patina (`hemMudWear`):** Modulates `bottomHemMud` (`0.14` patrician *Dominus* up to `0.72` *Agricola* field reaper) + low-boot proximity (`restY < 0.098 m`) with 2-octave 3D FBM (`52 Hz + 136 Hz`) to dapple hems and *perones* boots with dry Campanian earth (`#6e533b`) and damp loam (`#4c3628`).

---

## 3. 14-State Agricultural & Workshop Rig + Dynamic Two-Hand Tool Orthonormal Basis

### 3.1 The 4 Agricultural & Husbandry Clips + Contextual Prop Swapping

Alongside the 10 core village states (`idle`, `walk`, `carry_walk`, `tend_vines`, `draw_water`, `inspect_tablet`, `sweep`, `chat`, `wave`, `crouch_admire`), `romanCharacterRig.ts` blends 4 specialized estate labor states across 35 flat `Float32Array` channels, automatically swapping the actor's native carry prop for contextual work tools whenever `weights[state] > 0.38`:

1. **`hoe_soil` (alias `hoe_ground` — `0.85 Hz` *Sarculum* Field Hoeing, `contextTool = "hoe"`):**
   - `chop = smoothstep(-0.38, 0.82, sin(2π * 0.85 * t + phase))` hinges `waistRX: 0.28 -> 0.52 rad` and `chestRX: 0.12 -> 0.26 rad`.
   - Left hand grips the upper ash shaft near chest centerline (`shL = [-0.35..-0.62, -0.58, -0.48], elbL = -0.98..-1.28`); right hand drives the lower shaft down (`shR = [-1.22..-0.68, +0.36, +0.48], elbR = -0.42..-0.10`) so the forged-iron *sarculum* blade strikes tilled soil cleanly at **`y ≈ 0.018–0.020 m`** (`z ≈ +0.68 m`) with a subtle backward `soilDraw` pull.
2. **`harvest_reap` (`0.95 Hz` Toothed *Falx Messoria* Reaping, `contextTool = "reap"`):**
   - Low wide braced stance (`hipL = -0.52, kneeL = +0.86, ankleL = -0.34`, grounded to `y = 0.000 m` via exact heel/toe `computeLowestSoleY`).
   - Left hand (`handPropLPivot`) holds `PropWheatBundle` steady forward-down (`shL = -0.78, elbL = -0.34`), while right hand (`handPropRPivot`) sweeps the horizontal crescent `PropContextSickle` (`flattenZ = 0.36`, whetstone-brightened `#9ba5ae` top bevel) across `shRY = ±0.44 rad` at shin/knee height (`y ≈ 0.34–0.44 m`).
3. **`scatter_feed` (`1.15 Hz` *Alveolus* Grain Broadcast + Live Fauna Coupling, `contextTool = "feed"`):**
   - `feedBowlPivot` parented to `chestPivot` at `pos: [0.145, 0.088, 0.215]`, `rot: [0.08, -0.22, -0.08]` keeps the carved wooden *alveolus* grain trough **level** at the left hip (`shL = [-0.62, 0.16, -0.18], elbL = -0.86`) so mounded golden grain never tips upside-down!
   - Right hand dips into the trough (`cast = 0`: `shR = [-0.65, +0.28, +0.28], elbR = -0.94`) and sweeps wide outward broadcast arcs (`cast = 1`: `shR = [-0.95, -0.32, -0.24], elbR = -0.28`).
   - **Live Livestock Coupling (`getActiveFeedBroadcasts()`):** While any villager is in station `taskState === "scatter_feed"`, `romanVillagers.ts` emits `{ x: st.lookTarget[0], z: st.lookTarget[1], active: true }` from `getActiveFeedBroadcasts()`, attracting nearby chickens, ducks, geese, and piglets to peck eagerly at the broadcast spot!
4. **`groom_beast` (`1.10 Hz` Husbanded Livestock Currying, `contextTool = "groom"`):**
   - Warm forward lean (`waistRX = 0.22, chestRX = 0.12`), left hand patting/steadying the ox, horse, or sheep (`shL = -0.88, elbL = -0.42`), while right hand sweeps circular `1.1 Hz` strokes (`shRX = -0.90 + 0.15 sin`, `shRY = 0.22 cos`, `shRZ = -0.06 + 0.16 cos`) holding `PropCurryBrush` (beechwood back + leather knuckle strap + stiff boar bristles).

### 3.2 Dynamic Two-Hand Tool Orthonormal Basis (`cross(UP, -handleDir)` — Zero Axial Blade Roll!)

**Why `setFromUnitVectors` Fails on Flat-Bladed Tools:**
A radially symmetric twig broom (*scopae*) can orient its shaft via `quaternion.setFromUnitVectors(DOWN_AXIS, handleDir)`. However, for a flat-bladed tool — a *sarculum* hoe (blade jutting along `-Z`), *pala* spade, or *furnus* baker's peel — `setFromUnitVectors` picks the shortest-arc quaternion, which introduces **arbitrary axial roll** around the handle whenever the hands swing laterally (`rawDx != 0`), twisting the hoe blade sideways so its flat face slaps sideways instead of chopping edge-down into the earth!

**Exact Roll-Locked Vertical-Plane Orthonormal Basis:**
Let `handleDir` ($\hat{\mathbf{d}}$) point from the upper grip (`L`) down toward the tool head (`R` / soil), with the tool mesh authored along local `-Y` (shaft from `+0.48` down to `-0.76`) and its iron blade jutting along local `-Z`. Constructing $\mathbf{y}_{\text{tool}} = -\hat{\mathbf{d}}$, $\mathbf{x}_{\text{tool}} = \text{normalize}(\mathbf{U} \times \mathbf{y}_{\text{tool}}) = \text{normalize}(\hat{\mathbf{d}} \times \mathbf{U})$, and $\mathbf{z}_{\text{tool}} = \mathbf{x}_{\text{tool}} \times \mathbf{y}_{\text{tool}}$ locks $\mathbf{x}_{\text{tool}}$ strictly horizontal (`y = 0`) and forces local `-Z` to point **downward and back toward the worker in the vertical plane** on every frame:

```ts
// Pre-allocated scratch objects (zero per-frame GC):
const tmpHandL = new THREE.Vector3();
const tmpHandR = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpYAxis = new THREE.Vector3();
const tmpXAxis = new THREE.Vector3();
const tmpZAxis = new THREE.Vector3();
const tmpBasisMat = new THREE.Matrix4();
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const DOWN_AXIS = new THREE.Vector3(0, -1, 0);
const FALLBACK_RIGHT = new THREE.Vector3(1, 0, 0);

export function alignTwoHandGroundTool(
  scaleGroup: THREE.Group,
  handPropLPivot: THREE.Object3D,
  handPropRPivot: THREE.Object3D,
  twoHandToolPivot: THREE.Object3D,
  chestYaw: number,
  mode: "hoe" | "broom"
): void {
  scaleGroup.updateMatrixWorld(true);
  tmpHandL.setFromMatrixPosition(handPropLPivot.matrixWorld);
  tmpHandR.setFromMatrixPosition(handPropRPivot.matrixWorld);
  scaleGroup.worldToLocal(tmpHandL);
  scaleGroup.worldToLocal(tmpHandR);

  // Dampen chunky R15 shoulder width (0.512 m) so shaft threads cleanly onto body centerline:
  const rawDx = tmpHandR.x - tmpHandL.x;
  const rawDy = tmpHandR.y - tmpHandL.y;
  const rawDz = tmpHandR.z - tmpHandL.z;
  if (mode === "hoe") {
    tmpDir.set(rawDx * 0.18, rawDy * 1.85 - 0.22, Math.max(0.14, rawDz + 0.06));
  } else {
    tmpDir.set(rawDx * 0.45 + chestYaw * 0.95, rawDy * 1.45 - 0.22, Math.max(0.14, rawDz + 0.08));
  }
  if (tmpDir.lengthSq() <= 1e-5) return;
  tmpDir.normalize(); // Points downward along shaft toward tool head

  twoHandToolPivot.position.lerpVectors(tmpHandL, tmpHandR, 0.72);
  const headReach = mode === "hoe" ? 0.79 : 0.80;
  const minTipY = mode === "hoe" ? 0.018 : 0.014; // Prevents blade/bristles burying below soil!
  const tipY = twoHandToolPivot.position.y + tmpDir.y * headReach;
  if (tipY < minTipY) {
    twoHandToolPivot.position.y += minTipY - tipY;
  }

  if (mode === "hoe") {
    // Roll-locked orthonormal basis: X = normalize(UP x (-tmpDir)) = normalize(cross(tmpDir, UP))
    tmpYAxis.copy(tmpDir).negate();
    tmpXAxis.crossVectors(UP_AXIS, tmpYAxis);
    if (tmpXAxis.lengthSq() < 1e-6) tmpXAxis.copy(FALLBACK_RIGHT);
    else tmpXAxis.normalize();
    tmpZAxis.crossVectors(tmpXAxis, tmpYAxis).normalize();
    tmpBasisMat.makeBasis(tmpXAxis, tmpYAxis, tmpZAxis);
    twoHandToolPivot.quaternion.setFromRotationMatrix(tmpBasisMat);
  } else {
    twoHandToolPivot.quaternion.setFromUnitVectors(DOWN_AXIS, tmpDir);
  }
}
```

---

## 4. Deadlock-Free Multi-Agent Estate Traffic & Workshop AI

### 4.1 Root-Cause Diagnosis: Why Distance-Zero Braking Deadlocks `1.06 m` Gateways

In a miniature estate with `10` active villagers traversing a `1.06 m`-wide *Porta* gateway (`x ∈ [-1.04, -0.06]`) and `0.52–0.72 m` *Hortus* / *Horreum* / *Vinea* work lanes, naive crowd avoidance (`if (dist < MIN_PEER_SEP) desiredSpeed = 0` + radial repulsion `-u`) **guarantees permanent head-on deadlocks**:
1. When Agent A (`+Z`) and Agent B (`-Z`) enter a `1.06 m` archway flanked by `distToWalls < 0.44 m` stone piers, neither can step laterally wider than `~0.18 m`.
2. Radial repulsion pushes purely backward along `-dir`, canceling forward progress, while `desiredSpeed = 0` inside `MIN_PEER_SEP` (`0.66–0.78 m`) freezes both agents nose-to-nose forever!

### 4.2 The 6-Layer Deadlock-Free Estate Traffic Architecture

Combine all six layers below (`src/scene/romanVillagers.ts` & `src/engine/ai/navGrid.ts`) for 100% self-healing, crop-safe multi-agent village traffic:

#### Layer 1: Velocity-Space Right-Hand Tangential Sidestep (`yieldFactor >= 0.48` — NEVER Brake to `0`!)
Given desired unit heading `(dirX, dirZ)` toward the current waypoint, the character's right-hand tangent in Three.js `(X, Z)` (`+Y` up) is **`right = (-dirZ, +dirX)`** (since `(dirX, 0, dirZ) × (0, 1, 0) = (-dirZ, 0, dirX)`). Because oncoming Agent B has `dirB = -dirA`, its right-hand vector is `-rightA` — breaking head-on symmetry in opposite lateral directions! Crucially, clamp `yieldFactor >= 0.48` so peer proximity **never** brakes an agent to `0`:

```ts
const STEER_RADIUS = 1.55;
const rightX = -dirZ;
const rightZ = dirX;
let steerX = 0;
let steerZ = 0;
let yieldFactor = 1.0;

if (v.ghostPassTimer <= 0) {
  for (let j = 0; j < agents.length; j++) {
    if (j === v.index || agents[j].ghostPassTimer > 0) continue;
    const other = agents[j];
    const dx = other.x - v.x;
    const dz = other.z - v.z;
    const d = Math.hypot(dx, dz);
    if (d >= STEER_RADIUS || d < 1e-5) continue;

    const ux = dx / d;
    const uz = dz / d;
    const ahead = ux * dirX + uz * dirZ;
    const prox = 1.0 - d / STEER_RADIUS;

    steerX += -ux * 0.85 * prox;
    steerZ += -uz * 0.85 * prox;
    if (ahead > -0.15) {
      steerX += rightX * prox * 1.45; // Right-hand lane rule!
      steerZ += rightZ * prox * 1.45;
    }
    if (d < 1.15 && ahead > 0.35) {
      const softSpeedScale = Math.max(0.48, Math.min(1.0, 0.48 + (d / 1.15) * 0.52));
      yieldFactor = Math.min(yieldFactor, softSpeedScale);
    }
  }
}
yieldFactor = Math.max(0.48, yieldFactor); // NEVER drop below 48% walkSpeed!
```
Pair steering with 6-way wall-slide fallback (`cand -> pureDir -> slideX -> slideZ -> diagLeft45 -> diagRight45` inside `tryAdvancePosition`) so narrow-alley sidesteps glide smoothly along stone walls instead of snagging.

#### Layer 2: Single-Token Gateway Mutex (`inGateThroat`, `gateHolderIdx`, `maxInGate === 1`)
Guard narrow `1.0–1.2 m` archways with a single-token reservation (`gateHolderIdx`, `3.5 s` max hold, `2.0 s` pre-entry timeout) plus off-centerline exterior/interior staging spots (`gateWaitOutside`, `gateWaitInside`):

```ts
function inGateThroat(x: number, z: number): boolean {
  return x >= -1.35 && x <= 0.25 && z >= -5.95 && z <= -3.95;
}

// Per-frame token maintenance (at most 1 agent inside throat at any time):
if (gateHolderIdx !== -1) {
  gateHoldTimer += dt;
  const holder = agents[gateHolderIdx];
  const insideNow = holder ? inGateThroat(holder.x, holder.z) : false;
  if (insideNow) gateHolderEntered = true;
  if (
    !holder ||
    holder.mode !== "transit" ||
    gateHoldTimer >= 3.5 ||
    (gateHolderEntered && !insideNow) ||
    (!gateHolderEntered && gateHoldTimer >= 2.0)
  ) {
    gateHolderIdx = -1;
    gateHoldTimer = 0;
    gateHolderEntered = false;
  }
}
```
When a second agent approaches (`inGateThroat(v.x + dirX * 0.72, v.z + dirZ * 0.72)` while `gateHolderIdx !== -1 && gateHolderIdx !== i`), set `v.waitingForGate = true` and walk `v` to `v.z < -5.05 ? gateWaitOutside : gateWaitInside`, facing the archway in `"idle"` until the token releases, then immediately re-plan A* from the staging spot to `goal`.

#### Layer 3: `1.05 s` Net-Progress Watchdog (`ghostPassTimer = 1.5 s`)
If a 3-way intersection pinch ever holds an agent within `< 0.22 m` net displacement from `(progressAnchorX, progressAnchorZ)` for **`1.05 s`** during active transit (excluding `waitingForGate`):
1. Grant **`v.ghostPassTimer = 1.5` seconds**, temporarily skipping peer steering and `2`-pass soft bubble repulsion (`MIN_PEER_SEP = 0.66 m`) between that agent and peers — **while still strictly enforcing `navGrid.isWalkableWorld(x, z)`** so the agent never walks into walls, crops, or water!
2. Nudge `(v.x, v.z)` `50%` toward the current walkable cell center `(cellCx, cellCz)` if grazing a blocked cell boundary, reset `progressAnchor`, and compute a fresh `navGrid.findPath(...)`.

#### Layer 4: Dual Discrete + Continuous Sub-Cell Guards (`isInsideHortusBed`, `isInsideOutbuildingSolid`)
A `0.34 m` discrete grid cell whose center lies `2 cm` outside a raised *Hortus* vegetable bed or *Horreum* granary step spans `±0.17 m` — meaning unguarded sub-cell steering or soft bubble separation can push sandals `13 cm` into cabbages or steps!
1. **Gate Alley Unblocking:** When explicitly carving `blocked = false` farm alleys (*Hortus* cruciform paths, *Vinea* inter-row *antes*, *Horreum*/*Silo* `0.72 m` corridor, *Torcularium*/*Fabrica*/*Apiarium* aprons), wrap every override inside `if (!isInsideOutbuildingSolid(wx, wz, 0.18) && !isInsideHortusBed(wx, wz, 0.18))`.
2. **Continuous Sub-Cell Guard in `isWalkableWorld(x, z)`:** Check `if (isInsideHortusBed(x, z, 0.04) || isInsideOutbuildingSolid(x, z, 0.04)) return false;` **before** looking up `walkable[r * cols + c] === 1`.
3. **Shoulder-Aware `0.04 m` LOS & Tight Corner Arrival Radius:** Step `hasLineOfSight` every `0.04 m` with `±0.12 m` perpendicular shoulder rays, disallow diagonal A* steps across blocked cardinal corners, and keep intermediate waypoint arrival radius **`arriveRadius = 0.12 m < cellSize * 0.5` (`0.17 m`)** so agents enter the turning cell before advancing `wpIdx`.

#### Layer 5: `isInNarrowWorkZone` Spontaneous-Chat Suppression
Spontaneous two-person `chat` encounters (`dist ∈ [0.72, 1.45 m]`, `42 s` pair cooldown, `activeChatAgents === 0`) are charming on open flagstones or pasture verges, but turn into stationary roadblocks inside `0.7–1.2 m` work lanes. Gate both participants with `!isInNarrowWorkZone(x, z)` covering the *Porta* throat/well pocket, *Vinea* rows, *Horreum*/*Silo* west lane, *Torcularium*/*Apiarium* passage, *Fabrica* forge pocket, *Hortus* alleys, *Seges* furrows, and *Cancelli*/*Hara* gates.

#### Layer 6: `0.1 mm` Downward Raycast Foot-Snapping & Mandatory Scene Initialization Order
- **Upward-Facing Stone/Step Raycast (`0.1 mm`):** During `buildVillagerNavGrid` and live `sampleExactFootY(x, z)`, cast downward from `baseH + 0.85 m` against `/Cobble|Threshing|Flagstone|AreaTriturae/i` and `/Domus_Stonework|Cella_Porticus_Stonework/i` meshes, accepting only hits with `worldNormal.y >= 0.72` and `y ∈ [baseH - 0.08, baseH + 0.21]`, quantized via `Math.round(surfY * 10000) / 10000`. Snap `v.y = exactY` directly for cobble micro-undulations (`|exactY - v.y| < 0.045 m`) and smooth via `lerp(v.y, exactY, min(1, dt * 22))` across taller step risers.
- **CRITICAL Scene Initialization Order:** Every architectural and outbuilding builder that adds `Cobble`, `Flagstone`, `Threshing`, `AreaTriturae`, or `Step` meshes to `scene` (e.g., `loadAndEnhanceRomanVilla`, `createRomanCropFields`, **`createRomanOutbuildings`**) **MUST** execute **before** `createRomanVillagers(scene, anchors)`! If `createRomanVillagers` runs first, `scene.traverse(...)` misses the outbuilding stone aprons and threshing floor, leaving sandals buried `2–6 cm` beneath flagstones.
- **Fauna Yield & Feed Exports:** Expose `villagers.getVillagerPositions()` (so `romanFarmAnimals` maintains `>= 1.40 m` livestock-to-villager personal clearance) and `villagers.getActiveFeedBroadcasts()` (driving poultry/piglet feeding flocks) into `farmAnimals.update(...)`.
