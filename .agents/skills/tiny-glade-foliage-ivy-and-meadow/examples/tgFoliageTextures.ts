import * as THREE from "three";
import { mulberry32 } from "./tgClearanceField";

/**
 * Generates an organic, scalloped painterly gouache leaf-tuft cluster texture:
 * solid velvety inner core (zero sky holes inside crowns) + 68 plump rounded
 * leaf-dab brushstrokes around the perimeter carved by alphaTest.
 */
export function createBrushLeafTexture(seed = 271828, size = 512): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rng = mulberry32(seed);
  const sScale = size / 512;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // 1. Solid velvety pillowy gouache inner core (zero sky holes inside canopy)
  for (let i = 0; i < 48; i++) {
    const rad = Math.pow(rng(), 0.65) * (size * 0.25);
    const ang = rng() * Math.PI * 2;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    const rx = (44 + rng() * 26) * sScale;
    const ry = rx * (0.76 + rng() * 0.22);
    const v = Math.round(192 + rng() * 38);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng() * Math.PI * 2);
    ctx.fillStyle = `rgba(${v + 4}, ${v + 8}, ${v - 10}, 1.0)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 2. Plump rounded gouache leaf-dab perimeter (fluffy cloud edge, never spiky needles)
  const rimDabs = 68;
  for (let i = 0; i < rimDabs; i++) {
    const t = i / rimDabs;
    const dist = (0.46 + 0.34 * Math.pow(rng(), 0.55)) * (size * 0.45);
    const ang = t * Math.PI * 2 + (rng() - 0.5) * 0.22;
    const lx = cx + Math.cos(ang) * dist;
    const ly = cy + Math.sin(ang) * dist;

    const rx = (22 + rng() * 18) * sScale;
    const ry = rx * (0.74 + rng() * 0.24);
    const rot = rng() * Math.PI * 2;

    const baseV = Math.round(202 + (dist / (size * 0.45)) * 40 + (rng() - 0.5) * 20);
    const r = Math.min(255, baseV + 6);
    const g = Math.min(255, baseV + 9);
    const b = Math.max(145, baseV - 10);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.98)`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Generates Tiny Glade's tall foxglove / lupine / lavender flower spike card
 * with lush basal leaves and neutral-white stacked bell clusters tinted per instance in GLSL.
 */
export function createFlowerSpikeTexture(seed = 4242): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const rng = mulberry32(seed);

  ctx.strokeStyle = "rgba(86, 126, 62, 0.95)";
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.96);
  ctx.quadraticCurveTo(w * 0.47, h * 0.52, w * 0.51, h * 0.12);
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const by = h * (0.88 - i * 0.045);
    ctx.save();
    ctx.translate(w * 0.5, by);
    ctx.rotate(side * (0.45 + rng() * 0.35));
    ctx.fillStyle = `rgba(${72 + Math.round(rng() * 25)}, ${115 + Math.round(rng() * 28)}, ${52 + Math.round(rng() * 16)}, 0.95)`;
    ctx.beginPath();
    ctx.ellipse(side * 24, -8, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (let i = 0; i < 42; i++) {
    const t = i / 42;
    const py = h * (0.72 - t * 0.62);
    const spread = (1.0 - t * 0.72) * 34;
    const px = w * 0.5 + (rng() - 0.5) * 2.0 * spread;
    const r = (13 + rng() * 9) * (1.0 - t * 0.42);
    const v = Math.round(215 + t * 38);

    const g = ctx.createRadialGradient(px, py - r * 0.2, r * 0.15, px, py, r);
    g.addColorStop(0, "rgba(255, 255, 255, 0.98)");
    g.addColorStop(0.75, `rgba(${v}, ${v - 8}, ${v}, 0.94)`);
    g.addColorStop(1, `rgba(${v - 25}, ${v - 30}, ${v - 15}, 0.0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a 5-petal wild meadow floret (chamomile, clover, buttercup, wild thyme)
 * with a warm golden pollen center.
 */
export function createDaintyFloretTexture(size = 64): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  const s = size / 64;
  const c = size * 0.5;

  ctx.fillStyle = "rgba(255, 255, 255, 0.98)";
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c + Math.cos(ang) * 11 * s, c + Math.sin(ang) * 11 * s, 9.5 * s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "rgba(255, 205, 75, 1.0)";
  ctx.beginPath();
  ctx.arc(c, c, 6.5 * s, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a soft warm radial puff sprite for curling chimney hearth smoke.
 */
export function createSoftPuffTexture(size = 128): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size * 0.5;
  const g = ctx.createRadialGradient(c, c, 4 * (size / 128), c, c, c * 0.95);
  g.addColorStop(0.0, "rgba(255, 250, 244, 0.88)");
  g.addColorStop(0.45, "rgba(246, 236, 232, 0.44)");
  g.addColorStop(1.0, "rgba(235, 224, 226, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
