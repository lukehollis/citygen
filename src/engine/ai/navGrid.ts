import * as THREE from "three";

export interface NavPoint2D {
  x: number;
  z: number;
}

export interface TinyGladeNavGridOptions {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Grid cell resolution in meters (default `0.34`). */
  cellSize?: number;
  /** Lateral shoulder clearance tested during A* string-pulling (default `0.12`). */
  shoulderClearanceM?: number;
  /** World-space obstacle predicate (`true` = impassable). */
  isBlocked?: (x: number, z: number) => boolean;
  /** Traversal cost multiplier per cell (`< 1.0` favors roads/paths; default `1.0`). */
  sampleCellCost?: (x: number, z: number) => number;
  /** Base terrain elevation at `(x, z)` before hard-surface mesh snapping (default `0`). */
  sampleBaseHeight?: (x: number, z: number) => number;
  /** Optional 3D cobblestone, quay, step, or bridge meshes raycast-snapped to `0.1 mm` precision. */
  groundSnapMeshes?: readonly THREE.Object3D[];
  /** Optional filter limiting raycasts to paved/step zones for faster baking. */
  isNearHardGround?: (x: number, z: number) => boolean;
}

export interface TinyGladeNavGrid {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly cellSize: number;
  readonly cols: number;
  readonly rows: number;
  readonly walkable: Uint8Array;
  readonly cost: Float32Array;
  readonly groundY: Float32Array;
  worldToCell: (x: number, z: number) => [number, number];
  cellToWorld: (col: number, row: number) => NavPoint2D;
  isWalkableWorld: (x: number, z: number) => boolean;
  /** Dynamically blocks or unblocks an axis-aligned footprint (for live City/Factory construction!). */
  setRectBlocked: (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    blocked: boolean,
    pad?: number
  ) => void;
  clampToWalkable: (x: number, z: number) => NavPoint2D;
  hasLineOfSight: (x0: number, z0: number, x1: number, z1: number) => boolean;
  sampleExactFootY: (x: number, z: number) => number;
  findPath: (
    sx: number,
    sz: number,
    gx: number,
    gz: number,
    avoidPoints?: readonly NavPoint2D[]
  ) => NavPoint2D[];
}

export interface PedestrianNeighborState {
  id: number;
  x: number;
  z: number;
  isStationary?: boolean;
  ghostPassActive?: boolean;
}

export interface RightHandAvoidanceInput {
  selfId: number;
  x: number;
  z: number;
  desiredDirX: number;
  desiredDirZ: number;
  neighbors: readonly PedestrianNeighborState[];
  /** Peer sensing radius in meters (default `1.65`). */
  steerRadius?: number;
  /** Minimum forward speed multiplier — NEVER brakes to `0` from peer proximity (default `0.48`). */
  minYieldFactor?: number;
}

export interface RightHandAvoidanceResult {
  moveDirX: number;
  moveDirZ: number;
  yieldFactor: number;
  shouldRepathAroundStationary: boolean;
}

export interface GateThroatSpec {
  id: string;
  bounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
  };
  waitSpotA: NavPoint2D;
  waitSpotB: NavPoint2D;
  maxHoldSeconds?: number;
}

export interface GateMutexDecision {
  allowedToProceed: boolean;
  activeGateId: string | null;
  waitSpot: NavPoint2D | null;
}

export interface GateMutexManager {
  step: (dt: number, agentPositions: ReadonlyMap<number, NavPoint2D>) => void;
  requestPassage: (
    agentId: number,
    x: number,
    z: number,
    nextX: number,
    nextZ: number
  ) => GateMutexDecision;
  releaseAgent: (agentId: number) => void;
}

export interface SoftSeparationBody {
  x: number;
  z: number;
  mobilityWeight: number;
  ghostPassActive?: boolean;
}

const ASTAR_DIRS: readonly [number, number, number][] = [
  [1, 0, 1.0],
  [-1, 0, 1.0],
  [0, 1, 1.0],
  [0, -1, 1.0],
  [1, 1, 1.41421356],
  [-1, 1, 1.41421356],
  [1, -1, 1.41421356],
  [-1, -1, 1.41421356],
];

