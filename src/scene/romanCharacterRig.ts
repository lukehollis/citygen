import * as THREE from "three";
import type { AtmosphereState } from "./skyAndLighting";

export type RomanRoleId =
  | "vilicus"      // Estate steward: ecru tunica + continuous madder clavi, conformal sagum + penannular fibula, marsupium & keys, wax tabula & stilus
  | "vilica"       // Estate matron: saffron subucula + madder-rose pleated stola + cream instita, conformal indigo palla, herb shears, osier qualus basket
  | "vindemiator"  // Vine-dresser: olive kolpos tunica + stitched linen patch, braided straw petasus + chin cord, whetstone sheath, falx vinitoria
  | "agricola"     // Ploughman & reaper: sun-bleached russet tunica + knee patch, wide ox-hide belt + canteen, brow cloth, falx messoria / sarculum hoe
  | "cellarius"    // Wine-cellar worker: sienna tunica + mustum-stained linen apron & pocket, flush fascia headband, pitched Campanian amphora
  | "aquaria"      // Water-bearer & poultry maid: woad-blue tunica + ochre geometric trim, seamless mitra kerchief, 3-handled hydria (+ broom / feed bowl)
  | "pastor"       // Shepherd: oatmeal wool tunica, conformal cucullus capelet + wood toggle, cross-gartered leg-wraps, slung leather pera + syrinx, pedum crook
  | "bubulcus"     // Ox-herdsman & groom: walnut tunica + laced tan leather scortea jerkin, coiled hemp halter rope, perones, stave-built oak situla pail
  | "dominus"      // Visiting landowner: ivory tunica + Tyrian-plum clavi, conformal ochre-bordered pallium, crimson mullei + ivory lunula, volumen scroll
  | "puella";      // Villa child (0.76x): cream tunica + coral embroidered limbus, golden lentoid bulla, braided pigtails + bows, wildflower bouquet

export type CharacterAnimState =
  | "idle"
  | "walk"
  | "carry_walk"
  | "tend_vines"
  | "hoe_soil"
  | "harvest_reap"
  | "scatter_feed"
  | "groom_beast"
  | "draw_water"
  | "inspect_tablet"
  | "sweep"
  | "chat"
  | "wave"
  | "crouch_admire"
  | "sit_rest"
  | "eat_drink"
  | "sleep_recline"
  | "pray_offering"
  | "loiter_gaze"
  | "cheer_react"
  | "combat_idle"
  | "combat_walk"
  | "combat_slash_1"
  | "combat_slash_2"
  | "combat_thrust"
  | "combat_heavy"
  | "combat_block"
  | "combat_bow"
  | "combat_hurt"
  | "combat_victory"
  | "combat_defeat";

export interface CharacterPoseInput {
  anim: CharacterAnimState;
  /** Elapsed character-local or simulation time in seconds (Freeze-safe). */
  time: number;
  /** Horizontal movement speed in m/s (drives walk stride frequency & amplitude). */
  moveSpeed: number;
  /** Desired head/chest yaw offset in radians relative to body forward [-1.1, +1.1] for Look-At IK. */
  lookYaw: number;
  /** Desired head pitch offset in radians [-0.5, +0.5] (positive = look down at rabbit/well, negative = look up at vines). */
  lookPitch: number;
  /** Per-character phase offset for natural desynchronization. */
  phase: number;
  /** Normalized progress [0..1] for timed combat swings, thrusts, bow draws, or hurt recoils. */
  attackProgress?: number;
  /** True while actively holding a shield across the torso while moving or guarding. */
  shieldRaised?: boolean;
}

export interface RomanRigSharedUniforms {
  uSunDir: { value: THREE.Vector3 };
  uSunColor: { value: THREE.Color };
  uSkyColor: { value: THREE.Color };
  uFogColor: { value: THREE.Color };
  uSunIntensity: { value: number };
}

export interface RomanActorBoneMounts {
  neck: THREE.Group;
  chest: THREE.Group;
  pelvis: THREE.Group;
  shoulderL: THREE.Group;
  shoulderR: THREE.Group;
  elbowL: THREE.Group;
  elbowR: THREE.Group;
  handL: THREE.Group;
  handR: THREE.Group;
  hipL: THREE.Group;
  hipR: THREE.Group;
  kneeL: THREE.Group;
  kneeR: THREE.Group;
  ankleL: THREE.Group;
  ankleR: THREE.Group;
  /** the tunic skirt's front and back panels, which swing clear of the thighs: hang aprons and strips here */
  skirtFront: THREE.Group;
  skirtBack: THREE.Group;
}

export interface RomanCharacterActor {
  root: THREE.Group;
  role: RomanRoleId;
  heightScale: number;
  /** R15 skeletal pivot mounts for attaching dynamic 3D armor plates, helmets, shields, and Roman weapons. */
  bones: RomanActorBoneMounts;
  /** Advances crossfade blending by `dt` seconds and applies the full 11-joint + prop pose. */
  applyPose: (dt: number, input: CharacterPoseInput) => void;
  /** Toggles or swaps hand props visibility when switching between walking, carrying, or working. */
  setPropVisible: (visible: boolean) => void;
  /** Suppresses native civilian hand/vessel props when armed with combat weapons or shields. */
  setCombatEquipFlags: (hasMainHand: boolean, hasOffHand: boolean) => void;
  /**
   * What is worn changes the body under it: a helmet swaps in the bare-crowned head, a cuirass the plain
   * tunic torso, and what is carried sets how the arms hold it while standing and walking in peace.
   */
  setWornGear: (worn: RomanWornGear) => void;
}

/** How a held piece is carried when not fighting. */
export type RomanCarryMain = "blade" | "pole" | "bow" | "tool" | null;
export type RomanCarryOff = "shield" | "buckler" | "net" | null;

export interface RomanWornGear {
  helmet: boolean;
  cuirass: boolean;
  /** a military belt, apron or officer's skirt is worn at the waist */
  belt: boolean;
  /** boots or greaves are worn: the civilian shoes come off, the armoury brings the whole foot */
  boots: boolean;
  carryMain: RomanCarryMain;
  carryOff: RomanCarryOff;
}

export interface RomanCharacterRigFactory {
  sharedUniforms: RomanRigSharedUniforms;
  characterMaterial: THREE.MeshStandardMaterial;
  createActor: (role: RomanRoleId, seed?: number) => RomanCharacterActor;
  updateAtmosphere: (atmo: AtmosphereState) => void;
  dispose: () => void;
}

// ============================================================================
// RIG METRICS & CONSTANTS (Adult ~1.51 m, Puella heightScale = 0.76 -> ~1.15 m)
// ============================================================================
// Neutral standing vertical chain (guaranteed y = 0.000 m at sole contact):
// pelvisPivot.y (0.640) + hipPivot.y (-0.020) + kneePivot.y (-0.300)
// + anklePivot.y (-0.255) + soleBottom.y (-0.065) = 0.000 m!
export const PELVIS_REST_Y = 0.64;
const HIP_OFFSET_X = 0.095; // +X = Character Left, -X = Character Right (facing +Z)
const HIP_OFFSET_Y = -0.02;
const KNEE_OFFSET_Y = -0.3;
const ANKLE_OFFSET_Y = -0.255;
export const SOLE_BOTTOM_Y = -0.065;
export const FOOT_HEEL_Z = -0.076;
export const FOOT_TOE_Z = 0.128;

const WAIST_OFFSET_Y = 0.068;
const CHEST_OFFSET_Y = 0.058; // Chest pivot at y = 0.766 m
const NECK_OFFSET_Y = 0.405; // Shoulder top / neck base at y = 1.171 m
export const HEAD_CENTER_Y = 0.168; // Cylinder head center at y = 1.339 m

const SHOULDER_OFFSET_X = 0.256; // +0.256 Left, -0.256 Right
const SHOULDER_OFFSET_Y = 0.358; // Shoulder pivot at y = 1.124 m
const ELBOW_OFFSET_Y = -0.22; // Elbow pivot at y = 0.904 m
const HAND_PROP_OFFSET_Y = -0.208; // Palm grip center at y = 0.696 m
const HAND_PROP_OFFSET_Z = 0.016;

// Shader surface micro-material IDs packed into aWearData.w
export const MAT_SKIN_CLAY = 0.0; // Matte gouache skin, terracotta, wax, blossoms (roughness 0.88)
export const MAT_TEXTILE = 1.0;   // Homespun wool & woven linen warp-weft relief (roughness 0.91)
export const MAT_LEATHER = 2.0;   // Oiled tanned hide, belts, jerkins, perones (roughness 0.77)
export const MAT_METAL = 3.0;     // Forged iron blades, keys, hoops & bronze fibulae/bulla (roughness 0.52)
export const MAT_ORGANIC = 4.0;   // Braided straw, osier wicker, seasoned ash/oak wood (roughness 0.87)
// Wearable-gear surfaces (see src/scene/armory): each has its own wear in the shader, placed by cause.
export const MAT_BRONZE = 5.0;    // Hammered bronze & brass: tarnish in slow patches, verdigris in the creases
export const MAT_PAINT = 6.0;     // Painted gesso on wood or hide (shield faces): brushed, chipped at the rim
export const MAT_MAIL = 7.0;      // Riveted iron mail: rows of rings that fade to their mean with distance
export const MAT_HAIR = 8.0;      // Horsehair & feather crests: fine strands along the plume
export const MAT_WOOD_Z = 9.0;    // Timber with its grain along local Z (shafts, shield boards, bow limbs)
// Inventory-item surfaces (see src/scene/items): shade to umber like the gear's, never to plum.
export const MAT_EARTH = 10.0;    // Fired clay, stone, plaster, crusts and rinds: fine grit, slow firing clouds
export const MAT_GLASS = 11.0;    // Blown glass, painted not transparent: smooth, bright at the turn of the form

const ALL_ANIM_STATES: readonly CharacterAnimState[] = [
  "idle",
  "walk",
  "carry_walk",
  "tend_vines",
  "hoe_soil",
  "harvest_reap",
  "scatter_feed",
  "groom_beast",
  "draw_water",
  "inspect_tablet",
  "sweep",
  "chat",
  "wave",
  "crouch_admire",
  "sit_rest",
  "eat_drink",
  "sleep_recline",
  "pray_offering",
  "loiter_gaze",
  "cheer_react",
  "combat_idle",
  "combat_walk",
  "combat_slash_1",
  "combat_slash_2",
  "combat_thrust",
  "combat_heavy",
  "combat_block",
  "combat_bow",
  "combat_hurt",
  "combat_victory",
  "combat_defeat",
];

// Flat Float32 pose channel indices for zero-GC 14-state linear blending
const P_PELVIS_OX = 0;
const P_PELVIS_OY = 1;
const P_PELVIS_OZ = 2;
const P_PELVIS_RX = 3;
const P_PELVIS_RY = 4;
const P_PELVIS_RZ = 5;
const P_WAIST_RX = 6;
const P_WAIST_RY = 7;
const P_WAIST_RZ = 8;
const P_CHEST_RX = 9;
const P_CHEST_RY = 10;
const P_CHEST_RZ = 11;
const P_HEAD_RX = 12;
const P_HEAD_RY = 13;
const P_HEAD_RZ = 14;
const P_SHL_RX = 15;
const P_SHL_RY = 16;
const P_SHL_RZ = 17;
const P_ELBL_RX = 18;
const P_SHR_RX = 19;
const P_SHR_RY = 20;
const P_SHR_RZ = 21;
const P_ELBR_RX = 22;
const P_HIPL_RX = 23;
const P_HIPL_RY = 24;
const P_HIPL_RZ = 25;
const P_KNEEL_RX = 26;
const P_ANKLEL_RX = 27;
const P_HIPR_RX = 28;
const P_HIPR_RY = 29;
const P_HIPR_RZ = 30;
const P_KNEER_RX = 31;
const P_ANKLER_RX = 32;
const P_SKIRT_FRONT_X = 33;
const P_SKIRT_BACK_X = 34;
const POSE_CHANNELS = 35;

// ============================================================================
// MATH & DETERMINISTIC SEED HELPERS
// ============================================================================
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roleHash(role: RomanRoleId, seed: number): number {
  let h = (seed * 2654435761) >>> 0;
  for (let i = 0; i < role.length; i++) {
    h = Math.imul(h ^ role.charCodeAt(i), 16777619) >>> 0;
  }
  return h;
}

const MEDITERRANEAN_SKINS = [
  "#e8bfa0",
  "#dfb08e",
  "#d4a17e",
  "#efc9ab",
] as const;

// Exact R15 UpperTorso outer half-extents at local chestPivot height `y` (torso spans y in [-0.0125, +0.4025])
export function evalUpperTorsoHalfExtents(y: number): [number, number] {
  const u = clamp((y - (0.195 - 0.415 * 0.5)) / 0.415, 0, 1);
  const halfW = 0.178 * (0.96 + (1.06 - 0.96) * u);
  const halfD = 0.095 * (0.96 + (1.04 - 0.96) * u);
  return [halfW, halfD];
}

/**
 * Projects `(theta, yTarget)` onto the exact Euclidean offset surface at signed distance
 * `+clearance` outside the Roblox beveled cylinder head (`r = 0.138, h = 0.262, bevel = 0.050`).
 */
export function pointAtHeadClearance(
  theta: number,
  yTarget: number,
  clearance: number
): [number, number, number] {
  const coreR = 0.088;
  const coreY = 0.081;
  const bev = 0.05;
  const effR = bev + clearance;
  const dy = yTarget - HEAD_CENTER_Y;
  let rOut: number;
  let yOut: number;

  if (Math.abs(dy) <= coreY) {
    rOut = coreR + effR;
    yOut = yTarget;
  } else if (dy > coreY) {
    const phi = Math.atan2(dy - coreY, bev);
    rOut = coreR + effR * Math.cos(phi);
    yOut = HEAD_CENTER_Y + coreY + effR * Math.sin(phi);
  } else {
    const phi = Math.atan2(-coreY - dy, bev);
    rOut = coreR + effR * Math.cos(phi);
    yOut = HEAD_CENTER_Y - coreY - effR * Math.sin(phi);
  }

  return [rOut * Math.sin(theta), yOut, rOut * Math.cos(theta)];
}

/**
 * Exact arc-length parameterized rounded-rectangle contour `(x, z, nx, nz, cornerMask)`:
 * - `s = 0.00` -> `(0, +halfD)` (+Z Front center)
 * - `s = 0.25` -> `(+halfW, 0)` (+X Left center)
 * - `s = 0.50` -> `(0, -halfD)` (-Z Back center)
 * - `s = 0.75` -> `(-halfW, 0)` (-X Right center)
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

  // 1. Front-left half flat: (0, +halfD) -> (+cw, +halfD)
  if (d <= cw) {
    return [d, halfD, 0, 1, 0];
  }
  d -= cw;

  // 2. Front-left corner (+X, +Z)
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    return [cw + r * sa, cd + r * ca, sa, ca, Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;

  // 3. Left flat (+X): (+halfW, +cd) -> (+halfW, -cd)
  if (d <= 2 * cd) {
    return [halfW, cd - d, 1, 0, 0];
  }
  d -= 2 * cd;

  // 4. Back-left corner (+X, -Z)
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    return [cw + r * ca, -cd - r * sa, ca, -sa, Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;

  // 5. Back flat (-Z): (+cw, -halfD) -> (-cw, -halfD)
  if (d <= 2 * cw) {
    return [cw - d, -halfD, 0, -1, 0];
  }
  d -= 2 * cw;

  // 6. Back-right corner (-X, -Z)
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    return [-cw - r * sa, -cd - r * ca, -sa, -ca, Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;

  // 7. Right flat (-X): (-halfW, -cd) -> (-halfW, +cd)
  if (d <= 2 * cd) {
    return [-halfW, -cd + d, -1, 0, 0];
  }
  d -= 2 * cd;

  // 8. Front-right corner (-X, +Z)
  if (d <= arc) {
    const a = d / Math.max(1e-5, r);
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    return [-cw - r * ca, cd + r * sa, -ca, sa, Math.sin(a * 2) * 0.85 + 0.15];
  }
  d -= arc;

  // 9. Front-right half flat: (-cw, +halfD) -> (0, +halfD)
  return [-cw + Math.min(cw, d), halfD, 0, 1, 0];
}

// ============================================================================
// TINY GLADE GOUACHE CLOTH / LEATHER / WOOD / IRON SHADER
// ============================================================================
function createCharacterGouacheMaterial(
  sharedUniforms: RomanRigSharedUniforms
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: "#ffffff",
    roughness: 0.89,
    metalness: 0.0,
  });

  material.customProgramCacheKey = () => "tg_roman_r15_gouache_v4_items_b";

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uSunColor = sharedUniforms.uSunColor;
    shader.uniforms.uSkyColor = sharedUniforms.uSkyColor;
    shader.uniforms.uFogColor = sharedUniforms.uFogColor;
    shader.uniforms.uSunIntensity = sharedUniforms.uSunIntensity;

    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        attribute vec3 aBaseColor;
        attribute vec4 aWearData;   // x: bevelMask, y: plumMask, z: hemMudWear, w: materialType
        attribute vec3 aPatinaData; // x: brushStrength, y: charRestY, z: creaseSunMask (-1 crease AO .. +1 sun bleach)

        varying vec3 vBaseColor;
        varying vec4 vWearData;
        varying vec3 vPatinaData;
        varying vec3 vCharWorldPos;
        varying vec3 vCharWorldNormal;
        varying vec3 vCharLocalPos;
        varying vec3 vCharLocalNormal;
        `
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        #include <begin_vertex>
        vBaseColor = aBaseColor;
        vWearData = aWearData;
        vPatinaData = aPatinaData;
        vCharLocalPos = position;
        vCharLocalNormal = normal;
        `
      )
      .replace(
        "#include <worldpos_vertex>",
        /* glsl */ `
        #include <worldpos_vertex>
        vec4 tgWp = modelMatrix * vec4(transformed, 1.0);
        vCharWorldPos = tgWp.xyz;
        vec3 tgWn = mat3(modelMatrix) * objectNormal;
        float tgWnL2 = dot(tgWn, tgWn);
        vCharWorldNormal = tgWnL2 > 1e-8 ? tgWn * inversesqrt(tgWnL2) : vec3(0.0, 1.0, 0.0);
        `
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        /* glsl */ `
        #include <common>
        varying vec3 vBaseColor;
        varying vec4 vWearData;
        varying vec3 vPatinaData;
        varying vec3 vCharWorldPos;
        varying vec3 vCharWorldNormal;
        varying vec3 vCharLocalPos;
        varying vec3 vCharLocalNormal;

        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyColor;
        uniform vec3 uFogColor;
        uniform float uSunIntensity;

        float rcHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.13, 0.29, 0.41));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        vec3 rcSafeNormalize(vec3 v, vec3 fallback) {
          float l2 = dot(v, v);
          return l2 > 1e-8 ? v * inversesqrt(l2) : fallback;
        }

        float rcNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(rcHash(i), rcHash(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(rcHash(i + vec3(0.0, 1.0, 0.0)), rcHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
            mix(mix(rcHash(i + vec3(0.0, 0.0, 1.0)), rcHash(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(rcHash(i + vec3(0.0, 1.0, 1.0)), rcHash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
            f.z
          );
        }
        `
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `
        #include <color_fragment>
        vec3 baseCol = vBaseColor;
        float bevelMask = vWearData.x;
        float plumMask = vWearData.y;
        float hemMudWear = vWearData.z;
        float matType = vWearData.w;
        float brushStr = vPatinaData.x;
        float restY = vPatinaData.y;
        float creaseSun = vPatinaData.z;

        float isCloth = 1.0 - clamp(abs(matType - 1.0), 0.0, 1.0);
        float isLeather = 1.0 - clamp(abs(matType - 2.0), 0.0, 1.0);
        float isMetal = 1.0 - clamp(abs(matType - 3.0), 0.0, 1.0);
        float isOrganic = 1.0 - clamp(abs(matType - 4.0), 0.0, 1.0);
        float isBronze = 1.0 - clamp(abs(matType - 5.0), 0.0, 1.0);
        float isPaint = 1.0 - clamp(abs(matType - 6.0), 0.0, 1.0);
        float isMail = 1.0 - clamp(abs(matType - 7.0), 0.0, 1.0);
        float isHair = 1.0 - clamp(abs(matType - 8.0), 0.0, 1.0);
        float isWoodZ = 1.0 - clamp(abs(matType - 9.0), 0.0, 1.0);
        float isEarth = 1.0 - clamp(abs(matType - 10.0), 0.0, 1.0);
        float isGlass = 1.0 - clamp(abs(matType - 11.0), 0.0, 1.0);
        // forged and cast metal of any kind: shades to oxide, never to plum; edges polish bright
        float isForged = clamp(isMetal + isBronze + isMail, 0.0, 1.0);

        // 1. Hand-painted Tiny Glade gouache brushwork micro-dabs
        float dab = rcNoise(vCharLocalPos * 36.0) * 0.64 + rcNoise(vCharLocalPos * 96.0) * 0.36;
        baseCol *= (1.0 + (dab - 0.5) * 0.135 * brushStr);

        // 2. Tactile surface micro-grain: Warp-Weft Linen/Wool, Oiled Hide Pebble, & Straw/Wood Fiber
        float warp = sin((vCharLocalPos.x + vCharLocalPos.z) * 285.0 + dab * 2.1);
        float weft = sin(vCharLocalPos.y * 270.0 + dab * 1.7);
        float clothWeave = (warp * 0.5 + weft * 0.5) * 0.042 + (warp * weft) * 0.025;
        baseCol *= (1.0 + clothWeave * isCloth);

        float leatherGrain = rcNoise(vCharLocalPos * 148.0) - 0.5;
        baseCol *= (1.0 + leatherGrain * 0.085 * isLeather);

        float woodStrawFiber = rcNoise(vec3(vCharLocalPos.x * 125.0, vCharLocalPos.y * 26.0, vCharLocalPos.z * 125.0)) - 0.5;
        baseCol *= (1.0 + woodStrawFiber * 0.115 * isOrganic);

        // 2b. Wearable-gear surfaces. Every mark has a cause: slow patches of handling and damp, oxide where
        // water sits (the creases), polish where a hand or a strap rubs (the bevels). Fine patterns fade to
        // their mean as they fall below a pixel, so a piece keeps its tone at any distance.
        float gearPix = max(length(fwidth(vCharLocalPos)), 1e-5);
        float slowPatch = rcNoise(vCharLocalPos * 9.0 + 3.7);
        float midPatch = rcNoise(vCharLocalPos * 31.0 + 11.3);
        float recess = clamp(-creaseSun, 0.0, 1.0);

        // timber with the grain along local Z: long fibre streaks, a few darker growth bands
        float fibreZ = rcNoise(vec3(vCharLocalPos.x * 135.0, vCharLocalPos.y * 135.0, vCharLocalPos.z * 22.0)) - 0.5;
        float bandZ = rcNoise(vec3(vCharLocalPos.x * 38.0, vCharLocalPos.y * 38.0, vCharLocalPos.z * 5.0)) - 0.5;
        float fibreFade = 1.0 - smoothstep(0.0012, 0.0045, gearPix);

        // fired clay, stone and crust: the temper's fine grit, and slow clouds where the kiln or the oven
        // ran hotter; both fade to their mean when they fall below a pixel
        float grit = rcNoise(vCharLocalPos * 190.0 + 7.7) - 0.5;
        baseCol *= 1.0 + (grit * 0.11 * fibreFade + (slowPatch - 0.5) * 0.16 + (midPatch - 0.5) * 0.09) * isEarth;
        // the potter's finger rings and the stone's bedding: fine level bands, uneven, gone at a distance
        float bedding = sin(vCharLocalPos.y * 250.0 + midPatch * 5.0) * 0.5 + sin(vCharLocalPos.y * 91.0 + slowPatch * 4.0) * 0.5;
        baseCol *= 1.0 + bedding * 0.05 * isEarth * (1.0 - smoothstep(0.0025, 0.009, gearPix));
        // glass: a little seed and streak in the metal, brighter where the wall turns away
        float seedy = rcNoise(vec3(vCharLocalPos.x * 60.0, vCharLocalPos.y * 14.0, vCharLocalPos.z * 60.0)) - 0.5;
        baseCol *= 1.0 + seedy * 0.07 * isGlass;
        baseCol *= 1.0 + (fibreZ * 0.13 * fibreFade + bandZ * 0.10) * isWoodZ;

        // forged iron: hammer mottle, a blue-grey forge scale in slow patches, rust only in the recesses
        float hammer = rcNoise(vCharLocalPos * 58.0) - 0.5;
        baseCol *= 1.0 + hammer * 0.10 * isMetal * (1.0 - smoothstep(0.002, 0.008, gearPix));
        vec3 forgeScale = pow(vec3(74.0, 82.0, 94.0) / 255.0, vec3(2.2));
        baseCol = mix(baseCol, forgeScale, smoothstep(0.52, 0.86, slowPatch) * 0.26 * isMetal);
        vec3 rustCol = pow(vec3(116.0, 86.0, 62.0) / 255.0, vec3(2.2));
        float rustMask = smoothstep(0.42, 0.78, midPatch * 0.6 + slowPatch * 0.4) * recess;
        baseCol = mix(baseCol, rustCol, clamp(rustMask * 0.55, 0.0, 0.55) * (isMetal + isMail * 0.45));

        // bronze and brass: brown tarnish in slow patches, a soft mint verdigris where the creases hold damp
        vec3 tarnish = pow(vec3(96.0, 72.0, 44.0) / 255.0, vec3(2.2));
        vec3 verdigris = pow(vec3(122.0, 158.0, 138.0) / 255.0, vec3(2.2));
        float hammerB = rcNoise(vCharLocalPos * 44.0 + 5.1) - 0.5;
        baseCol *= 1.0 + hammerB * 0.12 * isBronze * (1.0 - smoothstep(0.002, 0.008, gearPix));
        baseCol = mix(baseCol, tarnish, smoothstep(0.46, 0.84, slowPatch) * 0.34 * isBronze);
        float verdMask = clamp(recess * (0.45 + 0.75 * midPatch), 0.0, 1.0);
        baseCol = mix(baseCol, verdigris, verdMask * 0.58 * isBronze);

        // painted boards and hide: brush strokes along the board, paint rubbed away at the rim and where
        // the piece is knocked (creaseSun > 0 is "how knocked about" on this surface), showing pale gesso
        float stroke = rcNoise(vec3(vCharLocalPos.x * 46.0, vCharLocalPos.y * 46.0, vCharLocalPos.z * 9.0)) - 0.5;
        baseCol *= 1.0 + stroke * 0.16 * isPaint;
        float knock = clamp(creaseSun, 0.0, 1.0);
        float chipField = rcNoise(vCharLocalPos * 74.0) * 0.6 + rcNoise(vCharLocalPos * 23.0 + 2.0) * 0.4;
        float chips = smoothstep(mix(0.93, 0.44, knock), mix(0.99, 0.60, knock), chipField) *
          smoothstep(0.0, 0.12, knock + bevelMask * 0.25);
        vec3 gesso = pow(vec3(203.0, 184.0, 150.0) / 255.0, vec3(2.2));
        baseCol = mix(baseCol, gesso * (0.86 + 0.24 * midPatch), chips * 0.82 * isPaint);

        // riveted mail: rows of rings, each row leaning the other way; below a pixel only the mean is left
        vec3 lN = rcSafeNormalize(vCharLocalNormal, vec3(0.0, 1.0, 0.0));
        float mailAcross = abs(lN.z) > abs(lN.x) ? vCharLocalPos.x : vCharLocalPos.z;
        vec2 mailUv = vec2(mailAcross, vCharLocalPos.y) / vec2(0.0125, 0.0092);
        float mailRow = floor(mailUv.y);
        mailUv.x += mod(mailRow, 2.0) * 0.5;
        vec2 mailCell = fract(mailUv) - 0.5;
        mailCell.x += mailCell.y * (mod(mailRow, 2.0) * 2.0 - 1.0) * 0.35;
        float ringD = abs(length(mailCell * vec2(1.0, 1.25)) - 0.36);
        float ring = 1.0 - smoothstep(0.07, 0.17, ringD);
        float mailFade = 1.0 - smoothstep(0.0022, 0.0075, gearPix);
        float mailTone = mix(0.72, mix(0.44, 1.16, ring), mailFade);
        baseCol *= mix(1.0, mailTone, isMail);

        // horsehair and feathers: fine strands down the plume
        float strand = rcNoise(vec3(vCharLocalPos.x * 240.0, vCharLocalPos.y * 30.0, vCharLocalPos.z * 240.0)) - 0.5;
        baseCol *= 1.0 + strand * 0.22 * isHair * (1.0 - smoothstep(0.0015, 0.006, gearPix));

        // 3. Sun-bleached upper shoulders / hat crowns & Belt / Kolpos fold-crease plum AO
        vec3 warmChalk = pow(vec3(246.0, 236.0, 218.0) / 255.0, vec3(2.2));
        vec3 plumShadow = pow(vec3(59.0, 38.0, 62.0) / 255.0, vec3(2.2));

        float sunFade = clamp(creaseSun, 0.0, 1.0) * (0.68 + 0.32 * dab) * (1.0 - isPaint);
        baseCol = mix(baseCol, mix(baseCol * 1.13, warmChalk, 0.25), sunFade * 0.56);

        float foldCrease = clamp(-creaseSun, 0.0, 1.0);
        // cloth and hide crease to plum; metal, paint and timber shade to a warm umber oxide instead
        vec3 umberShadow = pow(vec3(58.0, 44.0, 34.0) / 255.0, vec3(2.2));
        float hardSurface = clamp(isForged + isPaint + isWoodZ + isEarth + isGlass, 0.0, 1.0);
        vec3 creaseTone = mix(plumShadow, umberShadow, hardSurface);
        baseCol = mix(baseCol, mix(baseCol * 0.46, creaseTone, 0.46), foldCrease * 0.64);

        // 4. Worn seam/chamfer bevel highlight & whetstone-sharpened forged iron bevels
        float bev = clamp(bevelMask, 0.0, 1.25);
        vec3 edgeHighlight = mix(warmChalk * 0.026, baseCol * 0.30 + vec3(0.055), isForged);
        baseCol = mix(baseCol, baseCol * (1.065 + 0.15 * isForged + 0.04 * isLeather) + edgeHighlight, clamp(bev, 0.0, 1.0));

        // 5. Lived-in Campanian earth/mud hem dusting & boot patina (#6e533b / #4c3628)
        float mudNoise = rcNoise(vCharLocalPos * 52.0) * 0.65 + rcNoise(vCharLocalPos * 136.0) * 0.35;
        float lowBootProx = (1.0 - smoothstep(0.008, 0.098, restY)) * 0.36 * clamp(plumMask, 0.0, 1.0);
        float mudRaw = hemMudWear * 0.88 + lowBootProx;
        float mudMask = clamp(mudRaw * smoothstep(0.22, 0.76, mudNoise + hemMudWear * 0.34), 0.0, 0.76);
        vec3 dryCampanianEarth = pow(vec3(110.0, 83.0, 59.0) / 255.0, vec3(2.2));
        vec3 dampLoam = pow(vec3(76.0, 54.0, 40.0) / 255.0, vec3(2.2));
        vec3 patinaSoil = mix(dryCampanianEarth, dampLoam, smoothstep(0.42, 0.82, mudNoise));
        baseCol = mix(baseCol, patinaSoil, mudMask);

        // 6. Warm plum (#3b263e) lower-body & underside contact gradient
        vec3 wN = rcSafeNormalize(vCharWorldNormal, vec3(0.0, 1.0, 0.0));
        float footProx = 1.0 - smoothstep(0.015, 0.45, restY);
        float downBelly = clamp(-wN.y, 0.0, 1.0);
        float plumMix = clamp(footProx * 0.33 + downBelly * 0.25, 0.0, 0.48) * clamp(plumMask, 0.0, 1.0);
        diffuseColor.rgb = mix(baseCol, mix(baseCol * 0.58, mix(plumShadow, umberShadow, hardSurface), 0.54), plumMix);
        `
      )
      .replace(
        "#include <roughnessmap_fragment>",
        /* glsl */ `
        #include <roughnessmap_fragment>
        float rMat = vWearData.w;
        float rCloth = 1.0 - clamp(abs(rMat - 1.0), 0.0, 1.0);
        float rLeather = 1.0 - clamp(abs(rMat - 2.0), 0.0, 1.0);
        float rMetal = 1.0 - clamp(abs(rMat - 3.0), 0.0, 1.0);
        float rOrganic = 1.0 - clamp(abs(rMat - 4.0), 0.0, 1.0);
        float rBronze = 1.0 - clamp(abs(rMat - 5.0), 0.0, 1.0);
        float rPaint = 1.0 - clamp(abs(rMat - 6.0), 0.0, 1.0);
        float rMail = 1.0 - clamp(abs(rMat - 7.0), 0.0, 1.0);
        float rGlass = 1.0 - clamp(abs(rMat - 11.0), 0.0, 1.0);
        roughnessFactor = 0.88 + rCloth * 0.025 - rLeather * 0.10 - rMetal * 0.36 - rOrganic * 0.01
          - rBronze * 0.34 - rPaint * 0.08 - rMail * 0.26 - rGlass * 0.36;
        // oxide and verdigris in the recesses are dull; rubbed bevels are the only bright metal
        roughnessFactor += clamp(-vPatinaData.z, 0.0, 1.0) * 0.22 * (rMetal + rBronze + rMail);
        roughnessFactor = clamp(roughnessFactor, 0.48, 0.94);
        `
      )
      .replace(
        "#include <metalnessmap_fragment>",
        /* glsl */ `
        #include <metalnessmap_fragment>
        float mMetal = 1.0 - clamp(abs(vWearData.w - 3.0), 0.0, 1.0);
        float mBronze = 1.0 - clamp(abs(vWearData.w - 5.0), 0.0, 1.0);
        float mMail = 1.0 - clamp(abs(vWearData.w - 7.0), 0.0, 1.0);
        metalnessFactor = mMetal * 0.30 + mBronze * 0.34 + mMail * 0.24;
        `
      )
      .replace(
        "#include <dithering_fragment>",
        /* glsl */ `
        #include <dithering_fragment>
        vec3 N = rcSafeNormalize(vCharWorldNormal, vec3(0.0, 1.0, 0.0));
        vec3 V = rcSafeNormalize(cameraPosition - vCharWorldPos, vec3(0.0, 0.0, 1.0));
        vec3 L = rcSafeNormalize(uSunDir, vec3(0.0, 1.0, 0.0));

        // Soft wrapped diffuse (ndl = dot(N, L) * 0.52 + 0.48) for cozy felted-figurine look
        float ndl = clamp(dot(N, L) * 0.52 + 0.48, 0.0, 1.0);
        float dayScale = clamp(uSunIntensity / 3.1, 0.22, 1.05);
        vec3 softWrapCol = diffuseColor.rgb * mix(
          uSkyColor * 0.72,
          mix(vec3(1.0), uSunColor * 1.12, 0.48),
          smoothstep(0.18, 0.88, ndl)
        ) * dayScale;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, softWrapCol, 0.44);

        // Golden-hour velvety wool rim fuzz + crisp sun glint on forged iron/bronze bevels
        float rim = pow(clamp(1.0 - abs(dot(N, V)), 0.0, 1.0), 2.15);
        float sunRimGate = 0.38 + 0.62 * ndl;
        gl_FragColor.rgb += uSunColor * (rim * 0.24 * sunRimGate * dayScale * clamp(vWearData.y + 0.2, 0.0, 1.0));

        // Gentle distant aerial haze blend
        float camDist = length(cameraPosition - vCharWorldPos);
        float aerial = smoothstep(20.0, 62.0, camDist) * 0.48;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFogColor, aerial);

        // Participate cleanly in Tiny Glade Contact AO post-processing pass
        gl_FragColor.a = 0.85;
        `
      );
  };

  return material;
}

// ============================================================================
// PROCEDURAL ROBLOX x TINY GLADE GEOMETRY HELPERS
// ============================================================================
const CUBE_FACES: readonly {
  n: [number, number, number];
  u: [number, number, number];
  v: [number, number, number];
}[] = [
  // u x v = n (100% outward counter-clockwise winding)
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },   // +Z Front
  { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] }, // -Z Back
  { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },  // +X Left
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },  // -X Right
  { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },  // +Y Top
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },  // -Y Bottom
];

export interface ChamferedBlockTaper {
  topScaleX?: number;
  topScaleZ?: number;
  bottomScaleX?: number;
  bottomScaleZ?: number;
  topOffsetZ?: number;
  bottomOffsetZ?: number;
}

/**
 * Builds a crisp Roblox R15 rounded-chamfer block geometry with smooth `1.2-1.8 cm`
 * rounded edges/corners and an `aBevelMask` attribute highlighting worn bevel edges.
 */
