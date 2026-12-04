// Interactive 3D walk-and-talk companion steering & conversation reactions.
// Runs alongside Crowd without mutating deterministic UTC kinematics, using dedicated articulated
// R15 RomanCharacterActors so any resident, notable, or guide can walk beside you, turn to face
// you, gesture while replying, ponder while thinking, and wave when recognizing you.
import * as THREE from 'three'
import type {
  CharacterAnimState,
  RomanCharacterActor,
  RomanCharacterRigFactory,
  RomanRoleId,
} from '@/scene/romanCharacterRig'
import type { CompanionInteractionMode, TalkPersona } from '@/worlds/cities/api/musedClient'

export type CompanionMode = 'walk_with_me' | 'wait_here' | 'follow_their_day'

export type ConversationEmote = 'none' | 'greet' | 'thinking' | 'speaking'

export interface PlayerSpatialState {
  x: number
  y: number
  z: number
  facing: number
  moving: boolean
  running: boolean
}

export interface CompanionTargetSpec {
  key: string
  who: 'resident' | 'guide'
  agentIndex?: number
  notableId?: string
  persona: TalkPersona
  startX: number
  startY: number
  startZ: number
  startHeading: number
  metBefore: boolean
}

export interface CompanionLivePose {
  x: number
  y: number
  z: number
  heading: number
  walking: boolean
  mode: CompanionMode
  interactionMode: CompanionInteractionMode
  distanceToPlayer?: number
  anim: CharacterAnimState
}

const COMPANION_RADIUS = 0.42
const SIDE_ANGLES = [0.58, -0.58, 1.05, -1.05, 1.65, -1.65, 2.35, -2.35, Math.PI]

export function normalizeAngle(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a))
}

export function lerpAngle(current: number, target: number, alpha: number): number {
  return current + normalizeAngle(target - current) * Math.min(1, Math.max(0, alpha))
}

export function findFreeSpotNear(
  x: number,
  z: number,
  blocked?: (px: number, pz: number) => boolean,
  maxRings = 24,
): { x: number; z: number } {
  if (!blocked || !blocked(x, z)) return { x, z }
  for (let ring = 1; ring <= maxRings; ring++) {
    const r = ring * 1.8
    const steps = 10 + ring * 2
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2 + ring * 0.35
      const px = x + Math.cos(a) * r
      const pz = z + Math.sin(a) * r
      if (!blocked(px, pz)) return { x: px, z: pz }
    }
  }
  return { x, z }
}

/** Wall-sliding 2D step that lets companions smoothly skirt buildings, columns, and the Tiber. */
export function tryStepCompanion(
  pos: { x: number; z: number },
  dx: number,
  dz: number,
  blocked?: (px: number, pz: number) => boolean,
): boolean {
  if (!blocked) {
    pos.x += dx
    pos.z += dz
    return true
  }
  const len = Math.hypot(dx, dz)
  if (len < 1e-5) return false
  const probe = (nx: number, nz: number, vx: number, vz: number) => {
    const vl = Math.hypot(vx, vz) || 1
    return blocked(nx + (vx / vl) * COMPANION_RADIUS, nz + (vz / vl) * COMPANION_RADIUS)
  }
  // If already stuck inside a footprint (e.g. emerged from an interior), allow walking out
  if (blocked(pos.x, pos.z)) {
    pos.x += dx
    pos.z += dz
    return true
  }
  if (!probe(pos.x + dx, pos.z + dz, dx, dz)) {
    pos.x += dx
    pos.z += dz
    return true
  }
  // Try ±40 deg sidestep around corners before axis-slide
  for (const ang of [0.68, -0.68]) {
    const ca = Math.cos(ang)
    const sa = Math.sin(ang)
    const rx = dx * ca - dz * sa
    const rz = dx * sa + dz * ca
    if (!probe(pos.x + rx, pos.z + rz, rx, rz)) {
      pos.x += rx
      pos.z += rz
      return true
    }
  }
  if (Math.abs(dx) > 1e-4 && !probe(pos.x + dx, pos.z, dx, 0)) {
    pos.x += dx
    return true
  }
  if (Math.abs(dz) > 1e-4 && !probe(pos.x, pos.z + dz, 0, dz)) {
    pos.z += dz
    return true
  }
  return false
}

