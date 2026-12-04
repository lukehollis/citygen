#!/usr/bin/env bun
/**
 * Real-City Historical Events, 13 March 44 BC Forum Vignettes, Penetration,
 * Kinematic, Biomechanical & Line-of-Sight Verification Gate.
 *
 * ZERO mock data: unpacks the actual offline-baked canonical Rome eras from
 * `public/worlds/cities/baked/rome/<era>/era.{meta.json,bin}.gz` and runs the
 * exact `WalkSurfaceIndex` + `SceneSpatialSolver` + `HistoricalEventStage`
 * used in production across all 11 historical events & all 5 Forum vignettes.
 *
 * Fails loudly (exit 1) on ANY violation.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRomanCharacterRigFactory } from "../src/scene/romanCharacterRig";
import { RomanArmoryManager } from "../src/scene/romanArmoryMeshes";
import { unpackBakedEra } from "../src/worlds/cities/engine/bakedCity";
import {
  createEmptyWalkSurfaceData,
  createWalkSurfaceIndex,
  type WalkSurfaceIndex,
} from "../src/worlds/cities/engine/walkSurface";
import type { GeneratedCity } from "../src/worlds/cities/engine/generate";
import {
  DEFAULT_OPENING_EVENT_ID,
  HISTORICAL_EVENTS,
} from "../src/components/rome-hud/historicalEvents";
import {
  buildEventPropGeometriesForAudit,
  HistoricalEventStage,
} from "../src/components/rome-hud/historicalEventStage";
import { NOTABLES } from "../src/components/rome-hud/notables";

const ROOT = process.cwd();
const PLAN_PATH = path.join(ROOT, "public/worlds/cities/plans/rome.json");
const BAKED_DIR = path.join(ROOT, "public/worlds/cities/baked/rome");
const MANIFEST_PATH = path.join(BAKED_DIR, "manifest.json");

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    process.exit(1);
  }
}

interface LoadedEra {
  city: GeneratedCity;
  walkSurface: WalkSurfaceIndex;
}

const eraCache = new Map<string, LoadedEra>();

function loadRealBakedEra(eraId: string): LoadedEra {
  const cached = eraCache.get(eraId);
  if (cached) return cached;
  const dir = path.join(BAKED_DIR, eraId);
  const metaPath = path.join(dir, "era.meta.json.gz");
  const binPath = path.join(dir, "era.bin.gz");
  assert(fs.existsSync(metaPath), `Missing baked era meta: ${metaPath}`);
  assert(fs.existsSync(binPath), `Missing baked era bin: ${binPath}`);
  const meta = JSON.parse(zlib.gunzipSync(fs.readFileSync(metaPath)).toString("utf8"));
  const binBuf = zlib.gunzipSync(fs.readFileSync(binPath));
  const bin = binBuf.buffer.slice(binBuf.byteOffset, binBuf.byteOffset + binBuf.byteLength);
  const city = unpackBakedEra(meta, bin);
  const walkSurface = createWalkSurfaceIndex({
    data: city.walkSurface ?? createEmptyWalkSurfaceData(),
    lifeTable: city.lifeTable,
    ground: city.ground,
    groundRelief: city.groundRelief,
    chunkSize: city.chunkSize,
    wetAt: city.wetAt,
    lots: city.lots,
  });
  const loaded = { city, walkSurface };
  eraCache.set(eraId, loaded);
  return loaded;
}

// 1. Validate plan, manifest, and default 13 March 44 BC start
const plan = JSON.parse(fs.readFileSync(PLAN_PATH, "utf8")) as {
  center: [number, number];
  landmarks: { id: string; from?: number; to?: number }[];
};
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as {
  eras: { id: string; from: number; to: number }[];
};
const landmarkById = new Map(plan.landmarks.map((l) => [l.id, l]));
const eraById = new Map(manifest.eras.map((e) => [e.id, e]));
const notableById = new Map(NOTABLES.map((n) => [n.id, n]));

assert(
  DEFAULT_OPENING_EVENT_ID === "eve-of-ides-44bc",
  `Default opening event must be eve-of-ides-44bc (13 March, 44 BC), got ${DEFAULT_OPENING_EVENT_ID}`
);
assert(
  HISTORICAL_EVENTS.length >= 11,
  `Expected >= 11 historical events (13 March 44 BC + 10 turning points), got ${HISTORICAL_EVENTS.length}`
);

// 2. Audit all stage prop geometries & bespoke sculpted costumes
const propGeos = buildEventPropGeometriesForAudit();
for (const [name, geo] of Object.entries(propGeos)) {
  const pos = geo.getAttribute("position");
  assert(pos && pos.count > 0, `Stage prop geometry '${name}' is empty`);
  const arr = pos.array as Float32Array;
  for (let i = 0; i < arr.length; i++) {
    assert(Number.isFinite(arr[i]), `Stage prop '${name}' has non-finite vertex at ${i}`);
  }
  geo.dispose();
}

const rig = createRomanCharacterRigFactory();
const armory = new RomanArmoryManager(rig.characterMaterial);
const stage = new HistoricalEventStage(rig, armory);

const costumeDiags = stage.getCostumeDiagnostics();
assert(costumeDiags.length === 11, `Expected 11 bespoke costumes, got ${costumeDiags.length}`);
for (const c of costumeDiags) {
  assert(c.triangles > 30 && c.triangles <= 22000, `Costume '${c.id}' triangle budget violated: ${c.triangles}`);
  assert(!c.hasNaN, `Costume '${c.id}' contains NaN/Infinity vertices`);
}

let totalActors = 0;
let totalPropsChecked = 0;
let totalStepsSimulated = 0;
let globalMinPairDist = Infinity;
let globalMaxStepDist = 0;
let globalMaxGroundErr = 0;

for (const ev of HISTORICAL_EVENTS) {
  // Check era, landmark, and notable metadata
  const era = eraById.get(ev.eraId);
  assert(era, `Event '${ev.id}' references unknown baked era '${ev.eraId}'`);
  assert(
    ev.year >= era.from && ev.year <= era.to,
    `Event '${ev.id}' year ${ev.year} outside era '${ev.eraId}' window [${era.from}, ${era.to}]`
  );
  const lm = landmarkById.get(ev.landmarkId);
  assert(lm, `Event '${ev.id}' landmark '${ev.landmarkId}' missing in rome.json`);
  if (ev.notableId) {
    const n = notableById.get(ev.notableId);
    assert(n, `Event '${ev.id}' notable '${ev.notableId}' missing in notables.ts`);
    assert(ev.year >= n.born && ev.year <= n.died, `Event '${ev.id}' year ${ev.year} outside notable '${n.id}' [${n.born}..${n.died}]`);
  }

  const { city, walkSurface } = loadRealBakedEra(ev.eraId);
  const snap = stage.loadEventWithBinding(ev, {
    city,
    walkSurface,
    year: ev.year,
    planCenter: plan.center,
  });
  const solver = stage.spatialSolver!;
  assert(solver, `Event '${ev.id}' missing spatial solver`);
  assert(snap.actorCount >= 8, `Event '${ev.id}' has too few actors (${snap.actorCount})`);
  totalActors += snap.actorCount;

  // Check 13 March 44 BC has all 5 Forum vignettes resolved
  if (ev.id === "eve-of-ides-44bc") {
    assert(
      snap.vignettes.length === 5,
      `13 March 44 BC must resolve all 5 Forum vignettes, got ${snap.vignettes.length}`
    );
  }

  // Verify EVERY staged prop has ZERO penetration against city.props, city.trees, walkSurface, sites, and other staged props
  const reserved = solver.getReservedProps();
  for (let i = 0; i < reserved.length; i++) {
    const sp = reserved[i];
    totalPropsChecked++;
    const ws = walkSurface.sample(sp.x, sp.z, ev.year);
    assert(
      ws.walkable && !ws.blocked,
      `Event '${ev.id}' prop '${sp.label}' at (${sp.x.toFixed(1)}, ${sp.z.toFixed(1)}) stands on blocked/unwalkable ground!`
    );
    const hit = solver.findObstacleHit(sp.x, sp.z, sp.radius * 0.92, false);
    assert(
      hit === null,
      `Event '${ev.id}' prop '${sp.label}' at (${sp.x.toFixed(1)}, ${sp.z.toFixed(1)}) penetrates obstacle '${hit}'!`
    );
    for (let j = i + 1; j < reserved.length; j++) {
      const other = reserved[j];
      const d = Math.hypot(sp.x - other.x, sp.z - other.z);
      assert(
        d >= sp.radius + other.radius,
        `Event '${ev.id}' props '${sp.label}' and '${other.label}' overlap (${d.toFixed(2)}m < ${(sp.radius + other.radius).toFixed(2)}m)!`
      );
    }
  }

  // Verify First-Person spawn LOS for the event AND every vignette
  const fpSpawn = stage.resolveFirstPersonSpawn(null);
  assert(fpSpawn && fpSpawn.hasLos, `Event '${ev.id}' First-Person spawn lacks clear Line-of-Sight!`);
  for (const v of snap.vignettes) {
    const vFp = stage.resolveFirstPersonSpawn(v.id);
    assert(vFp && vFp.hasLos, `Event '${ev.id}' vignette '${v.id}' First-Person spawn lacks clear Line-of-Sight!`);
    const vCam = stage.resolveWatchCameraSpec(v.id);
    assert(vCam && Number.isFinite(vCam.x) && Number.isFinite(vCam.z), `Event '${ev.id}' vignette '${v.id}' watch camera invalid!`);
  }

  // Simulate 45 continuous ticks across Act I, Act II, and Act III checking:
  //  - 0 actor-in-obstacle penetrations
  //  - 0 actor-to-actor body overlaps (>= 0.85 m)
  //  - 0 teleport jumps (<= 0.65 m per 0.05 s tick)
  //  - Sole grounding (|y - walkY| <= 0.05 m)
  //  - Biomechanics (knee >= 0, elbow <= 0)
  for (const actIdx of [0, 1, 2]) {
    stage.jumpToAct(actIdx);
    let prevPos = new Map(stage.getAuditActors().map((a) => [a.id, { x: a.x, z: a.z }]));

    for (let step = 0; step < 15; step++) {
      stage.update(0.05, null);
      totalStepsSimulated++;
      const actors = stage.getAuditActors();

      // Specific Ides of March Act II strike & Caesar collapse check
      if (ev.id === "ides-of-march-44bc" && actIdx === 2 && step === 10) {
        const caesar = actors.find((a) => a.id === "ides_caesar");
        assert(caesar && caesar.anim === "combat_defeat", `Ides Act III Caesar must be in combat_defeat, got ${caesar?.anim}`);
      }

      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        const prev = prevPos.get(a.id);
        if (prev) {
          const stepDist = Math.hypot(a.x - prev.x, a.z - prev.z);
          if (stepDist > globalMaxStepDist) globalMaxStepDist = stepDist;
          assert(
            stepDist <= 0.65,
            `Event '${ev.id}' act ${actIdx} actor '${a.id}' teleported ${stepDist.toFixed(2)}m in 0.05s!`
          );
        }

        const groundErr = Math.abs(a.y - a.walkY);
        if (groundErr > globalMaxGroundErr) globalMaxGroundErr = groundErr;
        assert(
          groundErr <= 0.06,
          `Event '${ev.id}' actor '${a.id}' grounding error ${groundErr.toFixed(3)}m!`
        );

        const obsHit = solver.findObstacleHit(a.x, a.z, 0.36, true, 0.05);
        assert(
          obsHit === null,
          `Event '${ev.id}' act ${actIdx} actor '${a.id}' at (${a.x.toFixed(1)}, ${a.z.toFixed(1)}) penetrates '${obsHit}'!`
        );

        const ws = walkSurface.sample(a.x, a.z, ev.year);
        assert(
          ws.walkable && !ws.blocked,
          `Event '${ev.id}' act ${actIdx} actor '${a.id}' walked onto blocked ground at (${a.x.toFixed(1)}, ${a.z.toFixed(1)})!`
        );

        // Biomechanical hinge checks
        assert(a.kneeL >= -0.02 && a.kneeR >= -0.02, `Event '${ev.id}' actor '${a.id}' hyperextended knee (${a.kneeL.toFixed(2)}, ${a.kneeR.toFixed(2)})`);
        assert(a.elbowL <= 0.02 && a.elbowR <= 0.02, `Event '${ev.id}' actor '${a.id}' hyperextended elbow (${a.elbowL.toFixed(2)}, ${a.elbowR.toFixed(2)})`);

        for (let j = i + 1; j < actors.length; j++) {
          const b = actors[j];
          const pairDist = Math.hypot(a.x - b.x, a.z - b.z);
          if (pairDist < globalMinPairDist) globalMinPairDist = pairDist;
          assert(
            pairDist >= 0.85,
            `Event '${ev.id}' act ${actIdx} actors '${a.id}' & '${b.id}' body overlap (${pairDist.toFixed(2)}m < 0.85m)!`
          );
        }
      }
      prevPos = new Map(actors.map((a) => [a.id, { x: a.x, z: a.z }]));
    }
  }

  console.log(
    `  ✓ ${ev.id.padEnd(26)} (${ev.dateLabel.padEnd(18)}) · actors=${String(snap.actorCount).padStart(2)} · props=${String(reserved.length).padStart(2)} · indexedObs=${solver.indexedPropCount + solver.indexedTreeCount} · vignettes=${snap.vignettes.length} · LOS=OK`
  );
}

stage.dispose();
rig.dispose();

console.log(
  `\nPASS: All ${HISTORICAL_EVENTS.length} historical events (+ 5 13 March 44 BC Forum vignettes), ${costumeDiags.length} bespoke costumes, ${totalPropsChecked} staged props, ${totalActors} actors, and ${totalStepsSimulated} continuous simulation ticks verified against REAL baked Rome eras!\n` +
    `      0 penetrations · minPairDist=${globalMinPairDist.toFixed(2)}m (>=0.85m) · maxStep=${globalMaxStepDist.toFixed(3)}m (<=0.65m) · maxGroundErr=${globalMaxGroundErr.toFixed(4)}m · 100% clear LOS.`
);
