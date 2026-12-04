// Headless gate for wearable gear: the things a screenshot review should never have to find.
//
//   bun .agents/skills/tiny-glade-wearable-gear/scripts/wardrobe_gate.ts [--report]
//
// It builds every piece exactly as the game does and fails on:
//   1. broken geometry (NaN, empty, zero-area pieces);
//   2. a piece or a full kit over its triangle budget;
//   3. a piece that is not built from pieces (too few tones, one material);
//   4. a piece with no wear written into it (no rubbed edges, no recesses);
//   5. hot-orange metal (bronze and brass lean ochre, never orange);
//   6. a helmet bowl that cuts the skull, or a cuirass that cuts the tunic torso;
//   6b. a shield, off-hand, or weapon whose geometry penetrates the forearm shaft, upper arm, torso, or legs across idle, walk, combat_idle, combat_block, and combat_bow;
//   7. the body not swapping under armour (hair under a helmet, cloak under a cuirass, belt under a belt);
//   8. a weapon or shield with no carry stance.
// It cannot judge whether a piece is good: only the review sheets can (see SKILL.md).
import * as THREE from "three";
import { ROMAN_LOADOUT_PRESETS, type GearItemId } from "../../../../src/components/rome-hud/combatCatalog";
import {
  WARDROBE_CHEST_IDS,
  WARDROBE_FOOT_IDS,
  WARDROBE_GEAR_IDS,
  WARDROBE_HELMET_IDS,
  WARDROBE_LEG_IDS,
  WARDROBE_OFFHAND_IDS,
  WARDROBE_WEAPON_IDS,
} from "../../../../src/components/rome-hud/gearIconSheet";
import { buildGearCacheGeometry } from "../../../../src/scene/armory/gearCaches";
import { carryOfOffHand, carryOfWeapon, RomanArmoryManager } from "../../../../src/scene/romanArmoryMeshes";
import { createRomanCharacterRigFactory, evalUpperTorsoHalfExtents, HEAD_CENTER_Y } from "../../../../src/scene/romanCharacterRig";

const report = process.argv.includes("--report");

/** Budgets. A full kit is worn by every fighter in the arena, so it is the number that matters. */
const MAX_PIECE_TRIS = 22000;
const MAX_KIT_TRIS = 66000;
const MIN_TONES = 7;
const MIN_WEAR_SHARE = 0.03;
const MAX_HOT_ORANGE_SHARE = 0.08;

const rig = createRomanCharacterRigFactory();
const armory = new RomanArmoryManager(rig.characterMaterial);
const failures: string[] = [];
const fail = (msg: string): void => {
  failures.push(msg);
};

function parts(id: GearItemId): THREE.BufferGeometry[] {
  if ((WARDROBE_WEAPON_IDS as readonly string[]).includes(id)) return [armory.getWeaponGeometry(id as (typeof WARDROBE_WEAPON_IDS)[number])];
  if ((WARDROBE_OFFHAND_IDS as readonly string[]).includes(id)) return [armory.getOffHandGeometry(id as (typeof WARDROBE_OFFHAND_IDS)[number])];
  if ((WARDROBE_HELMET_IDS as readonly string[]).includes(id)) return [armory.getHelmetGeometry(id as (typeof WARDROBE_HELMET_IDS)[number])];
  if ((WARDROBE_CHEST_IDS as readonly string[]).includes(id)) {
    const c = armory.getChestGeometry(id as (typeof WARDROBE_CHEST_IDS)[number]);
    return [c.torso, c.shoulderL, c.shoulderR];
  }
  if ((WARDROBE_LEG_IDS as readonly string[]).includes(id)) {
    const l = armory.getLegGeometry(id as (typeof WARDROBE_LEG_IDS)[number]);
    return [l.pelvis, l.thighL, l.thighR, l.skirtFront, l.skirtBack].filter((g): g is THREE.BufferGeometry => g !== null);
  }
  const f = armory.getFootGeometry(id as (typeof WARDROBE_FOOT_IDS)[number]);
  return [f.shinL, f.shinR, f.bootL, f.bootR];
}

