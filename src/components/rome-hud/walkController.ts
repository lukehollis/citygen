// Street-level play: a small blocky Roman you steer through the city with the keyboard, seen over the
// shoulder or through their own eyes. The controller owns input, movement against the city's building
// footprints, the chase camera and the avatar's pose; quests and inventory live in the HUD.
import * as THREE from "three";
import type { CharacterAnimState, RomanCharacterActor } from "@/scene/romanCharacterRig";

export interface WalkEnvironment {
  camera: THREE.PerspectiveCamera;
  dom: HTMLElement;
  /** the surface under the player's feet, given where they stand now */
  heightAt: (x: number, z: number) => number;
  /** the surface to set the player down on when they arrive from the air (defaults to heightAt) */
  spawnHeightAt?: (x: number, z: number) => number;
  /** true where the player cannot stand: inside a house, a solid monument, or the river */
  blocked: (x: number, z: number) => boolean;
}

export interface WalkSnapshot {
  x: number;
  y: number;
  z: number;
  /** compass bearing the camera looks along, degrees (0 north, 90 east) */
  bearing: number;
  moving: boolean;
  running: boolean;
  firstPerson: boolean;
}

const WALK_SPEED = 3.4;
const RUN_SPEED = 7.2;
const EYE_HEIGHT = 1.38;
const RADIUS = 0.45;
const KEYS_FORWARD = new Set(["KeyW", "ArrowUp"]);
const KEYS_BACK = new Set(["KeyS", "ArrowDown"]);
const KEYS_LEFT = new Set(["KeyA"]);
const KEYS_RIGHT = new Set(["KeyD"]);
const KEYS_TURN_LEFT = new Set(["ArrowLeft"]);
const KEYS_TURN_RIGHT = new Set(["ArrowRight"]);

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export class WalkController {
  readonly position = new THREE.Vector3();
  enabled = false;
  /** false while the player is being set down: their height is not yet meaningful */
  grounded = false;
  /** emote played while standing still (wave after a greeting, tablet while reading a quest) */
  emote: CharacterAnimState | null = null;

  private yaw = 0;
  private pitch = -0.22;
  private facing = 0;
  private distance = 5.2;
  private speed = 0;
  private stride = 0;
  private keys = new Set<string>();
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };
  private saved: { fov: number; near: number; far: number } | null = null;
  private onInteract: (() => void) | null = null;
  private readonly camTarget = new THREE.Vector3();
  private readonly camGoal = new THREE.Vector3();

  constructor(
    private env: WalkEnvironment,
    private actor: RomanCharacterActor
  ) {
    this.actor.root.visible = false;
  }

  /** called when the player presses the interact key (E or Enter) */
  setInteractHandler(handler: (() => void) | null) {
    this.onInteract = handler;
  }

  setEnvironment(patch: Partial<WalkEnvironment>) {
    this.env = { ...this.env, ...patch };
  }

  get firstPerson() {
    return this.distance < 0.9;
  }

  snapshot(): WalkSnapshot {
    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      bearing: ((((Math.PI - this.yaw) * 180) / Math.PI) % 360 + 360) % 360,
      moving: this.speed > 0.3,
      running: this.speed > WALK_SPEED + 0.5,
      firstPerson: this.firstPerson,
    };
  }

  /** Put the player down at (x, z), or at the nearest free ground, and take over the camera. */
  enter(x: number, z: number, lookYaw?: number) {
    this.setDown(x, z);
    if (lookYaw !== undefined) this.yaw = lookYaw;
    this.facing = this.yaw;
    this.pitch = -0.22;
    this.speed = 0;
    this.keys.clear();
    const cam = this.env.camera;
    this.saved = { fov: cam.fov, near: cam.near, far: cam.far };
    cam.fov = 58;
    cam.near = 0.25;
    cam.far = 24000;
    cam.updateProjectionMatrix();
    this.actor.root.visible = true;
    this.enabled = true;
    this.attach();
    this.placeCamera(1);
  }

  exit() {
    if (!this.enabled) return;
    this.enabled = false;
    this.grounded = false;
    this.detach();
    this.actor.root.visible = false;
    const cam = this.env.camera;
    if (this.saved) {
      cam.fov = this.saved.fov;
      cam.near = this.saved.near;
      cam.far = this.saved.far;
      cam.updateProjectionMatrix();
      this.saved = null;
    }
  }

  teleport(x: number, z: number) {
    this.setDown(x, z);
    this.placeCamera(1);
  }

  private setDown(x: number, z: number) {
    this.grounded = false;
    const spot = this.freeSpotNear(x, z);
    const y = (this.env.spawnHeightAt ?? this.env.heightAt)(spot.x, spot.z);
    this.position.set(spot.x, y, spot.z);
    this.grounded = true;
  }

  toggleFirstPerson() {
    if (this.firstPerson) {
      this.distance = 5.2;
      this.pitch = Math.min(this.pitch, -0.22);
    } else {
      this.distance = 0;
      // through their own eyes: look ahead, not at the paving
      this.pitch = Math.max(this.pitch, -0.05);
    }
  }

  update(dt: number, time: number) {
    if (!this.enabled) return;
    const step = Math.min(dt, 0.05);
    const has = (set: Set<string>) => {
      for (const k of set) if (this.keys.has(k)) return true;
      return false;
    };
    if (has(KEYS_TURN_LEFT)) this.yaw += step * 1.9;
    if (has(KEYS_TURN_RIGHT)) this.yaw -= step * 1.9;

    const fwd = (has(KEYS_FORWARD) ? 1 : 0) - (has(KEYS_BACK) ? 1 : 0);
    const side = (has(KEYS_RIGHT) ? 1 : 0) - (has(KEYS_LEFT) ? 1 : 0);
    const running = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const wanted = fwd !== 0 || side !== 0 ? (running ? RUN_SPEED : WALK_SPEED) : 0;
    this.speed += (wanted - this.speed) * Math.min(1, step * 10);

    if (wanted > 0) {
      this.emote = null;
      // camera-relative: forward is where the camera looks, on the ground plane
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      let mx = fx * fwd - fz * side;
      let mz = fz * fwd + fx * side;
      const len = Math.hypot(mx, mz) || 1;
      mx /= len;
      mz /= len;
      const want = Math.atan2(mx, mz);
      let turn = want - this.facing;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      this.facing += turn * Math.min(1, step * 12);
      const dist = this.speed * step;
      this.tryMove(mx * dist, mz * dist);
    }
    this.stride += this.speed * step;

    const groundY = this.env.heightAt(this.position.x, this.position.z);
    this.position.y += (groundY - this.position.y) * Math.min(1, step * 14);

    const actor = this.actor;
    actor.root.visible = !this.firstPerson;
    actor.root.position.copy(this.position);
    actor.root.rotation.y = this.firstPerson ? this.yaw : this.facing;
    const moving = this.speed > 0.3;
    actor.applyPose(step, {
      anim: moving ? "walk" : (this.emote ?? "idle"),
      time,
      moveSpeed: moving ? Math.min(1.6, this.speed / WALK_SPEED) : 0,
      lookYaw: moving ? 0 : Math.sin(time * 0.6) * 0.18,
      lookPitch: 0,
      phase: 0.37,
    });
    this.placeCamera(Math.min(1, step * 9));
  }

  dispose() {
    this.exit();
    this.onInteract = null;
  }

  // --- movement ---------------------------------------------------------------------------------------

  private freeSpotNear(x: number, z: number): { x: number; z: number } {
    if (!this.env.blocked(x, z)) return { x, z };
    for (let ring = 1; ring <= 40; ring++) {
      const r = ring * 2.5;
      const steps = 8 + ring * 2;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (!this.env.blocked(px, pz)) return { x: px, z: pz };
      }
    }
    return { x, z };
  }

  private tryMove(dx: number, dz: number) {
    const { x, z } = this.position;
    const probe = (px: number, pz: number, vx: number, vz: number) => {
      const len = Math.hypot(vx, vz) || 1;
      return this.env.blocked(px + (vx / len) * RADIUS, pz + (vz / len) * RADIUS);
    };
    // already inside something (spawned there, or the year changed): let them walk out
    if (this.env.blocked(x, z)) {
      this.position.x = x + dx;
      this.position.z = z + dz;
      return;
    }
    if (!probe(x + dx, z + dz, dx, dz)) {
      this.position.x = x + dx;
      this.position.z = z + dz;
      return;
    }
    // slide along whichever axis is free
    if (dx !== 0 && !probe(x + dx, z, dx, 0)) this.position.x = x + dx;
    else if (dz !== 0 && !probe(x, z + dz, 0, dz)) this.position.z = z + dz;
    else this.speed *= 0.5;
  }

  private placeCamera(alpha: number) {
    const cam = this.env.camera;
    const cp = Math.cos(this.pitch);
    const dirX = Math.sin(this.yaw) * cp;
    const dirY = Math.sin(this.pitch);
    const dirZ = Math.cos(this.yaw) * cp;
    const head = this.position.y + EYE_HEIGHT * this.actor.heightScale;
    if (this.firstPerson) {
      const bob = Math.sin(this.stride * 2.4) * 0.03 * Math.min(1, this.speed / WALK_SPEED);
      cam.position.set(this.position.x, head + bob, this.position.z);
      this.camTarget.set(cam.position.x + dirX, cam.position.y + dirY, cam.position.z + dirZ);
      cam.lookAt(this.camTarget);
      return;
    }
    this.camTarget.set(this.position.x, head + 0.25, this.position.z);
    this.camGoal.set(
      this.camTarget.x - dirX * this.distance,
      this.camTarget.y - dirY * this.distance,
      this.camTarget.z - dirZ * this.distance
    );
    const floor = this.env.heightAt(this.camGoal.x, this.camGoal.z) + 0.5;
    if (this.camGoal.y < floor) this.camGoal.y = floor;
    cam.position.lerp(this.camGoal, alpha);
    cam.lookAt(this.camTarget);
  }

  // --- input ------------------------------------------------------------------------------------------

  private readonly handleKeyDown = (e: KeyboardEvent) => {
    if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "KeyE" || e.code === "Enter") {
      if (!e.repeat) this.onInteract?.();
      e.preventDefault();
      return;
    }
    if (e.code === "KeyV" && !e.repeat) {
      this.toggleFirstPerson();
      return;
    }
    this.keys.add(e.code);
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
  };

  private readonly handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly handleBlur = () => {
    this.keys.clear();
    this.dragging = false;
  };

  private readonly handlePointerDown = (e: PointerEvent) => {
    this.dragging = true;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.env.dom.setPointerCapture?.(e.pointerId);
  };

  private readonly handlePointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.yaw -= dx * 0.0052;
    this.pitch = Math.max(-1.15, Math.min(0.75, this.pitch - dy * 0.0042));
  };

  private readonly handlePointerUp = (e: PointerEvent) => {
    this.dragging = false;
    this.env.dom.releasePointerCapture?.(e.pointerId);
  };

  private readonly handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    const next = this.distance + Math.sign(e.deltaY) * 0.7;
    this.distance = Math.max(0, Math.min(11, next < 1.4 && e.deltaY < 0 ? 0 : Math.max(1.6, next)));
  };

  private readonly handleContextMenu = (e: Event) => e.preventDefault();

  private attach() {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleBlur);
    const dom = this.env.dom;
    dom.addEventListener("pointerdown", this.handlePointerDown);
    dom.addEventListener("pointermove", this.handlePointerMove);
    dom.addEventListener("pointerup", this.handlePointerUp);
    dom.addEventListener("pointercancel", this.handlePointerUp);
    dom.addEventListener("wheel", this.handleWheel, { passive: false });
    dom.addEventListener("contextmenu", this.handleContextMenu);
  }

  private detach() {
    window.removeEventListener("keydown", this.handleKeyDown);
    window.removeEventListener("keyup", this.handleKeyUp);
    window.removeEventListener("blur", this.handleBlur);
    const dom = this.env.dom;
    dom.removeEventListener("pointerdown", this.handlePointerDown);
    dom.removeEventListener("pointermove", this.handlePointerMove);
    dom.removeEventListener("pointerup", this.handlePointerUp);
    dom.removeEventListener("pointercancel", this.handlePointerUp);
    dom.removeEventListener("wheel", this.handleWheel);
    dom.removeEventListener("contextmenu", this.handleContextMenu);
    this.keys.clear();
    this.dragging = false;
  }
}

/** Landmark types whose whole footprint is solid: you walk round them, not through them. */
export const SOLID_SITE_TYPES = new Set([
  "temple",
  "round_temple",
  "church",
  "cathedral",
  "palace",
  "tower",
  "obelisk",
  "column",
  "statue",
  "mausoleum",
  "pyramid",
  "tomb",
  "insula",
  "domus",
  "house",
  "hut",
  "building",
  "warehouse",
  "library",
  "castle",
  "fortress",
  "town_hall",
  "monastery",
  "villa",
  "shrine",
  "altar",
  "fountain",
  "museum",
  "hospital",
  "synagogue",
  "barracks",
  "granary",
  "mill",
]);
