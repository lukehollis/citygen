"use client";

// Everything the HUD draws in the world rather than in a bar. On foot: waymarks over the places worth
// walking to (a name, a distance, a diamond and a stem that touches the place), a dotted trail along
// the streets to the errand in hand, an arrow on the screen edge when the errand lies off screen, and,
// while "sight" is held, the people and shops around you named where they stand plus the ages of the
// spot you are standing on. From above: the errand's waymark only (the atlas labels name the rest).
// Positions are written straight to the DOM every frame; React only re-renders when the set changes.
import React, { useEffect, useRef, useState } from "react";
import { formatYear, toLocal, type MusedCitySceneController } from "@/worlds/cities/engine";
import type { HudApi, ViewMode } from "./hudTypes";
import { Icon, type IconName } from "./icons";
import { SOLID_SITE_TYPES } from "./walkController";

export interface WorldGoal {
  x: number;
  z: number;
  title: string;
  note: string;
}

interface SiteMark {
  id: string;
  name: string;
  icon: IconName;
  x: number;
  y: number;
  z: number;
  cache?: boolean;
}

interface NearLabel {
  id: string;
  kind: "person" | "door";
  name: string;
  note: string;
  /** crowd index for a person; fixed ground point for a door */
  index?: number;
  x: number;
  y: number;
  z: number;
}

interface Echo {
  year: number;
  text: string;
  now?: boolean;
}

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const shortName = (name: string) => name.replace(/\s*\(.*\)$/, "");
const wrap180 = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** True where the HUD's own corners or active overlays sit, so a mark in the world never lands under their text. */
export function inHudCorner(
  x: number,
  y: number,
  halfW = 105,
  plateH = 54,
  avoidWorldMarks = false
): boolean {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (x - halfW < 14 || x + halfW > w - 14 || y - plateH < 14 || y > h - 118) return true;
  if (x - halfW < 380 && y - plateH < 130) return true;
  if (x + halfW > w - 280 && y - plateH < 145) return true;
  const left = x - halfW - 8;
  const right = x + halfW + 8;
  const top = y - plateH - 8;
  const bottom = y + 8;
  if (overlayRects().some((b) => right > b.left && left < b.right && bottom > b.top && top < b.bottom)) {
    return true;
  }
  if (avoidWorldMarks) {
    return worldMarkRects().some((b) => right > b.left && left < b.right && bottom > b.top && top < b.bottom);
  }
  return false;
}

/** Active HUD overlay boxes, read at most every 120 ms (world marks ask many times a frame). */
let cardRectAt = -1;
let cachedOverlayRects: DOMRect[] = [];
let cachedWorldMarkRects: DOMRect[] = [];
function readOverlays(): void {
  const now = performance.now();
  if (now - cardRectAt <= 120) return;
  cardRectAt = now;
  cachedOverlayRects = Array.from(
    document.querySelectorAll(
      ".rh-evbar, .rh-evspeech, .glade-speech-bubble, .rh-figures, .rh-nameplate, .rh-arena-hud, .rh-guide-card, .rh-panel, .rh-place, .glade-talk-panel"
    )
  )
    .map((b) => b.getBoundingClientRect())
    .filter((b) => b.width > 2 && b.height > 2);
  cachedWorldMarkRects = Array.from(document.querySelectorAll(".rh-wm.is-cache, .rh-wm.is-goal"))
    .map((b) => b.getBoundingClientRect())
    .filter((b) => b.width > 2 && b.height > 2);
}
function overlayRects(): DOMRect[] {
  readOverlays();
  return cachedOverlayRects;
}
function worldMarkRects(): DOMRect[] {
  readOverlays();
  return cachedWorldMarkRects;
}

export function formatDistance(m: number): string {
  if (m >= 950) return `${(m / 1000).toFixed(1)} km`;
  if (m >= 100) return `${Math.round(m / 10) * 10} m`;
  return `${Math.max(1, Math.round(m))} m`;
}

function siteIcon(type: string): IconName {
  if (/fountain|aqueduct|bath|spring|nymph|cistern|naumachia/.test(type)) return "water";
  if (/gate|wall|fort|camp|castra|tower/.test(type)) return "shield";
  if (/market|macellum|horre|warehouse|port|emporium/.test(type)) return "amphora";
  if (/house|domus|villa|palace|insula/.test(type)) return "house";
  return "column";
}

// --- the streets as a graph, for the trail -----------------------------------------------------------------

interface StreetGraph {
  /** x, z pairs */
  nodes: Float32Array;
  start: Int32Array;
  next: Int32Array;
  /** which connected piece of the network each node belongs to, and how many nodes each piece has */
  piece: Int32Array;
  pieceSize: number[];
  cell: number;
  grid: Map<number, number[]>;
}

const CELL = 24;
const cellKey = (cx: number, cz: number) => (cx + 4096) * 8192 + (cz + 4096);

let graphCache: { key: string; city: unknown; graph: StreetGraph } | null = null;

/**
 * The streets that can be walked in the year shown: the same navigation graph the crowd walks on
 * (city.nav, present in baked worlds), kept as a compact adjacency with a grid to find the node
 * nearest a point. Only nodes on a live street are indexed.
 */