export interface WalkAndTalkBodyState {
  x: number
  y: number
  z: number
  heading: number
  speed: number
  idleWanderTimer: number
  wanderGoalX: number | null
  wanderGoalZ: number | null
}

export interface WalkAndTalkStepInput {
  dt: number
  time: number
  phase: number
  mode: 'walk_with_me' | 'wait_here'
  player: PlayerSpatialState | null
  cameraFocus?: { x: number; z: number } | null
  emote: ConversationEmote
  emoteRemaining: number
  baseIdle: CharacterAnimState
  heightAt: (x: number, z: number) => number
  blocked?: (x: number, z: number) => boolean
}

export interface WalkAndTalkStepResult {
  anim: CharacterAnimState
  moveSpeed: number
  lookYaw: number
  walking: boolean
  distanceToPlayer?: number
}

/**
 * Shared physics & expressive animation step used by BOTH CompanionController (residents & guides)
 * and NotableStage (historical figures like Cicero, Caesar, Augustus, Constantine).
 */
export function stepWalkAndTalkBody(
  body: WalkAndTalkBodyState,
  input: WalkAndTalkStepInput,
): WalkAndTalkStepResult {
  const step = Math.min(Math.max(input.dt, 0), 0.05)
  const player = input.player
  let movedDist = 0
  let desiredHeading = body.heading
  let distanceToPlayer: number | undefined

  if (player) {
    distanceToPlayer = Math.hypot(player.x - body.x, player.z - body.z)

    if (input.mode === 'walk_with_me') {
      // Pick an unblocked conversational spot right beside / slightly ahead-side of the player
      const desiredDist = player.moving ? 2.05 : 1.85
      let goalX = player.x + Math.sin(player.facing + SIDE_ANGLES[0]) * desiredDist
      let goalZ = player.z + Math.cos(player.facing + SIDE_ANGLES[0]) * desiredDist
      if (input.blocked) {
        let found = false
        for (const offsetAng of SIDE_ANGLES) {
          const ang = player.facing + offsetAng
          const cx = player.x + Math.sin(ang) * desiredDist
          const cz = player.z + Math.cos(ang) * desiredDist
          if (!input.blocked(cx, cz)) {
            goalX = cx
            goalZ = cz
            found = true
            break
          }
        }
        if (!found) {
          const free = findFreeSpotNear(player.x, player.z, input.blocked, 10)
          goalX = free.x
          goalZ = free.z
        }
      }

      // If the player teleported far across Rome, catch up gracefully near them
      if (distanceToPlayer > 36) {
        const catchup = findFreeSpotNear(goalX, goalZ, input.blocked, 16)
        body.x = catchup.x
        body.z = catchup.z
        body.y = input.heightAt(body.x, body.z)
        body.heading = Math.atan2(player.x - body.x, player.z - body.z)
        body.speed = 0
        body.wanderGoalX = null
        body.wanderGoalZ = null
        distanceToPlayer = Math.hypot(player.x - body.x, player.z - body.z)
      } else {
        const toGoalX = goalX - body.x
        const toGoalZ = goalZ - body.z
        const distToGoal = Math.hypot(toGoalX, toGoalZ)

        // Personal-space courtesy: if player walks right up against them, gently step back
        if (distanceToPlayer < 1.12 && !player.moving) {
          const awayX = body.x - player.x
          const awayZ = body.z - player.z
          const awayLen = Math.hypot(awayX, awayZ) || 1
          const stepSpd = 1.45
          const ux = awayX / awayLen
          const uz = awayZ / awayLen
          const beforeX = body.x
          const beforeZ = body.z
          tryStepCompanion(body, ux * stepSpd * step, uz * stepSpd * step, input.blocked)
          movedDist = Math.hypot(body.x - beforeX, body.z - beforeZ)
          desiredHeading = Math.atan2(player.x - body.x, player.z - body.z)
          body.wanderGoalX = null
          body.wanderGoalZ = null
        } else if (distToGoal > 0.85 || (player.moving && distanceToPlayer > 2.25)) {
          body.wanderGoalX = null
          body.wanderGoalZ = null
          body.idleWanderTimer = 0
          const maxSpd = player.running ? 7.0 : 4.2
          const targetSpd = Math.min(maxSpd, Math.max(1.75, distToGoal * 1.55))
          body.speed += (targetSpd - body.speed) * Math.min(1, step * 8)
          const ux = toGoalX / Math.max(1e-4, distToGoal)
          const uz = toGoalZ / Math.max(1e-4, distToGoal)
          const move = Math.min(distToGoal, body.speed * step)
          const beforeX = body.x
          const beforeZ = body.z
          tryStepCompanion(body, ux * move, uz * move, input.blocked)
          movedDist = Math.hypot(body.x - beforeX, body.z - beforeZ)
          if (movedDist > 0.002) {
            desiredHeading = Math.atan2(body.x - beforeX, body.z - beforeZ)
          }
        } else {
          // Stopped alongside the player: occasional natural relaxed 1-step conversational shift
          body.speed *= Math.max(0, 1 - step * 10)
          body.idleWanderTimer += step
          if (
            input.emote === 'none' &&
            body.idleWanderTimer > 7.5 &&
            body.wanderGoalX === null
          ) {
            const ang = Math.atan2(body.z - player.z, body.x - player.x) + (Math.sin(input.time * 1.3 + input.phase) >= 0 ? 0.52 : -0.52)
            const wx = player.x + Math.cos(ang) * 2.05
            const wz = player.z + Math.sin(ang) * 2.05
            if (!input.blocked || !input.blocked(wx, wz)) {
              body.wanderGoalX = wx
              body.wanderGoalZ = wz
            }
            body.idleWanderTimer = 0
          }
          if (body.wanderGoalX !== null && body.wanderGoalZ !== null) {
            const wdx = body.wanderGoalX - body.x
            const wdz = body.wanderGoalZ - body.z
            const wd = Math.hypot(wdx, wdz)
            if (wd < 0.18) {
              body.wanderGoalX = null
              body.wanderGoalZ = null
            } else {
              const beforeX = body.x
              const beforeZ = body.z
              const m = Math.min(wd, 1.05 * step)
              tryStepCompanion(body, (wdx / wd) * m, (wdz / wd) * m, input.blocked)
              movedDist = Math.hypot(body.x - beforeX, body.z - beforeZ)
              if (movedDist > 0.002) {
                desiredHeading = Math.atan2(body.x - beforeX, body.z - beforeZ)
              } else {
                body.wanderGoalX = null
                body.wanderGoalZ = null
              }
            }
          }
          if (movedDist <= 0.002) {
            desiredHeading = Math.atan2(player.x - body.x, player.z - body.z)
          }
        }
      }
      distanceToPlayer = Math.hypot(player.x - body.x, player.z - body.z)
    } else {
      // 'wait_here': stay near current spot, politely turn to track the player as they walk around
      body.speed *= Math.max(0, 1 - step * 10)
      if (distanceToPlayer < 1.0 && !player.moving) {
        const awayX = body.x - player.x
        const awayZ = body.z - player.z
        const awayLen = Math.hypot(awayX, awayZ) || 1
        const beforeX = body.x
        const beforeZ = body.z
        tryStepCompanion(body, (awayX / awayLen) * 1.2 * step, (awayZ / awayLen) * 1.2 * step, input.blocked)
        movedDist = Math.hypot(body.x - beforeX, body.z - beforeZ)
      }
      desiredHeading = Math.atan2(player.x - body.x, player.z - body.z)
    }
  } else if (input.cameraFocus) {
    // Aerial view pause: face smoothly toward the viewer/plaza
    body.speed *= Math.max(0, 1 - step * 10)
    const dx = input.cameraFocus.x - body.x
    const dz = input.cameraFocus.z - body.z
    if (Math.hypot(dx, dz) > 0.4) {
      desiredHeading = Math.atan2(dx, dz)
    }
  }

  body.heading = lerpAngle(body.heading, desiredHeading, step * 8.5)
  const targetY = input.heightAt(body.x, body.z)
  body.y += (targetY - body.y) * Math.min(1, step * 14)

  const actualSpeed = step > 1e-4 ? movedDist / step : 0
  const walking = actualSpeed > 0.28

  // Look-At IK: glance over at the player even while walking beside them!
  let lookYaw = Math.sin(input.time * 0.55 + input.phase) * 0.16
  if (player) {
    const angleToPlayer = Math.atan2(player.x - body.x, player.z - body.z)
    const rel = normalizeAngle(angleToPlayer - body.heading)
    const clampLimit = walking ? 0.58 : 0.85
    lookYaw = Math.max(-clampLimit, Math.min(clampLimit, rel))
  }

  let anim: CharacterAnimState
  if (walking) {
    anim = 'walk'
  } else if (input.emote === 'greet' && input.emoteRemaining > 0) {
    anim = 'wave'
  } else if (input.emote === 'thinking') {
    anim = 'inspect_tablet'
  } else if (input.emote === 'speaking' && input.emoteRemaining > 0) {
    anim = 'chat'
  } else {
    anim = input.baseIdle
  }

  return {
    anim,
    moveSpeed: walking ? Math.min(1.55, Math.max(0.55, actualSpeed / 2.2)) : 0,
    lookYaw,
    walking,
    distanceToPlayer,
  }
}

