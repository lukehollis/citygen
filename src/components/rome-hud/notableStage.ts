// Puts the named figures who are in the city in the year shown onto the streets, as hand-posed
// blocky Romans standing at the places the sources tie them to.
import * as THREE from "three";
import type {
  CharacterAnimState,
  RomanCharacterActor,
  RomanCharacterRigFactory,
} from "@/scene/romanCharacterRig";
import { toLocal, type MusedCitySceneController } from "@/worlds/cities/engine";
import { notablesAt, type Notable, type NotableNow } from "./notables";

export interface StagedNotable {
  now: NotableNow;
  x: number;
  y: number;
  z: number;
  /** where they stand, in words */
  place: string;
}

interface Slot {
  actor: RomanCharacterActor;
  staged: StagedNotable;
  anchorX: number;
  anchorZ: number;
  phase: number;
  idle: CharacterAnimState;
}

const OPEN_SITE_TYPES = new Set([
  "plaza",
  "forum",
  "market",
  "circus",
  "stadium",
  "theater",
  "amphitheater",
  "baths",
  "portico",
  "colonnade",
  "stairs",
  "harbor",
]);

const IDLE_BY_ROLE: Partial<Record<Notable["role"], CharacterAnimState>> = {
  vilicus: "inspect_tablet",
  dominus: "chat",
  vilica: "chat",
  pastor: "idle",
  bubulcus: "idle",
};

/** Where a notable stands in a year: their first haunt that exists, else their fallback coordinates. */
export function locateNotable(
  ctrl: MusedCitySceneController,
  n: Notable,
  year: number,
  blocked?: (x: number, z: number) => boolean
): { x: number; z: number; place: string } {
  let x: number;
  let z: number;
  let place = n.placeName;
  const site = n.haunts
    .map((id) => ctrl.city.sites.find((s) => s.id === id))
    .find((s) => s && year >= s.from && year < s.to);
  if (site) {
    place = site.name.replace(/\s*\(.*\)$/, "");
    if (OPEN_SITE_TYPES.has(site.type)) {
      x = site.x;
      z = site.z;
    } else {
      // just outside the footprint, on its long axis
      const reach = site.L / 2 + 5;
      x = site.x + Math.cos(site.rot) * reach;
      z = site.z + Math.sin(site.rot) * reach;
    }
  } else {
    [x, z] = toLocal(ctrl.frame, n.at);
  }
  if (blocked && blocked(x, z)) {
    search: for (let ring = 1; ring <= 24; ring++) {
      const r = ring * 2.5;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + ring * 0.4;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (!blocked(px, pz)) {
          x = px;
          z = pz;
          break search;
        }
      }
    }
  }
  return { x, z, place };
}

export class NotableStage {
  readonly group = new THREE.Group();
  private slots = new Map<string, Slot>();
  private stamp = "";

  constructor(private rig: RomanCharacterRigFactory) {
    this.group.name = "Rome_Notable_Figures";
  }

  /** Recompute who is on stage; cheap to call every frame (it only rebuilds when the year or era changes). */
  sync(
    ctrl: MusedCitySceneController,
    year: number,
    blocked?: (x: number, z: number) => boolean
  ) {
    const y = Math.round(year);
    const stamp = `${ctrl.city.era.id}:${y}`;
    if (stamp === this.stamp) return;
    this.stamp = stamp;
    const present = notablesAt(y).filter((n) => n.inRome);
    const keep = new Set(present.map((n) => n.notable.id));
    for (const [id, slot] of this.slots) {
      if (!keep.has(id)) {
        this.group.remove(slot.actor.root);
        this.slots.delete(id);
      }
    }
    // several figures share a haunt (the Rostra in Cicero's day): stand them a few paces apart
    const taken = new Map<string, number>();
    present.forEach((now, index) => {
      const spot = locateNotable(ctrl, now.notable, y, blocked);
      const key = `${Math.round(spot.x / 4)},${Math.round(spot.z / 4)}`;
      const already = taken.get(key) ?? 0;
      taken.set(key, already + 1);
      if (already > 0) {
        const angle = already * 2.4;
        const px = spot.x + Math.cos(angle) * 7;
        const pz = spot.z + Math.sin(angle) * 7;
        if (!blocked || !blocked(px, pz)) {
          spot.x = px;
          spot.z = pz;
        }
      }
      const staged: StagedNotable = {
        now,
        x: spot.x,
        y: ctrl.heightAt(spot.x, spot.z),
        z: spot.z,
        place: spot.place,
      };
      const existing = this.slots.get(now.notable.id);
      if (existing) {
        existing.staged = staged;
        existing.anchorX = spot.x;
        existing.anchorZ = spot.z;
        return;
      }
      const actor = this.rig.createActor(now.notable.role, 9000 + index * 53 + now.notable.born);
      this.group.add(actor.root);
      this.slots.set(now.notable.id, {
        actor,
        staged,
        anchorX: spot.x,
        anchorZ: spot.z,
        phase: index * 1.7,
        idle: IDLE_BY_ROLE[now.notable.role] ?? "idle",
      });
    });
  }

  /** Pace a few steps around their spot, pausing to talk or read. */
  update(dt: number, time: number, heightAt: (x: number, z: number) => number) {
    for (const slot of this.slots.values()) {
      const cycle = (time * 0.11 + slot.phase) % 4;
      const walking = cycle > 3;
      const lap = Math.floor(time * 0.11 + slot.phase);
      const a0 = lap * 2.4 + slot.phase;
      const a1 = (lap + 1) * 2.4 + slot.phase;
      const t = walking ? cycle - 3 : 0;
      const ease = t * t * (3 - 2 * t);
      const r = 2.6;
      const fromX = slot.anchorX + Math.cos(a0) * r;
      const fromZ = slot.anchorZ + Math.sin(a0) * r;
      const toX = slot.anchorX + Math.cos(a1) * r;
      const toZ = slot.anchorZ + Math.sin(a1) * r;
      const x = fromX + (toX - fromX) * ease;
      const z = fromZ + (toZ - fromZ) * ease;
      const y = heightAt(x, z);
      slot.staged.x = x;
      slot.staged.y = y;
      slot.staged.z = z;
      const root = slot.actor.root;
      root.position.set(x, y, z);
      root.rotation.y = walking
        ? Math.atan2(toX - fromX, toZ - fromZ)
        : Math.atan2(slot.anchorX - x, slot.anchorZ - z);
      slot.actor.applyPose(dt, {
        anim: walking ? "walk" : slot.idle,
        time: time + slot.phase,
        moveSpeed: walking ? 0.7 : 0,
        lookYaw: Math.sin(time * 0.5 + slot.phase) * 0.25,
        lookPitch: 0,
        phase: slot.phase,
      });
    }
  }

  list(): StagedNotable[] {
    return Array.from(this.slots.values(), (slot) => slot.staged);
  }

  find(id: string): StagedNotable | null {
    return this.slots.get(id)?.staged ?? null;
  }

  /** The staged notable within `radius` metres of a point, nearest first. */
  nearest(x: number, z: number, radius: number): StagedNotable | null {
    let best: StagedNotable | null = null;
    let bd = radius;
    for (const slot of this.slots.values()) {
      const d = Math.hypot(slot.staged.x - x, slot.staged.z - z);
      if (d < bd) {
        bd = d;
        best = slot.staged;
      }
    }
    return best;
  }

  dispose() {
    this.group.clear();
    this.slots.clear();
    this.stamp = "";
  }
}