function streetGraph(ctrl: MusedCitySceneController, year: number): StreetGraph {
  const key = `${ctrl.city.era.id}:${year}`;
  if (graphCache && graphCache.key === key && graphCache.city === ctrl.city) return graphCache.graph;
  const nav = ctrl.city.nav;
  const count = nav.nodes.length / 3;
  const nodes = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    nodes[i * 2] = nav.nodes[i * 3];
    nodes[i * 2 + 1] = nav.nodes[i * 3 + 2];
  }
  const live: number[] = [];
  const deg = new Int32Array(count + 1);
  for (let e = 0; e + 1 < nav.edges.length; e += 2) {
    if (nav.edgeLife && (year < nav.edgeLife[e] || year >= nav.edgeLife[e + 1])) continue;
    const u = nav.edges[e];
    const v = nav.edges[e + 1];
    live.push(u, v);
    deg[u]++;
    deg[v]++;
  }
  const start = new Int32Array(count + 1);
  for (let i = 0; i < count; i++) start[i + 1] = start[i] + deg[i];
  const next = new Int32Array(start[count]);
  const fill = start.slice(0, count);
  for (let i = 0; i < live.length; i += 2) {
    next[fill[live[i]]++] = live[i + 1];
    next[fill[live[i + 1]]++] = live[i];
  }
  const grid = new Map<number, number[]>();
  for (let i = 0; i < count; i++) {
    if (deg[i] === 0) continue;
    const k = cellKey(Math.floor(nodes[i * 2] / CELL), Math.floor(nodes[i * 2 + 1] / CELL));
    const list = grid.get(k);
    if (list) list.push(i);
    else grid.set(k, [i]);
  }
  // the network comes in pieces (an island, a walled precinct, a quarter cut off in this year)
  const piece = new Int32Array(count).fill(-1);
  const pieceSize: number[] = [];
  const stack: number[] = [];
  for (let i = 0; i < count; i++) {
    if (piece[i] >= 0 || deg[i] === 0) continue;
    const id = pieceSize.length;
    let size = 0;
    piece[i] = id;
    stack.push(i);
    while (stack.length) {
      const at = stack.pop() as number;
      size++;
      for (let e = start[at]; e < start[at + 1]; e++) {
        const nb = next[e];
        if (piece[nb] < 0) {
          piece[nb] = id;
          stack.push(nb);
        }
      }
    }
    pieceSize.push(size);
  }
  const graph: StreetGraph = { nodes, start, next, piece, pieceSize, cell: CELL, grid };
  graphCache = { key, city: ctrl.city, graph };
  return graph;
}

/** The node nearest a point; with `piece`, only nodes of that piece of the network count. */
function nearestNode(g: StreetGraph, x: number, z: number, reach = 90, piece = -1): number {
  const cx = Math.floor(x / g.cell);
  const cz = Math.floor(z / g.cell);
  const rings = Math.ceil(reach / g.cell);
  let best = -1;
  let bd = reach * reach;
  for (let r = 0; r <= rings; r++) {
    for (let ox = -r; ox <= r; ox++) {
      for (let oz = -r; oz <= r; oz++) {
        if (Math.max(Math.abs(ox), Math.abs(oz)) !== r) continue;
        const list = g.grid.get(cellKey(cx + ox, cz + oz));
        if (!list) continue;
        for (const i of list) {
          if (piece >= 0 && g.piece[i] !== piece) continue;
          const dx = g.nodes[i * 2] - x;
          const dz = g.nodes[i * 2 + 1] - z;
          const d = dx * dx + dz * dz;
          if (d < bd) {
            bd = d;
            best = i;
          }
        }
      }
    }
    // a hit in this ring cannot be beaten by more than one ring further out
    if (best >= 0 && (r + 1) * g.cell > Math.sqrt(bd) + g.cell) break;
  }
  return best;
}

/** A* along the streets; null when the two ends are not joined. */
function streetPath(g: StreetGraph, from: number, to: number, maxVisit = 60000): number[] | null {
  if (from < 0 || to < 0) return null;
  const n = g.nodes.length / 2;
  const cost = new Float32Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  const tx = g.nodes[to * 2];
  const tz = g.nodes[to * 2 + 1];
  const heap: number[] = [];
  const prio: number[] = [];
  const push = (id: number, p: number) => {
    let i = heap.length;
    heap.push(id);
    prio.push(p);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (prio[up] <= p) break;
      heap[i] = heap[up];
      prio[i] = prio[up];
      i = up;
    }
    heap[i] = id;
    prio[i] = p;
  };
  const pop = () => {
    const top = heap[0];
    const lastId = heap.pop() as number;
    const lastP = prio.pop() as number;
    const len = heap.length;
    if (len > 0) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= len) break;
        if (c + 1 < len && prio[c + 1] < prio[c]) c++;
        if (prio[c] >= lastP) break;
        heap[i] = heap[c];
        prio[i] = prio[c];
        i = c;
      }
      heap[i] = lastId;
      prio[i] = lastP;
    }
    return top;
  };
  cost[from] = 0;
  push(from, 0);
  let visits = 0;
  while (heap.length > 0 && visits++ < maxVisit) {
    const at = pop();
    if (done[at]) continue;
    done[at] = 1;
    if (at === to) {
      const out: number[] = [];
      for (let i = to; i >= 0; i = prev[i]) out.push(i);
      return out.reverse();
    }
    const ax = g.nodes[at * 2];
    const az = g.nodes[at * 2 + 1];
    for (let e = g.start[at]; e < g.start[at + 1]; e++) {
      const b = g.next[e];
      if (done[b]) continue;
      const bx = g.nodes[b * 2];
      const bz = g.nodes[b * 2 + 1];
      const c = cost[at] + Math.hypot(bx - ax, bz - az);
      if (c < cost[b]) {
        cost[b] = c;
        prev[b] = at;
        push(b, c + Math.hypot(tx - bx, tz - bz));
      }
    }
  }
  return null;
}

// --- open ground, for cutting corners -------------------------------------------------------------------