export function createChamferedBlockGeometry(
  w: number,
  h: number,
  d: number,
  bevel = 0.015,
  segs = 2,
  taper?: ChamferedBlockTaper
): THREE.BufferGeometry {
  const bSegs = Math.max(1, segs);
  const r = Math.min(bevel, w * 0.46, h * 0.46, d * 0.46);
  const hx = Math.max(1e-5, w * 0.5 - r);
  const hy = Math.max(1e-5, h * 0.5 - r);
  const hz = Math.max(1e-5, d * 0.5 - r);

  const flatF = 0.5;
  const gridN = 2 * bSegs + 2;
  const ts = new Float32Array(gridN);
  for (let i = 0; i <= bSegs; i++) {
    const frac = i / bSegs;
    ts[i] = -1.0 + frac * (1.0 - flatF);
    ts[bSegs + 1 + i] = flatF + frac * (1.0 - flatF);
  }

  const vertsPerFace = gridN * gridN;
  const totalVerts = vertsPerFace * 6;
  const quadsPerFace = (gridN - 1) * (gridN - 1);
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const bevelMask = new Float32Array(totalVerts);
  const indices = new Uint16Array(quadsPerFace * 6 * 6);

  const topSX = taper?.topScaleX ?? 1.0;
  const topSZ = taper?.topScaleZ ?? 1.0;
  const botSX = taper?.bottomScaleX ?? 1.0;
  const botSZ = taper?.bottomScaleZ ?? 1.0;
  const topOZ = taper?.topOffsetZ ?? 0.0;
  const botOZ = taper?.bottomOffsetZ ?? 0.0;

  let vCursor = 0;
  let iCursor = 0;

  const evalAxis = (cVal: number, halfCore: number): [number, number] => {
    if (cVal > flatF) {
      const ang = ((cVal - flatF) / (1.0 - flatF)) * (Math.PI * 0.5);
      return [halfCore, Math.sin(ang)];
    }
    if (cVal < -flatF) {
      const ang = ((-cVal - flatF) / (1.0 - flatF)) * (Math.PI * 0.5);
      return [-halfCore, -Math.sin(ang)];
    }
    return [(cVal / flatF) * halfCore, 0.0];
  };

  for (let f = 0; f < 6; f++) {
    const face = CUBE_FACES[f];
    const baseVertex = vCursor;

    for (let iv = 0; iv < gridN; iv++) {
      const tv = ts[iv];
      for (let iu = 0; iu < gridN; iu++) {
        const tu = ts[iu];
        const cx = face.n[0] + tu * face.u[0] + tv * face.v[0];
        const cy = face.n[1] + tu * face.u[1] + tv * face.v[1];
        const cz = face.n[2] + tu * face.u[2] + tv * face.v[2];

        const [qx, bx] = evalAxis(cx, hx);
        const [qy, by] = evalAxis(cy, hy);
        const [qz, bz] = evalAxis(cz, hz);

        const bLen = Math.hypot(bx, by, bz) || 1.0;
        let nx = bx / bLen;
        let ny = by / bLen;
        let nz = bz / bLen;

        let px = qx + nx * r;
        const py = qy + ny * r;
        let pz = qz + nz * r;

        const yNorm = clamp(py / Math.max(1e-4, h) + 0.5, 0.0, 1.0);
        const sx = botSX + (topSX - botSX) * yNorm;
        const sz = botSZ + (topSZ - botSZ) * yNorm;
        const oz = botOZ + (topOZ - botOZ) * yNorm;
        px *= sx;
        pz = pz * sz + oz;

        if (
          Math.abs(topSX - botSX) > 1e-4 ||
          Math.abs(topSZ - botSZ) > 1e-4 ||
          Math.abs(topOZ - botOZ) > 1e-4
        ) {
          const dSxDy = (topSX - botSX) / Math.max(1e-4, h);
          const dSzDy = (topSZ - botSZ) / Math.max(1e-4, h);
          const dOzDy = (topOZ - botOZ) / Math.max(1e-4, h);
          ny -= nx * (qx * dSxDy) + nz * (qz * dSzDy + dOzDy);
          const nLen = Math.hypot(nx, ny, nz) || 1.0;
          nx /= nLen;
          ny /= nLen;
          nz /= nLen;
        }

        const maxAxisN = Math.max(
          Math.abs(bx / bLen),
          Math.abs(by / bLen),
          Math.abs(bz / bLen)
        );
        const bevMask = smoothstep(0.015, 0.28, 1.0 - maxAxisN);

        positions[vCursor * 3 + 0] = px;
        positions[vCursor * 3 + 1] = py;
        positions[vCursor * 3 + 2] = pz;
        normals[vCursor * 3 + 0] = nx;
        normals[vCursor * 3 + 1] = ny;
        normals[vCursor * 3 + 2] = nz;
        bevelMask[vCursor] = bevMask;
        vCursor++;
      }
    }

    for (let iv = 0; iv < gridN - 1; iv++) {
      for (let iu = 0; iu < gridN - 1; iu++) {
        const a = baseVertex + iv * gridN + iu;
        const b = a + 1;
        const c = a + gridN + 1;
        const dIdx = a + gridN;
        indices[iCursor++] = a;
        indices[iCursor++] = b;
        indices[iCursor++] = c;
        indices[iCursor++] = a;
        indices[iCursor++] = c;
        indices[iCursor++] = dIdx;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("aBevelMask", new THREE.BufferAttribute(bevelMask, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

/**
 * Builds the iconic Roblox upright cylinder head with wide toroidal rounded crown
 * and rounded chin bevel caps (`radius ~ 0.138 m, height ~ 0.262 m, cap ~ 0.050 m`).
 */
export function createRobloxCylinderHeadGeometry(
  radius = 0.138,
  height = 0.262,
  capBevel = 0.05,
  radialSegs = 32
): THREE.BufferGeometry {
  const halfH = height * 0.5;
  const bev = Math.min(capBevel, radius * 0.75, halfH * 0.75);
  const coreR = radius - bev;
  const coreY = halfH - bev;
  const arcSegs = 6;

  const profile: { r: number; y: number; nr: number; ny: number; bev: number }[] = [];
  profile.push({ r: 0, y: -halfH, nr: 0, ny: -1, bev: 0 });
  profile.push({ r: coreR, y: -halfH, nr: 0, ny: -1, bev: 0.25 });

  for (let i = 0; i <= arcSegs; i++) {
    const phi = -Math.PI * 0.5 + (i / arcSegs) * (Math.PI * 0.5);
    const cr = Math.cos(phi);
    const sy = Math.sin(phi);
    profile.push({
      r: coreR + bev * cr,
      y: -coreY + bev * sy,
      nr: cr,
      ny: sy,
      bev: Math.sin((i / arcSegs) * Math.PI) * 0.92,
    });
  }

  const wallRings = 3;
  for (let i = 1; i < wallRings; i++) {
    const u = i / wallRings;
    profile.push({
      r: radius,
      y: -coreY + u * (2 * coreY),
      nr: 1,
      ny: 0,
      bev: 0,
    });
  }

  for (let i = 0; i <= arcSegs; i++) {
    const phi = (i / arcSegs) * (Math.PI * 0.5);
    const cr = Math.cos(phi);
    const sy = Math.sin(phi);
    profile.push({
      r: coreR + bev * cr,
      y: coreY + bev * sy,
      nr: cr,
      ny: sy,
      bev: Math.sin((i / arcSegs) * Math.PI) * 0.95,
    });
  }

  profile.push({ r: coreR, y: halfH, nr: 0, ny: 1, bev: 0.25 });
  profile.push({ r: 0, y: halfH, nr: 0, ny: 1, bev: 0 });

  const cols = radialSegs + 1;
  const rows = profile.length;
  const totalVerts = rows * cols;
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const bevelMask = new Float32Array(totalVerts);
  const indices: number[] = [];

  for (let j = 0; j < rows; j++) {
    const pt = profile[j];
    for (let i = 0; i < cols; i++) {
      const theta = (i / radialSegs) * Math.PI * 2;
      const st = Math.sin(theta);
      const ct = Math.cos(theta);
      const idx = j * cols + i;
      positions[idx * 3 + 0] = pt.r * st;
      positions[idx * 3 + 1] = pt.y;
      positions[idx * 3 + 2] = pt.r * ct;
      normals[idx * 3 + 0] = pt.nr * st;
      normals[idx * 3 + 1] = pt.ny;
      normals[idx * 3 + 2] = pt.nr * ct;
      bevelMask[idx] = pt.bev;
    }
  }

  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < radialSegs; i++) {
      const a = j * cols + i;
      const b = a + 1;
      const c = a + cols + 1;
      const dIdx = a + cols;
      indices.push(a, b, c, a, c, dIdx);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geo.setAttribute("aBevelMask", new THREE.BufferAttribute(bevelMask, 1));
  geo.setIndex(indices);
  return geo;
}

// ============================================================================
// PER-BONE RIGID PART MERGER & CONFORMAL COUTURE SHELL BUILDERS
// ============================================================================
export interface PartColorSpec {
  color: string;
  topColor?: string;
  bottomColor?: string;
  plumMask?: number;
  brushStrength?: number;
  bevelBoost?: number;
  materialType?: number;
  hemMudWear?: number;
  bottomHemMud?: number;
  creaseSunMask?: number;
  topSunBleach?: number;
  topCreaseAO?: number;
  bottomCreaseAO?: number;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
}

export interface ConformalWrapOptions extends PartColorSpec {
  sStart?: number;
  sEnd?: number;
  segsS?: number;
  segsY?: number;
  /** Radial offset proud of R15 UpperTorso surface (e.g. 0.011..0.022 m). */
  offsetOut: number;
  /** Solid cloth/leather shell wall thickness (e.g. 0.014..0.018 m). */
  thickness: number;
  cornerR?: number;
  yBotFn: (sNorm: number) => number;
  yTopFn: (sNorm: number) => number;
  foldRippleFn?: (sNorm: number, vY: number) => number;
  halfExtentsFn?: (y: number) => [number, number];
}

export interface SculptedHairCapOptions extends PartColorSpec {
  radialSegs?: number;
  vSegs?: number;
  crownTopY: number;
  puffOut: number;
  backFullness?: number;
  hairlineYFn: (theta: number) => number;
  waveOffsetFn?: (theta: number, v: number) => number;
}

/**
 * Evaluates a point on the 4-zone C1 Minkowski SDF-offset hair/mitra shell
 * (lower occipital bevel -> vertical sidewall -> upper toroidal bevel -> cosine crown dome),
 * allowing napes down to `HEAD_CENTER_Y - 0.112` while keeping `sdfToSkinHead >= +9.6 mm`.
 */
function evalSculptedHairCapPoint(
  opts: SculptedHairCapOptions,
  theta: number,
  v: number,
  out: THREE.Vector3
): void {
  const vSegs = opts.vSegs ?? 20;
  const coreR = 0.088;
  const coreY = 0.081;
  const skinBevel = 0.05;
  const skinTopY = HEAD_CENTER_Y + coreY + skinBevel; // HEAD_CENTER_Y + 0.131
  const basePuff = Math.max(0.018, opts.puffOut);
  const minCrownTop = Math.max(opts.crownTopY, skinTopY + basePuff + 0.016);
  const domeRise = Math.max(0.016, minCrownTop - (skinTopY + basePuff));
  const backFull = Math.max(0, opts.backFullness ?? 0);

  const yStart = clamp(
    opts.hairlineYFn(theta),
    HEAD_CENTER_Y - 0.112,
    HEAD_CENTER_Y + 0.104
  );
  if (v >= 0.9995) {
    out.set(0, skinTopY + basePuff + domeRise, 0);
    return;
  }

  const lowerWallBottom = HEAD_CENTER_Y - coreY;
  const phiBotStart =
    yStart < lowerWallBottom
      ? Math.atan2(lowerWallBottom - yStart, skinBevel)
      : 0;
  const lenBotArc = phiBotStart * (skinBevel + basePuff);
  const yWallStart = Math.max(yStart, lowerWallBottom);
  const lenWall = Math.max(0, HEAD_CENTER_Y + coreY - yWallStart);
  const phiStart =
    yStart > HEAD_CENTER_Y + coreY
      ? Math.asin(clamp((yStart - (HEAD_CENTER_Y + coreY)) / skinBevel, 0, 0.85))
      : 0;
  const lenArc = (Math.PI * 0.5 - phiStart) * (skinBevel + basePuff);
  const lenCrown = coreR;
  const totalArc = lenBotArc + lenWall + lenArc + lenCrown;

  const lipStep = 1.0 / vSegs;
  const u = v <= lipStep ? 0.0 : clamp((v - lipStep) / (1.0 - lipStep), 0, 1);
  const s = u * totalArc;

  const wave = opts.waveOffsetFn ? opts.waveOffsetFn(theta, u) : 0;
  const backLift =
    backFull * smoothstep(0.0, -1.0, Math.cos(theta)) * Math.sin(u * Math.PI * 0.88);
  // Strictly >= +14 mm nominal clearance so deep gouache lock flutes NEVER dip toward skin!
  const fullClearance = Math.max(0.014, basePuff + wave) + backLift;
  const dClearance =
    v < lipStep
      ? 0.0096 + (fullClearance - 0.0096) * smoothstep(0.0, lipStep, v)
      : fullClearance;
  const effR = skinBevel + dClearance;

  let rOuter: number;
  let yOuter: number;
  if (lenBotArc > 1e-6 && s < lenBotArc) {
    const botFrac = s / lenBotArc;
    const phiBot = phiBotStart * (1.0 - botFrac);
    rOuter = coreR + effR * Math.cos(phiBot);
    yOuter = lowerWallBottom - effR * Math.sin(phiBot);
  } else if (lenWall > 1e-6 && s < lenBotArc + lenWall) {
    rOuter = coreR + effR;
    yOuter = yWallStart + (s - lenBotArc);
  } else if (s <= lenBotArc + lenWall + lenArc) {
    const arcFrac = (s - lenBotArc - lenWall) / Math.max(1e-5, lenArc);
    const phi = phiStart + arcFrac * (Math.PI * 0.5 - phiStart);
    rOuter = coreR + effR * Math.cos(phi);
    yOuter = HEAD_CENTER_Y + coreY + effR * Math.sin(phi);
  } else {
    const uCrown = clamp((s - lenBotArc - lenWall - lenArc) / lenCrown, 0, 1);
    rOuter = coreR * (1.0 - uCrown);
    const domeAdd = domeRise * 0.5 * (1.0 - Math.cos(uCrown * Math.PI));
    yOuter = HEAD_CENTER_Y + coreY + effR + domeAdd;
  }

  out.set(rOuter * Math.sin(theta), yOuter, rOuter * Math.cos(theta));
}

export class BoneGeometryBuilder {
  private pos: number[] = [];
  private norm: number[] = [];
  private baseCol: number[] = [];
  private wearData: number[] = [];   // x: bevel, y: plum, z: hemMud, w: matType
  private patinaData: number[] = []; // x: brush, y: restY, z: creaseSun
  private idx: number[] = [];
  private vertCount = 0;
  private readonly boneRestWorldY: number;

  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpNormMat = new THREE.Matrix3();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpPosV = new THREE.Vector3();
  private readonly tmpScaleV = new THREE.Vector3();
  private readonly tmpV = new THREE.Vector3();
  private readonly tmpN = new THREE.Vector3();
  private readonly cMain = new THREE.Color();
  private readonly cTop = new THREE.Color();
  private readonly cBot = new THREE.Color();
  private readonly cOut = new THREE.Color();

  constructor(boneRestWorldY: number) {
    this.boneRestWorldY = boneRestWorldY;
  }

  addGeometry(src: THREE.BufferGeometry, spec: PartColorSpec, disposeSrc = true): void {
    const posAttr = src.getAttribute("position") as THREE.BufferAttribute;
    const normAttr = src.getAttribute("normal") as THREE.BufferAttribute;
    const bevAttr = src.getAttribute("aBevelMask") as THREE.BufferAttribute | undefined;
    // Optional per-vertex paint (linear RGB, replaces the top/bottom gradient) and crease/knock value
    // (added to the part's creaseSun), used by the wearable-gear sculpting kit.
    const tintAttr = src.getAttribute("aTint") as THREE.BufferAttribute | undefined;
    const creaseAttr = src.getAttribute("aCrease") as THREE.BufferAttribute | undefined;
    const srcIdx = src.getIndex();

    const px = spec.pos?.[0] ?? 0;
    const py = spec.pos?.[1] ?? 0;
    const pz = spec.pos?.[2] ?? 0;
    const rx = spec.rot?.[0] ?? 0;
    const ry = spec.rot?.[1] ?? 0;
    const rz = spec.rot?.[2] ?? 0;
    const sx = spec.scale?.[0] ?? 1;
    const sy = spec.scale?.[1] ?? 1;
    const sz = spec.scale?.[2] ?? 1;

    this.tmpEuler.set(rx, ry, rz, "XYZ");
    this.tmpQuat.setFromEuler(this.tmpEuler);
    this.tmpPosV.set(px, py, pz);
    this.tmpScaleV.set(sx, sy, sz);
    this.tmpMat.compose(this.tmpPosV, this.tmpQuat, this.tmpScaleV);
    this.tmpNormMat.getNormalMatrix(this.tmpMat);

    this.cMain.set(spec.color);
    this.cTop.set(spec.topColor ?? spec.color);
    this.cBot.set(spec.bottomColor ?? spec.color);

    const plum = spec.plumMask ?? 1.0;
    const brush = spec.brushStrength ?? 0.85;
    const bevBoost = spec.bevelBoost ?? 1.0;
    const matType = spec.materialType ?? MAT_SKIN_CLAY;
    const baseMud = spec.hemMudWear ?? 0.0;
    const botMud = spec.bottomHemMud ?? 0.0;
    const baseCreaseSun = spec.creaseSunMask ?? 0.0;
    const topSun = spec.topSunBleach ?? 0.0;
    const topAO = spec.topCreaseAO ?? 0.0;
    const botAO = spec.bottomCreaseAO ?? 0.0;

    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const spanY = Math.max(1e-4, maxY - minY);

    const baseV = this.vertCount;
    for (let i = 0; i < posAttr.count; i++) {
      const lx = posAttr.getX(i);
      const ly = posAttr.getY(i);
      const lz = posAttr.getZ(i);
      this.tmpV.set(lx, ly, lz).applyMatrix4(this.tmpMat);
      this.tmpN
        .set(normAttr.getX(i), normAttr.getY(i), normAttr.getZ(i))
        .applyMatrix3(this.tmpNormMat)
        .normalize();

      const uY = clamp((ly - minY) / spanY, 0, 1);
      if (tintAttr) {
        this.cOut.setRGB(tintAttr.getX(i), tintAttr.getY(i), tintAttr.getZ(i));
      } else if (uY < 0.5) {
        this.cOut.copy(this.cBot).lerp(this.cMain, uY * 2.0);
      } else {
        this.cOut.copy(this.cMain).lerp(this.cTop, (uY - 0.5) * 2.0);
      }

      const mudVal = clamp(
        baseMud + botMud * (1.0 - smoothstep(0.0, 0.38, uY)),
        0,
        1
      );
      const creaseSunVal = clamp(
        baseCreaseSun +
          topSun * smoothstep(0.45, 1.0, uY) -
          topAO * smoothstep(0.65, 1.0, uY) -
          botAO * (1.0 - smoothstep(0.0, 0.32, uY)) +
          (creaseAttr ? creaseAttr.getX(i) : 0),
        -1,
        1
      );

      this.pos.push(this.tmpV.x, this.tmpV.y, this.tmpV.z);
      this.norm.push(this.tmpN.x, this.tmpN.y, this.tmpN.z);
      this.baseCol.push(this.cOut.r, this.cOut.g, this.cOut.b);
      this.wearData.push(
        (bevAttr ? bevAttr.getX(i) : 0.16) * bevBoost,
        plum,
        mudVal,
        matType
      );
      this.patinaData.push(
        brush,
        Math.max(0, this.boneRestWorldY + this.tmpV.y),
        creaseSunVal
      );
      this.vertCount++;
    }

    const flipWinding = sx * sy * sz < 0;
    if (srcIdx) {
      for (let i = 0; i < srcIdx.count; i += 3) {
        const i0 = baseV + srcIdx.getX(i);
        const i1 = baseV + srcIdx.getX(i + 1);
        const i2 = baseV + srcIdx.getX(i + 2);
        if (flipWinding) {
          this.idx.push(i0, i2, i1);
        } else {
          this.idx.push(i0, i1, i2);
        }
      }
    } else {
      for (let i = 0; i < posAttr.count; i += 3) {
        if (flipWinding) {
          this.idx.push(baseV + i, baseV + i + 2, baseV + i + 1);
        } else {
          this.idx.push(baseV + i, baseV + i + 1, baseV + i + 2);
        }
      }
    }

    if (disposeSrc) {
      src.dispose();
    }
  }

  addBlock(
    w: number,
    h: number,
    d: number,
    bevel: number,
    spec: PartColorSpec & { segs?: number; taper?: ChamferedBlockTaper }
  ): void {
    const geo = createChamferedBlockGeometry(
      w,
      h,
      d,
      bevel,
      spec.segs ?? 2,
      spec.taper
    );
    this.addGeometry(geo, spec, true);
  }

  /**
   * Conformal Rounded-Rectangle Torso Wrap Shell Generator:
   * Hugs `offsetOut` meters cleanly outside the exact R15 `UpperTorso` (or `LowerTorso`)
   * rounded-rectangle contour with arbitrary oblique/curved top & bottom drape lines `yTopFn(s), yBotFn(s)`
   * and solid stitched wall thickness — ZERO protruding rotated-box corners and ZERO z-fighting!
   */
  addConformalTorsoWrap(opts: ConformalWrapOptions): void {
    const sStart = opts.sStart ?? 0;
    const sEnd = opts.sEnd ?? 1;
    const closed = Math.abs(sEnd - sStart - 1.0) < 1e-4;
    const segsS = opts.segsS ?? 48;
    const segsY = opts.segsY ?? 8;
    const cols = segsS + 1;
    const rows = segsY + 1;
    const cornerR = opts.cornerR ?? 0.038;
    const extFn = opts.halfExtentsFn ?? evalUpperTorsoHalfExtents;
    const thick = opts.thickness;

    const gridVerts = rows * cols;
    const posList: number[] = new Array(gridVerts * 2 * 3);
    const norList: number[] = new Array(gridVerts * 2 * 3);
    const bevList: number[] = new Array(gridVerts * 2);
    const indices: number[] = [];

    const evalOuterPoint = (
      sVal: number,
      vY: number,
      out: THREE.Vector3
    ): [number, number, number] => {
      const yB = opts.yBotFn(sVal);
      const yT = Math.max(yB + 0.008, opts.yTopFn(sVal));
      const y = yB + (yT - yB) * vY;
      const [baseHW, baseHD] = extFn(y);
      const ripple = opts.foldRippleFn ? opts.foldRippleFn(sVal, vY) : 0;
      const hw = baseHW + opts.offsetOut + ripple;
      const hd = baseHD + opts.offsetOut + ripple;
      const [cx, cz, nx, nz, cMask] = sampleRoundedRectContour(
        sVal,
        hw,
        hd,
        cornerR + opts.offsetOut * 0.5
      );
      out.set(cx, y, cz);
      return [nx, nz, cMask];
    };

    const pCur = new THREE.Vector3();
    const pDs = new THREE.Vector3();
    const pDv = new THREE.Vector3();
    const dS = new THREE.Vector3();
    const dV = new THREE.Vector3();
    const nVec = new THREE.Vector3();
    const epsS = 0.003;
    const epsV = 0.02;

    for (let iv = 0; iv < rows; iv++) {
      const vY = iv / segsY;
      const edgeRim =
        iv === 0 || iv === segsY ? 0.88 : iv === 1 || iv === segsY - 1 ? 0.35 : 0.0;
      for (let is = 0; is < cols; is++) {
        const sVal = sStart + (is / segsS) * (sEnd - sStart);
        const [nx2d, nz2d, cMask] = evalOuterPoint(sVal, vY, pCur);
        evalOuterPoint(sVal + epsS, vY, pDs);
        evalOuterPoint(sVal, Math.min(1, vY + epsV), pDv);

        dS.subVectors(pDs, pCur);
        if (vY + epsV <= 1.0) {
          dV.subVectors(pDv, pCur);
        } else {
          evalOuterPoint(sVal, Math.max(0, vY - epsV), pDv);
          dV.subVectors(pCur, pDv);
        }
        nVec.crossVectors(dS, dV);
        if (nVec.lengthSq() < 1e-10) {
          nVec.set(nx2d, 0, nz2d);
        } else {
          nVec.normalize();
        }

        const oIdx = iv * cols + is;
        const iIdx = gridVerts + oIdx;
        posList[oIdx * 3 + 0] = pCur.x;
        posList[oIdx * 3 + 1] = pCur.y;
        posList[oIdx * 3 + 2] = pCur.z;
        norList[oIdx * 3 + 0] = nVec.x;
        norList[oIdx * 3 + 1] = nVec.y;
        norList[oIdx * 3 + 2] = nVec.z;
        bevList[oIdx] = Math.max(cMask * 0.65, edgeRim);

        // Inner wall inset smoothly toward torso center along horizontal contour normal
        posList[iIdx * 3 + 0] = pCur.x - nx2d * thick;
        posList[iIdx * 3 + 1] = pCur.y;
        posList[iIdx * 3 + 2] = pCur.z - nz2d * thick;
        norList[iIdx * 3 + 0] = -nVec.x;
        norList[iIdx * 3 + 1] = -nVec.y;
        norList[iIdx * 3 + 2] = -nVec.z;
        bevList[iIdx] = Math.max(cMask * 0.45, edgeRim * 0.8);
      }
    }

    // Outer & inner shell faces
    for (let iv = 0; iv < segsY; iv++) {
      for (let is = 0; is < segsS; is++) {
        const a = iv * cols + is;
        const b = a + 1;
        const c = a + cols + 1;
        const d = a + cols;
        indices.push(a, b, c, a, c, d);

        const ia = gridVerts + a;
        const ib = gridVerts + b;
        const ic = gridVerts + c;
        const id = gridVerts + d;
        indices.push(ia, ic, ib, ia, id, ic);
      }
    }

    // Dedicated rim-wall vertices with outward edge normals (zero antiparallel +n/-n seam interpolation!)
    const pushRimVert = (srcIdx: number, nx: number, ny: number, nz: number): number => {
      const idx = posList.length / 3;
      posList.push(posList[srcIdx * 3], posList[srcIdx * 3 + 1], posList[srcIdx * 3 + 2]);
      norList.push(nx, ny, nz);
      bevList.push(bevList[srcIdx]);
      return idx;
    };
    const pushRimQuad = (
      aSrc: number,
      bSrc: number,
      cSrc: number,
      dSrc: number,
      nx: number,
      ny: number,
      nz: number
    ) => {
      const len = Math.hypot(nx, ny, nz);
      const ux = len > 1e-6 ? nx / len : 0;
      const uy = len > 1e-6 ? ny / len : 1;
      const uz = len > 1e-6 ? nz / len : 0;
      const va = pushRimVert(aSrc, ux, uy, uz);
      const vb = pushRimVert(bSrc, ux, uy, uz);
      const vc = pushRimVert(cSrc, ux, uy, uz);
      const vd = pushRimVert(dSrc, ux, uy, uz);
      indices.push(va, vb, vc, va, vc, vd);
    };

    // Stitch bottom hem (v = 0) & top selvedge border (v = segsY)
    for (let is = 0; is < segsS; is++) {
      const ob0 = is;
      const ob1 = is + 1;
      const ib0 = gridVerts + ob0;
      const ib1 = gridVerts + ob1;
      pushRimQuad(ob0, ib0, ib1, ob1, 0, -1, 0);

      const ot0 = segsY * cols + is;
      const ot1 = ot0 + 1;
      const it0 = gridVerts + ot0;
      const it1 = gridVerts + ot1;
      pushRimQuad(ot0, ot1, it1, it0, 0, 1, 0);
    }

    // Stitch open vertical start/end lapels when wrap is a C-cloak, jerkin, or apron
    if (!closed) {
      for (let iv = 0; iv < segsY; iv++) {
        const os0 = iv * cols;
        const os1 = (iv + 1) * cols;
        const is0 = gridVerts + os0;
        const is1 = gridVerts + os1;
        const tsx = posList[os0 * 3] - posList[(os0 + 1) * 3];
        const tsz = posList[os0 * 3 + 2] - posList[(os0 + 1) * 3 + 2];
        pushRimQuad(os0, os1, is1, is0, tsx, 0, tsz);

        const oe0 = iv * cols + segsS;
        const oe1 = (iv + 1) * cols + segsS;
        const ie0 = gridVerts + oe0;
        const ie1 = gridVerts + oe1;
        const tex = posList[oe0 * 3] - posList[(oe0 - 1) * 3];
        const tez = posList[oe0 * 3 + 2] - posList[(oe0 - 1) * 3 + 2];
        pushRimQuad(oe0, ie0, ie1, oe1, tex, 0, tez);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(posList, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(norList, 3));
    geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bevList, 1));
    geo.setIndex(indices);
    this.addGeometry(geo, opts, true);
  }

  /**
   * Unified Seamless Gouache Hair / Mitra Kerchief Cap Generator (Exact Minkowski SDF-Offset Shell):
   * Wraps outside the Roblox cylindrical head `(coreR = 0.088, coreY = 0.081, bevel = 0.050)` along its
   * exact outward Euclidean normal across 4 C1-continuous zones (occipital nape -> sidewall -> top bevel -> crown dome),
   * guaranteeing `sdfToSkinHead >= +0.009 m` at 100% of vertices & centroids with zero bald crown or shaved nape!
   */
  addSculptedHairCap(opts: SculptedHairCapOptions): void {
    const radialSegs = opts.radialSegs ?? 48;
    const vSegs = opts.vSegs ?? 20;
    const mergedOpts: SculptedHairCapOptions = { ...opts, radialSegs, vSegs };
    const cols = radialSegs + 1;
    const rows = vSegs + 1;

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
        evalSculptedHairCapPoint(mergedOpts, theta, v, p0);

        if (iv === vSegs) {
          nV.set(0, 1, 0);
        } else {
          evalSculptedHairCapPoint(mergedOpts, theta + 0.025, v, pT);
          evalSculptedHairCapPoint(mergedOpts, theta, Math.min(0.998, v + 0.025), pV);
          dT.subVectors(pT, p0);
          dV.subVectors(pV, p0);
          nV.crossVectors(dT, dV);
          if (nV.lengthSq() < 1e-10) {
            nV.set(Math.sin(theta), 0.35, Math.cos(theta)).normalize();
          } else {
            nV.normalize();
          }
        }

        const idx = iv * cols + it;
        positions[idx * 3 + 0] = p0.x;
        positions[idx * 3 + 1] = p0.y;
        positions[idx * 3 + 2] = p0.z;
        normals[idx * 3 + 0] = nV.x;
        normals[idx * 3 + 1] = nV.y;
        normals[idx * 3 + 2] = nV.z;
        bevels[idx] = iv <= 1 ? 0.62 : iv === 2 ? 0.36 : 0.2;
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
    this.addGeometry(geo, mergedOpts, true);
  }

  /**
   * Curved U-Wrap Pleated Tunica / Stola Skirt Panel Generator:
   * Wraps smoothly across front (`frontSign = +1`) or back (`frontSign = -1`) and curves
   * backward/forward around both hip corners to overlap the lateral hip gussets with zero thigh gaps!
   */
  addCurvedSkirtPanel(
    frontSign: 1 | -1,
    halfWTop: number,
    flareScale: number,
    panelH: number,
    pleatCount: number,
    spec: PartColorSpec & { yTop?: number; zFront?: number; wrapBackDepth?: number; thickness?: number }
  ): void {
    const segsU = 22;
    const segsV = 8;
    const cols = segsU + 1;
    const rows = segsV + 1;
    const yTop = spec.yTop ?? 0.012;
    const yBot = yTop - panelH;
    const zFront = spec.zFront ?? 0.032;
    const wrapDepth = spec.wrapBackDepth ?? 0.064;
    const thick = spec.thickness ?? 0.015;

    const evalSurf = (uSigned: number, v: number, out: THREE.Vector3): void => {
      const xDir = frontSign > 0 ? uSigned : -uSigned;
      const hw = halfWTop * (flareScale + (1.0 - flareScale) * v);
      const wrapT = smoothstep(0.54, 1.0, Math.abs(uSigned));
      const wrapDepthV = wrapDepth * (1.0 - v * 0.48);
      const pleatAmp = (1.0 - v * 0.68) * (1.0 - wrapT * 0.65) * 0.0034;
      const pleat = pleatCount > 0 ? Math.sin(xDir * Math.PI * pleatCount) * pleatAmp : 0;
      const x = xDir * hw * (1.0 - wrapT * wrapT * 0.055);
      const y = yBot + (yTop - yBot) * v - (1.0 - v) * Math.abs(pleat) * 0.45;
      const z = frontSign * (zFront - wrapT * wrapT * wrapDepthV + pleat);
      out.set(x, y, z);
    };

    const gridVerts = rows * cols;
    const posList: number[] = new Array(gridVerts * 2 * 3);
    const norList: number[] = new Array(gridVerts * 2 * 3);
    const bevList: number[] = new Array(gridVerts * 2);
    const indices: number[] = [];

    const p0 = new THREE.Vector3();
    const pU = new THREE.Vector3();
    const pV = new THREE.Vector3();
    const dU = new THREE.Vector3();
    const dV = new THREE.Vector3();
    const nV = new THREE.Vector3();

    for (let iv = 0; iv < rows; iv++) {
      const v = iv / segsV;
      for (let iu = 0; iu < cols; iu++) {
        const uSigned = (iu / segsU) * 2 - 1;
        evalSurf(uSigned, v, p0);
        evalSurf(Math.min(1, uSigned + 0.04), v, pU);
        evalSurf(uSigned, Math.min(1, v + 0.05), pV);

        if (uSigned + 0.04 <= 1.0) {
          dU.subVectors(pU, p0);
        } else {
          evalSurf(uSigned - 0.04, v, pU);
          dU.subVectors(p0, pU);
        }
        if (v + 0.05 <= 1.0) {
          dV.subVectors(pV, p0);
        } else {
          evalSurf(uSigned, v - 0.05, pV);
          dV.subVectors(p0, pV);
        }
        nV.crossVectors(dU, dV);
        if (nV.lengthSq() < 1e-10) nV.set(0, 0, frontSign);
        else nV.normalize();

        const oIdx = iv * cols + iu;
        const iIdx = gridVerts + oIdx;
        posList[oIdx * 3 + 0] = p0.x;
        posList[oIdx * 3 + 1] = p0.y;
        posList[oIdx * 3 + 2] = p0.z;
        norList[oIdx * 3 + 0] = nV.x;
        norList[oIdx * 3 + 1] = nV.y;
        norList[oIdx * 3 + 2] = nV.z;
        const isEdge = iv === 0 || iu === 0 || iu === segsU ? 0.72 : 0.22;
        bevList[oIdx] = isEdge;

        posList[iIdx * 3 + 0] = p0.x - nV.x * thick;
        posList[iIdx * 3 + 1] = p0.y - nV.y * thick;
        posList[iIdx * 3 + 2] = p0.z - nV.z * thick;
        norList[iIdx * 3 + 0] = -nV.x;
        norList[iIdx * 3 + 1] = -nV.y;
        norList[iIdx * 3 + 2] = -nV.z;
        bevList[iIdx] = isEdge * 0.7;
      }
    }

    for (let iv = 0; iv < segsV; iv++) {
      for (let iu = 0; iu < segsU; iu++) {
        const a = iv * cols + iu;
        const b = a + 1;
        const c = a + cols + 1;
        const d = a + cols;
        indices.push(a, b, c, a, c, d);

        const ia = gridVerts + a;
        const ib = gridVerts + b;
        const ic = gridVerts + c;
        const id = gridVerts + d;
        indices.push(ia, ic, ib, ia, id, ic);
      }
    }

    const pushRimVert = (srcIdx: number, nx: number, ny: number, nz: number): number => {
      const idx = posList.length / 3;
      posList.push(posList[srcIdx * 3], posList[srcIdx * 3 + 1], posList[srcIdx * 3 + 2]);
      norList.push(nx, ny, nz);
      bevList.push(bevList[srcIdx]);
      return idx;
    };
    const pushRimQuad = (
      aSrc: number,
      bSrc: number,
      cSrc: number,
      dSrc: number,
      nx: number,
      ny: number,
      nz: number
    ) => {
      const len = Math.hypot(nx, ny, nz);
      const ux = len > 1e-6 ? nx / len : 0;
      const uy = len > 1e-6 ? ny / len : 1;
      const uz = len > 1e-6 ? nz / len : 0;
      const va = pushRimVert(aSrc, ux, uy, uz);
      const vb = pushRimVert(bSrc, ux, uy, uz);
      const vc = pushRimVert(cSrc, ux, uy, uz);
      const vd = pushRimVert(dSrc, ux, uy, uz);
      indices.push(va, vb, vc, va, vc, vd);
    };

    for (let iu = 0; iu < segsU; iu++) {
      const ob0 = iu;
      const ob1 = iu + 1;
      const ib0 = gridVerts + ob0;
      const ib1 = gridVerts + ob1;
      pushRimQuad(ob0, ib0, ib1, ob1, 0, -1, 0);

      const ot0 = segsV * cols + iu;
      const ot1 = ot0 + 1;
      const it0 = gridVerts + ot0;
      const it1 = gridVerts + ot1;
      pushRimQuad(ot0, ot1, it1, it0, 0, 1, 0);
    }

    for (let iv = 0; iv < segsV; iv++) {
      const os0 = iv * cols;
      const os1 = (iv + 1) * cols;
      const is0 = gridVerts + os0;
      const is1 = gridVerts + os1;
      const tsx = posList[os0 * 3] - posList[(os0 + 1) * 3];
      const tsz = posList[os0 * 3 + 2] - posList[(os0 + 1) * 3 + 2];
      pushRimQuad(os0, os1, is1, is0, tsx, 0, tsz);

      const oe0 = iv * cols + segsU;
      const oe1 = (iv + 1) * cols + segsU;
      const ie0 = gridVerts + oe0;
      const ie1 = gridVerts + oe1;
      const tex = posList[oe0 * 3] - posList[(oe0 - 1) * 3];
      const tez = posList[oe0 * 3 + 2] - posList[(oe0 - 1) * 3 + 2];
      pushRimQuad(oe0, ie0, ie1, oe1, tex, 0, tez);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(posList, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(norList, 3));
    geo.setAttribute("aBevelMask", new THREE.Float32BufferAttribute(bevList, 1));
    geo.setIndex(indices);
    this.addGeometry(geo, spec, true);
  }

  /**
   * Revolves a 2D `(r, y)` profile around Y (`theta` in `[thetaStart, thetaStart + thetaLength]`).
   * Profile proceeds from bottom to top on the outside (`+dy` outward `+r`).
   */
  addLathe(
    pts: readonly [number, number][],
    radialSegs: number,
    spec: PartColorSpec & {
      thetaStart?: number;
      thetaLength?: number;
      doubleSidedShell?: number;
    }
  ): void {
    const tStart = spec.thetaStart ?? 0;
    const tLen = spec.thetaLength ?? Math.PI * 2;
    const rows = pts.length;
    const cols = radialSegs + 1;

    const segNR = new Float32Array(rows - 1);
    const segNY = new Float32Array(rows - 1);
    for (let j = 0; j < rows - 1; j++) {
      const dr = pts[j + 1][0] - pts[j][0];
      const dy = pts[j + 1][1] - pts[j][1];
      const len = Math.hypot(dr, dy) || 1.0;
      segNR[j] = dy / len;
      segNY[j] = -dr / len;
    }

    const vertNR = new Float32Array(rows);
    const vertNY = new Float32Array(rows);
    const vertBev = new Float32Array(rows);
    for (let j = 0; j < rows; j++) {
      if (j === 0) {
        vertNR[j] = segNR[0];
        vertNY[j] = segNY[0];
      } else if (j === rows - 1) {
        vertNR[j] = segNR[rows - 2];
        vertNY[j] = segNY[rows - 2];
      } else {
        const nx = segNR[j - 1] + segNR[j];
        const ny = segNY[j - 1] + segNY[j];
        const l = Math.hypot(nx, ny) || 1.0;
        vertNR[j] = nx / l;
        vertNY[j] = ny / l;
        const crease = 1.0 - clamp(segNR[j - 1] * segNR[j] + segNY[j - 1] * segNY[j], -1, 1);
        vertBev[j] = clamp(crease * 1.4, 0.12, 0.9);
      }
    }

    const totalVerts = rows * cols;
    const positions = new Float32Array(totalVerts * 3);
    const normals = new Float32Array(totalVerts * 3);
    const bevels = new Float32Array(totalVerts);
    const indices: number[] = [];

    for (let j = 0; j < rows; j++) {
      const [r, y] = pts[j];
      for (let i = 0; i < cols; i++) {
        const theta = tStart + (i / radialSegs) * tLen;
        const st = Math.sin(theta);
        const ct = Math.cos(theta);
        const idx = j * cols + i;
        positions[idx * 3 + 0] = r * st;
        positions[idx * 3 + 1] = y;
        positions[idx * 3 + 2] = r * ct;
        normals[idx * 3 + 0] = vertNR[j] * st;
        normals[idx * 3 + 1] = vertNY[j];
        normals[idx * 3 + 2] = vertNR[j] * ct;
        bevels[idx] = vertBev[j];
      }
    }

    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < radialSegs; i++) {
        const a = j * cols + i;
        const b = a + 1;
        const c = a + cols + 1;
        const dIdx = a + cols;
        indices.push(a, b, c, a, c, dIdx);
      }
    }

    const shell = spec.doubleSidedShell ?? 0;
    if (shell > 0) {
      const innerBase = totalVerts;
      const pos2 = new Float32Array(totalVerts * 2 * 3);
      const norm2 = new Float32Array(totalVerts * 2 * 3);
      const bev2 = new Float32Array(totalVerts * 2);
      pos2.set(positions, 0);
      norm2.set(normals, 0);
      bev2.set(bevels, 0);

      for (let v = 0; v < totalVerts; v++) {
        const nx = normals[v * 3 + 0];
        const ny = normals[v * 3 + 1];
        const nz = normals[v * 3 + 2];
        pos2[(innerBase + v) * 3 + 0] = positions[v * 3 + 0] - nx * shell;
        pos2[(innerBase + v) * 3 + 1] = positions[v * 3 + 1] - ny * shell;
        pos2[(innerBase + v) * 3 + 2] = positions[v * 3 + 2] - nz * shell;
        norm2[(innerBase + v) * 3 + 0] = -nx;
        norm2[(innerBase + v) * 3 + 1] = -ny;
        norm2[(innerBase + v) * 3 + 2] = -nz;
        bev2[innerBase + v] = bevels[v];
      }

      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < radialSegs; i++) {
          const a = innerBase + j * cols + i;
          const b = a + 1;
          const c = a + cols + 1;
          const dIdx = a + cols;
          indices.push(a, c, b, a, dIdx, c);
        }
      }

      for (let j = 0; j < rows - 1; j++) {
        const o0 = j * cols;
        const o1 = (j + 1) * cols;
        const i0 = innerBase + o0;
        const i1 = innerBase + o1;
        indices.push(o0, o1, i1, o0, i1, i0);

        const oe0 = j * cols + radialSegs;
        const oe1 = (j + 1) * cols + radialSegs;
        const ie0 = innerBase + oe0;
        const ie1 = innerBase + oe1;
        indices.push(oe0, ie1, oe1, oe0, ie0, ie1);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos2, 3));
      geo.setAttribute("normal", new THREE.BufferAttribute(norm2, 3));
      geo.setAttribute("aBevelMask", new THREE.BufferAttribute(bev2, 1));
      geo.setIndex(indices);
      this.addGeometry(geo, spec, true);
      return;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geo.setAttribute("aBevelMask", new THREE.BufferAttribute(bevels, 1));
    geo.setIndex(indices);
    this.addGeometry(geo, spec, true);
  }

  /**
   * Sweeps a smooth variable-radius tube with rounded hemisphere end-caps along 3D control points.
   */
  addTube(
    controlPoints: readonly [number, number, number][],
    radiusFn: (u: number) => number,
    tubularSegs: number,
    radialSegs: number,
    spec: PartColorSpec & { flattenZ?: number }
  ): void {
    const curve = new THREE.CatmullRomCurve3(
      controlPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const frames = curve.computeFrenetFrames(tubularSegs, false);
    const cols = radialSegs + 1;
    const rows = tubularSegs + 3;
    const positions = new Float32Array(rows * cols * 3);
    const normals = new Float32Array(rows * cols * 3);
    const bevels = new Float32Array(rows * cols);
    const indices: number[] = [];
    const flatZ = spec.flattenZ ?? 1.0;

    const pPt = new THREE.Vector3();
    for (let it = 0; it <= tubularSegs; it++) {
      const u = it / tubularSegs;
      curve.getPointAt(u, pPt);
      const N = frames.normals[it];
      const B = frames.binormals[it];
      const rad = radiusFn(u);
      const row = it + 1;

      for (let ip = 0; ip < cols; ip++) {
        const phi = (ip / radialSegs) * Math.PI * 2;
        const cp = Math.cos(phi);
        const sp = Math.sin(phi);
        const nx = cp * N.x + sp * B.x;
        const ny = cp * N.y + sp * B.y;
        const nz = (cp * N.z + sp * B.z) * flatZ;
        const nLen = Math.hypot(nx, ny, nz) || 1.0;
        const idx = row * cols + ip;
        positions[idx * 3 + 0] = pPt.x + rad * (cp * N.x + sp * B.x);
        positions[idx * 3 + 1] = pPt.y + rad * (cp * N.y + sp * B.y);
        positions[idx * 3 + 2] = pPt.z + rad * (cp * N.z + sp * B.z) * flatZ;
        normals[idx * 3 + 0] = nx / nLen;
        normals[idx * 3 + 1] = ny / nLen;
        normals[idx * 3 + 2] = nz / nLen;
        bevels[idx] = 0.35;
      }
    }

    const pStart = curve.getPointAt(0);
    const tStart = frames.tangents[0];
    const rStart = radiusFn(0);
    const pEnd = curve.getPointAt(1);
    const tEnd = frames.tangents[tubularSegs];
    const rEnd = radiusFn(1);

    for (let ip = 0; ip < cols; ip++) {
      const sIdx = ip;
      positions[sIdx * 3 + 0] = pStart.x - tStart.x * rStart * 0.45;
      positions[sIdx * 3 + 1] = pStart.y - tStart.y * rStart * 0.45;
      positions[sIdx * 3 + 2] = pStart.z - tStart.z * rStart * 0.45;
      normals[sIdx * 3 + 0] = -tStart.x;
      normals[sIdx * 3 + 1] = -tStart.y;
      normals[sIdx * 3 + 2] = -tStart.z;
      bevels[sIdx] = 0.55;

      const eIdx = (tubularSegs + 2) * cols + ip;
      positions[eIdx * 3 + 0] = pEnd.x + tEnd.x * rEnd * 0.45;
      positions[eIdx * 3 + 1] = pEnd.y + tEnd.y * rEnd * 0.45;
      positions[eIdx * 3 + 2] = pEnd.z + tEnd.z * rEnd * 0.45;
      normals[eIdx * 3 + 0] = tEnd.x;
      normals[eIdx * 3 + 1] = tEnd.y;
      normals[eIdx * 3 + 2] = tEnd.z;
      bevels[eIdx] = 0.55;
    }

    for (let r = 0; r < rows - 1; r++) {
      for (let ip = 0; ip < radialSegs; ip++) {
        const a = r * cols + ip;
        const b = a + 1;
        const c = a + cols + 1;
        const dIdx = a + cols;
        indices.push(a, b, c, a, c, dIdx);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
    geo.setAttribute("aBevelMask", new THREE.BufferAttribute(bevels, 1));
    geo.setIndex(indices);
    this.addGeometry(geo, spec, true);
  }

  buildMesh(
    name: string,
    material: THREE.Material,
    trackedGeos: THREE.BufferGeometry[]
  ): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(this.norm, 3));
    geo.setAttribute("aBaseColor", new THREE.Float32BufferAttribute(this.baseCol, 3));
    geo.setAttribute("aWearData", new THREE.Float32BufferAttribute(this.wearData, 4));
    geo.setAttribute("aPatinaData", new THREE.Float32BufferAttribute(this.patinaData, 3));
    geo.setIndex(this.idx);
    geo.computeBoundingSphere();
    trackedGeos.push(geo);

    const mesh = new THREE.Mesh(geo, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

// ============================================================================
// 10 HISTORICAL CAMPANIAN VILLA RUSTICA ROLE SPECIFICATIONS
// ============================================================================
interface RoleVisualSpec {
  heightScale: number;
  skinHex: string;
  hairHex: string;
  tunicaHex: string;
  tunicaShadeHex: string;
  trimHex?: string;
  claviHex?: string;
  beltHex: string;
  sleeveRatio: number;
  rolledSleeveCuff?: boolean;
  longStola: boolean;
  footwear: "calcei" | "calcei_red" | "perones" | "soleae";
  shoeHex: string;
  twoHandedVessel: boolean;
  mudWearLevel: number;
}

function getRoleSpec(role: RomanRoleId, rng: () => number): RoleVisualSpec {
  const skinPick = (preferredIdx: number): string => {
    const jitter = rng() < 0.25 ? (preferredIdx + 1) % MEDITERRANEAN_SKINS.length : preferredIdx;
    return MEDITERRANEAN_SKINS[jitter];
  };

  switch (role) {
    case "vilicus":
      return {
        heightScale: 1.01,
        skinHex: skinPick(0),
        hairHex: "#341e14",
        tunicaHex: "#eadec9",
        tunicaShadeHex: "#d8cab0",
        claviHex: "#9e3c32",
        beltHex: "#543422",
        sleeveRatio: 0.72,
        longStola: false,
        footwear: "calcei",
        shoeHex: "#4a2e1f",
        twoHandedVessel: false,
        mudWearLevel: 0.28,
      };
    case "vilica":
      return {
        heightScale: 0.98,
        skinHex: skinPick(3),
        hairHex: "#452718",
        tunicaHex: "#b85852",
        tunicaShadeHex: "#9b443f",
        trimHex: "#efe3cc",
        beltHex: "#d99b4e",
        sleeveRatio: 0.78,
        longStola: true,
        footwear: "calcei",
        shoeHex: "#6b4032",
        twoHandedVessel: true,
        mudWearLevel: 0.34,
      };
    case "vindemiator":
      return {
        heightScale: 1.0,
        skinHex: skinPick(2),
        hairHex: "#241610",
        tunicaHex: "#6e7d4e",
        tunicaShadeHex: "#59673d",
        trimHex: "#8d9968",
        beltHex: "#6e4b30",
        sleeveRatio: 0.46,
        rolledSleeveCuff: true,
        longStola: false,
        footwear: "perones",
        shoeHex: "#5c3d28",
        twoHandedVessel: false,
        mudWearLevel: 0.58,
      };
    case "agricola":
      return {
        heightScale: 1.01,
        skinHex: skinPick(2),
        hairHex: "#452718",
        tunicaHex: "#b57449",
        tunicaShadeHex: "#945833",
        trimHex: "#c9b696",
        beltHex: "#4b2e1d",
        sleeveRatio: 0.38,
        rolledSleeveCuff: true,
        longStola: false,
        footwear: "perones",
        shoeHex: "#543724",
        twoHandedVessel: false,
        mudWearLevel: 0.72,
      };
    case "cellarius":
      return {
        heightScale: 1.02,
        skinHex: skinPick(1),
        hairHex: "#241610",
        tunicaHex: "#a85838",
        tunicaShadeHex: "#8c4529",
        trimHex: "#dfd3be",
        beltHex: "#5e3d29",
        sleeveRatio: 0.48,
        rolledSleeveCuff: true,
        longStola: false,
        footwear: "soleae",
        shoeHex: "#4a3020",
        twoHandedVessel: true,
        mudWearLevel: 0.42,
      };
    case "aquaria":
      return {
        heightScale: 0.97,
        skinHex: skinPick(0),
        hairHex: "#241610",
        tunicaHex: "#587591",
        tunicaShadeHex: "#466078",
        trimHex: "#d8a254",
        beltHex: "#c99246",
        sleeveRatio: 0.65,
        longStola: false,
        footwear: "soleae",
        shoeHex: "#593a27",
        twoHandedVessel: true,
        mudWearLevel: 0.38,
      };
    case "pastor":
      return {
        heightScale: 1.01,
        skinHex: skinPick(2),
        hairHex: "#562c18",
        tunicaHex: "#c9bba4",
        tunicaShadeHex: "#b2a38b",
        beltHex: "#543725",
        sleeveRatio: 0.68,
        longStola: false,
        footwear: "perones",
        shoeHex: "#573927",
        twoHandedVessel: false,
        mudWearLevel: 0.64,
      };
    case "bubulcus":
      return {
        heightScale: 1.03,
        skinHex: skinPick(2),
        hairHex: "#341e14",
        tunicaHex: "#7d5c43",
        tunicaShadeHex: "#634732",
        trimHex: "#9c6e44",
        beltHex: "#452b1b",
        sleeveRatio: 0.44,
        rolledSleeveCuff: true,
        longStola: false,
        footwear: "perones",
        shoeHex: "#4d3322",
        twoHandedVessel: false,
        mudWearLevel: 0.68,
      };
    case "dominus":
      return {
        heightScale: 1.03,
        skinHex: skinPick(3),
        hairHex: "#3a373e",
        tunicaHex: "#f3ead8",
        tunicaShadeHex: "#e3d7be",
        claviHex: "#5c3456",
        trimHex: "#c9743c",
        beltHex: "#75462f",
        sleeveRatio: 0.78,
        longStola: false,
        footwear: "calcei_red",
        shoeHex: "#8c2f2b",
        twoHandedVessel: false,
        mudWearLevel: 0.14,
      };
    case "puella":
      return {
        heightScale: 0.76,
        skinHex: skinPick(3),
        hairHex: "#562c18",
        tunicaHex: "#f2e6d0",
        tunicaShadeHex: "#e2d2b6",
        trimHex: "#c95c4c",
        beltHex: "#c95c4c",
        sleeveRatio: 0.58,
        longStola: false,
        footwear: "soleae",
        shoeHex: "#69442e",
        twoHandedVessel: false,
        mudWearLevel: 0.24,
      };
  }
}

// ============================================================================
// HEAD, FACIAL FEATURES, UNIFIED SEAMLESS HAIR CAPS & HEADGEAR BUILDER
// ============================================================================
function buildHeadMesh(
  role: RomanRoleId,
  spec: RoleVisualSpec,
  headGeoProto: THREE.BufferGeometry,
  material: THREE.Material,
  trackedGeos: THREE.BufferGeometry[],
  /** under a helmet: the head and face only, with no hair cap, locks or hat to poke through the bowl */
  bareCrown = false
): THREE.Mesh {
  const b = new BoneGeometryBuilder(
    PELVIS_REST_Y + WAIST_OFFSET_Y + CHEST_OFFSET_Y + NECK_OFFSET_Y
  );
  const headR = 0.138;
  const headY = HEAD_CENTER_Y;

  // 1. Cylindrical neck post connecting torso collar to chin bevel
  b.addLathe(
    [
      [0, -0.016],
      [0.058, -0.016],
      [0.056, 0.05],
      [0, 0.05],
    ],
    18,
    {
      color: spec.skinHex,
      bottomColor: "#c8997b",
      pos: [0, 0, 0],
      brushStrength: 0.42,
      topCreaseAO: 0.35,
    }
  );

  // 2. Iconic Roblox Upright Rounded-Top & Rounded-Chin Cylinder Head
  b.addGeometry(
    headGeoProto,
    {
      color: spec.skinHex,
      topColor: spec.skinHex,
      bottomColor: spec.skinHex,
      pos: [0, headY, 0],
      brushStrength: 0.4,
      bevelBoost: 1.02,
    },
    false
  );

  // 3. Expressive 3D Relief Facial Features wrapped cleanly onto +Z cylinder front
  const isChild = role === "puella";
  const eyeScale = isChild ? 1.14 : 1.0;
  const eyeTheta = 0.245;
  const eyeY = headY + 0.016;

  for (const side of [-1, 1] as const) {
    const ang = side * eyeTheta;
    const ex = (headR + 0.002) * Math.sin(ang);
    const ez = (headR + 0.002) * Math.cos(ang);

    b.addBlock(0.022 * eyeScale, 0.034 * eyeScale, 0.01, 0.006, {
      color: "#22191c",
      pos: [ex, eyeY, ez],
      rot: [0, ang, 0],
      plumMask: 0.0,
      brushStrength: 0.08,
      bevelBoost: 0.2,
    });

    const gx = (headR + 0.0065) * Math.sin(ang + 0.032);
    const gz = (headR + 0.0065) * Math.cos(ang + 0.032);
    b.addBlock(0.007, 0.008, 0.005, 0.0025, {
      color: "#fff6ea",
      pos: [gx, eyeY + 0.008 * eyeScale, gz],
      rot: [0, ang, 0],
      plumMask: 0.0,
      brushStrength: 0.0,
      bevelBoost: 0.0,
    });

    const browColor = role === "dominus" ? "#45424a" : spec.hairHex;
    const bx = (headR + 0.003) * Math.sin(ang);
    const bz = (headR + 0.003) * Math.cos(ang);
    b.addBlock(0.031, 0.0085, 0.009, 0.0035, {
      color: browColor,
      pos: [bx, eyeY + 0.031 * eyeScale, bz],
      rot: [0, ang, side * -0.09],
      plumMask: 0.2,
      brushStrength: 0.3,
    });

    const blushAng = side * 0.39;
    const blx = (headR + 0.001) * Math.sin(blushAng);
    const blz = (headR + 0.001) * Math.cos(blushAng);
    b.addBlock(
      0.029 * (isChild ? 1.18 : 1.0),
      0.015 * (isChild ? 1.18 : 1.0),
      0.007,
      0.0045,
      {
        color: "#df9184",
        pos: [blx, headY - 0.014, blz],
        rot: [0, blushAng, 0],
        plumMask: 0.15,
        brushStrength: 0.25,
        bevelBoost: 0.2,
      }
    );
  }

  // Friendly curved 3D smile arc on +Z cylinder front
  const smileSpan = isChild ? 0.19 : 0.165;
  const smileDip = isChild ? 0.013 : 0.0105;
  const smilePts: [number, number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    const u = (i / 6) * 2 - 1;
    const th = u * smileSpan;
    const sy = headY - 0.032 - (1 - u * u) * smileDip;
    smilePts.push([
      (headR + 0.0035) * Math.sin(th),
      sy,
      (headR + 0.0035) * Math.cos(th),
    ]);
  }
  b.addTube(smilePts, () => 0.0044, 10, 6, {
    color: "#3d201e",
    plumMask: 0.0,
    brushStrength: 0.1,
  });

  // Helper wrapping angle into [-pi, +pi] where 0 = +Z front forehead, +/-pi = -Z nape
  const wrapSignedTheta = (th: number): number => {
    let a = ((th + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (a < -Math.PI) a += Math.PI * 2;
    return a;
  };

  // Rich <= 12% lighter gouache crown highlights & deep espresso/umber underside shadows (NEVER sandy-peach!)
  const resolveHairTopAndBottom = (hairHex: string): [topHex: string, bottomHex: string] => {
    switch (hairHex) {
      case "#241610": // Espresso
        return ["#2c1b14", "#150c09"];
      case "#341e14": // Dark chestnut
        return ["#3d2418", "#1d100a"];
      case "#452718": // Rich walnut
        return ["#4f2d1c", "#26150d"];
      case "#562c18": // Deep russet-auburn
        return ["#61331c", "#30180d"];
      case "#3a373e": // Dark charcoal-iron (Dominus)
        return ["#434048", "#242228"];
      default:
        return [hairHex, "#1d110b"];
    }
  };
  const [hairTopHex, hairBottomHex] = resolveHairTopAndBottom(spec.hairHex);

  // Scratch vectors for conformal surface-normal hair lock & headband projection
  const pCap0 = new THREE.Vector3();
  const pCapDt = new THREE.Vector3();
  const pCapDv = new THREE.Vector3();
  const dCapT = new THREE.Vector3();
  const dCapV = new THREE.Vector3();
  const nCapOut = new THREE.Vector3();

  const evalCapSurfaceAndNormal = (
    capOpts: SculptedHairCapOptions,
    th: number,
    vCap: number,
    outPos: THREE.Vector3,
    outNorm: THREE.Vector3
  ): void => {
    const vClamped = clamp(vCap, 0.04, 0.992);
    evalSculptedHairCapPoint(capOpts, th, vClamped, outPos);
    if (vClamped >= 0.97) {
      outNorm.set(Math.sin(th) * 0.22, 0.97, Math.cos(th) * 0.22).normalize();
    } else {
      evalSculptedHairCapPoint(capOpts, th + 0.025, vClamped, pCapDt);
      evalSculptedHairCapPoint(capOpts, th, Math.min(0.995, vClamped + 0.025), pCapDv);
      dCapT.subVectors(pCapDt, outPos);
      dCapV.subVectors(pCapDv, outPos);
      outNorm.crossVectors(dCapT, dCapV);
      if (outNorm.lengthSq() < 1e-10) {
        outNorm.set(Math.sin(th), 0.35, Math.cos(th)).normalize();
      } else {
        outNorm.normalize();
      }
    }
  };

  const enforceHeadClearancePoint = (
    px: number,
    py: number,
    pz: number,
    nx: number,
    ny: number,
    nz: number,
    minCenterSdf: number
  ): [number, number, number] => {
    const qr = Math.hypot(px, pz) - 0.088;
    const qy = Math.abs(py - HEAD_CENTER_Y) - 0.081;
    const curSdf =
      Math.hypot(Math.max(qr, 0), Math.max(qy, 0)) +
      Math.min(Math.max(qr, qy), 0) -
      0.05;
    if (curSdf < minCenterSdf) {
      const push = minCenterSdf - curSdf;
      return [px + nx * push, py + ny * push, pz + nz * push];
    }
    return [px, py, pz];
  };

  /**
   * Sweeps a chunky, sculpted 3D Tiny Glade gouache hair tuft conformally across `capOpts`
   * while strictly maintaining `sdfToSkinHead >= +11.5 mm` at every vertex & centroid!
   */
  const addGouacheHairTuft = (
    capOpts: SculptedHairCapOptions,
    waypoints: readonly [theta: number, vCap: number, liftOut: number][],
    rPeak: number,
    tuftSpec?: Partial<PartColorSpec>
  ): void => {
    const nSamples = 11;
    const segCount = waypoints.length - 1;
    const pts: [number, number, number][] = [];

    for (let i = 0; i <= nSamples; i++) {
      const tGlobal = i / nSamples;
      const fSeg = Math.min(segCount - 1e-6, tGlobal * segCount);
      const idx = Math.floor(fSeg);
      const frac = smoothstep(0, 1, fSeg - idx);
      const w0 = waypoints[idx];
      const w1 = waypoints[idx + 1];
      const th = w0[0] + (w1[0] - w0[0]) * frac;
      const vCap = w0[1] + (w1[1] - w0[1]) * frac;
      const lift = w0[2] + (w1[2] - w0[2]) * frac;

      evalCapSurfaceAndNormal(capOpts, th, vCap, pCap0, nCapOut);
      const localRad = rPeak * (0.4 + 0.6 * Math.sin(Math.PI * Math.pow(tGlobal, 0.85)));
      pts.push(
        enforceHeadClearancePoint(
          pCap0.x + nCapOut.x * lift,
          pCap0.y + nCapOut.y * lift,
          pCap0.z + nCapOut.z * lift,
          nCapOut.x,
          nCapOut.y,
          nCapOut.z,
          localRad + 0.0115
        )
      );
    }

    b.addTube(
      pts,
      (u) => rPeak * (0.4 + 0.6 * Math.sin(Math.PI * Math.pow(u, 0.85))),
      14,
      8,
      {
        color: spec.hairHex,
        topColor: hairTopHex,
        bottomColor: hairBottomHex,
        brushStrength: 0.96,
        topSunBleach: 0.02,
        bevelBoost: 1.2,
        ...tuftSpec,
      }
    );
  };

  /**
   * Sweeps an outer peeking hair curl along dense `pointAtHeadClearance` samples (`>= +24..30 mm` centerline).
   */
  const addPeekingHairCurl = (
    waypoints: readonly [theta: number, yTarget: number, clearance: number][],
    rPeak: number,
    curlSpec?: Partial<PartColorSpec>
  ): void => {
    const nSamples = 11;
    const segCount = waypoints.length - 1;
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= nSamples; i++) {
      const tGlobal = i / nSamples;
      const fSeg = Math.min(segCount - 1e-6, tGlobal * segCount);
      const idx = Math.floor(fSeg);
      const frac = smoothstep(0, 1, fSeg - idx);
      const w0 = waypoints[idx];
      const w1 = waypoints[idx + 1];
      const th = w0[0] + (w1[0] - w0[0]) * frac;
      const yT = w0[1] + (w1[1] - w0[1]) * frac;
      const localRad = rPeak * (0.42 + 0.58 * Math.sin(Math.PI * Math.pow(tGlobal, 0.85)));
      const clr = Math.max(
        localRad + 0.0115,
        w0[2] + (w1[2] - w0[2]) * frac
      );
      pts.push(pointAtHeadClearance(th, yT, clr));
    }
    b.addTube(
      pts,
      (u) => rPeak * (0.42 + 0.58 * Math.sin(Math.PI * Math.pow(u, 0.85))),
      14,
      8,
      {
        color: spec.hairHex,
        topColor: hairTopHex,
        bottomColor: hairBottomHex,
        brushStrength: 0.96,
        topSunBleach: 0.02,
        bevelBoost: 1.18,
        ...curlSpec,
      }
    );
  };

  // 4. Deep-Nape Gouache Hair Caps, Chunky 3D Sculpted Locks & Dyed Period Headwear (100% >= +9mm SDF Clear!)
  if (bareCrown) {
    // a helmet covers crown, temples and nape: nothing of the hair shows
  } else if (role === "aquaria") {
    // Rich espresso (#241610) front temple curls & low nape ringlets peeking out beneath the saffron-gold mitra!
    for (const side of [-1, 1] as const) {
      addPeekingHairCurl(
        [
          [side * 0.14, headY + 0.076, 0.025],
          [side * 0.48, headY + 0.064, 0.026],
          [side * 0.84, headY + 0.036, 0.025],
        ],
        0.0115
      );
      addPeekingHairCurl(
        [
          [side * 0.62, headY + 0.044, 0.025],
          [side * 0.96, headY + 0.018, 0.026],
          [side * 1.24, headY - 0.006, 0.024],
        ],
        0.011
      );
      // Peeking dark espresso ringlets beneath the saffron mitra nape & flanking the knot!
      addPeekingHairCurl(
        [
          [side * 2.18, headY - 0.066, 0.025],
          [side * 2.55, headY - 0.086, 0.026],
          [side * 2.92, headY - 0.098, 0.025],
        ],
        0.0115
      );
    }
    addPeekingHairCurl(
      [
        [-2.78, headY - 0.092, 0.025],
        [-3.12, headY - 0.102, 0.026],
        [-3.46, headY - 0.092, 0.025],
      ],
      0.011
    );

    // Seamless draped rich dyed saffron-gold (#cc882e) linen mitra kerchief from brow to low nape!
    const mitraCapOpts: SculptedHairCapOptions = {
      color: "#cc882e",
      topColor: "#da983c",
      bottomColor: "#a6691e",
      materialType: MAT_TEXTILE,
      brushStrength: 0.9,
      topSunBleach: 0.08,
      crownTopY: headY + 0.172,
      puffOut: 0.0245,
      backFullness: 0.02,
      radialSegs: 48,
      vSegs: 20,
      hairlineYFn: (theta) => {
        const a = Math.abs(wrapSignedTheta(theta));
        const frontShelf = 1.0 - smoothstep(0.32, 0.95, a);
        const napeDrop = smoothstep(1.32, 2.55, a);
        return headY + 0.012 + frontShelf * 0.068 - napeDrop * 0.096;
      },
      waveOffsetFn: (theta, u) => {
        const a = Math.abs(wrapSignedTheta(theta));
        const clothFolds =
          Math.sin(a * 9.0 + u * 3.5) * 0.0068 * smoothstep(0.35, 2.4, a) * (1 - u * 0.35);
        const bandGroove = -Math.exp(-Math.pow((u - 0.16) / 0.055, 2)) * 0.0032;
        return clothFolds + bandGroove;
      },
    };
    b.addSculptedHairCap(mitraCapOpts);

    // Contrasting deep woad-indigo (#385575) woven fillet band hugging the saffron mitra contour
    const mitraBandPts: [number, number, number][] = [];
    for (let i = 0; i <= 32; i++) {
      const th = -2.65 + (i / 32) * 5.3;
      evalCapSurfaceAndNormal(mitraCapOpts, th, 0.2, pCap0, nCapOut);
      mitraBandPts.push(
        enforceHeadClearancePoint(
          pCap0.x + nCapOut.x * 0.004,
          pCap0.y + nCapOut.y * 0.004,
          pCap0.z + nCapOut.z * 0.004,
          nCapOut.x,
          nCapOut.y,
          nCapOut.z,
          0.019
        )
      );
    }
    b.addTube(mitraBandPts, () => 0.007, 34, 8, {
      color: "#385575",
      topColor: "#46688f",
      bottomColor: "#283e57",
      materialType: MAT_TEXTILE,
      topSunBleach: 0.04,
      brushStrength: 0.82,
    });

    // Tucked soft-folded saffron-gold linen knot & tails seated flush on the mitra nape (-Z)
    evalCapSurfaceAndNormal(mitraCapOpts, Math.PI, 0.14, pCap0, nCapOut);
    const knotZ = Math.min(-headR - 0.032, pCap0.z - 0.006);
    const knotY = pCap0.y + 0.004;
    b.addBlock(0.048, 0.036, 0.028, 0.01, {
      color: "#c48028",
      topColor: "#d69238",
      bottomColor: "#9c6218",
      materialType: MAT_TEXTILE,
      topSunBleach: 0.06,
      pos: [0, knotY, knotZ],
      rot: [0.16, 0, 0],
    });
    for (const side of [-1, 1] as const) {
      b.addTube(
        [
          [side * 0.013, knotY - 0.008, knotZ - 0.004],
          [side * 0.028, knotY - 0.048, knotZ - 0.01],
          [side * 0.038, knotY - 0.088, knotZ - 0.004],
        ],
        (u) => 0.0115 * (1 - u * 0.32),
        8,
        6,
        {
          color: "#bd7a24",
          bottomColor: "#965d16",
          materialType: MAT_TEXTILE,
          topSunBleach: 0.05,
        }
      );
    }
  } else if (role === "vilica") {
    // Plump center-parted wavy Roman matron walnut hair cap dropping to headY - 0.094 at the nape!
    const vilicaCapOpts: SculptedHairCapOptions = {
      color: spec.hairHex,
      topColor: hairTopHex,
      bottomColor: hairBottomHex,
      brushStrength: 0.96,
      topSunBleach: 0.02,
      crownTopY: headY + 0.174,
      puffOut: 0.0255,
      backFullness: 0.0215,
      radialSegs: 48,
      vSegs: 20,
      hairlineYFn: (theta) => {
        const a = Math.abs(wrapSignedTheta(theta));
        const frontPart = (1.0 - smoothstep(0.28, 0.86, a)) * 0.068;
        const partPeak = Math.exp(-Math.pow(a / 0.16, 2)) * 0.01;
        const templeWave = Math.exp(-Math.pow((a - 0.84) / 0.26, 2)) * -0.012;
        const napeLow = smoothstep(1.32, 2.5, a) * -0.102;
        return headY + 0.008 + frontPart + partPeak + templeWave + napeLow;
      },
      waveOffsetFn: (theta, u) => {
        const a = Math.abs(wrapSignedTheta(theta));
        const centerPart = -Math.exp(-Math.pow(a / 0.085, 2)) * 0.0038 * (1 - u * 0.35);
        const waves = Math.sin(a * 11.0 + u * 4.5) * 0.0076 * (1 - u * 0.42);
        const vittaGroove = -Math.exp(-Math.pow((u - 0.28) / 0.055, 2)) * 0.0036;
        return centerPart + waves + vittaGroove;
      },
    };
    b.addSculptedHairCap(vilicaCapOpts);

    // 6 chunky sculpted 3D gouache matron hair waves across parted brow, crown, temples & nape!
    for (const side of [-1, 1] as const) {
      addGouacheHairTuft(
        vilicaCapOpts,
        [
          [side * 0.09, 0.42, 0.004],
          [side * 0.44, 0.22, 0.0055],
          [side * 0.88, 0.1, 0.0045],
        ],
        0.013
      );
      addGouacheHairTuft(
        vilicaCapOpts,
        [
          [side * 0.16, 0.86, 0.004],
          [side * 0.58, 0.62, 0.005],
          [side * 1.18, 0.42, 0.004],
        ],
        0.0125
      );
      addGouacheHairTuft(
        vilicaCapOpts,
        [
          [side * 1.02, 0.18, 0.0045],
          [side * 1.68, 0.16, 0.0055],
          [side * 2.38, 0.18, 0.0045],
        ],
        0.0135
      );
    }

    // Rich dyed madder-crimson (#9e3c32) wool vitta ribbon seated conformally around the hair groove
    const vittaPts: [number, number, number][] = [];
    for (let i = 0; i <= 36; i++) {
      const th = (i / 36) * Math.PI * 2;
      evalCapSurfaceAndNormal(vilicaCapOpts, th, 0.31, pCap0, nCapOut);
      vittaPts.push(
        enforceHeadClearancePoint(
          pCap0.x + nCapOut.x * 0.0042,
          pCap0.y + nCapOut.y * 0.0042,
          pCap0.z + nCapOut.z * 0.0042,
          nCapOut.x,
          nCapOut.y,
          nCapOut.z,
          0.019
        )
      );
    }
    b.addTube(vittaPts, () => 0.0068, 38, 8, {
      color: "#9e3c32",
      topColor: "#b0463b",
      bottomColor: "#782820",
      materialType: MAT_TEXTILE,
      topSunBleach: 0.04,
      brushStrength: 0.8,
    });

    // Enlarged coiled braided chignon bun (r ~ 0.072 m) nestled flush into her low nape hair (headY - 0.046)!
    const bunY = headY - 0.046;
    const bunZ = -headR - 0.018;
    b.addLathe(
      [
        [0, 0.0],
        [0.06, 0.005],
        [0.072, 0.026],
        [0.056, 0.054],
        [0.026, 0.066],
        [0, 0.07],
      ],
      20,
      {
        color: spec.hairHex,
        topColor: hairTopHex,
        bottomColor: hairBottomHex,
        topSunBleach: 0.02,
        pos: [0, bunY, bunZ],
        rot: [-Math.PI * 0.48, 0, 0],
        brushStrength: 0.96,
      }
    );
    // Outer braided hair coil + madder-crimson vittae bun-wrap ring
    const braidCoilPts: [number, number, number][] = [];
    const bunRingPts: [number, number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const ang = (i / 20) * Math.PI * 2;
      braidCoilPts.push([
        Math.cos(ang) * 0.048,
        bunY + Math.sin(ang) * 0.048,
        bunZ - 0.044,
      ]);
      bunRingPts.push([
        Math.cos(ang) * 0.064,
        bunY + Math.sin(ang) * 0.064,
        bunZ - 0.014,
      ]);
    }
    b.addTube(
      braidCoilPts,
      (u) => 0.011 * (1.0 + 0.14 * Math.sin(u * Math.PI * 10.0)),
      22,
      8,
      {
        color: spec.hairHex,
        topColor: hairTopHex,
        bottomColor: hairBottomHex,
        topSunBleach: 0.02,
        brushStrength: 0.96,
      }
    );
    b.addTube(bunRingPts, () => 0.008, 22, 6, {
      color: "#9e3c32",
      topColor: "#b0463b",
      bottomColor: "#782820",
      materialType: MAT_TEXTILE,
      topSunBleach: 0.04,
    });
  } else if (role === "puella") {
    // Plump deep russet-auburn (#562c18) center-parted hair cap dropping to headY - 0.094 at the nape!
    const puellaCapOpts: SculptedHairCapOptions = {
      color: spec.hairHex,
      topColor: hairTopHex,
      bottomColor: hairBottomHex,
      brushStrength: 0.95,
      topSunBleach: 0.03,
      crownTopY: headY + 0.172,
      puffOut: 0.0245,
      backFullness: 0.02,
      radialSegs: 48,
      vSegs: 20,
      hairlineYFn: (theta) => {
        const a = Math.abs(wrapSignedTheta(theta));
        const frontShelf = (1.0 - smoothstep(0.28, 0.84, a)) * 0.068;
        const partNotch = Math.exp(-Math.pow(a / 0.15, 2)) * 0.01;
        const cheekFrame = Math.exp(-Math.pow((a - 0.82) / 0.25, 2)) * -0.01;
        const napeLow = smoothstep(1.35, 2.5, a) * -0.102;
        return headY + 0.008 + frontShelf + partNotch + cheekFrame + napeLow;
      },
      waveOffsetFn: (theta, u) => {
        const a = Math.abs(wrapSignedTheta(theta));
        const centerPart = -Math.exp(-Math.pow(a / 0.085, 2)) * 0.0036 * (1 - u * 0.4);
        const lockWaves = Math.sin(a * 10.0 + u * 3.5) * 0.0072 * (1 - u * 0.42);
        return centerPart + lockWaves;
      },
    };
    b.addSculptedHairCap(puellaCapOpts);

    // 6 chunky sculpted 3D gouache locks framing Puella's parted bangs, crown & pigtail gathers!
    for (const side of [-1, 1] as const) {
      addGouacheHairTuft(
        puellaCapOpts,
        [
          [side * 0.09, 0.4, 0.004],
          [side * 0.38, 0.2, 0.0055],
          [side * 0.76, 0.09, 0.0045],
        ],
        0.0125
      );
      addGouacheHairTuft(
        puellaCapOpts,
        [
          [side * 0.14, 0.88, 0.004],
          [side * 0.62, 0.62, 0.005],
          [side * 1.32, 0.34, 0.0045],
        ],
        0.0125
      );
      addGouacheHairTuft(
        puellaCapOpts,
        [
          [side * 2.75, 0.26, 0.004],
          [side * 2.25, 0.2, 0.005],
          [side * 1.75, 0.16, 0.0045],
        ],
        0.013
      );

      // Segmented plait-modulated braided pigtail rooted inside the plump side-rear hair cap (>= +15 mm SDF!)
      b.addTube(
        [
          [side * 0.17, headY - 0.008, -0.052],
          [side * 0.186, headY - 0.062, -0.042],
          [side * 0.196, headY - 0.122, -0.022],
          [side * 0.186, headY - 0.17, 0.004],
        ],
        (u) => 0.0225 * (1.0 - u * 0.3) * (1.0 + 0.14 * Math.sin(u * Math.PI * 9.0)),
        18,
        8,
        {
          color: spec.hairHex,
          topColor: hairTopHex,
          bottomColor: hairBottomHex,
          topSunBleach: 0.03,
          brushStrength: 0.96,
        }
      );
      // Twin-loop coral-red ribbon bow + knot at braid tip
      for (const loopSide of [-1, 1] as const) {
        b.addBlock(0.022, 0.016, 0.018, 0.006, {
          color: "#c95c4c",
          materialType: MAT_TEXTILE,
          pos: [side * 0.186 + loopSide * 0.014, headY - 0.15, -0.002],
          rot: [0, 0, loopSide * 0.32],
        });
      }
      b.addBlock(0.014, 0.014, 0.016, 0.005, {
        color: "#b04839",
        materialType: MAT_TEXTILE,
        pos: [side * 0.186, headY - 0.15, 0.002],
      });
    }
  } else {
    // Unified Deep-Nape Plump Roman Male Hair Cap (vilicus, dominus, vindemiator, agricola, cellarius, pastor, bubulcus)
    const hasSweatband = role === "cellarius" || role === "agricola";
    const isCurly =
      role === "pastor" || role === "bubulcus" || role === "agricola" || role === "cellarius";
    const isHatWearer = role === "vindemiator";
    const napeTargetDrop = isCurly ? -0.104 : -0.1; // Reaches headY - 0.096 .. headY - 0.092 (85%+ skull coverage!)
    const browHeightAdd = role === "dominus" ? 0.072 : isCurly ? 0.064 : 0.066;

    const maleCapOpts: SculptedHairCapOptions = {
      color: spec.hairHex,
      topColor: hairTopHex,
      bottomColor: hairBottomHex,
      brushStrength: 0.96,
      topSunBleach: isCurly ? 0.03 : 0.02,
      crownTopY: isHatWearer ? headY + 0.168 : isCurly ? headY + 0.178 : headY + 0.174,
      puffOut: isHatWearer ? 0.0235 : isCurly ? 0.0275 : 0.0245,
      backFullness: isHatWearer ? 0.0195 : isCurly ? 0.0235 : 0.0205,
      radialSegs: 48,
      vSegs: 20,
      hairlineYFn: (theta) => {
        const a = Math.abs(wrapSignedTheta(theta));
        // Forehead brow shelf (a <= 0.38) dropping smoothly to low temples/sideburns (headY - 0.005 .. headY + 0.016)
        const frontShelf = (1.0 - smoothstep(0.36, 0.82, a)) * browHeightAdd;
        const sideburnDip = Math.exp(-Math.pow((a - 0.92) / 0.22, 2)) * -0.013;
        const earCurve = Math.exp(-Math.pow((a - 1.34) / 0.22, 2)) * 0.007;
        const napeDrop = smoothstep(1.48, 2.6, a) * napeTargetDrop;
        const lockScallop =
          Math.cos(theta * (isCurly ? 11 : 9)) * 0.0045 * (1 - smoothstep(0.65, 1.35, a));
        return headY + 0.008 + frontShelf + sideburnDip + earCurve + napeDrop + lockScallop;
      },
      waveOffsetFn: (theta, u) => {
        const fluteAmp = isCurly ? 0.0088 : 0.007;
        const lockFlutes =
          Math.sin(theta * (isCurly ? 11 : 9) + u * (isCurly ? 5.2 : 2.6)) *
          fluteAmp *
          (1 - u * 0.38);
        const bandGroove = hasSweatband
          ? -Math.exp(-Math.pow((u - 0.22) / 0.06, 2)) * 0.0038
          : 0;
        const hatTuck = isHatWearer ? -smoothstep(0.34, 0.52, u) * 0.0065 : 0;
        return lockFlutes + bandGroove + hatTuck;
      },
    };
    b.addSculptedHairCap(maleCapOpts);

    // 6-7 Chunky Overlapping 3D Gouache Hair Lock Tubes across Brow, Crown, Temples & Low Nape!
    if (isHatWearer) {
      // Vindemiator: 6 lush espresso hair locks peeking vividly below the straw petasus brim (brow, temples & low nape)!
      addGouacheHairTuft(
        maleCapOpts,
        [
          [-0.36, 0.26, 0.0035],
          [-0.18, 0.15, 0.0055],
          [-0.04, 0.07, 0.0045],
        ],
        0.012
      );
      addGouacheHairTuft(
        maleCapOpts,
        [
          [0.34, 0.26, 0.0035],
          [0.16, 0.15, 0.0055],
          [0.05, 0.07, 0.0045],
        ],
        0.012
      );
      for (const side of [-1, 1] as const) {
        addGouacheHairTuft(
          maleCapOpts,
          [
            [side * 0.68, 0.26, 0.004],
            [side * 0.96, 0.16, 0.0055],
            [side * 1.26, 0.09, 0.0045],
          ],
          0.0125
        );
        addGouacheHairTuft(
          maleCapOpts,
          [
            [side * 2.15, 0.28, 0.004],
            [side * 2.55, 0.16, 0.006],
            [side * 2.92, 0.08, 0.005],
          ],
          0.0135
        );
      }
    } else if (role === "dominus") {
      // Dominus: 7 sculpted patrician locks — charcoal-iron (#3a373e) brow/crown/nape waves + crisp silver temple locks!
      addGouacheHairTuft(
        maleCapOpts,
        [
          [-0.32, 0.42, 0.004],
          [-0.14, 0.22, 0.0055],
          [0.02, 0.09, 0.0045],
        ],
        0.0125
      );
      addGouacheHairTuft(
        maleCapOpts,
        [
          [0.34, 0.42, 0.004],
          [0.18, 0.22, 0.0055],
          [0.08, 0.09, 0.0045],
        ],
        0.012
      );
      addGouacheHairTuft(
        maleCapOpts,
        [
          [-0.25, 0.92, 0.0045],
          [0.08, 0.72, 0.0055],
          [0.42, 0.48, 0.0045],
        ],
        0.013
      );
      for (const side of [-1, 1] as const) {
        // Distinguished crisp silver-pewter swept 3D temple locks!
        addGouacheHairTuft(
          maleCapOpts,
          [
            [side * 0.56, 0.34, 0.0045],
            [side * 0.92, 0.18, 0.006],
            [side * 1.36, 0.12, 0.005],
          ],
          0.0125,
          {
            color: "#b8b2aa",
            topColor: "#cbc5bd",
            bottomColor: "#858079",
            topSunBleach: 0.03,
          }
        );
        addGouacheHairTuft(
          maleCapOpts,
          [
            [side * 2.15, 0.34, 0.004],
            [side * 2.6, 0.18, 0.0055],
            [side * 2.96, 0.08, 0.0045],
          ],
          0.013,
          {
            color: "#4a474f",
            topColor: "#5c5963",
            bottomColor: "#2b2930",
            topSunBleach: 0.02,
          }
        );
      }
    } else {
      // Vilicus, Agricola, Cellarius, Pastor, Bubulcus: 7 bold overlapping 3D gouache tufts (bangs, crown swirl, temples & nape)!
      const lockR = isCurly ? 0.014 : 0.0125;
      addGouacheHairTuft(
        maleCapOpts,
        [
          [-0.38, 0.4, 0.004],
          [-0.18, 0.2, 0.006],
          [-0.03, 0.08, 0.005],
        ],
        lockR
      );
      addGouacheHairTuft(
        maleCapOpts,
        [
          [0.36, 0.38, 0.004],
          [0.17, 0.19, 0.006],
          [0.05, 0.08, 0.005],
        ],
        lockR * 0.96
      );
      addGouacheHairTuft(
        maleCapOpts,
        [
          [-0.38, 0.93, 0.0045],
          [0.04, 0.74, 0.0065],
          [0.48, 0.5, 0.005],
        ],
        lockR * 1.04
      );
      for (const side of [-1, 1] as const) {
        addGouacheHairTuft(
          maleCapOpts,
          [
            [side * 0.58, 0.42, 0.0045],
            [side * 0.94, 0.2, 0.006],
            [side * 1.32, 0.1, 0.005],
          ],
          lockR
        );
        addGouacheHairTuft(
          maleCapOpts,
          [
            [side * 2.08, 0.38, 0.0045],
            [side * 2.52, 0.2, 0.0065],
            [side * 2.9, 0.08, 0.0055],
          ],
          lockR * 1.05
        );
      }
    }

    // Dyed Roman Madder-Crimson (#a43b2c, Agricola) & Deep Woad-Indigo (#385575, Cellarius) Fascia Sweatbands!
    if (hasSweatband) {
      const bandHex = role === "agricola" ? "#a43b2c" : "#385575";
      const bandTopHex = role === "agricola" ? "#b54535" : "#436488";
      const bandBotHex = role === "agricola" ? "#7d2a1e" : "#283e57";
      const bandPts: [number, number, number][] = [];
      for (let i = 0; i <= 40; i++) {
        const th = (i / 40) * Math.PI * 2;
        evalCapSurfaceAndNormal(maleCapOpts, th, 0.26, pCap0, nCapOut);
        bandPts.push(
          enforceHeadClearancePoint(
            pCap0.x + nCapOut.x * 0.0045,
            pCap0.y + nCapOut.y * 0.0045,
            pCap0.z + nCapOut.z * 0.0045,
            nCapOut.x,
            nCapOut.y,
            nCapOut.z,
            0.02
          )
        );
      }
      b.addTube(bandPts, () => 0.0076, 42, 8, {
        color: bandHex,
        topColor: bandTopHex,
        bottomColor: bandBotHex,
        materialType: MAT_TEXTILE,
        topSunBleach: 0.04,
        brushStrength: 0.85,
      });

      // Knot & twin dyed cloth tails anchored flush on the back of the fascia headband
      evalCapSurfaceAndNormal(maleCapOpts, Math.PI, 0.26, pCap0, nCapOut);
      const bKnotZ = Math.min(-headR - 0.036, pCap0.z - 0.006);
      const bKnotY = pCap0.y;
      b.addBlock(0.036, 0.028, 0.022, 0.008, {
        color: bandHex,
        topColor: bandTopHex,
        bottomColor: bandBotHex,
        materialType: MAT_TEXTILE,
        topSunBleach: 0.04,
        pos: [0, bKnotY, bKnotZ],
      });
      for (const side of [-1, 1] as const) {
        b.addTube(
          [
            [side * 0.013, bKnotY - 0.006, bKnotZ - 0.004],
            [side * 0.028, bKnotY - 0.046, bKnotZ - 0.01],
            [side * 0.036, bKnotY - 0.086, bKnotZ - 0.004],
          ],
          (u) => 0.009 * (1 - u * 0.35),
          8,
          6,
          {
            color: bandHex,
            bottomColor: bandBotHex,
            materialType: MAT_TEXTILE,
            topSunBleach: 0.04,
          }
        );
      }
    }

    // Wide woven straw Petasus sun hat pivoted around the hatband center (widened seat clears plump hair cap!)
    if (role === "vindemiator") {
      const hatPos: [number, number, number] = [0, headY + 0.096, -0.008];
      const hatRot: [number, number, number] = [-0.075, 0, 0];
      b.addLathe(
        [
          [0.174, -0.012],
          [0.216, -0.022],
          [0.26, -0.032],
          [0.296, -0.038], // Wide shady outer straw brim
          [0.3, -0.028],
          [0.256, -0.019],
          [0.212, -0.008],
          [0.178, 0.004],  // Hatband seat clearing plump espresso hair cap!
          [0.17, 0.056],
          [0.114, 0.094],
          [0.048, 0.112],
          [0.0, 0.118],
        ],
        32,
        {
          color: "#d8b46e",
          topColor: "#ebd094",
          bottomColor: "#b38c46",
          materialType: MAT_ORGANIC,
          topSunBleach: 0.45,
          pos: hatPos,
          rot: hatRot,
          brushStrength: 1.0,
        }
      );
      for (const rRing of [0.21, 0.25, 0.286]) {
        const yRing = 0.0 - (rRing - 0.178) * 0.25;
        const ringPts: [number, number, number][] = [];
        for (let i = 0; i <= 24; i++) {
          const th = (i / 24) * Math.PI * 2;
          ringPts.push([rRing * Math.sin(th), yRing, rRing * Math.cos(th)]);
        }
        b.addTube(ringPts, () => 0.0042, 26, 6, {
          color: "#e6c682",
          materialType: MAT_ORGANIC,
          pos: hatPos,
          rot: hatRot,
        });
      }
      b.addLathe(
        [
          [0.179, 0.0],
          [0.184, 0.013],
          [0.177, 0.026],
        ],
        28,
        {
          color: "#a84b3a",
          materialType: MAT_TEXTILE,
          pos: hatPos,
          rot: hatRot,
          doubleSidedShell: 0.008,
        }
      );
      // Dense 19-point braided straw chin-cord (amentum) projected cleanly outside sideburns, cheeks & chin bevel!
      const chinCordPts: [number, number, number][] = [];
      for (let i = 0; i <= 18; i++) {
        const u = (i / 18) * 2 - 1; // -1 left hatband -> 0 under chin -> +1 right hatband
        const th = u * 1.64;
        const arch = Math.pow(Math.abs(u), 1.45);
        const yCord = headY - 0.152 + arch * 0.222;
        const clr = 0.022 + smoothstep(0.55, 0.95, Math.abs(u)) * 0.012;
        chinCordPts.push(pointAtHeadClearance(th, yCord, clr));
      }
      b.addTube(chinCordPts, () => 0.0042, 20, 6, {
        color: "#b88e52",
        materialType: MAT_ORGANIC,
      });
    }

    // Cozy sculpted chin/jaw beards kept strictly <= headY - 0.072 well below the smile!
    if (role === "pastor" || role === "bubulcus") {
      const beardSpan = role === "pastor" ? 0.84 : 0.68;
      const beardRad = role === "pastor" ? 0.017 : 0.013;
      const beardPts: [number, number, number][] = [];
      for (let i = 0; i <= 18; i++) {
        const u = (i / 18) * 2 - 1;
        const th = u * beardSpan;
        const yB = headY - 0.096 + u * u * 0.023;
        beardPts.push(pointAtHeadClearance(th, yB, beardRad + 0.0115));
      }
      b.addTube(
        beardPts,
        (u) => {
          const mid = 1.0 - Math.abs(u * 2 - 1) * 0.4;
          return beardRad * mid * (1.0 + 0.1 * Math.sin(u * Math.PI * 7.0));
        },
        20,
        8,
        {
          color: spec.hairHex,
          topColor: hairTopHex,
          bottomColor: hairBottomHex,
          topSunBleach: 0.02,
          brushStrength: 0.96,
        }
      );
    }
  }

  return b.buildMesh(bareCrown ? "HeadUnderHelmet" : "Head", material, trackedGeos);
}

// ============================================================================
// TORSO, CONFORMAL CLOAKS/SHAWLS/JERKINS & LIVED-IN GARMENT CRAFT BUILDERS
// ============================================================================
function buildChestMesh(
  role: RomanRoleId,
  spec: RoleVisualSpec,
  material: THREE.Material,
  trackedGeos: THREE.BufferGeometry[],
  /** under a cuirass: the tunic torso alone, with no cloak, shawl, jerkin or brooch to bulge the armour */
  plainTunic = false
): THREE.Mesh {
  const chestRestY = PELVIS_REST_Y + WAIST_OFFSET_Y + CHEST_OFFSET_Y;
  const b = new BoneGeometryBuilder(chestRestY);

  // 1. Chunky Roblox R15 UpperTorso with woven wool/linen texture, sun-bleached shoulders & waist fold AO
  b.addBlock(0.356, 0.415, 0.19, 0.022, {
    color: spec.tunicaHex,
    topColor: spec.tunicaHex,
    bottomColor: spec.tunicaShadeHex,
    materialType: MAT_TEXTILE,
    topSunBleach: role === "agricola" || role === "vindemiator" ? 0.48 : 0.24,
    bottomCreaseAO: 0.42,
    pos: [0, 0.195, 0],
    segs: 3,
    taper: { topScaleX: 1.06, bottomScaleX: 0.96, topScaleZ: 1.04, bottomScaleZ: 0.96 },
  });

  // Conformal sculpted collar neckline ring (hugs top of UpperTorso cleanly)
  const collarHex =
    role === "vilica"
      ? "#d99b4e" // Saffron subucula under-tunica neckline
      : spec.trimHex ?? spec.tunicaShadeHex;
  b.addBlock(0.192, 0.026, 0.174, 0.009, {
    color: collarHex,
    materialType: MAT_TEXTILE,
    pos: [0, 0.398, 0.006],
  });

  // Puella embroidered blossom dots along collar trim
  if (role === "puella") {
    for (let k = -2; k <= 2; k++) {
      b.addBlock(0.011, 0.011, 0.008, 0.003, {
        color: "#f7e39c",
        materialType: MAT_TEXTILE,
        pos: [k * 0.032, 0.395, 0.096],
      });
    }
  }

  // 2. Continuous Conformal Roman Clavi Stripes (vilicus madder-red, dominus Tyrian-plum)
  // Follows exact UpperTorso Z-taper from waist (-0.012) to shoulder (0.400) so it NEVER sinks or z-fights!
  if (spec.claviHex) {
    const [, hdBot] = evalUpperTorsoHalfExtents(-0.01);
    const [, hdTop] = evalUpperTorsoHalfExtents(0.398);
    const zMid = (hdBot + hdTop) * 0.5 + 0.0025;
    const slopeTilt = Math.atan2(hdTop - hdBot, 0.408);
    for (const side of [-1, 1] as const) {
      for (const zSide of [-1, 1] as const) {
        b.addBlock(0.032, 0.412, 0.009, 0.003, {
          color: spec.claviHex,
          materialType: MAT_TEXTILE,
          pos: [side * 0.088, 0.195, zSide * zMid],
          rot: [zSide * -slopeTilt, 0, 0],
          bevelBoost: 0.45,
        });
      }
    }
  }

  // 3. Role-Specific Conformal Cloaks, Shawls, Leather Jerkins, Satchel Straps & Brooches
  if (plainTunic) {
    // armour is worn over the tunic alone
  } else if (role === "vilicus") {
    // Conformal rust-ochre wool sagum cloak clasped on right (-X, s = 0.75) shoulder — ZERO sharp box corners!
    b.addConformalTorsoWrap({
      color: "#8f4b32",
      topColor: "#a1583d",
      bottomColor: "#6e3622",
      materialType: MAT_TEXTILE,
      brushStrength: 0.96,
      topSunBleach: 0.32,
      bottomCreaseAO: 0.25,
      offsetOut: 0.013,
      thickness: 0.015,
      segsS: 52,
      segsY: 8,
      yTopFn: (s) => {
        const frontDip = Math.cos(s * Math.PI * 2); // +1 at front, -1 at back
        return 0.398 - Math.max(0, frontDip) * 0.018;
      },
      yBotFn: (s) => {
        // Long warm drape across back (s ~ 0.5 -> yBot = 0.02), swooping neatly across upper chest to right-shoulder clasp!
        const backDrape = 0.5 - 0.5 * Math.cos(s * Math.PI * 2); // 0 front -> 1 back
        const leftShoulderDrape = Math.exp(-Math.pow((s - 0.22) / 0.14, 2)) * 0.08;
        return 0.275 - backDrape * 0.255 - leftShoulderDrape;
      },
      foldRippleFn: (s, v) => Math.sin(s * Math.PI * 12) * 0.0024 * (1 - v * 0.6),
    });

    // Woven dark-madder border band along sagum lower hem
    b.addConformalTorsoWrap({
      color: "#5e251d",
      materialType: MAT_TEXTILE,
      offsetOut: 0.0155,
      thickness: 0.006,
      segsS: 52,
      segsY: 2,
      yBotFn: (s) => {
        const backDrape = 0.5 - 0.5 * Math.cos(s * Math.PI * 2);
        const leftShoulderDrape = Math.exp(-Math.pow((s - 0.22) / 0.14, 2)) * 0.08;
        return 0.274 - backDrape * 0.255 - leftShoulderDrape;
      },
      yTopFn: (s) => {
        const backDrape = 0.5 - 0.5 * Math.cos(s * Math.PI * 2);
        const leftShoulderDrape = Math.exp(-Math.pow((s - 0.22) / 0.14, 2)) * 0.08;
        return 0.296 - backDrape * 0.255 - leftShoulderDrape;
      },
    });

    // Sculpted 3D Penannular Bronze Fibula Brooch & Pin on Right (-X) Shoulder
    const fibulaRingPts: [number, number, number][] = [];
    for (let i = 0; i <= 14; i++) {
      const ang = -2.35 + (i / 14) * 4.7;
      fibulaRingPts.push([
        -0.132 + Math.cos(ang) * 0.024,
        0.348 + Math.sin(ang) * 0.024,
        0.114 + Math.sin(ang) * 0.004,
      ]);
    }
    b.addTube(fibulaRingPts, () => 0.0052, 16, 6, {
      color: "#cc9a48",
      topColor: "#ecc06b",
      materialType: MAT_METAL,
      plumMask: 0.2,
      bevelBoost: 1.25,
    });
    // Terminal knobs & diagonal bronze fibula pin
    for (const endAng of [-2.35, 2.35] as const) {
      b.addBlock(0.012, 0.012, 0.012, 0.004, {
        color: "#dfb05c",
        materialType: MAT_METAL,
        pos: [
          -0.132 + Math.cos(endAng) * 0.024,
          0.348 + Math.sin(endAng) * 0.024,
          0.116,
        ],
      });
    }
    b.addTube(
      [
        [-0.148, 0.365, 0.116],
        [-0.114, 0.33, 0.12],
      ],
      () => 0.0038,
      6,
      6,
      { color: "#e6b865", materialType: MAT_METAL, bevelBoost: 1.3 }
    );
  } else if (role === "vilica") {
    // Stola shoulder institae straps on right (-X) exposed shoulder
    b.addBlock(0.036, 0.042, 0.208, 0.008, {
      color: "#efe3cc",
      materialType: MAT_TEXTILE,
      pos: [-0.118, 0.388, 0],
    });

    // Conformal dusty-indigo slate wool palla shawl swept gracefully from left (+X, s = 0.25) shoulder to right (-X, s = 0.75) waist!
    const pallaDiag = (s: number): number => Math.cos((s - 0.24) * Math.PI * 2);
    b.addConformalTorsoWrap({
      color: "#4e5575",
      topColor: "#5e668a",
      bottomColor: "#3c425e",
      materialType: MAT_TEXTILE,
      brushStrength: 0.95,
      topSunBleach: 0.22,
      offsetOut: 0.0125,
      thickness: 0.015,
      segsS: 52,
      segsY: 8,
      yTopFn: (s) => 0.295 + pallaDiag(s) * 0.106,
      yBotFn: (s) => {
        const backDrop = (0.5 - 0.5 * Math.cos(s * Math.PI * 2)) * 0.085;
        return Math.max(-0.006, 0.055 + pallaDiag(s) * 0.052 - backDrop);
      },
      foldRippleFn: (s, v) => Math.sin((s + v * 0.25) * Math.PI * 10) * 0.0028,
    });

    // Woven cream-ochre selvedge border along the oblique top edge of the palla
    b.addConformalTorsoWrap({
      color: "#e3d2b0",
      materialType: MAT_TEXTILE,
      offsetOut: 0.015,
      thickness: 0.006,
      segsS: 52,
      segsY: 2,
      yBotFn: (s) => 0.268 + pallaDiag(s) * 0.106,
      yTopFn: (s) => 0.296 + pallaDiag(s) * 0.106,
    });
  } else if (role === "vindemiator" || role === "agricola") {
    // Soft gathered bloused kolpos overhang above the working belt!
    b.addConformalTorsoWrap({
      color: spec.tunicaHex,
      bottomColor: spec.tunicaShadeHex,
      materialType: MAT_TEXTILE,
      bottomCreaseAO: 0.65,
      offsetOut: 0.013,
      thickness: 0.017,
      segsS: 40,
      segsY: 5,
      yBotFn: (s) => -0.006 - Math.sin(s * Math.PI * 8) * 0.006,
      yTopFn: () => 0.088,
      foldRippleFn: (s, v) => Math.sin(Math.PI * v) * 0.008 + Math.sin(s * Math.PI * 14) * 0.0025,
    });
  } else if (role === "cellarius") {
    // Cellar worker's tied coarse-linen bib/waistband top + subtle burgundy mustum wine splash!
    b.addConformalTorsoWrap({
      color: "#dfd3be",
      bottomColor: "#cbbda6",
      materialType: MAT_TEXTILE,
      sStart: -0.16,
      sEnd: 0.16,
      offsetOut: 0.011,
      thickness: 0.012,
      segsS: 20,
      segsY: 4,
      yBotFn: () => -0.01,
      yTopFn: () => 0.145,
    });
    // Neck tie straps for cellar apron
    for (const side of [-1, 1] as const) {
      b.addBlock(0.022, 0.255, 0.01, 0.003, {
        color: "#d6c8b0",
        materialType: MAT_TEXTILE,
        pos: [side * 0.086, 0.265, 0.104],
        rot: [-0.03, 0, side * 0.08],
      });
    }
  } else if (role === "aquaria") {
    // Woven golden-ochre key-stripe chest trim beneath neckline
    b.addConformalTorsoWrap({
      color: "#d8a254",
      materialType: MAT_TEXTILE,
      sStart: -0.18,
      sEnd: 0.18,
      offsetOut: 0.009,
      thickness: 0.007,
      segsS: 20,
      segsY: 2,
      yBotFn: () => 0.342,
      yTopFn: () => 0.366,
    });
  } else if (role === "pastor") {
    // Cross-body slung stitched leather strap for shepherd's pera scrip satchel (left +X shoulder -> right -X hip)
    const strapDiag = (s: number): number => Math.cos((s - 0.25) * Math.PI * 2);
    b.addConformalTorsoWrap({
      color: "#5c3a24",
      materialType: MAT_LEATHER,
      offsetOut: 0.0095,
      thickness: 0.009,
      segsS: 44,
      segsY: 2,
      yBotFn: (s) => 0.165 + strapDiag(s) * 0.185,
      yTopFn: (s) => 0.205 + strapDiag(s) * 0.185,
    });

    // Conformal weatherproof russet-umber wool hooded cucullus (birrus) shoulder capelet with V-slit front!
    b.addConformalTorsoWrap({
      color: "#6b4634",
      topColor: "#7d5440",
      bottomColor: "#523324",
      materialType: MAT_TEXTILE,
      brushStrength: 0.98,
      topSunBleach: 0.36,
      bottomCreaseAO: 0.3,
      sStart: 0.045,
      sEnd: 0.955,
      offsetOut: 0.018,
      thickness: 0.017,
      segsS: 48,
      segsY: 7,
      yTopFn: () => 0.402,
      yBotFn: (s) => {
        const backDrop = (0.5 - 0.5 * Math.cos(s * Math.PI * 2)) * 0.065;
        return 0.205 - backDrop + Math.sin(s * Math.PI * 12) * 0.006;
      },
      foldRippleFn: (s, v) => Math.sin(s * Math.PI * 10) * 0.003 * (1 - v * 0.5),
    });

    // Darker stitched wool edge binding along bottom of cucullus capelet
    b.addConformalTorsoWrap({
      color: "#472c1e",
      materialType: MAT_TEXTILE,
      sStart: 0.045,
      sEnd: 0.955,
      offsetOut: 0.0205,
      thickness: 0.007,
      segsS: 48,
      segsY: 2,
      yBotFn: (s) => {
        const backDrop = (0.5 - 0.5 * Math.cos(s * Math.PI * 2)) * 0.065;
        return 0.202 - backDrop + Math.sin(s * Math.PI * 12) * 0.006;
      },
      yTopFn: (s) => {
        const backDrop = (0.5 - 0.5 * Math.cos(s * Math.PI * 2)) * 0.065;
        return 0.222 - backDrop + Math.sin(s * Math.PI * 12) * 0.006;
      },
    });

    // Peaked shepherd's cucullus hood resting folded behind collar
    b.addBlock(0.196, 0.145, 0.132, 0.024, {
      color: "#6b4634",
      bottomColor: "#4f3224",
      materialType: MAT_TEXTILE,
      pos: [0, 0.376, -0.108],
      rot: [-0.48, 0, 0],
      taper: { topScaleX: 0.4, topScaleZ: 0.44 },
    });

    // Leather cord loop & turned oak toggle clasp across front throat
    b.addBlock(0.088, 0.016, 0.016, 0.005, {
      color: "#3d2518",
      materialType: MAT_LEATHER,
      pos: [0, 0.355, 0.115],
    });
    b.addLathe(
      [
        [0, -0.022],
        [0.01, -0.018],
        [0.012, 0],
        [0.01, 0.018],
        [0, 0.022],
      ],
      10,
      {
        color: "#8f6239",
        materialType: MAT_ORGANIC,
        pos: [0, 0.355, 0.124],
        rot: [0, 0, Math.PI * 0.46],
        bevelBoost: 1.2,
      }
    );
  } else if (role === "bubulcus") {
    // Conformal Stitched Tan Split-Leather Scortea Working Jerkin / Vest with Laced Front & Shoulder Welts!
    b.addConformalTorsoWrap({
      color: "#9c6e44",
      topColor: "#ad7d50",
      bottomColor: "#7d5432",
      materialType: MAT_LEATHER,
      brushStrength: 0.9,
      topSunBleach: 0.28,
      bottomCreaseAO: 0.35,
      sStart: 0.052,
      sEnd: 0.948,
      offsetOut: 0.0125,
      thickness: 0.016,
      segsS: 48,
      segsY: 8,
      yTopFn: (s) => {
        // Scooped armholes at s = 0.25 (+X) and s = 0.75 (-X) so walnut wool sleeves move freely!
        const armScoopL = Math.exp(-Math.pow((s - 0.25) / 0.075, 2)) * 0.065;
        const armScoopR = Math.exp(-Math.pow((s - 0.75) / 0.075, 2)) * 0.065;
        return 0.396 - armScoopL - armScoopR;
      },
      yBotFn: () => -0.006,
      bevelBoost: 1.18,
    });

    // Raised stitched leather shoulder seam welts
    for (const side of [-1, 1] as const) {
      b.addBlock(0.078, 0.018, 0.195, 0.006, {
        color: "#7a512e",
        materialType: MAT_LEATHER,
        pos: [side * 0.128, 0.402, 0],
        bevelBoost: 1.2,
      });
    }

    // Criss-cross rawhide leather front lacings closing the scortea jerkin across the chest!
    for (let k = 0; k < 4; k++) {
      const yLace = 0.105 + k * 0.068;
      const [, hd] = evalUpperTorsoHalfExtents(yLace);
      for (const tilt of [-1, 1] as const) {
        b.addBlock(0.088, 0.01, 0.01, 0.003, {
          color: "#4a2e1b",
          materialType: MAT_LEATHER,
          pos: [0, yLace, hd + 0.014],
          rot: [0, 0, tilt * 0.34],
        });
      }
    }
  } else if (role === "dominus") {
    // Conformal Cream & Terracotta-Ochre Bordered Pallium Wrap (zero protruding rotated-box corners!)
    const palliumDiag = (s: number): number => Math.cos((s - 0.25) * Math.PI * 2);
    b.addConformalTorsoWrap({
      color: "#efe2cc",
      topColor: "#f7ecd8",
      bottomColor: "#dfd0b6",
      materialType: MAT_TEXTILE,
      brushStrength: 0.88,
      offsetOut: 0.014,
      thickness: 0.016,
      segsS: 56,
      segsY: 8,
      yTopFn: (s) => 0.292 + palliumDiag(s) * 0.112,
      yBotFn: (s) => 0.082 + palliumDiag(s) * 0.095,
      foldRippleFn: (s, v) =>
        Math.sin((s * 2 + v * 0.35) * Math.PI * 6) * 0.0032 +
        Math.sin(v * Math.PI * 3) * 0.002,
    });

    // Woven terracotta-ochre & Tyrian-plum selvedge border along top edge of pallium
    b.addConformalTorsoWrap({
      color: "#c9743c",
      materialType: MAT_TEXTILE,
      offsetOut: 0.0168,
      thickness: 0.006,
      segsS: 56,
      segsY: 2,
      yBotFn: (s) => 0.262 + palliumDiag(s) * 0.112,
      yTopFn: (s) => 0.293 + palliumDiag(s) * 0.112,
    });

    // Soft draped sinus fold hanging cleanly down left (+X) side of chest
    b.addConformalTorsoWrap({
      color: "#f2e6d1",
      bottomColor: "#c9743c",
      materialType: MAT_TEXTILE,
      sStart: 0.14,
      sEnd: 0.34,
      offsetOut: 0.022,
      thickness: 0.014,
      segsS: 18,
      segsY: 5,
      yTopFn: () => 0.398,
      yBotFn: (s) => 0.145 - Math.sin(((s - 0.14) / 0.2) * Math.PI) * 0.055,
    });
  } else if (role === "puella") {
    // Golden Lentoid Bulla Locket Amulet with embossed boss & suspension bail on braided crimson cord
    b.addTube(
      [
        [-0.072, 0.382, 0.068],
        [-0.05, 0.302, 0.103],
        [0.0, 0.272, 0.108],
        [0.05, 0.302, 0.103],
        [0.072, 0.382, 0.068],
      ],
      () => 0.0052,
      12,
      6,
      { color: "#9e362b", materialType: MAT_TEXTILE }
    );
    // Suspension cylinder bail at top of bulla
    b.addBlock(0.018, 0.014, 0.014, 0.004, {
      color: "#dfb048",
      materialType: MAT_METAL,
      pos: [0, 0.281, 0.109],
      plumMask: 0.15,
    });
    b.addLathe(
      [
        [0, -0.011],
        [0.031, -0.008],
        [0.035, 0.0],
        [0.031, 0.008],
        [0.012, 0.013],
        [0, 0.015],
      ],
      18,
      {
        color: "#e3b448",
        topColor: "#fae37d",
        materialType: MAT_METAL,
        pos: [0, 0.252, 0.108],
        rot: [Math.PI * 0.5, 0, 0],
        plumMask: 0.12,
        brushStrength: 0.15,
        bevelBoost: 1.3,
      }
    );
  }

  return b.buildMesh(plainTunic ? "UpperTorsoUnderArmor" : "UpperTorso", material, trackedGeos);
}

// ============================================================================
// LOWER TORSO, BELT GEAR, HIP GUSSETS & CURVED PLEATED SKIRT BUILDER
// ============================================================================
function buildPelvisAndSkirtMeshes(
  role: RomanRoleId,
  spec: RoleVisualSpec,
  material: THREE.Material,
  trackedGeos: THREE.BufferGeometry[],
  /** under a cuirass or a military belt: the tunic's waist alone, with no belt, pouch, keys or strap-end */
  plainWaist = false
): {
  pelvisMesh: THREE.Mesh;
  skirtFrontMesh: THREE.Mesh;
  skirtBackMesh: THREE.Mesh;
} {
  const bPelvis = new BoneGeometryBuilder(PELVIS_REST_Y);

  // 1. LowerTorso / hip core block
  bPelvis.addBlock(0.344, 0.156, 0.186, 0.018, {
    color: spec.tunicaHex,
    bottomColor: spec.tunicaShadeHex,
    materialType: MAT_TEXTILE,
    topCreaseAO: 0.35,
    pos: [0, 0.052, 0],
  });

  // Continuous Clavi Stripes across LowerTorso (bridges UpperTorso -> TunicaSkirt with ZERO waist gap!)
  if (spec.claviHex) {
    for (const side of [-1, 1] as const) {
      for (const zSide of [-1, 1] as const) {
        bPelvis.addBlock(0.032, 0.145, 0.009, 0.003, {
          color: spec.claviHex,
          materialType: MAT_TEXTILE,
          pos: [side * 0.088, 0.056, zSide * 0.094],
        });
      }
    }
  }

  // 2. Sculpted Period Belts, Buckles, Pouches, Keys, Whetstone, Satchel & Halter Rope!
  if (!plainWaist) {
  const isCordBelt = role === "vilica" || role === "aquaria" || role === "puella";
  const beltH = role === "agricola" ? 0.064 : isCordBelt ? 0.032 : 0.048;
  bPelvis.addBlock(0.368, beltH, 0.204, isCordBelt ? 0.012 : 0.009, {
    color: spec.beltHex,
    materialType: isCordBelt ? MAT_TEXTILE : MAT_LEATHER,
    pos: [0, 0.1, 0],
    bevelBoost: 1.15,
  });

  if (isCordBelt) {
    // Neat front-side woven zona knot & short tucked cord ends (stays above skirt hinge, zero back tail!)
    bPelvis.addBlock(0.032, 0.028, 0.022, 0.008, {
      color: spec.beltHex,
      materialType: MAT_TEXTILE,
      pos: [0.036, 0.098, 0.105],
    });
    for (const tSide of [-1, 1] as const) {
      bPelvis.addTube(
        [
          [0.036 + tSide * 0.007, 0.092, 0.106],
          [0.036 + tSide * 0.016, 0.068, 0.109],
          [0.036 + tSide * 0.021, 0.048, 0.106],
        ],
        () => 0.0065,
        6,
        6,
        { color: spec.beltHex, materialType: MAT_TEXTILE }
      );
    }
  } else {
    // Forged bronze or iron frame belt buckle + tongue pin at +Z center
    const buckleColor =
      role === "vilicus" || role === "dominus" ? "#cc9a48" : "#5e656b";
    bPelvis.addBlock(0.048, beltH + 0.008, 0.018, 0.005, {
      color: buckleColor,
      materialType: MAT_METAL,
      pos: [0, 0.1, 0.104],
      bevelBoost: 1.25,
      plumMask: 0.2,
    });
    bPelvis.addBlock(0.026, beltH * 0.52, 0.021, 0.003, {
      color: spec.beltHex,
      materialType: MAT_LEATHER,
      pos: [0, 0.1, 0.103],
    });
    bPelvis.addBlock(0.028, 0.008, 0.024, 0.002, {
      color: buckleColor,
      materialType: MAT_METAL,
      pos: [0.006, 0.1, 0.106],
    });
  }

  // Role-specific 3D belt gear micro-craft!
  if (role === "vilicus") {
    // Upper keeper loop on belt (hanging lower strap-end is attached to bFront so it pitches cleanly with skirt!)
    bPelvis.addBlock(0.028, 0.036, 0.014, 0.004, {
      color: "#4d2f1e",
      materialType: MAT_LEATHER,
      pos: [0.046, 0.092, 0.106],
    });

    // Gathered leather marsupium coin pouch at right (-X) hip
    bPelvis.addLathe(
      [
        [0, -0.048],
        [0.036, -0.038],
        [0.04, 0.002],
        [0.022, 0.032],
        [0.028, 0.046],
        [0, 0.048],
      ],
      14,
      {
        color: "#73462d",
        bottomColor: "#52301d",
        materialType: MAT_LEATHER,
        pos: [-0.184, 0.038, 0.036],
        rot: [0.06, 0, -0.14],
      }
    );

    // Forged iron Roman estate slide-key (clavis Laconica) & ring at left (+X) hip!
    bPelvis.addLathe(
      [
        [0.018, -0.004],
        [0.023, 0],
        [0.018, 0.004],
      ],
      12,
      {
        color: "#b88a42",
        materialType: MAT_METAL,
        pos: [0.184, 0.072, 0.025],
        rot: [0, 0, Math.PI * 0.5],
        doubleSidedShell: 0.005,
      }
    );
    bPelvis.addBlock(0.01, 0.076, 0.012, 0.003, {
      color: "#4e5459",
      materialType: MAT_METAL,
      pos: [0.188, 0.026, 0.025],
      rot: [0, 0, 0.1],
      bevelBoost: 1.25,
    });
    bPelvis.addBlock(0.012, 0.018, 0.028, 0.003, {
      color: "#4e5459",
      materialType: MAT_METAL,
      pos: [0.192, -0.006, 0.036],
      bevelBoost: 1.25,
    });
  } else if (role === "vilica") {
    // Linen seed/herb pouch + miniature forged iron Roman spring-shears (forfices) at right (-X) hip
    bPelvis.addBlock(0.042, 0.074, 0.052, 0.012, {
      color: "#dfd0b4",
      bottomColor: "#c4b292",
      materialType: MAT_TEXTILE,
      pos: [-0.182, 0.042, 0.022],
      rot: [0, 0, -0.1],
    });
    bPelvis.addTube(
      [
        [-0.194, 0.052, 0.01],
        [-0.198, 0.098, 0.02],
        [-0.194, 0.052, 0.032],
      ],
      () => 0.0045,
      8,
      6,
      { color: "#585f66", materialType: MAT_METAL, bevelBoost: 1.3 }
    );
  } else if (role === "vindemiator") {
    // Hanging leather/horn sheath holding a grey-slate whetstone (cos) at left (+X) hip!
    bPelvis.addLathe(
      [
        [0, -0.058],
        [0.016, -0.052],
        [0.024, 0.028],
        [0, 0.03],
      ],
      12,
      {
        color: "#61412a",
        materialType: MAT_LEATHER,
        pos: [0.184, 0.03, 0.034],
        rot: [0.16, 0, 0.14],
      }
    );
    bPelvis.addBlock(0.02, 0.052, 0.016, 0.005, {
      color: "#7a8288",
      topColor: "#949da3",
      materialType: MAT_METAL,
      pos: [0.188, 0.068, 0.039],
      rot: [0.16, 0, 0.14],
    });
  } else if (role === "agricola") {
    // Stoppered terracotta field water canteen (laguncula) slung at left (+X) hip + iron tool ring at right hip!
    bPelvis.addLathe(
      [
        [0, -0.042],
        [0.036, -0.032],
        [0.042, 0.008],
        [0.018, 0.038],
        [0.022, 0.05],
        [0, 0.052],
      ],
      14,
      {
        color: "#b86240",
        bottomColor: "#8f462a",
        pos: [0.188, 0.032, -0.015],
        rot: [0, 0, 0.16],
        scale: [0.72, 1.0, 1.0],
      }
    );
    bPelvis.addLathe(
      [
        [0.02, -0.004],
        [0.025, 0],
        [0.02, 0.004],
      ],
      12,
      {
        color: "#52585e",
        materialType: MAT_METAL,
        pos: [-0.185, 0.068, 0.02],
        rot: [0, 0, Math.PI * 0.5],
        doubleSidedShell: 0.006,
      }
    );
  } else if (role === "cellarius") {
    // Tied coarse-linen apron waistband + knotted bow at back
    bPelvis.addBlock(0.376, 0.038, 0.212, 0.01, {
      color: "#dfd3be",
      materialType: MAT_TEXTILE,
      pos: [0, 0.094, 0.002],
    });
    bPelvis.addBlock(0.054, 0.034, 0.028, 0.01, {
      color: "#d6c8b0",
      materialType: MAT_TEXTILE,
      pos: [0, 0.092, -0.112],
    });
  } else if (role === "pastor") {
    // Slung stitched leather pera shepherd's satchel at right (-X) hip + 5-reed wooden syrinx panpipe!
    bPelvis.addBlock(0.062, 0.115, 0.125, 0.016, {
      color: "#694229",
      bottomColor: "#4d2e1b",
      materialType: MAT_LEATHER,
      pos: [-0.192, 0.022, 0.012],
      rot: [0.06, 0, -0.1],
      bevelBoost: 1.15,
    });
    // Buttoned satchel flap + brass stud
    bPelvis.addBlock(0.068, 0.058, 0.128, 0.012, {
      color: "#784d31",
      materialType: MAT_LEATHER,
      pos: [-0.195, 0.052, 0.012],
      rot: [0.06, 0, -0.12],
    });
    bPelvis.addBlock(0.014, 0.014, 0.014, 0.004, {
      color: "#cc9a48",
      materialType: MAT_METAL,
      pos: [-0.228, 0.025, 0.015],
    });
    // 5-reed wooden syrinx panpipe tucked into satchel side!
    for (let r = 0; r < 5; r++) {
      const reedH = 0.072 - r * 0.008;
      bPelvis.addBlock(0.009, reedH, 0.009, 0.003, {
        color: "#cfa463",
        materialType: MAT_ORGANIC,
        pos: [-0.194, 0.068 - r * 0.004, 0.068 - r * 0.01],
        rot: [0.24, 0, -0.12],
      });
    }
  } else if (role === "bubulcus") {
    // Coiled 3-loop hemp halter rope (funis) lashed with leather keeper at left (+X) hip!
    for (let loop = 0; loop < 3; loop++) {
      const coilPts: [number, number, number][] = [];
      for (let i = 0; i <= 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        coilPts.push([
          0.188 + loop * 0.009,
          0.026 + Math.sin(ang) * 0.056,
          0.015 + Math.cos(ang) * 0.044,
        ]);
      }
      bPelvis.addTube(coilPts, () => 0.0075, 18, 6, {
        color: loop % 2 === 0 ? "#ccb68a" : "#baa276",
        materialType: MAT_ORGANIC,
      });
    }
    bPelvis.addBlock(0.036, 0.032, 0.022, 0.005, {
      color: "#452b1b",
      materialType: MAT_LEATHER,
      pos: [0.196, 0.082, 0.015],
    });
  }
  }

  // 3. Deep Overlapping Lateral Hip Gusset Pleats (guarantees ZERO corner gap when skirts pitch!)
  const skirtLen = spec.longStola ? 0.455 : 0.218;
  for (const side of [-1, 1] as const) {
    bPelvis.addBlock(0.056, skirtLen * 0.94, 0.168, 0.015, {
      color: spec.tunicaHex,
      bottomColor: spec.tunicaShadeHex,
      materialType: MAT_TEXTILE,
      topCreaseAO: 0.55,
      bottomHemMud: spec.mudWearLevel * 0.85,
      pos: [side * 0.166, 0.068 - skirtLen * 0.47, 0],
      rot: [0, 0, side * 0.075],
      taper: { bottomScaleZ: 1.14 },
    });
  }

  // 4. Articulated U-Curved Wrap-Around Front & Back Pleated Skirt Panels!
  const skirtPivotY = PELVIS_REST_Y + 0.068;
  const bFront = new BoneGeometryBuilder(skirtPivotY);
  const bBack = new BoneGeometryBuilder(skirtPivotY);

  const panelH = skirtLen;
  const flare = spec.longStola ? 1.18 : 1.09;
  const pleats = spec.longStola ? 7 : 5;

  // Front tunica/stola wrap-around curved panel
  bFront.addCurvedSkirtPanel(1, 0.178, flare, panelH, pleats, {
    color: spec.tunicaHex,
    bottomColor: spec.tunicaShadeHex,
    materialType: MAT_TEXTILE,
    topCreaseAO: 0.65,
    bottomHemMud: spec.mudWearLevel,
  });

  // Back tunica/stola wrap-around curved panel
  bBack.addCurvedSkirtPanel(-1, 0.178, flare, panelH, pleats, {
    color: spec.tunicaHex,
    bottomColor: spec.tunicaShadeHex,
    materialType: MAT_TEXTILE,
    topCreaseAO: 0.65,
    bottomHemMud: spec.mudWearLevel,
  });

  // Cellarius coarse-linen front work apron with stitched pocket & organic burgundy mustum press stains!
  if (role === "cellarius") {
    bFront.addCurvedSkirtPanel(1, 0.162, 1.06, panelH + 0.025, 3, {
      color: "#dfd3be",
      bottomColor: "#c8bba2",
      materialType: MAT_TEXTILE,
      topCreaseAO: 0.45,
      bottomHemMud: 0.38,
      zFront: 0.04,
      wrapBackDepth: 0.038,
      thickness: 0.01,
    });
    // Stitched front apron pocket + tucked wine-stained cellar rag
    bFront.addBlock(0.115, 0.078, 0.012, 0.004, {
      color: "#d4c6ae",
      materialType: MAT_TEXTILE,
      topCreaseAO: 0.3,
      pos: [0, -0.088, 0.046],
    });
    bFront.addBlock(0.036, 0.032, 0.012, 0.005, {
      color: "#7a2e46",
      bottomColor: "#591e32",
      materialType: MAT_TEXTILE,
      pos: [-0.028, -0.045, 0.048],
      rot: [0, 0, 0.22],
    });
    // Organic purple-burgundy mustum wine-press stains on lower apron!
    const stains: [number, number, number, number, string][] = [
      [0.048, -0.158, 0.068, 0.046, "#6b2842"],
      [0.025, -0.185, 0.048, 0.034, "#541d33"],
      [-0.062, -0.172, 0.052, 0.038, "#752e4a"],
    ];
    for (const [sx, sy, sw, sh, scol] of stains) {
      bFront.addBlock(sw, sh, 0.008, 0.003, {
        color: scol,
        materialType: MAT_TEXTILE,
        pos: [sx, sy, 0.045],
        rot: [0, sx * -0.4, sx * 1.5],
      });
    }
  }

  // Vindemiator hand-stitched oatmeal-linen repair patch on left (+X) skirt front with tiny cross-stitches!
  if (role === "vindemiator") {
    const px = 0.082;
    const py = -0.138;
    const pz = 0.035;
    bFront.addBlock(0.068, 0.062, 0.009, 0.003, {
      color: "#d4c6ab",
      bottomColor: "#bfb093",
      materialType: MAT_TEXTILE,
      pos: [px, py, pz],
      rot: [0, -0.12, 0.06],
    });
    // Visible dark homespun stitch dashes around patch perimeter!
    for (const dy of [-0.027, 0.027] as const) {
      for (let s = -1; s <= 1; s++) {
        bFront.addBlock(0.011, 0.004, 0.006, 0.0015, {
          color: "#3d291c",
          pos: [px + s * 0.02, py + dy, pz + 0.004],
          rot: [0, -0.12, 0.35],
        });
      }
    }
    for (const dx of [-0.03, 0.03] as const) {
      for (let s = -1; s <= 1; s++) {
        bFront.addBlock(0.004, 0.011, 0.006, 0.0015, {
          color: "#3d291c",
          pos: [px + dx, py + s * 0.018, pz + 0.004],
          rot: [0, -0.12, -0.35],
        });
      }
    }
  }

  // Woven Hem Borders (instita for vilica, geometric ochre border for aquaria, embroidered coral limbus for puella)
  if (role === "vilica" || role === "aquaria" || role === "puella") {
    const borderH = spec.longStola ? 0.048 : 0.032;
    for (const [builder, fSign] of [
      [bFront, 1],
      [bBack, -1],
    ] as const) {
      builder.addCurvedSkirtPanel(fSign, 0.181 * flare, 1.02, borderH, pleats, {
        color: spec.trimHex ?? "#efe3cc",
        materialType: MAT_TEXTILE,
        bottomHemMud: spec.mudWearLevel * 0.75,
        yTop: -panelH + borderH + 0.012,
        zFront: 0.035,
        wrapBackDepth: 0.068,
        thickness: 0.008,
      });

      if (role === "vilica") {
        // Saffron-ochre under-subucula ruffle peeking beneath the madder-rose stola!
        builder.addCurvedSkirtPanel(fSign, 0.184 * flare, 1.03, 0.028, 9, {
          color: "#d99b4e",
          bottomColor: "#bd8239",
          materialType: MAT_TEXTILE,
          bottomHemMud: spec.mudWearLevel,
          yTop: -panelH + 0.014,
          zFront: 0.029,
          wrapBackDepth: 0.066,
          thickness: 0.012,
        });
      } else if (role === "puella" && fSign === 1) {
        // Embroidered golden-cream dots along Puella's coral skirt hem
        for (let d = -3; d <= 3; d++) {
          builder.addBlock(0.012, 0.012, 0.008, 0.003, {
            color: "#fae6a2",
            materialType: MAT_TEXTILE,
            pos: [d * 0.044, -panelH + 0.028, 0.039 - Math.abs(d) * 0.002],
          });
        }
      }
    }
  }

  // Continuous Clavi Stripes down Front & Back Curved Tunica Skirt Panels
  if (spec.claviHex) {
    for (const side of [-1, 1] as const) {
      bFront.addBlock(0.032, panelH * 0.97, 0.009, 0.003, {
        color: spec.claviHex,
        materialType: MAT_TEXTILE,
        bottomHemMud: spec.mudWearLevel * 0.7,
        pos: [side * 0.088, -panelH * 0.48 + 0.008, 0.035],
      });
      bBack.addBlock(0.032, panelH * 0.97, 0.009, 0.003, {
        color: spec.claviHex,
        materialType: MAT_TEXTILE,
        bottomHemMud: spec.mudWearLevel * 0.7,
        pos: [side * 0.088, -panelH * 0.48 + 0.008, -0.035],
      });
    }
  }

  // Vilicus riveted hanging leather belt strap-end articulated cleanly on bFront!
  if (role === "vilicus" && !plainWaist) {
    bFront.addBlock(0.026, 0.072, 0.012, 0.004, {
      color: "#4d2f1e",
      materialType: MAT_LEATHER,
      pos: [0.046, -0.026, 0.038],
      rot: [0, 0, 0.06],
    });
    bFront.addBlock(0.013, 0.013, 0.014, 0.004, {
      color: "#cc9a48",
      materialType: MAT_METAL,
      pos: [0.048, -0.054, 0.04],
    });
  }

  return {
    pelvisMesh: bPelvis.buildMesh(plainWaist ? "LowerTorsoUnderArmor" : "LowerTorso", material, trackedGeos),
    skirtFrontMesh: bFront.buildMesh(plainWaist ? "TunicaSkirtFrontUnderArmor" : "TunicaSkirtFront", material, trackedGeos),
    skirtBackMesh: bBack.buildMesh(plainWaist ? "TunicaSkirtBackUnderArmor" : "TunicaSkirtBack", material, trackedGeos),
  };
}

// ============================================================================
// ARMS, ROLLED CUFFS, ROBLOX HANDS, LEGS & ROMAN FOOTWEAR BUILDERS
// ============================================================================
function buildArmMeshes(
  side: 1 | -1, // +1 = Left (+X), -1 = Right (-X)
  role: RomanRoleId,
  spec: RoleVisualSpec,
  material: THREE.Material,
  trackedGeos: THREE.BufferGeometry[]
): { upperArmMesh: THREE.Mesh; lowerArmMesh: THREE.Mesh } {
  const shoulderRestY = PELVIS_REST_Y + WAIST_OFFSET_Y + CHEST_OFFSET_Y + SHOULDER_OFFSET_Y;
  const bUpper = new BoneGeometryBuilder(shoulderRestY);

  const armW = 0.128;
  const armD = 0.132;
  const upperLen = 0.225;
  const sleeveLen = upperLen * spec.sleeveRatio;
  const sleeveColor = role === "vilica" ? "#d99b4e" : spec.tunicaHex;

  // Tunica sleeve cap covering top of UpperArm
  bUpper.addBlock(armW + 0.015, sleeveLen, armD + 0.015, 0.018, {
    color: sleeveColor,
    bottomColor: spec.tunicaShadeHex,
    materialType: MAT_TEXTILE,
    topSunBleach: role === "agricola" || role === "vindemiator" ? 0.42 : 0.2,
    pos: [0, 0.032 - sleeveLen * 0.5, 0],
  });

  // Rolled working sleeve cuff for agricultural & cellar workers, or woven cuff trim for Aquaria / Puella
  if (spec.rolledSleeveCuff) {
    bUpper.addBlock(armW + 0.024, 0.026, armD + 0.024, 0.01, {
      color: spec.tunicaHex,
      bottomColor: spec.tunicaShadeHex,
      materialType: MAT_TEXTILE,
      pos: [0, 0.032 - sleeveLen + 0.012, 0],
      bevelBoost: 1.15,
    });
  } else if (spec.trimHex && (role === "aquaria" || role === "puella" || role === "vilica")) {
    bUpper.addBlock(armW + 0.02, 0.022, armD + 0.02, 0.006, {
      color: role === "vilica" ? "#efe3cc" : spec.trimHex,
      materialType: MAT_TEXTILE,
      pos: [0, 0.032 - sleeveLen + 0.011, 0],
    });
  }

  // Lower portion of UpperArm in Mediterranean sun-tanned skin
  const bareUpperH = upperLen - sleeveLen + 0.036;
  bUpper.addBlock(armW, bareUpperH, armD, 0.016, {
    color: spec.skinHex,
    pos: [0, 0.032 - sleeveLen - bareUpperH * 0.5 + 0.02, 0],
    brushStrength: 0.45,
  });

  // LowerArm + Iconic Blocky Cuffed Roblox Hand
  const elbowRestY = shoulderRestY + ELBOW_OFFSET_Y;
  const bLower = new BoneGeometryBuilder(elbowRestY);

  bLower.addBlock(0.122, 0.165, 0.126, 0.016, {
    color: spec.skinHex,
    pos: [0, -0.062, 0],
    brushStrength: 0.45,
  });

  bLower.addBlock(0.118, 0.096, 0.124, 0.018, {
    color: spec.skinHex,
    pos: [0, -0.192, 0.006],
    brushStrength: 0.42,
    bevelBoost: 1.15,
  });
  bLower.addBlock(0.038, 0.052, 0.046, 0.012, {
    color: spec.skinHex,
    pos: [-side * 0.054, -0.184, 0.044],
    rot: [-0.25, 0, side * 0.22],
    brushStrength: 0.42,
  });

  // Golden patrician signet ring (anulus) on Dominus's left (+X) hand
  if (role === "dominus" && side === 1) {
    bLower.addBlock(0.022, 0.012, 0.024, 0.004, {
      color: "#e3b448",
      materialType: MAT_METAL,
      pos: [0.034, -0.218, 0.054],
      plumMask: 0.15,
      bevelBoost: 1.3,
    });
  }

  return {
    upperArmMesh: bUpper.buildMesh(side > 0 ? "UpperArmL" : "UpperArmR", material, trackedGeos),
    lowerArmMesh: bLower.buildMesh(side > 0 ? "LowerArmL" : "LowerArmR", material, trackedGeos),
  };
}

function buildLegMeshes(
  side: 1 | -1,
  role: RomanRoleId,
  spec: RoleVisualSpec,
  material: THREE.Material,
  trackedGeos: THREE.BufferGeometry[]
): {
  upperLegMesh: THREE.Mesh;
  lowerLegMesh: THREE.Mesh;
  footMesh: THREE.Mesh;
} {
  const hipRestY = PELVIS_REST_Y + HIP_OFFSET_Y;
  const bThigh = new BoneGeometryBuilder(hipRestY);

  // Extended 0.215 m Tunica Under-Shorts on UpperLeg (ZERO bare skin gap ever peeks at the hips!)
  const underTunicColor = role === "vilica" ? "#d99b4e" : spec.tunicaShadeHex;
  const underLen = spec.longStola ? 0.295 : 0.215;
  bThigh.addBlock(0.16, underLen, 0.166, 0.018, {
    color: underTunicColor,
    materialType: MAT_TEXTILE,
    topCreaseAO: 0.45,
    pos: [0, 0.032 - underLen * 0.5, 0],
  });

  if (!spec.longStola) {
    bThigh.addBlock(0.15, 0.145, 0.156, 0.018, {
      color: spec.skinHex,
      pos: [0, -0.228, 0],
      brushStrength: 0.45,
    });
  }

  // Agricola stitched coarse-flax thigh/knee reinforcement patch on right (-X) leg!
  if (role === "agricola" && side === -1) {
    bThigh.addBlock(0.088, 0.082, 0.014, 0.005, {
      color: "#cbb898",
      bottomColor: "#b5a07e",
      materialType: MAT_TEXTILE,
      topSunBleach: 0.35,
      pos: [0, -0.142, 0.081],
    });
    for (const dy of [-0.034, 0.034] as const) {
      bThigh.addBlock(0.068, 0.005, 0.006, 0.002, {
        color: "#3d291c",
        pos: [0, -0.142 + dy, 0.087],
      });
    }
  }

  // Shin (LowerLeg)
  const kneeRestY = hipRestY + KNEE_OFFSET_Y;
  const bShin = new BoneGeometryBuilder(kneeRestY);
  const wearsLegWraps = role === "pastor";
  bShin.addBlock(0.144, 0.265, 0.148, 0.017, {
    color: wearsLegWraps ? "#bfb098" : spec.skinHex,
    materialType: wearsLegWraps ? MAT_TEXTILE : MAT_SKIN_CLAY,
    bottomHemMud: wearsLegWraps ? 0.45 : 0.15,
    pos: [0, -0.112, 0],
    brushStrength: wearsLegWraps ? 0.92 : 0.45,
  });

  // Pastor's spiraled cross-gartered leather thongs over wool fasciae crurales leg-wraps!
  if (wearsLegWraps) {
    for (let k = 0; k < 3; k++) {
      const yWrap = -0.055 - k * 0.048;
      for (const tilt of [-1, 1] as const) {
        bShin.addBlock(0.152, 0.014, 0.156, 0.004, {
          color: "#523522",
          materialType: MAT_LEATHER,
          pos: [0, yWrap, 0],
          rot: [tilt * 0.06, 0, tilt * 0.18],
        });
      }
    }
  }

  if (spec.footwear === "perones") {
    // Ankle-high rawhide perones work-boot cuff + cross-laced rawhide thongs & earth patina
    bShin.addBlock(0.156, 0.098, 0.16, 0.015, {
      color: spec.shoeHex,
      materialType: MAT_LEATHER,
      hemMudWear: spec.mudWearLevel * 0.55,
      bottomHemMud: spec.mudWearLevel * 0.45,
      pos: [0, -0.198, 0.003],
    });
    for (let l = 0; l < 2; l++) {
      bShin.addBlock(0.086, 0.012, 0.014, 0.004, {
        color: "#362114",
        materialType: MAT_LEATHER,
        pos: [0, -0.172 - l * 0.032, 0.082],
        rot: [0, 0, l % 2 === 0 ? 0.22 : -0.22],
      });
    }
  } else if (spec.footwear === "soleae") {
    for (const tilt of [-1, 1] as const) {
      bShin.addBlock(0.15, 0.02, 0.154, 0.005, {
        color: spec.shoeHex,
        materialType: MAT_LEATHER,
        hemMudWear: spec.mudWearLevel * 0.35,
        pos: [0, -0.212, 0],
        rot: [0, 0, tilt * 0.16],
      });
    }
  } else if (spec.footwear === "calcei_red") {
    // Patrician criss-cross black leather corrigiae ankle straps + outer ivory lunula crescent ornament!
    for (let c = 0; c < 2; c++) {
      bShin.addBlock(0.152, 0.018, 0.156, 0.005, {
        color: "#261f1d",
        materialType: MAT_LEATHER,
        pos: [0, -0.188 - c * 0.028, 0],
        rot: [0, 0, c === 0 ? 0.15 : -0.15],
      });
    }
    bShin.addTube(
      [
        [side * 0.079, -0.195, 0.018],
        [side * 0.081, -0.208, 0.0],
        [side * 0.079, -0.195, -0.018],
      ],
      () => 0.0055,
      8,
      6,
      { color: "#f5ebd6", materialType: MAT_ORGANIC, bevelBoost: 1.3 }
    );
  } else if (spec.footwear === "calcei") {
    bShin.addBlock(0.152, 0.056, 0.156, 0.012, {
      color: spec.shoeHex,
      materialType: MAT_LEATHER,
      hemMudWear: spec.mudWearLevel * 0.4,
      pos: [0, -0.218, 0.002],
    });
  }

  // Foot / Roman Calcei, Mullei, Perones, or Soleae (sole bottom flush at y = -0.065 = SOLE_BOTTOM_Y!)
  const ankleRestY = kneeRestY + ANKLE_OFFSET_Y;
  const bFoot = new BoneGeometryBuilder(ankleRestY);
  const footCenterZ = (FOOT_HEEL_Z + FOOT_TOE_Z) * 0.5;
  const footLenZ = FOOT_TOE_Z - FOOT_HEEL_Z;

  if (spec.footwear === "soleae") {
    bFoot.addBlock(0.154, 0.022, footLenZ, 0.006, {
      color: "#3d2618",
      materialType: MAT_LEATHER,
      hemMudWear: spec.mudWearLevel * 0.75,
      pos: [0, SOLE_BOTTOM_Y + 0.011, footCenterZ],
    });
    bFoot.addBlock(0.144, 0.06, footLenZ - 0.014, 0.016, {
      color: spec.skinHex,
      hemMudWear: spec.mudWearLevel * 0.2,
      pos: [0, SOLE_BOTTOM_Y + 0.051, footCenterZ - 0.002],
      brushStrength: 0.42,
    });
    // Center toe thong + instep & forefoot leather straps
    bFoot.addBlock(0.018, 0.024, 0.095, 0.005, {
      color: spec.shoeHex,
      materialType: MAT_LEATHER,
      pos: [0, SOLE_BOTTOM_Y + 0.066, footCenterZ + 0.028],
    });
    bFoot.addBlock(0.154, 0.022, 0.032, 0.006, {
      color: spec.shoeHex,
      materialType: MAT_LEATHER,
      hemMudWear: spec.mudWearLevel * 0.4,
      pos: [0, SOLE_BOTTOM_Y + 0.062, footCenterZ + 0.046],
    });
    bFoot.addBlock(0.154, 0.024, 0.034, 0.006, {
      color: spec.shoeHex,
      materialType: MAT_LEATHER,
      hemMudWear: spec.mudWearLevel * 0.35,
      pos: [0, SOLE_BOTTOM_Y + 0.068, footCenterZ - 0.012],
    });
  } else {
    // Stitched leather hobnailed/layered sole + closed shoe vamp
    bFoot.addBlock(0.156, 0.02, footLenZ + 0.004, 0.005, {
      color: "#2e1c12",
      materialType: MAT_LEATHER,
      hemMudWear: Math.min(0.92, spec.mudWearLevel * 0.9 + 0.15),
      pos: [0, SOLE_BOTTOM_Y + 0.01, footCenterZ],
    });
    bFoot.addBlock(0.152, 0.066, footLenZ, 0.016, {
      color: spec.shoeHex,
      materialType: MAT_LEATHER,
      hemMudWear: spec.mudWearLevel * 0.45,
      bottomHemMud: spec.mudWearLevel * 0.55,
      pos: [0, SOLE_BOTTOM_Y + 0.052, footCenterZ],
      bevelBoost: 1.15,
    });
    // Center stitched vamp welt ridge
    bFoot.addBlock(0.014, 0.014, 0.105, 0.004, {
      color: spec.footwear === "calcei_red" ? "#261f1d" : "#3b2417",
      materialType: MAT_LEATHER,
      pos: [0, SOLE_BOTTOM_Y + 0.082, footCenterZ + 0.025],
    });
    if (spec.footwear === "calcei_red") {
      bFoot.addBlock(0.158, 0.018, 0.044, 0.004, {
        color: "#261f1d",
        materialType: MAT_LEATHER,
        pos: [0, SOLE_BOTTOM_Y + 0.068, footCenterZ + 0.012],
      });
    }
  }

  return {
    upperLegMesh: bThigh.buildMesh(side > 0 ? "UpperLegL" : "UpperLegR", material, trackedGeos),
    lowerLegMesh: bShin.buildMesh(side > 0 ? "LowerLegL" : "LowerLegR", material, trackedGeos),
    footMesh: bFoot.buildMesh(side > 0 ? "FootL" : "FootR", material, trackedGeos),
  };
}

// ============================================================================
// 10-ROLE HISTORICAL PROPS & 5 CONTEXTUAL AGRICULTURAL TOOLS BUILDER
// ============================================================================
interface BuiltActorProps {
  propLMesh: THREE.Mesh | null;
  propRMesh: THREE.Mesh | null;
  vesselMesh: THREE.Mesh | null;
  broomMesh: THREE.Mesh;
  hoeMesh: THREE.Mesh;
  sickleMesh: THREE.Mesh;
  wheatBundleMesh: THREE.Mesh;
  feedBowlMesh: THREE.Mesh;
  curryBrushMesh: THREE.Mesh;
}

function buildRoleAndContextualProps(
  role: RomanRoleId,
  material: THREE.Material,
  trackedGeos: THREE.BufferGeometry[]
): BuiltActorProps {
  let propLMesh: THREE.Mesh | null = null;
  let propRMesh: THREE.Mesh | null = null;
  let vesselMesh: THREE.Mesh | null = null;
  const handRestY = 0.85;

  // Helper to sculpt a forged crescent Roman falx messoria grain sickle
  const populateSickleGeometry = (builder: BoneGeometryBuilder): void => {
    // Turned ash-wood grip + forged iron ferrule collar
    builder.addTube(
      [
        [0, 0.055, -0.065],
        [0, -0.052, 0.078],
      ],
      (u) => 0.0165 - u * 0.002 + Math.sin(u * Math.PI) * 0.003,
      8,
      8,
      { color: "#8f643d", materialType: MAT_ORGANIC, brushStrength: 0.92 }
    );
    builder.addBlock(0.032, 0.022, 0.032, 0.007, {
      color: "#4a5056",
      materialType: MAT_METAL,
      pos: [0, -0.052, 0.078],
      rot: [0.65, 0, 0],
    });
    // Graceful horizontal-sweeping forged iron reaping crescent + bright whetstone cutting edge!
    builder.addTube(
      [
        [0, -0.058, 0.084],
        [-0.022, -0.095, 0.158],
        [0.018, -0.125, 0.238],
        [0.092, -0.132, 0.258],
        [0.158, -0.118, 0.215],
      ],
      (u) => 0.015 * (1.0 - u * 0.68) + 0.0025,
      14,
      8,
      {
        color: "#52585e",
        topColor: "#9ba5ae",
        materialType: MAT_METAL,
        flattenZ: 0.36,
        plumMask: 0.25,
        bevelBoost: 1.35,
      }
    );
  };

  // --------------------------------------------------------------------------
  // 1. Role-Specific Native Hand & Carried Props across all 10 Campanian Roles
  // --------------------------------------------------------------------------
  if (role === "vilicus") {
    // Left hand: Hinged boxwood wax tabula diptych with recessed dark-green beeswax & scratched Roman tallies!
    const bTab = new BoneGeometryBuilder(handRestY);
    for (const leaf of [-1, 1] as const) {
      const lx = leaf * 0.063;
      const rotY = leaf * -0.25;
      bTab.addBlock(0.136, 0.188, 0.018, 0.005, {
        color: "#c29158",
        bottomColor: "#9e713e",
        materialType: MAT_ORGANIC,
        pos: [lx, 0.04, 0.065],
        rot: [-0.35, rotY, 0.14],
      });
      bTab.addBlock(0.106, 0.154, 0.009, 0.002, {
        color: "#222922",
        pos: [lx, 0.042, 0.06],
        rot: [-0.35, rotY, 0.14],
        brushStrength: 0.25,
      });
      // Scratched pale wax ledger lines & tally marks!
      for (let line = -2; line <= 2; line++) {
        bTab.addBlock(0.074, 0.004, 0.004, 0.001, {
          color: "#8b947e",
          pos: [lx, 0.044 + line * 0.024, 0.064],
          rot: [-0.35, rotY, 0.14],
          plumMask: 0.0,
        });
      }
    }
    // Leather spine hinge thongs
    for (const hy of [0.005, 0.075] as const) {
      bTab.addBlock(0.026, 0.012, 0.022, 0.004, {
        color: "#4d2f1e",
        materialType: MAT_LEATHER,
        pos: [0, hy, 0.072],
        rot: [-0.35, 0, 0.14],
      });
    }
    propLMesh = bTab.buildMesh("PropTabula", material, trackedGeos);

    // Right hand: Pointed bronze stilus with flat spatulate eraser butt
    const bStil = new BoneGeometryBuilder(handRestY);
    bStil.addTube(
      [
        [0, 0.052, -0.058],
        [0, -0.04, 0.065],
        [0, -0.088, 0.128],
      ],
      (u) => 0.0085 * (1.0 - u * 0.7),
      8,
      8,
      { color: "#cc9e4e", materialType: MAT_METAL, plumMask: 0.2, bevelBoost: 1.3 }
    );
    bStil.addBlock(0.018, 0.022, 0.007, 0.002, {
      color: "#d9ab59",
      materialType: MAT_METAL,
      pos: [0, 0.056, -0.062],
      rot: [0.65, 0, 0],
    });
    propRMesh = bStil.buildMesh("PropStilus", material, trackedGeos);
  } else if (role === "vilica") {
    // Detailed woven osier qualus harvest basket (vertical wicker ribs, braided rim, cabbage leaves, figs & rosemary!)
    const bBask = new BoneGeometryBuilder(0.88);
    bBask.addLathe(
      [
        [0, -0.095],
        [0.096, -0.095],
        [0.148, 0.046],
        [0.158, 0.062],
        [0.136, 0.062],
        [0.088, -0.068],
        [0, -0.068],
      ],
      22,
      {
        color: "#c89d5c",
        bottomColor: "#997035",
        materialType: MAT_ORGANIC,
        brushStrength: 1.0,
      }
    );
    // 12 sculpted vertical wicker upright ribs + twisted rim torus
    for (let k = 0; k < 12; k++) {
      const ang = (k / 12) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      bBask.addTube(
        [
          [ca * 0.096, -0.09, sa * 0.096],
          [ca * 0.125, -0.02, sa * 0.125],
          [ca * 0.152, 0.056, sa * 0.152],
        ],
        () => 0.0065,
        6,
        6,
        { color: "#b08444", materialType: MAT_ORGANIC }
      );
    }
    const rimPts: [number, number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      rimPts.push([Math.cos(ang) * 0.152, 0.063, Math.sin(ang) * 0.152]);
    }
    bBask.addTube(rimPts, () => 0.011, 26, 6, {
      color: "#d6ad6b",
      materialType: MAT_ORGANIC,
    });
    for (const side of [-1, 1] as const) {
      bBask.addTube(
        [
          [side * 0.142, 0.056, -0.042],
          [side * 0.172, 0.098, 0],
          [side * 0.142, 0.056, 0.042],
        ],
        () => 0.011,
        8,
        6,
        { color: "#a67b3e", materialType: MAT_ORGANIC }
      );
    }
    // Broad crinkled green cabbage/vine leaves lining the basket rim
    for (let l = 0; l < 6; l++) {
      const ang = (l / 6) * Math.PI * 2 + 0.25;
      bBask.addBlock(0.068, 0.018, 0.054, 0.006, {
        color: l % 2 === 0 ? "#5e8549" : "#739c59",
        pos: [Math.cos(ang) * 0.092, 0.052, Math.sin(ang) * 0.092],
        rot: [Math.sin(ang) * 0.35, -ang, Math.cos(ang) * 0.35],
      });
    }
    // Plump purple Campanian figs + rosemary sprigs
    const figCoords: [number, number, number, string][] = [
      [-0.048, 0.054, 0.025, "#5d3351"],
      [0.045, 0.058, 0.032, "#733f63"],
      [0.0, 0.068, -0.015, "#542c49"],
      [-0.055, 0.05, -0.045, "#6b395c"],
      [0.058, 0.052, -0.038, "#5d3351"],
      [0.012, 0.06, 0.062, "#733f63"],
    ];
    for (const [fx, fy, fz, fcol] of figCoords) {
      bBask.addLathe(
        [
          [0, -0.024],
          [0.032, -0.01],
          [0.028, 0.015],
          [0.008, 0.032],
          [0, 0.038],
        ],
        10,
        { color: fcol, topColor: "#8ca15a", pos: [fx, fy, fz], rot: [fx * 2, 0, -fz * 2] }
      );
    }
    for (let h = 0; h < 4; h++) {
      const ang = (h / 4) * Math.PI * 2 + 0.7;
      bBask.addTube(
        [
          [Math.cos(ang) * 0.06, 0.04, Math.sin(ang) * 0.06],
          [Math.cos(ang) * 0.115, 0.095, Math.sin(ang) * 0.115],
        ],
        () => 0.008,
        6,
        6,
        { color: "#4d6e42" }
      );
    }
    vesselMesh = bBask.buildMesh("PropQualusBasket", material, trackedGeos);
  } else if (role === "vindemiator") {
    // Forged Roman falx vinitoria vine billhook (ash handle + iron ferrule + bright bevel blade + dorsal securis hatchet lug!)
    const bFalx = new BoneGeometryBuilder(handRestY);
    bFalx.addTube(
      [
        [0, 0.052, -0.068],
        [0, -0.055, 0.082],
      ],
      (u) => 0.0165 + Math.sin(u * Math.PI) * 0.0025,
      8,
      8,
      { color: "#8d623c", materialType: MAT_ORGANIC, brushStrength: 0.9 }
    );
    bFalx.addBlock(0.032, 0.022, 0.032, 0.006, {
      color: "#4a5056",
      materialType: MAT_METAL,
      pos: [0, -0.052, 0.08],
      rot: [0.62, 0, 0],
    });
    bFalx.addTube(
      [
        [0, -0.052, 0.08],
        [0, -0.115, 0.168],
        [0, -0.175, 0.215],
        [0, -0.218, 0.192],
        [0, -0.22, 0.142],
      ],
      (u) => 0.016 * (1.0 - u * 0.65) + 0.003,
      12,
      8,
      {
        color: "#52585e",
        topColor: "#9aa3ac",
        materialType: MAT_METAL,
        flattenZ: 0.4,
        plumMask: 0.25,
        bevelBoost: 1.35,
      }
    );
    bFalx.addBlock(0.01, 0.048, 0.034, 0.003, {
      color: "#585f66",
      topColor: "#9aa3ac",
      materialType: MAT_METAL,
      pos: [0, -0.105, 0.176],
      rot: [0.62, 0, 0],
      bevelBoost: 1.3,
    });
    propRMesh = bFalx.buildMesh("PropFalxVinitoria", material, trackedGeos);
  } else if (role === "agricola") {
    // Forged Roman falx messoria grain sickle carried in right hand
    const bSickle = new BoneGeometryBuilder(handRestY);
    populateSickleGeometry(bSickle);
    propRMesh = bSickle.buildMesh("PropAgricolaSickle", material, trackedGeos);
  } else if (role === "cellarius") {
    // Two-handed Campanian terracotta amphora / urceus (pitched rim, wax seal, twin handles, damp base patina!)
    const bAmp = new BoneGeometryBuilder(0.88);
    bAmp.addLathe(
      [
        [0, -0.158],
        [0.036, -0.146],
        [0.118, -0.045],
        [0.125, 0.035],
        [0.052, 0.105],
        [0.048, 0.156],
        [0.07, 0.176],
        [0.046, 0.178],
        [0, 0.165],
      ],
      22,
      {
        color: "#c46843",
        topColor: "#d67e56",
        bottomColor: "#8c4327",
        bottomHemMud: 0.55,
        brushStrength: 0.95,
      }
    );
    // Dark pine-pitch (pix) neck seal + cork stopper & crimson wax stamp
    bAmp.addLathe(
      [
        [0, 0.164],
        [0.048, 0.164],
        [0.04, 0.196],
        [0, 0.199],
      ],
      14,
      { color: "#3d2e24" }
    );
    bAmp.addBlock(0.026, 0.012, 0.026, 0.005, {
      color: "#9e2e2b",
      pos: [0, 0.198, 0.006],
    });
    for (const side of [-1, 1] as const) {
      bAmp.addTube(
        [
          [side * 0.048, 0.152, 0],
          [side * 0.126, 0.136, 0],
          [side * 0.132, 0.055, 0],
          [side * 0.105, 0.024, 0],
        ],
        () => 0.013,
        10,
        6,
        { color: "#b85d39" }
      );
    }
    vesselMesh = bAmp.buildMesh("PropAmphora", material, trackedGeos);
  } else if (role === "aquaria") {
    // True 3-handled terracotta hydria water pitcher (2 side lifting handles + 1 rear pouring handle + gleaming water meniscus!)
    const bHyd = new BoneGeometryBuilder(0.88);
    bHyd.addLathe(
      [
        [0, -0.135],
        [0.068, -0.135],
        [0.132, -0.045],
        [0.136, 0.028],
        [0.062, 0.095],
        [0.056, 0.145],
        [0.085, 0.168],
        [0.068, 0.168],
        [0.052, 0.135],
        [0, 0.132],
      ],
      22,
      {
        color: "#bd6b49",
        topColor: "#c7944a",
        bottomColor: "#8f4a2e",
        bottomHemMud: 0.4,
        brushStrength: 0.9,
      }
    );
    // Gleaming spring-water meniscus + concentric ripple highlight inside neck
    bHyd.addLathe(
      [
        [0, 0.145],
        [0.032, 0.146],
        [0.058, 0.144],
      ],
      18,
      { color: "#4f88ab", topColor: "#8bc2de", plumMask: 0.05, brushStrength: 0.15 }
    );
    for (const side of [-1, 1] as const) {
      bHyd.addTube(
        [
          [side * 0.118, 0.038, 0],
          [side * 0.164, 0.015, 0],
          [side * 0.128, -0.032, 0],
        ],
        () => 0.012,
        8,
        6,
        { color: "#c7944a", materialType: MAT_METAL, plumMask: 0.25 }
      );
    }
    // 3rd vertical pouring handle at back (-Z) from lip to shoulder!
    bHyd.addTube(
      [
        [0, 0.16, -0.074],
        [0, 0.125, -0.138],
        [0, 0.055, -0.135],
        [0, 0.032, -0.112],
      ],
      () => 0.012,
      10,
      6,
      { color: "#b86442" }
    );
    vesselMesh = bHyd.buildMesh("PropHydria", material, trackedGeos);
  } else if (role === "pastor") {
    // Curved seasoned ash-wood pedum shepherd's crook (authored outside right cuff x = -0.044 along +0.57 Y, +0.82 Z!)
    const bPed = new BoneGeometryBuilder(handRestY);
    bPed.addTube(
      [
        [-0.044, -0.26, -0.34],
        [-0.044, 0.0, 0.04],
        [-0.044, 0.22, 0.35],
        [-0.044, 0.36, 0.55],
        [-0.044, 0.425, 0.655],
        [-0.044, 0.395, 0.745],
        [-0.044, 0.32, 0.725],
        [-0.044, 0.312, 0.655],
      ],
      (u) =>
        (u < 0.72 ? 0.0175 : 0.0165 * (1.0 - (u - 0.72) * 1.15)) +
        Math.exp(-Math.pow((u - 0.42) / 0.04, 2)) * 0.003,
      24,
      8,
      {
        color: "#7c5333",
        topColor: "#9c6d47",
        bottomColor: "#54361f",
        materialType: MAT_ORGANIC,
        brushStrength: 0.96,
      }
    );
    // Leather grip wrap at hand position
    bPed.addTube(
      [
        [-0.044, -0.035, -0.01],
        [-0.044, 0.042, 0.1],
      ],
      () => 0.0195,
      6,
      8,
      { color: "#4a2e1b", materialType: MAT_LEATHER }
    );
    propRMesh = bPed.buildMesh("PropPedum", material, trackedGeos);
  } else if (role === "bubulcus") {
    // Stave-built oak situla feed/water pail (iron hoops + iron lug ears + twisted rope bail handle) in Left Hand!
    const bSit = new BoneGeometryBuilder(0.58);
    const ox = 0.028; // Slight +X outward offset so bucket clears left thigh cleanly!
    // Oak stave bucket body hanging below palm grip (y: -0.08 to -0.275)
    bSit.addLathe(
      [
        [0, -0.275],
        [0.086, -0.275],
        [0.106, -0.085],
        [0.092, -0.085],
        [0.076, -0.252],
        [0, -0.252],
      ],
      16,
      {
        color: "#8f653d",
        bottomColor: "#6e4b2b",
        materialType: MAT_ORGANIC,
        bottomHemMud: 0.48,
        pos: [ox, 0, 0],
        brushStrength: 0.96,
      }
    );
    // Golden barley-mash / water fill inside pail
    bSit.addLathe(
      [
        [0, -0.115],
        [0.088, -0.115],
      ],
      14,
      { color: "#cfa255", pos: [ox, 0, 0] }
    );
    // Two forged dark-iron barrel hoops + side iron handle lugs
    for (const [rHoop, yHoop] of [
      [0.092, -0.235],
      [0.103, -0.118],
    ] as const) {
      bSit.addLathe(
        [
          [rHoop, yHoop - 0.01],
          [rHoop + 0.004, yHoop],
          [rHoop, yHoop + 0.01],
        ],
        16,
        {
          color: "#454b52",
          materialType: MAT_METAL,
          pos: [ox, 0, 0],
          doubleSidedShell: 0.006,
          bevelBoost: 1.3,
        }
      );
    }
    for (const sSide of [-1, 1] as const) {
      bSit.addBlock(0.014, 0.036, 0.024, 0.004, {
        color: "#454b52",
        materialType: MAT_METAL,
        pos: [ox, -0.075, sSide * 0.102],
      });
    }
    // Arched hemp rope bail handle rising right through palm grip (y = 0.005)!
    bSit.addTube(
      [
        [ox, -0.072, -0.102],
        [ox * 0.5, 0.008, -0.045],
        [0, 0.016, 0.0],
        [ox * 0.5, 0.008, 0.045],
        [ox, -0.072, 0.102],
      ],
      () => 0.0095,
      14,
      6,
      { color: "#cbb588", materialType: MAT_ORGANIC }
    );
    propLMesh = bSit.buildMesh("PropSitulaPail", material, trackedGeos);
  } else if (role === "dominus") {
    // Papyrus volumen scroll with turned dark-ebony umbilicus knobs, parchment titulus tag & crimson wax seal!
    const bVol = new BoneGeometryBuilder(handRestY);
    bVol.addLathe(
      [
        [0, -0.115],
        [0.028, -0.115],
        [0.028, 0.115],
        [0, 0.115],
      ],
      16,
      {
        color: "#ede0c4",
        materialType: MAT_ORGANIC,
        rot: [0.35, 0.2, Math.PI * 0.42],
        pos: [0.02, -0.02, 0.055],
      }
    );
    for (const end of [-1, 1] as const) {
      bVol.addLathe(
        [
          [0, -0.018],
          [0.012, -0.014],
          [0.016, 0.004],
          [0.009, 0.018],
          [0, 0.02],
        ],
        12,
        {
          color: "#42291a",
          materialType: MAT_ORGANIC,
          pos: [0.02 + end * 0.122, -0.02 + end * 0.018, 0.055 - end * 0.038],
          rot: [0.35, 0.2, Math.PI * 0.42],
          bevelBoost: 1.25,
        }
      );
    }
    // Crimson wax seal + hanging parchment titulus label
    bVol.addBlock(0.026, 0.026, 0.012, 0.006, {
      color: "#a63228",
      pos: [0.025, -0.032, 0.083],
      plumMask: 0.15,
    });
    bVol.addBlock(0.022, 0.038, 0.006, 0.002, {
      color: "#f5ebd4",
      materialType: MAT_TEXTILE,
      pos: [0.058, -0.062, 0.072],
      rot: [0.15, 0.2, -0.18],
    });
    propLMesh = bVol.buildMesh("PropVolumen", material, trackedGeos);
  } else if (role === "puella") {
    // Picked bouquet of scarlet poppies, white-gold chamomile daisies & purple lavender spikes!
    const bFlow = new BoneGeometryBuilder(handRestY);
    for (const sx of [-0.008, 0.0, 0.008] as const) {
      bFlow.addTube(
        [
          [sx * 0.6, 0.045, -0.042],
          [sx, -0.03, 0.045],
          [sx * 2.2, -0.078, 0.102],
        ],
        () => 0.0065,
        6,
        6,
        { color: "#588044" }
      );
    }
    // Twine tie around stems
    bFlow.addBlock(0.026, 0.018, 0.026, 0.006, {
      color: "#c9af82",
      materialType: MAT_ORGANIC,
      pos: [0, -0.012, 0.022],
      rot: [0.65, 0, 0],
    });
    // Scarlet poppy with dark center + chamomile + lavender spikes
    bFlow.addLathe(
      [
        [0, -0.008],
        [0.022, 0.004],
        [0.025, 0.014],
        [0.012, 0.012],
        [0, 0.006],
      ],
      10,
      {
        color: "#d9453e",
        bottomColor: "#2b1d1e",
        pos: [0, -0.084, 0.112],
        rot: [0.85, 0, 0],
        plumMask: 0.1,
      }
    );
    bFlow.addBlock(0.03, 0.03, 0.016, 0.008, {
      color: "#f7f0e2",
      topColor: "#f0c246",
      pos: [0.028, -0.072, 0.098],
      rot: [0.65, 0.2, 0],
      plumMask: 0.1,
    });
    for (const lx of [-0.026, -0.014] as const) {
      bFlow.addTube(
        [
          [lx * 0.7, -0.055, 0.078],
          [lx, -0.095, 0.122],
        ],
        (u) => 0.01 * (1 - u * 0.4),
        6,
        6,
        { color: "#7c5ba6", plumMask: 0.15 }
      );
    }
    propRMesh = bFlow.buildMesh("PropWildflowers", material, trackedGeos);
  }

  // --------------------------------------------------------------------------
  // 2. Five Contextual Agricultural & Courtyard Work Tools (Available to Any Role!)
  // --------------------------------------------------------------------------

  // A. Contextual Scopae Twig Broom ("sweep")
  const bBroom = new BoneGeometryBuilder(0.55);
  bBroom.addLathe(
    [
      [0, -0.56],
      [0.016, -0.56],
      [0.017, 0.52],
      [0, 0.52],
    ],
    10,
    { color: "#7d5636", materialType: MAT_ORGANIC, brushStrength: 0.9 }
  );
  bBroom.addLathe(
    [
      [0, -0.8],
      [0.112, -0.79],
      [0.084, -0.62],
      [0.032, -0.51],
      [0, -0.51],
    ],
    14,
    {
      color: "#9e7b4b",
      bottomColor: "#785830",
      materialType: MAT_ORGANIC,
      bottomHemMud: 0.45,
      scale: [1.18, 1.0, 0.62],
      brushStrength: 1.0,
    }
  );
  bBroom.addLathe(
    [
      [0.044, -0.57],
      [0.048, -0.55],
      [0.04, -0.53],
    ],
    12,
    { color: "#cdb88e", materialType: MAT_ORGANIC, doubleSidedShell: 0.01 }
  );
  const broomMesh = bBroom.buildMesh("PropScopaeBroom", material, trackedGeos);
  broomMesh.visible = false;

  // B. Contextual Long-Handled Forged Iron Roman Sarculum Field Hoe ("hoe_soil")
  // Shaft runs along Y (+0.48 up through upper hand to -0.76 head); iron blade juts along -Z into the soil!
  const bHoe = new BoneGeometryBuilder(0.52);
  bHoe.addLathe(
    [
      [0, -0.76],
      [0.017, -0.76],
      [0.018, 0.48],
      [0, 0.48],
    ],
    10,
    { color: "#8a603b", materialType: MAT_ORGANIC, brushStrength: 0.92 }
  );
  // Forged iron socket eye & wedge at bottom of shaft (-0.745)
  bHoe.addBlock(0.042, 0.052, 0.046, 0.009, {
    color: "#4a5056",
    materialType: MAT_METAL,
    pos: [0, -0.745, -0.005],
    bevelBoost: 1.25,
  });
  // Angled trapezoidal forged-iron sarculum blade jutting along -Z (down into earth!) with bright worn lip & soil dust
  bHoe.addBlock(0.148, 0.016, 0.178, 0.004, {
    color: "#4e545b",
    topColor: "#9ba4ad",
    bottomColor: "#63513e",
    materialType: MAT_METAL,
    hemMudWear: 0.42,
    pos: [0, -0.738, -0.098],
    rot: [0.22, 0, 0],
    taper: { bottomScaleX: 1.18, topScaleX: 0.72 },
    bevelBoost: 1.35,
  });
  const hoeMesh = bHoe.buildMesh("PropSarculumHoe", material, trackedGeos);
  hoeMesh.visible = false;

  // C. Contextual Curved Iron Falx Messoria Sickle + Gathered Golden Wheat Sheaf ("harvest_reap")
  const bCtxSickle = new BoneGeometryBuilder(0.55);
  populateSickleGeometry(bCtxSickle);
  const sickleMesh = bCtxSickle.buildMesh("PropContextSickle", material, trackedGeos);
  sickleMesh.visible = false;

  const bWheat = new BoneGeometryBuilder(0.55);
  for (let s = -2; s <= 2; s++) {
    const spreadX = s * 0.018;
    const spreadZ = Math.abs(s) * 0.008;
    bWheat.addTube(
      [
        [spreadX * 0.5, 0.14, -0.06],
        [spreadX * 0.3, 0.0, 0.02],
        [spreadX * 1.3, -0.18, 0.12 + spreadZ],
      ],
      (u) => (u < 0.28 ? 0.014 : 0.0075),
      8,
      6,
      {
        color: "#dbb45c",
        topColor: "#ecd07e",
        bottomColor: "#b88f3d",
        materialType: MAT_ORGANIC,
      }
    );
  }
  bWheat.addBlock(0.056, 0.022, 0.048, 0.006, {
    color: "#c99b42",
    materialType: MAT_ORGANIC,
    pos: [0, 0.005, 0.018],
    rot: [0.55, 0, 0],
  });
  const wheatBundleMesh = bWheat.buildMesh("PropWheatBundle", material, trackedGeos);
  wheatBundleMesh.visible = false;

  // D. Contextual Carved Wooden Alveolus Grain-Feed Scoop Bowl Brimming with Golden Grain ("scatter_feed")
  const bFeed = new BoneGeometryBuilder(0.84);
  bFeed.addLathe(
    [
      [0, -0.062],
      [0.075, -0.058],
      [0.128, 0.018],
      [0.135, 0.036],
      [0.114, 0.036],
      [0.068, -0.035],
      [0, -0.035],
    ],
    18,
    {
      color: "#96693e",
      bottomColor: "#704b28",
      materialType: MAT_ORGANIC,
      scale: [0.92, 1.0, 1.15],
      brushStrength: 0.95,
    }
  );
  // Warm mounded golden corn, barley & millet heap inside bowl!
  bFeed.addLathe(
    [
      [0, 0.0],
      [0.108, 0.014],
      [0.072, 0.042],
      [0.028, 0.055],
      [0, 0.058],
    ],
    16,
    {
      color: "#e0b34c",
      topColor: "#f2cb6b",
      materialType: MAT_ORGANIC,
      scale: [0.9, 1.0, 1.12],
      brushStrength: 1.0,
    }
  );
  const feedBowlMesh = bFeed.buildMesh("PropAlveolusFeedBowl", material, trackedGeos);
  feedBowlMesh.visible = false;

  // E. Contextual Wooden Bristle Curry-Brush / Peniculus ("groom_beast")
  const bBrush = new BoneGeometryBuilder(0.88);
  // Oval beechwood brush back + leather knuckle strap + dense stiff boar-bristle pad
  bBrush.addBlock(0.082, 0.024, 0.138, 0.009, {
    color: "#9c6d41",
    materialType: MAT_ORGANIC,
    pos: [0, -0.026, 0.045],
    rot: [0.32, 0, 0],
  });
  bBrush.addBlock(0.09, 0.014, 0.036, 0.005, {
    color: "#52331f",
    materialType: MAT_LEATHER,
    pos: [0, -0.008, 0.04],
    rot: [0.32, 0, 0],
  });
  bBrush.addBlock(0.074, 0.028, 0.126, 0.006, {
    color: "#cbb386",
    bottomColor: "#9c8256",
    materialType: MAT_ORGANIC,
    pos: [0, -0.046, 0.052],
    rot: [0.32, 0, 0],
    brushStrength: 1.0,
  });
  const curryBrushMesh = bBrush.buildMesh("PropCurryBrush", material, trackedGeos);
  curryBrushMesh.visible = false;

  return {
    propLMesh,
    propRMesh,
    vesselMesh,
    broomMesh,
    hoeMesh,
    sickleMesh,
    wheatBundleMesh,
    feedBowlMesh,
    curryBrushMesh,
  };
}

// ============================================================================
// 14-STATE BIOMECHANICAL ROBLOX R15 ANIMATION CLIP EVALUATORS
// ============================================================================
// Three.js Right-Handed Sign Reference (+Z forward, +Y up, +X character Left, -X character Right):
// - Hanging limbs (-Y): RotX < 0 swings FORWARD (+Z); RotX > 0 swings BACKWARD (-Z).
// - Knee (kneePivot): MUST ALWAYS BE >= 0 (+angle bends foot backward behind thigh).
// - Elbow (elbowPivot): MUST ALWAYS BE <= 0 (-angle bends hand forward/up toward chest).
// - Upright spine/head (+Y): RotX > 0 leans/looks FORWARD/DOWN; RotX < 0 arches BACK/UP.
function evaluateClipPose(
  state: CharacterAnimState,
  t: number,
  walkCycleRad: number,
  moveSpeed: number,
  heightScale: number,
  longStola: boolean,
  phase: number,
  out: Float32Array,
  attackProgress = 0.5,
  shieldRaised = false
): void {
  out.fill(0);
  const stolaFactor = longStola ? 0.76 : 1.0;

  switch (state) {
    case "idle": {
      const breath = Math.sin(t * Math.PI * 2 * 0.35 + phase);
      const sway = Math.sin(t * 0.85 + phase * 1.7);
      out[P_PELVIS_OX] = 0.015 * sway;
      out[P_PELVIS_RZ] = -0.03 * sway;
      out[P_WAIST_RZ] = 0.022 * sway;
      out[P_CHEST_RX] = -0.022 * breath;
      out[P_CHEST_RZ] = 0.012 * sway;

      out[P_HEAD_RX] = 0.015 * breath;
      out[P_HEAD_RY] = Math.sin(t * 0.52 + phase * 2.3) * 0.075;
      out[P_HEAD_RZ] = Math.cos(t * 0.68 + phase) * 0.03;

      out[P_SHL_RX] = 0.035 * Math.sin(t * 0.9 + phase);
      out[P_SHL_RZ] = 0.095 + 0.015 * breath;
      out[P_ELBL_RX] = -0.14 - 0.02 * breath;

      out[P_SHR_RX] = -0.035 * Math.sin(t * 0.9 + phase);
      out[P_SHR_RZ] = -0.095 - 0.015 * breath;
      out[P_ELBR_RX] = -0.14 - 0.02 * breath;

      out[P_HIPL_RZ] = 0.025;
      out[P_HIPR_RZ] = -0.025;
      out[P_KNEEL_RX] = Math.max(0, -sway) * 0.065;
      out[P_KNEER_RX] = Math.max(0, sway) * 0.065;
      out[P_HIPL_RX] = -out[P_KNEEL_RX] * 0.5;
      out[P_HIPR_RX] = -out[P_KNEER_RX] * 0.5;
      out[P_ANKLEL_RX] = -out[P_KNEEL_RX] * 0.5;
      out[P_ANKLER_RX] = -out[P_KNEER_RX] * 0.5;
      break;
    }

    case "walk": {
      const effSpeed = clamp(moveSpeed / Math.max(0.5, heightScale), 0.25, 2.3);
      const amp = clamp(effSpeed / 1.05, 0.32, 1.12);
      const legAmp = amp * stolaFactor;
      const s = Math.sin(walkCycleRad);
      const c = Math.cos(walkCycleRad);

      out[P_PELVIS_OY] = Math.abs(s) * 0.028 * amp;
      out[P_PELVIS_OX] = -0.018 * s * amp;
      out[P_PELVIS_RZ] = 0.038 * s * amp;
      out[P_PELVIS_RY] = -0.095 * s * amp;

      out[P_WAIST_RX] = 0.045 * amp;
      out[P_WAIST_RY] = 0.08 * s * amp;
      out[P_CHEST_RX] = 0.025 * amp;
      out[P_CHEST_RY] = 0.115 * s * amp;
      out[P_HEAD_RY] = -0.05 * s * amp;
      out[P_HEAD_RX] = -0.02 * Math.abs(s) * amp;

      out[P_HIPL_RX] = -0.58 * legAmp * s;
      out[P_HIPL_RZ] = 0.025;
      out[P_KNEEL_RX] = (Math.max(0, c) * 0.72 + Math.max(0, -s) * 0.16 + 0.04) * legAmp;
      out[P_ANKLEL_RX] = (-0.18 * s - Math.max(0, c) * 0.22) * legAmp;

      out[P_HIPR_RX] = 0.58 * legAmp * s;
      out[P_HIPR_RZ] = -0.025;
      out[P_KNEER_RX] = (Math.max(0, -c) * 0.72 + Math.max(0, s) * 0.16 + 0.04) * legAmp;
      out[P_ANKLER_RX] = (0.18 * s - Math.max(0, -c) * 0.22) * legAmp;

      out[P_SHL_RX] = 0.52 * amp * s;
      out[P_SHL_RZ] = 0.105;
      out[P_ELBL_RX] = -0.26 - Math.max(0, -s) * 0.28 * amp;

      out[P_SHR_RX] = -0.52 * amp * s;
      out[P_SHR_RZ] = -0.105;
      out[P_ELBR_RX] = -0.26 - Math.max(0, s) * 0.28 * amp;
      break;
    }

    case "carry_walk": {
      const effSpeed = clamp(moveSpeed / Math.max(0.5, heightScale), 0.25, 2.0);
      const amp = clamp(effSpeed / 1.05, 0.32, 0.95) * 0.84;
      const legAmp = amp * stolaFactor;
      const s = Math.sin(walkCycleRad);
      const c = Math.cos(walkCycleRad);

      out[P_PELVIS_OY] = Math.abs(s) * 0.02 * amp;
      out[P_PELVIS_OX] = -0.015 * s * amp;
      out[P_PELVIS_RZ] = 0.03 * s * amp;
      out[P_PELVIS_RY] = -0.065 * s * amp;

      out[P_WAIST_RX] = -0.035;
      out[P_WAIST_RY] = 0.035 * s * amp;
      out[P_CHEST_RX] = -0.03;
      out[P_CHEST_RY] = 0.035 * s * amp;
      out[P_HEAD_RX] = 0.085;

      out[P_HIPL_RX] = -0.5 * legAmp * s;
      out[P_HIPL_RZ] = 0.03;
      out[P_KNEEL_RX] = (Math.max(0, c) * 0.64 + Math.max(0, -s) * 0.14 + 0.05) * legAmp;
      out[P_ANKLEL_RX] = (-0.15 * s - Math.max(0, c) * 0.2) * legAmp;

      out[P_HIPR_RX] = 0.5 * legAmp * s;
      out[P_HIPR_RZ] = -0.03;
      out[P_KNEER_RX] = (Math.max(0, -c) * 0.64 + Math.max(0, s) * 0.14 + 0.05) * legAmp;
      out[P_ANKLER_RX] = (0.15 * s - Math.max(0, -c) * 0.2) * legAmp;

      const bob = Math.abs(s) * 0.035 * amp;
      out[P_SHL_RX] = -0.74 + bob;
      out[P_SHL_RY] = 0.16;
      out[P_SHL_RZ] = -0.26;
      out[P_ELBL_RX] = -0.68 - bob;

      out[P_SHR_RX] = -0.74 + bob;
      out[P_SHR_RY] = -0.16;
      out[P_SHR_RZ] = 0.26;
      out[P_ELBR_RX] = -0.68 - bob;
      break;
    }

    case "tend_vines": {
      const cutPhase = t * Math.PI * 2 * 1.4 + phase;
      const snip = Math.tanh(Math.sin(cutPhase) * 2.1);
      const reachLift = 0.5 + 0.5 * Math.sin(cutPhase);

      out[P_WAIST_RX] = -0.09 - reachLift * 0.03;
      out[P_CHEST_RX] = -0.15 - reachLift * 0.04;
      out[P_CHEST_RY] = snip * 0.08;
      out[P_HEAD_RX] = -0.35;
      out[P_HEAD_RY] = Math.sin(t * 1.05 + phase) * 0.14;

      out[P_SHL_RX] = -1.72 + Math.sin(t * 1.7 + phase) * 0.05;
      out[P_SHL_RZ] = 0.18;
      out[P_ELBL_RX] = -0.45;

      out[P_SHR_RX] = -1.75 + snip * 0.34;
      out[P_SHR_RZ] = -0.22 + snip * 0.12;
      out[P_ELBR_RX] = -0.62 + snip * 0.26;

      out[P_HIPL_RX] = -0.07;
      out[P_HIPL_RZ] = 0.065;
      out[P_KNEEL_RX] = 0.06 * (1 - reachLift);
      out[P_ANKLEL_RX] = 0.15 * reachLift;

      out[P_HIPR_RX] = 0.05;
      out[P_HIPR_RZ] = -0.065;
      out[P_KNEER_RX] = 0.06 * (1 - reachLift);
      out[P_ANKLER_RX] = 0.15 * reachLift;
      break;
    }

    case "hoe_soil": {
      // Rhythmic 0.85 Hz Roman field hoeing: waist/chest upswing -> crisp soil-striking chop (y ~ 0.02 m, z ~ +0.68 m)!
      const cyc = t * Math.PI * 2 * 0.85 + phase;
      const s = Math.sin(cyc);
      const c = Math.cos(cyc);
      const chop = smoothstep(-0.38, 0.82, s);
      const soilDraw = Math.max(0, -c) * chop * 0.12;

      out[P_PELVIS_OZ] = (chop - 0.5) * 0.025;
      out[P_WAIST_RX] = 0.28 + chop * 0.24; // Hinges 0.28 .. 0.52 rad into chop
      out[P_WAIST_RY] = -0.05 + chop * 0.09;
      out[P_CHEST_RX] = 0.12 + chop * 0.14;
      out[P_CHEST_RY] = -0.05 + chop * 0.09;

      out[P_HEAD_RX] = 0.22 + chop * 0.1;
      out[P_HEAD_RY] = 0.03 * (1 - chop);

      // Rear/upper grip (Left hand brought to chest centerline: x ~ +0.04m, y ~ 0.88m, z ~ 0.28m)
      out[P_SHL_RX] = THREE.MathUtils.lerp(-0.35, -0.62, chop);
      out[P_SHL_RY] = -0.58;
      out[P_SHL_RZ] = -0.48;
      out[P_ELBL_RX] = THREE.MathUtils.lerp(-0.98, -1.28, chop);

      // Front/lower grip (Right hand brought to centerline & driven down on chop: x ~ -0.04m, z ~ 0.48m)
      out[P_SHR_RX] = THREE.MathUtils.lerp(-1.22, -0.68 + soilDraw, chop);
      out[P_SHR_RY] = 0.36;
      out[P_SHR_RZ] = 0.48;
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-0.42, -0.1, chop);

      // Staggered braced agricultural stance + subtle knee drive
      out[P_HIPL_RX] = (-0.28 - chop * 0.14) * stolaFactor;
      out[P_HIPL_RZ] = 0.07;
      out[P_KNEEL_RX] = (0.38 + chop * 0.2) * stolaFactor;
      out[P_ANKLEL_RX] = (-0.1 - chop * 0.06) * stolaFactor;

      out[P_HIPR_RX] = (0.04 - chop * 0.1) * stolaFactor;
      out[P_HIPR_RZ] = -0.07;
      out[P_KNEER_RX] = (0.22 + chop * 0.16) * stolaFactor;
      out[P_ANKLER_RX] = -0.24 * stolaFactor;
      break;
    }

    case "harvest_reap": {
      // Authentic 0.95 Hz Roman sickle reaping: low braced stance, left hand gathers stalks, right sweeps sickle at shin/knee height!
      const cyc = t * Math.PI * 2 * 0.95 + phase;
      const sweep = Math.tanh(Math.sin(cyc) * 1.65);
      const gather = 0.5 + 0.5 * Math.cos(cyc);

      out[P_PELVIS_OX] = -sweep * 0.022;
      out[P_WAIST_RX] = 0.44 + gather * 0.035;
      out[P_WAIST_RY] = sweep * 0.16;
      out[P_CHEST_RX] = 0.24;
      out[P_CHEST_RY] = sweep * 0.22;

      out[P_HEAD_RX] = 0.18;
      out[P_HEAD_RY] = -sweep * 0.12;

      // Left arm reaches forward-down holding gathered wheat sheaf steady
      out[P_SHL_RX] = -0.78 - gather * 0.08;
      out[P_SHL_RY] = -0.18;
      out[P_SHL_RZ] = -0.24;
      out[P_ELBL_RX] = -0.34 - gather * 0.08;

      // Right arm sweeps curved toothed falx messoria horizontally at knee/shin height (y ~ 0.34..0.44m, z ~ +0.40m)!
      out[P_SHR_RX] = -0.56 + Math.abs(sweep) * 0.05;
      out[P_SHR_RY] = sweep * 0.44;
      out[P_SHR_RZ] = 0.14 + sweep * 0.36;
      out[P_ELBR_RX] = -0.18 - Math.max(0, sweep) * 0.16;

      // Low wide planted reaper stance
      out[P_HIPL_RX] = -0.52 * stolaFactor;
      out[P_HIPL_RZ] = 0.09;
      out[P_KNEEL_RX] = 0.86 * stolaFactor;
      out[P_ANKLEL_RX] = -0.34 * stolaFactor;

      out[P_HIPR_RX] = -0.44 * stolaFactor;
      out[P_HIPR_RZ] = -0.09;
      out[P_KNEER_RX] = 0.78 * stolaFactor;
      out[P_ANKLER_RX] = -0.34 * stolaFactor;
      break;
    }

    case "scatter_feed": {
      // Joyful 1.15 Hz poultry/pig feeding: left arm cradles alveolus grain bowl; right sweeps warm arcs!
      const cyc = t * Math.PI * 2 * 1.15 + phase;
      const s = Math.sin(cyc);
      const c = Math.cos(cyc);
      const cast = 0.5 + 0.5 * s;

      out[P_PELVIS_OX] = -0.02 * s;
      out[P_WAIST_RX] = 0.08 + cast * 0.05;
      out[P_WAIST_RY] = -0.12 * s;
      out[P_CHEST_RX] = 0.06;
      out[P_CHEST_RY] = -0.18 * s;

      // Cheerful downward head nods watching hens/ducks/piglets peck
      out[P_HEAD_RX] = 0.28 + Math.sin(cyc * 2.0) * 0.065;
      out[P_HEAD_RY] = -0.22 * s;
      out[P_HEAD_RZ] = 0.05 * c;

      // Left arm cradles wooden alveolus grain scoop bowl at left hip
      out[P_SHL_RX] = -0.62;
      out[P_SHL_RY] = 0.16;
      out[P_SHL_RZ] = -0.18;
      out[P_ELBL_RX] = -0.86;

      // Right hand dips into bowl (rx = -0.65, ry = +0.28) -> broadcasts outward (rx = -0.95, ry = -0.32)
      out[P_SHR_RX] = THREE.MathUtils.lerp(-0.65, -0.95, cast);
      out[P_SHR_RY] = THREE.MathUtils.lerp(0.28, -0.32, cast);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(0.28, -0.24, cast);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-0.94, -0.28, cast) - Math.max(0, c) * 0.08;

      const kneeSoft = 0.08 + cast * 0.05;
      out[P_HIPL_RX] = -kneeSoft * 0.5;
      out[P_HIPL_RZ] = 0.04;
      out[P_KNEEL_RX] = kneeSoft;
      out[P_ANKLEL_RX] = -kneeSoft * 0.5;

      out[P_HIPR_RX] = -kneeSoft * 0.5;
      out[P_HIPR_RZ] = -0.04;
      out[P_KNEER_RX] = kneeSoft;
      out[P_ANKLER_RX] = -kneeSoft * 0.5;
      break;
    }

    case "groom_beast": {
      // Warm 1.1 Hz animal husbandry: gentle lean, left hand steadies beast, right circular curry-brushing!
      const cyc = t * Math.PI * 2 * 1.1 + phase;
      const s = Math.sin(cyc);
      const c = Math.cos(cyc);

      out[P_PELVIS_OX] = 0.015 * c;
      out[P_WAIST_RX] = 0.22 + 0.025 * s;
      out[P_CHEST_RX] = 0.12 + 0.02 * s;
      out[P_CHEST_RY] = 0.09 * c;

      // Affectionate nods watching the ox/horse/sheep
      out[P_HEAD_RX] = 0.12 + Math.sin(t * 2.8 + phase) * 0.065;
      out[P_HEAD_RY] = 0.08 * c;
      out[P_HEAD_RZ] = 0.06 * Math.sin(t * 1.4 + phase);

      // Left hand pats/steadies animal's shoulder
      out[P_SHL_RX] = -0.88 + 0.04 * Math.sin(t * 2.2 + phase);
      out[P_SHL_RY] = -0.12;
      out[P_SHL_RZ] = -0.08;
      out[P_ELBL_RX] = -0.42;

      // Right hand makes smooth circular curry-brush strokes (rx = -0.75..-1.05, ry = +/-0.22)
      out[P_SHR_RX] = -0.9 + 0.15 * s;
      out[P_SHR_RY] = 0.22 * c;
      out[P_SHR_RZ] = -0.06 + 0.16 * c;
      out[P_ELBR_RX] = -0.54 - 0.18 * (0.5 + 0.5 * s);

      out[P_HIPL_RX] = -0.14 * stolaFactor;
      out[P_HIPL_RZ] = 0.05;
      out[P_KNEEL_RX] = 0.24 * stolaFactor;
      out[P_ANKLEL_RX] = -0.1 * stolaFactor;

      out[P_HIPR_RX] = -0.1 * stolaFactor;
      out[P_HIPR_RZ] = -0.05;
      out[P_KNEER_RX] = 0.2 * stolaFactor;
      out[P_ANKLER_RX] = -0.1 * stolaFactor;
      break;
    }

    case "draw_water": {
      const u = (((t + phase * 0.7) % 5.2) + 5.2) % 5.2 / 5.2;
      const pourBlend = smoothstep(0.68, 0.79, u) * (1.0 - smoothstep(0.92, 1.0, u));
      const haul = t * Math.PI * 2 * 1.25 + phase;
      const sh = Math.sin(haul);

      out[P_HIPL_RX] = -0.24 * (1 - pourBlend * 0.55);
      out[P_HIPL_RZ] = 0.06;
      out[P_KNEEL_RX] = 0.38 * (1 - pourBlend * 0.55);
      out[P_ANKLEL_RX] = -0.14 * (1 - pourBlend * 0.55);

      out[P_HIPR_RX] = -0.2 * (1 - pourBlend * 0.55);
      out[P_HIPR_RZ] = -0.06;
      out[P_KNEER_RX] = 0.34 * (1 - pourBlend * 0.55);
      out[P_ANKLER_RX] = -0.14 * (1 - pourBlend * 0.55);

      const haulWaistX = 0.23 + Math.cos(haul * 2) * 0.035;
      const haulChestX = 0.2 + Math.cos(haul * 2) * 0.035;
      out[P_WAIST_RX] = THREE.MathUtils.lerp(haulWaistX, 0.07, pourBlend);
      out[P_CHEST_RX] = THREE.MathUtils.lerp(haulChestX, 0.05, pourBlend);
      out[P_CHEST_RY] = THREE.MathUtils.lerp(sh * 0.16, -0.14, pourBlend);
      out[P_CHEST_RZ] = THREE.MathUtils.lerp(0, 0.12, pourBlend);
      out[P_HEAD_RX] = THREE.MathUtils.lerp(0.28, 0.18, pourBlend);

      out[P_SHL_RX] = THREE.MathUtils.lerp(-1.05 + sh * 0.42, -0.88, pourBlend);
      out[P_SHL_RZ] = THREE.MathUtils.lerp(-0.14, -0.24, pourBlend);
      out[P_ELBL_RX] = THREE.MathUtils.lerp(
        -0.52 - Math.max(0, -sh) * 0.54,
        -0.78,
        pourBlend
      );

      out[P_SHR_RX] = THREE.MathUtils.lerp(-1.05 - sh * 0.42, -1.02, pourBlend);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(0.14, 0.28, pourBlend);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(
        -0.52 - Math.max(0, sh) * 0.54,
        -0.96,
        pourBlend
      );
      break;
    }

    case "inspect_tablet": {
      const cycleU = (((t + phase) % 4.8) + 4.8) % 4.8 / 4.8;
      const glanceUp = smoothstep(0.72, 0.8, cycleU) * (1.0 - smoothstep(0.93, 1.0, cycleU));
      const scribbleGate = 1.0 - glanceUp;
      const scribA = Math.sin(t * Math.PI * 2 * 3.5 + phase) * scribbleGate;
      const scribB = Math.cos(t * Math.PI * 2 * 2.7 + phase) * scribbleGate;

      const sway = Math.sin(t * 0.8 + phase);
      out[P_PELVIS_OX] = 0.012 * sway;
      out[P_WAIST_RX] = 0.04 * (1 - glanceUp);
      out[P_CHEST_RX] = 0.05 * (1 - glanceUp);
      out[P_CHEST_RY] = -0.06;

      const nod = Math.sin(t * 8.5 + phase) * 0.08 * glanceUp;
      out[P_HEAD_RX] = THREE.MathUtils.lerp(0.28, -0.03 + nod, glanceUp);
      out[P_HEAD_RY] = THREE.MathUtils.lerp(0.1 + scribB * 0.03, -0.08, glanceUp);
      out[P_HEAD_RZ] = 0.05 * scribbleGate;

      out[P_SHL_RX] = -0.85;
      out[P_SHL_RY] = 0.14;
      out[P_SHL_RZ] = -0.22;
      out[P_ELBL_RX] = -0.95;

      out[P_SHR_RX] = -0.8 + scribA * 0.048 - glanceUp * 0.12;
      out[P_SHR_RY] = -0.18;
      out[P_SHR_RZ] = 0.32 + scribB * 0.052;
      out[P_ELBR_RX] = -1.06 + scribA * 0.085;

      out[P_HIPL_RZ] = 0.03;
      out[P_HIPR_RZ] = -0.03;
      out[P_KNEER_RX] = 0.06;
      out[P_HIPR_RX] = -0.03;
      out[P_ANKLER_RX] = -0.03;
      break;
    }

    case "sweep": {
      // Rhythmic 1.1 Hz cobblestone sweeping: Left hand grips upper broomstick near chest; Right sweeps lower shaft ahead!
      const sw = Math.sin(t * Math.PI * 2 * 1.1 + phase);
      const lift = Math.max(0, Math.cos(t * Math.PI * 2 * 1.1 + phase)) * 0.04;

      out[P_PELVIS_OX] = sw * 0.022;
      out[P_PELVIS_RY] = sw * 0.08;
      out[P_WAIST_RX] = 0.22;
      out[P_WAIST_RY] = sw * 0.18;
      out[P_CHEST_RX] = 0.14;
      out[P_CHEST_RY] = sw * 0.22;
      out[P_CHEST_RZ] = -sw * 0.05;

      out[P_HEAD_RX] = 0.26;
      out[P_HEAD_RY] = sw * 0.16;

      // Upper grip (Left hand tucked near chest centerline: y ~ 0.94m, z ~ 0.26m)
      out[P_SHL_RX] = -0.52;
      out[P_SHL_RY] = -0.58 + sw * 0.08;
      out[P_SHL_RZ] = -0.26;
      out[P_ELBL_RX] = -1.34;

      // Lower grip (Right hand extended forward & down: y ~ 0.62m, z ~ 0.46m -> twig brush kisses y ~ 0.02m at z ~ +0.72m!)
      out[P_SHR_RX] = -0.84 - lift;
      out[P_SHR_RY] = 0.28 + sw * 0.22;
      out[P_SHR_RZ] = 0.28 - sw * 0.22;
      out[P_ELBR_RX] = -0.14;

      out[P_HIPL_RX] = -0.16;
      out[P_HIPL_RZ] = 0.085;
      out[P_KNEEL_RX] = 0.28;
      out[P_ANKLEL_RX] = -0.12;

      out[P_HIPR_RX] = -0.16;
      out[P_HIPR_RZ] = -0.085;
      out[P_KNEER_RX] = 0.28;
      out[P_ANKLER_RX] = -0.12;
      break;
    }

    case "chat": {
      const sway = Math.sin(t * 1.1 + phase);
      const gR = 0.5 + 0.5 * Math.sin(t * 2.05 + phase);
      const gL = 0.5 + 0.5 * Math.sin(t * 1.45 + phase + 2.2);

      out[P_PELVIS_OX] = 0.022 * sway;
      out[P_PELVIS_RZ] = -0.04 * sway;
      out[P_WAIST_RZ] = 0.032 * sway;
      out[P_WAIST_RY] = Math.sin(t * 0.95 + phase) * 0.06;
      out[P_CHEST_RX] = Math.sin(t * 1.9 + phase) * 0.038;
      out[P_CHEST_RY] = Math.cos(t * 1.25 + phase) * 0.07;

      out[P_HEAD_RX] = Math.sin(t * 3.4 + phase) * 0.08 + 0.02;
      out[P_HEAD_RZ] = Math.sin(t * 1.55 + phase * 1.3) * 0.075;

      out[P_SHL_RX] = -0.42 - gL * 0.34;
      out[P_SHL_RY] = -0.16;
      out[P_SHL_RZ] = 0.04 + gL * 0.04;
      out[P_ELBL_RX] = -0.76 - gL * 0.38;

      out[P_SHR_RX] = -0.46 - gR * 0.38;
      out[P_SHR_RY] = 0.16;
      out[P_SHR_RZ] = -0.04 - gR * 0.04;
      out[P_ELBR_RX] = -0.8 - gR * 0.42;

      out[P_HIPL_RZ] = 0.035;
      out[P_HIPR_RZ] = -0.035;
      out[P_KNEEL_RX] = Math.max(0, -sway) * 0.09;
      out[P_KNEER_RX] = Math.max(0, sway) * 0.09;
      out[P_HIPL_RX] = -out[P_KNEEL_RX] * 0.5;
      out[P_HIPR_RX] = -out[P_KNEER_RX] * 0.5;
      out[P_ANKLEL_RX] = -out[P_KNEEL_RX] * 0.5;
      out[P_ANKLER_RX] = -out[P_KNEER_RX] * 0.5;
      break;
    }

    case "wave": {
      const wWave = Math.sin(t * Math.PI * 2 * 2.8 + phase);
      const bounce = Math.abs(Math.sin(t * Math.PI * 2 * 1.4 + phase));

      out[P_PELVIS_OX] = 0.015 * wWave;
      out[P_CHEST_RX] = -0.075;
      out[P_CHEST_RZ] = 0.075;
      out[P_HEAD_RX] = -0.055;
      out[P_HEAD_RZ] = -0.11 + wWave * 0.045;

      out[P_SHL_RX] = 0.08;
      out[P_SHL_RZ] = 0.16;
      out[P_ELBL_RX] = -0.32;

      out[P_SHR_RX] = -2.55;
      out[P_SHR_RZ] = -0.35 + wWave * 0.38;
      out[P_ELBR_RX] = -0.22 - Math.max(0, wWave) * 0.22;

      const dip = (1 - bounce) * 0.1;
      out[P_HIPL_RX] = -dip * 0.5;
      out[P_HIPL_RZ] = 0.035;
      out[P_KNEEL_RX] = dip;
      out[P_ANKLEL_RX] = -dip * 0.5;

      out[P_HIPR_RX] = -dip * 0.5;
      out[P_HIPR_RZ] = -0.035;
      out[P_KNEER_RX] = dip;
      out[P_ANKLER_RX] = -dip * 0.5;
      break;
    }

    case "crouch_admire": {
      const coax = Math.sin(t * Math.PI * 2 * 1.8 + phase);
      const breath = Math.sin(t * 1.6 + phase);

      out[P_HIPL_RX] = -0.82;
      out[P_HIPL_RZ] = 0.095;
      out[P_KNEEL_RX] = 1.42;
      out[P_ANKLEL_RX] = -0.6;

      out[P_HIPR_RX] = -0.78;
      out[P_HIPR_RZ] = -0.095;
      out[P_KNEER_RX] = 1.38;
      out[P_ANKLER_RX] = -0.6;

      out[P_WAIST_RX] = 0.24 + breath * 0.02;
      out[P_CHEST_RX] = 0.18 + breath * 0.02;
      out[P_HEAD_RX] = 0.22;
      out[P_HEAD_RZ] = Math.sin(t * 1.35 + phase) * 0.085;

      out[P_SHL_RX] = -0.68;
      out[P_SHL_RZ] = -0.12;
      out[P_ELBL_RX] = -0.62;

      out[P_SHR_RX] = -1.04 + coax * 0.095;
      out[P_SHR_RZ] = 0.09 + coax * 0.06;
      out[P_ELBR_RX] = -0.34 + coax * 0.14;
      break;
    }

    case "sit_rest": {
      // Relaxed seated posture on stone exedra, bench, or curb — thighs forward, knees cleanly bent >= 0
      const breath = Math.sin(t * 1.35 + phase);
      const scan = Math.sin(t * 0.48 + phase * 1.7);

      out[P_HIPL_RX] = -1.28 * stolaFactor;
      out[P_HIPL_RZ] = 0.075;
      out[P_KNEEL_RX] = 1.34 * stolaFactor;
      out[P_ANKLEL_RX] = -0.06 * stolaFactor;

      out[P_HIPR_RX] = -1.24 * stolaFactor;
      out[P_HIPR_RZ] = -0.075;
      out[P_KNEER_RX] = 1.30 * stolaFactor;
      out[P_ANKLER_RX] = -0.06 * stolaFactor;

      out[P_WAIST_RX] = 0.08 + breath * 0.015;
      out[P_CHEST_RX] = 0.06 + breath * 0.018;
      out[P_CHEST_RY] = scan * 0.08;
      out[P_HEAD_RY] = scan * 0.22;
      out[P_HEAD_RX] = 0.04;

      // Forearms resting loosely across thighs/knees
      out[P_SHL_RX] = -0.58 + breath * 0.02;
      out[P_SHL_RZ] = 0.08;
      out[P_ELBL_RX] = -0.78;

      out[P_SHR_RX] = -0.54 + breath * 0.02;
      out[P_SHR_RZ] = -0.08;
      out[P_ELBR_RX] = -0.74;
      break;
    }

    case "eat_drink": {
      // Natural standing or perched dining cycle: right hand brings bread/cup to mouth & lowers gently
      const cycle = Math.sin(t * 1.15 + phase);
      const sip = smoothstep(0.15, 0.85, (cycle + 1) * 0.5);
      const sway = Math.sin(t * 0.62 + phase);

      out[P_PELVIS_OX] = sway * 0.012;
      out[P_WAIST_RX] = 0.04 + sip * 0.04;
      out[P_CHEST_RX] = 0.03 + sip * 0.03;
      out[P_HEAD_RX] = 0.06 + sip * 0.14;
      out[P_HEAD_RY] = sway * 0.12;

      // Left arm cradles plate/loaf or rests casually near waist
      out[P_SHL_RX] = -0.52;
      out[P_SHL_RY] = -0.18;
      out[P_SHL_RZ] = 0.08;
      out[P_ELBL_RX] = -0.92;

      // Right arm smoothly raises food/wine cup toward mouth then relaxes
      out[P_SHR_RX] = THREE.MathUtils.lerp(-0.46, -1.16, sip);
      out[P_SHR_RY] = THREE.MathUtils.lerp(0.12, 0.34, sip);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(-0.10, 0.06, sip);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-0.74, -1.52, sip);

      out[P_HIPL_RZ] = 0.045;
      out[P_HIPR_RZ] = -0.045;
      out[P_KNEEL_RX] = 0.08;
      out[P_KNEER_RX] = 0.06;
      out[P_HIPL_RX] = -0.04;
      out[P_HIPR_RX] = -0.03;
      out[P_ANKLEL_RX] = -0.04;
      out[P_ANKLER_RX] = -0.03;
      break;
    }

    case "sleep_recline": {
      // Drowsy midday bench doze / deep sleeping rest with slow rhythmic breathing & nodded head
      const breath = Math.sin(t * 0.78 + phase);
      const nod = Math.sin(t * 0.39 + phase * 1.3);

      out[P_HIPL_RX] = -1.26 * stolaFactor;
      out[P_HIPL_RZ] = 0.06;
      out[P_KNEEL_RX] = 1.32 * stolaFactor;
      out[P_ANKLEL_RX] = -0.06 * stolaFactor;

      out[P_HIPR_RX] = -1.22 * stolaFactor;
      out[P_HIPR_RZ] = -0.06;
      out[P_KNEER_RX] = 1.28 * stolaFactor;
      out[P_ANKLER_RX] = -0.06 * stolaFactor;

      out[P_WAIST_RX] = 0.22 + breath * 0.025;
      out[P_CHEST_RX] = 0.16 + breath * 0.03;
      out[P_HEAD_RX] = 0.34 + Math.max(0, nod) * 0.09;
      out[P_HEAD_RZ] = 0.12 + nod * 0.04;

      // Arms folded softly across lap/belly
      out[P_SHL_RX] = -0.62;
      out[P_SHL_RY] = -0.26;
      out[P_SHL_RZ] = -0.08;
      out[P_ELBL_RX] = -1.04;

      out[P_SHR_RX] = -0.60;
      out[P_SHR_RY] = 0.26;
      out[P_SHR_RZ] = 0.08;
      out[P_ELBR_RX] = -1.02;
      break;
    }

    case "pray_offering": {
      // Classical Roman orans / quiet devotion gesture before a compitum shrine or sanctuary altar
      const breath = Math.sin(t * 1.1 + phase);
      out[P_WAIST_RX] = -0.03 + breath * 0.015;
      out[P_CHEST_RX] = -0.05 + breath * 0.02;
      out[P_HEAD_RX] = -0.14 + breath * 0.02;

      out[P_SHL_RX] = -0.94 + breath * 0.03;
      out[P_SHL_RY] = 0.22;
      out[P_SHL_RZ] = 0.24;
      out[P_ELBL_RX] = -0.66;

      out[P_SHR_RX] = -0.94 + breath * 0.03;
      out[P_SHR_RY] = -0.22;
      out[P_SHR_RZ] = -0.24;
      out[P_ELBR_RX] = -0.66;

      out[P_HIPL_RZ] = 0.03;
      out[P_HIPR_RZ] = -0.03;
      break;
    }

    case "loiter_gaze": {
      // Unhurried dallying, people-watching, or admiring a monument / shopfront with natural weight shift
      const sway = Math.sin(t * 0.54 + phase);
      const glance = Math.sin(t * 0.38 + phase * 1.9);

      out[P_PELVIS_OX] = sway * 0.026;
      out[P_PELVIS_RZ] = -sway * 0.03;
      out[P_WAIST_RY] = glance * 0.09;
      out[P_CHEST_RY] = glance * 0.16;
      out[P_HEAD_RY] = glance * 0.34;
      out[P_HEAD_RX] = Math.sin(t * 0.29 + phase) * 0.07;

      // Left arm tucked casually behind back/waist; right arm lightly bent near chin/chest
      out[P_SHL_RX] = 0.16;
      out[P_SHL_RZ] = 0.12;
      out[P_ELBL_RX] = -0.58;

      out[P_SHR_RX] = -0.34 + sway * 0.04;
      out[P_SHR_RY] = 0.18;
      out[P_SHR_RZ] = -0.08;
      out[P_ELBR_RX] = -0.92;

      out[P_HIPL_RZ] = 0.045;
      out[P_HIPR_RZ] = -0.045;
      out[P_KNEEL_RX] = Math.max(0, -sway) * 0.12;
      out[P_KNEER_RX] = Math.max(0, sway) * 0.12;
      out[P_HIPL_RX] = -out[P_KNEEL_RX] * 0.5;
      out[P_HIPR_RX] = -out[P_KNEER_RX] * 0.5;
      out[P_ANKLEL_RX] = -out[P_KNEEL_RX] * 0.5;
      out[P_ANKLER_RX] = -out[P_KNEER_RX] * 0.5;
      break;
    }

    case "cheer_react": {
      // Expressive crowd applause / Forum cheer / joyful game reaction
      const pulse = Math.sin(t * Math.PI * 2 * 1.9 + phase);
      const bounce = Math.abs(Math.sin(t * Math.PI * 2 * 0.95 + phase));

      out[P_CHEST_RX] = -0.08;
      out[P_HEAD_RX] = -0.10;
      out[P_HEAD_RY] = pulse * 0.09;

      out[P_SHL_RX] = -2.25 + pulse * 0.18;
      out[P_SHL_RZ] = 0.24;
      out[P_ELBL_RX] = -0.38 - Math.max(0, pulse) * 0.16;

      out[P_SHR_RX] = -2.42 - pulse * 0.18;
      out[P_SHR_RZ] = -0.26;
      out[P_ELBR_RX] = -0.32 - Math.max(0, -pulse) * 0.16;

      const dip = (1 - bounce) * 0.14;
      out[P_HIPL_RX] = -dip * 0.5;
      out[P_HIPL_RZ] = 0.05;
      out[P_KNEEL_RX] = dip;
      out[P_ANKLEL_RX] = -dip * 0.5;

      out[P_HIPR_RX] = -dip * 0.5;
      out[P_HIPR_RZ] = -0.05;
      out[P_KNEER_RX] = dip;
      out[P_ANKLER_RX] = -dip * 0.5;
      break;
    }

    case "combat_idle": {
      const breath = Math.sin(t * Math.PI * 2 * 0.65 + phase);
      const bob = Math.sin(t * 2.4 + phase);

      out[P_PELVIS_OY] = -0.025 + breath * 0.008;
      out[P_PELVIS_RY] = -0.22;
      out[P_WAIST_RX] = 0.11 + breath * 0.015;
      out[P_WAIST_RY] = 0.12;
      out[P_CHEST_RX] = 0.08 + breath * 0.015;
      out[P_CHEST_RY] = 0.14;
      out[P_HEAD_RY] = -0.06;
      out[P_HEAD_RX] = -0.04;

      // Left arm (shield / off-hand guard across front)
      out[P_SHL_RX] = shieldRaised ? -1.18 : -0.78 + bob * 0.035;
      out[P_SHL_RY] = shieldRaised ? -0.92 : -0.58;
      out[P_SHL_RZ] = shieldRaised ? -0.18 : 0.12;
      out[P_ELBL_RX] = shieldRaised ? -0.72 : -0.78;

      // Right arm (weapon poised forward & clearly out to the right of the torso!)
      out[P_SHR_RX] = -0.58 + bob * 0.045;
      out[P_SHR_RY] = -0.26;
      out[P_SHR_RZ] = -0.28;
      out[P_ELBR_RX] = -0.58 - bob * 0.03;

      // Athletic Roman fighting stance: left foot slightly forward, knees springy
      out[P_HIPL_RX] = -0.26 * stolaFactor;
      out[P_HIPL_RZ] = 0.095;
      out[P_KNEEL_RX] = 0.34 * stolaFactor;
      out[P_ANKLEL_RX] = -0.08 * stolaFactor;

      out[P_HIPR_RX] = 0.14 * stolaFactor;
      out[P_HIPR_RZ] = -0.1;
      out[P_KNEER_RX] = 0.24 * stolaFactor;
      out[P_ANKLER_RX] = -0.22 * stolaFactor;
      break;
    }

    case "combat_walk": {
      const effSpeed = clamp(moveSpeed / Math.max(0.5, heightScale), 0.35, 2.4);
      const amp = clamp(effSpeed / 1.0, 0.38, 1.15);
      const legAmp = amp * stolaFactor;
      const s = Math.sin(walkCycleRad);
      const c = Math.cos(walkCycleRad);

      out[P_PELVIS_OY] = Math.abs(s) * 0.025 * amp - 0.015;
      out[P_PELVIS_OX] = -0.018 * s * amp;
      out[P_PELVIS_RZ] = 0.036 * s * amp;
      out[P_PELVIS_RY] = -0.12 - 0.08 * s * amp;

      out[P_WAIST_RX] = 0.11 * amp;
      out[P_WAIST_RY] = 0.1 + 0.06 * s * amp;
      out[P_CHEST_RX] = 0.06 * amp;
      out[P_CHEST_RY] = 0.08 + 0.07 * s * amp;
      out[P_HEAD_RY] = -0.05;

      out[P_HIPL_RX] = -0.62 * legAmp * s;
      out[P_HIPL_RZ] = 0.045;
      out[P_KNEEL_RX] = (Math.max(0, c) * 0.78 + Math.max(0, -s) * 0.18 + 0.1) * legAmp;
      out[P_ANKLEL_RX] = (-0.18 * s - Math.max(0, c) * 0.22) * legAmp;

      out[P_HIPR_RX] = 0.62 * legAmp * s;
      out[P_HIPR_RZ] = -0.045;
      out[P_KNEER_RX] = (Math.max(0, -c) * 0.78 + Math.max(0, s) * 0.18 + 0.1) * legAmp;
      out[P_ANKLER_RX] = (0.18 * s - Math.max(0, -c) * 0.22) * legAmp;

      // Shield held ready (or raised tightly across torso when blocking on the move!)
      out[P_SHL_RX] = shieldRaised ? -1.16 : -0.74 + 0.14 * amp * s;
      out[P_SHL_RY] = shieldRaised ? -0.92 : -0.52;
      out[P_SHL_RZ] = shieldRaised ? -0.16 : 0.12;
      out[P_ELBL_RX] = shieldRaised ? -0.74 : -0.78;

      // Weapon arm carried ready with subtle combat sprint cadence
      out[P_SHR_RX] = -0.68 - 0.16 * amp * s;
      out[P_SHR_RY] = -0.16;
      out[P_SHR_RZ] = -0.18;
      out[P_ELBR_RX] = -0.66 - Math.max(0, s) * 0.12 * amp;
      break;
    }

    case "combat_slash_1": {
      // Crisp right-to-left diagonal slash driven cleanly by attackProgress [0..1]
      const u = clamp(attackProgress, 0, 1);
      const wind = smoothstep(0.0, 0.24, u);
      const swing = smoothstep(0.22, 0.56, u);
      const recover = smoothstep(0.68, 1.0, u);
      const strike = swing * (1.0 - recover * 0.72);

      out[P_PELVIS_OZ] = strike * 0.055;
      out[P_PELVIS_RY] = THREE.MathUtils.lerp(-0.42 * wind, 0.48, strike);
      out[P_WAIST_RX] = 0.14 + strike * 0.12;
      out[P_WAIST_RY] = THREE.MathUtils.lerp(-0.34 * wind, 0.42, strike);
      out[P_CHEST_RX] = 0.08 + strike * 0.08;
      out[P_CHEST_RY] = THREE.MathUtils.lerp(-0.42 * wind, 0.52, strike);
      out[P_HEAD_RY] = -out[P_CHEST_RY] * 0.52;

      // Right weapon arm: cock high-right -> whip diagonally across front without clipping left shield!
      out[P_SHR_RX] = THREE.MathUtils.lerp(-1.92 * wind - 0.55 * (1 - wind), -0.46, strike);
      out[P_SHR_RY] = THREE.MathUtils.lerp(-0.62 * wind, 0.56, strike);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(-0.64 * wind, 0.28, strike);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-0.82, -0.18, strike);

      // Left shield braces & pulls clearly left to open a clean slash corridor
      out[P_SHL_RX] = -0.78;
      out[P_SHL_RY] = THREE.MathUtils.lerp(-0.56, -0.14, strike);
      out[P_SHL_RZ] = THREE.MathUtils.lerp(0.16, 0.34, strike);
      out[P_ELBL_RX] = -0.78;

      out[P_HIPL_RX] = (-0.34 - strike * 0.12) * stolaFactor;
      out[P_HIPL_RZ] = 0.1;
      out[P_KNEEL_RX] = (0.44 + strike * 0.12) * stolaFactor;
      out[P_ANKLEL_RX] = -0.1 * stolaFactor;

      out[P_HIPR_RX] = (0.18 + strike * 0.14) * stolaFactor;
      out[P_HIPR_RZ] = -0.1;
      out[P_KNEER_RX] = 0.22 * stolaFactor;
      out[P_ANKLER_RX] = -0.26 * stolaFactor;
      break;
    }

    case "combat_slash_2": {
      // Reverse left-to-right backhand cross-slash (combo second hit!)
      const u = clamp(attackProgress, 0, 1);
      const wind = smoothstep(0.0, 0.24, u);
      const swing = smoothstep(0.22, 0.58, u);
      const recover = smoothstep(0.7, 1.0, u);
      const strike = swing * (1.0 - recover * 0.72);

      out[P_PELVIS_OZ] = strike * 0.05;
      out[P_PELVIS_RY] = THREE.MathUtils.lerp(0.42 * wind, -0.46, strike);
      out[P_WAIST_RX] = 0.14 + strike * 0.1;
      out[P_WAIST_RY] = THREE.MathUtils.lerp(0.36 * wind, -0.38, strike);
      out[P_CHEST_RY] = THREE.MathUtils.lerp(0.45 * wind, -0.46, strike);
      out[P_HEAD_RY] = -out[P_CHEST_RY] * 0.52;

      out[P_SHR_RX] = THREE.MathUtils.lerp(-0.95, -1.18, strike);
      out[P_SHR_RY] = THREE.MathUtils.lerp(0.88 * wind, -0.78, strike);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(0.55 * wind, -0.68, strike);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-0.98, -0.2, strike);

      out[P_SHL_RX] = -0.88;
      out[P_SHL_RY] = -0.58;
      out[P_SHL_RZ] = 0.14;
      out[P_ELBL_RX] = -0.76;

      out[P_HIPL_RX] = -0.28 * stolaFactor;
      out[P_HIPL_RZ] = 0.09;
      out[P_KNEEL_RX] = 0.36 * stolaFactor;
      out[P_ANKLEL_RX] = -0.08 * stolaFactor;

      out[P_HIPR_RX] = -0.18 * stolaFactor;
      out[P_HIPR_RZ] = -0.1;
      out[P_KNEER_RX] = 0.32 * stolaFactor;
      out[P_ANKLER_RX] = -0.14 * stolaFactor;
      break;
    }

    case "combat_thrust": {
      // Explosive Roman gladius / hasta / trident lunge jab straight ahead!
      const u = clamp(attackProgress, 0, 1);
      const coil = smoothstep(0.0, 0.22, u);
      const jab = smoothstep(0.2, 0.48, u) * (1.0 - smoothstep(0.62, 1.0, u));

      out[P_PELVIS_OZ] = -0.03 * coil + 0.11 * jab;
      out[P_PELVIS_RY] = -0.32 + jab * 0.56;
      out[P_WAIST_RX] = 0.12 + jab * 0.2;
      out[P_WAIST_RY] = -0.18 + jab * 0.46;
      out[P_CHEST_RX] = 0.08 + jab * 0.14;
      out[P_CHEST_RY] = -0.22 + jab * 0.54;
      out[P_HEAD_RY] = -out[P_CHEST_RY] * 0.5;

      // Right hand draws back to hip/rib then drives blade/spear straight forward!
      out[P_SHR_RX] = THREE.MathUtils.lerp(-0.22 * coil - 0.65 * (1 - coil), -1.36, jab);
      out[P_SHR_RY] = THREE.MathUtils.lerp(-0.18, 0.12, jab);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(-0.22, 0.08, jab);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-1.28, -0.08, jab);

      // Left shield locks tightly in guard during the Roman thrust
      out[P_SHL_RX] = -1.04;
      out[P_SHL_RY] = -0.82;
      out[P_SHL_RZ] = -0.1;
      out[P_ELBL_RX] = -0.78;

      out[P_HIPL_RX] = (-0.34 - jab * 0.24) * stolaFactor;
      out[P_HIPL_RZ] = 0.09;
      out[P_KNEEL_RX] = (0.42 + jab * 0.28) * stolaFactor;
      out[P_ANKLEL_RX] = (-0.08 - jab * 0.06) * stolaFactor;

      out[P_HIPR_RX] = (0.18 + jab * 0.26) * stolaFactor;
      out[P_HIPR_RZ] = -0.09;
      out[P_KNEER_RX] = 0.22 * stolaFactor;
      out[P_ANKLER_RX] = (-0.28 - jab * 0.12) * stolaFactor;
      break;
    }

    case "combat_heavy": {
      // Overhead critting cleave / Dolabra smash / Pilum hurl windup & smash!
      const u = clamp(attackProgress, 0, 1);
      const lift = smoothstep(0.0, 0.34, u);
      const slam = smoothstep(0.32, 0.6, u);
      const recover = smoothstep(0.75, 1.0, u);
      const impact = slam * (1.0 - recover * 0.65);

      out[P_PELVIS_OZ] = impact * 0.08;
      out[P_WAIST_RX] = THREE.MathUtils.lerp(-0.14 * lift, 0.36, impact);
      out[P_CHEST_RX] = THREE.MathUtils.lerp(-0.18 * lift, 0.26, impact);
      out[P_CHEST_RY] = THREE.MathUtils.lerp(-0.28 * lift, 0.36, impact);
      out[P_HEAD_RX] = THREE.MathUtils.lerp(-0.1 * lift, 0.12, impact);

      out[P_SHR_RX] = THREE.MathUtils.lerp(-2.65 * lift - 0.7 * (1 - lift), -0.32, impact);
      out[P_SHR_RY] = THREE.MathUtils.lerp(-0.22, 0.28, impact);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(-0.24 * lift, 0.16, impact);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-0.62, -0.14, impact);

      out[P_SHL_RX] = -0.95;
      out[P_SHL_RY] = -0.68;
      out[P_SHL_RZ] = -0.06;
      out[P_ELBL_RX] = -0.82;

      out[P_HIPL_RX] = (-0.36 - impact * 0.16) * stolaFactor;
      out[P_HIPL_RZ] = 0.1;
      out[P_KNEEL_RX] = (0.46 + impact * 0.2) * stolaFactor;
      out[P_ANKLEL_RX] = -0.1 * stolaFactor;

      out[P_HIPR_RX] = (0.14 + impact * 0.18) * stolaFactor;
      out[P_HIPR_RZ] = -0.1;
      out[P_KNEER_RX] = 0.24 * stolaFactor;
      out[P_ANKLER_RX] = -0.26 * stolaFactor;
      break;
    }

    case "combat_block": {
      // Braced Roman testudo/scutum guard: knees low, shield locked squarely across front!
      const brace = Math.sin(t * 2.1 + phase) * 0.015;
      out[P_PELVIS_OY] = -0.04;
      out[P_PELVIS_RY] = -0.28;
      out[P_WAIST_RX] = 0.18;
      out[P_WAIST_RY] = 0.18;
      out[P_CHEST_RX] = 0.12 + brace;
      out[P_CHEST_RY] = 0.22;
      out[P_HEAD_RY] = -0.12;
      out[P_HEAD_RX] = -0.06;

      // Left arm wraps Scutum squarely forward across torso!
      out[P_SHL_RX] = -1.24 + brace;
      out[P_SHL_RY] = -1.04;
      out[P_SHL_RZ] = -0.22;
      out[P_ELBL_RX] = -0.78;

      // Right sword arm tucked defensively behind shield edge ready to counter-thrust
      out[P_SHR_RX] = -0.48;
      out[P_SHR_RY] = -0.24;
      out[P_SHR_RZ] = -0.26;
      out[P_ELBR_RX] = -1.08;

      out[P_HIPL_RX] = -0.42 * stolaFactor;
      out[P_HIPL_RZ] = 0.11;
      out[P_KNEEL_RX] = 0.58 * stolaFactor;
      out[P_ANKLEL_RX] = -0.16 * stolaFactor;

      out[P_HIPR_RX] = 0.12 * stolaFactor;
      out[P_HIPR_RZ] = -0.11;
      out[P_KNEER_RX] = 0.34 * stolaFactor;
      out[P_ANKLER_RX] = -0.3 * stolaFactor;
      break;
    }

    case "combat_bow": {
      // Roman Sagittarius Arcus draw: sideways archer stance, right arm draws string to cheek!
      const draw = clamp(attackProgress, 0.15, 1.0);
      out[P_PELVIS_RY] = -0.58;
      out[P_WAIST_RY] = 0.12;
      out[P_CHEST_RY] = 0.18;
      out[P_HEAD_RY] = 0.36;
      out[P_HEAD_RX] = -0.04;

      // Left arm aims steady toward target (+Z)
      out[P_SHL_RX] = -1.48;
      out[P_SHL_RY] = 0.46;
      out[P_SHL_RZ] = 0.08;
      out[P_ELBL_RX] = -0.12;

      // Right arm holds/draws bowstring cleanly back as draw -> 1.0
      out[P_SHR_RX] = THREE.MathUtils.lerp(-1.25, -1.52, draw);
      out[P_SHR_RY] = THREE.MathUtils.lerp(0.25, -0.45, draw);
      out[P_SHR_RZ] = THREE.MathUtils.lerp(-0.1, -0.32, draw);
      out[P_ELBR_RX] = THREE.MathUtils.lerp(-0.45, -1.42, draw);

      out[P_HIPL_RX] = -0.2 * stolaFactor;
      out[P_HIPL_RZ] = 0.12;
      out[P_KNEEL_RX] = 0.26 * stolaFactor;
      out[P_ANKLEL_RX] = -0.06 * stolaFactor;

      out[P_HIPR_RX] = 0.14 * stolaFactor;
      out[P_HIPR_RZ] = -0.12;
      out[P_KNEER_RX] = 0.22 * stolaFactor;
      out[P_ANKLER_RX] = -0.22 * stolaFactor;
      break;
    }

    case "combat_hurt": {
      const u = clamp(attackProgress, 0, 1);
      const recoil = Math.sin(u * Math.PI);
      out[P_PELVIS_OZ] = -0.06 * recoil;
      out[P_WAIST_RX] = -0.24 * recoil;
      out[P_CHEST_RX] = -0.28 * recoil;
      out[P_CHEST_RY] = 0.22 * recoil;
      out[P_HEAD_RX] = -0.24 * recoil;
      out[P_HEAD_RZ] = 0.18 * recoil;

      out[P_SHL_RX] = -0.45 - 0.35 * recoil;
      out[P_SHL_RZ] = 0.28 * recoil;
      out[P_ELBL_RX] = -0.68;

      out[P_SHR_RX] = -0.35 - 0.3 * recoil;
      out[P_SHR_RZ] = -0.34 * recoil;
      out[P_ELBR_RX] = -0.55;

      out[P_HIPL_RX] = -0.24 * stolaFactor;
      out[P_KNEEL_RX] = 0.36 * stolaFactor;
      out[P_ANKLEL_RX] = -0.12 * stolaFactor;
      out[P_HIPR_RX] = -0.16 * stolaFactor;
      out[P_KNEER_RX] = 0.28 * stolaFactor;
      out[P_ANKLER_RX] = -0.12 * stolaFactor;
      break;
    }

    case "combat_victory": {
      // Triumphant Colosseum salute: right weapon thrust skyward!
      const cheer = Math.sin(t * Math.PI * 2 * 1.4 + phase);
      out[P_CHEST_RX] = -0.1;
      out[P_HEAD_RX] = -0.14;
      out[P_SHR_RX] = -2.85 + cheer * 0.12;
      out[P_SHR_RZ] = -0.28;
      out[P_ELBR_RX] = -0.16;

      out[P_SHL_RX] = -0.82;
      out[P_SHL_RY] = -0.42;
      out[P_SHL_RZ] = 0.24;
      out[P_ELBL_RX] = -0.72;

      out[P_HIPL_RZ] = 0.08;
      out[P_HIPR_RZ] = -0.08;
      out[P_KNEEL_RX] = 0.12;
      out[P_KNEER_RX] = 0.12;
      out[P_HIPL_RX] = -0.06;
      out[P_HIPR_RX] = -0.06;
      out[P_ANKLEL_RX] = -0.06;
      out[P_ANKLER_RX] = -0.06;
      break;
    }

    case "combat_defeat": {
      // Storybook Tiny Glade arena yield: drops gracefully onto one knee, head bowed, weapon lowered!
      const breath = Math.sin(t * 1.6 + phase);
      out[P_WAIST_RX] = 0.28 + breath * 0.02;
      out[P_CHEST_RX] = 0.22;
      out[P_HEAD_RX] = 0.34;

      out[P_HIPL_RX] = -1.02 * stolaFactor;
      out[P_HIPL_RZ] = 0.12;
      out[P_KNEEL_RX] = 1.56 * stolaFactor;
      out[P_ANKLEL_RX] = -0.54 * stolaFactor;

      out[P_HIPR_RX] = -0.18 * stolaFactor;
      out[P_HIPR_RZ] = -0.1;
      out[P_KNEER_RX] = 1.62 * stolaFactor;
      out[P_ANKLER_RX] = -0.5 * stolaFactor;

      out[P_SHL_RX] = -0.48;
      out[P_SHL_RZ] = 0.16;
      out[P_ELBL_RX] = -0.68;

      out[P_SHR_RX] = -0.32;
      out[P_SHR_RZ] = -0.18;
      out[P_ELBR_RX] = -0.45;
      break;
    }
  }
}

/**
 * Exact hierarchy-matrix lowest-sole height solver across both sandals/boots, including the outer
 * bevel support corners, so feet never sink below local `y = 0` across poses & crossfade transitions.
 */
const solePelvisMatrix = new THREE.Matrix4();
const soleHipMatrix = new THREE.Matrix4();
const soleKneeMatrix = new THREE.Matrix4();
const soleAnkleMatrix = new THREE.Matrix4();
const soleEuler = new THREE.Euler(0, 0, 0, "XYZ");

function computeLowestSoleY(
  pose: Float32Array,
  contactHalfWidth: number,
  contactHeelZ: number,
  contactToeZ: number
): number {
  soleEuler.set(pose[P_PELVIS_RX], pose[P_PELVIS_RY], pose[P_PELVIS_RZ]);
  solePelvisMatrix.makeRotationFromEuler(soleEuler);
  solePelvisMatrix.setPosition(
    pose[P_PELVIS_OX],
    PELVIS_REST_Y + pose[P_PELVIS_OY],
    pose[P_PELVIS_OZ]
  );

  let lowest = Infinity;
  for (const side of [1, -1] as const) {
    const left = side === 1;
    soleEuler.set(
      pose[left ? P_HIPL_RX : P_HIPR_RX],
      pose[left ? P_HIPL_RY : P_HIPR_RY],
      pose[left ? P_HIPL_RZ : P_HIPR_RZ]
    );
    soleHipMatrix.makeRotationFromEuler(soleEuler);
    soleHipMatrix.setPosition(side * HIP_OFFSET_X, HIP_OFFSET_Y, 0);
    soleHipMatrix.premultiply(solePelvisMatrix);

    soleKneeMatrix.makeRotationX(pose[left ? P_KNEEL_RX : P_KNEER_RX]);
    soleKneeMatrix.setPosition(0, KNEE_OFFSET_Y, 0);
    soleKneeMatrix.premultiply(soleHipMatrix);

    soleAnkleMatrix.makeRotationX(pose[left ? P_ANKLEL_RX : P_ANKLER_RX]);
    soleAnkleMatrix.setPosition(0, ANKLE_OFFSET_Y, 0);
    soleAnkleMatrix.premultiply(soleKneeMatrix);

    const e = soleAnkleMatrix.elements;
    for (const x of [-contactHalfWidth, contactHalfWidth]) {
      for (const z of [contactHeelZ, contactToeZ]) {
        const y = e[1] * x + e[5] * SOLE_BOTTOM_Y + e[9] * z + e[13];
        lowest = Math.min(lowest, y);
      }
    }
  }
  return lowest;
}

// ============================================================================
// MAIN FACTORY: createRomanCharacterRigFactory
// ============================================================================
type ContextToolMode = "none" | "sweep" | "hoe" | "reap" | "feed" | "groom";

export function createRomanCharacterRigFactory(): RomanCharacterRigFactory {
  const sharedUniforms: RomanRigSharedUniforms = {
    uSunDir: { value: new THREE.Vector3(-0.62, 0.31, -0.72).normalize() },
    uSunColor: { value: new THREE.Color("#ff9e58") },
    uSkyColor: { value: new THREE.Color("#9e86ae") },
    uFogColor: { value: new THREE.Color("#d99a9e") },
    uSunIntensity: { value: 3.15 },
  };

  const characterMaterial = createCharacterGouacheMaterial(sharedUniforms);
  const headGeoProto = createRobloxCylinderHeadGeometry(0.138, 0.262, 0.05, 32);
  const trackedGeometries: THREE.BufferGeometry[] = [headGeoProto];

  // Zero-GC scratch vectors/matrices for dynamic two-handed broom & sarculum hoe alignment
  const tmpHandLWorld = new THREE.Vector3();
  const tmpHandRWorld = new THREE.Vector3();
  const tmpDir = new THREE.Vector3();
  const tmpYAxis = new THREE.Vector3();
  const tmpXAxis = new THREE.Vector3();
  const tmpZAxis = new THREE.Vector3();
  const tmpBasisMat = new THREE.Matrix4();
  const UP_AXIS = new THREE.Vector3(0, 1, 0);
  const FALLBACK_RIGHT = new THREE.Vector3(1, 0, 0);
  const DOWN_AXIS = new THREE.Vector3(0, -1, 0);

  function createActor(role: RomanRoleId, seed = 1): RomanCharacterActor {
    const rng = mulberry32(roleHash(role, seed));
    const spec = getRoleSpec(role, rng);
    const heightScale = spec.heightScale;
    const soleContactHalfWidth = (spec.footwear === "soleae" ? 0.154 : 0.156) * 0.5;
    const soleContactHeelZ = FOOT_HEEL_Z + (spec.footwear === "soleae" ? 0 : -0.002);
    const soleContactToeZ = FOOT_TOE_Z + (spec.footwear === "soleae" ? 0 : 0.002);

    const root = new THREE.Group();
    root.name = `RomanActor_${role}`;

    const scaleGroup = new THREE.Group();
    scaleGroup.name = "HeightScaleGroup";
    scaleGroup.scale.setScalar(heightScale);
    root.add(scaleGroup);

    // 11+ Joint Hierarchical Roblox R15 Tree
    const pelvisPivot = new THREE.Group();
    pelvisPivot.name = "PelvisPivot";
    pelvisPivot.position.set(0, PELVIS_REST_Y, 0);
    scaleGroup.add(pelvisPivot);

    const tunicaSkirtPivot = new THREE.Group();
    tunicaSkirtPivot.name = "TunicaSkirtPivot";
    tunicaSkirtPivot.position.set(0, 0.068, 0);
    pelvisPivot.add(tunicaSkirtPivot);

    // Positioned at hip creases (z = +/-0.068) with curved U-wrap return wings overlapping hip gussets!
    const skirtFrontPivot = new THREE.Group();
    skirtFrontPivot.position.set(0, 0, 0.068);
    tunicaSkirtPivot.add(skirtFrontPivot);

    const skirtBackPivot = new THREE.Group();
    skirtBackPivot.position.set(0, 0, -0.068);
    tunicaSkirtPivot.add(skirtBackPivot);

    const waistPivot = new THREE.Group();
    waistPivot.name = "WaistPivot";
    waistPivot.position.set(0, WAIST_OFFSET_Y, 0);
    pelvisPivot.add(waistPivot);

    const chestPivot = new THREE.Group();
    chestPivot.name = "ChestPivot";
    chestPivot.position.set(0, CHEST_OFFSET_Y, 0);
    waistPivot.add(chestPivot);

    const neckPivot = new THREE.Group();
    neckPivot.name = "NeckPivot";
    neckPivot.position.set(0, NECK_OFFSET_Y, 0);
    chestPivot.add(neckPivot);

    const shoulderLPivot = new THREE.Group();
    shoulderLPivot.name = "ShoulderLPivot";
    shoulderLPivot.position.set(SHOULDER_OFFSET_X, SHOULDER_OFFSET_Y, 0);
    chestPivot.add(shoulderLPivot);

    const elbowLPivot = new THREE.Group();
    elbowLPivot.name = "ElbowLPivot";
    elbowLPivot.position.set(0, ELBOW_OFFSET_Y, 0);
    shoulderLPivot.add(elbowLPivot);

    const handPropLPivot = new THREE.Group();
    handPropLPivot.name = "HandPropLPivot";
    handPropLPivot.position.set(0, HAND_PROP_OFFSET_Y, HAND_PROP_OFFSET_Z);
    elbowLPivot.add(handPropLPivot);

    const shoulderRPivot = new THREE.Group();
    shoulderRPivot.name = "ShoulderRPivot";
    shoulderRPivot.position.set(-SHOULDER_OFFSET_X, SHOULDER_OFFSET_Y, 0);
    chestPivot.add(shoulderRPivot);

    const elbowRPivot = new THREE.Group();
    elbowRPivot.name = "ElbowRPivot";
    elbowRPivot.position.set(0, ELBOW_OFFSET_Y, 0);
    shoulderRPivot.add(elbowRPivot);

    const handPropRPivot = new THREE.Group();
    handPropRPivot.name = "HandPropRPivot";
    handPropRPivot.position.set(0, HAND_PROP_OFFSET_Y, HAND_PROP_OFFSET_Z);
    elbowRPivot.add(handPropRPivot);

    const vesselPivot = new THREE.Group();
    vesselPivot.name = "VesselCarryPivot";
    vesselPivot.position.set(0, 0.145, 0.285);
    chestPivot.add(vesselPivot);

    // Level left-hip cradle pivot for the contextual wooden alveolus grain-feed bowl
    const feedBowlPivot = new THREE.Group();
    feedBowlPivot.name = "FeedBowlCradlePivot";
    feedBowlPivot.position.set(0.145, 0.088, 0.215);
    feedBowlPivot.rotation.set(0.08, -0.22, -0.08);
    chestPivot.add(feedBowlPivot);

    // Dynamic two-handed shaft pivot for scopae broom & sarculum hoe
    const twoHandToolPivot = new THREE.Group();
    twoHandToolPivot.name = "TwoHandToolPivot";
    twoHandToolPivot.position.set(0, 0.75, 0);
    scaleGroup.add(twoHandToolPivot);

    const hipLPivot = new THREE.Group();
    hipLPivot.name = "HipLPivot";
    hipLPivot.position.set(HIP_OFFSET_X, HIP_OFFSET_Y, 0);
    pelvisPivot.add(hipLPivot);

    const kneeLPivot = new THREE.Group();
    kneeLPivot.name = "KneeLPivot";
    kneeLPivot.position.set(0, KNEE_OFFSET_Y, 0);
    hipLPivot.add(kneeLPivot);

    const ankleLPivot = new THREE.Group();
    ankleLPivot.name = "AnkleLPivot";
    ankleLPivot.position.set(0, ANKLE_OFFSET_Y, 0);
    kneeLPivot.add(ankleLPivot);

    const hipRPivot = new THREE.Group();
    hipRPivot.name = "HipRPivot";
    hipRPivot.position.set(-HIP_OFFSET_X, HIP_OFFSET_Y, 0);
    pelvisPivot.add(hipRPivot);

    const kneeRPivot = new THREE.Group();
    kneeRPivot.name = "KneeRPivot";
    kneeRPivot.position.set(0, KNEE_OFFSET_Y, 0);
    hipRPivot.add(kneeRPivot);

    const ankleRPivot = new THREE.Group();
    ankleRPivot.name = "AnkleRPivot";
    ankleRPivot.position.set(0, ANKLE_OFFSET_Y, 0);
    kneeRPivot.add(ankleRPivot);

    // Build and attach all rigid sculpted Roblox x Roman meshes
    const headMesh = buildHeadMesh(
      role,
      spec,
      headGeoProto,
      characterMaterial,
      trackedGeometries
    );
    neckPivot.add(headMesh);

    const chestMesh = buildChestMesh(
      role,
      spec,
      characterMaterial,
      trackedGeometries
    );
    chestPivot.add(chestMesh);

    // Built on first need: the head without hair for under a helmet, the torso without outerwear for
    // under a cuirass, the waist without its civilian belt. Most of the crowd never wears armour and
    // never pays for them.
    const waistMeshes = {} as { pelvisMesh: THREE.Mesh; skirtFrontMesh: THREE.Mesh; skirtBackMesh: THREE.Mesh };
    let headUnderHelmet: THREE.Mesh | null = null;
    let chestUnderArmor: THREE.Mesh | null = null;
    let waistUnderArmor: { pelvisMesh: THREE.Mesh; skirtFrontMesh: THREE.Mesh; skirtBackMesh: THREE.Mesh } | null = null;
    const wornGear: RomanWornGear = { helmet: false, cuirass: false, belt: false, boots: false, carryMain: null, carryOff: null };
    const civilianFeet: THREE.Mesh[] = [];
    function setWornGear(worn: RomanWornGear): void {
      wornGear.helmet = worn.helmet;
      wornGear.cuirass = worn.cuirass;
      wornGear.belt = worn.belt;
      wornGear.boots = worn.boots;
      for (const foot of civilianFeet) foot.visible = !worn.boots;
      wornGear.carryMain = worn.carryMain;
      wornGear.carryOff = worn.carryOff;
      if (worn.helmet && !headUnderHelmet) {
        headUnderHelmet = buildHeadMesh(role, spec, headGeoProto, characterMaterial, trackedGeometries, true);
        neckPivot.add(headUnderHelmet);
      }
      if (worn.cuirass && !chestUnderArmor) {
        chestUnderArmor = buildChestMesh(role, spec, characterMaterial, trackedGeometries, true);
        chestPivot.add(chestUnderArmor);
      }
      headMesh.visible = !worn.helmet;
      if (headUnderHelmet) headUnderHelmet.visible = worn.helmet;
      chestMesh.visible = !worn.cuirass;
      if (chestUnderArmor) chestUnderArmor.visible = worn.cuirass;
      const plainWaist = worn.cuirass || worn.belt;
      if (plainWaist && !waistUnderArmor) {
        waistUnderArmor = buildPelvisAndSkirtMeshes(role, spec, characterMaterial, trackedGeometries, true);
        pelvisPivot.add(waistUnderArmor.pelvisMesh);
        skirtFrontPivot.add(waistUnderArmor.skirtFrontMesh);
        skirtBackPivot.add(waistUnderArmor.skirtBackMesh);
      }
      waistMeshes.pelvisMesh.visible = !plainWaist;
      waistMeshes.skirtFrontMesh.visible = !plainWaist;
      waistMeshes.skirtBackMesh.visible = !plainWaist;
      if (waistUnderArmor) {
        waistUnderArmor.pelvisMesh.visible = plainWaist;
        waistUnderArmor.skirtFrontMesh.visible = plainWaist;
        waistUnderArmor.skirtBackMesh.visible = plainWaist;
      }
    }

    const { pelvisMesh, skirtFrontMesh, skirtBackMesh } = buildPelvisAndSkirtMeshes(
      role,
      spec,
      characterMaterial,
      trackedGeometries
    );
    pelvisPivot.add(pelvisMesh);
    skirtFrontPivot.add(skirtFrontMesh);
    skirtBackPivot.add(skirtBackMesh);
    waistMeshes.pelvisMesh = pelvisMesh;
    waistMeshes.skirtFrontMesh = skirtFrontMesh;
    waistMeshes.skirtBackMesh = skirtBackMesh;

    const armL = buildArmMeshes(1, role, spec, characterMaterial, trackedGeometries);
    shoulderLPivot.add(armL.upperArmMesh);
    elbowLPivot.add(armL.lowerArmMesh);

    const armR = buildArmMeshes(-1, role, spec, characterMaterial, trackedGeometries);
    shoulderRPivot.add(armR.upperArmMesh);
    elbowRPivot.add(armR.lowerArmMesh);

    const legL = buildLegMeshes(1, role, spec, characterMaterial, trackedGeometries);
    hipLPivot.add(legL.upperLegMesh);
    kneeLPivot.add(legL.lowerLegMesh);
    ankleLPivot.add(legL.footMesh);

    const legR = buildLegMeshes(-1, role, spec, characterMaterial, trackedGeometries);
    hipRPivot.add(legR.upperLegMesh);
    kneeRPivot.add(legR.lowerLegMesh);
    ankleRPivot.add(legR.footMesh);
    civilianFeet.push(legL.footMesh, legR.footMesh);

    const props = buildRoleAndContextualProps(
      role,
      characterMaterial,
      trackedGeometries
    );
    if (props.propLMesh) handPropLPivot.add(props.propLMesh);
    if (props.propRMesh) handPropRPivot.add(props.propRMesh);
    if (props.vesselMesh) vesselPivot.add(props.vesselMesh);
    twoHandToolPivot.add(props.broomMesh);
    twoHandToolPivot.add(props.hoeMesh);
    handPropRPivot.add(props.sickleMesh);
    handPropLPivot.add(props.wheatBundleMesh);
    feedBowlPivot.add(props.feedBowlMesh);
    handPropRPivot.add(props.curryBrushMesh);

    // Per-Actor 25-State Crossfade & IK State (14 Estate/Civilian + 11 Combat States)
    const weights: Record<CharacterAnimState, number> = {
      idle: 1,
      walk: 0,
      carry_walk: 0,
      tend_vines: 0,
      hoe_soil: 0,
      harvest_reap: 0,
      scatter_feed: 0,
      groom_beast: 0,
      draw_water: 0,
      inspect_tablet: 0,
      sweep: 0,
      chat: 0,
      wave: 0,
      crouch_admire: 0,
      sit_rest: 0,
      eat_drink: 0,
      sleep_recline: 0,
      pray_offering: 0,
      loiter_gaze: 0,
      cheer_react: 0,
      combat_idle: 0,
      combat_walk: 0,
      combat_slash_1: 0,
      combat_slash_2: 0,
      combat_thrust: 0,
      combat_heavy: 0,
      combat_block: 0,
      combat_bow: 0,
      combat_hurt: 0,
      combat_victory: 0,
      combat_defeat: 0,
    };

    const scratchPose = new Float32Array(POSE_CHANNELS);
    const blendedPose = new Float32Array(POSE_CHANNELS);

    let initialized = false;
    let smoothedLookYaw = 0;
    let smoothedLookPitch = 0;
    let walkCycleRad = 0;
    let isPropVisible = true;
    let hasCombatMainHand = false;
    let hasCombatOffHand = false;
    let contextTool: ContextToolMode = "none";

    function resolveDominantContextTool(): ContextToolMode {
      if (weights.sweep > 0.38) return "sweep";
      if (weights.hoe_soil > 0.38) return "hoe";
      if (weights.harvest_reap > 0.38) return "reap";
      if (weights.scatter_feed > 0.38) return "feed";
      if (weights.groom_beast > 0.38) return "groom";
      return "none";
    }

    function syncPropVisibility(): void {
      const armed = hasCombatMainHand || hasCombatOffHand;
      const showRoleProp = isPropVisible && contextTool === "none";
      if (props.propLMesh) props.propLMesh.visible = showRoleProp && !hasCombatOffHand && !armed;
      if (props.propRMesh) props.propRMesh.visible = showRoleProp && !hasCombatMainHand && !armed;
      if (props.vesselMesh) props.vesselMesh.visible = showRoleProp && !armed;

      props.broomMesh.visible = !armed && contextTool === "sweep";
      props.hoeMesh.visible = !armed && contextTool === "hoe";
      props.sickleMesh.visible = !armed && contextTool === "reap";
      props.wheatBundleMesh.visible = !armed && contextTool === "reap";
      props.feedBowlMesh.visible = !armed && contextTool === "feed";
      props.curryBrushMesh.visible = !armed && contextTool === "groom";
    }

    syncPropVisibility();

    function setPropVisible(visible: boolean): void {
      isPropVisible = visible;
      syncPropVisibility();
    }

    function setCombatEquipFlags(mainHand: boolean, offHand: boolean): void {
      hasCombatMainHand = mainHand;
      hasCombatOffHand = offHand;
      syncPropVisibility();
    }

    function applyPose(dt: number, input: CharacterPoseInput): void {
      const safeDt = Math.max(0, Math.min(0.25, dt));
      const targetYaw = clamp(input.lookYaw, -1.1, 1.1);
      const targetPitch = clamp(input.lookPitch, -0.5, 0.5);
      const isSnappyCombat =
        input.anim === "combat_slash_1" ||
        input.anim === "combat_slash_2" ||
        input.anim === "combat_thrust" ||
        input.anim === "combat_heavy" ||
        input.anim === "combat_block" ||
        input.anim === "combat_bow" ||
        input.anim === "combat_hurt";

      if (!initialized) {
        for (let i = 0; i < ALL_ANIM_STATES.length; i++) {
          const st = ALL_ANIM_STATES[i];
          weights[st] = st === input.anim ? 1.0 : 0.0;
        }
        smoothedLookYaw = targetYaw;
        smoothedLookPitch = targetPitch;
        const initSpeed = clamp(input.moveSpeed / Math.max(0.5, heightScale), 0.25, 2.3);
        walkCycleRad = input.phase + input.time * (0.48 + initSpeed * 0.92) * Math.PI * 2;
        initialized = true;
      } else if (safeDt > 0) {
        const blendRate = isSnappyCombat ? 19.0 : input.anim.startsWith("combat_") ? 11.5 : 6.5;
        const fadeStep = 1.0 - Math.exp(-blendRate * safeDt);
        let weightSum = 0;
        for (let i = 0; i < ALL_ANIM_STATES.length; i++) {
          const st = ALL_ANIM_STATES[i];
          const targetW = st === input.anim ? 1.0 : 0.0;
          let nextW = weights[st] + (targetW - weights[st]) * fadeStep;
          if (nextW < 0.0005 && targetW === 0) nextW = 0;
          weights[st] = nextW;
          weightSum += nextW;
        }
        const invSum = weightSum > 1e-6 ? 1.0 / weightSum : 1.0;
        for (let i = 0; i < ALL_ANIM_STATES.length; i++) {
          weights[ALL_ANIM_STATES[i]] *= invSum;
        }

        const ikStep = 1.0 - Math.exp(-7.0 * safeDt);
        smoothedLookYaw += (targetYaw - smoothedLookYaw) * ikStep;
        smoothedLookPitch += (targetPitch - smoothedLookPitch) * ikStep;

        const effSpeed = clamp(input.moveSpeed / Math.max(0.5, heightScale), 0.25, 2.3);
        const strideFreq = 0.45 + effSpeed * 0.92;
        walkCycleRad = (walkCycleRad + safeDt * strideFreq * Math.PI * 2) % (Math.PI * 200);
      }

      // Evaluate & linearly blend all active animation clips (weight > 0.001)
      blendedPose.fill(0);
      for (let i = 0; i < ALL_ANIM_STATES.length; i++) {
        const st = ALL_ANIM_STATES[i];
        const w = weights[st];
        if (w <= 0.001) continue;
        evaluateClipPose(
          st,
          input.time,
          walkCycleRad,
          input.moveSpeed,
          heightScale,
          spec.longStola,
          input.phase,
          scratchPose,
          input.attackProgress ?? 0.5,
          input.shieldRaised ?? false
        );
        for (let k = 0; k < POSE_CHANNELS; k++) {
          blendedPose[k] += scratchPose[k] * w;
        }
      }

      // Contextual prop swap for sweeping / hoeing / reaping / feeding / grooming vs native role carry
      const nextContext = resolveDominantContextTool();
      if (nextContext !== contextTool) {
        contextTool = nextContext;
        syncPropVisibility();
      }

      const armed = hasCombatMainHand || hasCombatOffHand;

      // Smart Roman Hip-Cradle for two-handed vessel roles (vilica, cellarius, aquaria)
      if (!armed && props.vesselMesh && isPropVisible && contextTool === "none") {
        const twoHandBlend = clamp(weights.carry_walk + weights.draw_water, 0, 1);
        const hipTuckBlend = 1.0 - twoHandBlend;
        if (hipTuckBlend > 0.01) {
          blendedPose[P_SHL_RX] = THREE.MathUtils.lerp(
            blendedPose[P_SHL_RX],
            -0.62,
            hipTuckBlend
          );
          blendedPose[P_SHL_RY] = THREE.MathUtils.lerp(
            blendedPose[P_SHL_RY],
            0.12,
            hipTuckBlend
          );
          blendedPose[P_SHL_RZ] = THREE.MathUtils.lerp(
            blendedPose[P_SHL_RZ],
            -0.14,
            hipTuckBlend
          );
          blendedPose[P_ELBL_RX] = THREE.MathUtils.lerp(
            blendedPose[P_ELBL_RX],
            -0.82,
            hipTuckBlend
          );
        }
        vesselPivot.position.set(
          THREE.MathUtils.lerp(0.145, 0.0, twoHandBlend),
          THREE.MathUtils.lerp(0.095, 0.145, twoHandBlend),
          THREE.MathUtils.lerp(0.205, 0.285, twoHandBlend)
        );
        vesselPivot.rotation.set(
          0.06 * hipTuckBlend,
          -0.28 * hipTuckBlend,
          -0.12 * hipTuckBlend
        );
      }

      // Steady right-arm staff carry bias for Pastor holding his wooden pedum crook cleanly forward & outside cuff
      if (!armed && role === "pastor" && isPropVisible && contextTool === "none") {
        const staffHold = clamp(weights.idle + weights.walk + weights.chat * 0.65, 0, 1);
        if (staffHold > 0.01) {
          blendedPose[P_SHR_RX] = THREE.MathUtils.lerp(
            blendedPose[P_SHR_RX],
            blendedPose[P_SHR_RX] * 0.25 - 0.3,
            staffHold
          );
          blendedPose[P_SHR_RZ] = THREE.MathUtils.lerp(
            blendedPose[P_SHR_RZ],
            -0.08,
            staffHold
          );
          blendedPose[P_ELBR_RX] = THREE.MathUtils.lerp(
            blendedPose[P_ELBR_RX],
            -0.54,
            staffHold
          );
        }
      }

      // Steady left-arm bucket carry bias for Bubulcus holding his oak situla pail cleanly clear of his left leg
      if (!armed && role === "bubulcus" && isPropVisible && contextTool === "none") {
        const pailHold = clamp(weights.idle + weights.walk + weights.chat * 0.65, 0, 1);
        if (pailHold > 0.01) {
          blendedPose[P_SHL_RX] = THREE.MathUtils.lerp(
            blendedPose[P_SHL_RX],
            blendedPose[P_SHL_RX] * 0.28 - 0.12,
            pailHold
          );
          blendedPose[P_SHL_RZ] = THREE.MathUtils.lerp(
            blendedPose[P_SHL_RZ],
            0.16,
            pailHold
          );
          blendedPose[P_ELBL_RX] = THREE.MathUtils.lerp(
            blendedPose[P_ELBL_RX],
            -0.24,
            pailHold
          );
        }
      }

      // Carried arms in peace (standing, walking, talking): a blade low and ready at the side, a spear or
      // trident upright like a staff, a bow at the hip, a shield upright on the forearm. The fighting
      // states own the arms entirely; this only shapes the civilian ones.
      if (armed) {
        const peace = clamp(
          weights.idle + weights.walk + weights.chat + weights.wave * 0.4 + weights.carry_walk,
          0,
          1
        );
        if (peace > 0.01) {
          const sway = blendedPose[P_SHR_RX];
          if (hasCombatMainHand && wornGear.carryMain) {
            const m = wornGear.carryMain;
            const shRx = m === "pole" ? -0.2 : m === "bow" ? -0.1 : -0.22;
            const shRz = m === "pole" ? -0.16 : -0.12;
            const elRx = m === "pole" ? -1.42 : m === "bow" ? -0.5 : -0.62;
            blendedPose[P_SHR_RX] = THREE.MathUtils.lerp(blendedPose[P_SHR_RX], shRx + sway * 0.18, peace);
            blendedPose[P_SHR_RY] = THREE.MathUtils.lerp(blendedPose[P_SHR_RY], m === "pole" ? 0.0 : 0.1, peace);
            blendedPose[P_SHR_RZ] = THREE.MathUtils.lerp(blendedPose[P_SHR_RZ], shRz, peace);
            blendedPose[P_ELBR_RX] = THREE.MathUtils.lerp(blendedPose[P_ELBR_RX], elRx, peace);
          }
          if (hasCombatOffHand && wornGear.carryOff) {
            const o = wornGear.carryOff;
            const swayL = blendedPose[P_SHL_RX];
            const shRx = o === "net" ? -0.12 : -0.1;
            const elRx = o === "net" ? -0.5 : -1.46;
            blendedPose[P_SHL_RX] = THREE.MathUtils.lerp(blendedPose[P_SHL_RX], shRx + swayL * 0.14, peace);
            blendedPose[P_SHL_RY] = THREE.MathUtils.lerp(blendedPose[P_SHL_RY], o === "net" ? 0.0 : o === "buckler" ? -0.38 : -0.5, peace);
            blendedPose[P_SHL_RZ] = THREE.MathUtils.lerp(blendedPose[P_SHL_RZ], o === "net" ? 0.1 : 0.16, peace);
            blendedPose[P_ELBL_RX] = THREE.MathUtils.lerp(blendedPose[P_ELBL_RX], elRx, peace);
          }
        }
      }

      // Layer Procedural Spine + Neck Look-At IK
      blendedPose[P_WAIST_RY] += smoothedLookYaw * 0.14;
      blendedPose[P_CHEST_RY] += smoothedLookYaw * 0.24;
      blendedPose[P_HEAD_RY] = clamp(
        blendedPose[P_HEAD_RY] + smoothedLookYaw * 0.62,
        -1.15,
        1.15
      );
      blendedPose[P_CHEST_RX] += smoothedLookPitch * 0.22;
      blendedPose[P_HEAD_RX] = clamp(
        blendedPose[P_HEAD_RX] + smoothedLookPitch * 0.78,
        -0.68,
        0.68
      );

      // Hard Biomechanical Joint Clamps:
      // Knees ONLY bend backward (>= 0); Elbows ONLY bend forward/up (<= 0)!
      blendedPose[P_KNEEL_RX] = Math.max(0, blendedPose[P_KNEEL_RX]);
      blendedPose[P_KNEER_RX] = Math.max(0, blendedPose[P_KNEER_RX]);
      blendedPose[P_ELBL_RX] = Math.min(0, blendedPose[P_ELBL_RX]);
      blendedPose[P_ELBR_RX] = Math.min(0, blendedPose[P_ELBR_RX]);

      // Exact hierarchy-matrix foot contact; the optional walk bounce only lifts soles above y = 0.
      const lowestSoleY = computeLowestSoleY(
        blendedPose,
        soleContactHalfWidth,
        soleContactHeelZ,
        soleContactToeZ
      );
      const walkAirBounce =
        (weights.walk + weights.carry_walk * 0.7) * Math.max(0, blendedPose[P_PELVIS_OY]);
      const finalPelvisY =
        PELVIS_REST_Y + blendedPose[P_PELVIS_OY] - lowestSoleY + walkAirBounce * 0.35;

      // Apply all 11+ Joint Transforms
      pelvisPivot.position.set(
        blendedPose[P_PELVIS_OX],
        finalPelvisY,
        blendedPose[P_PELVIS_OZ]
      );
      pelvisPivot.rotation.set(
        blendedPose[P_PELVIS_RX],
        blendedPose[P_PELVIS_RY],
        blendedPose[P_PELVIS_RZ]
      );

      waistPivot.rotation.set(
        blendedPose[P_WAIST_RX],
        blendedPose[P_WAIST_RY],
        blendedPose[P_WAIST_RZ]
      );
      chestPivot.rotation.set(
        blendedPose[P_CHEST_RX],
        blendedPose[P_CHEST_RY],
        blendedPose[P_CHEST_RZ]
      );
      neckPivot.rotation.set(
        blendedPose[P_HEAD_RX],
        blendedPose[P_HEAD_RY],
        blendedPose[P_HEAD_RZ]
      );

      shoulderLPivot.rotation.set(
        blendedPose[P_SHL_RX],
        blendedPose[P_SHL_RY],
        blendedPose[P_SHL_RZ]
      );
      elbowLPivot.rotation.set(blendedPose[P_ELBL_RX], 0, 0);

      shoulderRPivot.rotation.set(
        blendedPose[P_SHR_RX],
        blendedPose[P_SHR_RY],
        blendedPose[P_SHR_RZ]
      );
      elbowRPivot.rotation.set(blendedPose[P_ELBR_RX], 0, 0);

      hipLPivot.rotation.set(
        blendedPose[P_HIPL_RX],
        blendedPose[P_HIPL_RY],
        blendedPose[P_HIPL_RZ]
      );
      kneeLPivot.rotation.set(blendedPose[P_KNEEL_RX], 0, 0);
      ankleLPivot.rotation.set(blendedPose[P_ANKLEL_RX], 0, 0);

      hipRPivot.rotation.set(
        blendedPose[P_HIPR_RX],
        blendedPose[P_HIPR_RY],
        blendedPose[P_HIPR_RZ]
      );
      kneeRPivot.rotation.set(blendedPose[P_KNEER_RX], 0, 0);
      ankleRPivot.rotation.set(blendedPose[P_ANKLER_RX], 0, 0);

      // Articulated Tunica / Stola Front & Back Drape Anti-Clip Envelope
      const maxForwardHip = Math.min(0, blendedPose[P_HIPL_RX], blendedPose[P_HIPR_RX]);
      const maxBackwardHip = Math.max(0, blendedPose[P_HIPL_RX], blendedPose[P_HIPR_RX]);
      skirtFrontPivot.rotation.x =
        maxForwardHip * (spec.longStola ? 0.96 : 0.9) - 0.045 + blendedPose[P_SKIRT_FRONT_X];
      skirtBackPivot.rotation.x =
        maxBackwardHip * (spec.longStola ? 0.92 : 0.86) + 0.045 + blendedPose[P_SKIRT_BACK_X];

      // Align Scopae Broom or Sarculum Field Hoe cleanly through both hands down to soil/cobbles!
      if (props.broomMesh.visible || props.hoeMesh.visible) {
        scaleGroup.updateMatrixWorld(true);
        tmpHandLWorld.setFromMatrixPosition(handPropLPivot.matrixWorld);
        tmpHandRWorld.setFromMatrixPosition(handPropRPivot.matrixWorld);
        scaleGroup.worldToLocal(tmpHandLWorld);
        scaleGroup.worldToLocal(tmpHandRWorld);

        // Dampen R15 wide-shoulder X spread so shaft threads cleanly through both chunky palms onto centerline!
        const rawDx = tmpHandRWorld.x - tmpHandLWorld.x;
        const rawDy = tmpHandRWorld.y - tmpHandLWorld.y;
        const rawDz = tmpHandRWorld.z - tmpHandLWorld.z;
        if (props.hoeMesh.visible) {
          tmpDir.set(rawDx * 0.18, rawDy * 1.85 - 0.22, Math.max(0.14, rawDz + 0.06));
        } else {
          tmpDir.set(rawDx * 0.45 + blendedPose[P_CHEST_RY] * 0.95, rawDy * 1.45 - 0.22, Math.max(0.14, rawDz + 0.08));
        }

        if (tmpDir.lengthSq() > 1e-5) {
          tmpDir.normalize();
          twoHandToolPivot.position.lerpVectors(tmpHandLWorld, tmpHandRWorld, 0.72);
          const headReach = props.hoeMesh.visible ? 0.79 : 0.8;
          const minTipY = props.hoeMesh.visible ? 0.02 : 0.014;
          const tipY = twoHandToolPivot.position.y + tmpDir.y * headReach;
          if (tipY < minTipY) {
            twoHandToolPivot.position.y += minTipY - tipY;
          }

          if (props.hoeMesh.visible) {
            // Roll-locked vertical plane basis so the sarculum iron hoe blade (-Z) ALWAYS chops downward into soil!
            tmpYAxis.copy(tmpDir).negate();
            tmpXAxis.crossVectors(UP_AXIS, tmpYAxis);
            if (tmpXAxis.lengthSq() < 1e-6) {
              tmpXAxis.copy(FALLBACK_RIGHT);
            } else {
              tmpXAxis.normalize();
            }
            tmpZAxis.crossVectors(tmpXAxis, tmpYAxis).normalize();
            tmpBasisMat.makeBasis(tmpXAxis, tmpYAxis, tmpZAxis);
            twoHandToolPivot.quaternion.setFromRotationMatrix(tmpBasisMat);
          } else {
            twoHandToolPivot.quaternion.setFromUnitVectors(DOWN_AXIS, tmpDir);
          }
        }
      } else {
        twoHandToolPivot.position.set(0, 0.75, 0);
        twoHandToolPivot.quaternion.identity();
      }
    }

    // Initialize neutral standing pose immediately on creation so y = 0.0 at Frame 0!
    applyPose(0, {
      anim: "idle",
      time: 0,
      moveSpeed: 0,
      lookYaw: 0,
      lookPitch: 0,
      phase: rng() * Math.PI * 2,
    });

    const bones: RomanActorBoneMounts = {
      neck: neckPivot,
      chest: chestPivot,
      pelvis: pelvisPivot,
      shoulderL: shoulderLPivot,
      shoulderR: shoulderRPivot,
      elbowL: elbowLPivot,
      elbowR: elbowRPivot,
      handL: handPropLPivot,
      handR: handPropRPivot,
      hipL: hipLPivot,
      hipR: hipRPivot,
      kneeL: kneeLPivot,
      kneeR: kneeRPivot,
      ankleL: ankleLPivot,
      ankleR: ankleRPivot,
      skirtFront: skirtFrontPivot,
      skirtBack: skirtBackPivot,
    };

    return {
      root,
      role,
      heightScale,
      bones,
      applyPose,
      setPropVisible,
      setCombatEquipFlags,
      setWornGear,
    };
  }

  function updateAtmosphere(atmo: AtmosphereState): void {
    sharedUniforms.uSunDir.value.copy(atmo.sunDirection);
    sharedUniforms.uSunColor.value.copy(atmo.sunColor);
    sharedUniforms.uSkyColor.value
      .copy(atmo.skyTopColor)
      .lerp(atmo.skyHorizonColor, 0.45);
    sharedUniforms.uFogColor.value.copy(atmo.fogColor);
    sharedUniforms.uSunIntensity.value = atmo.sunIntensity;
  }

  function dispose(): void {
    for (let i = 0; i < trackedGeometries.length; i++) {
      trackedGeometries[i].dispose();
    }
    trackedGeometries.length = 0;
    characterMaterial.dispose();
  }

  return {
    sharedUniforms,
    characterMaterial,
    createActor,
    updateAtmosphere,
    dispose,
  };
}