export function romanRoleForPersona(persona: TalkPersona): RomanRoleId {
  const occ = `${persona.occupation ?? ''} ${persona.social_class ?? ''}`.toLowerCase()
  const isFemale = persona.sex === 'woman' || persona.sex === 'f'
  if (persona.age !== undefined && persona.age < 14) return 'puella'
  if (isFemale) {
    if (/\b(water|maid|laund|servant|slave|enslaved)\b/.test(occ)) return 'aquaria'
    return 'vilica'
  }
  if (/\b(senator|consul|emperor|patrician|noble|elite|baron|cardinal|pope|magistrate|tribune|orator)\b/.test(occ)) {
    return 'dominus'
  }
  if (/\b(scribe|clerk|architect|doctor|physician|poet|teacher|banker|merchant|shopkeeper|steward|priest|clergy|advocate)\b/.test(occ)) {
    return 'vilicus'
  }
  if (/\b(wine|tavern|vintner|oil|innkeep|osteria|cellar)\b/.test(occ)) return 'cellarius'
  if (/\b(shepherd|pastor|herdsman)\b/.test(occ)) return 'pastor'
  if (/\b(soldier|legion|guard|watch|carter|porter|blacksmith|smith|mason|builder|butcher|tanner)\b/.test(occ)) {
    return 'bubulcus'
  }
  return 'agricola'
}

