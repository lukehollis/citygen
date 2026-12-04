// AAA Live 3D Historical Event & Forum Vignette Stage for Tiny Glade Rome.
//
// Enforces the contracts of `.agents/skills/tiny-glade-cinematic-scenes-and-onboarding/SKILL.md`:
//  - Zero-penetration placement via `SceneSpatialSolver` across `walkSurface`, `city.props`,
//    `city.trees`, solid `city.sites`, `wetAt`, and reserved staged props.
//  - Bespoke sculpted historical costumes (`EventCostumeManager`: Caesar's Tyrian `toga picta`
//    + golden laurel wreath, lictors' `fasces`, Vestals' white `infula` veils + `paterae`,
//    Spurinna's `apex` cap + `lituus`, Cicero's open `volumen`, Aurelia's bread basket, torches).
//  - Continuous obstacle-steered kinematics (zero `% 1` teleports, `>= 0.88 m` body separation),
//    beat-timed weapon/prop draws (hidden daggers in Act I -> drawn in Act II), true facing &
//    `lookYaw`/`lookPitch` eye contact, and live 3D projected speech bubbles.
//  - Ray-marched Line-of-Sight camera resolution for both First Person and Vignette Watch views.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getSoftSmokePuffTexture } from "@/art-db/materials/tinyGladeCityMaterials";
import type {
  CharacterAnimState,
  RomanCharacterActor,
  RomanCharacterRigFactory,
  RomanRoleId,
} from "@/scene/romanCharacterRig";
import type { RomanArmoryManager } from "@/scene/romanArmoryMeshes";
import {
  makeFrame,
  toLocal,
  type GeneratedCity,
  type MusedCityCameraSpec,
  type MusedCitySceneController,
  type WalkSurfaceIndex,
} from "@/worlds/cities/engine";
import type { CharacterCombatLoadout } from "./combatCatalog";
import { EventCostumeManager } from "./eventCostumes";
import {
  actIndexForProgress,
  type BespokeCostumeId,
  type EventVignetteDef,
  type HistoricalEventDef,
} from "./historicalEvents";
import {
  SceneSpatialSolver,
  type ActorPeerPos,
  type ClearCameraResult,
} from "./sceneSpatialSolver";
import type { WalkSurface } from "./walkSurface";

export interface HistoricalEventSnapshot {
  eventId: string;
  title: string;
  dateLabel: string;
  progress: number;
  actIndex: number;
  playing: boolean;
  center: { x: number; y: number; z: number };
  playerDistanceM: number | null;
  reachedHeart: boolean;
  actsWitnessed: number[];
  completed: boolean;
  actorCount: number;
  flameCount: number;
  smokeCount: number;
  bannerCount: number;
  activeVignetteId: string | null;
  vignettes: ResolvedVignetteInfo[];
}

export interface ResolvedVignetteInfo {
  id: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  x: number;
  y: number;
  z: number;
}

export interface EventWitnessMatch {
  id: string;
  name: string;
  role: string;
  line: string;
  x: number;
  y: number;
  z: number;
}

export interface ProjectedSpeechBubble {
  id: string;
  actorId: string;
  speaker: string;
  role: string;
  text: string;
  vignetteId: string | null;
  screenX: number;
  screenY: number;
  distanceM: number;
}

export interface StagedActorAuditSample {
  id: string;
  name: string;
  vignetteId: string | null;
  x: number;
  y: number;
  z: number;
  walkY: number;
  yaw: number;
  kneeL: number;
  kneeR: number;
  elbowL: number;
  elbowR: number;
  anim: CharacterAnimState;
}

export interface StageWorldBinding {
  city: GeneratedCity;
  walkSurface: WalkSurfaceIndex;
  year: number;
  planCenter: [number, number];
  hudWalkSurface?: WalkSurface;
  ctrl?: MusedCitySceneController;
}

interface SpeechBeat {
  /** Normalized loop cycle window [0..1] (within vignette cycle or event progress) */
  start: number;
  end: number;
  text: string;
  /** Optional act filter (-1 = any act) */
  act?: number;
}

type ActorChoreographyKind =
  | "patrol_loop"       // Smooth ping-pong / closed waypoint walk with optional stops
  | "escort_follower"   // Maintains disciplined offset relative to a leader actor
  | "huddle_speaker"    // Conversational circle with head turns & glance-at-target beats
  | "ritual_officiant"  // Altar / sacred ceremony swaying, offering, and warning
  | "orator_pacer"      // Paces a short speaker's mark gesturing to listeners
  | "crowd_listener"    // Faces a focal actor with periodic nodding, cheering & side glances
  | "conspirator_ides"  // Act I peaceful petitioner -> Act II draws dagger & strikes -> Act III rallies
  | "caesar_ides"       // Act I dignified entry -> Act II hurt & collapse -> Act III fallen
  | "duelist_pair"      // Synchronized blade/shield sparring at exact 1.45 m reach
  | "vigil_runner"      // Obstacle-steered patrol between firebreak waypoints
  | "evacuee_runner"    // Smooth ping-pong/refuge flee (zero teleports)
  | "bakery_host";      // Warm greeting, waving & chatting with shoppers

interface StagedActor {
  id: string;
  name: string;
  roleLabel: string;
  vignetteId: string | null;
  actor: RomanCharacterActor;
  choreography: ActorChoreographyKind;
  costume: BespokeCostumeId | null;
  peaceLoadout: CharacterCombatLoadout | null;
  actionLoadout: CharacterCombatLoadout | null;
  actionFromAct: number;
  usingActionLoadout: boolean;
  homeX: number;
  homeZ: number;
  waypoints: { x: number; z: number }[];
  waypointIndex: number;
  waypointDir: 1 | -1;
  pauseTimer: number;
  leaderId?: string;
  followForward?: number;
  followRight?: number;
  focusTargetId?: string;
  glanceTargetId?: string;
  glanceEverySec?: number;
  faceX: number;
  faceZ: number;
  phase: number;
  baseAnim: CharacterAnimState;
  currentAnim: CharacterAnimState;
  currentX: number;
  currentY: number;
  currentZ: number;
  currentYaw: number;
  currentSpeed: number;
  witnessIndex: number;
  speechCycleSec: number;
  speechBeats: SpeechBeat[];
}

interface FlameAnchor {
  x: number;
  y: number;
  z: number;
  scale: number;
  minProgress: number;
  isBonfire: boolean;
}

interface SmokeAnchor {
  x: number;
  y: number;
  z: number;
  scale: number;
  height: number;
  minProgress: number;
}

interface BannerAnchor {
  x: number;
  y: number;
  z: number;
  yaw: number;
  scale: number;
}

const SMOKE_PUFFS = 5;
const PARTICLE_COUNT = 120;

const EMPTY_LOADOUT: CharacterCombatLoadout = {
  mainHand: null,
  offHand: null,
  head: null,
  chest: null,
  legs: null,
  feet: null,
};

function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + normalizeAngle(b - a) * Math.min(1, Math.max(0, t));
}

function nonIndexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g.clone();
  out.deleteAttribute("uv");
  if (!out.getAttribute("normal")) out.computeVertexNormals();
  return out;
}

function tintGeometry(g: THREE.BufferGeometry, hex: string): THREE.BufferGeometry {
  const out = nonIndexed(g);
  const col = new THREE.Color(hex);
  const count = out.getAttribute("position").count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  out.setAttribute("color", new THREE.BufferAttribute(arr, 3));
  return out;
}

function mergeNormalized(parts: THREE.BufferGeometry[], label: string): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error(`HistoricalEventStage: mergeGeometries failed for ${label}`);
  }
  return merged;
}

// ============================================================================
// SCULPTED STAGE PROP GEOMETRIES (chunky, grounded, Tiny Glade proportions)
// ============================================================================

function buildFlameBouquetGeometry(): THREE.BufferGeometry {
  const planes: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const p = new THREE.PlaneGeometry(1.0, 1.0, 2, 4);
    p.translate(0, 0.5, 0);
    p.rotateY((k * Math.PI) / 3);
    planes.push(p.index ? p.toNonIndexed() : p);
  }
  const merged = mergeGeometries(planes, false);
  for (const p of planes) p.dispose();
  if (!merged) throw new Error("HistoricalEventStage: failed to build flame bouquet geometry");
  return merged;
}

function buildSmokeClusterGeometry(): THREE.BufferGeometry {
  const base = new THREE.PlaneGeometry(1.0, 1.0);
  const srcPos = base.getAttribute("position").array as Float32Array;
  const srcUv = base.getAttribute("uv").array as Float32Array;
  const srcIdx = base.getIndex()!.array;
  const vPer = srcPos.length / 3;
  const iPer = srcIdx.length;

  const pos = new Float32Array(vPer * SMOKE_PUFFS * 3);
  const uvs = new Float32Array(vPer * SMOKE_PUFFS * 2);
  const puff = new Float32Array(vPer * SMOKE_PUFFS);
  const idx = new Uint16Array(iPer * SMOKE_PUFFS);

  for (let p = 0; p < SMOKE_PUFFS; p++) {
    pos.set(srcPos, p * vPer * 3);
    uvs.set(srcUv, p * vPer * 2);
    puff.fill(p, p * vPer, (p + 1) * vPer);
    for (let k = 0; k < iPer; k++) idx[p * iPer + k] = srcIdx[k] + p * vPer;
  }
  base.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  g.setAttribute("aPuff", new THREE.BufferAttribute(puff, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

function buildBannerPoleGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Stepped travertine & bronze plinth socket
    tintGeometry(new THREE.CylinderGeometry(0.2, 0.28, 0.24, 8).translate(0, 0.12, 0), "#b8aa93"),
    tintGeometry(new THREE.CylinderGeometry(0.14, 0.19, 0.26, 8).translate(0, 0.32, 0), "#7b6c57"),
    // Hand-turned ash standard shaft
    tintGeometry(new THREE.CylinderGeometry(0.042, 0.054, 4.45, 7).translate(0, 2.48, 0), "#765436"),
    // Decorative brass collars
    tintGeometry(new THREE.CylinderGeometry(0.064, 0.064, 0.12, 8).translate(0, 2.2, 0), "#b59652"),
    tintGeometry(new THREE.CylinderGeometry(0.064, 0.064, 0.12, 8).translate(0, 4.18, 0), "#b59652"),
    // Crossbar & finials
    tintGeometry(
      new THREE.CylinderGeometry(0.032, 0.032, 1.38, 7).rotateZ(Math.PI / 2).translate(0, 4.22, 0),
      "#bfa057"
    ),
    tintGeometry(new THREE.SphereGeometry(0.06, 7, 6).translate(-0.71, 4.22, 0), "#cfa95a"),
    tintGeometry(new THREE.SphereGeometry(0.06, 7, 6).translate(0.71, 4.22, 0), "#cfa95a"),
    // Gilded bronze laurel finial & spearhead
    tintGeometry(new THREE.TorusGeometry(0.14, 0.028, 5, 12).translate(0, 4.58, 0), "#cfa95a"),
    tintGeometry(new THREE.ConeGeometry(0.095, 0.34, 6).translate(0, 4.92, 0), "#d7b462"),
  ];
  return mergeNormalized(parts, "bannerPole");
}

function buildBannerClothGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1.24, 2.15, 7, 10);
  g.translate(0, -1.075, 0);
  return g;
}

function buildBrazierGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Fluted travertine low plinth
    tintGeometry(new THREE.CylinderGeometry(0.42, 0.48, 0.16, 8).translate(0, 0.08, 0), "#bcb09b"),
    // Three bowed bronze tripod legs with lion-paw feet
    tintGeometry(
      new THREE.CylinderGeometry(0.038, 0.05, 0.96, 6).rotateZ(0.24).translate(-0.24, 0.56, 0),
      "#7e6744"
    ),
    tintGeometry(
      new THREE.CylinderGeometry(0.038, 0.05, 0.96, 6)
        .rotateZ(-0.24)
        .rotateY((Math.PI * 2) / 3)
        .translate(0.12, 0.56, 0.21),
      "#7e6744"
    ),
    tintGeometry(
      new THREE.CylinderGeometry(0.038, 0.05, 0.96, 6)
        .rotateZ(-0.24)
        .rotateY((Math.PI * 4) / 3)
        .translate(0.12, 0.56, -0.21),
      "#7e6744"
    ),
    // Brace ring connecting legs
    tintGeometry(new THREE.TorusGeometry(0.23, 0.022, 5, 12).rotateX(Math.PI / 2).translate(0, 0.48, 0), "#977e52"),
    // Hammered bronze fire bowl + rolled rim
    tintGeometry(new THREE.CylinderGeometry(0.46, 0.28, 0.34, 10).translate(0, 1.06, 0), "#8a7048"),
    tintGeometry(new THREE.TorusGeometry(0.45, 0.042, 6, 12).rotateX(Math.PI / 2).translate(0, 1.22, 0), "#b09358"),
    // Glowing charcoal ember bed
    tintGeometry(new THREE.CylinderGeometry(0.37, 0.33, 0.12, 9).translate(0, 1.18, 0), "#a84422"),
  ];
  return mergeNormalized(parts, "brazier");
}

function buildBarricadeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    // Heavy hewn oak cross-beams
    tintGeometry(new THREE.BoxGeometry(2.6, 0.22, 0.22).translate(0, 0.42, 0), "#6b4b2e"),
    tintGeometry(new THREE.BoxGeometry(2.5, 0.2, 0.2).translate(0, 0.9, 0.05), "#5c3f26"),
    // Angled iron-shod defense stakes
    tintGeometry(new THREE.CylinderGeometry(0.04, 0.068, 1.55, 6).rotateX(0.42).translate(-0.88, 0.65, 0.14), "#785738"),
    tintGeometry(new THREE.CylinderGeometry(0.04, 0.068, 1.62, 6).rotateX(0.36).translate(0.0, 0.68, 0.12), "#6e4e31"),
    tintGeometry(new THREE.CylinderGeometry(0.04, 0.068, 1.55, 6).rotateX(0.42).translate(0.88, 0.65, 0.14), "#785738"),
    // Stacked amphorae / sandbag crate beside barricade
    tintGeometry(new THREE.BoxGeometry(0.68, 0.46, 0.52).translate(-0.62, 0.23, -0.34), "#8c6945"),
    tintGeometry(new THREE.CylinderGeometry(0.18, 0.15, 0.56, 8).translate(0.55, 0.28, -0.32), "#b07652"),
  ];
  return mergeNormalized(parts, "barricade");
}

