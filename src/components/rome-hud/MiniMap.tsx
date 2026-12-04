"use client";

// A plan of the city as it stands in the year shown, drawn from the same data the 3D city is built
// from: river, streets, walls, quarters and landmark footprints, with the camera's view, the crowd,
// the named figures and the player marked on top. Click or drag to move the camera.
import React, { useEffect, useRef } from "react";
import { toLocal } from "@/worlds/cities/engine";
import type { HudThemeId } from "./hudThemes";
import type { HudApi } from "./hudTypes";

interface MapStyle {
  land: string;
  quarter: string;
  water: string;
  street: string;
  major: string;
  wall: string;
  site: string;
  ruin: string;
  green: string;
  people: string;
  view: string;
  notable: string;
  player: string;
  quest: string;
  grid?: string;
}

// The plan in the dark kit: a black ground, ochre streets and monuments, cinnabar walls and errand.
const STYLES: Record<HudThemeId, MapStyle> = {
  roma: {
    land: "#1a0e0b",
    quarter: "#3f281f",
    water: "#4f7584",
    street: "#8f7c68",
    major: "#dccbab",
    wall: "#d4573d",
    site: "#b8965a",
    ruin: "#77695c",
    green: "#3d4d32",
    people: "#f4ebdc",
    view: "#f4ebdc",
    notable: "#ffffff",
    player: "#ffffff",
    quest: "#e0694d",
  },
};

export interface MiniMapProps {
  api: HudApi;
  theme: HudThemeId;
  year: number;
  eraId: string;
  /** CSS pixels: the canvas is square */
  size: number;
  /** metres shown across the map */
  span: number;
  /** what the map is centred on: the city centre, the walking player, or the camera's target */
  follow?: "city" | "player" | "view";
  /** a quest waypoint to mark */
  waypoint?: { x: number; z: number } | null;
  round?: boolean;
  label: string;
  onPick?: (x: number, z: number) => void;
  /** a double-click on the plan: go down to the street at that spot */
  onDrop?: (x: number, z: number) => void;
}

