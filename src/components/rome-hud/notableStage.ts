// Puts the named figures who are in the city in the year shown onto the streets, as hand-posed
// blocky Romans standing at the places the sources tie them to — and lets them walk alongside you,
// turn to face you during conversations, and wave in recognition when you return from earlier
// civs.mused.com conversations.
import * as THREE from "three";
import type {
  CharacterAnimState,
  RomanCharacterActor,
  RomanCharacterRigFactory,
} from "@/scene/romanCharacterRig";
import { toLocal, type MusedCitySceneController } from "@/worlds/cities/engine";
import {
  lerpAngle,
  normalizeAngle,
  stepWalkAndTalkBody,
  tryStepCompanion,
  type CompanionMode,
  type ConversationEmote,
  type PlayerSpatialState,
  type WalkAndTalkBodyState,
} from "./companionController";
import { notablesAt, type Notable, type NotableNow } from "./notables";

export interface StagedNotable {
  now: NotableNow;
  x: number;
  y: number;
  z: number;
  /** where they stand, in words */
  place: string;
}

export interface NotableConversationState {
  notableId: string;
  mode: CompanionMode;
  emote: ConversationEmote;
  emoteRemaining: number;
}

interface Slot {
  actor: RomanCharacterActor;
  staged: StagedNotable;
  anchorX: number;
  anchorZ: number;
  phase: number;
  idle: CharacterAnimState;
  body: WalkAndTalkBodyState;
  returningToHaunt: boolean;
  recognizedWaveLeft: number;
  recognitionCooldown: number;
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
  private activeConv: NotableConversationState | null = null;
  private knownIds = new Set<string>();

  constructor(private rig: RomanCharacterRigFactory) {
    this.group.name = "Rome_Notable_Figures";
  }

  /** Set which notable (if any) is currently conversing with the player, and how they move/emote. */
  setActiveConversation(state: NotableConversationState | null) {
    const prevId = this.activeConv?.notableId;
    if (prevId && prevId !== state?.notableId) {
      const prevSlot = this.slots.get(prevId);
      if (prevSlot) {
        const distHome = Math.hypot(
          prevSlot.body.x - prevSlot.anchorX,
          prevSlot.body.z - prevSlot.anchorZ
        );
        prevSlot.returningToHaunt = distHome > 3.2;
      }
    }
    this.activeConv = state;
    if (state) {
      const slot = this.slots.get(state.notableId);
      if (slot) slot.returningToHaunt = false;
    }
  }