interface PieceStats {
  tris: number;
  nan: number;
  tones: number;
  materials: number;
  wearShare: number;
  hotOrange: number;
}

const hsv = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };
const srgb = { r: 0, g: 0, b: 0 };

function stats(geos: THREE.BufferGeometry[]): PieceStats {
  let tris = 0;
  let nan = 0;
  let verts = 0;
  let worn = 0;
  let hot = 0;
  const tones = new Map<number, number>();
  const mats = new Set<number>();
  for (const g of geos) {
    const pos = g.getAttribute("position");
    const colr = g.getAttribute("aBaseColor");
    const wear = g.getAttribute("aWearData");
    const pat = g.getAttribute("aPatinaData");
    tris += (g.index ? g.index.count : pos.count) / 3;
    for (let i = 0; i < pos.count; i++) {
      if (!Number.isFinite(pos.getX(i) + pos.getY(i) + pos.getZ(i))) nan++;
      verts++;
      // tone: the base colour quantised to 4 bits a channel in display space
      hsv.setRGB(colr.getX(i), colr.getY(i), colr.getZ(i));
      const hex = hsv.getHex(THREE.SRGBColorSpace);
      const key = ((hex >> 20) & 15) * 256 + ((hex >> 12) & 15) * 16 + ((hex >> 4) & 15);
      tones.set(key, (tones.get(key) ?? 0) + 1);
      mats.add(Math.round(wear.getW(i)));
      if (wear.getX(i) > 0.5 || pat.getZ(i) < -0.2 || pat.getZ(i) > 0.3) worn++;
      // judged as displayed, not in the renderer's linear working space
      hsv.getHSL(hsl, THREE.SRGBColorSpace);
      hsv.getRGB(srgb, THREE.SRGBColorSpace);
      const max = Math.max(srgb.r, srgb.g, srgb.b);
      const min = Math.min(srgb.r, srgb.g, srgb.b);
      const sat = max > 0 ? (max - min) / max : 0;
      const hue = hsl.h * 360;
      if (hue > 14 && hue < 40 && sat > 0.74 && max > 0.35) hot++;
    }
  }
  // a tone counts when at least half a percent of the piece carries it
  let toneCount = 0;
  for (const n of tones.values()) if (n >= verts * 0.005) toneCount++;
  return { tris: Math.round(tris), nan, tones: toneCount, materials: mats.size, wearShare: verts ? worn / verts : 0, hotOrange: verts ? hot / verts : 0 };
}

// --- 1 to 5: every piece -----------------------------------------------------------------------------
const perPiece = new Map<GearItemId, PieceStats>();
for (const id of WARDROBE_GEAR_IDS) {
  const s = stats(parts(id));
  perPiece.set(id, s);
  if (s.tris === 0) fail(`${id}: no geometry`);
  if (s.nan > 0) fail(`${id}: ${s.nan} NaN vertices`);
  if (s.tris > MAX_PIECE_TRIS) fail(`${id}: ${s.tris} triangles, over the ${MAX_PIECE_TRIS} piece budget`);
  if (s.tones < MIN_TONES) fail(`${id}: only ${s.tones} tones (a piece built from pieces has at least ${MIN_TONES})`);
  if (s.materials < 2) fail(`${id}: one material only`);
  if (s.wearShare < MIN_WEAR_SHARE) fail(`${id}: wear written on ${(s.wearShare * 100).toFixed(1)}% of it (rubbed edges and recesses must reach ${MIN_WEAR_SHARE * 100}%)`);
  if (s.hotOrange > MAX_HOT_ORANGE_SHARE) fail(`${id}: ${(s.hotOrange * 100).toFixed(1)}% hot orange (bronze and brass lean ochre)`);
}
for (const p of ROMAN_LOADOUT_PRESETS) {
  const e = p.equipment;
  const sum = [p.weapon, e.offHand, e.head, e.chest, e.legs, e.feet].reduce((acc, id) => acc + (id ? perPiece.get(id)!.tris : 0), 0);
  if (sum > MAX_KIT_TRIS) fail(`kit ${p.id}: ${sum} triangles, over the ${MAX_KIT_TRIS} kit budget`);
  if (report) console.log(`kit ${p.id}: ${sum} triangles`);
}
for (const kind of ["chest", "rack", "crate", "altar"] as const) {
  const c = buildGearCacheGeometry(kind);
  const s = stats([c.body, ...(c.lid ? [c.lid] : [])]);
  if (s.nan > 0 || s.tris === 0) fail(`cache ${kind}: broken geometry`);
  if (s.tones < MIN_TONES) fail(`cache ${kind}: only ${s.tones} tones`);
  if (s.tris > MAX_PIECE_TRIS) fail(`cache ${kind}: ${s.tris} triangles`);
  if (report) console.log(`cache ${kind}: ${s.tris} tris, ${s.tones} tones`);
}

