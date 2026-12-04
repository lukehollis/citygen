// Real-time Roblox x Minecraft-inspired Roman combat engine, tactical gladiator/legionary AI,
// physical projectiles (Sagittae arrows, thrown Pila, cast Retiarius nets), painterly Tiny Glade
// gouache VFX, and Colosseum / Ludus Magnus / Street battle orchestration.
// Runs alongside Crowd without mutating deterministic UTC kinematics.
import * as THREE from "three";
import {
  RomanArmoryManager,
  type ProjectileVisualKind,
} from "@/scene/romanArmoryMeshes";
import type {
  CharacterAnimState,
  RomanCharacterActor,
  RomanCharacterRigFactory,
} from "@/scene/romanCharacterRig";
import type { MusedCitySceneController } from "@/worlds/cities/engine";
import {
  COLOSSEUM_WAVES,
  COMBAT_ARCHETYPES,
  computeCombatStats,
  OFFHAND_BY_ID,
  WEAPON_BY_ID,
  type ArenaMatchKind,
  type ArenaRecord,
  type CharacterCombatLoadout,
  type ComputedCombatStats,
  type GearItemId,
  type PlayerEquipmentState,
  type WeaponId,
} from "./combatCatalog";
import {
  findFreeSpotNear,
  lerpAngle,
  normalizeAngle,
  tryStepCompanion,
} from "./companionController";

export interface ArenaBounds {
  kind: "colosseum" | "ludus" | "open";
  label: string;
  cx: number;
  cz: number;
  rot: number;
  rx: number;
  rz: number;
  available: boolean;
}

export interface CombatNpcView {
  id: string;
  name: string;
  latinClass: string;
  title: string;
  team: "enemy" | "ally";
  hp: number;
  maxHp: number;
  x: number;
  y: number;
  z: number;
  defeated: boolean;
  blocking: boolean;
  snared: boolean;
  staggered: boolean;
}

export interface FloatingCombatText {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  tone: "damage" | "crit" | "block" | "parry" | "heal" | "snare" | "callout";
  age: number;
  duration: number;
}

export interface CombatHudSnapshot {
  hp: number;
  maxHp: number;
  stamina: number;
  maxStamina: number;
  /** 0..1 Minecraft-style attack recharge readiness */
  attackCharge: number;
  blocking: boolean;
  bowDraw: number;
  pilumCooldown: number;
  netCooldown: number;
  dodgeCooldown: number;
  inCombat: boolean;
  playerDefeated: boolean;
  /** Active arena / battle state */
  match: {
    active: boolean;
    kind: ArenaMatchKind;
    title: string;
    subtitle: string;
    round: number;
    totalRounds: number;
    enemiesLeft: number;
    alliesLeft: number;
    victory: boolean;
    banner: string | null;
  } | null;
  npcs: CombatNpcView[];
  popups: FloatingCombatText[];
  record: ArenaRecord;
}

export interface CombatRewardEvent {
  coins: number;
  gearDrop?: GearItemId;
  message: string;
}

interface ActiveCombatNpc {
  id: string;
  name: string;
  latinClass: string;
  title: string;
  archetypeId: string;
  team: "enemy" | "ally";
  actor: RomanCharacterActor;
  loadout: CharacterCombatLoadout;
  stats: ComputedCombatStats;
  crowdAgentIndex: number | null;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  heading: number;
  hp: number;
  maxHp: number;
  moveSpeed: number;
  aggressiveness: number;
  blockChance: number;
  rewardCoins: number;
  dropPool: GearItemId[];
  phase: number;
  // Combat timers
  attackTimer: number;
  attackDuration: number;
  attackAnim: CharacterAnimState;
  attackHitApplied: boolean;
  attackCooldown: number;
  comboStep: number;
  blockTimer: number;
  blockRaisedAt: number;
  hurtTimer: number;
  staggerTimer: number;
  snareTimer: number;
  rangedCooldown: number;
  bowDrawTimer: number;
  strafeDir: number;
  strafeTimer: number;
  defeated: boolean;
  defeatTimer: number;
  victoryTimer: number;
  snareRing: THREE.Mesh;
}

interface ActiveProjectile {
  kind: ProjectileVisualKind;
  mesh: THREE.Mesh;
  team: "player" | "ally" | "enemy";
  ownerId: string;
  damage: number;
  shieldBreak: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  stuck: boolean;
  stuckTimer: number;
}

interface SlashRibbonVfx {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  duration: number;
  startRoll: number;
  endRoll: number;
}

interface GouacheParticle {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  duration: number;
  baseScale: number;
  gravity: number;
}

export interface PlayerCombatInput {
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
  equipment: PlayerEquipmentState;
  mainHand: WeaponId | null;
  heightAt: (x: number, z: number) => number;
  blocked: (x: number, z: number) => boolean;
  applyPlayerImpulse: (vx: number, vz: number) => void;
}

export interface PlayerCombatPoseOutput {
  anim: CharacterAnimState | null;
  attackProgress: number;
  shieldRaised: boolean;
  speedMult: number;
  attacking: boolean;
  blocking: boolean;
  bowDraw: number;
}

const GRAVITY = 19.5;
const PLAYER_MAX_HP = 20;
const PLAYER_MAX_STAMINA = 100;

/** Resolves the Colosseum or Ludus Magnus inner arena sand geometry for the active year. */
export function resolveArenaBounds(
  ctrl: MusedCitySceneController | null,
  kind: "colosseum" | "ludus",
  year: number
): ArenaBounds | null {
  if (!ctrl) return null;
  const siteId = kind === "colosseum" ? "a3-colosseum" : "a3-ludus-magnus";
  const site = ctrl.city.sites.find((s) => s.id === siteId);
  if (!site) return null;
  const yr = Math.round(year);
  const available = yr >= site.from && yr < site.to;
  if (kind === "colosseum") {
    const L = Math.max(48, site.L);
    const W = Math.max(38, site.W);
    const rx = L / 2 - 3.6;
    const rz = W / 2 - 3.6;
    const wallDepth = Math.min(3.2, Math.max(1.8, Math.min(rx, rz) * 0.038));
    const caveaSpan = Math.min(rx, rz) * 0.44;
    const arenaRx = Math.max(8, rx - wallDepth - caveaSpan - 2.2);
    const arenaRz = Math.max(6, rz - wallDepth - caveaSpan - 2.2);
    return {
      kind: "colosseum",
      label: "Colosseum Arena",
      cx: site.x,
      cz: site.z,
      rot: site.rot,
      rx: arenaRx,
      rz: arenaRz,
      available,
    };
  }
  // Ludus Magnus inner practice oval
  const padL = Math.max(34, site.L) - 1.6;
  const padW = Math.max(24, site.W) - 1.6;
  const wingD = Math.min(7.8, Math.min(site.L, site.W) * 0.142);
  const courtRx = Math.max(6, (padL - 2.4 - wingD * 2 - 3.6) * 0.43 - 2.2);
  const courtRz = Math.max(4.5, (padW - 2.4 - wingD * 2 - 3.6) * 0.44 - 2.2);
  return {
    kind: "ludus",
    label: "Ludus Magnus Training Oval",
    cx: site.x,
    cz: site.z,
    rot: site.rot,
    rx: courtRx,
    rz: courtRz,
    available,
  };
}

function clampToArenaEllipse(
  pos: { x: number; z: number },
  bounds: ArenaBounds | null
): void {
  if (!bounds || bounds.kind === "open") return;
  const dx = pos.x - bounds.cx;
  const dz = pos.z - bounds.cz;
  const c = Math.cos(-bounds.rot);
  const s = Math.sin(-bounds.rot);
  const u = dx * c - dz * s;
  const v = dx * s + dz * c;
  const norm = Math.hypot(u / Math.max(1, bounds.rx), v / Math.max(1, bounds.rz));
  if (norm <= 1.0) return;
  const cu = u / norm;
  const cv = v / norm;
  const rc = Math.cos(bounds.rot);
  const rs = Math.sin(bounds.rot);
  pos.x = bounds.cx + cu * rc - cv * rs;
  pos.z = bounds.cz + cu * rs + cv * rc;
}