// ============================================================================
// PAINTERLY SHADERS (NormalBlending gouache flames & soft drifting smoke)
// ============================================================================

function createFlameMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        vUv = uv;
        vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vSeed = fract(sin(dot(worldBase.xz, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 p = position;
        float sway = sin(uTime * 5.2 + vSeed * 25.0 + p.y * 4.2) * 0.18 * p.y;
        float flutter = cos(uTime * 8.4 + vSeed * 19.0 + p.y * 6.0) * 0.08 * p.y;
        p.x += sway;
        p.z += flutter;
        p.xz *= (1.0 - p.y * 0.34);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      varying float vSeed;
      void main() {
        float y = vUv.y;
        float cx = (vUv.x - 0.5) * 2.0;
        // Layered jagged gouache fire tongues (three asymmetric licking wisps)
        float n1 = sin(y * 12.0 - uTime * 9.5 + vSeed * 21.0) * 0.22;
        float n2 = cos(y * 19.0 - uTime * 13.0 + cx * 5.0 + vSeed * 11.0) * 0.12;
        float split = sin(cx * 4.5 + y * 5.0 - uTime * 6.5 + vSeed * 14.0) * 0.18 * y;
        float width = mix(0.84, 0.06, pow(y, 0.68)) + split;
        float d = abs(cx + (n1 + n2) * y) / max(0.06, width);
        float tipClip = smoothstep(1.0, 0.42 + 0.14 * sin(cx * 6.0 + uTime * 8.0), y);
        float tongue = smoothstep(1.0, 0.22, d) * smoothstep(0.0, 0.12, y) * tipClip;
        if (tongue < 0.05) discard;
        // Deep painterly Tiny Glade ember-gold core -> vermilion body -> dark crimson tips (post-bloom safe!)
        vec3 core = vec3(0.92, 0.56, 0.14);
        vec3 mid = vec3(0.76, 0.22, 0.06);
        vec3 tip = vec3(0.36, 0.06, 0.03);
        vec3 col = mix(core, mid, smoothstep(0.06, 0.46, y + d * 0.44));
        col = mix(col, tip, smoothstep(0.42, 0.88, y + d * 0.28));
        float alpha = clamp(tongue * 0.88 * uIntensity, 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
  });
}

function createEventSmokeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uTex: { value: getSoftSmokePuffTexture() },
      uBaseColor: { value: new THREE.Color("#d9cfbf") },
      uTopColor: { value: new THREE.Color("#ece3d4") },
      uOpacity: { value: 0.44 },
      uWind: { value: new THREE.Vector2(1.0, 0.4) },
    },
    vertexShader: /* glsl */ `
      attribute float aPuff;
      attribute vec4 aAnchor;
      uniform float uTime;
      uniform vec2 uWind;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        vUv = uv;
        float seed = fract(sin(dot(aAnchor.xz, vec2(17.1, 31.7))) * 43758.5453);
        float riseSpeed = mix(0.065, 0.115, seed);
        float life = fract(uTime * riseSpeed + aPuff / ${SMOKE_PUFFS.toFixed(1)} + seed);
        vLife = life;

        float h = aAnchor.w * (0.28 + life * 1.12);
        float sway = sin(uTime * 0.75 + seed * 14.0 + life * 4.0) * (1.2 + life * 2.8);
        float drift = pow(life, 1.25) * aAnchor.w * 0.36;
        vec3 center = vec3(
          aAnchor.x + uWind.x * drift + sway * 0.45,
          aAnchor.y + h,
          aAnchor.z + uWind.y * drift + sway * 0.35
        );
        float size = (2.2 + aAnchor.w * 0.16) * (0.48 + life * 1.52);

        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float rot = seed * 6.283 + life * 0.9;
        float c = cos(rot), s = sin(rot);
        vec2 q = vec2(position.x * c - position.y * s, position.x * s + position.y * c);
        vec3 worldPos = center + (right * q.x + up * q.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uTex;
      uniform vec3 uBaseColor;
      uniform vec3 uTopColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying float vLife;
      void main() {
        float mask = texture2D(uTex, vUv).a;
        if (mask < 0.03) discard;
        float env = smoothstep(0.0, 0.16, vLife) * smoothstep(1.0, 0.38, vLife);
        vec3 col = mix(uBaseColor, uTopColor, smoothstep(0.1, 0.85, vLife));
        gl_FragColor = vec4(col, mask * env * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createBannerClothMaterial(primary: string, trim: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPrimary: { value: new THREE.Color(primary) },
      uTrim: { value: new THREE.Color(trim) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float drop = 1.0 - uv.y;
        float wave = sin(uTime * 3.8 + drop * 4.5 + p.x * 2.5) * 0.18 * drop;
        p.z += wave;
        p.x += cos(uTime * 2.7 + drop * 3.0) * 0.06 * drop;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPrimary;
      uniform vec3 uTrim;
      varying vec2 vUv;
      void main() {
        float border = step(vUv.x, 0.11) + step(0.89, vUv.x) + step(vUv.y, 0.09) + step(0.92, vUv.y);
        float cx = abs(vUv.x - 0.5);
        float cy = abs(vUv.y - 0.54);
        float diamond = smoothstep(0.22, 0.18, cx + cy * 0.72);
        vec3 col = mix(uPrimary, uTrim, clamp(border + diamond * 0.9, 0.0, 1.0));
        col *= 0.88 + 0.18 * vUv.y;
        float notch = 1.0 - step(vUv.y, 0.16 * (1.0 - abs(vUv.x - 0.5) * 2.0));
        if (notch < 0.5) discard;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

// ============================================================================
// HISTORICAL EVENT STAGE
// ============================================================================

export class HistoricalEventStage {
  readonly group = new THREE.Group();
  private readonly rig: RomanCharacterRigFactory;
  private readonly armory: RomanArmoryManager;
  private readonly costumes: EventCostumeManager;

  private activeEvent: HistoricalEventDef | null = null;
  private solver: SceneSpatialSolver | null = null;
  private eventCenter = new THREE.Vector3();
  private resolvedVignettes: ResolvedVignetteInfo[] = [];
  private activeVignetteId: string | null = null;

  private progress = 0;
  private playing = true;
  private simTime = 0;
  private reachedHeart = false;
  private actsWitnessed = new Set<number>();
  private completed = false;
  private lastActIndex = -1;
  private lastPlayerDist: number | null = null;

  private actors: StagedActor[] = [];
  private actorById = new Map<string, StagedActor>();
  private flames: FlameAnchor[] = [];
  private smokes: SmokeAnchor[] = [];
  private banners: BannerAnchor[] = [];

  private readonly flameGeo: THREE.BufferGeometry;
  private readonly smokeGeo: THREE.BufferGeometry;
  private readonly poleGeo: THREE.BufferGeometry;
  private readonly clothGeo: THREE.BufferGeometry;
  private readonly brazierGeo: THREE.BufferGeometry;
  private readonly barricadeGeo: THREE.BufferGeometry;
  private readonly propMat: THREE.MeshStandardMaterial;

  private flameMesh: THREE.InstancedMesh | null = null;
  private flameMat: THREE.ShaderMaterial | null = null;
  private smokeMesh: THREE.InstancedMesh | null = null;
  private smokeMat: THREE.ShaderMaterial | null = null;
  private bannerClothMats: THREE.ShaderMaterial[] = [];
  private particlePoints: THREE.Points | null = null;
  private particleMat: THREE.PointsMaterial | null = null;
  private particleOrigins: Float32Array | null = null;
  private beaconRing: THREE.Mesh | null = null;
  private beaconMat: THREE.MeshBasicMaterial | null = null;
  private beaconLight: THREE.PointLight | null = null;
  private stageChildren: THREE.Object3D[] = [];

  private readonly tmpMatrix = new THREE.Matrix4();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpProj = new THREE.Vector3();

  constructor(rig: RomanCharacterRigFactory, armory: RomanArmoryManager) {
    this.rig = rig;
    this.armory = armory;
    this.costumes = new EventCostumeManager(rig.characterMaterial);
    this.group.name = "HistoricalEventStage";
    this.flameGeo = buildFlameBouquetGeometry();
    this.smokeGeo = buildSmokeClusterGeometry();
    this.poleGeo = buildBannerPoleGeometry();
    this.clothGeo = buildBannerClothGeometry();
    this.brazierGeo = buildBrazierGeometry();
    this.barricadeGeo = buildBarricadeGeometry();
    this.propMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.1,
    });
  }

  get currentEvent(): HistoricalEventDef | null {
    return this.activeEvent;
  }

  get spatialSolver(): SceneSpatialSolver | null {
    return this.solver;
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
  }

  setProgress(progress: number): void {
    this.progress = ((progress % 1) + 1) % 1;
    if (this.activeEvent) {
      this.actsWitnessed.add(actIndexForProgress(this.activeEvent, this.progress));
    }
  }

  setActiveVignette(vignetteId: string | null): void {
    this.activeVignetteId = vignetteId;
  }

  jumpToAct(actIndex: number): void {
    const ev = this.activeEvent;
    if (!ev) return;
    const clamped = Math.max(0, Math.min(2, Math.floor(actIndex)));
    this.progress = ev.acts[clamped].start + 0.01;
    this.actsWitnessed.add(clamped);
    this.lastActIndex = clamped;
    this.update(0.016, null);
  }

  restart(): void {
    const ev = this.activeEvent;
    if (!ev) return;
    this.progress = 0;
    this.simTime = 0;
    this.lastActIndex = -1;
    this.actsWitnessed.clear();
    this.actsWitnessed.add(0);
    this.completed = false;
    this.playing = true;
    this.update(0.016, null);
  }

  clearStage(): void {
    this.clear();
  }

  nearestWitness(x: number, z: number, maxDist = 5.5): EventWitnessMatch | null {
    return this.findNearestWitness(x, z, maxDist);
  }

  clear(): void {
    for (const child of this.stageChildren) {
      this.group.remove(child);
    }
    this.stageChildren = [];
    this.actors = [];
    this.actorById.clear();
    this.flames = [];
    this.smokes = [];
    this.banners = [];
    this.resolvedVignettes = [];
    this.activeVignetteId = null;
    this.solver = null;

    if (this.flameMesh) {
      this.flameMesh.dispose();
      this.flameMesh = null;
    }
    if (this.flameMat) {
      this.flameMat.dispose();
      this.flameMat = null;
    }
    if (this.smokeMesh) {
      this.smokeMesh.dispose();
      this.smokeMesh = null;
    }
    if (this.smokeMat) {
      this.smokeMat.dispose();
      this.smokeMat = null;
    }
    for (const m of this.bannerClothMats) m.dispose();
    this.bannerClothMats = [];
    if (this.particlePoints) {
      this.particlePoints.geometry.dispose();
      this.particlePoints = null;
    }
    if (this.particleMat) {
      this.particleMat.dispose();
      this.particleMat = null;
    }
    this.particleOrigins = null;
    if (this.beaconRing) {
      this.beaconRing.geometry.dispose();
      this.beaconRing = null;
    }
    if (this.beaconMat) {
      this.beaconMat.dispose();
      this.beaconMat = null;
    }
    this.beaconLight = null;
    this.activeEvent = null;
    this.progress = 0;
    this.reachedHeart = false;
    this.actsWitnessed.clear();
    this.completed = false;
    this.lastActIndex = -1;
    this.lastPlayerDist = null;
  }

  private addChild(obj: THREE.Object3D): void {
    this.group.add(obj);
    this.stageChildren.push(obj);
  }

  /**
   * Resolves the nominal landmark center in local meters from `city.sites` or `fallbackLatLng`.
   */
  resolveEventCenter(
    ev: HistoricalEventDef,
    city: GeneratedCity,
    planCenter: [number, number]
  ): { x: number; z: number } {
    const site =
      city.sites.find((s) => s.id === ev.landmarkId) ??
      (ev.secondaryLandmarkId
        ? city.sites.find((s) => s.id === ev.secondaryLandmarkId)
        : undefined);
    if (site) return { x: site.x, z: site.z };
    const [x, z] = toLocal(makeFrame(planCenter), ev.fallbackLatLng);
    return { x, z };
  }

  /**
   * Stages a live historical event directly inside the real baked city using `SceneSpatialSolver`
   * (accepts either a full browser `MusedCitySceneController` or a headless `StageWorldBinding`).
   */
  loadEvent(
    ev: HistoricalEventDef,
    ctrl: MusedCitySceneController,
    walkSurface?: WalkSurface
  ): HistoricalEventSnapshot {
    return this.loadEventWithBinding(ev, {
      city: ctrl.city,
      walkSurface: ctrl.walkSurface,
      year: ev.year,
      planCenter: ctrl.plan.center,
      hudWalkSurface: walkSurface,
      ctrl,
    });
  }

  loadEventWithBinding(
    ev: HistoricalEventDef,
    binding: StageWorldBinding
  ): HistoricalEventSnapshot {
    this.clear();
    this.activeEvent = ev;
    this.playing = true;
    this.progress = 0;
    this.simTime = 0;
    this.actsWitnessed.add(0);

    const rawCenter = this.resolveEventCenter(ev, binding.city, binding.planCenter);
    const solver = new SceneSpatialSolver({
      city: binding.city,
      walkSurface: binding.walkSurface,
      year: ev.year,
      region: { x: rawCenter.x, z: rawCenter.z, radius: 220 },
      hudWalkSurface: binding.hudWalkSurface,
      ctrl: binding.ctrl,
    });
    this.solver = solver;

    // For multi-vignette Forum scenes, keep the macro center at the Forum heart;
    // for single-arena events, snap the arena center to the cleanest nearby open paving!
    const isForumVignettes = ev.visual.formation === "forum_vignettes_44bc";
    const arenaCenter = isForumVignettes
      ? { x: rawCenter.x, y: solver.heightAt(rawCenter.x, rawCenter.z), z: rawCenter.z }
      : solver.findClearArena(rawCenter.x, rawCenter.z, 5.2, 46);
    this.eventCenter.set(arenaCenter.x, arenaCenter.y, arenaCenter.z);

    // 1. Reserve all physical stage props FIRST so actors & cameras route cleanly around them
    this.buildStageProps(ev, solver, arenaCenter.x, arenaCenter.z);

    // 2. Build choreography cast & vignettes with bespoke costumes and solver-verified clear spawns
    this.buildCast(ev, solver, arenaCenter.x, arenaCenter.z);

    // 3. Build instanced flames, towering smoke plumes, fluttering banners, particles & beacon
    this.buildVisualLayers(ev);

    // 4. Tick one initial frame so all actors stand grounded, faced, and posed immediately
    this.update(0.016, null);
    return this.getSnapshot()!;
  }

  private getPeerPositions(): ActorPeerPos[] {
    return this.actors.map((a) => ({ id: a.id, x: a.currentX, z: a.currentZ }));
  }

  private spawnActor(opts: {
    id: string;
    name: string;
    roleLabel: string;
    vignetteId?: string | null;
    role: RomanRoleId;
    seed: number;
    x: number;
    z: number;
    faceX: number;
    faceZ: number;
    choreography: ActorChoreographyKind;
    costume?: BespokeCostumeId | null;
    peaceLoadout?: CharacterCombatLoadout | null;
    actionLoadout?: CharacterCombatLoadout | null;
    actionFromAct?: number;
    baseAnim: CharacterAnimState;
    waypoints?: { x: number; z: number }[];
    leaderId?: string;
    followForward?: number;
    followRight?: number;
    focusTargetId?: string;
    glanceTargetId?: string;
    glanceEverySec?: number;
    witnessIndex?: number;
    speechCycleSec?: number;
    speechBeats?: SpeechBeat[];
  }): StagedActor | null {
    const solver = this.solver;
    if (!solver) return null;

    const spot = solver.findClearActorSpot(
      opts.x,
      opts.z,
      0.5,
      24,
      this.getPeerPositions(),
      1.05
    );
    if (!spot) return null;

    const actor = this.rig.createActor(opts.role, opts.seed);
    actor.root.name = `EventActor_${opts.id}`;
    actor.root.position.set(spot.x, spot.y, spot.z);

    const yaw = Math.atan2(opts.faceX - spot.x, opts.faceZ - spot.z);
    actor.root.rotation.y = yaw;

    // Suppress native rural farm tools (sickles/hoes/brooms) on urban staged figures
    // except pastoral shepherds during the 753 BC Founding rite.
    if (this.activeEvent?.visual.formation !== "parilia_rite") {
      actor.setPropVisible(false);
    }

    // Apply bespoke costume first, then optional combat armory gear
    if (opts.costume) {
      this.costumes.applyCostume(actor, opts.costume);
    }
    if (opts.peaceLoadout) {
      this.armory.equipActor(actor, opts.peaceLoadout);
    }

    // Validate every waypoint through the spatial solver so moving actors NEVER target blocked ground
    const resolvedWaypoints: { x: number; z: number }[] = [];
    if (opts.waypoints && opts.waypoints.length > 0) {
      for (const wp of opts.waypoints) {
        const clean = solver.findClearActorSpot(wp.x, wp.z, 0.5, 16);
        if (clean) resolvedWaypoints.push({ x: clean.x, z: clean.z });
      }
    }
    if (resolvedWaypoints.length === 0) {
      resolvedWaypoints.push({ x: spot.x, z: spot.z });
    }

    this.addChild(actor.root);
    const staged: StagedActor = {
      id: opts.id,
      name: opts.name,
      roleLabel: opts.roleLabel,
      vignetteId: opts.vignetteId ?? null,
      actor,
      choreography: opts.choreography,
      costume: opts.costume ?? null,
      peaceLoadout: opts.peaceLoadout ?? null,
      actionLoadout: opts.actionLoadout ?? null,
      actionFromAct: opts.actionFromAct ?? 1,
      usingActionLoadout: false,
      homeX: spot.x,
      homeZ: spot.z,
      waypoints: resolvedWaypoints,
      waypointIndex: resolvedWaypoints.length > 1 ? 1 : 0,
      waypointDir: 1,
      pauseTimer: 0,
      leaderId: opts.leaderId,
      followForward: opts.followForward,
      followRight: opts.followRight,
      focusTargetId: opts.focusTargetId,
      glanceTargetId: opts.glanceTargetId,
      glanceEverySec: opts.glanceEverySec,
      faceX: opts.faceX,
      faceZ: opts.faceZ,
      phase: (opts.seed % 100) * 0.0628,
      baseAnim: opts.baseAnim,
      currentAnim: opts.baseAnim,
      currentX: spot.x,
      currentY: spot.y,
      currentZ: spot.z,
      currentYaw: yaw,
      currentSpeed: 0,
      witnessIndex: opts.witnessIndex ?? -1,
      speechCycleSec: opts.speechCycleSec ?? 16,
      speechBeats: opts.speechBeats ?? [],
    };
    this.actors.push(staged);
    this.actorById.set(staged.id, staged);
    return staged;
  }

  private placeBanner(solver: SceneSpatialSolver, x: number, z: number, yaw: number, scale: number, label: string): void {
    const spot = solver.reservePropSpot(x, z, 0.72 * scale, 4.9 * scale, label, 22);
    if (!spot) return;
    this.banners.push({ x: spot.x, y: spot.y, z: spot.z, yaw, scale });
  }

  private placeBrazier(
    solver: SceneSpatialSolver,
    x: number,
    z: number,
    label: string,
    opts?: { smokeScale?: number; smokeHeight?: number; flameScale?: number; minProgress?: number }
  ): { x: number; y: number; z: number } | null {
    const spot = solver.reservePropSpot(x, z, 0.92, 1.8, label, 22);
    if (!spot) return null;
    const mesh = new THREE.Mesh(this.brazierGeo, this.propMat);
    mesh.position.set(spot.x, spot.y, spot.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.addChild(mesh);

    this.flames.push({
      x: spot.x,
      y: spot.y + 1.18,
      z: spot.z,
      scale: opts?.flameScale ?? 0.65,
      minProgress: opts?.minProgress ?? 0,
      isBonfire: false,
    });
    this.smokes.push({
      x: spot.x,
      y: spot.y + 1.35,
      z: spot.z,
      scale: opts?.smokeScale ?? 0.9,
      height: opts?.smokeHeight ?? 14,
      minProgress: opts?.minProgress ?? 0,
    });
    return { x: spot.x, y: spot.y, z: spot.z };
  }

  private placeBarricade(solver: SceneSpatialSolver, x: number, z: number, yaw: number, label: string): void {
    const spot = solver.reservePropSpot(x, z, 1.65, 1.5, label, 26);
    if (!spot) return;
    const mesh = new THREE.Mesh(this.barricadeGeo, this.propMat);
    mesh.position.set(spot.x, spot.y, spot.z);
    mesh.rotation.y = yaw;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.addChild(mesh);
  }

  private placeFireSite(
    solver: SceneSpatialSolver,
    x: number,
    z: number,
    scale: number,
    smokeHeight: number,
    minProgress: number,
    label: string
  ): void {
    const spot = solver.reservePropSpot(x, z, Math.max(1.2, 0.45 * scale), 3.2, label, 28);
    if (!spot) return;
    this.flames.push({
      x: spot.x,
      y: spot.y + 0.05,
      z: spot.z,
      scale,
      minProgress,
      isBonfire: true,
    });
    this.smokes.push({
      x: spot.x,
      y: spot.y + 0.8,
      z: spot.z,
      scale: 1.45 + scale * 0.25,
      height: smokeHeight,
      minProgress,
    });
  }

  private buildStageProps(
    ev: HistoricalEventDef,
    solver: SceneSpatialSolver,
    cx: number,
    cz: number
  ): void {
    const f = ev.visual.formation;

    // 13 March 44 BC Forum Vignettes reserve their own bespoke altars/hearths inside buildCast
    if (f === "forum_vignettes_44bc") {
      // Two ceremonial Republic banners framing the Via Sacra approaches cleanly
      this.placeBanner(solver, cx - 14, cz + 2, 0.35, 0.95, "forum_banner_w");
      this.placeBanner(solver, cx + 24, cz + 6, -0.35, 0.95, "forum_banner_e");
      return;
    }

    if (f === "fire_spread") {
      // Place all fire plumes & timber barricades cleanly outside the Circus Maximus spina & stalls!
      const offsets: [number, number, number, number, number][] = [
        [18, 18, 4.4, 52, 0.0],
        [-22, 16, 4.0, 48, 0.0],
        [34, -18, 4.6, 56, 0.24],
        [-32, -16, 4.2, 50, 0.28],
        [48, 22, 4.8, 60, 0.44],
        [-44, 24, 4.3, 54, 0.48],
      ];
      offsets.forEach(([ox, oz, scale, sh, mp], idx) => {
        this.placeFireSite(solver, cx + ox, cz + oz, scale, sh, mp, `fire_plume_${idx}`);
      });
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.45;
        this.placeBarricade(solver, cx + Math.cos(a) * 14, cz + Math.sin(a) * 14, a + Math.PI / 2, `fire_barricade_${i}`);
      }
      return;
    }

    if (f === "city_sack") {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        this.placeFireSite(solver, cx + Math.cos(a) * 20, cz + Math.sin(a) * 20, 3.6, 42, i < 2 ? 0 : 0.34, `sack_fire_${i}`);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.7;
        this.placeBarricade(solver, cx + Math.cos(a) * 12, cz + Math.sin(a) * 12, a + Math.PI / 2, `sack_barricade_${i}`);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        this.placeBanner(solver, cx + Math.cos(a) * 15, cz + Math.sin(a) * 15, a, 1.0, `sack_banner_${i}`);
      }
      return;
    }

    if (f === "senate_conspiracy") {
      // Formal Senatorial entrance braziers & pair of standards well clear of the portico clearing
      this.placeBrazier(solver, cx - 5.5, cz - 4.0, "ides_brazier_l", { smokeHeight: 15 });
      this.placeBrazier(solver, cx + 5.5, cz - 4.0, "ides_brazier_r", { smokeHeight: 15 });
      this.placeBanner(solver, cx - 8.5, cz - 6.5, 0.25, 0.95, "ides_banner_l");
      this.placeBanner(solver, cx + 8.5, cz - 6.5, -0.25, 0.95, "ides_banner_r");
      return;
    }

    if (f === "parilia_rite") {
      // Sacred Parilia bonfire hearth at center
      this.placeFireSite(solver, cx, cz, 2.4, 24, 0, "parilia_bonfire");
      this.placeBanner(solver, cx - 7, cz - 5, 0.4, 0.85, "parilia_std_1");
      this.placeBanner(solver, cx + 7, cz - 5, -0.4, 0.85, "parilia_std_2");
      return;
    }

    // Standard ceremonial events (triumph, colosseum, temple vigil, coronation, rally)
    const bannerCount = f === "colosseum_games" ? 6 : 4;
    const bannerR = f === "colosseum_games" ? 20 : 12;
    for (let i = 0; i < bannerCount; i++) {
      const a = (i / bannerCount) * Math.PI * 2 + 0.35;
      this.placeBanner(solver, cx + Math.cos(a) * bannerR, cz + Math.sin(a) * bannerR, a, 1.0, `std_${i}`);
    }
    if (ev.visual.braziers) {
      const brCount = 3;
      for (let i = 0; i < brCount; i++) {
        const a = (i / brCount) * Math.PI * 2 + 0.8;
        this.placeBrazier(solver, cx + Math.cos(a) * 9.5, cz + Math.sin(a) * 9.5, `brazier_${i}`);
      }
    }
  }

  private buildCast(
    ev: HistoricalEventDef,
    solver: SceneSpatialSolver,
    cx: number,
    cz: number
  ): void {
    const f = ev.visual.formation;

    if (f === "forum_vignettes_44bc") {
      this.buildForumVignettes44BC(ev, solver, cx, cz);
      return;
    }

    if (f === "senate_conspiracy") {
      this.buildIdesOfMarchCast(ev, solver, cx, cz);
      return;
    }

    if (f === "triumph_march" || f === "coronation") {
      this.buildTriumphOrCoronationCast(ev, solver, cx, cz, f === "coronation");
      return;
    }

    if (f === "colosseum_games") {
      this.buildColosseumGamesCast(ev, solver, cx, cz);
      return;
    }

    if (f === "fire_spread") {
      this.buildGreatFireCast(ev, solver, cx, cz);
      return;
    }

    if (f === "city_sack") {
      this.buildCitySackCast(ev, solver, cx, cz);
      return;
    }

    // Religious vigil, Parilia founding rite, Capitol rally
    this.buildCivicCeremonyCast(ev, solver, cx, cz);
  }

  // ============================================================================
  // 13 MARCH, 44 BC — FIVE CONCURRENT SCRIPTED FORUM MINI-SCENES
  // ============================================================================

  private buildForumVignettes44BC(
    ev: HistoricalEventDef,
    solver: SceneSpatialSolver,
    forumX: number,
    forumZ: number
  ): void {
    const defs = ev.vignettes ?? [];
    const resolveVignette = (def: EventVignetteDef): ResolvedVignetteInfo => {
      const clear = solver.findClearArena(
        forumX + def.offsetX,
        forumZ + def.offsetZ,
        def.arenaRadius,
        34
      );
      const info: ResolvedVignetteInfo = {
        id: def.id,
        label: def.label,
        shortLabel: def.shortLabel,
        subtitle: def.subtitle,
        x: clear.x,
        y: clear.y,
        z: clear.z,
      };
      this.resolvedVignettes.push(info);
      return info;
    };

    const byId = new Map<string, ResolvedVignetteInfo>();
    for (const def of defs) {
      byId.set(def.id, resolveVignette(def));
    }

    // --- VIGNETTE 1: Caesar & Lictors on the Via Sacra ---
    const v1 = byId.get("caesar-lictor-procession");
    if (v1) {
      const caesarStart = { x: v1.x - 4.5, z: v1.z - 2.0 };
      const caesarEnd = { x: v1.x + 5.5, z: v1.z + 2.5 };
      this.spawnActor({
        id: "v1_caesar",
        name: "Julius Caesar",
        roleLabel: "Dictator Perpetuo",
        vignetteId: v1.id,
        role: "dominus",
        seed: 4401,
        x: caesarStart.x,
        z: caesarStart.z,
        faceX: caesarEnd.x,
        faceZ: caesarEnd.z,
        choreography: "patrol_loop",
        costume: "caesar_toga_picta",
        baseAnim: "walk",
        waypoints: [caesarStart, { x: v1.x, z: v1.z }, caesarEnd],
        witnessIndex: 0,
        speechCycleSec: 21,
        speechBeats: [
          { start: 0.42, end: 0.72, text: "Leave the petition with my scribes—in four days I ride for Parthia." },
          { start: 0.80, end: 0.98, text: "Tell the Senate we convene in Pompey's Curia on the Ides." },
        ],
      });

      const lictorOffsets: [number, number, string][] = [
        [2.2, -1.25, "First Lictor"],
        [2.2, 1.25, "Second Lictor"],
        [-1.9, 1.15, "Rear Lictor"],
      ];
      lictorOffsets.forEach(([fwd, right, title], idx) => {
        this.spawnActor({
          id: `v1_lictor_${idx}`,
          name: title,
          roleLabel: "Lictor",
          vignetteId: v1.id,
          role: "vilicus",
          seed: 4410 + idx,
          x: caesarStart.x + fwd,
          z: caesarStart.z + right,
          faceX: caesarEnd.x,
          faceZ: caesarEnd.z,
          choreography: "escort_follower",
          costume: "lictor_fasces",
          baseAnim: "walk",
          leaderId: "v1_caesar",
          followForward: fwd,
          followRight: right,
          speechCycleSec: 21,
          speechBeats:
            idx === 0
              ? [{ start: 0.04, end: 0.24, text: "Clear the Via Sacra! Make way for the Dictator Perpetuo!" }]
              : [],
        });
      });

      // Two bowing Forum petitioners flanking the Via Sacra
      this.spawnActor({
        id: "v1_petitioner_1",
        name: "Gaius Oppius",
        roleLabel: "Grain Petitioner",
        vignetteId: v1.id,
        role: "cellarius",
        seed: 4418,
        x: v1.x + 0.5,
        z: v1.z + 3.6,
        faceX: v1.x,
        faceZ: v1.z,
        choreography: "crowd_listener",
        costume: "citizen_tablet",
        baseAnim: "wave",
        focusTargetId: "v1_caesar",
        speechCycleSec: 21,
        speechBeats: [{ start: 0.24, end: 0.42, text: "Caesar! A petition from the grain guild of Ostia!" }],
      });
      this.spawnActor({
        id: "v1_petitioner_2",
        name: "Cornelia",
        roleLabel: "Forum Matron",
        vignetteId: v1.id,
        role: "vilica",
        seed: 4419,
        x: v1.x - 0.5,
        z: v1.z - 3.6,
        faceX: v1.x,
        faceZ: v1.z,
        choreography: "crowd_listener",
        baseAnim: "chat",
        focusTargetId: "v1_caesar",
      });
    }

    // --- VIGNETTE 2: Brutus & Cassius's Whispered Pact ---
    const v2 = byId.get("conspirators-huddle");
    if (v2) {
      const huddleCast: {
        id: string;
        name: string;
        role: string;
        angle: number;
        costume: BespokeCostumeId;
        beats: SpeechBeat[];
      }[] = [
        {
          id: "v2_brutus",
          name: "Marcus Brutus",
          role: "Praetor Urbanus",
          angle: 0.2,
          costume: "orator_scroll",
          beats: [{ start: 0.34, end: 0.64, text: "Not here before the people—at Pompey's Curia on the Ides." }],
        },
        {
          id: "v2_cassius",
          name: "Gaius Cassius",
          role: "Conspirator",
          angle: 1.75,
          costume: "senator_praetexta",
          beats: [{ start: 0.04, end: 0.32, text: "He sails for Parthia in four days, Brutus. Now or never." }],
        },
        {
          id: "v2_casca",
          name: "Servilius Casca",
          role: "Tribune",
          angle: 3.35,
          costume: "senator_praetexta",
          beats: [{ start: 0.66, end: 0.94, text: "Keep your voice low—his lictors are crossing the stones!" }],
        },
        {
          id: "v2_decimus",
          name: "Decimus Brutus",
          role: "Senator",
          angle: 4.9,
          costume: "citizen_tablet",
          beats: [],
        },
      ];
      huddleCast.forEach((c, idx) => {
        const r = 1.65;
        this.spawnActor({
          id: c.id,
          name: c.name,
          roleLabel: c.role,
          vignetteId: v2.id,
          role: "dominus",
          seed: 4430 + idx,
          x: v2.x + Math.cos(c.angle) * r,
          z: v2.z + Math.sin(c.angle) * r,
          faceX: v2.x,
          faceZ: v2.z,
          choreography: "huddle_speaker",
          costume: c.costume,
          baseAnim: idx === 0 ? "inspect_tablet" : "chat",
          glanceTargetId: "v1_caesar",
          glanceEverySec: 6.5 + idx * 1.3,
          speechCycleSec: 18,
          speechBeats: c.beats,
        });
      });
    }

    // --- VIGNETTE 3: Spurinna & Vestals at Vesta's Smoking Tripod Altar ---
    const v3 = byId.get("spurinna-vesta-omen");
    if (v3) {
      const altar = this.placeBrazier(solver, v3.x, v3.z, "vesta_tripod_altar", {
        smokeScale: 1.05,
        smokeHeight: 18,
        flameScale: 0.72,
      });
      const ax = altar?.x ?? v3.x;
      const az = altar?.z ?? v3.z;

      this.spawnActor({
        id: "v3_spurinna",
        name: "Haruspex Spurinna",
        roleLabel: "Soothsayer",
        vignetteId: v3.id,
        role: "dominus",
        seed: 4450,
        x: ax - 2.1,
        z: az + 0.6,
        faceX: ax,
        faceZ: az,
        choreography: "ritual_officiant",
        costume: "haruspex_priest",
        baseAnim: "inspect_tablet",
        witnessIndex: 1,
        speechCycleSec: 19,
        speechBeats: [
          { start: 0.34, end: 0.68, text: "No heart in the sacrificial bull! Beware the Ides of March!" },
        ],
      });
      this.spawnActor({
        id: "v3_vestal_1",
        name: "Vestalis Maxima",
        roleLabel: "Vestal Virgin",
        vignetteId: v3.id,
        role: "vilica",
        seed: 4451,
        x: ax + 1.9,
        z: az - 1.2,
        faceX: ax,
        faceZ: az,
        choreography: "ritual_officiant",
        costume: "vestal_virgin",
        baseAnim: "scatter_feed",
        speechCycleSec: 19,
        speechBeats: [
          { start: 0.04, end: 0.30, text: "The sacred hearth flickers dark—the omens trouble Vesta's temple." },
        ],
      });
      this.spawnActor({
        id: "v3_vestal_2",
        name: "Licinia",
        roleLabel: "Vestal Virgin",
        vignetteId: v3.id,
        role: "vilica",
        seed: 4452,
        x: ax + 1.8,
        z: az + 1.4,
        faceX: ax,
        faceZ: az,
        choreography: "ritual_officiant",
        costume: "vestal_virgin",
        baseAnim: "chat",
      });
      this.spawnActor({
        id: "v3_citizen",
        name: "Livia Tertia",
        roleLabel: "Witness",
        vignetteId: v3.id,
        role: "aquaria",
        seed: 4453,
        x: ax - 0.3,
        z: az + 2.8,
        faceX: ax - 1.6,
        faceZ: az + 0.4,
        choreography: "crowd_listener",
        baseAnim: "chat",
        focusTargetId: "v3_spurinna",
        speechCycleSec: 19,
        speechBeats: [
          { start: 0.72, end: 0.96, text: "Did you hear the soothsayer? Only two days till the Ides..." },
        ],
      });
    }

    // --- VIGNETTE 4: Cicero & Citizens Debating Before the Rostra ---
    const v4 = byId.get("cicero-rostra-debate");
    if (v4) {
      this.spawnActor({
        id: "v4_cicero",
        name: "Marcus Tullius Cicero",
        roleLabel: "Roman Orator",
        vignetteId: v4.id,
        role: "dominus",
        seed: 4460,
        x: v4.x - 1.4,
        z: v4.z,
        faceX: v4.x + 2.5,
        faceZ: v4.z,
        choreography: "orator_pacer",
        costume: "orator_scroll",
        baseAnim: "wave",
        waypoints: [
          { x: v4.x - 1.4, z: v4.z - 1.3 },
          { x: v4.x - 1.4, z: v4.z + 1.3 },
        ],
        witnessIndex: 2,
        speechCycleSec: 20,
        speechBeats: [
          { start: 0.04, end: 0.36, text: "Citizens! A Republic lives not by one man's mercy, but by law!" },
          { start: 0.68, end: 0.96, text: "Bread bought with liberty is the dearest loaf in Rome!" },
        ],
      });
      const listenerRoles: [RomanRoleId, string, BespokeCostumeId | null, SpeechBeat[]][] = [
        ["dominus", "Quintus", "senator_praetexta", []],
        ["cellarius", "Marcus Faber", "citizen_tablet", [{ start: 0.38, end: 0.65, text: "Yet Caesar fed the hungry and settled the veterans!" }]],
        ["vilica", "Aemilia", null, []],
        ["agricola", "Lucius", null, []],
      ];
      listenerRoles.forEach(([role, name, costume, beats], idx) => {
        const a = -0.78 + (idx / 3) * 1.56;
        const r = 3.2;
        this.spawnActor({
          id: `v4_listener_${idx}`,
          name,
          roleLabel: "Forum Citizen",
          vignetteId: v4.id,
          role,
          seed: 4465 + idx,
          x: v4.x - 1.2 + Math.cos(a) * r,
          z: v4.z + Math.sin(a) * r,
          faceX: v4.x - 1.4,
          faceZ: v4.z,
          choreography: "crowd_listener",
          costume,
          baseAnim: idx % 2 === 0 ? "chat" : "wave",
          focusTargetId: "v4_cicero",
          speechCycleSec: 20,
          speechBeats: beats,
        });
      });
    }

    // --- VIGNETTE 5: Aurelia's Warm Loaves & Forum Gossip ---
    const v5 = byId.get("aurelia-bread-gossip");
    if (v5) {
      const hearth = this.placeBrazier(solver, v5.x - 1.6, v5.z - 1.4, "aurelia_hearth", {
        smokeScale: 0.85,
        smokeHeight: 16,
        flameScale: 0.55,
      });
      const bx = hearth ? hearth.x + 1.6 : v5.x;
      const bz = hearth ? hearth.z + 1.4 : v5.z;

      this.spawnActor({
        id: "v5_aurelia",
        name: "Aurelia",
        roleLabel: "Forum Baker",
        vignetteId: v5.id,
        role: "vilica",
        seed: 4480,
        x: bx,
        z: bz,
        faceX: bx + 2.0,
        faceZ: bz + 1.0,
        choreography: "bakery_host",
        costume: "baker_bread_basket",
        baseAnim: "wave",
        witnessIndex: 0,
        speechCycleSec: 18,
        speechBeats: [
          { start: 0.04, end: 0.36, text: "Fresh spelt loaves—still warm from the Subura brick oven!" },
          { start: 0.68, end: 0.96, text: "Watch Caesar's lictors and Brutus's huddle—all Rome is buzzing!" },
        ],
      });
      this.spawnActor({
        id: "v5_shopper",
        name: "Titus Pistor",
        roleLabel: "Forum Shopper",
        vignetteId: v5.id,
        role: "agricola",
        seed: 4481,
        x: bx + 1.9,
        z: bz + 0.8,
        faceX: bx,
        faceZ: bz,
        choreography: "crowd_listener",
        baseAnim: "chat",
        focusTargetId: "v5_aurelia",
        speechCycleSec: 18,
        speechBeats: [
          { start: 0.38, end: 0.66, text: "Save two loaves for the Ides—everyone's talking about the Senate!" },
        ],
      });
      this.spawnActor({
        id: "v5_child",
        name: "Julia",
        roleLabel: "Roman Child",
        vignetteId: v5.id,
        role: "puella",
        seed: 4482,
        x: bx + 1.2,
        z: bz + 2.0,
        faceX: bx,
        faceZ: bz,
        choreography: "crowd_listener",
        baseAnim: "crouch_admire",
        focusTargetId: "v5_aurelia",
      });
    }
  }

  // ============================================================================
  // 15 MARCH, 44 BC — THE IDES OF MARCH (BEAT-TIMED DAGGERS, COLLAPSE, FLIGHT!)
  // ============================================================================

  private buildIdesOfMarchCast(
    ev: HistoricalEventDef,
    solver: SceneSpatialSolver,
    cx: number,
    cz: number
  ): void {
    // Julius Caesar in bespoke purple toga picta + golden laurel wreath
    this.spawnActor({
      id: "ides_caesar",
      name: "Julius Caesar",
      roleLabel: "Dictator Perpetuo",
      role: "dominus",
      seed: 1501,
      x: cx,
      z: cz,
      faceX: cx,
      faceZ: cz + 4,
      choreography: "caesar_ides",
      costume: "caesar_toga_picta",
      baseAnim: "chat",
      speechCycleSec: ev.durationSec,
      speechBeats: [
        { start: 0.04, end: 0.28, act: 0, text: "The Ides of March are come—what petition brings you so close, Cimber?" },
        { start: 0.35, end: 0.50, act: 1, text: "Ista quidem vis est! Why this violence?!" },
      ],
    });

    // 6 conspirators: peaceful senators in Act I (NO weapons!) -> draw iron `pugio` daggers in Act II!
    const conspiratorNames = ["Marcus Brutus", "Gaius Cassius", "Servilius Casca", "Tillius Cimber", "Decimus Brutus", "Trebonius"];
    const daggerLoadout: CharacterCombatLoadout = { ...EMPTY_LOADOUT, mainHand: "pugio" };
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const startR = 3.4;
      this.spawnActor({
        id: `ides_consp_${i}`,
        name: conspiratorNames[i],
        roleLabel: "Senator",
        role: "dominus",
        seed: 1510 + i,
        x: cx + Math.cos(a) * startR,
        z: cz + Math.sin(a) * startR,
        faceX: cx,
        faceZ: cz,
        choreography: "conspirator_ides",
        costume: "senator_praetexta",
        peaceLoadout: EMPTY_LOADOUT,
        actionLoadout: daggerLoadout,
        actionFromAct: 1,
        baseAnim: "chat",
        focusTargetId: "ides_caesar",
        speechCycleSec: ev.durationSec,
        speechBeats:
          i === 0
            ? [
                { start: 0.48, end: 0.66, act: 1, text: "Strike for the Republic!" },
                { start: 0.70, end: 0.94, act: 2, text: "Liberty! The tyrant is dead—to the Capitol!" },
              ]
            : i === 2
              ? [{ start: 0.35, end: 0.47, act: 1, text: "Brothers, help!" }]
              : [],
      });
    }

    // 6 bystander senators who witness in Act I and flee smoothly to clear refuge spots in Act II/III
    const witnessNames = [
      "Publius Servilius",
      "Lucius Cornelius Balbus",
      "Aulus Hirtius",
      "Gaius Oppius",
      "Marcus Valerius Messalla",
      "Quintus Cornificius",
    ];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.85;
      const sx = cx + Math.cos(a) * 6.5;
      const sz = cz + Math.sin(a) * 6.5;
      const fleeX = cx + Math.cos(a) * 16.5;
      const fleeZ = cz + Math.sin(a) * 16.5;
      this.spawnActor({
        id: `ides_witness_${i}`,
        name: witnessNames[i] ?? "Publius Servilius",
        roleLabel: "Senator",
        role: i % 2 === 0 ? "dominus" : "vilicus",
        seed: 1530 + i,
        x: sx,
        z: sz,
        faceX: cx,
        faceZ: cz,
        choreography: "evacuee_runner",
        costume: "senator_praetexta",
        baseAnim: "chat",
        waypoints: [
          { x: sx, z: sz },
          { x: fleeX, z: fleeZ },
        ],
        focusTargetId: "ides_caesar",
        witnessIndex: i < 2 ? i : -1,
        speechCycleSec: ev.durationSec,
        speechBeats:
          i === 0
            ? [{ start: 0.40, end: 0.68, act: 1, text: "By the gods—daggers in the Senate! Run to the portico!" }]
            : [],
      });
    }
  }

  // ============================================================================
  // CONSTANTINE'S TRIUMPH (AD 312) & CHARLEMAGNE'S CORONATION (AD 800)
  // ============================================================================

  private buildTriumphOrCoronationCast(
    ev: HistoricalEventDef,
    _solver: SceneSpatialSolver,
    cx: number,
    cz: number,
    isMedieval: boolean
  ): void {
    const legLoadout: CharacterCombatLoadout = {
      mainHand: isMedieval ? "spatha" : "pilum",
      offHand: isMedieval ? "parma_gladiator" : "scutum_imperial",
      head: "galea_imperialis",
      chest: isMedieval ? "lorica_hamata" : "lorica_segmentata",
      legs: "cingulum_militare",
      feet: "caligae",
    };

    // Hero leader marching smoothly back-and-forth along the ceremonial Via Sacra / nave promenade
    const startX = cx - 8;
    const endX = cx + 8;
    this.spawnActor({
      id: "triumph_leader",
      name: isMedieval ? "Charlemagne" : "Emperor Constantine",
      roleLabel: isMedieval ? "Emperor of the Romans" : "Augustus",
      role: "dominus",
      seed: 3120,
      x: startX,
      z: cz,
      faceX: endX,
      faceZ: cz,
      choreography: "patrol_loop",
      costume: isMedieval ? "emperor_purple" : "caesar_toga_picta",
      baseAnim: "walk",
      waypoints: [
        { x: startX, z: cz },
        { x: cx, z: cz },
        { x: endX, z: cz },
      ],
      speechCycleSec: 22,
      speechBeats: [
        {
          start: 0.25,
          end: 0.65,
          text: isMedieval
            ? "By God's grace we accept the crown and peace of Rome!"
            : "Citizens of Rome—the tyrant is broken at the Milvian Bridge!",
        },
      ],
    });

    // 4 disciplined legionary / Frankish guards escorting the leader (zero teleporting!)
    const offsets: [number, number][] = [
      [2.6, -1.6],
      [2.6, 1.6],
      [-2.4, -1.6],
      [-2.4, 1.6],
    ];
    offsets.forEach(([fwd, right], idx) => {
      this.spawnActor({
        id: `triumph_guard_${idx}`,
        name: isMedieval ? "Frankish Paladin" : "Legionary Vanguard",
        roleLabel: isMedieval ? "Paladin" : "Legionary",
        role: "vilicus",
        seed: 3130 + idx,
        x: startX + fwd,
        z: cz + right,
        faceX: endX,
        faceZ: cz,
        choreography: "escort_follower",
        peaceLoadout: legLoadout,
        baseAnim: "combat_walk",
        leaderId: "triumph_leader",
        followForward: fwd,
        followRight: right,
      });
    });

    // Herald proclaiming the triumph
    this.spawnActor({
      id: "triumph_herald",
      name: ev.eyewitnessLines[0]?.name ?? "Imperial Herald",
      roleLabel: ev.eyewitnessLines[0]?.role ?? "Herald",
      role: "dominus",
      seed: 3145,
      x: cx,
      z: cz - 5.2,
      faceX: cx,
      faceZ: cz,
      choreography: "orator_pacer",
      costume: isMedieval ? "medieval_herald" : "orator_scroll",
      baseAnim: "wave",
      waypoints: [
        { x: cx - 1.5, z: cz - 5.2 },
        { x: cx + 1.5, z: cz - 5.2 },
      ],
      witnessIndex: 0,
      speechCycleSec: 22,
      speechBeats: [
        {
          start: 0.02,
          end: 0.24,
          text: isMedieval ? "Long life and victory to Charles, crowned by God!" : "Hail Constantine! Liberator of the Eternal City!",
        },
      ],
    });

    // 8 cheering citizens lining BOTH sides cleanly
    const crowdRoles: RomanRoleId[] = ["vilica", "cellarius", "aquaria", "agricola", "dominus", "puella", "vilica", "pastor"];
    for (let i = 0; i < 8; i++) {
      const side = i < 4 ? -1 : 1;
      const col = i % 4;
      const sx = cx - 6.0 + col * 4.0;
      const sz = cz + side * 4.8;
      this.spawnActor({
        id: `triumph_crowd_${i}`,
        name: i === 4 ? (ev.eyewitnessLines[1]?.name ?? "Citizen") : "Roman Citizen",
        roleLabel: "Spectator",
        role: crowdRoles[i],
        seed: 3150 + i,
        x: sx,
        z: sz,
        faceX: sx,
        faceZ: cz,
        choreography: "crowd_listener",
        costume: i === 4 ? "baker_bread_basket" : null,
        baseAnim: i % 2 === 0 ? "wave" : "chat",
        focusTargetId: "triumph_leader",
        witnessIndex: i === 4 ? 1 : -1,
      });
    }
  }

  // ============================================================================
  // COLOSSEUM OPENING GAMES (AD 80) — SYNCHRONIZED GLADIATOR DUELS
  // ============================================================================

  private buildColosseumGamesCast(
    ev: HistoricalEventDef,
    _solver: SceneSpatialSolver,
    cx: number,
    cz: number
  ): void {
    const murmillo: CharacterCombatLoadout = {
      mainHand: "gladius_pompeii",
      offHand: "scutum_imperial",
      head: "cassis_murmillo",
      chest: "subarmalis",
      legs: "balteus_gladiator",
      feet: "ocreae_ferreae",
    };
    const retiarius: CharacterCombatLoadout = {
      mainHand: "trident",
      offHand: "retiarius_net",
      head: null,
      chest: "subarmalis",
      legs: "balteus_gladiator",
      feet: "caligae",
    };

    // 3 pairs of gladiators spaced cleanly with 1.55 m reach between each duelist!
    const pairCenters: [number, number][] = [
      [cx, cz],
      [cx - 6.5, cz + 4.5],
      [cx + 6.5, cz - 4.0],
    ];
    pairCenters.forEach(([px, pz], idx) => {
      const idA = `glad_a_${idx}`;
      const idB = `glad_b_${idx}`;
      this.spawnActor({
        id: idA,
        name: idx === 0 ? "Priscus" : `Murmillo ${idx + 1}`,
        roleLabel: "Murmillo",
        role: "agricola",
        seed: 8010 + idx * 2,
        x: px - 0.85,
        z: pz,
        faceX: px + 0.85,
        faceZ: pz,
        choreography: "duelist_pair",
        peaceLoadout: murmillo,
        baseAnim: "combat_slash_1",
        focusTargetId: idB,
        speechCycleSec: 20,
        speechBeats: idx === 0 ? [{ start: 0.1, end: 0.35, text: "Ave Titus! For the palm of the Flavian sand!" }] : [],
      });
      this.spawnActor({
        id: idB,
        name: idx === 0 ? "Verus" : `Retiarius ${idx + 1}`,
        roleLabel: "Retiarius",
        role: "bubulcus",
        seed: 8011 + idx * 2,
        x: px + 0.85,
        z: pz,
        faceX: px - 0.85,
        faceZ: pz,
        choreography: "duelist_pair",
        peaceLoadout: retiarius,
        baseAnim: "combat_thrust",
        focusTargetId: idA,
      });
    });

    // Lanista announcer & roaring spectators
    this.spawnActor({
      id: "col_lanista",
      name: ev.eyewitnessLines[0]?.name ?? "Arena Lanista",
      roleLabel: "Lanista",
      role: "dominus",
      seed: 8040,
      x: cx,
      z: cz - 6.2,
      faceX: cx,
      faceZ: cz,
      choreography: "orator_pacer",
      costume: "orator_scroll",
      baseAnim: "wave",
      waypoints: [
        { x: cx - 1.4, z: cz - 6.2 },
        { x: cx + 1.4, z: cz - 6.2 },
      ],
      witnessIndex: 0,
      speechCycleSec: 18,
      speechBeats: [{ start: 0.42, end: 0.78, text: "A hundred days of games! Step onto the sand if you dare!" }],
    });

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      this.spawnActor({
        id: `col_fan_${i}`,
        name: i === 0 ? (ev.eyewitnessLines[1]?.name ?? "Martialis") : "Spectator",
        roleLabel: "Spectator",
        role: i % 2 === 0 ? "vilica" : "cellarius",
        seed: 8050 + i,
        x: cx + Math.cos(a) * 10.5,
        z: cz + Math.sin(a) * 10.5,
        faceX: cx,
        faceZ: cz,
        choreography: "crowd_listener",
        baseAnim: "wave",
        focusTargetId: "glad_a_0",
        witnessIndex: i === 0 ? 1 : -1,
      });
    }
  }

  // ============================================================================
  // GREAT FIRE OF AD 64 — TORCHBEARING VIGILES & OBSTACLE-STEERED EVACUEES
  // ============================================================================

  private buildGreatFireCast(
    ev: HistoricalEventDef,
    _solver: SceneSpatialSolver,
    cx: number,
    cz: number
  ): void {
    // 5 Vigiles fire-watchmen with flickering handheld torches patrolling firebreak lines
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p1 = { x: cx + Math.cos(a) * 6.5, z: cz + Math.sin(a) * 6.5 };
      const p2 = { x: cx + Math.cos(a + 0.7) * 12.5, z: cz + Math.sin(a + 0.7) * 12.5 };
      this.spawnActor({
        id: `fire_vigil_${i}`,
        name: i === 0 ? (ev.eyewitnessLines[0]?.name ?? "Vigiles Watchman") : `Vigiles ${i + 1}`,
        roleLabel: "Vigiles",
        role: "vilicus",
        seed: 6410 + i,
        x: p1.x,
        z: p1.z,
        faceX: p2.x,
        faceZ: p2.z,
        choreography: "vigil_runner",
        costume: "torchbearer_vigil",
        baseAnim: "walk",
        waypoints: [p1, p2],
        witnessIndex: i === 0 ? 0 : -1,
        speechCycleSec: 17,
        speechBeats:
          i === 0
            ? [
                { start: 0.05, end: 0.42, text: "Clear the Circus lane! Pull down the timber eaves—hold the firebreak!" },
              ]
            : [],
      });
    }

    // 6 evacuating citizens running between clear safe zones (smooth turn-around, zero teleports!)
    const roles: RomanRoleId[] = ["vilica", "aquaria", "cellarius", "agricola", "puella", "dominus"];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.35;
      const p1 = { x: cx + Math.cos(a) * 9.0, z: cz + Math.sin(a) * 9.0 };
      const p2 = { x: cx + Math.cos(a) * 18.0, z: cz + Math.sin(a) * 18.0 };
      this.spawnActor({
        id: `fire_flee_${i}`,
        name: i === 0 ? (ev.eyewitnessLines[1]?.name ?? "Marcia Tertia") : "Roman Citizen",
        roleLabel: "Evacuee",
        role: roles[i],
        seed: 6430 + i,
        x: p1.x,
        z: p1.z,
        faceX: p2.x,
        faceZ: p2.z,
        choreography: "evacuee_runner",
        baseAnim: "walk",
        waypoints: [p1, p2],
        witnessIndex: i === 0 ? 1 : -1,
        speechCycleSec: 17,
        speechBeats:
          i === 0
            ? [{ start: 0.48, end: 0.85, text: "The oil stalls went up like dry straw—head for the river bank!" }]
            : [],
      });
    }
  }

  // ============================================================================
  // CITY SACK (390 BC GAULS & AD 410 ALARIC)
  // ============================================================================

  private buildCitySackCast(
    ev: HistoricalEventDef,
    _solver: SceneSpatialSolver,
    cx: number,
    cz: number
  ): void {
    const raiderLoadout: CharacterCombatLoadout = {
      mainHand: "spatha",
      offHand: "parma_gladiator",
      head: "galea_imperialis",
      chest: "lorica_hamata",
      legs: "cingulum_militare",
      feet: "caligae",
    };
    const defenderLoadout: CharacterCombatLoadout = {
      mainHand: "gladius_pompeii",
      offHand: "scutum_imperial",
      head: "cassis_murmillo",
      chest: "lorica_squamata",
      legs: "cingulum_militare",
      feet: "caligae",
    };

    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const bx = cx + Math.cos(a) * 5.2;
      const bz = cz + Math.sin(a) * 5.2;
      const idR = `sack_raider_${i}`;
      const idD = `sack_def_${i}`;
      this.spawnActor({
        id: idR,
        name: ev.year < 0 ? "Senone Warrior" : "Gothic Raider",
        roleLabel: "Raider",
        role: "bubulcus",
        seed: 4100 + i * 2,
        x: bx - 0.85,
        z: bz,
        faceX: bx + 0.85,
        faceZ: bz,
        choreography: "duelist_pair",
        peaceLoadout: raiderLoadout,
        baseAnim: "combat_heavy",
        focusTargetId: idD,
        speechCycleSec: 18,
        speechBeats:
          i === 0
            ? [{ start: 0.1, end: 0.45, text: ev.year < 0 ? "Vae victis! Woe to the conquered!" : "Through the Salarian Gate! Spare the basilicas!" }]
            : [],
      });
      this.spawnActor({
        id: idD,
        name: i === 0 ? (ev.eyewitnessLines[0]?.name ?? "Roman Defender") : "Gate Guard",
        roleLabel: "Defender",
        role: "vilicus",
        seed: 4101 + i * 2,
        x: bx + 0.85,
        z: bz,
        faceX: bx - 0.85,
        faceZ: bz,
        choreography: "duelist_pair",
        peaceLoadout: defenderLoadout,
        baseAnim: "combat_block",
        focusTargetId: idR,
        witnessIndex: i === 0 ? 0 : -1,
      });
    }

    // 4 fleeing citizens + 2 torchbearers
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.5;
      const p1 = { x: cx + Math.cos(a) * 9.5, z: cz + Math.sin(a) * 9.5 };
      const p2 = { x: cx + Math.cos(a) * 16.5, z: cz + Math.sin(a) * 16.5 };
      this.spawnActor({
        id: `sack_civ_${i}`,
        name: i === 0 ? (ev.eyewitnessLines[1]?.name ?? "Citizen") : "Citizen",
        roleLabel: "Refugee",
        role: i % 2 === 0 ? "vilica" : "aquaria",
        seed: 4130 + i,
        x: p1.x,
        z: p1.z,
        faceX: p2.x,
        faceZ: p2.z,
        choreography: "evacuee_runner",
        costume: i === 1 ? "torchbearer_vigil" : null,
        baseAnim: "walk",
        waypoints: [p1, p2],
        witnessIndex: i === 0 ? 1 : -1,
      });
    }
  }

  // ============================================================================
  // CIVIC / SACRED RITES (753 BC FOUNDING, AD 391 TEMPLES CLOSED, AD 1347 COLA)
  // ============================================================================

  private buildCivicCeremonyCast(
    ev: HistoricalEventDef,
    _solver: SceneSpatialSolver,
    cx: number,
    cz: number
  ): void {
    const f = ev.visual.formation;
    const isFounding = f === "parilia_rite";
    const isTemples = f === "temple_vigil";
    const isRally = f === "capitol_rally";

    this.spawnActor({
      id: "cer_leader",
      name: isFounding ? "Romulus" : isRally ? "Cola di Rienzo" : "Imperial Prefect",
      roleLabel: isFounding ? "Founder" : isRally ? "Tribune of Rome" : "Prefect",
      role: isFounding ? "pastor" : "dominus",
      seed: 7530,
      x: cx,
      z: cz - 3.0,
      faceX: cx,
      faceZ: cz + 3.0,
      choreography: "orator_pacer",
      costume: isFounding ? "haruspex_priest" : isRally ? "medieval_herald" : "orator_scroll",
      baseAnim: "wave",
      waypoints: [
        { x: cx - 1.5, z: cz - 3.0 },
        { x: cx + 1.5, z: cz - 3.0 },
      ],
      witnessIndex: 0,
      speechCycleSec: 20,
      speechBeats: [
        {
          start: 0.08,
          end: 0.46,
          text: isFounding
            ? "Here we cut the pomerium furrow—Rome shall endure forever!"
            : isRally
              ? "Romans! Rise for the Good Estate and peace upon the Capitol!"
              : "By decree of Emperor Theodosius, the old altars fall silent.",
        },
      ],
    });

    const count = 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.2;
      const r = isFounding ? 4.4 : 5.2;
      const costume: BespokeCostumeId | null =
        isTemples && i < 3
          ? "vestal_virgin"
          : isRally && i < 2
            ? "medieval_herald"
            : i % 3 === 0
              ? "citizen_tablet"
              : null;
      this.spawnActor({
        id: `cer_crowd_${i}`,
        name: i === 0 ? (ev.eyewitnessLines[1]?.name ?? "Citizen") : "Participant",
        roleLabel: isTemples && i < 3 ? "Vestal Virgin" : "Citizen",
        role: isFounding ? (i % 2 === 0 ? "pastor" : "aquaria") : (i % 2 === 0 ? "vilica" : "dominus"),
        seed: 7540 + i,
        x: cx + Math.cos(a) * r,
        z: cz + Math.sin(a) * r,
        faceX: cx,
        faceZ: cz - 2.0,
        choreography: isTemples && i < 3 ? "ritual_officiant" : "crowd_listener",
        costume,
        baseAnim: isTemples && i < 3 ? "scatter_feed" : i % 2 === 0 ? "wave" : "chat",
        focusTargetId: "cer_leader",
        witnessIndex: i === 0 ? 1 : -1,
        speechCycleSec: 20,
        speechBeats:
          i === 0
            ? [
                {
                  start: 0.54,
                  end: 0.90,
                  text: isTemples
                    ? "For a thousand years Vesta's hearth never died until tonight..."
                    : isFounding
                      ? "Twelve vultures over the Palatine! The gods favor Romulus!"
                      : "Long live the Tribune of the Roman people!",
                },
              ]
            : [],
      });
    }
  }

  private buildVisualLayers(ev: HistoricalEventDef): void {
    // 1. Painterly NormalBlending Flame bouquets
    if (this.flames.length > 0 && ev.visual.fireIntensity > 0.01) {
      this.flameMat = createFlameMaterial();
      this.flameMat.uniforms.uIntensity.value = ev.visual.fireIntensity;
      this.flameMesh = new THREE.InstancedMesh(this.flameGeo, this.flameMat, this.flames.length);
      this.flameMesh.frustumCulled = false;
      this.flameMesh.renderOrder = 3;
      this.addChild(this.flameMesh);
    }

    // 2. Towering Gouache Smoke plumes
    if (this.smokes.length > 0) {
      this.smokeMat = createEventSmokeMaterial();
      if (ev.visual.smokeKind === "conflagration") {
        this.smokeMat.uniforms.uBaseColor.value.set("#362b26");
        this.smokeMat.uniforms.uTopColor.value.set("#725e52");
        this.smokeMat.uniforms.uOpacity.value = 0.68;
      } else if (ev.visual.smokeKind === "bonfire") {
        this.smokeMat.uniforms.uBaseColor.value.set("#b69f84");
        this.smokeMat.uniforms.uTopColor.value.set("#e2d4be");
        this.smokeMat.uniforms.uOpacity.value = 0.52;
      } else {
        this.smokeMat.uniforms.uBaseColor.value.set("#ddd3c4");
        this.smokeMat.uniforms.uTopColor.value.set("#f2ebde");
        this.smokeMat.uniforms.uOpacity.value = 0.42;
      }
      const instGeo = this.smokeGeo.clone();
      const anchors = new Float32Array(this.smokes.length * 4);
      for (let i = 0; i < this.smokes.length; i++) {
        const s = this.smokes[i];
        anchors[i * 4] = s.x;
        anchors[i * 4 + 1] = s.y;
        anchors[i * 4 + 2] = s.z;
        anchors[i * 4 + 3] = s.height;
      }
      instGeo.setAttribute("aAnchor", new THREE.InstancedBufferAttribute(anchors, 4));
      this.smokeMesh = new THREE.InstancedMesh(instGeo, this.smokeMat, this.smokes.length);
      this.smokeMesh.frustumCulled = false;
      this.smokeMesh.renderOrder = 4;
      for (let i = 0; i < this.smokes.length; i++) {
        this.tmpMatrix.identity();
        this.smokeMesh.setMatrixAt(i, this.tmpMatrix);
      }
      this.smokeMesh.instanceMatrix.needsUpdate = true;
      this.addChild(this.smokeMesh);
    }

    // 3. Fluttering Silk Banners
    if (this.banners.length > 0) {
      const clothMat = createBannerClothMaterial(ev.visual.bannerColor, ev.visual.bannerTrim);
      this.bannerClothMats.push(clothMat);
      for (const b of this.banners) {
        const g = new THREE.Group();
        g.position.set(b.x, b.y, b.z);
        g.rotation.y = b.yaw;
        g.scale.setScalar(b.scale);
        const pole = new THREE.Mesh(this.poleGeo, this.propMat);
        pole.castShadow = true;
        pole.receiveShadow = true;
        g.add(pole);
        const cloth = new THREE.Mesh(this.clothGeo, clothMat);
        cloth.position.set(0, 4.18, 0.05);
        g.add(cloth);
        this.addChild(g);
      }
    }

    // 4. Drifting Embers / Laurel Petals / Ash
    if (ev.visual.particleKind !== "none") {
      const positions = new Float32Array(PARTICLE_COUNT * 3);
      const origins = new Float32Array(PARTICLE_COUNT * 3);
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const a = ((i * 2.39996) % (Math.PI * 2));
        const r = 4 + ((i * 19.7) % 42);
        const h = 1.5 + ((i * 7.3) % 24);
        const px = this.eventCenter.x + Math.cos(a) * r;
        const py = this.eventCenter.y + h;
        const pz = this.eventCenter.z + Math.sin(a) * r;
        positions[i * 3] = px;
        positions[i * 3 + 1] = py;
        positions[i * 3 + 2] = pz;
        origins[i * 3] = px;
        origins[i * 3 + 1] = py;
        origins[i * 3 + 2] = pz;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      this.particleOrigins = origins;
      const pColor =
        ev.visual.particleKind === "embers"
          ? "#ff9b42"
          : ev.visual.particleKind === "petals"
            ? "#e8c56b"
            : "#d6cec0";
      this.particleMat = new THREE.PointsMaterial({
        color: pColor,
        map: getSoftSmokePuffTexture(),
        size: ev.visual.particleKind === "embers" ? 0.32 : 0.26,
        transparent: true,
        opacity: 0.78,
        alphaTest: 0.04,
        depthWrite: false,
        sizeAttenuation: true,
      });
      this.particlePoints = new THREE.Points(pGeo, this.particleMat);
      this.particlePoints.frustumCulled = false;
      this.addChild(this.particlePoints);
    }

    // 5. Subtle warm beacon light for fires & night spectacles
    if (ev.visual.fireIntensity > 0.15) {
      this.beaconLight = new THREE.PointLight(
        ev.visual.fireIntensity > 0.5 ? "#ff7e2e" : "#ffbe6b",
        ev.visual.fireIntensity * 18,
        52,
        1.6
      );
      this.beaconLight.position.set(this.eventCenter.x, this.eventCenter.y + 4.5, this.eventCenter.z);
      this.addChild(this.beaconLight);
    }
  }

  // ============================================================================
  // PER-FRAME KEYFRAMED CHOREOGRAPHY, STEERING & POSE UPDATE
  // ============================================================================

  update(
    dt: number,
    playerPos: { x: number; y: number; z: number } | null
  ): { actChanged: number | null; justCompleted: boolean } {
    const ev = this.activeEvent;
    const solver = this.solver;
    if (!ev || !solver) return { actChanged: null, justCompleted: false };

    const safeDt = Math.min(0.08, Math.max(0.001, dt));
    if (this.playing) {
      this.simTime += safeDt;
      this.progress = (this.progress + safeDt / Math.max(20, ev.durationSec)) % 1;
    }

    const actIdx = actIndexForProgress(ev, this.progress);
    let actChanged: number | null = null;
    if (actIdx !== this.lastActIndex) {
      this.lastActIndex = actIdx;
      actChanged = actIdx;
      this.actsWitnessed.add(actIdx);
    }

    // Player objective progress
    let justCompleted = false;
    if (playerPos) {
      let minDist = Math.hypot(playerPos.x - this.eventCenter.x, playerPos.z - this.eventCenter.z);
      for (const v of this.resolvedVignettes) {
        minDist = Math.min(minDist, Math.hypot(playerPos.x - v.x, playerPos.z - v.z));
      }
      this.lastPlayerDist = minDist;
      if (minDist <= 28) this.reachedHeart = true;
    } else {
      this.lastPlayerDist = null;
    }
    if (!this.completed && this.actsWitnessed.size >= 3 && (this.reachedHeart || playerPos === null)) {
      this.completed = true;
      justCompleted = true;
    }

    // Animate shaders & handheld torches
    if (this.flameMat) this.flameMat.uniforms.uTime.value = this.simTime;
    if (this.smokeMat) this.smokeMat.uniforms.uTime.value = this.simTime;
    for (const m of this.bannerClothMats) m.uniforms.uTime.value = this.simTime;
    this.costumes.update(this.simTime);

    // Update flames & warm light flicker
    if (this.flameMesh) {
      const surge = 0.85 + 0.25 * Math.sin(this.simTime * 6.5) + actIdx * 0.14;
      for (let i = 0; i < this.flames.length; i++) {
        const fl = this.flames[i];
        const visible = this.progress >= fl.minProgress ? 1 : 0;
        const s = fl.scale * (fl.isBonfire ? surge : 0.92 + 0.12 * Math.sin(this.simTime * 8 + i)) * visible;
        this.tmpPos.set(fl.x, fl.y, fl.z);
        this.tmpQuat.identity();
        this.tmpScale.set(s * 0.82, s * 1.15, s * 0.82);
        this.tmpMatrix.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
        this.flameMesh.setMatrixAt(i, this.tmpMatrix);
      }
      this.flameMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.beaconLight) {
      this.beaconLight.intensity =
        ev.visual.fireIntensity * (16 + Math.sin(this.simTime * 9.5) * 3.5 + actIdx * 5);
    }

    // Update drifting embers / petals
    if (this.particlePoints && this.particleOrigins) {
      const attr = this.particlePoints.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const rising = ev.visual.particleKind === "embers";
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        const ox = this.particleOrigins[i * 3];
        const oy = this.particleOrigins[i * 3 + 1];
        const oz = this.particleOrigins[i * 3 + 2];
        const speed = rising ? 2.2 : -1.1;
        const cycle = (((this.simTime * speed + i * 0.41) % 20) + 20) % 20;
        arr[i * 3] = ox + Math.sin(this.simTime * 1.2 + i) * 1.8;
        arr[i * 3 + 1] = this.eventCenter.y + 0.8 + (rising ? cycle : 20 - cycle);
        arr[i * 3 + 2] = oz + Math.cos(this.simTime * 0.9 + i * 1.3) * 1.8;
        void oy;
      }
      attr.needsUpdate = true;
    }

    // Update all staged actors with continuous steered kinematics, body separation & beat acting!
    const peers = this.getPeerPositions();

    for (let idx = 0; idx < this.actors.length; idx++) {
      const sa = this.actors[idx];

      // Beat-timed weapon/prop swaps (e.g., Ides of March conspirators draw daggers ONLY in Act II+)
      if (sa.actionLoadout) {
        const shouldUseAction = actIdx >= sa.actionFromAct;
        if (shouldUseAction !== sa.usingActionLoadout) {
          sa.usingActionLoadout = shouldUseAction;
          this.armory.equipActor(
            sa.actor,
            shouldUseAction ? sa.actionLoadout : (sa.peaceLoadout ?? EMPTY_LOADOUT)
          );
        }
      }

      let anim: CharacterAnimState = sa.baseAnim;
      let moveSpeed = 0;
      let desiredYaw = sa.currentYaw;
      let lookYaw = Math.sin(this.simTime * 0.9 + sa.phase) * 0.16;
      let lookPitch = 0;
      let attackProgress: number | undefined;
      let shieldRaised = false;

      if (sa.choreography === "patrol_loop" && sa.waypoints.length >= 2) {
        if (sa.pauseTimer > 0) {
          sa.pauseTimer = Math.max(0, sa.pauseTimer - safeDt);
          anim = sa.pauseTimer > 1.8 ? "wave" : "chat";
          // Turn graciously toward nearby citizens during the pause
          desiredYaw = sa.currentYaw;
          lookYaw = Math.sin(this.simTime * 1.4 + sa.phase) * 0.42;
        } else {
          const wp = sa.waypoints[sa.waypointIndex];
          const d = Math.hypot(wp.x - sa.currentX, wp.z - sa.currentZ);
          if (d < 0.75) {
            sa.pauseTimer = 3.8;
            const nextIdx = sa.waypointIndex + sa.waypointDir;
            if (nextIdx >= sa.waypoints.length || nextIdx < 0) {
              sa.waypointDir = sa.waypointDir === 1 ? -1 : 1;
              sa.waypointIndex = Math.max(0, Math.min(sa.waypoints.length - 1, sa.waypointIndex + sa.waypointDir));
            } else {
              sa.waypointIndex = nextIdx;
            }
            anim = "chat";
          } else {
            const step = solver.stepSteeredActor(sa.id, sa.currentX, sa.currentZ, wp.x, wp.z, 1.35, safeDt, peers);
            sa.currentX = step.x;
            sa.currentY = step.y;
            sa.currentZ = step.z;
            moveSpeed = step.speed;
            if (step.moved) {
              desiredYaw = Math.atan2(step.vx, step.vz);
              anim = "walk";
            } else {
              anim = "idle";
            }
          }
        }
      } else if (sa.choreography === "escort_follower" && sa.leaderId) {
        const leader = this.actorById.get(sa.leaderId);
        if (leader) {
          const fx = Math.sin(leader.currentYaw);
          const fz = Math.cos(leader.currentYaw);
          const rx = Math.cos(leader.currentYaw);
          const rz = -Math.sin(leader.currentYaw);
          const tx = leader.currentX + fx * (sa.followForward ?? 2.0) + rx * (sa.followRight ?? 1.2);
          const tz = leader.currentZ + fz * (sa.followForward ?? 2.0) + rz * (sa.followRight ?? 1.2);
          const d = Math.hypot(tx - sa.currentX, tz - sa.currentZ);
          if (d > 0.55) {
            const step = solver.stepSteeredActor(sa.id, sa.currentX, sa.currentZ, tx, tz, 1.55, safeDt, peers);
            sa.currentX = step.x;
            sa.currentY = step.y;
            sa.currentZ = step.z;
            moveSpeed = step.speed;
            desiredYaw = step.moved ? Math.atan2(step.vx, step.vz) : leader.currentYaw;
            anim = step.moved ? sa.baseAnim : "idle";
          } else {
            desiredYaw = leader.currentYaw;
            anim = "idle";
            lookYaw = Math.sin(this.simTime * 0.8 + sa.phase) * 0.45;
          }
        }
      } else if (sa.choreography === "huddle_speaker") {
        // Face center of conspirators' huddle; periodically glance sharply over shoulder toward Caesar!
        desiredYaw = Math.atan2(sa.faceX - sa.currentX, sa.faceZ - sa.currentZ);
        const period = sa.glanceEverySec ?? 7.5;
        const mod = (this.simTime + sa.phase * 2.1) % period;
        if (sa.glanceTargetId && mod < 1.8) {
          const target = this.actorById.get(sa.glanceTargetId);
          if (target) {
            const toTarget = Math.atan2(target.currentX - sa.currentX, target.currentZ - sa.currentZ);
            lookYaw = Math.max(-0.92, Math.min(0.92, normalizeAngle(toTarget - sa.currentYaw)));
          }
          anim = "idle";
        } else {
          anim = Math.sin(this.simTime * 1.1 + sa.phase) > 0.3 ? "inspect_tablet" : "chat";
          lookYaw = Math.sin(this.simTime * 1.6 + sa.phase) * 0.25;
          lookPitch = 0.08;
        }
      } else if (sa.choreography === "ritual_officiant") {
        desiredYaw = Math.atan2(sa.faceX - sa.currentX, sa.faceZ - sa.currentZ);
        const cycle = (this.simTime * 0.25 + sa.phase) % 1;
        if (sa.id === "v3_spurinna" && (actIdx >= 1 || cycle > 0.45)) {
          // Turn slightly toward passing Forum audience and raise warning hand!
          const citizen = this.actorById.get("v3_citizen");
          if (citizen) {
            desiredYaw = Math.atan2(citizen.currentX - sa.currentX, citizen.currentZ - sa.currentZ);
          }
          anim = cycle > 0.65 ? "wave" : "chat";
        } else {
          anim = cycle < 0.5 ? sa.baseAnim : "chat";
          lookPitch = 0.14;
        }
      } else if (sa.choreography === "orator_pacer" && sa.waypoints.length >= 2) {
        if (sa.pauseTimer > 0) {
          sa.pauseTimer = Math.max(0, sa.pauseTimer - safeDt);
          desiredYaw = Math.atan2(sa.faceX - sa.currentX, sa.faceZ - sa.currentZ);
          anim = sa.pauseTimer > 2.4 ? "wave" : sa.pauseTimer > 1.0 ? "chat" : "inspect_tablet";
          // Sweep eye contact smoothly across the gathered listeners!
          lookYaw = Math.sin(this.simTime * 1.25) * 0.58;
        } else {
          const wp = sa.waypoints[sa.waypointIndex];
          const d = Math.hypot(wp.x - sa.currentX, wp.z - sa.currentZ);
          if (d < 0.45) {
            sa.pauseTimer = 4.2;
            sa.waypointIndex = (sa.waypointIndex + 1) % sa.waypoints.length;
            anim = "wave";
          } else {
            const step = solver.stepSteeredActor(sa.id, sa.currentX, sa.currentZ, wp.x, wp.z, 1.05, safeDt, peers);
            sa.currentX = step.x;
            sa.currentY = step.y;
            sa.currentZ = step.z;
            moveSpeed = step.speed;
            desiredYaw = step.moved ? Math.atan2(step.vx, step.vz) : Math.atan2(sa.faceX - sa.currentX, sa.faceZ - sa.currentZ);
            anim = step.moved ? "walk" : "chat";
          }
        }
      } else if (sa.choreography === "crowd_listener" || sa.choreography === "bakery_host") {
        const focus = sa.focusTargetId ? this.actorById.get(sa.focusTargetId) : null;
        const tx = focus ? focus.currentX : sa.faceX;
        const tz = focus ? focus.currentZ : sa.faceZ;
        desiredYaw = Math.atan2(tx - sa.currentX, tz - sa.currentZ);
        const beat = Math.sin(this.simTime * 1.45 + sa.phase * 2.5);
        if (sa.choreography === "bakery_host") {
          anim = beat > 0.25 ? "wave" : "chat";
        } else if (sa.baseAnim === "crouch_admire") {
          anim = beat > 0.45 ? "wave" : "crouch_admire";
        } else {
          anim = beat > 0.5 ? "wave" : beat > -0.35 ? "chat" : "idle";
        }
        lookYaw = Math.sin(this.simTime * 0.9 + sa.phase) * 0.22;
      } else if (sa.choreography === "caesar_ides") {
        if (actIdx === 0) {
          desiredYaw = Math.atan2(sa.faceX - sa.currentX, sa.faceZ - sa.currentZ) + Math.sin(this.simTime * 0.45) * 0.35;
          anim = Math.sin(this.simTime * 1.2) > 0.35 ? "wave" : "chat";
        } else if (actIdx === 1) {
          const act1T = Math.min(1, (this.progress - ev.acts[1].start) / 0.34);
          if (act1T < 0.32) {
            anim = "combat_hurt";
            attackProgress = (act1T / 0.32) % 1;
          } else {
            anim = "combat_defeat";
            attackProgress = Math.min(1, (act1T - 0.32) / 0.35);
          }
        } else {
          anim = "combat_defeat";
          attackProgress = 1.0;
        }
      } else if (sa.choreography === "conspirator_ides") {
        const caesar = this.actorById.get("ides_caesar");
        const cx = caesar ? caesar.currentX : sa.faceX;
        const cz = caesar ? caesar.currentZ : sa.faceZ;
        const toC = Math.atan2(cx - sa.currentX, cz - sa.currentZ);
        desiredYaw = toC;

        if (actIdx === 0) {
          // Peaceful approach to 2.8 m ring around Caesar
          const ringA = Math.atan2(sa.homeZ - cz, sa.homeX - cx);
          const tx = cx + Math.cos(ringA) * 2.85;
          const tz = cz + Math.sin(ringA) * 2.85;
          const step = solver.stepSteeredActor(sa.id, sa.currentX, sa.currentZ, tx, tz, 1.15, safeDt, peers);
          sa.currentX = step.x;
          sa.currentY = step.y;
          sa.currentZ = step.z;
          moveSpeed = step.speed;
          anim = step.moved ? "walk" : "chat";
        } else if (actIdx === 1) {
          // Surge cleanly to 1.45 m dagger-strike ring (never clipping inside Caesar!)
          const ringA = Math.atan2(sa.homeZ - cz, sa.homeX - cx);
          const tx = cx + Math.cos(ringA) * 1.48;
          const tz = cz + Math.sin(ringA) * 1.48;
          const dist = Math.hypot(tx - sa.currentX, tz - sa.currentZ);
          if (dist > 0.32) {
            const step = solver.stepSteeredActor(sa.id, sa.currentX, sa.currentZ, tx, tz, 1.9, safeDt, peers);
            sa.currentX = step.x;
            sa.currentY = step.y;
            sa.currentZ = step.z;
            moveSpeed = step.speed;
            anim = "combat_walk";
          } else {
            const strikeCycle = (this.simTime * 1.35 + sa.phase) % 1;
            anim = strikeCycle < 0.52 ? "combat_thrust" : "combat_slash_1";
            attackProgress = (strikeCycle * 2) % 1;
          }
        } else {
          // Act III: step back outward raising blades proclaiming "Liberty!"
          const ringA = Math.atan2(sa.homeZ - cz, sa.homeX - cx);
          const tx = cx + Math.cos(ringA) * 3.8;
          const tz = cz + Math.sin(ringA) * 3.8;
          const dist = Math.hypot(tx - sa.currentX, tz - sa.currentZ);
          if (dist > 0.45) {
            const step = solver.stepSteeredActor(sa.id, sa.currentX, sa.currentZ, tx, tz, 1.35, safeDt, peers);
            sa.currentX = step.x;
            sa.currentY = step.y;
            sa.currentZ = step.z;
            moveSpeed = step.speed;
            desiredYaw = step.moved ? Math.atan2(step.vx, step.vz) : toC + Math.PI;
            anim = "combat_walk";
          } else {
            desiredYaw = toC + Math.PI;
            anim = Math.sin(this.simTime * 2.0 + sa.phase) > 0 ? "combat_victory" : "wave";
          }
        }
      } else if (sa.choreography === "duelist_pair") {
        const opp = sa.focusTargetId ? this.actorById.get(sa.focusTargetId) : null;
        if (opp) {
          desiredYaw = Math.atan2(opp.currentX - sa.currentX, opp.currentZ - sa.currentZ);
          const pairPhase = (this.simTime * 0.9 + sa.phase) % 2;
          const isAttacker = pairPhase < 1.0;
          if (isAttacker) {
            anim = sa.baseAnim;
            attackProgress = pairPhase;
          } else {
            anim = pairPhase < 1.55 ? "combat_block" : "combat_idle";
            shieldRaised = true;
          }
        }
      } else if (sa.choreography === "vigil_runner" || sa.choreography === "evacuee_runner") {
        const shouldRun =
          sa.choreography === "vigil_runner" ||
          ev.visual.formation !== "senate_conspiracy" ||
          actIdx >= 1;
        if (!shouldRun) {
          const focus = sa.focusTargetId ? this.actorById.get(sa.focusTargetId) : null;
          desiredYaw = focus
            ? Math.atan2(focus.currentX - sa.currentX, focus.currentZ - sa.currentZ)
            : Math.atan2(sa.faceX - sa.currentX, sa.faceZ - sa.currentZ);
          anim = "chat";
        } else if (sa.waypoints.length >= 2) {
          const wp =
            ev.visual.formation === "senate_conspiracy"
              ? sa.waypoints[1]
              : sa.waypoints[sa.waypointIndex];
          const d = Math.hypot(wp.x - sa.currentX, wp.z - sa.currentZ);
          if (d < 0.75) {
            if (ev.visual.formation === "senate_conspiracy") {
              // Arrived at safe portico refuge: turn back in shock!
              const focus = sa.focusTargetId ? this.actorById.get(sa.focusTargetId) : null;
              desiredYaw = focus
                ? Math.atan2(focus.currentX - sa.currentX, focus.currentZ - sa.currentZ)
                : sa.currentYaw;
              anim = "wave";
            } else {
              sa.waypointIndex = (sa.waypointIndex + 1) % sa.waypoints.length;
              anim = "wave";
            }
          } else {
            const spd = sa.choreography === "vigil_runner" ? 2.15 : 2.35;
            const step = solver.stepSteeredActor(sa.id, sa.currentX, sa.currentZ, wp.x, wp.z, spd, safeDt, peers);
            sa.currentX = step.x;
            sa.currentY = step.y;
            sa.currentZ = step.z;
            moveSpeed = step.speed;
            if (step.moved) {
              desiredYaw = Math.atan2(step.vx, step.vz);
              anim = "walk";
            } else {
              anim = "wave";
            }
          }
        }
      }

      // Always keep peer array updated live during the same tick so later actors see earlier moves
      peers[idx].x = sa.currentX;
      peers[idx].z = sa.currentZ;

      sa.currentYaw = lerpAngle(sa.currentYaw, desiredYaw, Math.min(1, safeDt * 7.5));
      sa.currentSpeed = moveSpeed;
      sa.currentAnim = anim;

      sa.actor.root.position.set(sa.currentX, sa.currentY, sa.currentZ);
      sa.actor.root.rotation.y = sa.currentYaw;
      sa.actor.applyPose(safeDt, {
        anim,
        time: this.simTime + sa.phase,
        moveSpeed,
        lookYaw,
        lookPitch,
        phase: sa.phase,
        attackProgress,
        shieldRaised,
      });
    }

    return { actChanged, justCompleted };
  }

  // ============================================================================
  // LINE-OF-SIGHT VERIFIED CAMERAS & 3D PROJECTED SPEECH BUBBLES
  // ============================================================================

  /**
   * Resolves a guaranteed clear, grounded, line-of-sight-verified First-Person spawn
   * directly facing the focal characters of the event (or specific Forum vignette).
   */
  resolveFirstPersonSpawn(vignetteId?: string | null): ClearCameraResult | null {
    const ev = this.activeEvent;
    const solver = this.solver;
    if (!ev || !solver) return null;

    let targetX = this.eventCenter.x;
    let targetY = this.eventCenter.y;
    let targetZ = this.eventCenter.z;

    const chosenVig =
      (vignetteId ? this.resolvedVignettes.find((v) => v.id === vignetteId) : null) ??
      this.resolvedVignettes[0] ??
      null;
    if (chosenVig) {
      targetX = chosenVig.x;
      targetY = chosenVig.y;
      targetZ = chosenVig.z;
    } else if (this.actors.length > 0) {
      // Focus directly on the hero actor (Caesar, Constantine, Gladiators, etc.)
      targetX = this.actors[0].currentX;
      targetY = this.actors[0].currentY;
      targetZ = this.actors[0].currentZ;
    }

    const prefYaw = Math.atan2(ev.firstPersonOffset.dx, ev.firstPersonOffset.dz);
    const prefDist = chosenVig
      ? 7.8
      : Math.min(
          13.0,
          Math.max(7.2, Math.hypot(ev.firstPersonOffset.dx, ev.firstPersonOffset.dz) * 0.55)
        );

    // Try preferred yaw and clean radial offsets, preferring a sightline free of foreground spectator backs!
    const tryAngles = [0, 0.35, -0.35, 0.75, -0.75, 1.25, -1.25, Math.PI * 0.65, -Math.PI * 0.65];
    let bestClear: ClearCameraResult | null = null;
    for (const da of tryAngles) {
      const candidate = solver.findClearCameraPose(targetX, targetY, targetZ, prefYaw + da, prefDist, 1.56, {
        minDist: 4.8,
        maxDist: 15.5,
        isGrounded: true,
        targetLookY: 1.28,
      });
      if (!candidate.hasLos) continue;
      if (!bestClear) bestClear = candidate;
      // Check whether any non-hero spectator stands directly between the camera and the focal target
      const dx = targetX - candidate.x;
      const dz = targetZ - candidate.z;
      const segLenSq = Math.max(0.01, dx * dx + dz * dz);
      let blockedByActor = false;
      for (const sa of this.actors) {
        const toTarget = Math.hypot(sa.currentX - targetX, sa.currentZ - targetZ);
        if (toTarget < 1.8) continue; // hero / central focal actor itself
        const t = ((sa.currentX - candidate.x) * dx + (sa.currentZ - candidate.z) * dz) / segLenSq;
        if (t <= 0.08 || t >= 0.88) continue;
        const px = candidate.x + dx * t;
        const pz = candidate.z + dz * t;
        if (Math.hypot(sa.currentX - px, sa.currentZ - pz) < 0.95) {
          blockedByActor = true;
          break;
        }
      }
      if (!blockedByActor) return candidate;
    }
    return bestClear ?? solver.findClearCameraPose(targetX, targetY, targetZ, prefYaw, prefDist, 1.56, {
      minDist: 4.8,
      maxDist: 16.0,
      isGrounded: true,
      targetLookY: 1.28,
    });
  }

  /**
   * Builds a smooth, LOS-verified Aerial / Director camera spec framing either the full event
   * OR a specific Forum mini-scene vignette up close from above.
   */
  resolveWatchCameraSpec(vignetteId?: string | null): MusedCityCameraSpec | null {
    const ev = this.activeEvent;
    const solver = this.solver;
    if (!ev || !solver) return null;

    if (vignetteId && ev.vignettes) {
      const def = ev.vignettes.find((v) => v.id === vignetteId);
      const res = this.resolvedVignettes.find((v) => v.id === vignetteId);
      if (def && res) {
        // Test candidate headings around the preferred vignette heading to guarantee clear aerial LOS!
        const baseRad = (def.watchCamera.heading * Math.PI) / 180;
        const pitchRad = Math.abs((def.watchCamera.pitch * Math.PI) / 180);
        const horizDist = def.watchCamera.distance * Math.cos(pitchRad);
        const heightOffset = def.watchCamera.distance * Math.sin(pitchRad);
        const clear = solver.findClearCameraPose(res.x, res.y, res.z, baseRad, horizDist, heightOffset, {
          minDist: horizDist * 0.85,
          maxDist: horizDist * 1.25,
          isGrounded: false,
          targetLookY: 1.1,
        });
        const finalHeadingDeg = (Math.atan2(clear.x - res.x, clear.z - res.z) * 180) / Math.PI;
        return {
          x: res.x,
          z: res.z,
          targetY: res.y + 1.1,
          distance: def.watchCamera.distance,
          pitch: def.watchCamera.pitch,
          heading: finalHeadingDeg,
        };
      }
    }

    return {
      x: this.eventCenter.x + (ev.aerialCamera.offsetX ?? 0),
      z: this.eventCenter.z + (ev.aerialCamera.offsetZ ?? 0),
      targetY: this.eventCenter.y + 2,
      distance: ev.aerialCamera.distance,
      pitch: ev.aerialCamera.pitch,
      heading: ev.aerialCamera.heading,
    };
  }

  /**
   * Projects currently active in-world spoken dialogue lines above speaking actors' heads.
   * Caps to at most 3 non-overlapping bubbles prioritizing the watched vignette / closest speakers.
   */
  getProjectedSpeechBubbles(
    camera: THREE.Camera,
    viewportWidth: number,
    viewportHeight: number
  ): ProjectedSpeechBubble[] {
    const ev = this.activeEvent;
    if (!ev || viewportWidth < 100 || viewportHeight < 100) return [];
    const actIdx = actIndexForProgress(ev, this.progress);

    const candidates: ProjectedSpeechBubble[] = [];
    for (const sa of this.actors) {
      if (sa.speechBeats.length === 0) continue;
      // When focused on a specific Forum mini-scene, keep dialogue scoped cleanly to that scene!
      if (this.activeVignetteId !== null && sa.vignetteId !== this.activeVignetteId) continue;
      const cycle =
        sa.speechCycleSec === ev.durationSec
          ? this.progress
          : ((this.simTime / Math.max(4, sa.speechCycleSec)) % 1);
      const beat = sa.speechBeats.find(
        (b) => (b.act === undefined || b.act === actIdx) && cycle >= b.start && cycle <= b.end
      );
      if (!beat) continue;

      this.tmpProj.set(sa.currentX, sa.currentY + 1.98, sa.currentZ);
      const dist = camera.position.distanceTo(this.tmpProj);
      if (dist > 145 || dist < 1.2) continue;

      this.tmpProj.project(camera);
      if (this.tmpProj.z < -1 || this.tmpProj.z > 1) continue;
      const sx = (this.tmpProj.x * 0.5 + 0.5) * viewportWidth;
      const sy = (-this.tmpProj.y * 0.5 + 0.5) * viewportHeight;
      // Stay cleanly outside outer screen edges, bottom dock/whisper, AND the top-center .rh-evbar (accounting for ~85px bubble height above stem)!
      if (sx < 135 || sx > viewportWidth - 135 || sy < 120 || sy > viewportHeight - 195) continue;
      // the event card sits top-centre (~340 px wide, down to ~270 px): a bubble drawn above its speaker must clear it
      if (sy < 380 && Math.abs(sx - viewportWidth / 2) < 300) continue;

      candidates.push({
        id: `${sa.id}_${beat.start.toFixed(2)}`,
        actorId: sa.id,
        speaker: sa.name,
        role: sa.roleLabel,
        text: beat.text,
        vignetteId: sa.vignetteId,
        screenX: Math.round(sx),
        screenY: Math.round(sy),
        distanceM: Math.round(dist * 10) / 10,
      });
    }

    // One voice at a time: several people talking at once over the square reads as noise, so only the
    // speaker in the scene being watched, else the one nearest the middle of the view, gets a bubble.
    const cx = viewportWidth / 2;
    const cy = viewportHeight * 0.55;
    const weight = (c: ProjectedSpeechBubble) => Math.hypot(c.screenX - cx, (c.screenY - cy) * 1.2) + c.distanceM * 2;
    candidates.sort((a, b) => {
      const aMatch = this.activeVignetteId && a.vignetteId === this.activeVignetteId ? 0 : 1;
      const bMatch = this.activeVignetteId && b.vignetteId === this.activeVignetteId ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      return weight(a) - weight(b);
    });

    const kept: ProjectedSpeechBubble[] = [];
    for (const c of candidates) {
      if (kept.length >= 1) break;
      const overlaps = kept.some(
        (k) => Math.abs(k.screenX - c.screenX) < 210 && Math.abs(k.screenY - c.screenY) < 68
      );
      if (!overlaps) kept.push(c);
    }
    return kept;
  }

  /** Finds an eyewitness actor near `(x, z)` for the on-foot `E` interaction. */
  findNearestWitness(x: number, z: number, maxDist = 5.5): EventWitnessMatch | null {
    const ev = this.activeEvent;
    if (!ev) return null;
    const actIdx = actIndexForProgress(ev, this.progress);
    let best: EventWitnessMatch | null = null;
    let bestDist = maxDist;

    for (const sa of this.actors) {
      const d = Math.hypot(sa.currentX - x, sa.currentZ - z);
      if (d > bestDist) continue;
      bestDist = d;
      const entry =
        sa.witnessIndex >= 0
          ? ev.eyewitnessLines[sa.witnessIndex % Math.max(1, ev.eyewitnessLines.length)]
          : null;
      const line =
        sa.speechBeats[0]?.text ??
        (entry ? entry.lines[actIdx % entry.lines.length] : ev.acts[actIdx].narration);
      best = {
        id: sa.id,
        name: sa.name,
        role: sa.roleLabel,
        line,
        x: sa.currentX,
        y: sa.currentY,
        z: sa.currentZ,
      };
    }
    return best;
  }

  /** Exposes full actor & biomechanics state for `scripts/verify_historical_events.ts`. */
  getAuditActors(): StagedActorAuditSample[] {
    const solver = this.solver;
    return this.actors.map((sa) => ({
      id: sa.id,
      name: sa.name,
      vignetteId: sa.vignetteId,
      x: sa.currentX,
      y: sa.currentY,
      z: sa.currentZ,
      walkY: solver ? solver.heightAt(sa.currentX, sa.currentZ) : sa.currentY,
      yaw: sa.currentYaw,
      kneeL: sa.actor.bones.kneeL.rotation.x,
      kneeR: sa.actor.bones.kneeR.rotation.x,
      elbowL: sa.actor.bones.elbowL.rotation.x,
      elbowR: sa.actor.bones.elbowR.rotation.x,
      anim: sa.currentAnim,
    }));
  }

  getCostumeDiagnostics() {
    return this.costumes.inspectAllCostumeGeometries();
  }

  getSnapshot(): HistoricalEventSnapshot | null {
    const ev = this.activeEvent;
    if (!ev) return null;
    return {
      eventId: ev.id,
      title: ev.title,
      dateLabel: ev.dateLabel,
      progress: this.progress,
      actIndex: actIndexForProgress(ev, this.progress),
      playing: this.playing,
      center: { x: this.eventCenter.x, y: this.eventCenter.y, z: this.eventCenter.z },
      playerDistanceM: this.lastPlayerDist,
      reachedHeart: this.reachedHeart,
      actsWitnessed: [...this.actsWitnessed].sort((a, b) => a - b),
      completed: this.completed,
      actorCount: this.actors.length,
      flameCount: this.flames.length,
      smokeCount: this.smokes.length,
      bannerCount: this.banners.length,
      activeVignetteId: this.activeVignetteId,
      vignettes: this.resolvedVignettes,
    };
  }

  dispose(): void {
    this.clear();
    this.costumes.dispose();
    this.flameGeo.dispose();
    this.smokeGeo.dispose();
    this.poleGeo.dispose();
    this.clothGeo.dispose();
    this.brazierGeo.dispose();
    this.barricadeGeo.dispose();
    this.propMat.dispose();
  }
}

export function buildEventPropGeometriesForAudit(): Record<string, THREE.BufferGeometry> {
  return {
    flameBouquet: buildFlameBouquetGeometry(),
    smokeCluster: buildSmokeClusterGeometry(),
    bannerPole: buildBannerPoleGeometry(),
    bannerCloth: buildBannerClothGeometry(),
    brazier: buildBrazierGeometry(),
    barricade: buildBarricadeGeometry(),
  };
}