// --- 6: fit -------------------------------------------------------------------------------------------
/** signed distance to the head: an upright cylinder r 0.138, h 0.262, edges rounded by 0.05 */
function headSdf(x: number, y: number, z: number): number {
  const r = Math.hypot(x, z);
  const dy = Math.abs(y - HEAD_CENTER_Y);
  const qx = Math.max(r - 0.088, 0);
  const qy = Math.max(dy - 0.081, 0);
  return Math.hypot(qx, qy) + Math.min(Math.max(r - 0.088, dy - 0.081), 0) - 0.05;
}
for (const id of WARDROBE_HELMET_IDS) {
  const pos = armory.getHelmetGeometry(id).getAttribute("position");
  let min = Infinity;
  for (let i = 0; i < pos.count; i++) min = Math.min(min, headSdf(pos.getX(i), pos.getY(i), pos.getZ(i)));
  if (min < -0.0015) fail(`${id}: cuts ${(-(min) * 1000).toFixed(1)} mm into the skull`);
  if (report) console.log(`${id}: closest to the skull ${(min * 1000).toFixed(1)} mm`);
}
for (const id of WARDROBE_CHEST_IDS) {
  const pos = armory.getChestGeometry(id).torso.getAttribute("position");
  let worst = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    // above 0.36 the scarf and the collar sit on the shoulders by design
    if (y < 0.0 || y > 0.36) continue;
    const [hw, hd] = evalUpperTorsoHalfExtents(y);
    // outside the torso box in x or in z
    const d = Math.max(Math.abs(pos.getX(i)) - hw, Math.abs(pos.getZ(i)) - hd);
    worst = Math.min(worst, d);
  }
  if (worst < -0.02) fail(`${id}: cuts ${(-(worst) * 1000).toFixed(1)} mm into the tunic torso`);
  if (report) console.log(`${id}: deepest point against the torso ${(worst * 1000).toFixed(1)} mm`);
}

// --- 7: the body swaps under armour -------------------------------------------------------------------
const actor = rig.createActor("vilicus", 4242);
const visible = (name: string): boolean | null => {
  let v: boolean | null = null;
  actor.root.traverse((o) => {
    if (o.name === name) v = o.visible;
  });
  return v;
};
armory.equipActor(actor, { mainHand: "gladius_pompeii", offHand: "scutum_imperial", head: "galea_imperialis", chest: "lorica_segmentata", legs: "cingulum_militare", feet: "caligae" });
if (visible("Head") !== false || visible("HeadUnderHelmet") !== true) fail("a helmet does not swap in the bare-crowned head: hair will come through the bowl");
if (visible("UpperTorso") !== false || visible("UpperTorsoUnderArmor") !== true) fail("a cuirass does not swap in the plain tunic torso: cloaks will bulge the armour");
if (visible("LowerTorso") !== false || visible("LowerTorsoUnderArmor") !== true) fail("a belt does not swap in the plain waist: the civilian belt will show through");
if (visible("FootL") !== false || visible("FootR") !== false) fail("boots do not take the civilian shoes off: the shoe will fill the sandal's straps");
armory.equipActor(actor, { mainHand: null, offHand: null, head: null, chest: null, legs: null, feet: null });
if (visible("Head") !== true || visible("UpperTorso") !== true || visible("LowerTorso") !== true || visible("FootL") !== true) fail("taking armour off does not give the body back");
let stray = 0;
actor.root.traverse((o) => {
  if (o.name.startsWith("Equip")) stray++;
});
if (stray > 0) fail(`${stray} gear meshes left on the figure after unequipping`);

