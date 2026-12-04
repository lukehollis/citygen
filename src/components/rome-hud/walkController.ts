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
  /**
   * true where the player cannot be set down from the air (defaults to blocked). Stricter than
   * `blocked`, which can only test for a wall at body height once the player has a height.
   */
  spawnBlocked?: (x: number, z: number) => boolean;
}

export interface WalkSnapshot {
  x: number;
  y: number;
  z: number;
  /** compass bearing the camera looks along, degrees (0 north, 90 east) */
  bearing: number;
  /** avatar body facing in radians (Three.js Y rotation, 0 = +Z) */
  facing: number;
  /** camera yaw in radians (0 = +Z) */
  aimYaw: number;
  /** camera pitch in radians */
  aimPitch: number;
  moving: boolean;
  running: boolean;
  airborne: boolean;
  vy: number;
  firstPerson: boolean;
}

export interface WalkCombatCallbacks {
  onPrimaryAttack: () => void;
  onSecondaryChange: (held: boolean) => void;
  onDodge: () => void;
  stepCombat: (ctx: {
    dt: number;
    time: number;
    x: number;
    y: number;
    z: number;
    facing: number;
    aimYaw: number;
    aimPitch: number;
    moving: boolean;
    running: boolean;
    airborne: boolean;
    vy: number;
  }) => {
    anim: CharacterAnimState | null;
    attackProgress: number;
    shieldRaised: boolean;
    speedMult: number;
    arenaClamp?: (pos: { x: number; z: number }) => void;
  };
}

