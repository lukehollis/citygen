import * as THREE from "three";
import {
  distToPath,
  distToWalls,
  isInsideSolidFootprint,
  mulberry32,
  sampleGladeField,
} from "./noise";
import {
  APIARIUM_BOX,
  COMPITUM_SHRINE_SPOT,
  FABRICA_BOX,
  GRAIN_SILO_SPOT,
  HORREUM_BOX,
  HORTUS_BEDS,
  isBlockedByFarmInfrastructure,
  PADDOCK_MANGER_BOX,
  PADDOCK_TROUGH_BOX,
  PIG_WALLOW,
  PISTRINUM_FURNUS_BOX,
  PLAUSTRUM_CART_BOX,
  SHEEP_MILKING_SPOT,
  THRESHING_FLOOR,
  TORCULARIUM_BOX,
  VINEYARD_ROW_X,
  VINEYARD_ROW_Z_MIN,
  WHEAT_STOOK_SPOTS,
} from "./farmEstateLayout";
import type { AtmosphereState } from "./skyAndLighting";
import type { VillaAnchors } from "./villaEnhancer";
import {
  createRomanCharacterRigFactory,
  type RomanRoleId,
  type CharacterAnimState,
  type CharacterPoseInput,
  type RomanCharacterActor,
} from "./romanCharacterRig";

export interface ActiveFeedBroadcast {
  x: number;
  z: number;
  active: boolean;
}

export interface RomanVillagersSystem {
  group: THREE.Group;
  count: number;
  getActiveFeedBroadcasts: () => { x: number; z: number; active: boolean }[];
  getVillagerPositions: () => { x: number; z: number }[];
  update: (elapsed: number, atmo: AtmosphereState) => void;
  dispose: () => void;
}

interface VillagerWaypoint {
  x: number;
  z: number;
}

interface VillagerNavGrid {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cellSize: number;
  cols: number;
  rows: number;
  walkable: Uint8Array;
  cost: Float32Array;
  groundY: Float32Array;
  isWalkableWorld: (x: number, z: number) => boolean;
  clampToWalkable: (x: number, z: number) => VillagerWaypoint;
  sampleExactFootY: (x: number, z: number) => number;
  findPath: (
    sx: number,
    sz: number,
    gx: number,
    gz: number,
    avoidPoints: VillagerWaypoint[]
  ) => VillagerWaypoint[];
}

interface VillagerStation {
  label: string;
  x: number;
  z: number;
  lookTarget: [number, number];
  taskState: CharacterAnimState;
  duration: [number, number];
  propVisible: boolean;
}

interface VillagerScheduleSpec {
  name: string;
  role: RomanRoleId;
  seed: number;
  walkSpeed: number;
  transitAnim: "walk" | "carry_walk";
  transitPropVisible: boolean;
  priority: number;
  startStationIdx: number;
  startInTransit: boolean;
  stations: VillagerStation[];
}

interface VillagerAgent {
  index: number;
  name: string;
  role: RomanRoleId;
  actor: RomanCharacterActor;
  walkSpeed: number;
  transitAnim: "walk" | "carry_walk";
  transitPropVisible: boolean;
  priority: number;
  stations: VillagerStation[];
  stationIdx: number;

  x: number;
  y: number;
  z: number;
  lastSnapX: number;
  lastSnapZ: number;
  yaw: number;
  currentSpeed: number;
  stridePhase: number;
  phase: number;
  animTime: number;

  mode: "transit" | "station" | "chat";
  stateTimer: number;
  stateDuration: number;
  waypoints: VillagerWaypoint[];
  wpIdx: number;
  repathCooldown: number;

  waitingForGate: boolean;
  progressAnchorX: number;
  progressAnchorZ: number;
  stuckTimer: number;
  ghostPassTimer: number;

  chatPartnerIdx: number;
  waveTimer: number;
  waveTargetIdx: number;

  lookYaw: number;
  lookPitch: number;
  targetLookYaw: number;
  targetLookPitch: number;
  propVisible: boolean;
}