interface LotGrid {
  cell: number;
  cells: Map<number, number[]>;
}

const LOT_CELL = 20;
let lotCache: { key: string; city: unknown; grid: LotGrid } | null = null;

/** The houses standing in the year shown, by grid cell, so a point can be tested against a handful of them. */
function lotGrid(ctrl: MusedCitySceneController, year: number): LotGrid {
  const key = `${ctrl.city.era.id}:${year}`;
  if (lotCache && lotCache.key === key && lotCache.city === ctrl.city) return lotCache.grid;
  const f = ctrl.city.lots.f;
  const cells = new Map<number, number[]>();
  for (let i = 0; i < f.length / 8; i++) {
    if (year < f[i * 8 + 5] || year >= f[i * 8 + 6]) continue;
    const r = Math.hypot(f[i * 8 + 3], f[i * 8 + 4]) / 2 + 0.6;
    const x0 = Math.floor((f[i * 8] - r) / LOT_CELL);
    const x1 = Math.floor((f[i * 8] + r) / LOT_CELL);
    const z0 = Math.floor((f[i * 8 + 1] - r) / LOT_CELL);
    const z1 = Math.floor((f[i * 8 + 1] + r) / LOT_CELL);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = cellKey(cx, cz);
        const list = cells.get(k);
        if (list) list.push(i);
        else cells.set(k, [i]);
      }
    }
  }
  const grid: LotGrid = { cell: LOT_CELL, cells };
  lotCache = { key, city: ctrl.city, grid };
  return grid;
}

/** Whether a walker could not stand here: inside a house, inside a solid monument, or in the water. */
function blockedAt(
  ctrl: MusedCitySceneController,
  lots: LotGrid,
  x: number,
  z: number,
  year: number,
  sites: MusedCitySceneController["city"]["sites"] = ctrl.city.sites
): boolean {
  const f = ctrl.city.lots.f;
  const list = lots.cells.get(cellKey(Math.floor(x / lots.cell), Math.floor(z / lots.cell)));
  if (list) {
    for (const i of list) {
      const dx = x - f[i * 8];
      const dz = z - f[i * 8 + 1];
      const c = Math.cos(-f[i * 8 + 2]);
      const sn = Math.sin(-f[i * 8 + 2]);
      if (Math.abs(dx * c - dz * sn) <= f[i * 8 + 3] / 2 + 0.6 && Math.abs(dx * sn + dz * c) <= f[i * 8 + 4] / 2 + 0.6) {
        return true;
      }
    }
  }
  let onBridge = false;
  for (const s of sites) {
    if (year < s.from || year >= s.to) continue;
    const dx = x - s.x;
    const dz = z - s.z;
    const reach = Math.max(s.L, s.W) * 0.75;
    if (dx * dx + dz * dz > reach * reach) continue;
    const c = Math.cos(-s.rot);
    const sn = Math.sin(-s.rot);
    if (Math.abs(dx * c - dz * sn) > s.L / 2 || Math.abs(dx * sn + dz * c) > s.W / 2) continue;
    if (s.type === "bridge") onBridge = true;
    else if (SOLID_SITE_TYPES.has(s.type) && year >= s.built) return true;
  }
  return !onBridge && ctrl.city.wetAt([x, z]);
}

// --- the way round: a path over open ground from the walker toward the errand ----------------------------------

const GRID_M = 2.5;

/**
 * A walkable way from one point to another over the open ground between the houses and monuments:
 * A* on a coarse grid laid over the stretch between them, pulled taut and with its corners rounded.
 * The errand is often a door or a room, so the path ends at the open ground nearest it and takes one
 * last step in. Null when no way exists inside the stretch searched.
 */