const WALK_SPEED = 3.6;
const RUN_SPEED = 7.4;
const JUMP_SPEED = 6.9;
const JUMP_GRAVITY = 19.5;
const EYE_HEIGHT = 1.38;
/** the street camera's field of view, and how far behind the walker it sits */
const WALK_FOV = 58;
const FOLLOW_DEFAULT = 5.2;
const FOLLOW_NEAR = 1.6;
export const WALK_FOLLOW_FAR = 11;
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
  /** optional world point the player glances toward while standing still (e.g. a talking companion) */
  lookTarget: { x: number; z: number } | null = null;

  private yaw = 0;
  private pitch = -0.22;
  private facing = 0;
  private distance = 5.2;
  private speed = 0;
  private stride = 0;
  private vy = 0;
  private airborne = false;
  private impulseX = 0;
  private impulseZ = 0;
  private emoteRemaining = 0;
  /** seconds left of the glide down from above (0 once the camera has arrived) */
  private settle = 0;
  private keys = new Set<string>();
  private dragging = false;
  private pointerDownButton = -1;
  private pointerDownOrigin = { x: 0, y: 0 };
  private pointerMaxDrag = 0;
  private secondaryPointerHeld = false;
  private secondaryKeyHeld = false;
  private lastPointer = { x: 0, y: 0 };
  private saved: { fov: number; near: number; far: number } | null = null;
  private onInteract: (() => void) | null = null;
  private onFocusChat: (() => void) | null = null;
  private combatCallbacks: WalkCombatCallbacks | null = null;
  private chatOpen = false;
  private readonly camTarget = new THREE.Vector3();
  private readonly camGoal = new THREE.Vector3();

  constructor(
    private env: WalkEnvironment,
    private actor: RomanCharacterActor
  ) {
    this.actor.root.visible = false;
  }

  /** Connect the real-time Roman combat engine (attacks, blocks, dodges, arena bounds & animations). */
  setCombatCallbacks(cbs: WalkCombatCallbacks | null) {
    this.combatCallbacks = cbs;
  }

  /** Apply a horizontal knockback or Dodge Roll impulse (m/s) along the walkable surface. */
  applyImpulse(vx: number, vz: number) {
    this.impulseX += vx;
    this.impulseZ += vz;
  }

  /** Align body facing with camera aim direction (e.g. right when swinging or drawing bow). */
  alignFacingToAim() {
    this.facing = this.yaw;
  }

  /** called when the player presses the interact key (E or Enter when chat is closed) */
  setInteractHandler(handler: (() => void) | null) {
    this.onInteract = handler;
  }

  /** Inform the walker whether a live conversation panel is open so Enter can focus chat cleanly. */
  setChatMode(open: boolean, onFocusChat?: (() => void) | null) {
    this.chatOpen = open;
    this.onFocusChat = onFocusChat ?? null;
  }

  /** Play a brief expressive emote (e.g. wave or chat when sending a message). */
  playTimedEmote(anim: CharacterAnimState, durationSec = 2.4) {
    this.emote = anim;
    this.emoteRemaining = durationSec;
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
      facing: this.firstPerson ? this.yaw : this.facing,
      aimYaw: this.yaw,
      aimPitch: this.pitch,
      moving: this.speed > 0.3,
      running: this.speed > WALK_SPEED + 0.5,
      airborne: this.airborne,
      vy: this.vy,
      firstPerson: this.firstPerson,
    };
  }

  /** how far behind the walker the camera sits: 0 is through their own eyes */
  get cameraDistance() {
    return this.distance;
  }

  setCameraDistance(distance: number) {
    this.distance = Math.max(FOLLOW_NEAR, Math.min(WALK_FOLLOW_FAR, distance));
  }

  /**
   * Put the player down at (x, z), or at the nearest free ground, and take over the camera.
   * With `glide` the camera travels down from wherever it was, so you see where you land, instead
   * of cutting to the street.
   */
  enter(x: number, z: number, lookYaw?: number, glide = false) {
    this.setDown(x, z);
    if (lookYaw !== undefined) this.yaw = lookYaw;
    this.facing = this.yaw;
    this.pitch = this.firstPerson ? -0.04 : -0.22;
    this.speed = 0;
    this.vy = 0;
    this.airborne = false;
    this.impulseX = 0;
    this.impulseZ = 0;
    this.keys.clear();
    const cam = this.env.camera;
    this.saved = { fov: cam.fov, near: cam.near, far: cam.far };
    this.settle = glide ? 0.9 : 0;
    if (!glide) cam.fov = WALK_FOV;
    cam.near = 0.25;
    cam.far = 24000;
    cam.updateProjectionMatrix();
    this.actor.root.visible = !this.firstPerson;
    this.enabled = true;
    this.attach();
    if (!glide) this.placeCamera(1);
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

  teleport(x: number, z: number, lookAt?: { x: number; z: number }) {
    this.setDown(x, z);
    if (lookAt) {
      const ang = Math.atan2(lookAt.x - this.position.x, lookAt.z - this.position.z);
      this.yaw = ang;
      this.facing = ang;
    }
    this.placeCamera(1);
  }

  facePoint(x: number, z: number) {
    const dx = x - this.position.x;
    const dz = z - this.position.z;
    if (Math.hypot(dx, dz) < 0.05) return;
    const ang = Math.atan2(dx, dz);
    this.facing = ang;
    this.yaw = ang;
  }

  private setDown(x: number, z: number) {
    this.grounded = false;
    const spot = this.freeSpotNear(x, z);
    const y = (this.env.spawnHeightAt ?? this.env.heightAt)(spot.x, spot.z);
    this.position.set(spot.x, y, spot.z);
    this.grounded = true;
  }

  /**
   * There is no first-person view any more: the player always sees their walker from behind, so a
   * child always knows who they are and where they stand. Asking for first person lands on foot.
   */
  setFirstPerson(on: boolean) {
    void on;
    this.distance = Math.max(FOLLOW_NEAR, this.distance < FOLLOW_NEAR ? FOLLOW_DEFAULT : this.distance);
    this.pitch = Math.min(this.pitch, -0.22);
    if (this.enabled) this.actor.root.visible = true;
  }

  toggleFirstPerson() {
    this.setFirstPerson(false);
  }

  update(dt: number, time: number) {
    if (!this.enabled) return;
    const step = Math.min(dt, 0.05);
    if (this.emoteRemaining > 0) {
      this.emoteRemaining = Math.max(0, this.emoteRemaining - step);
      if (this.emoteRemaining === 0) this.emote = null;
    }

    const has = (set: Set<string>) => {
      for (const k of set) if (this.keys.has(k)) return true;
      return false;
    };
    if (has(KEYS_TURN_LEFT)) this.yaw += step * 1.9;
    if (has(KEYS_TURN_RIGHT)) this.yaw -= step * 1.9;

    const fwd = (has(KEYS_FORWARD) ? 1 : 0) - (has(KEYS_BACK) ? 1 : 0);
    const side = (has(KEYS_RIGHT) ? 1 : 0) - (has(KEYS_LEFT) ? 1 : 0);
    const running = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");

    // Step combat controller first so armor mobility, block slowdown, and attack poses take effect this frame!
    const combatOut = this.combatCallbacks?.stepCombat({
      dt: step,
      time,
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      facing: this.firstPerson ? this.yaw : this.facing,
      aimYaw: this.yaw,
      aimPitch: this.pitch,
      moving: this.speed > 0.3,
      running,
      airborne: this.airborne,
      vy: this.vy,
    });
    const speedMult = combatOut?.speedMult ?? 1.0;

    const wanted =
      fwd !== 0 || side !== 0 ? (running ? RUN_SPEED : WALK_SPEED) * speedMult : 0;
    this.speed += (wanted - this.speed) * Math.min(1, step * 10);

    if (wanted > 0) {
      this.emote = null;
      this.emoteRemaining = 0;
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

    // Apply dodge dash / knockback impulse along walkable ground
    if (Math.hypot(this.impulseX, this.impulseZ) > 0.05) {
      this.tryMove(this.impulseX * step, this.impulseZ * step);
      const damp = Math.exp(-9.0 * step);
      this.impulseX *= damp;
      this.impulseZ *= damp;
    } else {
      this.impulseX = 0;
      this.impulseZ = 0;
    }

    if (combatOut?.arenaClamp) {
      combatOut.arenaClamp(this.position);
    }

    this.stride += this.speed * step;

    // Minecraft-style jump & gravity with smooth ground snap when landing!
    const groundY = this.env.heightAt(this.position.x, this.position.z);
    if (this.airborne) {
      this.vy -= JUMP_GRAVITY * step;
      this.position.y += this.vy * step;
      if (this.position.y <= groundY) {
        this.position.y = groundY;
        this.vy = 0;
        this.airborne = false;
      }
    } else {
      this.position.y += (groundY - this.position.y) * Math.min(1, step * 14);
    }

    const actor = this.actor;
    actor.root.visible = !this.firstPerson;
    actor.root.position.copy(this.position);
    const bodyRot = this.firstPerson ? this.yaw : this.facing;
    actor.root.rotation.y = bodyRot;
    const moving = this.speed > 0.3;

    let lookYaw = moving ? 0 : Math.sin(time * 0.6) * 0.18;
    if (!moving && this.lookTarget) {
      const ang = Math.atan2(
        this.lookTarget.x - this.position.x,
        this.lookTarget.z - this.position.z
      );
      const rel = Math.atan2(Math.sin(ang - bodyRot), Math.cos(ang - bodyRot));
      lookYaw = Math.max(-0.8, Math.min(0.8, rel));
    }

    const finalAnim: CharacterAnimState =
      combatOut?.anim ?? (moving ? "walk" : (this.emote ?? "idle"));

    actor.applyPose(step, {
      anim: finalAnim,
      time,
      moveSpeed: moving ? Math.min(1.6, this.speed / WALK_SPEED) : 0,
      lookYaw,
      lookPitch: 0,
      phase: 0.37,
      attackProgress: combatOut?.attackProgress,
      shieldRaised: combatOut?.shieldRaised,
    });
    const ease = Math.min(1, step * 9);
    if (this.settle > 0) {
      // arriving from above: the lens widens as the camera comes down
      this.settle = Math.max(0, this.settle - step);
      const cam = this.env.camera;
      cam.fov = this.settle > 0 ? cam.fov + (WALK_FOV - cam.fov) * ease : WALK_FOV;
      cam.updateProjectionMatrix();
    }
    this.placeCamera(ease);
  }

  dispose() {
    this.exit();
    this.onInteract = null;
    this.onFocusChat = null;
    this.combatCallbacks = null;
  }

  // --- movement ---------------------------------------------------------------------------------------

  private freeSpotNear(x: number, z: number): { x: number; z: number } {
    const shut = this.env.spawnBlocked ?? this.env.blocked;
    if (!shut(x, z)) return { x, z };
    for (let ring = 1; ring <= 40; ring++) {
      const r = ring * 2.5;
      const steps = 8 + ring * 2;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const px = x + Math.cos(a) * r;
        const pz = z + Math.sin(a) * r;
        if (!shut(px, pz)) return { x: px, z: pz };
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
      this.camGoal.set(this.position.x, head + bob, this.position.z);
      // arriving from above the camera travels down to the eyes, looking at where they will look
      if (this.settle > 0 && alpha < 1) cam.position.lerp(this.camGoal, alpha);
      else cam.position.copy(this.camGoal);
      this.camTarget.set(
        this.camGoal.x + dirX * 6,
        this.camGoal.y + dirY * 6,
        this.camGoal.z + dirZ * 6
      );
      cam.lookAt(this.camTarget);
      return;
    }
    this.camTarget.set(this.position.x, head + 0.25, this.position.z);
    // Spring-arm camera obstruction pull-in: never let the third-person camera clip inside a solid building wall
    let clearDist = this.distance;
    const horizLen = Math.hypot(dirX, dirZ);
    if (horizLen > 1e-4) {
      const sideX = -dirZ / horizLen;
      const sideZ = dirX / horizLen;
      const stepM = 0.45;
      const padM = 0.55;
      const nearPad = 0.32;
      for (let d = 0.85; d <= this.distance + 0.01; d += stepM) {
        const probeD = Math.min(d, this.distance);
        const px = this.camTarget.x - dirX * probeD;
        const pz = this.camTarget.z - dirZ * probeD;
        if (
          this.env.blocked(px, pz) ||
          this.env.blocked(px + sideX * nearPad, pz + sideZ * nearPad) ||
          this.env.blocked(px - sideX * nearPad, pz - sideZ * nearPad)
        ) {
          clearDist = Math.max(0.75, probeD - padM);
          break;
        }
      }
    }
    this.camGoal.set(
      this.camTarget.x - dirX * clearDist,
      this.camTarget.y - dirY * clearDist,
      this.camTarget.z - dirZ * clearDist
    );
    const floor = this.env.heightAt(this.camGoal.x, this.camGoal.z) + 0.5;
    if (this.camGoal.y < floor) this.camGoal.y = floor;
    const pullAlpha = clearDist < this.distance - 0.1 ? Math.max(alpha, 0.6) : alpha;
    cam.position.lerp(this.camGoal, pullAlpha);
    cam.lookAt(this.camTarget);
  }

  // --- input ------------------------------------------------------------------------------------------

  private readonly handleKeyDown = (e: KeyboardEvent) => {
    if (isTypingTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Enter" && this.chatOpen && this.onFocusChat) {
      if (!e.repeat) this.onFocusChat();
      e.preventDefault();
      return;
    }
    if (e.code === "KeyE" || e.code === "Enter") {
      if (!e.repeat) this.onInteract?.();
      e.preventDefault();
      return;
    }
    if (e.code === "Space" && !e.repeat) {
      e.preventDefault();
      if (!this.airborne) {
        this.airborne = true;
        this.vy = JUMP_SPEED;
      }
      return;
    }
    if (e.code === "KeyX" && !e.repeat) {
      this.alignFacingToAim();
      this.combatCallbacks?.onPrimaryAttack();
      return;
    }
    if (e.code === "KeyB" && !e.repeat) {
      this.secondaryKeyHeld = true;
      this.alignFacingToAim();
      this.combatCallbacks?.onSecondaryChange(true);
      return;
    }
    if (e.code === "KeyR" && !e.repeat) {
      this.combatCallbacks?.onDodge();
      return;
    }
    this.keys.add(e.code);
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
  };

  private readonly handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === "KeyB" && this.secondaryKeyHeld) {
      this.secondaryKeyHeld = false;
      if (!this.secondaryPointerHeld) {
        this.combatCallbacks?.onSecondaryChange(false);
      }
    }
  };

  private readonly handleBlur = () => {
    this.keys.clear();
    this.dragging = false;
    if (this.secondaryPointerHeld || this.secondaryKeyHeld) {
      this.secondaryPointerHeld = false;
      this.secondaryKeyHeld = false;
      this.combatCallbacks?.onSecondaryChange(false);
    }
  };

  private readonly handlePointerDown = (e: PointerEvent) => {
    // Clicking the 3D world while typing in chat returns keyboard control to WASD walking right away.
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLElement && isTypingTarget(activeEl)) {
      activeEl.blur();
    }
    this.dragging = true;
    this.pointerDownButton = e.button;
    this.pointerDownOrigin = { x: e.clientX, y: e.clientY };
    this.pointerMaxDrag = 0;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.env.dom.setPointerCapture?.(e.pointerId);

    // Right-click immediately raises Shield / draws Bow / casts Net / hurls Pilum (and can still orbit!)
    if (e.button === 2) {
      this.secondaryPointerHeld = true;
      this.alignFacingToAim();
      this.combatCallbacks?.onSecondaryChange(true);
    }
  };

  private readonly handlePointerMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastPointer.x;
    const dy = e.clientY - this.lastPointer.y;
    this.lastPointer = { x: e.clientX, y: e.clientY };
    this.pointerMaxDrag = Math.max(
      this.pointerMaxDrag,
      Math.hypot(e.clientX - this.pointerDownOrigin.x, e.clientY - this.pointerDownOrigin.y)
    );
    this.yaw -= dx * 0.0052;
    this.pitch = Math.max(-1.15, Math.min(0.75, this.pitch - dy * 0.0042));
  };

  private readonly handlePointerUp = (e: PointerEvent) => {
    this.dragging = false;
    this.env.dom.releasePointerCapture?.(e.pointerId);
    if (this.pointerDownButton === 0 && this.pointerMaxDrag <= 6) {
      this.alignFacingToAim();
      this.combatCallbacks?.onPrimaryAttack();
    }
    if (this.secondaryPointerHeld && e.button === 2) {
      this.secondaryPointerHeld = false;
      if (!this.secondaryKeyHeld) {
        this.combatCallbacks?.onSecondaryChange(false);
      }
    }
    this.pointerDownButton = -1;
  };

  private readonly handleWheel = (e: WheelEvent) => {
    e.preventDefault();
    // the camera stays behind the walker: zooming in stops at the nearest follow distance
    this.setCameraDistance(this.distance + Math.sign(e.deltaY) * 0.7);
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