  /** Provide the set of notable IDs the visitor has previously spoken with on civs.mused.com. */
  setKnownNotableIds(ids: Iterable<string>) {
    this.knownIds = new Set(ids);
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
      const startY = ctrl.heightAt(spot.x, spot.z);
      const staged: StagedNotable = {
        now,
        x: spot.x,
        y: startY,
        z: spot.z,
        place: spot.place,
      };
      const existing = this.slots.get(now.notable.id);
      if (existing) {
        existing.staged = staged;
        existing.anchorX = spot.x;
        existing.anchorZ = spot.z;
        existing.body.x = spot.x;
        existing.body.y = startY;
        existing.body.z = spot.z;
        existing.returningToHaunt = false;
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
        body: {
          x: spot.x,
          y: startY,
          z: spot.z,
          heading: 0,
          speed: 0,
          idleWanderTimer: 0,
          wanderGoalX: null,
          wanderGoalZ: null,
        },
        returningToHaunt: false,
        recognizedWaveLeft: 0,
        recognitionCooldown: 0,
      });
    });
  }

  /**
   * Update all staged notables:
   * - Active conversation partner can walk alongside the player, wait & face them, or roam while chatting.
   * - Returning notables walk smoothly back to their historical haunt.
   * - Known civs.mused.com acquaintances turn and wave warmly when the player walks near them.
   * - Everyone else paces naturally around their historical haunt.
   */
  update(
    dt: number,
    time: number,
    heightAt: (x: number, z: number) => number,
    opts?: {
      player?: PlayerSpatialState | null;
      cameraFocus?: { x: number; z: number } | null;
      blocked?: (x: number, z: number) => boolean;
    }
  ) {
    const step = Math.min(Math.max(dt, 0), 0.05);
    const player = opts?.player ?? null;

    for (const [id, slot] of this.slots) {
      if (slot.recognitionCooldown > 0) {
        slot.recognitionCooldown = Math.max(0, slot.recognitionCooldown - step);
      }
      if (slot.recognizedWaveLeft > 0) {
        slot.recognizedWaveLeft = Math.max(0, slot.recognizedWaveLeft - step);
      }

      // 1. Active conversation with this historical figure
      if (this.activeConv && this.activeConv.notableId === id && this.activeConv.mode !== "follow_their_day") {
        const effMode = this.activeConv.mode === "walk_with_me" && player ? "walk_with_me" : "wait_here";
        const res = stepWalkAndTalkBody(slot.body, {
          dt: step,
          time,
          phase: slot.phase,
          mode: effMode,
          player,
          cameraFocus: opts?.cameraFocus ?? null,
          emote: this.activeConv.emote,
          emoteRemaining: this.activeConv.emoteRemaining,
          baseIdle: slot.idle,
          heightAt,
          blocked: opts?.blocked,
        });
        slot.staged.x = slot.body.x;
        slot.staged.y = slot.body.y;
        slot.staged.z = slot.body.z;
        slot.actor.root.position.set(slot.body.x, slot.body.y, slot.body.z);
        slot.actor.root.rotation.y = slot.body.heading;
        slot.actor.applyPose(step, {
          anim: res.anim,
          time: time + slot.phase,
          moveSpeed: res.moveSpeed,
          lookYaw: res.lookYaw,
          lookPitch: 0,
          phase: slot.phase,
        });
        continue;
      }

      // 2. Smoothly walk back to their historical haunt after a walk-and-talk ends
      if (slot.returningToHaunt) {
        const dx = slot.anchorX - slot.body.x;
        const dz = slot.anchorZ - slot.body.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 60) {
          slot.body.x = slot.anchorX;
          slot.body.z = slot.anchorZ;
          slot.body.y = heightAt(slot.body.x, slot.body.z);
          slot.returningToHaunt = false;
        } else if (dist <= 2.7) {
          slot.returningToHaunt = false;
        } else {
          const move = Math.min(dist, 2.2 * step);
          const beforeX = slot.body.x;
          const beforeZ = slot.body.z;
          const moved = tryStepCompanion(slot.body, (dx / dist) * move, (dz / dist) * move, opts?.blocked);
          const actual = Math.hypot(slot.body.x - beforeX, slot.body.z - beforeZ);
          if (!moved || actual < 0.001) {
            slot.returningToHaunt = false;
          } else {
            slot.body.heading = lerpAngle(
              slot.body.heading,
              Math.atan2(slot.body.x - beforeX, slot.body.z - beforeZ),
              step * 8
            );
            slot.body.y = heightAt(slot.body.x, slot.body.z);
            slot.staged.x = slot.body.x;
            slot.staged.y = slot.body.y;
            slot.staged.z = slot.body.z;
            slot.actor.root.position.set(slot.body.x, slot.body.y, slot.body.z);
            slot.actor.root.rotation.y = slot.body.heading;
            slot.actor.applyPose(step, {
              anim: "walk",
              time: time + slot.phase,
              moveSpeed: 0.85,
              lookYaw: 0,
              lookPitch: 0,
              phase: slot.phase,
            });
            continue;
          }
        }
      }

      // 3. Recognition greeting when the player walks near a notable they've talked to on civs.mused.com
      if (player && this.knownIds.has(id) && (!this.activeConv || this.activeConv.notableId !== id)) {
        const distToPlayer = Math.hypot(player.x - slot.body.x, player.z - slot.body.z);
        if (distToPlayer < 7.5 && slot.recognitionCooldown <= 0) {
          slot.recognizedWaveLeft = 2.6;
          slot.recognitionCooldown = 26;
        }
        if (distToPlayer < 8.0 && slot.recognizedWaveLeft > 0) {
          const toPlayer = Math.atan2(player.x - slot.body.x, player.z - slot.body.z);
          slot.body.heading = lerpAngle(slot.body.heading, toPlayer, step * 7);
          slot.body.y = heightAt(slot.body.x, slot.body.z);
          slot.staged.x = slot.body.x;
          slot.staged.y = slot.body.y;
          slot.staged.z = slot.body.z;
          slot.actor.root.position.set(slot.body.x, slot.body.y, slot.body.z);
          slot.actor.root.rotation.y = slot.body.heading;
          slot.actor.applyPose(step, {
            anim: "wave",
            time: time + slot.phase,
            moveSpeed: 0,
            lookYaw: Math.max(-0.7, Math.min(0.7, normalizeAngle(toPlayer - slot.body.heading))),
            lookPitch: 0,
            phase: slot.phase,
          });
          continue;
        }
      }

      // 4. Natural haunt pacing (or roaming while conversing in "follow_their_day" mode)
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
      slot.body.x = x;
      slot.body.y = y;
      slot.body.z = z;
      slot.body.heading = walking
        ? Math.atan2(toX - fromX, toZ - fromZ)
        : Math.atan2(slot.anchorX - x, slot.anchorZ - z);
      slot.staged.x = x;
      slot.staged.y = y;
      slot.staged.z = z;
      const root = slot.actor.root;
      root.position.set(x, y, z);
      root.rotation.y = slot.body.heading;

      const isActiveRoam = this.activeConv?.notableId === id;
      let lookYaw = Math.sin(time * 0.5 + slot.phase) * 0.25;
      if (player && (isActiveRoam || Math.hypot(player.x - x, player.z - z) < 7.5)) {
        const rel = normalizeAngle(Math.atan2(player.x - x, player.z - z) - slot.body.heading);
        lookYaw = Math.max(-0.7, Math.min(0.7, rel));
      }
      let anim: CharacterAnimState = walking ? "walk" : slot.idle;
      if (!walking && isActiveRoam && this.activeConv) {
        if (this.activeConv.emote === "greet" && this.activeConv.emoteRemaining > 0) anim = "wave";
        else if (this.activeConv.emote === "thinking") anim = "inspect_tablet";
        else if (this.activeConv.emote === "speaking" && this.activeConv.emoteRemaining > 0) anim = "chat";
      }

      slot.actor.applyPose(step, {
        anim,
        time: time + slot.phase,
        moveSpeed: walking ? 0.7 : 0,
        lookYaw,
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
    this.activeConv = null;
  }
}