function hashSeed(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0
  }
  return h
}

export function detectReplyEmote(reply: string): ConversationEmote {
  const trimmed = reply.trim()
  if (/^(salve|ave|welcome back|ah,|good to see you|farewell|vale|goodbye|be well)\b/i.test(trimmed)) {
    return 'greet'
  }
  return 'speaking'
}

/**
 * Owns the dedicated articulated R15 companion actor for the resident or guide you are talking to
 * (notables are animated directly inside NotableStage using the same stepWalkAndTalkBody physics).
 */
export class CompanionController {
  readonly group = new THREE.Group()

  private actor: RomanCharacterActor | null = null
  private active: CompanionTargetSpec | null = null
  private mode: CompanionMode = 'walk_with_me'
  private emote: ConversationEmote = 'none'
  private emoteRemaining = 0
  private body: WalkAndTalkBodyState = {
    x: 0,
    y: 0,
    z: 0,
    heading: 0,
    speed: 0,
    idleWanderTimer: 0,
    wanderGoalX: null,
    wanderGoalZ: null,
  }
  private lastPose: CompanionLivePose | null = null

  constructor(private rig: RomanCharacterRigFactory) {
    this.group.name = 'Rome_Active_Companion'
  }

  get activeSpec(): CompanionTargetSpec | null {
    return this.active
  }