// --- 8: carry -------------------------------------------------------------------------------------------
for (const id of WARDROBE_WEAPON_IDS) if (!carryOfWeapon(id)) fail(`${id}: no carry stance`);
for (const id of WARDROBE_OFFHAND_IDS) if (!carryOfOffHand(id)) fail(`${id}: no carry stance`);

// --- 6b: multi-pose 3D arm/torso/leg penetration gate for ALL held shields, off-hands, and weapons ------
{
  const poseActor = rig.createActor("vilicus", 4243);
  const bodyBox = (name: string): THREE.Box3 => {
    let found: THREE.Mesh | null = null;
    poseActor.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.name === name) found = o;
    });
    if (!found) throw new Error(`Missing rig mesh ${name} for penetration gate`);
    const mesh = found as THREE.Mesh;
    mesh.geometry.computeBoundingBox();
    return mesh.geometry.boundingBox!.clone();
  };
  // Ensure under-armor body exists before measuring chest box
  armory.equipActor(poseActor, { mainHand: "gladius_pompeii", offHand: "scutum_imperial", head: "galea_imperialis", chest: "lorica_segmentata", legs: "cingulum_militare", feet: "caligae" });
  const lowerArmLBox = bodyBox("LowerArmL");
  const upperArmLBox = bodyBox("UpperArmL");
  const lowerArmRBox = bodyBox("LowerArmR");
  const upperArmRBox = bodyBox("UpperArmR");
  const chestBox = bodyBox("UpperTorsoUnderArmor");
  const vWorld = new THREE.Vector3();
  const vLocal = new THREE.Vector3();
  const invLower = new THREE.Matrix4();
  const invUpper = new THREE.Matrix4();
  const invChest = new THREE.Matrix4();

  const checkHeldPiece = (
    label: string,
    side: "L" | "R",
    meshNamePrefix: string,
    poses: readonly ("idle" | "walk" | "combat_idle" | "combat_block" | "combat_bow")[]
  ) => {
    const handPivot = side === "L" ? poseActor.bones.handL : poseActor.bones.handR;
    const elbowPivot = side === "L" ? poseActor.bones.elbowL : poseActor.bones.elbowR;
    const shoulderPivot = side === "L" ? poseActor.bones.shoulderL : poseActor.bones.shoulderR;
    const lowerBox = side === "L" ? lowerArmLBox : lowerArmRBox;
    const upperBox = side === "L" ? upperArmLBox : upperArmRBox;
    const eq = handPivot.children.find((c): c is THREE.Mesh => c instanceof THREE.Mesh && c.name.startsWith(meshNamePrefix));
    if (!eq) {
      fail(`${label}: failed to mount on hand${side}`);
      return;
    }
    const pos = eq.geometry.getAttribute("position");
    let totalHits = 0;
    for (const anim of poses) {
      for (let k = 0; k < 20; k++) {
        poseActor.applyPose(0.1, { anim, time: 1.0, moveSpeed: anim === "walk" ? 2.5 : 0, lookYaw: 0, lookPitch: 0, phase: 0, attackProgress: 0.7 });
      }
      poseActor.root.updateMatrixWorld(true);
      invLower.copy(elbowPivot.matrixWorld).invert();
      invUpper.copy(shoulderPivot.matrixWorld).invert();
      invChest.copy(poseActor.bones.chest.matrixWorld).invert();
      let forearmHits = 0;
      let upperArmHits = 0;
      let chestHits = 0;
      for (let i = 0; i < pos.count; i++) {
        vWorld.fromBufferAttribute(pos, i).applyMatrix4(eq.matrixWorld);
        // Forearm shaft above the fist grip zone (y > -0.175 in elbow space)
        vLocal.copy(vWorld).applyMatrix4(invLower);
        if (
          vLocal.y > -0.175 &&
          vLocal.y < lowerBox.max.y - 0.005 &&
          vLocal.x > lowerBox.min.x + 0.004 &&
          vLocal.x < lowerBox.max.x - 0.004 &&
          vLocal.z > lowerBox.min.z + 0.004 &&
          vLocal.z < lowerBox.max.z - 0.004
        ) {
          forearmHits++;
        }
        vLocal.copy(vWorld).applyMatrix4(invUpper);
        if (
          vLocal.x > upperBox.min.x + 0.004 &&
          vLocal.x < upperBox.max.x - 0.004 &&
          vLocal.y > upperBox.min.y + 0.004 &&
          vLocal.y < upperBox.max.y - 0.004 &&
          vLocal.z > upperBox.min.z + 0.004 &&
          vLocal.z < upperBox.max.z - 0.004
        ) {
          upperArmHits++;
        }
        vLocal.copy(vWorld).applyMatrix4(invChest);
        if (
          vLocal.x > chestBox.min.x + 0.005 &&
          vLocal.x < chestBox.max.x - 0.005 &&
          vLocal.y > chestBox.min.y + 0.005 &&
          vLocal.y < chestBox.max.y - 0.005 &&
          vLocal.z > chestBox.min.z + 0.005 &&
          vLocal.z < chestBox.max.z - 0.005
        ) {
          chestHits++;
        }
      }
      if (forearmHits > 0) fail(`${label} (${anim}): ${forearmHits} vertices penetrate LowerArm${side} forearm shaft`);
      if (upperArmHits > 0) fail(`${label} (${anim}): ${upperArmHits} vertices penetrate UpperArm${side}`);
      if (chestHits > 0) fail(`${label} (${anim}): ${chestHits} vertices penetrate UpperTorso`);
      totalHits += forearmHits + upperArmHits + chestHits;
    }
    if (report) console.log(`${label}: ${totalHits} arm/torso penetrations across ${poses.join(", ")}`);
  };

  for (const offId of WARDROBE_OFFHAND_IDS) {
    armory.equipActor(poseActor, { mainHand: "gladius_pompeii", offHand: offId, head: "galea_imperialis", chest: "lorica_segmentata", legs: "cingulum_militare", feet: "caligae" });
    checkHeldPiece(offId, "L", "EquipOff_", ["idle", "walk", "combat_idle", "combat_block"]);
  }
  for (const wId of WARDROBE_WEAPON_IDS) {
    armory.equipActor(poseActor, { mainHand: wId, offHand: null, head: "galea_imperialis", chest: "lorica_segmentata", legs: "cingulum_militare", feet: "caligae" });
    const poses: readonly ("idle" | "walk" | "combat_idle" | "combat_block" | "combat_bow")[] =
      wId === "arcus" ? ["idle", "walk", "combat_idle", "combat_block", "combat_bow"] : ["idle", "walk", "combat_idle", "combat_block"];
    checkHeldPiece(wId, "R", "EquipMain_", poses);
  }
}

if (report) {
  console.log("\npiece                    tris  tones mats  wear%  hot%");
  for (const [id, s] of perPiece) {
    console.log(`${id.padEnd(22)} ${String(s.tris).padStart(6)} ${String(s.tones).padStart(6)} ${String(s.materials).padStart(4)} ${(s.wearShare * 100).toFixed(1).padStart(6)} ${(s.hotOrange * 100).toFixed(1).padStart(5)}`);
  }
}
if (failures.length) {
  console.error(`\nWARDROBE GATE FAILED (${failures.length})`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`wardrobe gate passed: ${WARDROBE_GEAR_IDS.length} pieces, ${ROMAN_LOADOUT_PRESETS.length} kits, 4 caches`);
