// Held vessels must stay upright in every pose they are shown in.
//
// A bespoke costume's bowl or basket (`eventCostumes.ts`) is built in hand space with its rim axis along the hand's
// +Y. It reads level only in the poses it was tuned for; any state that lifts the forearm stands it on its edge.
// Found 2026-12-03: Aurelia's bread basket is level at rest (12°) and waving (25°) but stands at 107° while
// talking, beside her face; the Vestals' patera sits at 84° in `scatter_feed`, 116° in `chat` and upside down
// (175°) in `wave`.
//
//   bun .agents/skills/tiny-glade-cinematic-scenes-and-onboarding/scripts/audit_held_vessels.ts
//       report: worst tilt from upright of every held vessel in every non-combat state (exit 0)
//   ... --portrait
//       gate: Aurelia's HUD portrait (`AURELIA_PORTRAIT_ANIMS` in AureliaMiniFigure.tsx) only uses states that keep
//       her basket within the limit (exit 1 otherwise)
//   ... --costume baker_bread_basket --anims wave,idle [--max 30]
//       gate: the named states keep that costume's vessel within the limit (use before giving a costumed actor a
//       new `baseAnim` or choreography state)
import * as THREE from "three";
import { createRomanCharacterRigFactory, type CharacterAnimState, type RomanRoleId } from "@/scene/romanCharacterRig";
import { EventCostumeManager } from "@/components/rome-hud/eventCostumes";
import type { BespokeCostumeId } from "@/components/rome-hud/historicalEvents";
import {
  AURELIA_COSTUME,
  AURELIA_PORTRAIT_ANIMS,
  AURELIA_ROLE,
  AURELIA_SEED,
} from "@/components/rome-hud/AureliaMiniFigure";

interface Vessel {
  costume: BespokeCostumeId;
  hand: "handL" | "handR";
  label: string;
  role: RomanRoleId;
  seed: number;
}

/** every costume that carries something open-topped; its rim axis is the hand's +Y */
const VESSELS: Vessel[] = [
  { costume: "baker_bread_basket", hand: "handL", label: "bread basket", role: AURELIA_ROLE, seed: AURELIA_SEED },
  { costume: "vestal_virgin", hand: "handR", label: "patera", role: "vilica", seed: 4410 },
];

const STATES: CharacterAnimState[] = [
  "idle", "walk", "carry_walk", "tend_vines", "hoe_soil", "harvest_reap", "scatter_feed",
  "groom_beast", "draw_water", "inspect_tablet", "sweep", "chat", "wave", "crouch_admire",
];

const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const MAX_TILT = Number(flag("--max") ?? 30);

const rig = createRomanCharacterRigFactory();
const q = new THREE.Quaternion();
const axis = new THREE.Vector3();

/** worst angle (degrees) between the vessel's rim axis and world up over four seconds of the state */
function worstTilt(v: Vessel, anim: CharacterAnimState): number {
  const actor = rig.createActor(v.role, v.seed);
  new EventCostumeManager(rig.characterMaterial).applyCostume(actor, v.costume);
  const moveSpeed = anim === "walk" || anim === "carry_walk" ? 1.2 : 0;
  let worst = 0;
  for (let t = 0; t < 4; t += 0.05) {
    for (const dt of [0, 0.25, 0.25]) {
      actor.applyPose(dt, { anim, time: t, moveSpeed, lookYaw: 0, lookPitch: 0, phase: 0, attackProgress: 0, shieldRaised: false });
    }
    actor.root.updateMatrixWorld(true);
    actor.bones[v.hand].getWorldQuaternion(q);
    axis.set(0, 1, 0).applyQuaternion(q);
    worst = Math.max(worst, THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(axis.y, -1, 1))));
  }
  return worst;
}

function check(v: Vessel, anims: readonly CharacterAnimState[]): number {
  let failures = 0;
  for (const anim of anims) {
    const tilt = worstTilt(v, anim);
    const ok = tilt <= MAX_TILT;
    if (!ok) failures++;
    console.log(`  ${ok ? "✓" : "✗"} ${v.costume} ${v.label} in ${anim.padEnd(14)} ${tilt.toFixed(0).padStart(3)}°`);
  }
  return failures;
}

if (args.includes("--portrait")) {
  const v = VESSELS.find((x) => x.costume === AURELIA_COSTUME);
  if (!v) throw new Error(`no vessel entry for Aurelia's costume ${AURELIA_COSTUME}`);
  console.log(`Aurelia's portrait states (limit ${MAX_TILT}°):`);
  const failures = check(v, AURELIA_PORTRAIT_ANIMS);
  if (failures) {
    console.error(`FAIL: ${failures} portrait state(s) tip her ${v.label} past ${MAX_TILT}°`);
    process.exit(1);
  }
  console.log("PASS: every portrait state keeps the basket upright");
} else if (flag("--costume")) {
  const v = VESSELS.find((x) => x.costume === flag("--costume"));
  if (!v) throw new Error(`no held vessel for costume ${flag("--costume")}; known: ${VESSELS.map((x) => x.costume).join(", ")}`);
  const anims = (flag("--anims") ?? "").split(",").filter(Boolean) as CharacterAnimState[];
  if (!anims.length) throw new Error("--costume needs --anims a,b,c");
  for (const a of anims) if (!STATES.includes(a)) throw new Error(`unknown state ${a}`);
  const failures = check(v, anims);
  if (failures) {
    console.error(`FAIL: ${failures} state(s) tip the ${v.label} past ${MAX_TILT}°`);
    process.exit(1);
  }
  console.log("PASS");
} else {
  console.log(`Held-vessel tilt from upright, worst over 4 s, limit ${MAX_TILT}° (report only):`);
  for (const v of VESSELS) check(v, STATES);
}