export default function MiniMap({
  api,
  theme,
  year,
  eraId,
  size,
  span,
  follow = "city",
  waypoint = null,
  round = false,
  label,
  onPick,
  onDrop,
}: MiniMapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const centerRef = useRef({ x: 0, z: 0 });
  const baseKeyRef = useRef("");
  const waypointRef = useRef(waypoint);
  const dragRef = useRef(false);

  useEffect(() => {
    waypointRef.current = waypoint;
  }, [waypoint]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.round(size * dpr);
    canvas.width = px;
    canvas.height = px;
    const style = STYLES[theme];
    const y = Math.round(year);
    let disposed = false;

    const toPx = (wx: number, wz: number): [number, number] => [
      ((wx - centerRef.current.x) / span + 0.5) * px,
      ((wz - centerRef.current.z) / span + 0.5) * px,
    ];
    const metres = (m: number) => (m / span) * px;

    const drawBase = () => {
      const ctrl = api.getController();
      if (!ctrl) return false;
      const base = baseRef.current ?? document.createElement("canvas");
      baseRef.current = base;
      base.width = px;
      base.height = px;
      const g = base.getContext("2d");
      if (!g) return false;
      g.fillStyle = style.land;
      g.fillRect(0, 0, px, px);
      if (style.grid) {
        g.strokeStyle = style.grid;
        g.lineWidth = 1;
        const stepM = span > 3000 ? 500 : 100;
        const x0 = Math.floor((centerRef.current.x - span / 2) / stepM) * stepM;
        const z0 = Math.floor((centerRef.current.z - span / 2) / stepM) * stepM;
        g.beginPath();
        for (let m = x0; m < centerRef.current.x + span / 2; m += stepM) {
          const [gx] = toPx(m, 0);
          g.moveTo(gx, 0);
          g.lineTo(gx, px);
        }
        for (let m = z0; m < centerRef.current.z + span / 2; m += stepM) {
          const [, gy] = toPx(0, m);
          g.moveTo(0, gy);
          g.lineTo(px, gy);
        }
        g.stroke();
      }
      const path = (pts: readonly (readonly [number, number])[], close: boolean) => {
        g.beginPath();
        pts.forEach((p, i) => {
          const [sx, sy] = toPx(p[0], p[1]);
          if (i === 0) g.moveTo(sx, sy);
          else g.lineTo(sx, sy);
        });
        if (close) g.closePath();
      };
      const alive = (f: { from?: number; to?: number }) =>
        (f.from === undefined || y >= f.from) && (f.to === undefined || y < f.to);

      // built-up quarters
      g.fillStyle = style.quarter;
      for (const d of ctrl.city.audit.districts) {
        if (y < d.from || y >= d.to || d.poly.length < 3) continue;
        g.globalAlpha = 0.35 + Math.min(0.5, d.density * 0.5);
        path(d.poly, true);
        g.fill();
      }
      g.globalAlpha = 1;
      // gardens and groves
      g.fillStyle = style.green;
      g.globalAlpha = 0.7;
      for (const green of ctrl.plan.greenery ?? []) {
        if (!alive(green) || green.points.length < 3) continue;
        path(green.points.map((p) => toLocal(ctrl.frame, p)), true);
        g.fill();
      }
      g.globalAlpha = 1;
      // the river and the lakes
      g.lineCap = "round";
      g.lineJoin = "round";
      for (const w of ctrl.plan.water ?? []) {
        if (!alive(w)) continue;
        const pts = w.points.map((p) => toLocal(ctrl.frame, p));
        if (w.kind === "river" || w.kind === "canal") {
          g.strokeStyle = style.water;
          g.lineWidth = Math.max(1.5 * dpr, metres(w.width_m ?? w.width ?? 60));
          path(pts, false);
          g.stroke();
        } else {
          g.fillStyle = style.water;
          path(pts, true);
          g.fill();
        }
      }
      // streets
      for (const s of ctrl.city.audit.streets) {
        if (y < s.from || y >= s.to || s.pts.length < 2) continue;
        if (!s.major && span > 2600) continue;
        g.strokeStyle = s.major ? style.major : style.street;
        g.globalAlpha = s.major ? 0.95 : 0.6;
        g.lineWidth = Math.max((s.major ? 1.1 : 0.6) * dpr, metres(s.width));
        path(s.pts, false);
        g.stroke();
      }
      g.globalAlpha = 1;
      // walls
      for (const w of ctrl.plan.walls ?? []) {
        if (!alive(w)) continue;
        const ruined = w.ruin !== undefined && y >= w.ruin;
        g.strokeStyle = style.wall;
        g.lineWidth = Math.max(1.6 * dpr, metres(10));
        g.setLineDash(ruined ? [3 * dpr, 3 * dpr] : []);
        path(w.points.map((p) => toLocal(ctrl.frame, p)), !!w.closed);
        g.stroke();
      }
      g.setLineDash([]);
      // landmarks
      for (const s of ctrl.city.sites) {
        if (y < s.from || y >= s.to) continue;
        const ruined = s.ruin !== undefined && y >= s.ruin;
        const [cx, cy] = toPx(s.x, s.z);
        const L = Math.max(2 * dpr, metres(s.L));
        const W = Math.max(2 * dpr, metres(s.W));
        g.save();
        g.translate(cx, cy);
        g.rotate(s.rot);
        g.fillStyle = ruined ? style.ruin : style.site;
        g.globalAlpha = s.type === "plaza" || s.type === "forum" ? 0.45 : 0.95;
        g.fillRect(-L / 2, -W / 2, L, W);
        g.restore();
      }
      g.globalAlpha = 1;
      return true;
    };

    const drawLive = () => {
      if (disposed) return;
      const ctrl = api.getController();
      const g = canvas.getContext("2d");
      if (!ctrl || !g) return;
      const walk = api.getWalk();
      const view = api.getView();
      const anchor =
        follow === "player" && walk
          ? walk
          : follow === "view" && view && !dragRef.current
            ? view
            : follow === "city"
              ? { x: 0, z: 0 }
              : null;
      if (anchor) {
        // re-centre in whole steps so the base layer is only redrawn now and then
        const step = span / 6;
        const cx = Math.round(anchor.x / step) * step;
        const cz = Math.round(anchor.z / step) * step;
        if (cx !== centerRef.current.x || cz !== centerRef.current.z) {
          centerRef.current = { x: cx, z: cz };
          baseKeyRef.current = "";
        }
      }
      const key = `${ctrl.city.era.id}:${y}:${theme}:${px}:${span}:${centerRef.current.x}:${centerRef.current.z}`;
      if (baseKeyRef.current !== key) {
        if (!drawBase()) return;
        baseKeyRef.current = key;
      }
      if (baseRef.current) g.drawImage(baseRef.current, 0, 0);

      // the crowd: a sample of residents out of doors
      g.fillStyle = style.people;
      const dot = Math.max(1, (span > 2600 ? 0.9 : 1.6) * dpr);
      const total = ctrl.crowd.size;
      const stride = span > 2600 ? 4 : 2;
      for (let i = 0; i < total; i += stride) {
        const pos = ctrl.crowd.position(i);
        if (!pos) continue;
        const [sx, sy] = toPx(pos.x, pos.z);
        if (sx < 0 || sy < 0 || sx > px || sy > px) continue;
        g.fillRect(sx - dot / 2, sy - dot / 2, dot, dot);
      }

      // named figures
      for (const n of api.getNotables()) {
        const [sx, sy] = toPx(n.x, n.z);
        const r = 3.2 * dpr;
        g.fillStyle = style.notable;
        g.strokeStyle = style.land;
        g.lineWidth = dpr;
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const rr = k % 2 === 0 ? r : r * 0.45;
          g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
        g.stroke();
      }

      // uncollected weapon & armor caches (warm gold diamonds)
      for (const cache of api.getGearCaches()) {
        if (cache.collected) continue;
        const [sx, sy] = toPx(cache.x, cache.z);
        if (sx < 2 || sy < 2 || sx > px - 2 || sy > px - 2) continue;
        const r = (span > 2600 ? 2.4 : 3.4) * dpr;
        g.fillStyle = "#f2c96b";
        g.strokeStyle = style.land;
        g.lineWidth = dpr;
        g.beginPath();
        g.moveTo(sx, sy - r);
        g.lineTo(sx + r, sy);
        g.lineTo(sx, sy + r);
        g.lineTo(sx - r, sy);
        g.closePath();
        g.fill();
        g.stroke();
      }

      const wp = waypointRef.current;
      if (wp) {
        const [sx, sy] = toPx(wp.x, wp.z);
        const cx = Math.max(6 * dpr, Math.min(px - 6 * dpr, sx));
        const cy = Math.max(6 * dpr, Math.min(px - 6 * dpr, sy));
        g.strokeStyle = style.quest;
        g.lineWidth = 2 * dpr;
        g.beginPath();
        g.arc(cx, cy, 4.5 * dpr, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = style.quest;
        g.beginPath();
        g.arc(cx, cy, 1.6 * dpr, 0, Math.PI * 2);
        g.fill();
      }

      if (walk) {
        const [sx, sy] = toPx(walk.x, walk.z);
        const a = (walk.bearing * Math.PI) / 180;
        g.save();
        g.translate(sx, sy);
        g.rotate(a);
        g.fillStyle = style.player;
        g.strokeStyle = style.land;
        g.lineWidth = dpr;
        g.beginPath();
        g.moveTo(0, -6 * dpr);
        g.lineTo(4 * dpr, 5 * dpr);
        g.lineTo(0, 2.5 * dpr);
        g.lineTo(-4 * dpr, 5 * dpr);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      } else if (view) {
        // the camera's ground target and the wedge it looks along
        const [sx, sy] = toPx(view.x, view.z);
        const reach = Math.max(9 * dpr, metres(Math.min(view.distance * 1.3, span * 0.45)));
        g.save();
        g.translate(sx, sy);
        g.rotate(view.bearing);
        g.fillStyle = style.view;
        g.globalAlpha = 0.22;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(-reach * 0.42, -reach);
        g.lineTo(reach * 0.42, -reach);
        g.closePath();
        g.fill();
        g.globalAlpha = 1;
        g.strokeStyle = style.view;
        g.lineWidth = 1.4 * dpr;
        g.stroke();
        g.restore();
        g.fillStyle = style.view;
        g.beginPath();
        g.arc(sx, sy, 2.4 * dpr, 0, Math.PI * 2);
        g.fill();
      }
    };

    baseKeyRef.current = "";
    drawLive();
    const timer = window.setInterval(drawLive, follow === "player" ? 160 : 280);
    return () => {
      disposed = true;
      window.clearInterval(timer);
    };
  }, [api, theme, year, eraId, size, span, follow]);

  const pick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!onPick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width - 0.5;
    const v = (e.clientY - rect.top) / rect.height - 0.5;
    onPick(centerRef.current.x + u * span, centerRef.current.z + v * span);
  };

  return (
    <canvas
      ref={canvasRef}
      className={round ? "rh-map-canvas is-round" : "rh-map-canvas"}
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
      onPointerDown={(e) => {
        if (!onPick) return;
        dragRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
        pick(e);
      }}
      onPointerMove={(e) => {
        if (dragRef.current) pick(e);
      }}
      onPointerUp={(e) => {
        dragRef.current = false;
        e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        dragRef.current = false;
      }}
      onDoubleClick={(e) => {
        if (!onDrop) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const u = (e.clientX - rect.left) / rect.width - 0.5;
        const v = (e.clientY - rect.top) / rect.height - 0.5;
        onDrop(centerRef.current.x + u * span, centerRef.current.z + v * span);
      }}
    />
  );
}