  get currentMode(): CompanionMode {
    return this.mode
  }

  get hiddenCrowdAgentIndex(): number | null {
    if (!this.active || this.active.notableId) return null
    return typeof this.active.agentIndex === 'number' ? this.active.agentIndex : null
  }

  start(spec: CompanionTargetSpec, mode: CompanionMode) {
    const sameTarget = this.active?.key === spec.key
    this.active = spec
    this.mode = mode

    // Notables already have their own R15 actor in NotableStage
    if (spec.notableId) {
      this.clearActor()
      this.emote = spec.metBefore ? 'greet' : 'speaking'
      this.emoteRemaining = spec.metBefore ? 2.4 : 1.4
      return
    }

    if (!sameTarget || !this.actor) {
      this.clearActor()
      const role = romanRoleForPersona(spec.persona)
      const seed = 7000 + (hashSeed(spec.key) % 50000)
      this.actor = this.rig.createActor(role, seed)
      this.group.add(this.actor.root)
      this.body = {
        x: spec.startX,
        y: spec.startY,
        z: spec.startZ,
        heading: spec.startHeading,
        speed: 0,
        idleWanderTimer: 0,
        wanderGoalX: null,
        wanderGoalZ: null,
      }
      this.actor.root.position.set(this.body.x, this.body.y, this.body.z)
      this.actor.root.rotation.y = this.body.heading
    }
    this.emote = spec.metBefore ? 'greet' : 'speaking'
    this.emoteRemaining = spec.metBefore ? 2.4 : 1.6
  }

  setMode(mode: CompanionMode) {
    this.mode = mode
    this.body.wanderGoalX = null
    this.body.wanderGoalZ = null
  }

  setThinking(thinking: boolean) {
    if (thinking) {
      this.emote = 'thinking'
      this.emoteRemaining = 30
    } else if (this.emote === 'thinking') {
      this.emote = 'none'
      this.emoteRemaining = 0
    }
  }

  triggerReplyReaction(replyText: string) {
    const next = detectReplyEmote(replyText)
    this.emote = next
    this.emoteRemaining = next === 'greet' ? 2.6 : 4.8
  }

  triggerGreet() {
    this.emote = 'greet'
    this.emoteRemaining = 2.4
  }

  getEmoteState(): { emote: ConversationEmote; remaining: number } {
    return { emote: this.emote, remaining: this.emoteRemaining }
  }

  /** Reposition companion to a clean unblocked spot beside (x, z) when entering Walk Mode. */
  placeBeside(x: number, z: number, heightAt: (px: number, pz: number) => number, blocked?: (px: number, pz: number) => boolean) {
    const spot = findFreeSpotNear(x, z, blocked, 18)
    this.body.x = spot.x
    this.body.z = spot.z
    this.body.y = heightAt(spot.x, spot.z)
    this.body.speed = 0
    this.body.wanderGoalX = null
    this.body.wanderGoalZ = null
    if (this.actor) {
      this.actor.root.position.set(this.body.x, this.body.y, this.body.z)
    }
  }

  stop() {
    this.active = null
    this.lastPose = null
    this.emote = 'none'
    this.emoteRemaining = 0
    this.clearActor()
  }