/**
 * Builds a zero-GC 8-connected Binary-Heap A* 2D navigation grid with shoulder-aware
 * string-pulling, dynamic footprint updates, and `0.1 mm` cobblestone/quay raycast snapping.
 */
export function createTinyGladeNavGrid(
  options: TinyGladeNavGridOptions
): TinyGladeNavGrid {
  const { minX, maxX, minZ, maxZ } = options;
  const cellSize = Math.max(0.12, options.cellSize ?? 0.34);
  const shoulderClearance = Math.max(0.04, options.shoulderClearanceM ?? 0.12);
  const isBlocked = options.isBlocked ?? (() => false);
  const sampleCellCost = options.sampleCellCost ?? (() => 1.0);
  const sampleBaseHeight = options.sampleBaseHeight ?? (() => 0.0);
  const groundSnapMeshes = options.groundSnapMeshes
    ? [...options.groundSnapMeshes]
    : [];
  const isNearHardGround = options.isNearHardGround ?? (() => true);

  const cols = Math.max(4, Math.ceil((maxX - minX) / cellSize));
  const rows = Math.max(4, Math.ceil((maxZ - minZ) / cellSize));
  const total = cols * rows;

  const walkable = new Uint8Array(total);
  const cost = new Float32Array(total);
  const groundY = new Float32Array(total);

  const raycaster = new THREE.Raycaster();
  const downAxis = new THREE.Vector3(0, -1, 0);
  const rayOrig = new THREE.Vector3();
  const hitNormalWorld = new THREE.Vector3();
  const normalMat = new THREE.Matrix3();

  const raycastSurfaceY = (wx: number, wz: number, baseH: number): number => {
    if (groundSnapMeshes.length === 0 || !isNearHardGround(wx, wz)) {
      return baseH;
    }
    rayOrig.set(wx, baseH + 1.2, wz);
    raycaster.set(rayOrig, downAxis);
    raycaster.near = 0.01;
    raycaster.far = 2.4;
    const hits = raycaster.intersectObjects(groundSnapMeshes, false);

    let surfY = baseH;
    for (let i = 0; i < hits.length; i++) {
      const h = hits[i];
      if (h.point.y < baseH - 0.12 || h.point.y > baseH + 0.45) continue;
      if (h.face) {
        normalMat.getNormalMatrix(h.object.matrixWorld);
        hitNormalWorld.copy(h.face.normal).applyMatrix3(normalMat).normalize();
        if (hitNormalWorld.y < 0.7) continue;
      }
      if (h.point.y > surfY) {
        surfY = h.point.y;
      }
    }
    return Math.round(surfY * 10000) / 10000;
  };

  for (let r = 0; r < rows; r++) {
    const wz = minZ + (r + 0.5) * cellSize;
    for (let c = 0; c < cols; c++) {
      const wx = minX + (c + 0.5) * cellSize;
      const idx = r * cols + c;
      const baseH = sampleBaseHeight(wx, wz);
      groundY[idx] = raycastSurfaceY(wx, wz, baseH);

      const isBorder = c === 0 || c === cols - 1 || r === 0 || r === rows - 1;
      const blocked = isBorder || isBlocked(wx, wz);
      walkable[idx] = blocked ? 0 : 1;
      cost[idx] = Math.max(0.25, sampleCellCost(wx, wz));
    }
  }

  const worldToCell = (x: number, z: number): [number, number] => [
    THREE.MathUtils.clamp(Math.floor((x - minX) / cellSize), 0, cols - 1),
    THREE.MathUtils.clamp(Math.floor((z - minZ) / cellSize), 0, rows - 1),
  ];

  const cellToWorld = (col: number, row: number): NavPoint2D => ({
    x: minX + (col + 0.5) * cellSize,
    z: minZ + (row + 0.5) * cellSize,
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
    const [c, r] = worldToCell(x, z);
    return walkable[r * cols + c] === 1;
  };

  const setRectBlocked = (
    rMinX: number,
    rMaxX: number,
    rMinZ: number,
    rMaxZ: number,
    blocked: boolean,
    pad = 0
  ): void => {
    const [c0, r0] = worldToCell(rMinX - pad, rMinZ - pad);
    const [c1, r1] = worldToCell(rMaxX + pad, rMaxZ + pad);
    for (let r = r0; r <= r1; r++) {
      if (r === 0 || r === rows - 1) continue;
      for (let c = c0; c <= c1; c++) {
        if (c === 0 || c === cols - 1) continue;
        walkable[r * cols + c] = blocked ? 0 : 1;
      }
    }
  };

  const findNearestWalkableCell = (c0: number, r0: number): [number, number] => {
    if (walkable[r0 * cols + c0] === 1) return [c0, r0];
    let bestC = c0;
    let bestR = r0;
    let bestDistSq = 1e9;
    for (let rad = 1; rad <= 16; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const nc = c0 + dc;
          const nr = r0 + dr;
          if (
            nc > 0 &&
            nc < cols - 1 &&
            nr > 0 &&
            nr < rows - 1 &&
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

  const clampToWalkable = (x: number, z: number): NavPoint2D => {
    if (isWalkableWorld(x, z)) return { x, z };
    const [c0, r0] = worldToCell(x, z);
    const [nc, nr] = findNearestWalkableCell(c0, r0);
    return cellToWorld(nc, nr);
  };

  const sampleExactFootY = (x: number, z: number): number => {
    if (groundSnapMeshes.length > 0 && isNearHardGround(x, z)) {
      return raycastSurfaceY(x, z, sampleBaseHeight(x, z));
    }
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
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(groundY[r0 * cols + c0], groundY[r0 * cols + c1], tx),
      THREE.MathUtils.lerp(groundY[r1 * cols + c0], groundY[r1 * cols + c1], tx),
      tz
    );
  };

  const hasLineOfSight = (
    x0: number,
    z0: number,
    x1: number,
    z1: number
  ): boolean => {
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, Math.ceil(dist / 0.04));
    const safeLen = Math.max(1e-4, dist);
    const nx = (-(z1 - z0) / safeLen) * shoulderClearance;
    const nz = ((x1 - x0) / safeLen) * shoulderClearance;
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

  // Pre-allocated Binary-Heap A* buffers (zero per-query heap allocations)
  const gScore = new Float32Array(total);
  const fScore = new Float32Array(total);
  const parent = new Int32Array(total);
  const closed = new Uint16Array(total);
  const inOpen = new Uint16Array(total);
  const heap = new Int32Array(total);
  let searchStamp = 1;

  const findPath = (
    sx: number,
    sz: number,
    gx: number,
    gz: number,
    avoidPoints: readonly NavPoint2D[] = []
  ): NavPoint2D[] => {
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
    const pushOpen = (node: number): void => {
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

    const octileHeuristic = (c: number, r: number): number => {
      const dx = Math.abs(c - gc);
      const dz = Math.abs(r - gr);
      return (dx + dz + (1.41421356 - 2.0) * Math.min(dx, dz)) * 0.82;
    };

    gScore[startIdx] = 0;
    fScore[startIdx] = octileHeuristic(sc, sr);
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
      const curH = octileHeuristic(cc, cr);
      if (curH < bestH) {
        bestH = curH;
        bestNode = curr;
      }

      for (let d = 0; d < 8; d++) {
        const [dc, dr, stepLen] = ASTAR_DIRS[d];
        const nc = cc + dc;
        const nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (walkable[nIdx] === 0 || closed[nIdx] === searchStamp) continue;

        // Strictly forbid diagonal corner-clipping past piers, corners & fences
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

        const tentativeG = gScore[curr] + stepLen * cost[nIdx] + crowdPenalty;
        if (inOpen[nIdx] !== searchStamp || tentativeG < gScore[nIdx]) {
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + octileHeuristic(nc, nr);
          parent[nIdx] = curr;
          inOpen[nIdx] = searchStamp;
          pushOpen(nIdx);
        }
      }
    }

    // Reconstruct raw cell path
    const rawCells: NavPoint2D[] = [];
    let trace = bestNode;
    let safety = 0;
    while (trace !== -1 && safety < total) {
      const tr = Math.floor(trace / cols);
      const tc = trace - tr * cols;
      rawCells.push(cellToWorld(tc, tr));
      trace = parent[trace];
      safety++;
    }
    rawCells.reverse();

    if (bestNode === goalIdx && isWalkableWorld(gx, gz) && rawCells.length > 0) {
      rawCells[rawCells.length - 1] = { x: gx, z: gz };
    }
    if (rawCells.length <= 2) {
      return rawCells.slice(1);
    }

    // Shoulder-aware string-pulling smoothing
    const smoothed: NavPoint2D[] = [];
    let anchor = isWalkableWorld(sx, sz) ? { x: sx, z: sz } : rawCells[0];
    let idx = 0;
    while (idx < rawCells.length - 1) {
      let furthest = idx + 1;
      for (let probe = rawCells.length - 1; probe > idx + 1; probe--) {
        if (
          hasLineOfSight(
            anchor.x,
            anchor.z,
            rawCells[probe].x,
            rawCells[probe].z
          )
        ) {
          furthest = probe;
          break;
        }
      }
      anchor = rawCells[furthest];
      smoothed.push(anchor);
      idx = furthest;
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
    worldToCell,
    cellToWorld,
    isWalkableWorld,
    setRectBlocked,
    clampToWalkable,
    hasLineOfSight,
    sampleExactFootY,
    findPath,
  };
}

/**
 * Velocity-space right-hand pedestrian sidestep (`right = (-dirZ, +dirX)`):
 * steers passing villagers, citizens, and factory porters into opposing right-hand lanes
 * without ever braking `yieldFactor` below `minYieldFactor` (`0.48`), preventing head-on stalemates.
 */
export function computeRightHandAvoidance(
  input: RightHandAvoidanceInput
): RightHandAvoidanceResult {
  const steerRadius = Math.max(0.4, input.steerRadius ?? 1.65);
  const minYield = THREE.MathUtils.clamp(input.minYieldFactor ?? 0.48, 0.25, 1.0);

  const dirLen = Math.hypot(input.desiredDirX, input.desiredDirZ);
  const dirX = dirLen > 1e-5 ? input.desiredDirX / dirLen : 0;
  const dirZ = dirLen > 1e-5 ? input.desiredDirZ / dirLen : 1;

  const rightX = -dirZ;
  const rightZ = dirX;

  let steerX = 0;
  let steerZ = 0;
  let yieldFactor = 1.0;
  let shouldRepathAroundStationary = false;

  for (let i = 0; i < input.neighbors.length; i++) {
    const other = input.neighbors[i];
    if (other.id === input.selfId || other.ghostPassActive) continue;

    const toOtherX = other.x - input.x;
    const toOtherZ = other.z - input.z;
    const d = Math.hypot(toOtherX, toOtherZ);
    if (d >= steerRadius || d < 1e-5) continue;

    const ux = toOtherX / d;
    const uz = toOtherZ / d;
    const ahead = ux * dirX + uz * dirZ;
    const prox = 1.0 - d / steerRadius;

    // Soft radial separation impulse
    steerX += -ux * 0.85 * prox;
    steerZ += -uz * 0.85 * prox;

    // Right-hand lane bias when oncoming or ahead (`ahead > -0.15`)
    if (ahead > -0.15) {
      const laneWeight = prox * 1.45;
      steerX += rightX * laneWeight;
      steerZ += rightZ * laneWeight;
    }

    if (d < 1.15 && ahead > 0.35) {
      const softSpeedScale = THREE.MathUtils.clamp(
        minYield + (d / 1.15) * (1.0 - minYield),
        minYield,
        1.0
      );
      yieldFactor = Math.min(yieldFactor, softSpeedScale);

      if (other.isStationary && d < 0.92) {
        shouldRepathAroundStationary = true;
      }
    }
  }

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

  return {
    moveDirX,
    moveDirZ,
    yieldFactor: Math.max(minYield, yieldFactor),
    shouldRepathAroundStationary,
  };
}

function isInsideGateBox(
  x: number,
  z: number,
  box: GateThroatSpec["bounds"]
): boolean {
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}

/**
 * Single-token archway, canal-lock, or factory-gate throat reservation manager:
 * allows one agent through a narrow choke point at a time while directing waiting
 * peers to an off-center `waitSpotA` / `waitSpotB` with automatic watchdog expiry.
 */
export function createGateMutexManager(
  gates: readonly GateThroatSpec[]
): GateMutexManager {
  interface GateRuntimeState {
    spec: GateThroatSpec;
    holderId: number | null;
    holdTimer: number;
    holderEntered: boolean;
  }

  const states: GateRuntimeState[] = gates.map((spec) => ({
    spec,
    holderId: null,
    holdTimer: 0,
    holderEntered: false,
  }));

  const step = (
    dt: number,
    agentPositions: ReadonlyMap<number, NavPoint2D>
  ): void => {
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (st.holderId === null) continue;
      st.holdTimer += dt;
      const pos = agentPositions.get(st.holderId);
      const maxHold = st.spec.maxHoldSeconds ?? 4.5;
      if (!pos || st.holdTimer >= maxHold) {
        st.holderId = null;
        st.holdTimer = 0;
        st.holderEntered = false;
        continue;
      }
      const inside = isInsideGateBox(pos.x, pos.z, st.spec.bounds);
      if (inside) {
        st.holderEntered = true;
      } else if (st.holderEntered || st.holdTimer > 1.8) {
        st.holderId = null;
        st.holdTimer = 0;
        st.holderEntered = false;
      }
    }
  };

  const requestPassage = (
    agentId: number,
    x: number,
    z: number,
    nextX: number,
    nextZ: number
  ): GateMutexDecision => {
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      const b = st.spec.bounds;
      const approaching =
        isInsideGateBox(x, z, b) || isInsideGateBox(nextX, nextZ, b);
      if (!approaching) continue;

      if (st.holderId === null || st.holderId === agentId) {
        if (st.holderId === null) {
          st.holderId = agentId;
          st.holdTimer = 0;
          st.holderEntered = isInsideGateBox(x, z, b);
        }
        return {
          allowedToProceed: true,
          activeGateId: st.spec.id,
          waitSpot: null,
        };
      }

      const dA = Math.hypot(st.spec.waitSpotA.x - x, st.spec.waitSpotA.z - z);
      const dB = Math.hypot(st.spec.waitSpotB.x - x, st.spec.waitSpotB.z - z);
      return {
        allowedToProceed: false,
        activeGateId: st.spec.id,
        waitSpot: dA <= dB ? st.spec.waitSpotA : st.spec.waitSpotB,
      };
    }

    return {
      allowedToProceed: true,
      activeGateId: null,
      waitSpot: null,
    };
  };

  const releaseAgent = (agentId: number): void => {
    for (let i = 0; i < states.length; i++) {
      if (states[i].holderId === agentId) {
        states[i].holderId = null;
        states[i].holdTimer = 0;
        states[i].holderEntered = false;
      }
    }
  };

  return { step, requestPassage, releaseAgent };
}

/**
 * Walkable-aware soft personal-bubble relaxation solver (`minPeerSepM`, default `0.72m`)
 * shared across farms, city streets, and factory crews.
 */
export function resolveSoftPeerSeparation(
  bodies: SoftSeparationBody[],
  isWalkable: (x: number, z: number) => boolean,
  minPeerSepM = 0.72,
  passes = 2
): void {
  const count = bodies.length;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < count; i++) {
      const a = bodies[i];
      if (a.ghostPassActive) continue;
      for (let j = i + 1; j < count; j++) {
        const b = bodies[j];
        if (b.ghostPassActive) continue;

        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let dist = Math.hypot(dx, dz);
        if (dist >= minPeerSepM) continue;

        if (dist < 1e-4) {
          dx = 1;
          dz = 0;
          dist = 1;
        }
        const overlap = minPeerSepM - dist;
        const nx = dx / dist;
        const nz = dz / dist;

        const wA = Math.max(0.05, a.mobilityWeight);
        const wB = Math.max(0.05, b.mobilityWeight);
        const wSum = wA + wB;
        const pushA = overlap * (wA / wSum);
        const pushB = overlap * (wB / wSum);

        const nextAx = a.x - nx * pushA;
        const nextAz = a.z - nz * pushA;
        if (isWalkable(nextAx, nextAz)) {
          a.x = nextAx;
          a.z = nextAz;
        }

        const nextBx = b.x + nx * pushB;
        const nextBz = b.z + nz * pushB;
        if (isWalkable(nextBx, nextBz)) {
          b.x = nextBx;
          b.z = nextBz;
        }
      }
    }
  }
}