function localPath(
  ctrl: MusedCitySceneController,
  lots: LotGrid,
  year: number,
  sx: number,
  sz: number,
  tx: number,
  tz: number
): [number, number][] | null {
  const pad = 42;
  const minX = Math.min(sx, tx) - pad;
  const minZ = Math.min(sz, tz) - pad;
  const W = Math.ceil((Math.abs(tx - sx) + pad * 2) / GRID_M) + 1;
  const H = Math.ceil((Math.abs(tz - sz) + pad * 2) / GRID_M) + 1;
  if (W * H > 48000) return null;
  const maxX = minX + W * GRID_M;
  const maxZ = minZ + H * GRID_M;
  // the monuments that can matter here, picked out once
  const sites = ctrl.city.sites.filter((s) => {
    const reach = Math.max(s.L, s.W) * 0.75;
    return s.x + reach > minX && s.x - reach < maxX && s.z + reach > minZ && s.z - reach < maxZ;
  });
  const state = new Int8Array(W * H); // 0 not looked at, 1 open, 2 blocked
  const open = (cx: number, cz: number) => {
    if (cx < 0 || cz < 0 || cx >= W || cz >= H) return false;
    const i = cz * W + cx;
    if (state[i] === 0) {
      state[i] = blockedAt(ctrl, lots, minX + (cx + 0.5) * GRID_M, minZ + (cz + 0.5) * GRID_M, year, sites) ? 2 : 1;
    }
    return state[i] === 1;
  };
  const scx = Math.floor((sx - minX) / GRID_M);
  const scz = Math.floor((sz - minZ) / GRID_M);
  const tcx = Math.floor((tx - minX) / GRID_M);
  const tcz = Math.floor((tz - minZ) / GRID_M);
  state[scz * W + scx] = 1;
  let gcx = tcx;
  let gcz = tcz;
  if (!open(tcx, tcz)) {
    let best = Infinity;
    for (let r = 1; r <= 12 && best === Infinity; r++) {
      for (let ox = -r; ox <= r; ox++) {
        for (let oz = -r; oz <= r; oz++) {
          if (Math.max(Math.abs(ox), Math.abs(oz)) !== r || !open(tcx + ox, tcz + oz)) continue;
          // of the open cells this far out, the one on your side of the place
          const d = Math.hypot(ox, oz) * 4 + Math.hypot(tcx + ox - scx, tcz + oz - scz);
          if (d < best) {
            best = d;
            gcx = tcx + ox;
            gcz = tcz + oz;
          }
        }
      }
    }
    if (best === Infinity) return null;
  }

  const cost = new Float32Array(W * H).fill(Infinity);
  const prev = new Int32Array(W * H).fill(-1);
  const done = new Uint8Array(W * H);
  const heap: number[] = [];
  const prio: number[] = [];
  const push = (id: number, p: number) => {
    let i = heap.length;
    heap.push(id);
    prio.push(p);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (prio[up] <= p) break;
      heap[i] = heap[up];
      prio[i] = prio[up];
      i = up;
    }
    heap[i] = id;
    prio[i] = p;
  };
  const pop = () => {
    const top = heap[0];
    const lastId = heap.pop() as number;
    const lastP = prio.pop() as number;
    const len = heap.length;
    if (len > 0) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= len) break;
        if (c + 1 < len && prio[c + 1] < prio[c]) c++;
        if (prio[c] >= lastP) break;
        heap[i] = heap[c];
        prio[i] = prio[c];
        i = c;
      }
      heap[i] = lastId;
      prio[i] = lastP;
    }
    return top;
  };
  const startId = scz * W + scx;
  const goalId = gcz * W + gcx;
  cost[startId] = 0;
  push(startId, 0);
  let found = false;
  let visits = 0;
  while (heap.length > 0 && visits++ < 30000) {
    const at = pop();
    if (done[at]) continue;
    done[at] = 1;
    if (at === goalId) {
      found = true;
      break;
    }
    const cx = at % W;
    const cz = (at - cx) / W;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        if (ox === 0 && oz === 0) continue;
        const nx = cx + ox;
        const nz = cz + oz;
        if (!open(nx, nz)) continue;
        // no squeezing between two corners
        if (ox !== 0 && oz !== 0 && (!open(cx + ox, cz) || !open(cx, cz + oz))) continue;
        const id = nz * W + nx;
        if (done[id]) continue;
        const c = cost[at] + (ox !== 0 && oz !== 0 ? 1.4142 : 1);
        if (c < cost[id]) {
          cost[id] = c;
          prev[id] = at;
          const dx = Math.abs(nx - gcx);
          const dz = Math.abs(nz - gcz);
          push(id, c + Math.max(dx, dz) + 0.4142 * Math.min(dx, dz));
        }
      }
    }
  }
  if (!found) return null;

  const cells: [number, number][] = [];
  for (let id = goalId; id >= 0; id = prev[id]) {
    const cx = id % W;
    cells.push([minX + (cx + 0.5) * GRID_M, minZ + ((id - cx) / W + 0.5) * GRID_M]);
  }
  cells.reverse();
  cells[0] = [sx, sz];
  if (gcx === tcx && gcz === tcz) cells[cells.length - 1] = [tx, tz];

  // pull it taut: go straight to the furthest point that can be reached without crossing anything
  const clear = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az);
    for (let d = 1.25; d < len; d += 1.25) {
      const t = d / len;
      if (!open(Math.floor((ax + (bx - ax) * t - minX) / GRID_M), Math.floor((az + (bz - az) * t - minZ) / GRID_M))) {
        return false;
      }
    }
    return true;
  };
  const taut: [number, number][] = [cells[0]];
  for (let i = 0; i < cells.length - 1; ) {
    let j = cells.length - 1;
    while (j > i + 1 && !clear(cells[i][0], cells[i][1], cells[j][0], cells[j][1])) j--;
    taut.push(cells[j]);
    i = j;
  }
  if (gcx !== tcx || gcz !== tcz) taut.push([tx, tz]);

  // round the corners so it reads as a way someone would walk
  let line = taut;
  for (let pass = 0; pass < 2 && line.length > 2; pass++) {
    const out: [number, number][] = [line[0]];
    for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i];
      const [bx, bz] = line[i + 1];
      if (i > 0) out.push([ax * 0.75 + bx * 0.25, az * 0.75 + bz * 0.25]);
      if (i < line.length - 2) out.push([ax * 0.25 + bx * 0.75, az * 0.25 + bz * 0.75]);
    }
    out.push(line[line.length - 1]);
    line = out;
  }
  return line;
}

/**
 * The way along the streets to a far errand, when the network gives a sensible one (it has gaps, and
 * a route more than about twice the straight distance is no help to someone on foot).
 */
function streetRoute(
  ctrl: MusedCitySceneController,
  year: number,
  sx: number,
  sz: number,
  gx: number,
  gz: number
): [number, number][] | null {
  const graph = streetGraph(ctrl, year);
  let a = nearestNode(graph, sx, sz, 160);
  let home = a >= 0 ? graph.piece[a] : -1;
  if (home < 0 || graph.pieceSize[home] < 400) {
    home = graph.pieceSize.indexOf(Math.max(0, ...graph.pieceSize));
    a = home >= 0 ? nearestNode(graph, sx, sz, 400, home) : -1;
  }
  const b = home >= 0 ? nearestNode(graph, gx, gz, 2400, home) : -1;
  const ids = streetPath(graph, a, b);
  if (!ids) return null;
  const pts: [number, number][] = [[sx, sz]];
  for (const id of ids) pts.push([graph.nodes[id * 2], graph.nodes[id * 2 + 1]]);
  pts.push([gx, gz]);
  let routed = 0;
  for (let i = 1; i < pts.length; i++) routed += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return routed > Math.hypot(gx - sx, gz - sz) * 1.7 + 30 ? null : pts;
}