  update(opts: {
    dt: number
    time: number
    player: PlayerSpatialState | null
    cameraPos?: THREE.Vector3 | null
    crowdSchedulePose?: { x: number; y: number; z: number; heading: number; walking: boolean; talking: boolean; inside: boolean } | null
    heightAt: (x: number, z: number) => number
    blocked?: (x: number, z: number) => boolean
  }): CompanionLivePose | null {
    const dt = Math.min(Math.max(opts.dt, 0), 0.05)
    if (this.emote !== 'thinking' && this.emoteRemaining > 0) {
      this.emoteRemaining = Math.max(0, this.emoteRemaining - dt)
      if (this.emoteRemaining <= 0) this.emote = 'none'
    }

    if (!this.active || this.active.notableId || !this.actor) {
      return null
    }

    // Mode: follow_their_day — track the resident's live canonical Roman schedule while still reacting to chat!
    if (this.mode === 'follow_their_day' && opts.crowdSchedulePose && !opts.crowdSchedulePose.inside) {
      const sp = opts.crowdSchedulePose
      this.body.x = sp.x
      this.body.y = sp.y
      this.body.z = sp.z
      this.body.heading = sp.heading
      let lookYaw = Math.sin(opts.time * 0.65) * 0.18
      let distanceToPlayer: number | undefined
      if (opts.player) {
        distanceToPlayer = Math.hypot(opts.player.x - sp.x, opts.player.z - sp.z)
        const rel = normalizeAngle(Math.atan2(opts.player.x - sp.x, opts.player.z - sp.z) - sp.heading)
        lookYaw = Math.max(-0.65, Math.min(0.65, rel))
      }
      const anim: CharacterAnimState = sp.walking
        ? 'walk'
        : this.emote === 'greet' && this.emoteRemaining > 0
          ? 'wave'
          : this.emote === 'thinking'
            ? 'inspect_tablet'
            : this.emote === 'speaking' && this.emoteRemaining > 0
              ? 'chat'
              : sp.talking
                ? 'chat'
                : 'idle'

      this.actor.root.visible = true
      this.actor.root.position.set(this.body.x, this.body.y, this.body.z)
      this.actor.root.rotation.y = this.body.heading
      this.actor.applyPose(dt, {
        anim,
        time: opts.time,
        moveSpeed: sp.walking ? 0.85 : 0,
        lookYaw,
        lookPitch: 0,
        phase: 0.42,
      })

      this.lastPose = {
        x: this.body.x,
        y: this.body.y,
        z: this.body.z,
        heading: this.body.heading,
        walking: sp.walking,
        mode: this.mode,
        interactionMode: opts.player ? 'strolling' : 'aerial',
        distanceToPlayer,
        anim,
      }
      return this.lastPose
    }

    // Modes: walk_with_me OR wait_here
    const effMode = this.mode === 'walk_with_me' && opts.player ? 'walk_with_me' : 'wait_here'
    const res = stepWalkAndTalkBody(this.body, {
      dt,
      time: opts.time,
      phase: 0.42,
      mode: effMode,
      player: opts.player,
      cameraFocus: opts.cameraPos ? { x: opts.cameraPos.x, z: opts.cameraPos.z } : null,
      emote: this.emote,
      emoteRemaining: this.emoteRemaining,
      baseIdle: 'chat',
      heightAt: opts.heightAt,
      blocked: opts.blocked,
    })

    this.actor.root.visible = true
    this.actor.root.position.set(this.body.x, this.body.y, this.body.z)
    this.actor.root.rotation.y = this.body.heading
    this.actor.applyPose(dt, {
      anim: res.anim,
      time: opts.time,
      moveSpeed: res.moveSpeed,
      lookYaw: res.lookYaw,
      lookPitch: 0,
      phase: 0.42,
    })

    const interactionMode: CompanionInteractionMode = !opts.player
      ? 'aerial'
      : effMode === 'walk_with_me'
        ? 'walking_together'
        : 'standing_together'

    this.lastPose = {
      x: this.body.x,
      y: this.body.y,
      z: this.body.z,
      heading: this.body.heading,
      walking: res.walking,
      mode: this.mode,
      interactionMode,
      distanceToPlayer: res.distanceToPlayer,
      anim: res.anim,
    }
    return this.lastPose
  }

  snapshot(): CompanionLivePose | null {
    return this.lastPose
  }

  private clearActor() {
    if (this.actor) {
      this.group.remove(this.actor.root)
      this.actor = null
    }
  }

  dispose() {
    this.stop()
    this.group.clear()
  }
}