function wrapAngleDiff(from: number, to: number): number {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Single-token Porta archway throat zone (`1.06 m`-wide gateway between courtyard and road).
 */
function inGateThroat(x: number, z: number): boolean {
  return x >= -1.35 && x <= 0.25 && z >= -5.95 && z <= -3.95;
}

/**
 * Returns true in narrow agricultural work lanes or courtyard gate pockets where
 * spontaneous multi-person chats must never block narrow traffic.
 */
function isInNarrowWorkZone(x: number, z: number): boolean {
  // Courtyard well pocket & Porta throat
  if (x >= -2.6 && x <= 1.2 && z >= -6.6 && z <= -1.8) return true;
  // Vineyard alleys
  if (x <= -8.2 && z >= -11.2 && z <= -4.0) return true;
  // Narrow west Horreum granary & Turris Granaria silo lane
  if (x <= -11.8 && z <= -8.5) return true;
  // Torcularium press apron & narrow east passage to Apiarium
  if (x >= -11.6 && x <= -8.0 && z >= -4.5 && z <= 0.3) return true;
  // Fabrica carpenter workbench & blacksmith forge pocket
  if (x >= -6.2 && x <= -5.0 && z >= -5.6 && z <= -3.5) return true;
  // Hortus cruciform alleys
  if (x >= -8.5 && x <= -3.0 && z >= -9.4 && z <= -5.6) return true;
  // Grain field & reaper furrows
  if (x <= -3.8 && z <= -11.9) return true;
  // Area Triturae circular threshing floor & straw stack
  if (
    Math.hypot(x - THRESHING_FLOOR.cx, z - THRESHING_FLOOR.cz) <=
    THRESHING_FLOOR.radius + 0.45
  ) {
    return true;
  }
  // Pistrinum & Furnus west bakehouse apron
  if (
    x >= PISTRINUM_FURNUS_BOX.apronX - 0.65 &&
    x <= PISTRINUM_FURNUS_BOX.minX + 0.15 &&
    z >= PISTRINUM_FURNUS_BOX.minZ - 0.35 &&
    z <= PISTRINUM_FURNUS_BOX.maxZ + 0.35
  ) {
    return true;
  }
  // Cancelli paddock gate & pig-pen lane
  if (x >= 4.8 && x <= 6.6 && z >= -8.3 && z <= -2.7) return true;
  return false;
}

function createVillagerContactShadowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      attribute float aShadowStrength;
      varying vec2 vDiscUv;
      varying float vStrength;
      void main() {
        vDiscUv = uv * 2.0 - 1.0;
        vStrength = aShadowStrength;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vDiscUv;
      varying float vStrength;
      void main() {
        float r2 = dot(vDiscUv, vDiscUv);
        if (r2 > 1.0 || vStrength <= 0.005) discard;
        float falloff = pow(1.0 - r2, 1.85);
        // Soft Tiny Glade warm plum-umber ground puddle shadow (#2c1c30)
        vec3 shadowCol = pow(vec3(44.0, 28.0, 48.0) / 255.0, vec3(2.2));
        gl_FragColor = vec4(shadowCol, falloff * vStrength);
      }
    `,
  });
}

/**
 * Builds a dedicated 0.34m 2D obstacle-aware navigation grid across the full
 * Campanian agricultural estate (`x in [-16.2, +13.5], z in [-20.0, +4.5]`)
 * with Binary-Heap A* pathfinding, shoulder-aware string-pulling, and 0.1mm
 * downward raycast snapping onto 3D Voronoi cobblestones, steps, & flagstones.
 */
function buildVillagerNavGrid(
  scene: THREE.Scene,
  anchors: VillaAnchors
): VillagerNavGrid {
  const minX = -16.2;
  const maxX = 13.5;
  const minZ = -20.0;
  const maxZ = 4.5;
  const cellSize = 0.34;
  const cols = Math.ceil((maxX - minX) / cellSize);
  const rows = Math.ceil((maxZ - minZ) / cellSize);
  const total = cols * rows;

  const walkable = new Uint8Array(total);
  const cost = new Float32Array(total);
  const groundY = new Float32Array(total);

  scene.updateMatrixWorld(true);

  const cobbleMeshes: THREE.Mesh[] = [];
  const stepMeshes: THREE.Mesh[] = [];
  const outcropMeshes: THREE.Mesh[] = [];

  scene.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (/Cobble|Threshing|Flagstone|AreaTriturae/i.test(obj.name)) {
      cobbleMeshes.push(obj);
    } else if (/Domus_Stonework|Cella_Porticus_Stonework/i.test(obj.name)) {
      stepMeshes.push(obj);
    } else if (/Outcrop_Rocks/i.test(obj.name)) {
      outcropMeshes.push(obj);
    }
  });

  const groundSnapMeshes = [...cobbleMeshes, ...stepMeshes];

  const pMin = anchors.pergolaBox.min;
  const pMax = anchors.pergolaBox.max;
  const wellX = anchors.wellCenter[0];
  const wellZ = anchors.wellCenter[2];

  // Exact 3D point obstacles: terracotta herb pots, 4 Trichila pergola timber posts, & hero tree trunks
  const pointObstacles: [number, number, number][] = [
    // Courtyard terracotta herb pots
    [-2.9, -0.85, 0.44],
    [1.28, -2.86, 0.44],
    [-4.48, -3.12, 0.44],
    // 4 Trichila grapevine pergola corner posts (keeps pergola interior 100% walkable!)
    [pMin[0] + 0.22, pMin[2] + 0.24, 0.21],
    [pMax[0] - 0.22, pMin[2] + 0.24, 0.21],
    [pMin[0] + 0.22, pMax[2] - 0.24, 0.21],
    [pMax[0] - 0.22, pMax[2] - 0.24, 0.21],
    // Hero woodland tree trunks inside nav bounds
    [-10.4, 2.8, 0.68],
    [-12.6, -0.2, 0.68],
    [-15.2, -7.8, 0.68],
    [-7.2, 0.4, 0.58],
    [6.2, -1.9, 0.58],
    [6.9, -0.6, 0.58],
    [9.4, 2.2, 0.68],
    [10.2, -1.8, 0.65],
  ];

  const raycaster = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  const rayOrig = new THREE.Vector3();
  const hitNormalWorld = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  const isNearHardGround = (wx: number, wz: number): boolean =>
    distToPath(wx, wz) < 1.42 ||
    (wx >= -5.4 && wx <= 3.2 && wz >= -6.6 && wz <= -0.85) ||
    Math.hypot(wx - THRESHING_FLOOR.cx, wz - THRESHING_FLOOR.cz) <=
      THRESHING_FLOOR.radius + 0.35 ||
    (wx >= HORREUM_BOX.minX - 0.25 &&
      wx <= HORREUM_BOX.maxX + 1.35 &&
      wz >= HORREUM_BOX.minZ - 0.35 &&
      wz <= HORREUM_BOX.maxZ + 0.35) ||
    (wx >= TORCULARIUM_BOX.minX - 0.35 &&
      wx <= TORCULARIUM_BOX.maxX + 0.55 &&
      wz >= TORCULARIUM_BOX.minZ - 0.95 &&
      wz <= TORCULARIUM_BOX.maxZ + 0.35) ||
    (wx >= FABRICA_BOX.minX - 0.25 &&
      wx <= FABRICA_BOX.maxX + 0.95 &&
      wz >= FABRICA_BOX.minZ - 0.35 &&
      wz <= FABRICA_BOX.maxZ + 0.35) ||
    (wx >= PISTRINUM_FURNUS_BOX.minX - 1.05 &&
      wx <= PISTRINUM_FURNUS_BOX.maxX + 0.35 &&
      wz >= PISTRINUM_FURNUS_BOX.minZ - 0.55 &&
      wz <= PISTRINUM_FURNUS_BOX.maxZ + 0.55) ||
    Math.hypot(wx - GRAIN_SILO_SPOT.cx, wz - GRAIN_SILO_SPOT.cz) <=
      GRAIN_SILO_SPOT.radius + 0.85 ||
    Math.hypot(wx - COMPITUM_SHRINE_SPOT.cx, wz - COMPITUM_SHRINE_SPOT.cz) <=
      COMPITUM_SHRINE_SPOT.radius + 0.65;

  const raycastExactStoneTop = (wx: number, wz: number, baseH: number): number => {
    if (groundSnapMeshes.length === 0 || !isNearHardGround(wx, wz)) {
      return baseH;
    }

    rayOrig.set(wx, baseH + 0.85, wz);
    raycaster.set(rayOrig, down);
    raycaster.near = 0.01;
    raycaster.far = 1.65;
    const hits = raycaster.intersectObjects(groundSnapMeshes, false);

    let surfY = baseH;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.point.y < baseH - 0.08 || h.point.y > baseH + 0.21) continue;
      if (h.face) {
        normalMat.getNormalMatrix(h.object.matrixWorld);
        hitNormalWorld.copy(h.face.normal).applyMatrix3(normalMat).normalize();
        if (hitNormalWorld.y < 0.72) continue;
      }
      if (h.point.y > surfY) {
        surfY = h.point.y;
      }
    }
    return Math.round(surfY * 10000) / 10000; // 0.1 mm precision
  };

  const isInsideHortusBed = (wx: number, wz: number, pad = 0.18): boolean => {
    for (let i = 0; i < HORTUS_BEDS.length; i++) {
      const b = HORTUS_BEDS[i];
      if (
        wx >= b.minX - pad &&
        wx <= b.maxX + pad &&
        wz >= b.minZ - pad &&
        wz <= b.maxZ + pad
      ) {
        return true;
      }
    }
    return false;
  };

  const isInsideOutbuildingSolid = (
    wx: number,
    wz: number,
    pad = 0.18
  ): boolean => {
    // Horreum raised granary + front east approach steps (maxX + 0.45 = -12.50)
    if (
      wx >= HORREUM_BOX.minX - pad &&
      wx <= HORREUM_BOX.maxX + 0.45 + Math.min(pad, 0.18) &&
      wz >= HORREUM_BOX.minZ - pad &&
      wz <= HORREUM_BOX.maxZ + pad
    ) {
      return true;
    }
    // Turris Granaria cylindrical stone silo + plinth
    if (
      Math.hypot(wx - GRAIN_SILO_SPOT.cx, wz - GRAIN_SILO_SPOT.cz) <=
      GRAIN_SILO_SPOT.radius + 0.2 + pad * 0.45
    ) {
      return true;
    }
    // Torcularium olive-press & rotary lava-mill pavilion
    if (
      wx >= TORCULARIUM_BOX.minX - pad &&
      wx <= TORCULARIUM_BOX.maxX + pad &&
      wz >= TORCULARIUM_BOX.minZ - pad &&
      wz <= TORCULARIUM_BOX.maxZ + pad
    ) {
      return true;
    }
    // Fabrica carpenter's workbench & blacksmith forge shed
    if (
      wx >= FABRICA_BOX.minX - pad &&
      wx <= FABRICA_BOX.maxX + pad &&
      wz >= FABRICA_BOX.minZ - pad &&
      wz <= FABRICA_BOX.maxZ + pad
    ) {
      return true;
    }
    // Pistrinum lava mill & Furnus beehive bread oven
    if (
      wx >= PISTRINUM_FURNUS_BOX.minX - pad &&
      wx <= PISTRINUM_FURNUS_BOX.maxX + pad &&
      wz >= PISTRINUM_FURNUS_BOX.minZ - pad &&
      wz <= PISTRINUM_FURNUS_BOX.maxZ + pad
    ) {
      return true;
    }
    // Compitum Larum wayside shrine
    if (
      Math.hypot(wx - COMPITUM_SHRINE_SPOT.cx, wz - COMPITUM_SHRINE_SPOT.cz) <=
      COMPITUM_SHRINE_SPOT.radius + pad * 0.72
    ) {
      return true;
    }
    // Apiarium woven-wicker beehive stand
    if (
      wx >= APIARIUM_BOX.minX - pad &&
      wx <= APIARIUM_BOX.maxX + pad &&
      wz >= APIARIUM_BOX.minZ - pad &&
      wz <= APIARIUM_BOX.maxZ + pad
    ) {
      return true;
    }
    // Plaustrum harvest ox-cart
    if (
      wx >= PLAUSTRUM_CART_BOX.minX - pad &&
      wx <= PLAUSTRUM_CART_BOX.maxX + pad &&
      wz >= PLAUSTRUM_CART_BOX.minZ - pad &&
      wz <= PLAUSTRUM_CART_BOX.maxZ + pad
    ) {
      return true;
    }
    return false;
  };

  const nearWheatStookOrStraw = (wx: number, wz: number): boolean => {
    if (
      Math.hypot(
        wx - THRESHING_FLOOR.strawStackX,
        wz - THRESHING_FLOOR.strawStackZ
      ) <=
      THRESHING_FLOOR.strawStackRadius + 0.18
    ) {
      return true;
    }
    for (let s = 0; s < WHEAT_STOOK_SPOTS.length; s++) {
      const [sx, sz] = WHEAT_STOOK_SPOTS[s];
      if (Math.hypot(wx - sx, wz - sz) <= 0.48) {
        return true;
      }
    }
    return false;
  };

  for (let r = 0; r < rows; r++) {
    const wz = minZ + (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const wx = minX + (c + 0.5) * cellSize;
      const idx = r * cols + c;

      const f = sampleGladeField(wx, wz);
      groundY[idx] = raycastExactStoneTop(wx, wz, f.height);

      // 1. Solid building footprints + stone walls
      let blocked =
        isInsideSolidFootprint(wx, wz, 0.38) || distToWalls(wx, wz) < 0.44;

      // Preserve physical open cobblestone walkway across Ostium steps & west of Puteal well
      const inOstiumCobbleLane =
        ((wx >= -2.65 && wx <= -0.15 && wz >= -1.62 && wz <= -1.16) ||
          (wx >= -2.65 && wx <= -1.55 && wz >= -1.86 && wz <= -1.45) ||
          (wx >= -2.65 && wx <= -2.02 && wz >= -2.95 && wz <= -1.45)) &&
        Math.hypot(wx - wellX, wz - wellZ) > 0.90;
      if (inOstiumCobbleLane) {
        blocked = false;
      }

      // 2. Swung wooden Porta gate leaves
      if (
        !blocked &&
        wx >= 0.02 &&
        wx <= 0.58 &&
        wz >= -6.18 &&
        wz <= -5.02
      ) {
        blocked = true;
      }
      if (
        !blocked &&
        wx >= -1.56 &&
        wx <= -1.24 &&
        wz >= -4.98 &&
        wz <= -4.08
      ) {
        blocked = true;
      }
      if (
        !blocked &&
        wx >= 0.16 &&
        wx <= 0.48 &&
        wz >= -4.98 &&
        wz <= -4.08
      ) {
        blocked = true;
      }

      // 3. Courtyard sunken dolia wine jars, Cella barrels/firewood, back-pergola amphorae & Labrum trough
      if (
        !blocked &&
        wx >= 0.96 &&
        wx <= 2.72 &&
        wz >= -3.3 &&
        wz <= -0.65
      ) {
        blocked = true;
      }
      if (
        !blocked &&
        wx >= 2.7 &&
        wx <= 4.72 &&
        wz >= -3.98 &&
        wz <= -2.45
      ) {
        blocked = true;
      }
      if (
        !blocked &&
        wx >= -3.88 &&
        wx <= -2.68 &&
        wz >= -1.68 &&
        wz <= -0.52
      ) {
        blocked = true;
      }
      if (
        !blocked &&
        wx >= -0.05 &&
        wx <= 0.88 &&
        wz >= -3.22 &&
        wz <= -2.5
      ) {
        blocked = true;
      }

      // 4. Terracotta herb pots, pergola corner posts, & hero tree trunks
      if (!blocked) {
        for (let k = 0; k < pointObstacles.length; k++) {
          const [ox, oz, orad] = pointObstacles[k];
          if (Math.hypot(wx - ox, wz - oz) < orad) {
            blocked = true;
            break;
          }
        }
      }

      // 5. 3D Outcrop_Rocks boulders
      if (!blocked && outcropMeshes.length > 0) {
        rayOrig.set(wx, f.height + 2.2, wz);
        raycaster.set(rayOrig, down);
        raycaster.near = 0.01;
        raycaster.far = 3.0;
        const rockHits = raycaster.intersectObjects(outcropMeshes, false);
        if (rockHits.length > 0) {
          blocked = true;
        }
      }

      // 6. Full Campanian farm infrastructure (beds, vine trellises, grain interior, pond, hen-ark, fences, troughs)
      if (!blocked && isBlockedByFarmInfrastructure(wx, wz, 0.20)) {
        blocked = true;
      }

      // 7. Explicitly guarantee all critical agricultural & outbuilding walkways stay walkable = 1
      //    while strictly respecting all solid outbuildings, Plaustrum cart, & raised Hortus beds!
      let inFarmAlley = false;
      const hitSolidFarmObj =
        isInsideOutbuildingSolid(wx, wz) || isInsideHortusBed(wx, wz);

      // (a) Open Porta archway throat
      if (wx >= -1.04 && wx <= -0.06 && wz >= -5.65 && wz <= -4.05) {
        blocked = false;
      }

      if (!hitSolidFarmObj) {
        // (b) Hortus Rusticus cruciform garden alleys (connects north at z = -5.55 to Fabrica apron)
        if (
          (wx >= -6.12 && wx <= -5.48 && wz >= -9.35 && wz <= -5.52) ||
          (wz >= -7.82 && wz <= -7.18 && wx >= -8.45 && wx <= -3.15)
        ) {
          blocked = false;
          inFarmAlley = true;
        }

        // (c) Vinea Jugata 4 vineyard inter-row antes alleys + north/south headlands
        if (
          (wz >= -10.95 &&
            wz <= -4.15 &&
            ((wx >= -9.12 && wx <= -8.60) ||
              (wx >= -10.12 && wx <= -9.60) ||
              (wx >= -11.12 && wx <= -10.60) ||
              (wx >= -12.12 && wx <= -11.60))) ||
          (wx >= -12.35 &&
            wx <= -8.35 &&
            ((wz >= -11.45 && wz <= -10.55) || (wz >= -4.55 && wz <= -3.85)))
        ) {
          blocked = false;
          inFarmAlley = true;
        }

        // (d) Seges reaper's east-west furrow, central entry furrow, north headland & Area threshing floor
        if (
          ((wz >= -15.42 && wz <= -14.88 && wx >= -11.5 && wx <= -3.8) ||
            (wx >= -6.12 && wx <= -5.45 && wz >= -15.42 && wz <= -10.5) ||
            (wz >= -12.75 && wz <= -11.85 && wx >= -11.5 && wx <= -3.8) ||
            Math.hypot(wx - THRESHING_FLOOR.cx, wz - THRESHING_FLOOR.cz) <=
              1.45) &&
          !nearWheatStookOrStraw(wx, wz)
        ) {
          blocked = false;
          inFarmAlley = true;
        }

        // (e) Cancelli Horse/Cattle Paddock gateway & Ovile sheepfold east pass
        if (
          (wz >= -7.95 && wz <= -6.65 && wx >= 5.1 && wx <= 6.2) ||
          (wx >= 5.05 && wx <= 5.68 && wz >= -15.55 && wz <= -14.45)
        ) {
          blocked = false;
          inFarmAlley = true;
        }

        // (f) Hara Pig-pen south gate & swineherd west-side feeding path around paddock north corner
        const hitManger =
          wx >= PADDOCK_MANGER_BOX.minX - 0.16 &&
          wx <= PADDOCK_MANGER_BOX.maxX + 0.16 &&
          wz >= PADDOCK_MANGER_BOX.minZ - 0.16 &&
          wz <= PADDOCK_MANGER_BOX.maxZ + 0.16;
        const hitTrough =
          wx >= PADDOCK_TROUGH_BOX.minX - 0.16 &&
          wx <= PADDOCK_TROUGH_BOX.maxX + 0.16 &&
          wz >= PADDOCK_TROUGH_BOX.minZ - 0.16 &&
          wz <= PADDOCK_TROUGH_BOX.maxZ + 0.16;
        if (
          !hitManger &&
          !hitTrough &&
          ((wx >= 8.15 && wx <= 8.85 && wz >= -3.15 && wz <= -2.25) ||
            (wx >= 5.05 && wx <= 5.34 && wz >= -7.5 && wz <= -2.85) ||
            (wx >= 5.05 && wx <= 8.95 && wz >= -3.65 && wz <= -2.75))
        ) {
          blocked = false;
          inFarmAlley = true;
        }

        // (g) West Horreum granary & Turris Granaria silo corridor + sunny Horreum east stairs landing
        //     (Row #4 stops at VINEYARD_ROW_Z_MIN[3] = -8.15, leaving z <= -8.50 wide open!)
        if (
          (wx >= -12.72 && wx <= -12.18 && wz >= -14.85 && wz <= -10.35) ||
          (wx >= -12.35 &&
            wx <= -11.65 &&
            wz >= -12.45 &&
            wz <= VINEYARD_ROW_Z_MIN[3] - 0.35)
        ) {
          blocked = false;
          inFarmAlley = true;
        }

        // (i) Pistrinum & Furnus west bakehouse flagstone apron (cz = -11.58, apronX = -1.08)
        if (
          wx >= PISTRINUM_FURNUS_BOX.apronX - 0.62 &&
          wx <= PISTRINUM_FURNUS_BOX.minX - 0.28 &&
          wz >= PISTRINUM_FURNUS_BOX.minZ - 0.32 &&
          wz <= PISTRINUM_FURNUS_BOX.maxZ + 0.32
        ) {
          blocked = false;
          inFarmAlley = true;
        }

        // (h) Torcularium south apron, east passage to Apiarium beehives, & Fabrica workbench/forge apron
        const clearMainWalls =
          !isInsideSolidFootprint(wx, wz, 0.34) && distToWalls(wx, wz) >= 0.42;
        if (
          clearMainWalls &&
          ((wx >= -11.35 && wx <= -8.15 && wz >= -4.45 && wz <= -3.78) ||
            (wx >= -8.65 && wx <= -8.15 && wz >= -5.65 && wz <= -0.10) ||
            (wx >= -9.65 && wx <= -8.15 && wz >= -1.15 && wz <= 0.05) ||
            (wx >= -5.92 && wx <= -5.35 && wz >= -5.65 && wz <= -4.25) ||
            (wx >= -8.65 && wx <= -5.35 && wz >= -5.68 && wz <= -5.48))
        ) {
          blocked = false;
          inFarmAlley = true;
        }
      }

      // Close 1-cell outer border so A* stays strictly inside bounds
      if (c === 0 || c === cols - 1 || r === 0 || r === rows - 1) {
        blocked = true;
      }

      walkable[idx] = blocked ? 0 : 1;

      // Natural Roman footpath & farm-alley preference
      const dPath = distToPath(wx, wz);
      const dWall = distToWalls(wx, wz);
      let cellCost = 1.14;
      if (dPath < 0.78) {
        cellCost = 0.86;
      } else if (f.courtyardWeight > 0.45) {
        cellCost = 0.94;
      } else if (inFarmAlley) {
        cellCost = 0.96;
      }
      if (dWall < 0.9) {
        cellCost += (0.9 - dWall) * 1.35;
      }
      if (inGateThroat(wx, wz)) {
        cellCost += 0.55;
      }
      cost[idx] = cellCost;
    }
  }

  const worldToCell = (x: number, z: number): [number, number] => [
    THREE.MathUtils.clamp(Math.floor((x - minX) / cellSize), 0, cols - 1),
    THREE.MathUtils.clamp(Math.floor((z - minZ) / cellSize), 0, rows - 1),
  ];

  const cellToWorld = (c: number, r: number): VillagerWaypoint => ({
    x: minX + (c + 0.5) * cellSize,
    z: minZ + (r + 0.5) * cellSize,
  });

  const isWalkableWorld = (x: number, z: number): boolean => {
    if (
      x <= minX + cellSize ||
      x >= maxX - cellSize ||
      z <= minZ + cellSize ||
      z >= maxZ - cellSize
    ) {
      return false;
    }
    if (isInsideHortusBed(x, z, 0.04) || isInsideOutbuildingSolid(x, z, 0.04)) {
      return false;
    }
    const [c, r] = worldToCell(x, z);
    return walkable[r * cols + c] === 1;
  };

  const findNearestWalkableCell = (c0: number, r0: number): [number, number] => {
    if (walkable[r0 * cols + c0] === 1) return [c0, r0];
    let bestC = c0;
    let bestR = r0;
    let bestDistSq = 1e9;
    for (let rad = 1; rad <= 14; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (
            nc >= 0 &&
            nc < cols &&
            nr >= 0 &&
            nr < rows &&
            walkable[nr * cols + nc] === 1
          ) {
            const dSq = dc * dc + dr * dr;
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              bestC = nc;
              bestR = nr;
            }
          }
        }
      }
      if (bestDistSq < 1e8) return [bestC, bestR];
    }
    return [c0, r0];
  };

  const clampToWalkable = (x: number, z: number): VillagerWaypoint => {
    if (isWalkableWorld(x, z)) return { x, z };
    const [c0, r0] = worldToCell(x, z);
    const [nc, nr] = findNearestWalkableCell(c0, r0);
    return cellToWorld(nc, nr);
  };

  const sampleBilinearGridY = (x: number, z: number): number => {
    const gx = THREE.MathUtils.clamp(
      (x - minX) / cellSize - 0.5,
      0,
      cols - 1.001
    );
    const gz = THREE.MathUtils.clamp(
      (z - minZ) / cellSize - 0.5,
      0,
      rows - 1.001
    );
    const c0 = Math.floor(gx);
    const r0 = Math.floor(gz);
    const c1 = Math.min(cols - 1, c0 + 1);
    const r1 = Math.min(rows - 1, r0 + 1);
    const tx = gx - c0;
    const tz = gz - r0;
    const y00 = groundY[r0 * cols + c0];
    const y10 = groundY[r0 * cols + c1];
    const y01 = groundY[r1 * cols + c0];
    const y11 = groundY[r1 * cols + c1];
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(y00, y10, tx),
      THREE.MathUtils.lerp(y01, y11, tx),
      tz
    );
  };

  const sampleExactFootY = (x: number, z: number): number => {
    if (groundSnapMeshes.length > 0 && isNearHardGround(x, z)) {
      const f = sampleGladeField(x, z);
      return raycastExactStoneTop(x, z, f.height);
    }
    return sampleBilinearGridY(x, z);
  };

  const hasLineOfSight = (
    x0: number,
    z0: number,
    x1: number,
    z1: number
  ): boolean => {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    // Step at 0.04m (finer than any per-frame walk step) so string-pulling NEVER clips a cell corner!
    const steps = Math.max(2, Math.ceil(dist / 0.04));
    const len = Math.max(1e-4, dist);
    const nx = (-(z1 - z0) / len) * 0.12;
    const nz = ((x1 - x0) / len) * 0.12;
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const px = x0 + (x1 - x0) * u;
      const pz = z0 + (z1 - z0) * u;
      if (!isWalkableWorld(px, pz)) return false;
      if (
        !isWalkableWorld(px + nx, pz + nz) ||
        !isWalkableWorld(px - nx, pz - nz)
      ) {
        return false;
      }
    }
    return true;
  };

  // Pre-allocated Binary-Heap A* buffers (zero per-frame heap allocations)
  const gScore = new Float32Array(total);
  const fScore = new Float32Array(total);
  const parent = new Int32Array(total);
  const closed = new Uint16Array(total);
  const inOpen = new Uint16Array(total);
  const heap = new Int32Array(total);
  let searchStamp = 1;

  const DIRS: [number, number, number][] = [
    [1, 0, 1.0],
    [-1, 0, 1.0],
    [0, 1, 1.0],
    [0, -1, 1.0],
    [1, 1, 1.4142],
    [-1, 1, 1.4142],
    [1, -1, 1.4142],
    [-1, -1, 1.4142],
  ];

  const findPath = (
    sx: number,
    sz: number,
    gx: number,
    gz: number,
    avoidPoints: VillagerWaypoint[]
  ): VillagerWaypoint[] => {
    const [scRaw, srRaw] = worldToCell(sx, sz);
    const [gcRaw, grRaw] = worldToCell(gx, gz);
    const [sc, sr] = findNearestWalkableCell(scRaw, srRaw);
    const [gc, gr] = findNearestWalkableCell(gcRaw, grRaw);
    const startIdx = sr * cols + sc;
    const goalIdx = gr * cols + gc;
    if (startIdx === goalIdx) {
      return [isWalkableWorld(gx, gz) ? { x: gx, z: gz } : cellToWorld(gc, gr)];
    }

    searchStamp = (searchStamp + 1) & 0xffff;
    if (searchStamp === 0) {
      closed.fill(0);
      inOpen.fill(0);
      searchStamp = 1;
    }

    let heapLen = 0;
    const pushOpen = (node: number) => {
      heap[heapLen] = node;
      let i = heapLen++;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (fScore[heap[p]] <= fScore[heap[i]]) break;
        const tmp = heap[p];
        heap[p] = heap[i];
        heap[i] = tmp;
        i = p;
      }
    };
    const popOpen = (): number => {
      const top = heap[0];
      const last = heap[--heapLen];
      if (heapLen > 0) {
        heap[0] = last;
        let i = 0;
        while (true) {
          const l = i * 2 + 1;
          const r = l + 1;
          let smallest = i;
          if (l < heapLen && fScore[heap[l]] < fScore[heap[smallest]]) {
            smallest = l;
          }
          if (r < heapLen && fScore[heap[r]] < fScore[heap[smallest]]) {
            smallest = r;
          }
          if (smallest === i) break;
          const tmp = heap[i];
          heap[i] = heap[smallest];
          heap[smallest] = tmp;
          i = smallest;
        }
      }
      return top;
    };

    const octileH = (c: number, r: number): number => {
      const dx = Math.abs(c - gc);
      const dz = Math.abs(r - gr);
      return (dx + dz + (1.4142 - 2.0) * Math.min(dx, dz)) * 0.84;
    };

    gScore[startIdx] = 0;
    fScore[startIdx] = octileH(sc, sr);
    parent[startIdx] = -1;
    inOpen[startIdx] = searchStamp;
    pushOpen(startIdx);

    let bestNode = startIdx;
    let bestH = fScore[startIdx];

    while (heapLen > 0) {
      const curr = popOpen();
      if (curr === goalIdx) {
        bestNode = goalIdx;
        break;
      }
      if (closed[curr] === searchStamp) continue;
      closed[curr] = searchStamp;

      const cr = Math.floor(curr / cols);
      const cc = curr - cr * cols;
      const curH = octileH(cc, cr);
      if (curH < bestH) {
        bestH = curH;
        bestNode = curr;
      }

      for (let d = 0; d < 8; d++) {
        const [dc, dr, stepLen] = DIRS[d];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (walkable[nIdx] === 0 || closed[nIdx] === searchStamp) continue;

        // Strictly prevent diagonal corner-clipping past stone piers, walls, & fences
        if (dc !== 0 && dr !== 0) {
          if (walkable[cr * cols + nc] === 0 || walkable[nr * cols + cc] === 0) {
            continue;
          }
        }

        let crowdPenalty = 0.0;
        if (avoidPoints.length > 0) {
          const nwx = minX + (nc + 0.5) * cellSize;
          const nwz = minZ + (nr + 0.5) * cellSize;
          for (let a = 0; a < avoidPoints.length; a++) {
            const dx = nwx - avoidPoints[a].x;
            const dz = nwz - avoidPoints[a].z;
            const dSq = dx * dx + dz * dz;
            if (dSq < 1.35) {
              crowdPenalty += (1.35 - dSq) * 2.2;
            }
          }
        }

        const tentativeG = gScore[curr] + stepLen * (cost[nIdx] + crowdPenalty);
        if (inOpen[nIdx] !== searchStamp || tentativeG < gScore[nIdx]) {
          parent[nIdx] = curr;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + octileH(nc, nr);
          inOpen[nIdx] = searchStamp;
          pushOpen(nIdx);
        }
      }
    }

    const rawPts: VillagerWaypoint[] = [];
    let trace = bestNode;
    while (trace !== -1 && trace !== startIdx) {
      const tr = Math.floor(trace / cols);
      const tc = trace - tr * cols;
      rawPts.push(cellToWorld(tc, tr));
      trace = parent[trace];
    }
    rawPts.reverse();
    // When starting off-center near a cell corner, route through the current cell center first
    // so diagonal transitions never graze adjacent blocked cell boundaries!
    const startCenter = cellToWorld(sc, sr);
    if (
      rawPts.length > 0 &&
      Math.hypot(sx - startCenter.x, sz - startCenter.z) > 0.04 &&
      !hasLineOfSight(sx, sz, rawPts[0].x, rawPts[0].z)
    ) {
      rawPts.unshift(startCenter);
    }
    if (bestNode === goalIdx && isWalkableWorld(gx, gz)) {
      if (
        rawPts.length === 1 ||
        hasLineOfSight(
          rawPts[rawPts.length - 2].x,
          rawPts[rawPts.length - 2].z,
          gx,
          gz
        )
      ) {
        rawPts[rawPts.length - 1] = { x: gx, z: gz };
      } else {
        rawPts.push({ x: gx, z: gz });
      }
    }
    if (rawPts.length <= 1) return rawPts;

    // String-pull via shoulder-aware line-of-sight for smooth walking arcs
    const smoothed: VillagerWaypoint[] = [];
    let anchorX = sx;
    let anchorZ = sz;
    let idx = 0;
    while (idx < rawPts.length) {
      let furthest = idx;
      for (let probe = rawPts.length - 1; probe > idx; probe--) {
        if (hasLineOfSight(anchorX, anchorZ, rawPts[probe].x, rawPts[probe].z)) {
          furthest = probe;
          break;
        }
      }
      smoothed.push(rawPts[furthest]);
      anchorX = rawPts[furthest].x;
      anchorZ = rawPts[furthest].z;
      idx = furthest + 1;
    }
    return smoothed;
  };

  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cellSize,
    cols,
    rows,
    walkable,
    cost,
    groundY,
    isWalkableWorld,
    clampToWalkable,
    sampleExactFootY,
    findPath,
  };
}

function defaultTaskLookPitch(task: CharacterAnimState): number {
  switch (task) {
    case "tend_vines":
      return -0.18;
    case "hoe_soil":
    case "harvest_reap":
    case "sweep":
    case "crouch_admire":
      return 0.28;
    case "scatter_feed":
    case "groom_beast":
    case "draw_water":
      return 0.2;
    case "inspect_tablet":
      return 0.18;
    default:
      return 0.0;
  }
}

export function createRomanVillagers(
  scene: THREE.Scene,
  anchors: VillaAnchors
): RomanVillagersSystem {
  const group = new THREE.Group();
  group.name = "TinyGladeRomanVillagers";

  const rng = mulberry32(2026079);
  const navGrid = buildVillagerNavGrid(scene, anchors);
  const rigFactory = createRomanCharacterRigFactory();

  const wellXZ: [number, number] = [anchors.wellCenter[0], anchors.wellCenter[2]];

  // ==========================================================================
  // 10 NAMED CAMPANIAN FAMILIA RUSTICA VILLAGERS & AGRICULTURAL SCHEDULES
  // 8 of 10 work across the outer agricultural zones (vines, wheat, kitchen
  // garden, threshing floor, duck pond, horse/cattle paddock, sheep pasture,
  // pig pen); Quintus stays in the courtyard, and only Clara & Marcus
  // occasionally transit the single-token Porta archway!
  // ==========================================================================
  const schedules: VillagerScheduleSpec[] = [
    // 1. Tullius (vindemiator, Vine-Dresser, Beekeeper & Craftsman) — Vinea Jugata, Fabrica forge/workbench, Apiarium hives & Torcularium
    {
      name: "Tullius",
      role: "vindemiator",
      seed: 303,
      walkSpeed: 0.94,
      transitAnim: "walk",
      transitPropVisible: true,
      priority: 6,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Vinea Alley 1 north grapevine pruning",
          x: -8.85,
          z: -6.45,
          lookTarget: [VINEYARD_ROW_X[0], -6.45],
          taskState: "tend_vines",
          duration: [8.5, 11.5],
          propVisible: true,
        },
        {
          label: "Fabrica blacksmith forge & workbench falx sharpening",
          x: FABRICA_BOX.apronX,
          z: FABRICA_BOX.apronZ,
          lookTarget: [FABRICA_BOX.cx, FABRICA_BOX.cz],
          taskState: "tend_vines",
          duration: [8.0, 11.0],
          propVisible: true,
        },
        {
          label: "Apiarium woven-wicker alvearia beehive tending",
          x: APIARIUM_BOX.apronX,
          z: APIARIUM_BOX.apronZ,
          lookTarget: [APIARIUM_BOX.cx, APIARIUM_BOX.cz],
          taskState: "tend_vines",
          duration: [8.0, 11.0],
          propVisible: true,
        },
        {
          label: "Torcularium Trapetum crushed olive-mill check",
          x: -10.18,
          z: -3.96,
          lookTarget: [TORCULARIUM_BOX.trapetumApronX, TORCULARIUM_BOX.cz],
          taskState: "tend_vines",
          duration: [7.5, 10.5],
          propVisible: true,
        },
        {
          label: "Vinea Alley 3 mid trellis vine dressing",
          x: -10.85,
          z: -8.35,
          lookTarget: [VINEYARD_ROW_X[2], -8.35],
          taskState: "tend_vines",
          duration: [8.0, 11.5],
          propVisible: true,
        },
      ],
    },

    // 2. Gaius (agricola, Grain Reaper & Miller) — Seges emmer wheat, Area Triturae, Turris Granaria silo & Pistrinum mill/oven
    {
      name: "Gaius",
      role: "agricola",
      seed: 909,
      walkSpeed: 0.92,
      transitAnim: "walk",
      transitPropVisible: true,
      priority: 6,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Seges east reaper furrow sickle harvest",
          x: -6.20,
          z: -15.12,
          lookTarget: [-6.20, -14.35],
          taskState: "harvest_reap",
          duration: [8.5, 11.5],
          propVisible: true,
        },
        {
          label: "Seges west reaper furrow sickle harvest",
          x: -8.80,
          z: -15.12,
          lookTarget: [-8.80, -15.95],
          taskState: "harvest_reap",
          duration: [8.5, 11.5],
          propVisible: true,
        },
        {
          label: "Area Triturae circular stone threshing floor sweep",
          x: -4.45,
          z: -10.55,
          lookTarget: [THRESHING_FLOOR.cx, THRESHING_FLOOR.cz],
          taskState: "sweep",
          duration: [8.0, 11.0],
          propVisible: true,
        },
        {
          label: "Turris Granaria cylindrical silo modius grain-chute delivery",
          x: GRAIN_SILO_SPOT.apronX,
          z: GRAIN_SILO_SPOT.apronZ,
          lookTarget: [GRAIN_SILO_SPOT.cx, GRAIN_SILO_SPOT.cz],
          taskState: "draw_water",
          duration: [8.0, 10.5],
          propVisible: true,
        },
        {
          label: "Pistrinum & Furnus lava grain mill & bread oven",
          x: PISTRINUM_FURNUS_BOX.apronX,
          z: PISTRINUM_FURNUS_BOX.apronZ,
          lookTarget: [PISTRINUM_FURNUS_BOX.cx, PISTRINUM_FURNUS_BOX.cz],
          taskState: "tend_vines",
          duration: [8.0, 11.0],
          propVisible: true,
        },
      ],
    },

    // 3. Livia (vilica, Estate Housekeeper & Kitchen Gardener) — Hortus cruciform alleys, Furnus bread oven, Compitum shrine & Horreum granary
    {
      name: "Livia",
      role: "vilica",
      seed: 202,
      walkSpeed: 0.88,
      transitAnim: "carry_walk",
      transitPropVisible: true,
      priority: 5,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Hortus Brassica cabbage cruciform alley hoeing",
          x: -6.85,
          z: -7.50,
          lookTarget: [-6.85, -6.65],
          taskState: "hoe_soil",
          duration: [8.0, 11.0],
          propVisible: true,
        },
        {
          label: "Furnus beehive bread oven panis quadratus check",
          x: -1.08,
          z: -11.22,
          lookTarget: [PISTRINUM_FURNUS_BOX.cx, -11.22],
          taskState: "draw_water",
          duration: [7.5, 10.5],
          propVisible: true,
        },
        {
          label: "Compitum Larum wayside shrine household offering",
          x: COMPITUM_SHRINE_SPOT.apronX,
          z: -14.92,
          lookTarget: [COMPITUM_SHRINE_SPOT.cx, COMPITUM_SHRINE_SPOT.cz],
          taskState: "crouch_admire",
          duration: [7.5, 10.5],
          propVisible: true,
        },
        {
          label: "Horreum raised granary stored provisions inspection",
          x: HORREUM_BOX.apronX,
          z: -11.15,
          lookTarget: [HORREUM_BOX.cx, -11.15],
          taskState: "draw_water",
          duration: [8.0, 11.0],
          propVisible: true,
        },
        {
          label: "Hortus Vicia faba bean & leek cruciform alley hoeing",
          x: -5.80,
          z: -8.45,
          lookTarget: [-6.65, -8.45],
          taskState: "hoe_soil",
          duration: [8.0, 11.0],
          propVisible: true,
        },
      ],
    },

    // 4. Rufus (cellarius, Wine & Oil Pressman) — Torcularium Prelum screw & Trapetum mill, Horreum steps, Vinea headland & Cella terrace
    {
      name: "Rufus",
      role: "cellarius",
      seed: 404,
      walkSpeed: 0.92,
      transitAnim: "carry_walk",
      transitPropVisible: true,
      priority: 4,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Torcularium Prelum olive-press screw & beam",
          x: TORCULARIUM_BOX.prelumApronX,
          z: TORCULARIUM_BOX.prelumApronZ,
          lookTarget: [TORCULARIUM_BOX.prelumApronX, TORCULARIUM_BOX.cz],
          taskState: "tend_vines",
          duration: [8.5, 11.5],
          propVisible: true,
        },
        {
          label: "Torcularium Trapetum rotary olive-mill decanting",
          x: TORCULARIUM_BOX.trapetumApronX,
          z: TORCULARIUM_BOX.trapetumApronZ,
          lookTarget: [TORCULARIUM_BOX.trapetumApronX, TORCULARIUM_BOX.cz],
          taskState: "draw_water",
          duration: [8.0, 10.5],
          propVisible: true,
        },
        {
          label: "Horreum storehouse steps amphora & sack delivery",
          x: HORREUM_BOX.apronX,
          z: HORREUM_BOX.apronZ,
          lookTarget: [HORREUM_BOX.cx, HORREUM_BOX.cz],
          taskState: "draw_water",
          duration: [8.0, 11.0],
          propVisible: true,
        },
        {
          label: "Vinea south vintage basket headland",
          x: -10.35,
          z: -10.80,
          lookTarget: [VINEYARD_ROW_X[1], -10.20],
          taskState: "draw_water",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Outer Cella sunny amphora terrace",
          x: 2.75,
          z: -5.85,
          lookTarget: [3.15, -4.85],
          taskState: "draw_water",
          duration: [7.5, 10.5],
          propVisible: true,
        },
      ],
    },

    // 5. Clara (aquaria, Water-Bearer, Poultry Maid & Market Gardener) — Piscina pond, Gallinarium hen-ark, Hortus alley, Puteal well & Porticus
    {
      name: "Clara",
      role: "aquaria",
      seed: 505,
      walkSpeed: 0.94,
      transitAnim: "carry_walk",
      transitPropVisible: true,
      priority: 7,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Piscina duck & goose pond grain feeding",
          x: 0.18,
          z: -7.75,
          lookTarget: [1.55, -8.25],
          taskState: "scatter_feed",
          duration: [9.0, 11.5],
          propVisible: true,
        },
        {
          label: "Gallinarium hen-ark poultry grain toss",
          x: 3.25,
          z: -6.45,
          lookTarget: [3.75, -6.95],
          taskState: "scatter_feed",
          duration: [8.5, 11.0],
          propVisible: true,
        },
        {
          label: "Hortus Porrum leek & garlic cruciform alley hoeing",
          x: -4.55,
          z: -7.50,
          lookTarget: [-4.55, -6.65],
          taskState: "hoe_soil",
          duration: [8.0, 10.5],
          propVisible: true,
        },
        {
          label: "Courtyard Puteal well water drawing",
          x: -2.25,
          z: -2.42,
          lookTarget: wellXZ,
          taskState: "draw_water",
          duration: [7.5, 9.5],
          propVisible: true,
        },
        {
          label: "Tuscan Porticus courtyard sweep",
          x: 1.15,
          z: -3.68,
          lookTarget: [1.15, -2.35],
          taskState: "sweep",
          duration: [7.5, 9.5],
          propVisible: true,
        },
      ],
    },

    // 6. Silvanus (pastor, Shepherd & Goatherd) — southeast Ovile & Caprile sheep/goat pasture & wayside Compitum shrine
    {
      name: "Silvanus",
      role: "pastor",
      seed: 606,
      walkSpeed: 0.88,
      transitAnim: "walk",
      transitPropVisible: true,
      priority: 5,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Ovile wattle sheepfold & milking stool",
          x: 3.78,
          z: -13.85,
          lookTarget: [SHEEP_MILKING_SPOT.stoolX, SHEEP_MILKING_SPOT.stoolZ],
          taskState: "groom_beast",
          duration: [8.5, 11.5],
          propVisible: true,
        },
        {
          label: "Caprile mossy limestone goat ledges",
          x: 5.55,
          z: -14.20,
          lookTarget: [6.75, -14.35],
          taskState: "groom_beast",
          duration: [8.0, 11.0],
          propVisible: true,
        },
        {
          label: "West pasture flock watch with pedum crook",
          x: 1.35,
          z: -15.25,
          lookTarget: [3.25, -15.65],
          taskState: "idle",
          duration: [7.5, 9.5],
          propVisible: true,
        },
        {
          label: "South pasture greeting the flock",
          x: 4.85,
          z: -16.45,
          lookTarget: [2.85, -15.45],
          taskState: "wave",
          duration: [7.5, 9.5],
          propVisible: true,
        },
        {
          label: "Compitum Larum wayside shrine rustic salute",
          x: -1.76,
          z: -15.55,
          lookTarget: [COMPITUM_SHRINE_SPOT.cx, COMPITUM_SHRINE_SPOT.cz],
          taskState: "wave",
          duration: [7.5, 9.5],
          propVisible: true,
        },
      ],
    },

    // 7. Statius (bubulcus, Horse-Groom, Ox-Herdsman & Swineherd) — Cancelli paddock & Hara pig pen
    {
      name: "Statius",
      role: "bubulcus",
      seed: 1010,
      walkSpeed: 0.90,
      transitAnim: "walk",
      transitPropVisible: true,
      priority: 6,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Cancelli praesepe hay manger horse & ox currying",
          x: 8.45,
          z: -5.62,
          lookTarget: [PADDOCK_MANGER_BOX.cx, PADDOCK_MANGER_BOX.cz],
          taskState: "groom_beast",
          duration: [9.0, 11.5],
          propVisible: true,
        },
        {
          label: "Cancelli sunny paddock Podolian cattle grooming",
          x: 9.45,
          z: -8.25,
          lookTarget: [10.35, -7.85],
          taskState: "groom_beast",
          duration: [8.5, 11.0],
          propVisible: true,
        },
        {
          label: "Cancelli oak alveus water trough check",
          x: 6.55,
          z: -8.88,
          lookTarget: [PADDOCK_TROUGH_BOX.cx, PADDOCK_TROUGH_BOX.cz],
          taskState: "draw_water",
          duration: [7.5, 9.5],
          propVisible: true,
        },
        {
          label: "Cancelli south paddock grazing check",
          x: 8.15,
          z: -10.55,
          lookTarget: [9.25, -9.85],
          taskState: "groom_beast",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Hara oak-shade wattle pig pen acorn feeding",
          x: 8.45,
          z: -2.98,
          lookTarget: [PIG_WALLOW.troughX, PIG_WALLOW.troughZ],
          taskState: "scatter_feed",
          duration: [8.5, 11.5],
          propVisible: true,
        },
      ],
    },

    // 8. Marcus (vilicus, Estate Steward) — supervisory wax-tablet ledger audits across Horreum, Torcularium, Pistrinum, Cancelli & Cella
    {
      name: "Marcus",
      role: "vilicus",
      seed: 101,
      walkSpeed: 0.96,
      transitAnim: "walk",
      transitPropVisible: true,
      priority: 8,
      startStationIdx: 0,
      startInTransit: true,
      stations: [
        {
          label: "Horreum raised granary wax-tablet ledger audit",
          x: HORREUM_BOX.apronX,
          z: -9.85,
          lookTarget: [HORREUM_BOX.cx, -9.85],
          taskState: "inspect_tablet",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Torcularium olive-press yield tally",
          x: -8.85,
          z: -4.05,
          lookTarget: [TORCULARIUM_BOX.cx, TORCULARIUM_BOX.cz],
          taskState: "inspect_tablet",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Pistrinum & Furnus mill & bakehouse audit",
          x: -1.14,
          z: -11.92,
          lookTarget: [PISTRINUM_FURNUS_BOX.cx, -11.92],
          taskState: "inspect_tablet",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Cancelli paddock gate livestock inspection",
          x: 5.18,
          z: -7.35,
          lookTarget: [6.45, -7.35],
          taskState: "inspect_tablet",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Courtyard Cella sunken dolia inventory",
          x: 2.15,
          z: -3.58,
          lookTarget: [2.15, -2.20],
          taskState: "inspect_tablet",
          duration: [7.5, 10.0],
          propVisible: true,
        },
      ],
    },

    // 9. Quintus (dominus, Visiting Landowner) — stays inside courtyard, Porticus & Trichila pergola (zero Porta traffic!)
    {
      name: "Quintus",
      role: "dominus",
      seed: 707,
      walkSpeed: 0.82,
      transitAnim: "walk",
      transitPropVisible: true,
      priority: 9,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Tuscan Porticus scroll reading",
          x: 0.18,
          z: -3.78,
          lookTarget: [0.95, -1.75],
          taskState: "inspect_tablet",
          duration: [8.0, 10.5],
          propVisible: true,
        },
        {
          label: "Trichila grapevine pergola shade",
          x: -3.35,
          z: -2.35,
          lookTarget: [-1.05, -2.42],
          taskState: "idle",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Ostium front steps admiring courtyard",
          x: -1.45,
          z: -1.42,
          lookTarget: [-0.85, -3.20],
          taskState: "idle",
          duration: [7.5, 10.0],
          propVisible: true,
        },
      ],
    },

    // 10. Camilla (puella, Freeborn Villa Child with Golden Bulla) — duck pond, lamb pasture, wayside shrine & poppy border
    {
      name: "Camilla",
      role: "puella",
      seed: 808,
      walkSpeed: 1.16,
      transitAnim: "walk",
      transitPropVisible: true,
      priority: 3,
      startStationIdx: 0,
      startInTransit: false,
      stations: [
        {
          label: "Piscina bank admiring ducklings & geese",
          x: 0.15,
          z: -9.25,
          lookTarget: [2.15, -8.75],
          taskState: "crouch_admire",
          duration: [7.5, 10.0],
          propVisible: true,
        },
        {
          label: "Ovile pasture edge waving at woolly lambs",
          x: -0.35,
          z: -12.85,
          lookTarget: [1.45, -13.65],
          taskState: "wave",
          duration: [7.5, 9.5],
          propVisible: true,
        },
        {
          label: "Compitum Larum wayside shrine garlands",
          x: -1.86,
          z: -14.32,
          lookTarget: [COMPITUM_SHRINE_SPOT.cx, COMPITUM_SHRINE_SPOT.cz],
          taskState: "crouch_admire",
          duration: [7.5, 9.5],
          propVisible: true,
        },
        {
          label: "Hortus south poppy & butterfly border",
          x: -3.15,
          z: -9.45,
          lookTarget: [-4.25, -8.85],
          taskState: "crouch_admire",
          duration: [7.5, 10.0],
          propVisible: true,
        },
      ],
    },
  ];

  const villagerCount = schedules.length; // 10

  // Soft #2c1c30 elliptical ground-contact shadow puddles (+0.02m above ground)
  const shadowGeo = new THREE.PlaneGeometry(1.0, 1.0);
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = createVillagerContactShadowMaterial();
  const shadowInst = new THREE.InstancedMesh(
    shadowGeo,
    shadowMat,
    villagerCount
  );
  shadowInst.name = "VillagerContactShadows";
  shadowInst.frustumCulled = false;
  shadowInst.renderOrder = 1;
  shadowInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const shadowStrengthArr = new Float32Array(villagerCount);
  const shadowStrengthAttr = new THREE.InstancedBufferAttribute(
    shadowStrengthArr,
    1
  );
  shadowStrengthAttr.setUsage(THREE.DynamicDrawUsage);
  shadowGeo.setAttribute("aShadowStrength", shadowStrengthAttr);
  group.add(shadowInst);

  const agents: VillagerAgent[] = [];

  for (let i = 0; i < villagerCount; i++) {
    const spec = schedules[i];
    const actor = rigFactory.createActor(spec.role, spec.seed);
    actor.root.name = `RomanVillager_${spec.name}_${spec.role}`;
    group.add(actor.root);

    // Guarantee every station coordinate sits cleanly on a walkable NavGrid cell
    const validatedStations = spec.stations.map((st) => {
      const snapped = navGrid.clampToWalkable(st.x, st.z);
      return {
        ...st,
        x: snapped.x,
        z: snapped.z,
      };
    });

    const st0 = validatedStations[spec.startStationIdx];
    const initFootY = navGrid.sampleExactFootY(st0.x, st0.z);
    const initYaw = Math.atan2(
      st0.lookTarget[0] - st0.x,
      st0.lookTarget[1] - st0.z
    );
    const [dMin, dMax] = st0.duration;
    const initDur = dMin + rng() * (dMax - dMin);

    const agent: VillagerAgent = {
      index: i,
      name: spec.name,
      role: spec.role,
      actor,
      walkSpeed: spec.walkSpeed,
      transitAnim: spec.transitAnim,
      transitPropVisible: spec.transitPropVisible,
      priority: spec.priority,
      stations: validatedStations,
      stationIdx: spec.startStationIdx,

      x: st0.x,
      y: initFootY,
      z: st0.z,
      lastSnapX: st0.x,
      lastSnapZ: st0.z,
      yaw: initYaw,
      currentSpeed: 0,
      stridePhase: rng() * Math.PI * 2,
      phase: rng() * Math.PI * 2,
      animTime: rng() * 12.0,

      mode: "station",
      // Stagger initial timer (< 2.2s) so after 3.0s pre-warm all station workers remain actively mid-labor on Frame 0!
      stateTimer: rng() * 1.8,
      stateDuration: initDur,
      waypoints: [],
      wpIdx: 0,
      repathCooldown: 0,

      waitingForGate: false,
      progressAnchorX: st0.x,
      progressAnchorZ: st0.z,
      stuckTimer: 0,
      ghostPassTimer: 0,

      chatPartnerIdx: -1,
      waveTimer: 0,
      waveTargetIdx: -1,

      lookYaw: 0,
      lookPitch: defaultTaskLookPitch(st0.taskState),
      targetLookYaw: 0,
      targetLookPitch: defaultTaskLookPitch(st0.taskState),
      propVisible: st0.propVisible,
    };

    actor.setPropVisible(agent.propVisible);
    actor.root.position.set(agent.x, agent.y, agent.z);
    actor.root.rotation.set(0, agent.yaw, 0);
    agents.push(agent);
  }

  const avoidScratch: VillagerWaypoint[] = [];
  const planNextStation = (v: VillagerAgent) => {
    let chosenIdx = (v.stationIdx + 1) % v.stations.length;
    for (let step = 1; step <= v.stations.length; step++) {
      const candIdx = (v.stationIdx + step) % v.stations.length;
      const cand = v.stations[candIdx];
      let crowded = false;
      for (let j = 0; j < agents.length; j++) {
        if (j === v.index) continue;
        const other = agents[j];
        if (Math.hypot(other.x - cand.x, other.z - cand.z) < 1.02) {
          crowded = true;
          break;
        }
        const otherGoal = other.stations[other.stationIdx];
        if (Math.hypot(otherGoal.x - cand.x, otherGoal.z - cand.z) < 0.98) {
          crowded = true;
          break;
        }
      }
      if (!crowded) {
        chosenIdx = candIdx;
        break;
      }
    }

    v.stationIdx = chosenIdx;
    const goal = v.stations[chosenIdx];

    avoidScratch.length = 0;
    for (let j = 0; j < agents.length; j++) {
      if (j === v.index) continue;
      if (agents[j].mode !== "transit") {
        avoidScratch.push({ x: agents[j].x, z: agents[j].z });
      }
    }

    const path = navGrid.findPath(v.x, v.z, goal.x, goal.z, avoidScratch);
    v.waypoints = path.length > 0 ? path : [{ x: goal.x, z: goal.z }];
    v.wpIdx = 0;
    v.mode = "transit";
    v.stateTimer = 0;
    v.stateDuration = 60.0;
    v.repathCooldown = 1.0;
    v.waitingForGate = false;
    v.progressAnchorX = v.x;
    v.progressAnchorZ = v.z;
    v.stuckTimer = 0;
    if (v.propVisible !== v.transitPropVisible) {
      v.propVisible = v.transitPropVisible;
      v.actor.setPropVisible(v.propVisible);
    }
  };

  for (let i = 0; i < villagerCount; i++) {
    if (schedules[i].startInTransit) {
      planNextStation(agents[i]);
    }
  }

  scene.add(group);

  // Polite off-centerline Porta archway waiting spots (outside & inside courtyard)
  const gateWaitOutside = navGrid.clampToWalkable(-1.55, -6.45);
  const gateWaitInside = navGrid.clampToWalkable(-1.75, -3.65);
  let gateHolderIdx = -1;
  let gateHoldTimer = 0;
  let gateHolderEntered = false;

  // Per-pair cooldowns for occasional brief Roman greetings & passing waves
  const chatPairCooldown = new Float32Array(villagerCount * villagerCount);
  const wavePairCooldown = new Float32Array(villagerCount * villagerCount);
  for (let i = 0; i < chatPairCooldown.length; i++) {
    // Keep opening 18-32s focused 100% on farm work & walking without premature chats
    chatPairCooldown[i] = 18.0 + rng() * 14.0;
    wavePairCooldown[i] = 2.0 + rng() * 4.0;
  }

  const MIN_PEER_SEP = 0.66;
  const STEER_RADIUS = 1.55;
  const CHAT_TRIGGER_DIST = 1.45;
  const CHAT_COOLDOWN_SEC = 42.0;
  const LOOK_IK_DIST = 3.2;

  const shadowDummy = new THREE.Object3D();
  const activeFeedBroadcasts: ActiveFeedBroadcast[] = [];

  const buildPoseInput = (
    animState: CharacterAnimState,
    v: VillagerAgent
  ): CharacterPoseInput => ({
    anim: animState,
    time: v.animTime,
    moveSpeed: v.currentSpeed,
    lookYaw: v.lookYaw,
    lookPitch: v.lookPitch,
    phase: v.phase,
  });

  let currentSunIntensity = 3.0;

  const tryAdvancePosition = (
    v: VillagerAgent,
    moveDirX: number,
    moveDirZ: number,
    dirX: number,
    dirZ: number,
    stepDist: number
  ): [number, number, boolean] => {
    const candX = v.x + moveDirX * stepDist;
    const candZ = v.z + moveDirZ * stepDist;
    if (navGrid.isWalkableWorld(candX, candZ)) {
      v.x = candX;
      v.z = candZ;
      return [moveDirX, moveDirZ, true];
    }

    const pureX = v.x + dirX * stepDist;
    const pureZ = v.z + dirZ * stepDist;
    if (navGrid.isWalkableWorld(pureX, pureZ)) {
      v.x = pureX;
      v.z = pureZ;
      return [dirX, dirZ, true];
    }

    // Wall-slide fallbacks along X, Z, or +/-45 deg diagonals so narrow-alley sidesteps never stall
    if (Math.abs(moveDirX) > 1e-3 && navGrid.isWalkableWorld(candX, v.z)) {
      v.x = candX;
      return [Math.sign(moveDirX), 0, true];
    }
    if (Math.abs(moveDirZ) > 1e-3 && navGrid.isWalkableWorld(v.x, candZ)) {
      v.z = candZ;
      return [0, Math.sign(moveDirZ), true];
    }
    if (Math.abs(dirX) > 1e-3 && navGrid.isWalkableWorld(pureX, v.z)) {
      v.x = pureX;
      return [Math.sign(dirX), 0, true];
    }
    if (Math.abs(dirZ) > 1e-3 && navGrid.isWalkableWorld(v.x, pureZ)) {
      v.z = pureZ;
      return [0, Math.sign(dirZ), true];
    }
    const leftDiagX = dirX * 0.7071 + dirZ * 0.7071;
    const leftDiagZ = dirZ * 0.7071 - dirX * 0.7071;
    if (
      navGrid.isWalkableWorld(
        v.x + leftDiagX * stepDist,
        v.z + leftDiagZ * stepDist
      )
    ) {
      v.x += leftDiagX * stepDist;
      v.z += leftDiagZ * stepDist;
      return [leftDiagX, leftDiagZ, true];
    }
    const rightDiagX = dirX * 0.7071 - dirZ * 0.7071;
    const rightDiagZ = dirZ * 0.7071 + dirX * 0.7071;
    if (
      navGrid.isWalkableWorld(
        v.x + rightDiagX * stepDist,
        v.z + rightDiagZ * stepDist
      )
    ) {
      v.x += rightDiagX * stepDist;
      v.z += rightDiagZ * stepDist;
      return [rightDiagX, rightDiagZ, true];
    }

    return [dirX, dirZ, false];
  };

  const stepSimulation = (dt: number) => {
    if (dt > 0) {
      for (let k = 0; k < chatPairCooldown.length; k++) {
        if (chatPairCooldown[k] > 0) {
          chatPairCooldown[k] = Math.max(0, chatPairCooldown[k] - dt);
        }
        if (wavePairCooldown[k] > 0) {
          wavePairCooldown[k] = Math.max(0, wavePairCooldown[k] - dt);
        }
      }

      // ----------------------------------------------------------------------
      // 1. SINGLE-TOKEN PORTA ARCHWAY RESERVATION MAINTENANCE
      // ----------------------------------------------------------------------
      if (gateHolderIdx !== -1) {
        gateHoldTimer += dt;
        const holder = agents[gateHolderIdx];
        const insideNow = holder ? inGateThroat(holder.x, holder.z) : false;
        if (insideNow) {
          gateHolderEntered = true;
        }
        const shouldRelease =
          !holder ||
          holder.mode !== "transit" ||
          gateHoldTimer >= 3.5 ||
          (gateHolderEntered && !insideNow) ||
          (!gateHolderEntered && gateHoldTimer >= 2.0);
        if (shouldRelease) {
          gateHolderIdx = -1;
          gateHoldTimer = 0;
          gateHolderEntered = false;
        }
      }

      if (gateHolderIdx === -1) {
        for (let i = 0; i < villagerCount; i++) {
          const a = agents[i];
          if (a.mode === "transit" && inGateThroat(a.x, a.z)) {
            gateHolderIdx = i;
            gateHoldTimer = 0;
            gateHolderEntered = true;
            break;
          }
        }
      }

      // ----------------------------------------------------------------------
      // 2. SPONTANEOUS ROMAN CONVERSATIONS (at most 1 pair, strictly on open ground)
      // ----------------------------------------------------------------------
      let activeChatAgents = 0;
      for (let i = 0; i < villagerCount; i++) {
        if (agents[i].mode === "chat") activeChatAgents++;
      }

      for (let i = 0; i < villagerCount && activeChatAgents === 0; i++) {
        const a = agents[i];
        if (
          a.mode === "chat" ||
          a.waitingForGate ||
          a.ghostPassTimer > 0 ||
          isInNarrowWorkZone(a.x, a.z)
        ) {
          continue;
        }
        const aEligible =
          a.mode === "transit" ||
          a.stations[a.stationIdx].taskState === "idle" ||
          a.stations[a.stationIdx].taskState === "inspect_tablet";
        if (!aEligible) continue;

        for (let j = i + 1; j < villagerCount; j++) {
          const b = agents[j];
          if (
            b.mode === "chat" ||
            b.waitingForGate ||
            b.ghostPassTimer > 0 ||
            isInNarrowWorkZone(b.x, b.z)
          ) {
            continue;
          }
          const bEligible =
            b.mode === "transit" ||
            b.stations[b.stationIdx].taskState === "idle" ||
            b.stations[b.stationIdx].taskState === "inspect_tablet";
          if (!bEligible) continue;

          const pairIdx = i * villagerCount + j;
          if (chatPairCooldown[pairIdx] > 0) continue;

          const dist = Math.hypot(b.x - a.x, b.z - a.z);
          if (dist <= CHAT_TRIGGER_DIST && dist >= 0.72) {
            if (a.mode === "station" && b.mode === "station" && dist > 1.25) {
              continue;
            }
            const chatDur = 2.8 + rng() * 1.4;
            a.mode = "chat";
            b.mode = "chat";
            a.chatPartnerIdx = j;
            b.chatPartnerIdx = i;
            a.stateTimer = 0;
            b.stateTimer = 0;
            a.stateDuration = chatDur;
            b.stateDuration = chatDur;
            a.waveTimer = 0;
            b.waveTimer = 0;
            chatPairCooldown[pairIdx] = CHAT_COOLDOWN_SEC + chatDur;
            chatPairCooldown[j * villagerCount + i] =
              CHAT_COOLDOWN_SEC + chatDur;
            activeChatAgents = 2;
            break;
          }
        }
      }

      // ----------------------------------------------------------------------
      // 3. ADVANCE A* NAVIGATION, RIGHT-HAND STEERING, GATE TOKEN & WATCHDOG
      // ----------------------------------------------------------------------
      for (let i = 0; i < villagerCount; i++) {
        const v = agents[i];
        v.stateTimer += dt;
        v.animTime += dt;
        if (v.repathCooldown > 0) {
          v.repathCooldown = Math.max(0, v.repathCooldown - dt);
        }
        if (v.waveTimer > 0) {
          v.waveTimer = Math.max(0, v.waveTimer - dt);
        }
        if (v.ghostPassTimer > 0) {
          v.ghostPassTimer = Math.max(0, v.ghostPassTimer - dt);
        }

        if (v.mode === "chat") {
          v.waitingForGate = false;
          const partner =
            v.chatPartnerIdx >= 0 ? agents[v.chatPartnerIdx] : null;
          v.currentSpeed = THREE.MathUtils.lerp(
            v.currentSpeed,
            0,
            Math.min(1, dt * 8.5)
          );
          if (partner && partner.mode === "chat") {
            const dx = partner.x - v.x;
            const dz = partner.z - v.z;
            const d = Math.hypot(dx, dz);
            const faceYaw = Math.atan2(dx, dz);
            v.yaw += wrapAngleDiff(v.yaw, faceYaw) * Math.min(1, dt * 6.5);

            if (d < 0.86 && d > 1e-4) {
              const push = (0.86 - d) * Math.min(1, dt * 3.0) * 0.5;
              const nx = v.x - (dx / d) * push;
              const nz = v.z - (dz / d) * push;
              if (navGrid.isWalkableWorld(nx, nz)) {
                v.x = nx;
                v.z = nz;
              }
            }
          }

          if (
            v.stateTimer >= v.stateDuration ||
            !partner ||
            partner.mode !== "chat"
          ) {
            v.chatPartnerIdx = -1;
            if (v.waypoints.length > 0 && v.wpIdx < v.waypoints.length) {
              v.mode = "transit";
              v.stateTimer = 0;
              v.stateDuration = 60.0;
              v.progressAnchorX = v.x;
              v.progressAnchorZ = v.z;
              v.stuckTimer = 0;
              if (v.propVisible !== v.transitPropVisible) {
                v.propVisible = v.transitPropVisible;
                v.actor.setPropVisible(v.propVisible);
              }
            } else {
              planNextStation(v);
            }
          }
        } else if (v.mode === "station") {
          v.waitingForGate = false;
          const st = v.stations[v.stationIdx];
          if (v.propVisible !== st.propVisible) {
            v.propVisible = st.propVisible;
            v.actor.setPropVisible(v.propVisible);
          }
          v.currentSpeed = THREE.MathUtils.lerp(
            v.currentSpeed,
            0,
            Math.min(1, dt * 9.0)
          );
          const targetYaw = Math.atan2(
            st.lookTarget[0] - v.x,
            st.lookTarget[1] - v.z
          );
          v.yaw += wrapAngleDiff(v.yaw, targetYaw) * Math.min(1, dt * 5.4);

          if (v.stateTimer >= v.stateDuration) {
            planNextStation(v);
          }
        } else {
          // mode === "transit"
          if (v.wpIdx >= v.waypoints.length) {
            const st = v.stations[v.stationIdx];
            const [dMin, dMax] = st.duration;
            v.mode = "station";
            v.waitingForGate = false;
            v.stateTimer = 0;
            v.stateDuration = dMin + rng() * (dMax - dMin);
            v.propVisible = st.propVisible;
            v.actor.setPropVisible(v.propVisible);
            continue;
          }

          const wp = v.waypoints[v.wpIdx];
          const toWpX = wp.x - v.x;
          const toWpZ = wp.z - v.z;
          const distWp = Math.hypot(toWpX, toWpZ);
          const isFinalWp = v.wpIdx === v.waypoints.length - 1;
          // Keep intermediate waypoint radius (0.12m) strictly < half-cell (0.17m) so agents
          // never pop a corner waypoint before physically entering the turning cell!
          const arriveRadius = isFinalWp ? 0.14 : 0.12;

          if (distWp <= arriveRadius) {
            v.wpIdx++;
            if (v.wpIdx >= v.waypoints.length) {
              const st = v.stations[v.stationIdx];
              const [dMin, dMax] = st.duration;
              v.mode = "station";
              v.waitingForGate = false;
              v.stateTimer = 0;
              v.stateDuration = dMin + rng() * (dMax - dMin);
              v.propVisible = st.propVisible;
              v.actor.setPropVisible(v.propVisible);
            }
            continue;
          }

          const dirX = toWpX / Math.max(1e-5, distWp);
          const dirZ = toWpZ / Math.max(1e-5, distWp);

          // Check single-token Porta archway reservation before stepping into throat
          const approachingGate =
            inGateThroat(v.x, v.z) ||
            (distWp < 1.45 && inGateThroat(wp.x, wp.z)) ||
            inGateThroat(v.x + dirX * 0.72, v.z + dirZ * 0.72);

          if (approachingGate) {
            if (gateHolderIdx === -1) {
              gateHolderIdx = i;
              gateHoldTimer = 0;
              gateHolderEntered = inGateThroat(v.x, v.z);
              v.waitingForGate = false;
            } else if (gateHolderIdx !== i) {
              // Politely step off the centerline and pause in "idle" until gateHolderIdx exits
              const wasWaiting = v.waitingForGate;
              v.waitingForGate = true;
              const waitSpot = v.z < -5.05 ? gateWaitOutside : gateWaitInside;
              const wDx = waitSpot.x - v.x;
              const wDz = waitSpot.z - v.z;
              const wDist = Math.hypot(wDx, wDz);

              if (wDist > 0.22) {
                const wDirX = wDx / wDist;
                const wDirZ = wDz / wDist;
                v.currentSpeed = THREE.MathUtils.lerp(
                  v.currentSpeed,
                  v.walkSpeed * 0.76,
                  Math.min(1, dt * 7.5)
                );
                const step = Math.min(wDist, v.currentSpeed * dt);
                const [usedX, usedZ] = tryAdvancePosition(
                  v,
                  wDirX,
                  wDirZ,
                  wDirX,
                  wDirZ,
                  step
                );
                const yawWait = Math.atan2(usedX, usedZ);
                v.yaw += wrapAngleDiff(v.yaw, yawWait) * Math.min(1, dt * 8.0);
                v.stridePhase +=
                  (v.currentSpeed / Math.max(0.75, v.actor.heightScale)) *
                  dt *
                  4.6;
              } else {
                v.currentSpeed = THREE.MathUtils.lerp(
                  v.currentSpeed,
                  0,
                  Math.min(1, dt * 8.5)
                );
                const faceGateYaw = Math.atan2(-0.55 - v.x, -5.05 - v.z);
                v.yaw +=
                  wrapAngleDiff(v.yaw, faceGateYaw) * Math.min(1, dt * 6.0);
              }

              if (!wasWaiting) {
                v.repathCooldown = 0;
              }
              v.progressAnchorX = v.x;
              v.progressAnchorZ = v.z;
              v.stuckTimer = 0;
              continue;
            }
          }

          if (v.waitingForGate) {
            // Gate just released: refresh path cleanly from side-waiting spot to goal
            v.waitingForGate = false;
            const goal = v.stations[v.stationIdx];
            const fresh = navGrid.findPath(v.x, v.z, goal.x, goal.z, []);
            if (fresh.length > 0) {
              v.waypoints = fresh;
              v.wpIdx = 0;
            }
            v.progressAnchorX = v.x;
            v.progressAnchorZ = v.z;
            v.stuckTimer = 0;
          }

          // Velocity-space right-hand pedestrian sidestep (`right = (-dirZ, +dirX)`)
          // NEVER brakes to 0 from peer proximity (`yieldFactor >= 0.48` always)!
          let steerX = 0;
          let steerZ = 0;
          let yieldFactor = 1.0;

          if (v.ghostPassTimer <= 0) {
            const rightX = -dirZ;
            const rightZ = dirX;

            for (let j = 0; j < villagerCount; j++) {
              if (j === i) continue;
              const other = agents[j];
              if (other.ghostPassTimer > 0) continue;

              const toOtherX = other.x - v.x;
              const toOtherZ = other.z - v.z;
              const d = Math.hypot(toOtherX, toOtherZ);
              if (d >= STEER_RADIUS || d < 1e-5) continue;

              const ux = toOtherX / d;
              const uz = toOtherZ / d;
              const ahead = ux * dirX + uz * dirZ;
              const prox = 1.0 - d / STEER_RADIUS;

              // Radial repulsion away from peer
              steerX += -ux * 0.85 * prox;
              steerZ += -uz * 0.85 * prox;

              // Strong right-hand lane sidestep when peer is oncoming or ahead (`ahead > -0.15`)
              if (ahead > -0.15) {
                const laneWeight = prox * 1.45;
                steerX += rightX * laneWeight;
                steerZ += rightZ * laneWeight;
              }

              // Gentle slowdown (strictly clamped >= 0.48!) when passing closely
              if (d < 1.15 && ahead > 0.35) {
                const softSpeedScale = THREE.MathUtils.clamp(
                  0.48 + (d / 1.15) * 0.52,
                  0.48,
                  1.0
                );
                yieldFactor = Math.min(yieldFactor, softSpeedScale);

                if (
                  other.mode !== "transit" &&
                  d < 0.92 &&
                  v.repathCooldown <= 0
                ) {
                  const goal = v.stations[v.stationIdx];
                  avoidScratch.length = 0;
                  for (let m = 0; m < villagerCount; m++) {
                    if (m !== i && agents[m].mode !== "transit") {
                      avoidScratch.push({ x: agents[m].x, z: agents[m].z });
                    }
                  }
                  const detour = navGrid.findPath(
                    v.x,
                    v.z,
                    goal.x,
                    goal.z,
                    avoidScratch
                  );
                  if (detour.length > 0) {
                    v.waypoints = detour;
                    v.wpIdx = 0;
                  }
                  v.repathCooldown = 1.8;
                }
              }
            }
          }

          yieldFactor = Math.max(0.48, yieldFactor);

          let moveDirX = dirX + steerX;
          let moveDirZ = dirZ + steerZ;
          const moveLen = Math.hypot(moveDirX, moveDirZ);
          if (moveLen > 1e-4) {
            moveDirX /= moveLen;
            moveDirZ /= moveLen;
          } else {
            moveDirX = dirX;
            moveDirZ = dirZ;
          }

          const approachSlow = isFinalWp
            ? THREE.MathUtils.clamp(distWp / 0.52, 0.48, 1.0)
            : 1.0;
          const desiredSpeed = v.walkSpeed * approachSlow * yieldFactor;
          v.currentSpeed = THREE.MathUtils.lerp(
            v.currentSpeed,
            desiredSpeed,
            Math.min(1, dt * 8.0)
          );

          const stepDist = Math.min(distWp, v.currentSpeed * dt);
          const [usedDirX, usedDirZ, moved] = tryAdvancePosition(
            v,
            moveDirX,
            moveDirZ,
            dirX,
            dirZ,
            stepDist
          );

          if (!moved && v.repathCooldown <= 0) {
            const goal = v.stations[v.stationIdx];
            const fresh = navGrid.findPath(v.x, v.z, goal.x, goal.z, []);
            if (fresh.length > 0) {
              v.waypoints = fresh;
              v.wpIdx = 0;
            }
            v.repathCooldown = 1.2;
          }

          const desiredYaw = Math.atan2(usedDirX, usedDirZ);
          v.yaw += wrapAngleDiff(v.yaw, desiredYaw) * Math.min(1, dt * 8.4);
          v.stridePhase +=
            (v.currentSpeed / Math.max(0.75, v.actor.heightScale)) * dt * 4.6;

          // Anti-Stuck Progress Watchdog: if < 0.22m net progress over 1.05s, grant 1.5s ghostPass + fresh A*
          v.stuckTimer += dt;
          const netProgress = Math.hypot(
            v.x - v.progressAnchorX,
            v.z - v.progressAnchorZ
          );
          if (netProgress >= 0.22) {
            v.progressAnchorX = v.x;
            v.progressAnchorZ = v.z;
            v.stuckTimer = 0;
          } else if (v.stuckTimer >= 1.05) {
            v.ghostPassTimer = 1.5;
            v.stuckTimer = 0;
            // Nudge toward walkable cell center if grazing a cell boundary
            const [cc, cr] = [
              THREE.MathUtils.clamp(
                Math.floor((v.x - navGrid.minX) / navGrid.cellSize),
                0,
                navGrid.cols - 1
              ),
              THREE.MathUtils.clamp(
                Math.floor((v.z - navGrid.minZ) / navGrid.cellSize),
                0,
                navGrid.rows - 1
              ),
            ];
            const cellCx = navGrid.minX + (cc + 0.5) * navGrid.cellSize;
            const cellCz = navGrid.minZ + (cr + 0.5) * navGrid.cellSize;
            if (navGrid.isWalkableWorld(cellCx, cellCz)) {
              v.x = THREE.MathUtils.lerp(v.x, cellCx, 0.5);
              v.z = THREE.MathUtils.lerp(v.z, cellCz, 0.5);
            }
            v.progressAnchorX = v.x;
            v.progressAnchorZ = v.z;
            const goal = v.stations[v.stationIdx];
            const fresh = navGrid.findPath(v.x, v.z, goal.x, goal.z, []);
            if (fresh.length > 0) {
              v.waypoints = fresh;
              v.wpIdx = 0;
            }
          }
        }
      }

      // ----------------------------------------------------------------------
      // 4. SOFT PERSONAL BUBBLE SOLVER (`MIN_PEER_SEP = 0.66m`, ghost-pass aware)
      // ----------------------------------------------------------------------
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < villagerCount; i++) {
          const a = agents[i];
          if (a.ghostPassTimer > 0) continue;
          for (let j = i + 1; j < villagerCount; j++) {
            const b = agents[j];
            if (b.ghostPassTimer > 0) continue;

            let dx = b.x - a.x;
            let dz = b.z - a.z;
            let dist = Math.hypot(dx, dz);
            if (dist >= MIN_PEER_SEP) continue;

            if (dist < 1e-4) {
              dx = 1;
              dz = 0;
              dist = 1;
            }
            const overlap = MIN_PEER_SEP - dist;
            const nx = dx / dist;
            const nz = dz / dist;

            const aMovable = a.mode === "transit" && !a.waitingForGate ? 1.0 : 0.18;
            const bMovable = b.mode === "transit" && !b.waitingForGate ? 1.0 : 0.18;
            const wSum = aMovable + bMovable;
            const pushA = overlap * (aMovable / wSum);
            const pushB = overlap * (bMovable / wSum);

            const axNew = a.x - nx * pushA;
            const azNew = a.z - nz * pushA;
            if (navGrid.isWalkableWorld(axNew, azNew)) {
              a.x = axNew;
              a.z = azNew;
            }

            const bxNew = b.x + nx * pushB;
            const bzNew = b.z + nz * pushB;
            if (navGrid.isWalkableWorld(bxNew, bzNew)) {
              b.x = bxNew;
              b.z = bzNew;
            }
          }
        }
      }

      // ----------------------------------------------------------------------
      // 5. DYNAMIC HEAD LOOK-AT IK (lookYaw, lookPitch) & PASSING WAVES
      // ----------------------------------------------------------------------
      for (let i = 0; i < villagerCount; i++) {
        const v = agents[i];
        let bestIdx = -1;
        let bestScore = 1e9;

        const stationTask =
          v.mode === "station" ? v.stations[v.stationIdx].taskState : null;
        const focusedFarmTask =
          stationTask !== null &&
          stationTask !== "idle" &&
          stationTask !== "wave";
        const maxPeerLookDist = focusedFarmTask ? 1.55 : LOOK_IK_DIST;

        if (
          v.mode === "chat" &&
          v.chatPartnerIdx >= 0 &&
          agents[v.chatPartnerIdx]
        ) {
          bestIdx = v.chatPartnerIdx;
        } else {
          for (let j = 0; j < villagerCount; j++) {
            if (j === i) continue;
            const other = agents[j];
            const dx = other.x - v.x;
            const dz = other.z - v.z;
            const d = Math.hypot(dx, dz);
            if (d >= maxPeerLookDist) continue;

            const worldBearing = Math.atan2(dx, dz);
            const relYaw = wrapAngleDiff(v.yaw, worldBearing);
            if (Math.abs(relYaw) > 1.85) continue;

            const score = d + Math.abs(relYaw) * 0.65;
            if (score < bestScore) {
              bestScore = score;
              bestIdx = j;
            }
          }
        }

        if (bestIdx >= 0) {
          const other = agents[bestIdx];
          const dx = other.x - v.x;
          const dz = other.z - v.z;
          const d = Math.max(0.35, Math.hypot(dx, dz));
          const relYaw = wrapAngleDiff(v.yaw, Math.atan2(dx, dz));
          const maxHeadYaw = v.mode === "chat" ? 0.78 : 0.64;
          v.targetLookYaw = THREE.MathUtils.clamp(
            relYaw,
            -maxHeadYaw,
            maxHeadYaw
          );

          const selfEyeY = v.y + 1.48 * v.actor.heightScale;
          const otherEyeY = other.y + 1.48 * other.actor.heightScale;
          const rawPitch = -Math.atan2(otherEyeY - selfEyeY, d);
          v.targetLookPitch = THREE.MathUtils.clamp(rawPitch, -0.35, 0.35);

          // Joyful spontaneous passing waves from Camilla (puella) & Silvanus (pastor)
          if (
            (v.role === "puella" || v.role === "pastor") &&
            v.mode === "transit" &&
            !v.waitingForGate &&
            v.waveTimer <= 0 &&
            d < 2.75 &&
            Math.abs(relYaw) < 1.05
          ) {
            const pIdx = i * villagerCount + bestIdx;
            if (wavePairCooldown[pIdx] <= 0) {
              v.waveTimer = 1.4;
              v.waveTargetIdx = bestIdx;
              wavePairCooldown[pIdx] = 12.0;
            }
          }
        } else {
          v.targetLookYaw = Math.sin(v.animTime * 0.75 + v.index * 2.1) * 0.08;
          v.targetLookPitch =
            stationTask !== null ? defaultTaskLookPitch(stationTask) : 0.0;
        }

        const ikRate = Math.min(1, dt * 6.8);
        v.lookYaw += (v.targetLookYaw - v.lookYaw) * ikRate;
        v.lookPitch += (v.targetLookPitch - v.lookPitch) * ikRate;

        // 0.1mm exact downward raycast surface snapping onto 3D Voronoi cobbles & steps
        const movedSq =
          (v.x - v.lastSnapX) * (v.x - v.lastSnapX) +
          (v.z - v.lastSnapZ) * (v.z - v.lastSnapZ);
        if (movedSq > 1e-7) {
          const exactY = navGrid.sampleExactFootY(v.x, v.z);
          v.lastSnapX = v.x;
          v.lastSnapZ = v.z;
          if (Math.abs(exactY - v.y) < 0.045) {
            v.y = exactY;
          } else {
            v.y = THREE.MathUtils.lerp(v.y, exactY, Math.min(1, dt * 22.0));
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // 6. REFRESH FEED BROADCASTS, ACTOR TRANSFORMS, POSES & #2c1c30 SHADOWS
    // ------------------------------------------------------------------------
    activeFeedBroadcasts.length = 0;

    const dayShadowScale = THREE.MathUtils.clamp(
      0.52 + (currentSunIntensity / 3.1) * 0.48,
      0.48,
      1.0
    );

    for (let i = 0; i < villagerCount; i++) {
      const v = agents[i];
      v.actor.root.position.set(v.x, v.y, v.z);
      v.actor.root.rotation.set(0, v.yaw, 0);

      let animState: CharacterAnimState;
      if (v.mode === "chat") {
        animState = "chat";
      } else if (v.mode === "station") {
        const st = v.stations[v.stationIdx];
        animState = st.taskState;
        if (st.taskState === "scatter_feed") {
          activeFeedBroadcasts.push({
            x: st.lookTarget[0],
            z: st.lookTarget[1],
            active: true,
          });
        }
      } else if (v.currentSpeed < 0.12) {
        animState = v.waveTimer > 0 ? "wave" : "idle";
      } else if (v.waveTimer > 0 && v.transitAnim === "walk") {
        animState = "wave";
      } else {
        animState = v.transitAnim;
      }

      v.actor.applyPose(dt, buildPoseInput(animState, v));

      // Ground-contact shadow puddle (+0.02m above ground)
      const hScale = v.actor.heightScale;
      const isBentPose =
        animState === "crouch_admire" ||
        animState === "hoe_soil" ||
        animState === "harvest_reap"
          ? 1.14
          : 1.0;
      const strideStretch =
        animState === "walk" || animState === "carry_walk"
          ? 1.0 + Math.abs(Math.sin(v.stridePhase)) * 0.14
          : 1.0;

      shadowDummy.position.set(v.x, v.y + 0.02, v.z);
      shadowDummy.rotation.set(0, v.yaw, 0);
      shadowDummy.scale.set(
        0.54 * hScale * isBentPose,
        1.0,
        0.62 * hScale * isBentPose * strideStretch
      );
      shadowDummy.updateMatrix();
      shadowInst.setMatrixAt(i, shadowDummy.matrix);
      shadowStrengthArr[i] = 0.5 * dayShadowScale;
    }

    shadowInst.instanceMatrix.needsUpdate = true;
    shadowStrengthAttr.needsUpdate = true;
  };

  // Deterministic pre-warm: 3.0s in 0.05s steps (60 steps) so villagers are spread
  // across all 7 farm zones actively hoeing, reaping, pruning vines, feeding poultry,
  // and grooming livestock on Frame 0!
  for (let step = 0; step < 60; step++) {
    stepSimulation(0.05);
  }
  stepSimulation(0);

  let lastElapsed = 0;
  let initializedAtmo = false;

  function getActiveFeedBroadcasts(): {
    x: number;
    z: number;
    active: boolean;
  }[] {
    return activeFeedBroadcasts.map((b) => ({
      x: b.x,
      z: b.z,
      active: b.active,
    }));
  }

  function getVillagerPositions(): { x: number; z: number }[] {
    return agents.map((a) => ({ x: a.x, z: a.z }));
  }

  function update(elapsed: number, atmo: AtmosphereState) {
    rigFactory.updateAtmosphere(atmo);
    const sunChanged = Math.abs(atmo.sunIntensity - currentSunIntensity) > 1e-3;
    currentSunIntensity = atmo.sunIntensity;

    const dt = THREE.MathUtils.clamp(elapsed - lastElapsed, 0, 0.1);
    lastElapsed = elapsed;

    // HUD Freeze safety: when dt === 0, poses & strides stay 100% frozen in stop-motion!
    if (dt > 1e-6) {
      stepSimulation(dt);
      initializedAtmo = true;
    } else if (!initializedAtmo || sunChanged) {
      stepSimulation(0);
      initializedAtmo = true;
    }
  }

  function dispose() {
    scene.remove(group);
    rigFactory.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
  }

  return {
    group,
    count: villagerCount,
    getActiveFeedBroadcasts,
    getVillagerPositions,
    update,
    dispose,
  };
}