/** The point a given distance along a line of points. */
function pointAlong(pts: [number, number][], dist: number): [number, number] {
  let left = dist;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    if (len >= left) {
      const t = len > 0 ? left / len : 0;
      return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t];
    }
    left -= len;
  }
  return pts[pts.length - 1];
}

// --- the component -----------------------------------------------------------------------------------------

/** how far ahead the trail is drawn, how far apart its marks lie, and how big each is on the ground (metres) */
const TRAIL_REACH = 72;
const TRAIL_STEP = 1.5;
const TRAIL_MARK = 0.2;
/** a far errand is approached a stretch at a time */
const TRAIL_AIM = 210;

export default function WorldMarks({
  api,
  ready,
  viewMode,
  year,
  eraId,
  minYear,
  maxYear,
  goal,
  sight,
  onYear,
}: {
  api: HudApi;
  ready: boolean;
  viewMode: ViewMode;
  year: number;
  eraId: string;
  minYear: number;
  maxYear: number;
  goal: WorldGoal | null;
  /** the player is holding the sight key */
  sight: boolean;
  onYear: (year: number) => void;
}) {
  const [sites, setSites] = useState<SiteMark[]>([]);
  const [near, setNear] = useState<NearLabel[]>([]);
  const [echoes, setEchoes] = useState<{ place: string; rows: Echo[] } | null>(null);

  const siteRefs = useRef(new Map<string, HTMLSpanElement>());
  const nearRefs = useRef(new Map<string, HTMLSpanElement>());
  const goalRef = useRef<HTMLSpanElement | null>(null);
  const edgeRef = useRef<HTMLSpanElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sitesLive = useRef<SiteMark[]>([]);
  const nearLive = useRef<NearLabel[]>([]);
  const goalLive = useRef(goal);
  const pathRef = useRef<{ pts: [number, number][]; fromX: number; fromZ: number; gx: number; gz: number } | null>(null);

  const walking = viewMode === "walk";
  const y = Math.round(year);

  useEffect(() => {
    goalLive.current = goal;
    sitesLive.current = sites;
    nearLive.current = near;
  }, [goal, sites, near]);

  // --- a few times a second: what is near, and the way to the errand --------------------------------------
  useEffect(() => {
    if (!ready) return;
    const scan = () => {
      const ctrl = api.getController();
      const walk = api.getWalk();
      if (!ctrl || !walking || !walk) {
        setSites((cur) => (cur.length ? [] : cur));
        setNear((cur) => (cur.length ? [] : cur));
        setEchoes(null);
        pathRef.current = null;
        return;
      }
      // the places worth walking to: nearby uncollected gear caches + nearest monuments you are not standing in
      const here = ctrl.places.siteAt(walk.x, walk.z, y);
      // walking, one nearby thing is named at a time (holding F names the rest)
      const cacheLimit = sight ? 5 : 1;
      const cacheReach = sight ? 380 : 165;
      const nearCaches: SiteMark[] = api
        .getGearCaches()
        .filter((c) => !c.collected)
        .map((c) => ({ c, d: Math.hypot(c.x - walk.x, c.z - walk.z) }))
        .filter(({ d }) => d > 4.2 && d < cacheReach)
        .sort((a, b) => a.d - b.d)
        .slice(0, cacheLimit)
        .map(({ c }) => ({
          id: `cache:${c.id}`,
          name: c.name,
          icon: c.kind === "rack" ? ("sword" as IconName) : ("helmet" as IconName),
          x: c.x,
          y: c.y + 1.85,
          z: c.z,
          cache: true,
        }));
      const limit = sight ? 6 : 1;
      const found: SiteMark[] = [
        ...nearCaches,
        ...ctrl.city.sites
          .map((s, i) => ({ s, i, d: Math.hypot(s.x - walk.x, s.z - walk.z) - Math.max(s.L, s.W) / 2 }))
          .filter(({ s, i, d }) => i !== here && y >= s.from && y < s.to && d > 6 && d < 650)
          .sort((a, b) => a.d - b.d)
          .slice(0, limit)
          .map(({ s }) => ({
            id: s.id,
            name: shortName(s.name),
            icon: siteIcon(s.type),
            x: s.x,
            y: ctrl.heightAt(s.x, s.z) + Math.min(Math.max(s.H || 6, 4), 16) + 2,
            z: s.z,
          })),
      ];
      setSites((cur) => (cur.map((c) => c.id).join("|") === found.map((c) => c.id).join("|") ? cur : found));

      // sight: the people out of doors and the shops within a few steps
      if (sight) {
        const labels: NearLabel[] = [];
        const people: { i: number; d: number }[] = [];
        const total = ctrl.crowd.size;
        for (let i = 0; i < total; i++) {
          const p = ctrl.crowd.position(i);
          if (!p) continue;
          const d = Math.hypot(p.x - walk.x, p.z - walk.z);
          if (d < 34 && d > 0.8) people.push({ i, d });
        }
        people.sort((a, b) => a.d - b.d);
        for (const { i } of people.slice(0, 7)) {
          const info = ctrl.crowd.agentInfo(i);
          if (!info || !info.active) continue;
          const occ = info.citizen?.occupation ?? info.work?.occupation ?? info.role;
          const behTag =
            info.behavior === "sitting_resting" ? "resting"
              : info.behavior === "dozing" ? "dozing"
                : info.behavior === "sleeping" ? "sleeping"
                  : info.behavior === "eating_meal" || info.behavior === "snacking" ? "eating"
                    : info.behavior === "drinking_tavern" ? "drinking"
                      : info.behavior === "social_circle" ? `group of ${info.circleSize ?? 3}`
                        : info.behavior === "chatting_pair" ? "chatting"
                          : info.behavior === "haggling" ? "bargaining"
                            : info.behavior === "browsing_stall" ? "browsing"
                              : info.behavior === "reading_notice" ? "reading"
                                : info.behavior === "drawing_water" ? "at fountain"
                                  : info.behavior === "praying" ? "praying"
                                    : info.behavior === "playing_games" ? "playing"
                                      : info.behavior === "cheering" ? "cheering"
                                        : info.behavior === "dallying" || info.behavior === "people_watching" ? "lingering"
                                          : "";
          labels.push({
            id: `p${i}`,
            kind: "person",
            index: i,
            name: (info.citizen?.name ?? cap(info.role)).split(",")[0],
            note: behTag ? `${occ} · ${behTag}` : occ,
            x: info.x,
            y: info.y,
            z: info.z,
          });
        }
        const f = ctrl.city.lots.f;
        const doors: { i: number; d: number }[] = [];
        for (let i = 0; i < f.length / 8; i++) {
          if (!ctrl.city.lots.trade[i]) continue;
          const d = Math.hypot(f[i * 8] - walk.x, f[i * 8 + 1] - walk.z);
          if (d < 46 && y >= f[i * 8 + 5] && y < f[i * 8 + 6]) doors.push({ i, d });
        }
        doors.sort((a, b) => a.d - b.d);
        for (const { i } of doors.slice(0, 6)) {
          const trade = ctrl.places.tradeOfLot(i, y);
          if (!trade) continue;
          const street = ctrl.city.streetNames[ctrl.city.lots.street[i]]?.name;
          const lx = f[i * 8];
          const lz = f[i * 8 + 1];
          labels.push({
            id: `d${i}`,
            kind: "door",
            name: cap(trade.label),
            note: street ? `on ${street}` : "shop",
            x: lx,
            y: ctrl.heightAt(lx, lz) + 3.2,
            z: lz,
          });
        }
        setNear((cur) => (cur.map((c) => c.id).join("|") === labels.map((c) => c.id).join("|") ? cur : labels));

        // the ages of this spot: what was built, burned or lost within a stone's throw
        const rows: Echo[] = [];
        let place = "This street";
        const spot = here >= 0 ? ctrl.city.sites[here] : null;
        if (spot) place = shortName(spot.name);
        for (const s of ctrl.city.sites) {
          const d = Math.hypot(s.x - walk.x, s.z - walk.z) - Math.max(s.L, s.W) / 2;
          if (d > 70) continue;
          const name = shortName(s.name);
          rows.push({ year: s.built, text: `${name} is built` });
          if (s.ruin !== undefined) rows.push({ year: s.ruin, text: `${name} falls into ruin` });
          if (s.to < maxYear) rows.push({ year: s.to, text: `${name} is gone` });
        }
        for (const ev of ctrl.timeline.events ?? []) {
          if (!ev.at) continue;
          const [ex, ez] = toLocal(ctrl.frame, ev.at);
          if (Math.hypot(ex - walk.x, ez - walk.z) > (ev.radius_m ?? 200) + 120) continue;
          rows.push({ year: ev.year, text: ev.title });
        }
        const inRange = rows.filter((r) => r.year >= minYear && r.year <= maxYear && r.year !== y);
        const before = inRange.filter((r) => r.year < y).sort((a, b) => b.year - a.year).slice(0, 3);
        const after = inRange.filter((r) => r.year > y).sort((a, b) => a.year - b.year).slice(0, 3);
        const ladder = [...after.reverse(), { year: y, text: "You are here", now: true }, ...before];
        setEchoes((cur) =>
          cur && cur.place === place && cur.rows.map((r) => `${r.year}${r.text}`).join("|") === ladder.map((r) => `${r.year}${r.text}`).join("|")
            ? cur
            : { place, rows: ladder }
        );
      } else {
        setNear((cur) => (cur.length ? [] : cur));
        setEchoes(null);
      }

      // the trail: a way over open ground, round the houses and monuments, toward the errand in hand
      const g = goalLive.current;
      const have = pathRef.current;
      if (!g) {
        pathRef.current = null;
      } else if (
        !have ||
        have.gx !== g.x ||
        have.gz !== g.z ||
        Math.hypot(have.fromX - walk.x, have.fromZ - walk.z) > 9
      ) {
        let aim: [number, number] = [g.x, g.z];
        if (Math.hypot(g.x - walk.x, g.z - walk.z) > TRAIL_AIM) {
          // far off: make for a point on the street route if there is a sensible one, else on the straight line
          const route = streetRoute(ctrl, y, walk.x, walk.z, g.x, g.z);
          aim = pointAlong(route ?? [[walk.x, walk.z], [g.x, g.z]], TRAIL_AIM);
        }
        const pts = localPath(ctrl, lotGrid(ctrl, y), y, walk.x, walk.z, aim[0], aim[1]) ?? [[walk.x, walk.z], aim];
        pathRef.current = { pts, fromX: walk.x, fromZ: walk.z, gx: g.x, gz: g.z };
      }
    };
    scan();
    const timer = window.setInterval(scan, 500);
    return () => window.clearInterval(timer);
  }, [api, ready, walking, y, eraId, sight, minYear, maxYear]);

  // --- every frame: put the marks where their places are on screen --------------------------------------
  useEffect(() => {
    if (!ready) return;
    let raf = 0;
    const place = (el: HTMLElement | null | undefined, x: number, yy: number, z: number, anchor = "translate(-50%, -100%)") => {
      if (!el) return false;
      const p = api.project(x, yy, z);
      if (!p || !p.visible) {
        el.style.display = "none";
        return false;
      }
      el.style.display = "";
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) ${anchor}`;
      return true;
    };
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const ctrl = api.getController();
      const walk = api.getWalk();
      const view = api.getView();
      const from = walk ?? view;

      const taken: { x: number; y: number; halfW: number; h: number }[] = [];
      for (const s of sitesLive.current) {
        const el = siteRefs.current.get(s.id);
        if (!el) continue;
        const p = api.project(s.x, s.y, s.z);
        const estW = s.cache ? Math.max(240, s.name.length * 11 + 44) : Math.max(150, s.name.length * 9 + 36);
        const halfW = Math.max(estW, el.offsetWidth || 0) * 0.5;
        const plateH = Math.max(s.cache ? 90 : 54, el.offsetHeight || 0);
        // kept clear of each other and of the corners, where the HUD's own text sits
        const crowded = p
          ? taken.some((t) => Math.abs(t.x - p.x) < t.halfW + halfW + 10 && Math.abs(t.y - p.y) < Math.max(t.h, plateH) + 8) ||
            inHudCorner(p.x, p.y, halfW, plateH)
          : true;
        if (!p || !p.visible || crowded) {
          el.style.display = "none";
          continue;
        }
        taken.push({ x: p.x, y: p.y, halfW, h: plateH });
        el.style.display = "";
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -100%)`;
        const dist = el.querySelector("small");
        if (dist && walk) dist.textContent = formatDistance(Math.hypot(s.x - walk.x, s.z - walk.z));
      }

      // what sight names: nearest first, and a label gives way rather than sit on another, a site mark, or clip the right edge
      const named: { x: number; y: number }[] = [];
      const vw = window.innerWidth;
      for (const n of nearLive.current) {
        const el = nearRefs.current.get(n.id);
        if (!el) continue;
        const pos = n.index !== undefined ? ctrl?.crowd.position(n.index) : null;
        const p = pos
          ? api.project(pos.x, pos.y + 1.15, pos.z)
          : api.project(n.x, n.y + (n.kind === "person" ? 1.15 : 0), n.z);
        const flipLeft = Boolean(p && p.x > vw - 220);
        const cx = p ? (flipLeft ? p.x - 95 : p.x + 95) : 0;
        const blocked = p
          ? inHudCorner(p.x, p.y) ||
            inHudCorner(cx, p.y) ||
            (flipLeft ? p.x < 210 : p.x > vw - 18) ||
            taken.some((t) => Math.abs(t.x - cx) < 150 && Math.abs(t.y - p.y) < 42) ||
            named.some((t) => Math.abs(t.x - cx) < 190 && Math.abs(t.y - p.y) < 36)
          : true;
        if (!p || !p.visible || blocked) {
          el.style.display = "none";
          continue;
        }
        named.push({ x: cx, y: p.y });
        el.style.display = "";
        el.style.transform = flipLeft
          ? `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(calc(-100% + 4.5px), -50%)`
          : `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-4.5px, -50%)`;
      }

      const g = goalLive.current;
      const inArenaMatch = Boolean(api.getCombatSnapshot()?.match?.active);
      const goalEl = goalRef.current;
      const edgeEl = edgeRef.current;
      let goalShown = false;
      if (g && !inArenaMatch && ctrl && goalEl) {
        goalShown = place(goalEl, g.x, ctrl.heightAt(g.x, g.z) + 3.4, g.z);
        if (goalShown && from) {
          const dist = goalEl.querySelector("small > i");
          if (dist) dist.textContent = formatDistance(Math.hypot(g.x - from.x, g.z - from.z));
        }
      } else if (goalEl) {
        goalEl.style.display = "none";
      }
      if (edgeEl) {
        if (g && !inArenaMatch && walk && !goalShown) {
          const bearing = (Math.atan2(g.x - walk.x, -(g.z - walk.z)) * 180) / Math.PI;
          const right = wrap180(bearing - walk.bearing) >= 0;
          edgeEl.style.display = "";
          edgeEl.dataset.side = right ? "r" : "l";
          const dist = edgeEl.querySelector("small > i");
          if (dist) dist.textContent = formatDistance(Math.hypot(g.x - walk.x, g.z - walk.z));
        } else {
          edgeEl.style.display = "none";
        }
      }

      // the dotted trail on the ground (suppressed during an active Colosseum arena match so no errand trail crosses the sand)
      const canvas = canvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
          canvas.width = Math.round(w * dpr);
          canvas.height = Math.round(h * dpr);
        }
        const c = canvas.getContext("2d");
        if (c) {
          c.setTransform(dpr, 0, 0, dpr, 0, 0);
          c.clearRect(0, 0, w, h);
          const path = pathRef.current;
          if (path && walk && ctrl && g && !inArenaMatch) {
            // begin at the point of the path nearest your feet, so what is already behind you is dropped
            const pts = path.pts;
            let seg = 0;
            let segT = 0;
            let bd = Infinity;
            for (let i = 0; i < Math.min(pts.length - 1, 60); i++) {
              const [ax, az] = pts[i];
              const [bx, bz] = pts[i + 1];
              const len2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1;
              const t = Math.max(0, Math.min(1, ((walk.x - ax) * (bx - ax) + (walk.z - az) * (bz - az)) / len2));
              const d = Math.hypot(ax + (bx - ax) * t - walk.x, az + (bz - az) * t - walk.z);
              if (d < bd) {
                bd = d;
                seg = i;
                segT = t;
              }
            }
            // seen from behind, the ground just ahead is hidden by your own figure: no marks are drawn over it
            const feet = walk.firstPerson ? null : api.project(walk.x, walk.y, walk.z);
            const head = walk.firstPerson ? null : api.project(walk.x, walk.y + 1.9, walk.z);
            const bodyHalf = feet && head ? Math.max(14, (feet.y - head.y) * 0.3) : 0;
            let travelled = 0;
            let next = 2;
            let n = 0;
            c.shadowColor = "rgba(224, 105, 77, 0.9)";
            c.shadowBlur = 6;
            c.fillStyle = "#fff3dc";
            for (let i = seg; i < pts.length - 1 && travelled < TRAIL_REACH; i++) {
              const t0 = i === seg ? segT : 0;
              const [bx, bz] = pts[i + 1];
              const ax = pts[i][0] + (bx - pts[i][0]) * t0;
              const az = pts[i][1] + (bz - pts[i][1]) * t0;
              const len = Math.hypot(bx - ax, bz - az);
              if (len < 0.01) continue;
              const ux = (bx - ax) / len;
              const uz = (bz - az) / len;
              while (next <= travelled + len && next < TRAIL_REACH) {
                const d = next - travelled;
                const x = ax + ux * d;
                const z = az + uz * d;
                const ground = (n < 16 ? ctrl.walkHeightAt(x, z, walk.y) : ctrl.heightAt(x, z)) + 0.06;
                const p = api.project(x, ground, z);
                next += TRAIL_STEP;
                n++;
                if (!p || !p.visible) continue;
                if (feet && head && Math.abs(p.x - feet.x) < bodyHalf && p.y > head.y - 8 && p.y < feet.y + 6) continue;
                // each mark is a small disc lying on the paving, so it shrinks and flattens with distance
                const along = api.project(x + ux * TRAIL_MARK, ground, z + uz * TRAIL_MARK);
                const across = api.project(x - uz * TRAIL_MARK, ground, z + ux * TRAIL_MARK);
                if (!along || !across) continue;
                const ra = Math.max(1.1, Math.min(11, Math.hypot(along.x - p.x, along.y - p.y)));
                const rb = Math.max(1.1, Math.min(11, Math.hypot(across.x - p.x, across.y - p.y)));
                c.globalAlpha = Math.max(0.18, 1 - (next - TRAIL_STEP) / TRAIL_REACH);
                c.beginPath();
                c.ellipse(p.x, p.y, ra, rb, Math.atan2(along.y - p.y, along.x - p.x), 0, Math.PI * 2);
                c.fill();
              }
              travelled += len;
            }
            c.globalAlpha = 1;
            c.shadowBlur = 0;
          }
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [api, ready]);

  return (
    <div className="rh-world" aria-hidden={!sight}>
      {walking && <canvas ref={canvasRef} className="rh-trail" />}

      {sites.map((s) => (
        <span
          key={s.id}
          className={s.cache ? "rh-wm is-cache" : "rh-wm"}
          style={{ display: "none" }}
          ref={(el) => {
            if (el) siteRefs.current.set(s.id, el);
            else siteRefs.current.delete(s.id);
          }}
        >
          <b>{s.name}</b>
          <small />
          <span className="rh-wm-d">
            <Icon name={s.icon} size={13} />
          </span>
        </span>
      ))}

      {goal && (
        <>
          <span ref={goalRef} className="rh-wm is-goal" style={{ display: "none" }}>
            <b>{goal.title.split(":")[0]}</b>
            <small>
              {goal.note} · <i />
            </small>
            <span className="rh-wm-d">
              <Icon name="pin" size={13} />
            </span>
          </span>
          {walking && (
            <span ref={edgeRef} className="rh-edge" data-side="r" style={{ display: "none" }}>
              <i />
              <span>
                <b>{goal.title.split(":")[0]}</b>
                <small>
                  <i />
                </small>
              </span>
            </span>
          )}
        </>
      )}

      {near.map((n) => (
        <span
          key={n.id}
          className={`rh-lb is-${n.kind}`}
          style={{ display: "none" }}
          ref={(el) => {
            if (el) nearRefs.current.set(n.id, el);
            else nearRefs.current.delete(n.id);
          }}
        >
          <span>
            <b>{n.name}</b>
            <small>{n.note}</small>
          </span>
        </span>
      ))}

      {sight && echoes && echoes.rows.length > 1 && (
        <aside className="rh-ladder" aria-label={`${echoes.place} through the ages`}>
          <h4>
            {echoes.place}
            <small>through the ages</small>
          </h4>
          <ol>
            {echoes.rows.map((r) => (
              <li key={`${r.year}-${r.text}`} className={r.now ? "is-now" : undefined}>
                {r.now ? (
                  <>
                    <b>{formatYear(r.year)}</b>
                    <span>{r.text}</span>
                  </>
                ) : (
                  <button type="button" onClick={() => onYear(r.year)} title={`See this place in ${formatYear(r.year)}`}>
                    <b>{formatYear(r.year)}</b>
                    <span>{r.text}</span>
                  </button>
                )}
              </li>
            ))}
          </ol>
          <p>Click a year to stand here then.</p>
        </aside>
      )}
    </div>
  );
}
