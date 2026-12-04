#!/usr/bin/env bun
/**
 * Fail-Loud Baked WalkSurface & NPC Grounding Audit Gate for Tiny Glade Historical Cities.
 *
 * Unpacks actual canonical Schema v2 baked bundles (`era.meta.json.gz`, `era.bin.gz`, and central
 * `chunks/<i_j>.bin.gz` including meshed `nearSolids`) and verifies:
 *   1. Non-empty baked `walkSurface` primitives and >= 5,000 real rendered upward non-roof triangles
 *      per era (prevents silent false-positive passes from stride or lifeTable decoding mistakes).
 *   2. Zero calf-deep (0.25–0.65 m), waist-deep (0.65–1.25 m), or deep (>1.25 m) stone-floor burial
 *      across central outdoor NPCs in all audited eras (`-50`, `120`, `320`, `1150`) with >= 95% flush OK.
 *   3. Every active Forum / Imperial Fora POI nav node matches `walkSurface.heightAt` within 0.01 m.
 *   4. Runtime `WalkSurfaceIndex.heightAt()` stays within frame-budget latency (<= 0.025 ms/call).
 *
 * Usage:
 *   bun .agents/skills/tiny-glade-city-navmesh-and-grounding/scripts/audit_baked_npc_grounding.ts
 *   bun .agents/skills/tiny-glade-city-navmesh-and-grounding/scripts/audit_baked_npc_grounding.ts --city rome
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
import { PerspectiveCamera, Vector3 } from 'three'
import {
  unpackBakedEra,
  unpackChunkDetail,
  type BakedEraMeta,
} from '../../../../src/worlds/cities/engine/bakedCity'
import { Crowd } from '../../../../src/worlds/cities/engine/crowd'
import { paletteFor } from '../../../../src/worlds/cities/engine/palette'
import {
  hydrateLifeTable,
  MeshBuilder,
  meshSolid,
  SURF,
  type MeshData,
} from '../../../../src/worlds/cities/engine/solids'
import type { CityPlan } from '../../../../src/worlds/cities/engine/types'
import {
  createEmptyWalkSurfaceData,
  createWalkSurfaceIndex,
  PROP_COLLIDERS,
} from '../../../../src/worlds/cities/engine/walkSurface'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..')
const args = process.argv.slice(2)

function option(name: string, fallback: string): string {
  const i = args.indexOf(`--${name}`)
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback
}

const citySlug = option('city', 'rome').toLowerCase()
const planPath = path.join(ROOT, 'public/worlds/cities/plans', `${citySlug}.json`)
if (!existsSync(planPath)) {
  throw new Error(`City plan not found at ${planPath}`)
}
const plan = JSON.parse(readFileSync(planPath, 'utf8')) as CityPlan

function loadGz(filePath: string): Uint8Array {
  const raw = readFileSync(filePath)
  if (raw.length >= 2 && raw[0] === 0x1f && raw[1] === 0x8b) {
    return new Uint8Array(gunzipSync(raw))
  }
  return new Uint8Array(raw)
}

interface UpwardTri {
  ax: number; ay: number; az: number
  bx: number; by: number; bz: number
  cx: number; cy: number; cz: number
  minX: number; maxX: number; minZ: number; maxZ: number
  surfK: number
}

function collectUpwardTris(
  mesh: MeshData | undefined,
  out: UpwardTri[],
  lifeTable: Float32Array,
  year: number,
  boxMin: number,
  boxMax: number,
) {
  if (!mesh || mesh.indices.length === 0) return
  const p = mesh.positions
  const idx = mesh.indices
  const surf = mesh.surf
  const lid = mesh.lifeId

  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i]
    const b = idx[i + 1]
    const c = idx[i + 2]
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2]
    const bx = p[b * 3], by = p[b * 3 + 1], bz = p[b * 3 + 2]
    const cx = p[c * 3], cy = p[c * 3 + 1], cz = p[c * 3 + 2]

    const minX = Math.min(ax, bx, cx)
    const maxX = Math.max(ax, bx, cx)
    const minZ = Math.min(az, bz, cz)
    const maxZ = Math.max(az, bz, cz)
    if (maxX < boxMin || minX > boxMax || maxZ < boxMin || minZ > boxMax) continue

    const abx = bx - ax, aby = by - ay, abz = bz - az
    const acx = cx - ax, acy = cy - ay, acz = cz - az
    const nx = aby * acz - abz * acy
    const ny = abz * acx - abx * acz
    const nz = abx * acy - aby * acx
    const nl = Math.hypot(nx, ny, nz)
    if (nl < 1e-6 || ny / nl < 0.72) continue

    // lifeTable is stride-4: [begun, from, to, ground]
    const li = Math.round(lid[a])
    if (li >= 0 && li * 4 + 2 < lifeTable.length) {
      const begun = lifeTable[li * 4]
      const to = lifeTable[li * 4 + 2]
      if (year < begun || year >= to) continue
    }

    // mesh.surf is stride-4: [k * 10 + style, a, b, flags]
    const sk = surf[a * 4]
    const kKind = Math.floor(sk / 10)
    if (kKind === SURF.roof || kKind === SURF.foliage || kKind === SURF.cloth) continue

    out.push({ ax, ay, az, bx, by, bz, cx, cy, cz, minX, maxX, minZ, maxZ, surfK: sk })
  }
}

function triYAt(t: UpwardTri, x: number, z: number): number | null {
  if (x < t.minX - 1e-5 || x > t.maxX + 1e-5 || z < t.minZ - 1e-5 || z > t.maxZ + 1e-5) return null
  const v0x = t.cx - t.ax, v0z = t.cz - t.az
  const v1x = t.bx - t.ax, v1z = t.bz - t.az
  const v2x = x - t.ax, v2z = z - t.az
  const d00 = v0x * v0x + v0z * v0z
  const d01 = v0x * v1x + v0z * v1z
  const d11 = v1x * v1x + v1z * v1z
  const d20 = v2x * v0x + v2z * v0z
  const d21 = v2x * v1x + v2z * v1z
  const denom = d00 * d11 - d01 * d01
  if (Math.abs(denom) < 1e-9) return null
  const u = (d11 * d20 - d01 * d21) / denom
  const v = (d00 * d21 - d01 * d20) / denom
  if (u < -1e-4 || v < -1e-4 || u + v > 1 + 1e-4) return null
  return t.ay + u * (t.cy - t.ay) + v * (t.by - t.ay)
}

interface EraAuditCase {
  era: string
  year: number
  strictZeroDeep: boolean
  minOkPct: number
  maxBuriedPct: number
}

const eraFilter = option('era', '')
const CASES: EraAuditCase[] = [
  { era: 'a-era-late-republic', year: -50, strictZeroDeep: true, minOkPct: 95, maxBuriedPct: 0 },
  { era: 'a-era-early-empire', year: 120, strictZeroDeep: true, minOkPct: 95, maxBuriedPct: 0 },
  { era: 'a-era-late-antiquity', year: 320, strictZeroDeep: true, minOkPct: 95, maxBuriedPct: 0 },
  { era: 'm3-era-commune', year: 1150, strictZeroDeep: true, minOkPct: 95, maxBuriedPct: 0 },
].filter(tc => !eraFilter || tc.era === eraFilter)

const MAX_MEAN_HEIGHT_AT_MS = 0.025
const failures: string[] = []

for (const tc of CASES) {
  const dir = path.join(ROOT, 'public/worlds/cities/baked', citySlug, tc.era)
  const metaPath = existsSync(path.join(dir, 'era.meta.json.gz'))
    ? path.join(dir, 'era.meta.json.gz')
    : path.join(dir, 'era.meta.json')
  const binPath = existsSync(path.join(dir, 'era.bin.gz'))
    ? path.join(dir, 'era.bin.gz')
    : path.join(dir, 'era.bin')

  if (!existsSync(metaPath) || !existsSync(binPath)) {
    failures.push(`${tc.era}: missing baked assets in ${dir} (run pnpm bake:${citySlug})`)
    continue
  }

  const meta = JSON.parse(new TextDecoder().decode(loadGz(metaPath))) as BakedEraMeta
  const binU8 = loadGz(binPath)
  const binBuf = binU8.buffer.slice(binU8.byteOffset, binU8.byteOffset + binU8.byteLength) as ArrayBuffer
  const city = unpackBakedEra(meta, binBuf)

  const boxCount = city.walkSurface ? city.walkSurface.boxGeom.length / 8 : 0
  if (boxCount === 0) {
    failures.push(`${tc.era}: unpacked walkSurface has 0 boxes (rebake required)`)
  }

  const ws = createWalkSurfaceIndex({
    data: city.walkSurface ?? createEmptyWalkSurfaceData(),
    lifeTable: city.lifeTable,
    ground: city.ground,
    groundRelief: city.groundRelief,
    chunkSize: city.chunkSize,
    wetAt: city.wetAt,
    lots: city.lots,
  })

  // Benchmark heightAt() across all nav nodes to guard frame-budget O(1) spatial grids
  const navCount = city.nav.nodes.length / 3
  const perfStart = performance.now()
  let yAcc = 0
  for (let i = 0; i < navCount; i++) {
    yAcc += ws.heightAt(city.nav.nodes[i * 3], city.nav.nodes[i * 3 + 2], tc.year)
  }
  const perfMs = performance.now() - perfStart
  const meanHeightAtMs = navCount > 0 ? perfMs / navCount : 0
  if (!Number.isFinite(yAcc)) {
    failures.push(`${tc.era}: non-finite walkSurface.heightAt() value detected`)
  }
  if (meanHeightAtMs > MAX_MEAN_HEIGHT_AT_MS) {
    failures.push(
      `${tc.era}: walkSurface.heightAt() mean latency ${meanHeightAtMs.toFixed(4)} ms/call exceeds ${MAX_MEAN_HEIGHT_AT_MS} ms budget`,
    )
  }

  // Unpack all real central chunk triangles (base mesh + lazy detail mesh + meshed nearSolids)
  const tris: UpwardTri[] = []
  hydrateLifeTable(city.lifeTable)
  for (const ch of city.chunks) {
    const [ci, cj] = ch.key.split(',').map(Number)
    if (Math.abs(ci) <= 1 && Math.abs(cj) <= 1) {
      collectUpwardTris(ch.mesh, tris, city.lifeTable, tc.year, -310, 310)
      const dpGz = path.join(dir, 'chunks', `${ci}_${cj}.bin.gz`)
      const dpRaw = path.join(dir, 'chunks', `${ci}_${cj}.bin`)
      const dp = existsSync(dpGz) ? dpGz : existsSync(dpRaw) ? dpRaw : null
      if (dp) {
        const u8 = loadGz(dp)
        const buf = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer
        const payload = unpackChunkDetail(buf)
        collectUpwardTris(payload.mesh, tris, city.lifeTable, tc.year, -310, 310)
        if (payload.nearSolids && payload.nearSolids.length > 0) {
          const mb = new MeshBuilder()
          for (const s of payload.nearSolids) meshSolid(mb, s, 0)
          collectUpwardTris(mb.build(), tris, city.lifeTable, tc.year, -310, 310)
        }
      }
    }
  }
  if (tris.length < 5000) {
    failures.push(`${tc.era}: auditTris=${tris.length} (< 5000 minimum — check mesh/lifeTable/surf decoding)`)
  }

  const cell = 12
  const grid = new Map<string, UpwardTri[]>()
  for (const tr of tris) {
    const x0 = Math.floor(tr.minX / cell), x1 = Math.floor(tr.maxX / cell)
    const z0 = Math.floor(tr.minZ / cell), z1 = Math.floor(tr.maxZ / cell)
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const k = `${gx},${gz}`
        let arr = grid.get(k)
        if (!arr) {
          arr = []
          grid.set(k, arr)
        }
        arr.push(tr)
      }
    }
  }

  const pal = paletteFor(city.era.culture)
  const crowd = new Crowd(city, plan, pal, false, 1800, [], 1000000, tc.year, undefined, ws)
  crowd.setYear(tc.year, 1)

  const camPos = new Vector3(0, 120, 220)
  const cam = new PerspectiveCamera(45, 1, 1, 5000)
  cam.position.copy(camPos)
  cam.lookAt(0, 18, 0)
  cam.updateMatrixWorld()
  cam.updateProjectionMatrix()

  let total = 0, ok = 0, minor = 0, calf = 0, waist = 0, deep = 0
  const samples: string[] = []

  for (const hr of [8, 11, 14, 17]) {
    crowd.repositionForHour(hr)
    crowd.update(0.016, hr, camPos, cam)
    for (let i = 0; i < crowd.size; i++) {
      const s = crowd.agentInfo(i)
      if (!s || s.absent || s.inside || !s.active) continue
      if (Math.abs(s.x) > 300 || Math.abs(s.z) > 300) continue
      total++
      const cand = grid.get(`${Math.floor(s.x / cell)},${Math.floor(s.z / cell)}`)
      let maxFloorDiff = 0
      let hitSurfK = -1
      if (cand) {
        for (const tr of cand) {
          const y = triYAt(tr, s.x, s.z)
          if (y === null) continue
          const dy = y - s.y
          if (dy > 0.12 && dy <= 1.85 && dy > maxFloorDiff) {
            maxFloorDiff = dy
            hitSurfK = tr.surfK
          }
        }
      }
      if (maxFloorDiff <= 0.12) ok++
      else if (maxFloorDiff <= 0.25) minor++
      else if (maxFloorDiff <= 0.65) {
        calf++
        if (samples.length < 5) {
          samples.push(`calf dy=${maxFloorDiff.toFixed(2)}m k=${hitSurfK} @ (${s.x.toFixed(1)}, ${s.y.toFixed(2)}, ${s.z.toFixed(1)}) hr=${hr}`)
        }
      } else if (maxFloorDiff <= 1.25) {
        waist++
        if (samples.length < 5) {
          samples.push(`waist dy=${maxFloorDiff.toFixed(2)}m k=${hitSurfK} @ (${s.x.toFixed(1)}, ${s.y.toFixed(2)}, ${s.z.toFixed(1)}) hr=${hr}`)
        }
      } else {
        deep++
        if (samples.length < 5) {
          samples.push(`deep dy=${maxFloorDiff.toFixed(2)}m k=${hitSurfK} @ (${s.x.toFixed(1)}, ${s.y.toFixed(2)}, ${s.z.toFixed(1)}) hr=${hr}`)
        }
      }
    }
  }

  if (total < 40) {
    failures.push(`${tc.era} (${tc.year}): insufficient central outdoor NPC samples (total=${total}, expected >= 40)`)
  }
  const okPct = total > 0 ? (ok / total) * 100 : 0
  const buriedCount = calf + waist + deep
  const buriedPct = total > 0 ? (buriedCount / total) * 100 : 0

  if (calf > 0) {
    failures.push(`${tc.era} (${tc.year}): ${calf} calf-deep buried NPCs (${samples.join(' ; ')})`)
  }
  if (tc.strictZeroDeep && (waist > 0 || deep > 0)) {
    failures.push(`${tc.era} (${tc.year}): ${waist} waist-deep, ${deep} deep buried NPCs (${samples.join(' ; ')})`)
  }
  if (okPct < tc.minOkPct) {
    failures.push(`${tc.era} (${tc.year}): OK=${okPct.toFixed(1)}% (< ${tc.minOkPct}% minimum)`)
  }
  if (buriedPct > tc.maxBuriedPct) {
    failures.push(`${tc.era} (${tc.year}): buried=${buriedPct.toFixed(1)}% (> ${tc.maxBuriedPct}% ceiling)`)
  }

  // Check #5: Baked solid-prop & low-wall (Saepta balustrade) colliders inside WalkSurfaceIndex
  const saepta = city.sites.find(s => s.id === 'a4-saepta')
  let saeptaWallMisses = 0
  if (saepta && saepta.built <= tc.year && (saepta.ruin ?? saepta.to) > tc.year) {
    const scos = Math.cos(saepta.rot), ssin = Math.sin(saepta.rot)
    const hallD = Math.min(20, saepta.W * 0.17)
    const endD = Math.min(18, saepta.L * 0.08)
    const courtL = Math.max(24, saepta.L - endD * 2 - 12)
    const courtW = Math.max(16, Math.max(12, saepta.W - hallD * 2 - 3.6) - 8)
    for (const su of [-1, 1]) {
      const uTest = su * courtL * 0.27
      for (const li of [-2, -1, 1, 2]) {
        const vTest = li * courtW * 0.14
        const wx = saepta.x + uTest * scos - vTest * ssin
        const wz = saepta.z + uTest * ssin + vTest * scos
        if (ws.sample(wx, wz, tc.year).walkable) saeptaWallMisses++
      }
    }
    if (saeptaWallMisses > 0) {
      failures.push(`${tc.era} (${tc.year}): ${saeptaWallMisses}/8 Saepta balustrade wall probes reported walkable=true (detail solid walls missing from WalkSurface!)`)
    }
  }
  let propColliderChecked = 0
  let propColliderMisses = 0
  for (const g of city.props) {
    if (!PROP_COLLIDERS[g.kind]) continue
    for (let i = 0; i + 6 < g.data.length && propColliderChecked < 200; i += 7) {
      const px = g.data[i], pz = g.data[i + 2], pFrom = g.data[i + 5], pTo = g.data[i + 6]
      if (tc.year < pFrom || tc.year >= pTo) continue
      if (px * px + pz * pz > 1100 * 1100) continue
      propColliderChecked++
      if (ws.sample(px, pz, tc.year).walkable) propColliderMisses++
    }
  }
  if (propColliderChecked > 10 && propColliderMisses > 0) {
    failures.push(`${tc.era} (${tc.year}): ${propColliderMisses}/${propColliderChecked} solid urban props reported walkable=true (missing from WalkSurfaceBuilder.addProps!)`)
  }

  // Check #6: Navmesh connectivity (0 disconnected standing urban POIs, <2% isolated homes, 0 Saepta wall-crossing edges)
  const navNodes = city.nav.nodes
  const navEdges = city.nav.edges
  const navEl = city.nav.edgeLife
  const navAdj: number[][] = Array.from({ length: navCount }, () => [])
  for (let i = 0; i < navEdges.length; i += 2) {
    const f = navEl ? navEl[i] : -1e6, t = navEl ? navEl[i + 1] : 1e6
    if (tc.year < f || tc.year >= t) continue
    navAdj[navEdges[i]].push(navEdges[i + 1])
    navAdj[navEdges[i + 1]].push(navEdges[i])
  }
  const navComp = new Int32Array(navCount).fill(-1)
  const navCompSize: number[] = []
  for (let i = 0; i < navCount; i++) {
    if (navComp[i] >= 0) continue
    const cid = navCompSize.length
    const q = [i]; navComp[i] = cid
    for (let qi = 0; qi < q.length; qi++) {
      for (const nb of navAdj[q[qi]]) if (navComp[nb] < 0) { navComp[nb] = cid; q.push(nb) }
    }
    navCompSize.push(q.length)
  }
  const largestComp = navCompSize.length ? Math.max(...navCompSize) : 0
  const minUrbanComp = Math.max(8, Math.min(20, Math.floor(largestComp * 0.05)))
  const discPois: string[] = []
  for (const poi of city.pois) {
    if (tc.year < poi.from || tc.year >= poi.to) continue
    if (Math.hypot(poi.x, poi.z) > 1500) continue
    const cSz = poi.node >= 0 && poi.node < navCount ? navCompSize[navComp[poi.node]] : 0
    if (cSz < minUrbanComp) discPois.push(`${poi.id}(comp=${cSz})`)
  }
  if (discPois.length > 0) {
    failures.push(`${tc.era} (${tc.year}): ${discPois.length} disconnected standing urban POI(s): ${discPois.slice(0, 6).join(', ')}`)
  }
  let standingHomes = 0, isolatedHomes = 0
  for (const h of city.homes) {
    if (tc.year < h.from || tc.year >= h.to) continue
    standingHomes++
    const cSz = h.node >= 0 && h.node < navCount ? navCompSize[navComp[h.node]] : 0
    if (cSz < 8) isolatedHomes++
  }
  if (standingHomes > 20 && isolatedHomes / standingHomes > 0.02) {
    failures.push(`${tc.era} (${tc.year}): ${isolatedHomes}/${standingHomes} (${(100 * isolatedHomes / standingHomes).toFixed(1)}%) standing homes snapped to isolated nav islands`)
  }
  let saeptaBadEdges = 0
  if (saepta && saepta.built <= tc.year && (saepta.ruin ?? saepta.to) > tc.year) {
    const scos = Math.cos(saepta.rot), ssin = Math.sin(saepta.rot)
    const inSaepta = (x: number, z: number) => {
      const dx = x - saepta.x, dz = z - saepta.z
      return Math.abs(dx * scos + dz * ssin) <= saepta.L * 0.48 && Math.abs(-dx * ssin + dz * scos) <= saepta.W * 0.45
    }
    for (let i = 0; i < navEdges.length; i += 2) {
      const f = navEl ? navEl[i] : -1e6, t = navEl ? navEl[i + 1] : 1e6
      if (tc.year < f || tc.year >= t) continue
      const a = navEdges[i], b = navEdges[i + 1]
      const ax = navNodes[a * 3], az = navNodes[a * 3 + 2]
      const bx = navNodes[b * 3], bz = navNodes[b * 3 + 2]
      if (!inSaepta((ax + bx) * 0.5, (az + bz) * 0.5)) continue
      if (!ws.isSegmentClear(ax, az, bx, bz, tc.year, 0.70, 0.25, 0.85)) saeptaBadEdges++
    }
    if (saeptaBadEdges > 0) {
      failures.push(`${tc.era} (${tc.year}): ${saeptaBadEdges} nav edge(s) inside Saepta Julia cross a blocked balustrade wall or solid prop`)
    }
  }

  // Check #7: Live Crowd zero wall/prop clipping across central Forum AND Campus Martius / Saepta Julia
  let blockedNpcs = 0
  let totalCheckedNpcs = 0
  const blockedSamples: string[] = []
  const probeCenters: [number, number][] = [[0, 0]]
  if (saepta && saepta.built <= tc.year && (saepta.ruin ?? saepta.to) > tc.year) {
    probeCenters.push([saepta.x, saepta.z])
  }
  for (const [cx, cz] of probeCenters) {
    const pCamPos = new Vector3(cx, 95, cz + 140)
    cam.position.copy(pCamPos)
    cam.lookAt(cx, 12, cz)
    cam.updateMatrixWorld()
    for (const hr of [10.5, 15.15]) {
      crowd.repositionForHour(hr)
      crowd.update(0.016, hr, pCamPos, cam)
      for (let i = 0; i < crowd.size; i++) {
        const s = crowd.agentInfo(i)
        if (!s || s.absent || s.inside || !s.active) continue
        if (Math.hypot(s.x - cx, s.z - cz) > 320) continue
        totalCheckedNpcs++
        const sm = ws.sample(s.x, s.z, tc.year)
        if (!sm.walkable) {
          blockedNpcs++
          if (blockedSamples.length < 5) {
            blockedSamples.push(`(${s.x.toFixed(1)},${s.z.toFixed(1)}) act="${s.activity}"`)
          }
        }
      }
    }
  }
  const blockedNpcPct = totalCheckedNpcs > 0 ? (blockedNpcs / totalCheckedNpcs) * 100 : 0
  if (blockedNpcPct > 0.5) {
    failures.push(`${tc.era} (${tc.year}): ${blockedNpcs}/${totalCheckedNpcs} (${blockedNpcPct.toFixed(2)}%) outdoor NPCs clipping walls/props (${blockedSamples.join(' ; ')})`)
  }

  // Verify every active Forum / Imperial Fora POI nav node matches walkSurface.heightAt exactly
  const forumSummary: string[] = []
  for (const poi of city.pois) {
    if (/forum|templum-pacis/i.test(poi.id) && poi.from <= tc.year && tc.year < poi.to) {
      const nx = city.nav.nodes[poi.node * 3]
      const ny = city.nav.nodes[poi.node * 3 + 1]
      const nz = city.nav.nodes[poi.node * 3 + 2]
      const wy = ws.heightAt(nx, nz, tc.year)
      const delta = Math.abs(ny - wy)
      forumSummary.push(`${poi.id}:Δ=${delta.toFixed(3)}m`)
      if (delta > 0.01) {
        failures.push(`${tc.era} (${tc.year}): POI ${poi.id} nav node y=${ny.toFixed(2)} differs from walkSurface y=${wy.toFixed(2)} by ${delta.toFixed(3)}m`)
      }
    }
  }

  console.log(
    `✓ ${tc.era.padEnd(22)} (yr=${String(tc.year).padStart(4)}) | tris=${String(tris.length).padStart(5)} | NPCs=${ok}/${total} OK (${okPct.toFixed(1)}%) | minor=${minor} calf=${calf} waist=${waist} deep=${deep} | wall/prop-clip=${blockedNpcs}/${totalCheckedNpcs} (${blockedNpcPct.toFixed(2)}%) | discPOIs=${discPois.length} | heightAt=${meanHeightAtMs.toFixed(4)}ms/call${forumSummary.length ? ` | ${forumSummary.join(', ')}` : ''}`,
  )
}

if (failures.length > 0) {
  console.error('\nBAKED NPC GROUNDING AUDIT FAILED:')
  for (const f of failures) console.error(`  ✗ ${f}`)
  process.exit(1)
}

console.log('\nALL BAKED WALKSURFACE & NPC GROUNDING CHECKS PASSED!')