function createSlashArcGeometry(): THREE.BufferGeometry {
  // Curved painterly crescent ribbon for sword/axe/trident swings (zero neon glow!)
  const segs = 14;
  const rInner = 0.62;
  const rOuter = 1.48;
  const arcSpan = Math.PI * 0.78;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = -arcSpan * 0.5 + t * arcSpan;
    const widthCurve = Math.sin(t * Math.PI);
    const rOut = rInner + (rOuter - rInner) * (0.35 + 0.65 * widthCurve);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(sa * rInner, 0, ca * rInner);
    positions.push(sa * rOut, 0.04 * widthCurve, ca * rOut);
    if (i < segs) {
      const k = i * 2;
      indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class RomanCombatSystem {
  readonly group = new THREE.Group();
  readonly armory: RomanArmoryManager;

  private readonly npcs: ActiveCombatNpc[] = [];
  private readonly projectiles: ActiveProjectile[] = [];
  private readonly slashes: SlashRibbonVfx[] = [];
  private readonly particles: GouacheParticle[] = [];
  private readonly popups: FloatingCombatText[] = [];

  private readonly slashGeo: THREE.BufferGeometry;
  private readonly particleGeo: THREE.BufferGeometry;
  private readonly snareRingGeo: THREE.BufferGeometry;

  private nextId = 1;
  private onReward: ((ev: CombatRewardEvent) => void) | null = null;
  private onToast: ((text: string) => void) | null = null;

  // Player combat state
  private hp = PLAYER_MAX_HP;
  private stamina = PLAYER_MAX_STAMINA;
  private playerDefeated = false;
  private playerDefeatTimer = 0;
  private attackTimer = 0;
  private attackDuration = 0.42;
  private attackCooldown = 0;
  private attackCooldownTotal = 0.48;
  private attackAnim: CharacterAnimState = "combat_slash_1";
  private attackHitApplied = false;
  private attackChargeAtSwing = 1;
  private attackCritAtSwing = false;
  private comboStep = 0;
  private comboResetTimer = 0;

  private secondaryHeld = false;
  private blocking = false;
  private blockRaisedAt = -10;
  private bowDraw = 0;
  private pilumCooldown = 0;
  private netCooldown = 0;
  private dodgeCooldown = 0;
  private dodgeIframes = 0;
  private hurtTimer = 0;
  private victoryTimer = 0;
  private lastCombatActionAt = -30;

  // Active match state
  private arenaBounds: ArenaBounds | null = null;
  private matchKind: ArenaMatchKind | null = null;
  private matchTitle = "";
  private matchSubtitle = "";
  private matchRound = 0;
  private matchTotalRounds = 1;
  private matchVictory = false;
  private matchBanner: string | null = null;
  private matchBannerTimer = 0;
  private nextWaveDelay = 0;
  private lastTime = 0;

  private record: ArenaRecord = {
    wins: 0,
    defeats: 0,
    kos: 0,
    bestWave: 0,
    glory: 0,
  };

  constructor(private readonly rig: RomanCharacterRigFactory) {
    this.group.name = "Rome_Combat_System";
    this.armory = new RomanArmoryManager(rig.characterMaterial);
    this.slashGeo = createSlashArcGeometry();
    this.particleGeo = new THREE.OctahedronGeometry(0.08, 0);
    this.snareRingGeo = new THREE.TorusGeometry(0.46, 0.025, 6, 16);
  }

  setCallbacks(cbs: {
    onReward?: (ev: CombatRewardEvent) => void;
    onToast?: (text: string) => void;
  }): void {
    this.onReward = cbs.onReward ?? null;
    this.onToast = cbs.onToast ?? null;
  }

  /** Set of crowd agent indices currently stepped up as dedicated R15 fighters (so crowd hides their duplicate). */
  getHiddenCrowdAgentIndices(): number[] {
    const out: number[] = [];
    for (const n of this.npcs) {
      if (n.crowdAgentIndex !== null) out.push(n.crowdAgentIndex);
    }
    return out;
  }

  getActiveArenaBounds(): ArenaBounds | null {
    return this.arenaBounds;
  }

  getActiveNpcCount(): number {
    let alive = 0;
    for (const n of this.npcs) if (!n.defeated) alive++;
    return alive;
  }

  getPlayerHp(): number {
    return this.hp;
  }

  getRecord(): ArenaRecord {
    return { ...this.record };
  }

  /** Eat bread / provisions from the satchel to restore Minecraft-style hearts. */
  healPlayer(amount: number, label = "Restored"): boolean {
    if (this.playerDefeated) return false;
    if (this.hp >= PLAYER_MAX_HP) return false;
    const before = this.hp;
    this.hp = Math.min(PLAYER_MAX_HP, this.hp + amount);
    const gained = Math.round((this.hp - before) * 10) / 10;
    this.stamina = Math.min(PLAYER_MAX_STAMINA, this.stamina + 35);
    this.onToast?.(`${label} (+${gained} HP)`);
    return true;
  }

  /** Celebratory warm gold gouache burst when the player discovers a weapon or armor cache. */
  spawnDiscoveryBurst(x: number, y: number, z: number, label?: string): void {
    this.spawnGouacheBurst(x, y + 0.9, z, "#f0c869", 14, 4.2);
    if (label) {
      this.pushPopup(x, y + 1.9, z, label, "parry", 2.2);
    }
  }

  /** Clear all active combat NPCs, projectiles, and arena match cleanly. */
  clearBattle(): void {
    for (const n of this.npcs) {
      this.group.remove(n.actor.root);
      this.group.remove(n.snareRing);
      (n.snareRing.material as THREE.Material).dispose();
    }
    this.npcs.length = 0;
    for (const p of this.projectiles) {
      this.group.remove(p.mesh);
    }
    this.projectiles.length = 0;
    this.arenaBounds = null;
    this.matchKind = null;
    this.matchTitle = "";
    this.matchSubtitle = "";
    this.matchVictory = false;
    this.matchBanner = null;
    this.nextWaveDelay = 0;
    this.playerDefeated = false;
    this.hp = PLAYER_MAX_HP;
    this.stamina = PLAYER_MAX_STAMINA;
  }

  /** Spawn a single R15 gladiator, legionary, or challenged citizen into the live world. */
  spawnFighter(opts: {
    archetypeId: string;
    team: "enemy" | "ally";
    x: number;
    z: number;
    heading: number;
    heightAt: (x: number, z: number) => number;
    blocked?: (x: number, z: number) => boolean;
    customName?: string;
    customTitle?: string;
    crowdAgentIndex?: number | null;
    silentCallout?: boolean;
  }): CombatNpcView {
    const arch = COMBAT_ARCHETYPES[opts.archetypeId] ?? COMBAT_ARCHETYPES.murmillo;
    const spot = findFreeSpotNear(opts.x, opts.z, opts.blocked, 14);
    clampToArenaEllipse(spot, this.arenaBounds);
    const y = opts.heightAt(spot.x, spot.z);

    const id = `fighter_${this.nextId++}`;
    const seed = 7100 + this.nextId * 97;
    const actor = this.rig.createActor(arch.baseRole, seed);
    this.armory.equipActor(actor, arch.loadout);
    actor.root.position.set(spot.x, y, spot.z);
    actor.root.rotation.y = opts.heading;
    this.group.add(actor.root);

    const snareMat = new THREE.MeshBasicMaterial({
      color: "#c9b07e",
      transparent: true,
      opacity: 0.82,
    });
    const snareRing = new THREE.Mesh(this.snareRingGeo, snareMat);
    snareRing.rotation.x = Math.PI * 0.5;
    snareRing.visible = false;
    this.group.add(snareRing);

    const stats = computeCombatStats(arch.loadout, arch.loadout.mainHand);
    const npc: ActiveCombatNpc = {
      id,
      name: opts.customName ?? arch.name,
      latinClass: arch.latinClass,
      title: opts.customTitle ?? arch.title,
      archetypeId: arch.id,
      team: opts.team,
      actor,
      loadout: { ...arch.loadout },
      stats,
      crowdAgentIndex: opts.crowdAgentIndex ?? null,
      x: spot.x,
      y,
      z: spot.z,
      vx: 0,
      vz: 0,
      heading: opts.heading,
      hp: arch.maxHp,
      maxHp: arch.maxHp,
      moveSpeed: arch.moveSpeed * stats.speedMult,
      aggressiveness: arch.aggressiveness,
      blockChance: arch.blockChance,
      rewardCoins: arch.rewardCoins,
      dropPool: [...arch.dropPool],
      phase: (this.nextId * 1.37) % (Math.PI * 2),
      attackTimer: 0,
      attackDuration: 0.48,
      attackAnim: "combat_slash_1",
      attackHitApplied: false,
      attackCooldown: 0.65 + (this.nextId % 4) * 0.16,
      comboStep: 0,
      blockTimer: 0,
      blockRaisedAt: -10,
      hurtTimer: 0,
      staggerTimer: 0,
      snareTimer: 0,
      rangedCooldown: 1.4,
      bowDrawTimer: 0,
      strafeDir: this.nextId % 2 === 0 ? 1 : -1,
      strafeTimer: 1.4,
      defeated: false,
      defeatTimer: 0,
      victoryTimer: 0,
      snareRing,
    };

    this.npcs.push(npc);
    if (!opts.silentCallout) {
      this.pushPopup(spot.x, y + 2.0, spot.z, arch.callout, "callout", 2.2);
    }
    this.spawnGouacheBurst(spot.x, y + 0.35, spot.z, "#d9bc8c", 6, 2.2);
    return this.toNpcView(npc);
  }

  /**
   * Launch a Colosseum Duel, 5-Wave Munera Tournament, 4v4 Catervarii Skirmish,
   * Ludus Magnus Spar, or Open Street Battle!
   */
  startBattle(opts: {
    kind: ArenaMatchKind;
    opponentArchetype?: string;
    playerPos: { x: number; z: number };
    bounds: ArenaBounds | null;
    heightAt: (x: number, z: number) => number;
    blocked?: (x: number, z: number) => boolean;
  }): void {
    this.clearBattle();
    this.arenaBounds = opts.bounds;
    this.matchKind = opts.kind;
    this.hp = PLAYER_MAX_HP;
    this.stamina = PLAYER_MAX_STAMINA;
    this.playerDefeated = false;
    this.lastCombatActionAt = this.lastTime;

    const cx = opts.bounds && opts.bounds.kind !== "open" ? opts.bounds.cx : opts.playerPos.x;
    const cz = opts.bounds && opts.bounds.kind !== "open" ? opts.bounds.cz : opts.playerPos.z;
    const spawnR = opts.kind === "ludus" ? 6.5 : opts.kind === "street" ? 8.5 : 12.5;

    if (opts.kind === "waves") {
      this.matchTotalRounds = COLOSSEUM_WAVES.length;
      this.startColosseumWave(1, cx, cz, opts.heightAt, opts.blocked);
      return;
    }

    if (opts.kind === "duel") {
      const archId = opts.opponentArchetype ?? "murmillo";
      const arch = COMBAT_ARCHETYPES[archId] ?? COMBAT_ARCHETYPES.murmillo;
      this.matchRound = 1;
      this.matchTotalRounds = 1;
      this.matchTitle = `Colosseum Duel · ${arch.latinClass}`;
      this.matchSubtitle = `1v1 against ${arch.name}`;
      this.setBanner(`DUEL: ${arch.name.toUpperCase()}`, 3.4);
      const ex = cx + Math.sin(0) * spawnR;
      const ez = cz + Math.cos(0) * spawnR;
      this.spawnFighter({
        archetypeId: arch.id,
        team: "enemy",
        x: ex,
        z: ez,
        heading: Math.atan2(opts.playerPos.x - ex, opts.playerPos.z - ez),
        heightAt: opts.heightAt,
        blocked: opts.blocked,
      });
      return;
    }

    if (opts.kind === "skirmish") {
      // 4v4 Catervarii Grand Melee: Player + 3 allied Roman fighters vs 4 rival arena warriors!
      this.matchRound = 1;
      this.matchTotalRounds = 1;
      this.matchTitle = "Catervarii — Grand Team Battle";
      this.matchSubtitle = "4v4 melee with Roman allies on the arena sand";
      this.setBanner("CATERVARII! 4 VS 4 BATTLE", 3.6);
      const enemies = ["murmillo", "thraex", "retiarius", "dolabra_breaker"];
      const allies = ["legionary", "hoplomachus", "sagittarius"];
      enemies.forEach((archId, i) => {
        const ang = -0.65 + (i / (enemies.length - 1)) * 1.3;
        const ex = cx + Math.sin(ang) * (spawnR + 2.5);
        const ez = cz + Math.cos(ang) * (spawnR + 2.5);
        this.spawnFighter({
          archetypeId: archId,
          team: "enemy",
          x: ex,
          z: ez,
          heading: Math.atan2(cx - ex, cz - ez),
          heightAt: opts.heightAt,
          blocked: opts.blocked,
          silentCallout: i !== 0,
        });
      });
      allies.forEach((archId, i) => {
        const ang = Math.PI - 0.55 + (i / Math.max(1, allies.length - 1)) * 1.1;
        const ax = cx + Math.sin(ang) * (spawnR * 0.65);
        const az = cz + Math.cos(ang) * (spawnR * 0.65);
        this.spawnFighter({
          archetypeId: archId,
          team: "ally",
          x: ax,
          z: az,
          heading: Math.atan2(cx - ax, cz - az),
          heightAt: opts.heightAt,
          blocked: opts.blocked,
          silentCallout: true,
        });
      });
      return;
    }

    if (opts.kind === "ludus") {
      this.matchRound = 1;
      this.matchTotalRounds = 1;
      this.matchTitle = "Ludus Magnus Training Spar";
      this.matchSubtitle = "Spar with barracks trainees inside Domitian's gladiator school";
      this.setBanner("LUDUS MAGNUS SPAR", 3.2);
      const foes = ["tiro", "hoplomachus"];
      foes.forEach((archId, i) => {
        const ang = -0.4 + i * 0.8;
        const ex = cx + Math.sin(ang) * spawnR;
        const ez = cz + Math.cos(ang) * spawnR;
        this.spawnFighter({
          archetypeId: archId,
          team: "enemy",
          x: ex,
          z: ez,
          heading: Math.atan2(opts.playerPos.x - ex, opts.playerPos.z - ez),
          heightAt: opts.heightAt,
          blocked: opts.blocked,
          silentCallout: i !== 0,
        });
      });
      return;
    }

    // Open-city street skirmish right where the player stands!
    this.matchRound = 1;
    this.matchTotalRounds = 1;
    this.matchTitle = "Street Skirmish";
    this.matchSubtitle = "Defend yourself in the streets of Rome";
    this.setBanner("STREET SKIRMISH!", 3.0);
    const streetFoes = opts.opponentArchetype
      ? [opts.opponentArchetype]
      : ["thraex", "legionary"];
    streetFoes.forEach((archId, i) => {
      const ang = (i - (streetFoes.length - 1) * 0.5) * 0.7;
      const ex = opts.playerPos.x + Math.sin(ang) * 7.5;
      const ez = opts.playerPos.z + Math.cos(ang) * 7.5;
      this.spawnFighter({
        archetypeId: archId,
        team: "enemy",
        x: ex,
        z: ez,
        heading: Math.atan2(opts.playerPos.x - ex, opts.playerPos.z - ez),
        heightAt: opts.heightAt,
        blocked: opts.blocked,
        silentCallout: i !== 0,
      });
    });
  }

  /** Challenge any nearby citizen/guard on the streets of Rome to an immediate 1v1 spar! */
  challengeStreetCitizen(opts: {
    name: string;
    occupation: string;
    agentIndex?: number | null;
    x: number;
    z: number;
    playerPos: { x: number; z: number };
    heightAt: (x: number, z: number) => number;
    blocked?: (x: number, z: number) => boolean;
  }): CombatNpcView {
    const occ = opts.occupation.toLowerCase();
    const archId = /soldier|legion|guard|praetorian|cohort|vigil|centurion/.test(occ)
      ? "legionary"
      : /gladiator|lanista|arena/.test(occ)
        ? "murmillo"
        : /smith|butcher|mason|porter|builder|carter/.test(occ)
          ? "dolabra_breaker"
          : "tiro";

    if (!this.matchKind) {
      this.matchKind = "street";
      this.matchRound = 1;
      this.matchTotalRounds = 1;
      this.matchTitle = `Street Duel · ${opts.name}`;
      this.matchSubtitle = opts.occupation;
      this.matchVictory = false;
      this.setBanner(`CHALLENGE: ${opts.name.toUpperCase()}`, 2.8);
    }
    this.lastCombatActionAt = this.lastTime;
    return this.spawnFighter({
      archetypeId: archId,
      team: "enemy",
      x: opts.x,
      z: opts.z,
      heading: Math.atan2(opts.playerPos.x - opts.x, opts.playerPos.z - opts.z),
      heightAt: opts.heightAt,
      blocked: opts.blocked,
      customName: opts.name,
      customTitle: opts.occupation,
      crowdAgentIndex: opts.agentIndex ?? null,
    });
  }

  private startColosseumWave(
    round: number,
    cx: number,
    cz: number,
    heightAt: (x: number, z: number) => number,
    blocked?: (x: number, z: number) => boolean
  ): void {
    const wave = COLOSSEUM_WAVES[round - 1];
    if (!wave) return;
    // Remove defeated fighters from previous wave
    for (let i = this.npcs.length - 1; i >= 0; i--) {
      if (this.npcs[i].defeated) {
        this.group.remove(this.npcs[i].actor.root);
        this.group.remove(this.npcs[i].snareRing);
        (this.npcs[i].snareRing.material as THREE.Material).dispose();
        this.npcs.splice(i, 1);
      }
    }
    this.matchRound = round;
    this.matchTitle = `${wave.latin} · ${wave.title}`;
    this.matchSubtitle = wave.announcer;
    this.matchVictory = false;
    this.setBanner(`${wave.latin.toUpperCase()} — ${wave.title.toUpperCase()}`, 4.0);
    // Recover partial vitality between Colosseum rounds so players can push deep!
    this.hp = Math.min(PLAYER_MAX_HP, this.hp + 8);
    this.stamina = PLAYER_MAX_STAMINA;

    const r = 13.5;
    wave.enemies.forEach((archId, i) => {
      const spread = wave.enemies.length === 1 ? 0 : -0.65 + (i / (wave.enemies.length - 1)) * 1.3;
      const ex = cx + Math.sin(spread) * r;
      const ez = cz + Math.cos(spread) * r;
      this.spawnFighter({
        archetypeId: archId,
        team: "enemy",
        x: ex,
        z: ez,
        heading: Math.atan2(cx - ex, cz - ez),
        heightAt,
        blocked,
        silentCallout: i !== 0,
      });
    });

    if (wave.allies) {
      wave.allies.forEach((archId, i) => {
        const ang = Math.PI + (i - (wave.allies!.length - 1) * 0.5) * 0.7;
        const ax = cx + Math.sin(ang) * 8.0;
        const az = cz + Math.cos(ang) * 8.0;
        this.spawnFighter({
          archetypeId: archId,
          team: "ally",
          x: ax,
          z: az,
          heading: Math.atan2(cx - ax, cz - az),
          heightAt,
          blocked,
          silentCallout: true,
        });
      });
    }
  }

  // ============================================================================
  // PLAYER INPUT ACTIONS (LEFT-CLICK ATTACK, RIGHT-CLICK BLOCK/BOW/PILUM/NET, R DODGE)
  // ============================================================================

  triggerPrimaryAttack(input: {
    weaponId: WeaponId | null;
    airborne: boolean;
    vy: number;
    x: number;
    y: number;
    z: number;
    facing: number;
  }): boolean {
    if (this.playerDefeated) return false;
    if (this.attackTimer > this.attackDuration * 0.35) return false;

    const weapon = input.weaponId ? WEAPON_BY_ID[input.weaponId] : null;
    const cdTotal = weapon?.cooldown ?? 0.36;
    const charge =
      this.attackCooldownTotal > 0
        ? Math.max(0, Math.min(1, 1 - this.attackCooldown / this.attackCooldownTotal))
        : 1;

    // Minecraft critical strike: airborne & falling with >= 70% weapon charge!
    const isJumpCrit = input.airborne && input.vy < -0.4 && charge >= 0.7;
    this.attackChargeAtSwing = charge;
    this.attackCritAtSwing = isJumpCrit;
    this.attackCooldownTotal = cdTotal;
    this.attackCooldown = cdTotal;
    this.attackDuration = Math.max(0.28, Math.min(0.56, cdTotal * 0.84));
    this.attackTimer = this.attackDuration;
    this.attackHitApplied = false;
    this.blocking = false;
    this.bowDraw = 0;
    this.lastCombatActionAt = this.lastTime;

    // Choose crisp Roblox/Minecraft weapon-specific swing animation!
    if (isJumpCrit || weapon?.kind === "axe") {
      this.attackAnim = "combat_heavy";
    } else if (weapon?.kind === "spear" || weapon?.kind === "javelin" || weapon?.kind === "trident") {
      this.attackAnim = this.comboStep % 2 === 0 ? "combat_thrust" : "combat_slash_1";
    } else {
      const cycle: CharacterAnimState[] = ["combat_slash_1", "combat_slash_2", "combat_thrust"];
      this.attackAnim = cycle[this.comboStep % cycle.length];
    }
    this.comboStep = (this.comboStep + 1) % 3;
    this.comboResetTimer = 1.25;

    // Paint a warm Tiny Glade gouache slash crescent when wielding a weapon (subtle puff when unarmed)
    if (weapon) {
      this.spawnSlashArc(
        input.x,
        input.y + 1.05,
        input.z,
        input.facing,
        weapon.slashColor,
        this.attackAnim === "combat_slash_2" ? -1 : 1,
        this.attackAnim === "combat_heavy"
      );
    } else {
      this.spawnGouacheBurst(
        input.x + Math.sin(input.facing) * 0.75,
        input.y + 1.05,
        input.z + Math.cos(input.facing) * 0.75,
        "#e6d7ba",
        4,
        2.1
      );
    }
    return true;
  }

  setSecondaryAction(
    held: boolean,
    ctx: {
      weaponId: WeaponId | null;
      offHandId: PlayerEquipmentState["offHand"];
      x: number;
      y: number;
      z: number;
      aimYaw: number;
      aimPitch: number;
    }
  ): void {
    if (this.playerDefeated) {
      this.secondaryHeld = false;
      this.blocking = false;
      this.bowDraw = 0;
      return;
    }
    const weapon = ctx.weaponId ? WEAPON_BY_ID[ctx.weaponId] : null;
    const offHand = ctx.offHandId ? OFFHAND_BY_ID[ctx.offHandId] : null;

    if (held && !this.secondaryHeld) {
      this.secondaryHeld = true;
      this.lastCombatActionAt = this.lastTime;
      if (weapon?.rangedMode === "bow") {
        this.bowDraw = 0.08;
        this.blocking = false;
      } else if (weapon?.rangedMode === "javelin") {
        if (this.pilumCooldown <= 0) {
          this.fireProjectile({
            kind: "pilum",
            team: "player",
            ownerId: "player",
            damage: weapon.rangedDamage ?? 9.5,
            shieldBreak: weapon.shieldBreak,
            x: ctx.x,
            y: ctx.y + 1.38,
            z: ctx.z,
            yaw: ctx.aimYaw,
            pitch: ctx.aimPitch + 0.08,
            speed: 24,
          });
          this.pilumCooldown = 1.6;
          this.attackAnim = "combat_heavy";
          this.attackDuration = 0.36;
          this.attackTimer = 0.36;
          this.attackHitApplied = true;
        }
      } else if (offHand?.isNet) {
        if (this.netCooldown <= 0) {
          this.fireProjectile({
            kind: "net",
            team: "player",
            ownerId: "player",
            damage: 1.5,
            shieldBreak: 1.0,
            x: ctx.x,
            y: ctx.y + 1.25,
            z: ctx.z,
            yaw: ctx.aimYaw,
            pitch: ctx.aimPitch + 0.14,
            speed: 14.5,
          });
          this.netCooldown = 3.2;
          this.onToast?.("Cast Retiarius Net!");
        }
      } else if (offHand && !offHand.isNet) {
        this.blocking = true;
        this.blockRaisedAt = this.lastTime;
      }
    } else if (!held && this.secondaryHeld) {
      this.secondaryHeld = false;
      if (weapon?.rangedMode === "bow" && this.bowDraw >= 0.22) {
        const power = Math.min(1, this.bowDraw);
        this.fireProjectile({
          kind: "arrow",
          team: "player",
          ownerId: "player",
          damage: (weapon.rangedDamage ?? 9.0) * (0.4 + 0.6 * power),
          shieldBreak: weapon.shieldBreak,
          x: ctx.x,
          y: ctx.y + 1.34,
          z: ctx.z,
          yaw: ctx.aimYaw,
          pitch: ctx.aimPitch + 0.05,
          speed: 18 + power * 20,
        });
      }
      this.bowDraw = 0;
      this.blocking = false;
    }
  }

  /** Roblox-style Dodge Dash / Shield Bash (`R` key). */
  triggerDodgeOrBash(ctx: {
    x: number;
    y: number;
    z: number;
    facing: number;
    offHandId: PlayerEquipmentState["offHand"];
    applyPlayerImpulse: (vx: number, vz: number) => void;
  }): boolean {
    if (this.playerDefeated || this.dodgeCooldown > 0 || this.stamina < 24) return false;
    this.stamina = Math.max(0, this.stamina - 26);
    this.dodgeCooldown = 0.95;
    this.dodgeIframes = 0.34;
    this.lastCombatActionAt = this.lastTime;

    const fx = Math.sin(ctx.facing);
    const fz = Math.cos(ctx.facing);
    ctx.applyPlayerImpulse(fx * 11.5, fz * 11.5);
    this.spawnGouacheBurst(ctx.x, ctx.y + 0.18, ctx.z, "#d9be92", 7, 2.8);

    // If holding a shield and an enemy is directly in front, trigger a Shield Bash stagger!
    const off = ctx.offHandId ? OFFHAND_BY_ID[ctx.offHandId] : null;
    if (off && !off.isNet) {
      for (const npc of this.npcs) {
        if (npc.defeated || npc.team !== "enemy") continue;
        const dx = npc.x - ctx.x;
        const dz = npc.z - ctx.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 2.65) continue;
        const dot = (dx * fx + dz * fz) / Math.max(0.01, dist);
        if (dot > 0.35) {
          npc.staggerTimer = Math.max(npc.staggerTimer, 1.15);
          npc.blockTimer = 0;
          npc.vx += fx * 7.5;
          npc.vz += fz * 7.5;
          this.pushPopup(npc.x, npc.y + 2.0, npc.z, "SHIELD BASH!", "parry", 1.1);
          this.spawnGouacheBurst(npc.x, npc.y + 1.1, npc.z, "#e8c46a", 8, 3.8);
        }
      }
    }
    return true;
  }

  // ============================================================================
  // MAIN FRAME UPDATE: PLAYER COMBAT + AI GLADIATORS + PROJECTILES + GOUACHE VFX
  // ============================================================================

  update(input: PlayerCombatInput): PlayerCombatPoseOutput {
    const dt = Math.min(0.05, Math.max(0, input.dt));
    this.lastTime = input.time;

    const playerStats = computeCombatStats(input.equipment, input.mainHand);
    const playerWeapon = input.mainHand ? WEAPON_BY_ID[input.mainHand] : null;

    // Tick player timers
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.pilumCooldown > 0) this.pilumCooldown = Math.max(0, this.pilumCooldown - dt);
    if (this.netCooldown > 0) this.netCooldown = Math.max(0, this.netCooldown - dt);
    if (this.dodgeCooldown > 0) this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (this.dodgeIframes > 0) this.dodgeIframes = Math.max(0, this.dodgeIframes - dt);
    if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    if (this.victoryTimer > 0) this.victoryTimer = Math.max(0, this.victoryTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboStep = 0;
    }
    if (this.matchBannerTimer > 0) {
      this.matchBannerTimer -= dt;
      if (this.matchBannerTimer <= 0) this.matchBanner = null;
    }

    // Smooth stamina regen (slower while blocking)
    const staminaRate = this.blocking ? 8 : 24;
    this.stamina = Math.min(PLAYER_MAX_STAMINA, this.stamina + staminaRate * dt);

    // Passive out-of-combat gentle health regeneration (Minecraft full-belly style!)
    const activeEnemies = this.npcs.filter((n) => !n.defeated && n.team === "enemy").length;
    if (!this.playerDefeated && activeEnemies === 0 && this.hp < PLAYER_MAX_HP) {
      this.hp = Math.min(PLAYER_MAX_HP, this.hp + 1.4 * dt);
    }

    // Handle bow charge while holding Right-Click with Arcus
    if (this.secondaryHeld && playerWeapon?.rangedMode === "bow" && !this.playerDefeated) {
      this.bowDraw = Math.min(1, this.bowDraw + dt / 0.62);
    } else if (!this.secondaryHeld) {
      this.bowDraw = 0;
    }

    // Player defeat graceful recovery timer
    if (this.playerDefeated) {
      this.playerDefeatTimer -= dt;
      if (this.playerDefeatTimer <= 0) {
        this.playerDefeated = false;
        this.hp = PLAYER_MAX_HP;
        this.stamina = PLAYER_MAX_STAMINA;
        this.onToast?.("You rise from the arena sand, ready to fight again!");
      }
    }

    // Advance player swing & apply melee hit right at peak swing arc (progress >= 0.34)!
    let attackProgress = 0;
    if (this.attackTimer > 0) {
      this.attackTimer = Math.max(0, this.attackTimer - dt);
      attackProgress = 1 - this.attackTimer / Math.max(0.01, this.attackDuration);
      if (!this.attackHitApplied && attackProgress >= 0.34) {
        this.attackHitApplied = true;
        this.resolvePlayerMeleeHit(input, playerWeapon, playerStats);
      }
    }

    // Update all combat NPCs (AI tactics, movement, melee/ranged strikes, ground snapping!)
    this.updateNpcs(dt, input, playerStats);

    // Update physical projectiles (arrows, pila, cast nets)
    this.updateProjectiles(dt, input, playerStats);

    // Update painterly gouache VFX & floating combat numbers
    this.updateVfx(dt);

    // Check Colosseum wave progression / match completion
    this.checkMatchProgression(dt, input);

    // Choose final expressive R15 pose for the player!
    const inCombat = activeEnemies > 0 || input.time - this.lastCombatActionAt < 5.5;
    let anim: CharacterAnimState | null = null;
    if (this.playerDefeated) {
      anim = "combat_defeat";
    } else if (this.hurtTimer > 0) {
      anim = "combat_hurt";
      attackProgress = 1 - this.hurtTimer / 0.28;
    } else if (this.attackTimer > 0) {
      anim = this.attackAnim;
    } else if (this.bowDraw > 0.05) {
      anim = "combat_bow";
      attackProgress = this.bowDraw;
    } else if (this.blocking) {
      anim = input.moving ? "combat_walk" : "combat_block";
    } else if (this.victoryTimer > 0) {
      anim = "combat_victory";
    } else if (inCombat && (input.mainHand || input.equipment.offHand)) {
      anim = input.moving ? "combat_walk" : "combat_idle";
    }

    const moveFactor =
      (this.blocking ? 0.58 : this.bowDraw > 0.1 ? 0.52 : 1.0) * playerStats.speedMult;

    return {
      anim,
      attackProgress,
      shieldRaised: this.blocking,
      speedMult: moveFactor,
      attacking: this.attackTimer > 0,
      blocking: this.blocking,
      bowDraw: this.bowDraw,
    };
  }

  private resolvePlayerMeleeHit(
    input: PlayerCombatInput,
    weapon: (typeof WEAPON_BY_ID)[WeaponId] | null,
    stats: ComputedCombatStats
  ): void {
    const reach = stats.attackReach;
    const halfArc = weapon?.arcRad ?? 0.85;
    const baseDmg = stats.attackDamage * (0.38 + 0.62 * this.attackChargeAtSwing * this.attackChargeAtSwing);
    const critMult = this.attackCritAtSwing ? 1.5 : 1.0;
    const knock = weapon?.knockback ?? 3.5;
    const shieldBreak = weapon?.shieldBreak ?? 0.15;
    const fx = Math.sin(input.facing);
    const fz = Math.cos(input.facing);

    for (const npc of this.npcs) {
      if (npc.defeated || npc.team !== "enemy") continue;
      const dx = npc.x - input.x;
      const dz = npc.z - input.z;
      const dist = Math.hypot(dx, dz);
      if (dist > reach + 0.45) continue;
      const dot = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1;
      if (Math.acos(Math.max(-1, Math.min(1, dot))) > halfArc) continue;

      this.damageNpc(npc, {
        rawDamage: baseDmg * critMult,
        isCrit: this.attackCritAtSwing,
        shieldBreak,
        knockX: (dx / Math.max(0.1, dist)) * knock,
        knockZ: (dz / Math.max(0.1, dist)) * knock,
        attackerX: input.x,
        attackerZ: input.z,
        byPlayer: true,
      });
    }
  }

  private damageNpc(
    npc: ActiveCombatNpc,
    hit: {
      rawDamage: number;
      isCrit: boolean;
      shieldBreak: number;
      knockX: number;
      knockZ: number;
      attackerX: number;
      attackerZ: number;
      byPlayer: boolean;
    }
  ): void {
    if (npc.defeated) return;
    const toAtkX = hit.attackerX - npc.x;
    const toAtkZ = hit.attackerZ - npc.z;
    const len = Math.hypot(toAtkX, toAtkZ) || 1;
    const facingDot = (Math.sin(npc.heading) * toAtkX + Math.cos(npc.heading) * toAtkZ) / len;
    const isFrontalBlock = npc.blockTimer > 0 && npc.staggerTimer <= 0 && facingDot > 0.2;

    let dmg = hit.rawDamage * (1 - npc.stats.armorMitigation);
    if (isFrontalBlock) {
      const effectiveBlock = npc.stats.blockPct * (1 - hit.shieldBreak);
      dmg *= 1 - effectiveBlock;
      this.spawnGouacheBurst(npc.x, npc.y + 1.15, npc.z, "#e6c166", 6, 3.6);
      if (hit.shieldBreak >= 0.55) {
        npc.blockTimer = 0;
        npc.staggerTimer = 0.7;
        this.pushPopup(npc.x, npc.y + 2.05, npc.z, `GUARD BREAK -${Math.max(1, Math.round(dmg))}`, "crit", 1.1);
      } else {
        this.pushPopup(npc.x, npc.y + 2.0, npc.z, `BLOCKED -${Math.max(1, Math.round(dmg))}`, "block", 0.9);
      }
    } else {
      const shown = Math.max(1, Math.round(dmg * 10) / 10);
      this.pushPopup(
        npc.x,
        npc.y + 2.05,
        npc.z,
        hit.isCrit ? `CRIT -${Math.round(shown)}!` : `-${Math.round(shown)}`,
        hit.isCrit ? "crit" : "damage",
        hit.isCrit ? 1.15 : 0.9
      );
      this.spawnGouacheBurst(
        npc.x,
        npc.y + 1.1,
        npc.z,
        hit.isCrit ? "#f3d16e" : "#cf5d44",
        hit.isCrit ? 10 : 6,
        hit.isCrit ? 4.4 : 3.0
      );
    }

    npc.hp = Math.max(0, npc.hp - dmg);
    const poiseFactor = 1 - npc.stats.poise;
    npc.vx += hit.knockX * poiseFactor;
    npc.vz += hit.knockZ * poiseFactor;
    if (!isFrontalBlock) npc.hurtTimer = 0.24;

    if (npc.hp <= 0) {
      npc.defeated = true;
      npc.defeatTimer = 0;
      npc.blockTimer = 0;
      npc.attackTimer = 0;
      npc.snareTimer = 0;
      npc.snareRing.visible = false;
      this.spawnGouacheBurst(npc.x, npc.y + 0.85, npc.z, "#ebd08b", 12, 3.8);
      this.pushPopup(npc.x, npc.y + 2.15, npc.z, "YIELDED!", "parry", 1.6);

      if (npc.team === "enemy") {
        this.record.kos += 1;
        this.record.glory += 15;
        const drop =
          hit.byPlayer && npc.dropPool.length > 0
            ? npc.dropPool[this.record.kos % npc.dropPool.length]
            : undefined;
        this.onReward?.({
          coins: npc.rewardCoins,
          gearDrop: drop,
          message: `${npc.name} yields! +${npc.rewardCoins} coins`,
        });
      }
    }
  }

  private damagePlayer(
    input: PlayerCombatInput,
    playerStats: ComputedCombatStats,
    hit: {
      rawDamage: number;
      shieldBreak: number;
      knockX: number;
      knockZ: number;
      attacker: ActiveCombatNpc | null;
      attackerX: number;
      attackerZ: number;
    }
  ): void {
    if (this.playerDefeated || this.dodgeIframes > 0) {
      if (this.dodgeIframes > 0) {
        this.pushPopup(input.x, input.y + 2.0, input.z, "DODGED!", "block", 0.85);
      }
      return;
    }

    const toAtkX = hit.attackerX - input.x;
    const toAtkZ = hit.attackerZ - input.z;
    const len = Math.hypot(toAtkX, toAtkZ) || 1;
    const facingDot = (Math.sin(input.facing) * toAtkX + Math.cos(input.facing) * toAtkZ) / len;
    const canBlock = this.blocking && playerStats.blockPct > 0.3 && facingDot > 0.15;

    // Perfect Parry check (blocking raised just before impact!)
    if (canBlock && this.lastTime - this.blockRaisedAt <= playerStats.parryWindow) {
      this.pushPopup(input.x, input.y + 2.05, input.z, "PERFECT PARRY!", "parry", 1.15);
      this.spawnGouacheBurst(input.x, input.y + 1.2, input.z, "#f2cf72", 11, 4.6);
      this.stamina = Math.min(PLAYER_MAX_STAMINA, this.stamina + 20);
      if (hit.attacker && !hit.attacker.defeated) {
        hit.attacker.staggerTimer = 1.25;
        hit.attacker.attackTimer = 0;
        hit.attacker.vx -= (toAtkX / len) * 5.2;
        hit.attacker.vz -= (toAtkZ / len) * 5.2;
        this.pushPopup(hit.attacker.x, hit.attacker.y + 2.1, hit.attacker.z, "STAGGERED!", "parry", 1.1);
      }
      return;
    }

    let dmg = hit.rawDamage * (1 - playerStats.armorMitigation);
    if (canBlock) {
      const effectiveBlock = playerStats.blockPct * (1 - hit.shieldBreak);
      dmg *= 1 - effectiveBlock;
      this.stamina = Math.max(0, this.stamina - 10);
      this.spawnGouacheBurst(input.x, input.y + 1.15, input.z, "#e4bf6a", 6, 3.2);
      this.pushPopup(input.x, input.y + 2.0, input.z, `BLOCKED -${Math.max(0, Math.round(dmg))}`, "block", 0.9);
      input.applyPlayerImpulse(hit.knockX * 0.35, hit.knockZ * 0.35);
    } else {
      this.hurtTimer = 0.28;
      this.spawnGouacheBurst(input.x, input.y + 1.1, input.z, "#d45842", 7, 3.0);
      this.pushPopup(input.x, input.y + 2.0, input.z, `-${Math.max(1, Math.round(dmg))}`, "damage", 0.9);
      const poiseScale = 1 - playerStats.poise;
      input.applyPlayerImpulse(hit.knockX * poiseScale, hit.knockZ * poiseScale);
    }

    this.hp = Math.max(0, this.hp - dmg);
    this.lastCombatActionAt = this.lastTime;

    if (this.hp <= 0) {
      this.playerDefeated = true;
      this.playerDefeatTimer = 3.2;
      this.blocking = false;
      this.bowDraw = 0;
      this.record.defeats += 1;
      this.setBanner("YOU YIELDED ON THE SAND — RISING SOON", 3.2);
      for (const n of this.npcs) {
        if (!n.defeated && n.team === "enemy") n.victoryTimer = 2.6;
      }
    }
  }

  // ============================================================================
  // TACTICAL GLADIATOR & LEGIONARY AI
  // ============================================================================

  private updateNpcs(
    dt: number,
    input: PlayerCombatInput,
    playerStats: ComputedCombatStats
  ): void {
    for (const npc of this.npcs) {
      if (npc.hurtTimer > 0) npc.hurtTimer = Math.max(0, npc.hurtTimer - dt);
      if (npc.staggerTimer > 0) npc.staggerTimer = Math.max(0, npc.staggerTimer - dt);
      if (npc.snareTimer > 0) npc.snareTimer = Math.max(0, npc.snareTimer - dt);
      if (npc.attackCooldown > 0) npc.attackCooldown = Math.max(0, npc.attackCooldown - dt);
      if (npc.rangedCooldown > 0) npc.rangedCooldown = Math.max(0, npc.rangedCooldown - dt);
      if (npc.blockTimer > 0) npc.blockTimer = Math.max(0, npc.blockTimer - dt);
      if (npc.victoryTimer > 0) npc.victoryTimer = Math.max(0, npc.victoryTimer - dt);

      // Apply knockback & friction
      if (Math.hypot(npc.vx, npc.vz) > 0.05) {
        tryStepCompanion(npc, npc.vx * dt, npc.vz * dt, input.blocked);
        clampToArenaEllipse(npc, this.arenaBounds);
        const damp = Math.exp(-8.5 * dt);
        npc.vx *= damp;
        npc.vz *= damp;
      }

      if (npc.defeated) {
        npc.defeatTimer += dt;
        const gy = input.heightAt(npc.x, npc.z);
        npc.y += (gy - npc.y) * Math.min(1, dt * 12);
        npc.actor.root.position.set(npc.x, npc.y, npc.z);
        npc.actor.root.rotation.y = npc.heading;
        npc.actor.applyPose(dt, {
          anim: "combat_defeat",
          time: input.time,
          moveSpeed: 0,
          lookYaw: 0,
          lookPitch: 0,
          phase: npc.phase,
        });
        continue;
      }

      // Snare ring indicator when caught by a Retiarius net
      npc.snareRing.visible = npc.snareTimer > 0;
      if (npc.snareTimer > 0) {
        npc.snareRing.position.set(npc.x, npc.y + 0.72, npc.z);
        npc.snareRing.rotation.z = input.time * 2.5;
      }

      // Find nearest living opposing combatant (Player or rival NPC!)
      const target = this.pickTargetForNpc(npc, input);
      const weapon = npc.loadout.mainHand ? WEAPON_BY_ID[npc.loadout.mainHand] : null;
      const offHand = npc.loadout.offHand ? OFFHAND_BY_ID[npc.loadout.offHand] : null;
      const isArcher = weapon?.rangedMode === "bow";
      const isPilum = weapon?.rangedMode === "javelin";
      const hasNet = Boolean(offHand?.isNet);

      let movedSpeed = 0;
      let anim: CharacterAnimState = "combat_idle";
      let attackProgress = 0;

      if (npc.staggerTimer > 0) {
        anim = "combat_hurt";
        attackProgress = 0.5;
      } else if (npc.attackTimer > 0) {
        npc.attackTimer = Math.max(0, npc.attackTimer - dt);
        attackProgress = 1 - npc.attackTimer / Math.max(0.01, npc.attackDuration);
        anim = npc.attackAnim;
        if (!npc.attackHitApplied && attackProgress >= 0.42 && target) {
          npc.attackHitApplied = true;
          this.resolveNpcMeleeHit(npc, target, weapon, input, playerStats);
        }
      } else if (npc.bowDrawTimer > 0 && target) {
        npc.bowDrawTimer -= dt;
        const aimAngle = Math.atan2(target.x - npc.x, target.z - npc.z);
        npc.heading = lerpAngle(npc.heading, aimAngle, dt * 9);
        anim = "combat_bow";
        attackProgress = Math.max(0, Math.min(1, 1 - npc.bowDrawTimer / 0.85));
        if (npc.bowDrawTimer <= 0) {
          this.fireProjectile({
            kind: "arrow",
            team: npc.team,
            ownerId: npc.id,
            damage: (weapon?.rangedDamage ?? 7.5) * 0.68,
            shieldBreak: 0.12,
            x: npc.x,
            y: npc.y + 1.32,
            z: npc.z,
            yaw: aimAngle,
            pitch: 0.08,
            speed: 24,
          });
          npc.rangedCooldown = 2.4 + (npc.phase % 0.9);
        }
      } else if (target) {
        const dx = target.x - npc.x;
        const dz = target.z - npc.z;
        const dist = Math.hypot(dx, dz);
        const angleTo = Math.atan2(dx, dz);
        npc.heading = lerpAngle(npc.heading, angleTo, dt * 8.5);

        const preferredDist = isArcher ? 11.5 : npc.stats.attackReach * 0.84;
        const snareMult = npc.snareTimer > 0 ? 0.25 : 1.0;

        // Ranged Bow / Pilum / Net Cast opportunities!
        if (isArcher && dist > 4.5 && dist < 24 && npc.rangedCooldown <= 0) {
          npc.bowDrawTimer = 0.85;
          anim = "combat_bow";
        } else if (isPilum && dist > 6.5 && dist < 18 && npc.rangedCooldown <= 0) {
          this.fireProjectile({
            kind: "pilum",
            team: npc.team,
            ownerId: npc.id,
            damage: 7.2,
            shieldBreak: 0.45,
            x: npc.x,
            y: npc.y + 1.35,
            z: npc.z,
            yaw: angleTo,
            pitch: 0.14,
            speed: 19,
          });
          npc.rangedCooldown = 6.0;
          npc.attackAnim = "combat_heavy";
          npc.attackDuration = 0.42;
          npc.attackTimer = 0.42;
          npc.attackHitApplied = true;
        } else if (hasNet && dist > 3.5 && dist < 9.5 && npc.rangedCooldown <= 0) {
          this.fireProjectile({
            kind: "net",
            team: npc.team,
            ownerId: npc.id,
            damage: 1.0,
            shieldBreak: 1.0,
            x: npc.x,
            y: npc.y + 1.2,
            z: npc.z,
            yaw: angleTo,
            pitch: 0.16,
            speed: 13.5,
          });
          npc.rangedCooldown = 6.5;
        } else if (dist <= npc.stats.attackReach + 0.15 && npc.attackCooldown <= 0) {
          // Execute melee attack!
          const cd = (weapon?.cooldown ?? 0.55) * (1.35 - npc.aggressiveness * 0.35);
          npc.attackCooldown = cd + 0.22;
          npc.attackDuration = Math.max(0.36, (weapon?.cooldown ?? 0.5) * 0.9);
          npc.attackTimer = npc.attackDuration;
          npc.attackHitApplied = false;
          npc.blockTimer = 0;
          if (weapon?.kind === "spear" || weapon?.kind === "trident" || weapon?.kind === "javelin") {
            npc.attackAnim = "combat_thrust";
          } else if (weapon?.kind === "axe") {
            npc.attackAnim = "combat_heavy";
          } else {
            npc.attackAnim = npc.comboStep % 2 === 0 ? "combat_slash_1" : "combat_slash_2";
          }
          npc.comboStep++;
          this.spawnSlashArc(
            npc.x,
            npc.y + 1.05,
            npc.z,
            npc.heading,
            weapon?.slashColor ?? "#ecdcb9",
            npc.attackAnim === "combat_slash_2" ? -1 : 1,
            npc.attackAnim === "combat_heavy"
          );
          anim = npc.attackAnim;
        } else {
          // Tactical footwork: advance, kite (archer), or circle-strafe with shield raised!
          npc.strafeTimer -= dt;
          if (npc.strafeTimer <= 0) {
            npc.strafeTimer = 1.2 + Math.abs(Math.sin(input.time + npc.phase)) * 1.4;
            npc.strafeDir = -npc.strafeDir;
            // Opportunistic shield guard raise
            if (offHand && !offHand.isNet && dist < 5.5 && Math.sin(input.time * 3.1 + npc.phase) < npc.blockChance * 2 - 1) {
              npc.blockTimer = 0.85;
              npc.blockRaisedAt = input.time;
            }
          }

          let moveX = 0;
          let moveZ = 0;
          const ux = dx / Math.max(0.01, dist);
          const uz = dz / Math.max(0.01, dist);
          const rx = -uz;
          const rz = ux;

          if (isArcher && dist < 6.5) {
            moveX = -ux * 0.85 + rx * npc.strafeDir * 0.45;
            moveZ = -uz * 0.85 + rz * npc.strafeDir * 0.45;
          } else if (dist > preferredDist + 0.55) {
            moveX = ux * 0.92 + rx * npc.strafeDir * 0.25;
            moveZ = uz * 0.92 + rz * npc.strafeDir * 0.25;
          } else {
            // Arena duelist circle-strafing!
            moveX = rx * npc.strafeDir * 0.65;
            moveZ = rz * npc.strafeDir * 0.65;
          }

          // Peer separation so gladiators don't stack on top of each other
          for (const other of this.npcs) {
            if (other === npc || other.defeated) continue;
            const sdx = npc.x - other.x;
            const sdz = npc.z - other.z;
            const sd = Math.hypot(sdx, sdz);
            if (sd > 0.01 && sd < 1.35) {
              const push = (1.35 - sd) * 1.4;
              moveX += (sdx / sd) * push;
              moveZ += (sdz / sd) * push;
            }
          }

          const mLen = Math.hypot(moveX, moveZ);
          if (mLen > 0.08) {
            const spd = npc.moveSpeed * (npc.blockTimer > 0 ? 0.62 : 1.0) * snareMult;
            const stepX = (moveX / mLen) * spd * dt;
            const stepZ = (moveZ / mLen) * spd * dt;
            const bx = npc.x;
            const bz = npc.z;
            tryStepCompanion(npc, stepX, stepZ, input.blocked);
            clampToArenaEllipse(npc, this.arenaBounds);
            movedSpeed = Math.hypot(npc.x - bx, npc.z - bz) / Math.max(1e-4, dt);
          }

          anim =
            npc.hurtTimer > 0
              ? "combat_hurt"
              : movedSpeed > 0.35
                ? "combat_walk"
                : npc.blockTimer > 0
                  ? "combat_block"
                  : "combat_idle";
        }
      } else if (npc.victoryTimer > 0) {
        anim = "combat_victory";
      }

      const groundY = input.heightAt(npc.x, npc.z);
      npc.y += (groundY - npc.y) * Math.min(1, dt * 14);
      npc.actor.root.position.set(npc.x, npc.y, npc.z);
      npc.actor.root.rotation.y = npc.heading;

      let lookYaw = 0;
      if (target) {
        const ang = Math.atan2(target.x - npc.x, target.z - npc.z);
        lookYaw = Math.max(-0.85, Math.min(0.85, normalizeAngle(ang - npc.heading)));
      }

      npc.actor.applyPose(dt, {
        anim,
        time: input.time,
        moveSpeed: movedSpeed > 0.3 ? Math.min(1.6, movedSpeed / 2.6) : 0,
        lookYaw,
        lookPitch: 0,
        phase: npc.phase,
        attackProgress,
        shieldRaised: npc.blockTimer > 0,
      });
    }
  }

  private pickTargetForNpc(
    npc: ActiveCombatNpc,
    input: PlayerCombatInput
  ): { kind: "player" | "npc"; npc?: ActiveCombatNpc; x: number; y: number; z: number } | null {
    let bestDist = Infinity;
    let best: { kind: "player" | "npc"; npc?: ActiveCombatNpc; x: number; y: number; z: number } | null =
      null;

    if (npc.team === "enemy" && !this.playerDefeated) {
      const dp = Math.hypot(input.x - npc.x, input.z - npc.z);
      bestDist = dp;
      best = { kind: "player", x: input.x, y: input.y, z: input.z };
    }
    for (const other of this.npcs) {
      if (other.defeated || other.team === npc.team) continue;
      const d = Math.hypot(other.x - npc.x, other.z - npc.z);
      if (d < bestDist) {
        bestDist = d;
        best = { kind: "npc", npc: other, x: other.x, y: other.y, z: other.z };
      }
    }
    return best;
  }

  private resolveNpcMeleeHit(
    npc: ActiveCombatNpc,
    target: { kind: "player" | "npc"; npc?: ActiveCombatNpc; x: number; y: number; z: number },
    weapon: (typeof WEAPON_BY_ID)[WeaponId] | null,
    input: PlayerCombatInput,
    playerStats: ComputedCombatStats
  ): void {
    const dx = target.x - npc.x;
    const dz = target.z - npc.z;
    const dist = Math.hypot(dx, dz);
    if (dist > npc.stats.attackReach + 0.4) return;
    const fx = Math.sin(npc.heading);
    const fz = Math.cos(npc.heading);
    const dot = dist > 0.01 ? (dx * fx + dz * fz) / dist : 1;
    if (dot < 0.25) return;

    const rawDamage = (weapon?.damage ?? 4.5) * 0.72;
    const knock = (weapon?.knockback ?? 3.8) * 0.85;
    const shieldBreak = weapon?.shieldBreak ?? 0.15;
    const kx = (dx / Math.max(0.1, dist)) * knock;
    const kz = (dz / Math.max(0.1, dist)) * knock;

    if (target.kind === "player") {
      this.damagePlayer(input, playerStats, {
        rawDamage,
        shieldBreak,
        knockX: kx,
        knockZ: kz,
        attacker: npc,
        attackerX: npc.x,
        attackerZ: npc.z,
      });
    } else if (target.npc) {
      this.damageNpc(target.npc, {
        rawDamage,
        isCrit: false,
        shieldBreak,
        knockX: kx,
        knockZ: kz,
        attackerX: npc.x,
        attackerZ: npc.z,
        byPlayer: false,
      });
    }
  }

  // ============================================================================
  // PHYSICAL PROJECTILES (SAGITTAE ARROWS, WEIGHTED PILA, CAST RETIARIUS NETS)
  // ============================================================================

  private fireProjectile(opts: {
    kind: ProjectileVisualKind;
    team: "player" | "ally" | "enemy";
    ownerId: string;
    damage: number;
    shieldBreak: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    speed: number;
  }): void {
    const mesh = this.armory.createProjectileMesh(opts.kind);
    const cp = Math.cos(opts.pitch);
    const vx = Math.sin(opts.yaw) * cp * opts.speed;
    const vy = Math.sin(opts.pitch) * opts.speed;
    const vz = Math.cos(opts.yaw) * cp * opts.speed;
    mesh.position.set(opts.x, opts.y, opts.z);
    mesh.lookAt(opts.x + vx, opts.y + vy, opts.z + vz);
    this.group.add(mesh);

    this.projectiles.push({
      kind: opts.kind,
      mesh,
      team: opts.team,
      ownerId: opts.ownerId,
      damage: opts.damage,
      shieldBreak: opts.shieldBreak,
      x: opts.x,
      y: opts.y,
      z: opts.z,
      vx,
      vy,
      vz,
      age: 0,
      maxAge: 4.5,
      stuck: false,
      stuckTimer: 0,
    });
  }

  private updateProjectiles(
    dt: number,
    input: PlayerCombatInput,
    playerStats: ComputedCombatStats
  ): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.age += dt;
      if (p.stuck) {
        p.stuckTimer += dt;
        if (p.stuckTimer > 2.2) {
          this.group.remove(p.mesh);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      p.vy -= GRAVITY * (p.kind === "net" ? 0.65 : 0.72) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.kind === "net") {
        p.mesh.rotation.y += dt * 7.5;
      } else {
        p.mesh.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      }

      let hitSomething = false;

      // Hit NPCs on opposing team
      for (const npc of this.npcs) {
        if (npc.defeated || npc.id === p.ownerId) continue;
        const friendly =
          (p.team === "player" || p.team === "ally") && npc.team === "ally";
        const enemyFire = p.team === "enemy" && npc.team === "enemy";
        if (friendly || enemyFire) continue;
        const dXZ = Math.hypot(npc.x - p.x, npc.z - p.z);
        const hitR = p.kind === "net" ? 0.95 : 0.62;
        if (dXZ <= hitR && p.y >= npc.y - 0.1 && p.y <= npc.y + 1.85) {
          hitSomething = true;
          if (p.kind === "net") {
            npc.snareTimer = Math.max(npc.snareTimer, 3.6);
            npc.staggerTimer = Math.max(npc.staggerTimer, 0.5);
            this.pushPopup(npc.x, npc.y + 2.1, npc.z, "SNARED!", "snare", 1.3);
            this.spawnGouacheBurst(npc.x, npc.y + 1.0, npc.z, "#c9b07e", 8, 2.8);
          } else {
            const spd = Math.hypot(p.vx, p.vz) || 1;
            this.damageNpc(npc, {
              rawDamage: p.damage,
              isCrit: p.y >= npc.y + 1.28,
              shieldBreak: p.shieldBreak,
              knockX: (p.vx / spd) * 4.4,
              knockZ: (p.vz / spd) * 4.4,
              attackerX: p.x - p.vx * 0.2,
              attackerZ: p.z - p.vz * 0.2,
              byPlayer: p.team === "player",
            });
          }
          break;
        }
      }

      // Hit Player if enemy projectile
      if (!hitSomething && p.team === "enemy" && !this.playerDefeated) {
        const dXZ = Math.hypot(input.x - p.x, input.z - p.z);
        const hitR = p.kind === "net" ? 0.85 : 0.56;
        if (dXZ <= hitR && p.y >= input.y - 0.1 && p.y <= input.y + 1.75) {
          hitSomething = true;
          if (p.kind === "net") {
            this.pushPopup(input.x, input.y + 2.0, input.z, "NETTED!", "snare", 1.2);
            this.stamina = Math.max(0, this.stamina - 35);
          } else {
            const spd = Math.hypot(p.vx, p.vz) || 1;
            this.damagePlayer(input, playerStats, {
              rawDamage: p.damage,
              shieldBreak: p.shieldBreak,
              knockX: (p.vx / spd) * 3.6,
              knockZ: (p.vz / spd) * 3.6,
              attacker: null,
              attackerX: p.x - p.vx * 0.2,
              attackerZ: p.z - p.vz * 0.2,
            });
          }
        }
      }

      if (hitSomething) {
        this.group.remove(p.mesh);
        this.projectiles.splice(i, 1);
        continue;
      }

      // Stick into arena sand / paving on ground contact!
      const gy = input.heightAt(p.x, p.z);
      if (p.y <= gy + 0.06 || p.age >= p.maxAge) {
        if (p.kind === "net" || p.age >= p.maxAge) {
          this.group.remove(p.mesh);
          this.projectiles.splice(i, 1);
        } else {
          p.y = gy + 0.06;
          p.mesh.position.set(p.x, p.y, p.z);
          p.stuck = true;
          this.spawnGouacheBurst(p.x, gy + 0.08, p.z, "#d9bc8c", 4, 1.8);
        }
      }
    }
  }

  // ============================================================================
  // PAINTERLY TINY GLADE GOUACHE VFX (SLASH CRESCENTS, BRONZE SPARKS, SAND DUST)
  // ============================================================================

  private spawnSlashArc(
    x: number,
    y: number,
    z: number,
    heading: number,
    colorHex: string,
    dir: 1 | -1,
    overhead: boolean
  ): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.slashGeo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = heading;
    mesh.rotation.z = overhead ? Math.PI * 0.44 : dir * 0.26;
    this.group.add(mesh);
    this.slashes.push({
      mesh,
      material: mat,
      age: 0,
      duration: 0.22,
      startRoll: -dir * 0.45,
      endRoll: dir * 0.55,
    });
  }

  private spawnGouacheBurst(
    x: number,
    y: number,
    z: number,
    colorHex: string,
    count: number,
    speed: number
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 90) break;
      const mat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(this.particleGeo, mat);
      const a = (i / Math.max(1, count)) * Math.PI * 2 + (this.nextId++ * 0.71);
      const elev = 0.25 + ((this.nextId * 0.37) % 0.75);
      const scale = 0.55 + ((this.nextId * 0.29) % 0.75);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(scale);
      this.group.add(mesh);
      this.particles.push({
        mesh,
        material: mat,
        vx: Math.cos(a) * speed * (0.6 + (i % 3) * 0.25),
        vy: speed * elev,
        vz: Math.sin(a) * speed * (0.6 + (i % 3) * 0.25),
        age: 0,
        duration: 0.36 + (i % 3) * 0.1,
        baseScale: scale,
        gravity: 9.5,
      });
    }
  }

  private pushPopup(
    x: number,
    y: number,
    z: number,
    text: string,
    tone: FloatingCombatText["tone"],
    duration: number
  ): void {
    this.popups.push({
      id: this.nextId++,
      x,
      y,
      z,
      text,
      tone,
      age: 0,
      duration,
    });
    if (this.popups.length > 18) this.popups.shift();
  }

  private setBanner(text: string, duration: number): void {
    this.matchBanner = text;
    this.matchBannerTimer = duration;
  }

  private updateVfx(dt: number): void {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.age += dt;
      const u = s.age / s.duration;
      if (u >= 1) {
        this.group.remove(s.mesh);
        s.material.dispose();
        this.slashes.splice(i, 1);
      } else {
        s.material.opacity = 0.72 * (1 - u * u);
        s.mesh.scale.setScalar(0.85 + u * 0.38);
        s.mesh.rotation.x = THREE.MathUtils.lerp(s.startRoll, s.endRoll, u) * 0.35;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      const u = p.age / p.duration;
      if (u >= 1) {
        this.group.remove(p.mesh);
        p.material.dispose();
        this.particles.splice(i, 1);
      } else {
        p.vy -= p.gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 4.5;
        p.mesh.rotation.y += dt * 3.2;
        p.mesh.scale.setScalar(p.baseScale * (1 - u * 0.75));
        p.material.opacity = 0.9 * (1 - u);
      }
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      pop.y += dt * 0.75;
      if (pop.age >= pop.duration) this.popups.splice(i, 1);
    }
  }

  private checkMatchProgression(dt: number, input: PlayerCombatInput): void {
    if (!this.matchKind) return;
    const enemiesAlive = this.npcs.filter((n) => !n.defeated && n.team === "enemy").length;
    if (enemiesAlive > 0) return;

    if (this.matchKind === "waves" && this.matchRound < COLOSSEUM_WAVES.length) {
      if (this.nextWaveDelay <= 0) {
        const cleared = COLOSSEUM_WAVES[this.matchRound - 1];
        this.record.bestWave = Math.max(this.record.bestWave, this.matchRound);
        this.record.glory += 30;
        this.victoryTimer = 2.0;
        this.setBanner(`${cleared.latin.toUpperCase()} CLEARED! NEXT ROUND INCOMING`, 3.0);
        this.onReward?.({
          coins: cleared.rewardCoins,
          gearDrop: cleared.rewardGear,
          message: `Colosseum ${cleared.latin} cleared! +${cleared.rewardCoins} coins`,
        });
        this.nextWaveDelay = 3.1;
      } else {
        this.nextWaveDelay -= dt;
        if (this.nextWaveDelay <= 0) {
          const cx = this.arenaBounds?.cx ?? input.x;
          const cz = this.arenaBounds?.cz ?? input.z;
          this.startColosseumWave(this.matchRound + 1, cx, cz, input.heightAt, input.blocked);
        }
      }
      return;
    }

    if (!this.matchVictory) {
      this.matchVictory = true;
      this.victoryTimer = 3.2;
      this.record.wins += 1;
      if (this.matchKind === "waves") {
        this.record.bestWave = Math.max(this.record.bestWave, COLOSSEUM_WAVES.length);
        const finalWave = COLOSSEUM_WAVES[COLOSSEUM_WAVES.length - 1];
        this.record.glory += 100;
        this.setBanner("AVE VICTOR! CHAMPION OF THE COLOSSEUM!", 5.0);
        this.onReward?.({
          coins: finalWave.rewardCoins,
          gearDrop: finalWave.rewardGear,
          message: `Grand Championship won! +${finalWave.rewardCoins} coins`,
        });
      } else {
        const bonus = this.matchKind === "skirmish" ? 60 : 30;
        this.record.glory += 35;
        this.setBanner("VICTORIA! THE CROWD ROARS!", 4.5);
        this.onReward?.({
          coins: bonus,
          message: `Victory in ${this.matchTitle}! +${bonus} coins`,
        });
      }
      for (const n of this.npcs) {
        if (!n.defeated && n.team === "ally") n.victoryTimer = 3.2;
      }
    }
  }

  private toNpcView(n: ActiveCombatNpc): CombatNpcView {
    return {
      id: n.id,
      name: n.name,
      latinClass: n.latinClass,
      title: n.title,
      team: n.team,
      hp: Math.round(n.hp * 10) / 10,
      maxHp: n.maxHp,
      x: n.x,
      y: n.y,
      z: n.z,
      defeated: n.defeated,
      blocking: n.blockTimer > 0,
      snared: n.snareTimer > 0,
      staggered: n.staggerTimer > 0,
    };
  }

  snapshot(): CombatHudSnapshot {
    const enemiesLeft = this.npcs.filter((n) => !n.defeated && n.team === "enemy").length;
    const alliesLeft = this.npcs.filter((n) => !n.defeated && n.team === "ally").length;
    const charge =
      this.attackCooldownTotal > 0
        ? Math.max(0, Math.min(1, 1 - this.attackCooldown / this.attackCooldownTotal))
        : 1;

    return {
      hp: Math.round(this.hp * 10) / 10,
      maxHp: PLAYER_MAX_HP,
      stamina: Math.round(this.stamina),
      maxStamina: PLAYER_MAX_STAMINA,
      attackCharge: charge,
      blocking: this.blocking,
      bowDraw: this.bowDraw,
      pilumCooldown: Math.round(this.pilumCooldown * 10) / 10,
      netCooldown: Math.round(this.netCooldown * 10) / 10,
      dodgeCooldown: Math.round(this.dodgeCooldown * 10) / 10,
      inCombat: enemiesLeft > 0 || this.lastTime - this.lastCombatActionAt < 5.5,
      playerDefeated: this.playerDefeated,
      match: this.matchKind
        ? {
            active: true,
            kind: this.matchKind,
            title: this.matchTitle,
            subtitle: this.matchSubtitle,
            round: this.matchRound,
            totalRounds: this.matchTotalRounds,
            enemiesLeft,
            alliesLeft,
            victory: this.matchVictory,
            banner: this.matchBanner,
          }
        : null,
      npcs: this.npcs.map((n) => this.toNpcView(n)),
      popups: this.popups.map((p) => ({ ...p })),
      record: { ...this.record },
    };
  }

  dispose(): void {
    this.clearBattle();
    for (const s of this.slashes) {
      this.group.remove(s.mesh);
      s.material.dispose();
    }
    this.slashes.length = 0;
    for (const p of this.particles) {
      this.group.remove(p.mesh);
      p.material.dispose();
    }
    this.particles.length = 0;
    this.slashGeo.dispose();
    this.particleGeo.dispose();
    this.snareRingGeo.dispose();
    this.armory.dispose();
  }
}
