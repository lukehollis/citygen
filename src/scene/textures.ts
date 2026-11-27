import * as THREE from "three";
import { mulberry32 } from "./noise";

/**
 * Generates an organic, scalloped painterly leaf-tuft cluster texture with
 * distinct individual almond/teardrop leaf brushstrokes around the perimeter
 * (NEVER a smooth circular blob — alphaTest carves lacy individual leaves!).
 */
export function createBrushLeafTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rng = mulberry32(271828);
  const cx = size * 0.5;
  const cy = size * 0.5;

  // 1. Solid velvety pillowy gouache inner core (zero sky holes inside canopy!)
  for (let i = 0; i < 48; i++) {
    const rad = Math.pow(rng(), 0.65) * (size * 0.25);
    const ang = rng() * Math.PI * 2;
    const x = cx + Math.cos(ang) * rad;
    const y = cy + Math.sin(ang) * rad;
    const rx = 44 + rng() * 26;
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

  // 2. Plump rounded chubby gouache leaf-dab perimeter (fluffy broccoli/cloud edge, NOT spiky needles!)
  const rimDabs = 68;
  for (let i = 0; i < rimDabs; i++) {
    const t = i / rimDabs;
    const dist = (0.46 + 0.34 * Math.pow(rng(), 0.55)) * (size * 0.45);
    const ang = t * Math.PI * 2 + (rng() - 0.5) * 0.22;
    const lx = cx + Math.cos(ang) * dist;
    const ly = cy + Math.sin(ang) * dist;

    const rx = 22 + rng() * 18;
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
 * Generates Tiny Glade's signature tall purple/lavender/foxglove flower spike card
 * with lush basal leaves and stacked bell/petal clusters.
 */
export function createFlowerSpikeTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 384;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, w, h);

  const rng = mulberry32(4242);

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
 * Generates crisp, painterly 3-to-5-lobed heart-shaped Hedera (ivy) & Vitis
 * leaf rosette cluster texture with delicate central veins and crisp alpha silhouettes.
 */
export function createVineClusterTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);

  const rng = mulberry32(71719);

  function drawPointedIvyLeaf(
    lx: number,
    ly: number,
    len: number,
    rot: number,
    lum: number
  ) {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);

    // Classic 3-lobed cordate Hedera helix leaf silhouette
    const w = len * 0.86;
    ctx.fillStyle = `rgba(${lum - 6}, ${Math.min(255, lum + 12)}, ${Math.max(120, lum - 24)}, 0.99)`;
    ctx.beginPath();
    ctx.moveTo(0, -len * 0.62); // Pointed apical tip
    // Right upper sinus -> right lateral lobe -> right cordate base
    ctx.bezierCurveTo(w * 0.24, -len * 0.34, w * 0.58, -len * 0.24, w * 0.56, -len * 0.04);
    ctx.bezierCurveTo(w * 0.52, len * 0.22, w * 0.36, len * 0.48, w * 0.08, len * 0.44);
    ctx.quadraticCurveTo(0, len * 0.30, -w * 0.08, len * 0.44);
    // Left cordate base -> left lateral lobe -> apical tip
    ctx.bezierCurveTo(-w * 0.36, len * 0.48, -w * 0.52, len * 0.22, -w * 0.56, -len * 0.04);
    ctx.bezierCurveTo(-w * 0.58, -len * 0.24, -w * 0.24, -len * 0.34, 0, -len * 0.62);
    ctx.closePath();
    ctx.fill();

    // Soft lighter gouache upper-blade sheen & midrib vein
    ctx.strokeStyle = `rgba(${Math.min(255, lum + 24)}, ${Math.min(255, lum + 32)}, ${Math.min(255, lum + 4)}, 0.42)`;
    ctx.lineWidth = Math.max(1.5, len * 0.055);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, len * 0.30);
    ctx.lineTo(0, -len * 0.42);
    ctx.moveTo(0, len * 0.12);
    ctx.lineTo(w * 0.32, -len * 0.05);
    ctx.moveTo(0, len * 0.12);
    ctx.lineTo(-w * 0.32, -len * 0.05);
    ctx.stroke();

    ctx.restore();
  }

  // Layer 1: Darker shaded interior ivy leaves
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + (rng() - 0.5) * 0.32;
    const rad = 28 + Math.pow(rng(), 0.7) * 96;
    const lx = size * 0.5 + Math.cos(ang) * rad;
    const ly = size * 0.5 + Math.sin(ang) * rad;
    const leafLen = 68 + rng() * 34;
    const rot = ang + Math.PI * 0.5 + (rng() - 0.5) * 0.75;
    drawPointedIvyLeaf(lx, ly, leafLen, rot, Math.round(168 + rng() * 30));
  }

  // Layer 2: Crisp sunlit outer & crown ivy leaves fanning outward
  for (let i = 0; i < 18; i++) {
    const ang = i * 2.39996 + (rng() - 0.5) * 0.28;
    const rad = Math.pow(i / 18, 0.62) * 142;
    const lx = size * 0.5 + Math.cos(ang) * rad;
    const ly = size * 0.5 + Math.sin(ang) * rad;
    const leafLen = (76 - (rad / 142) * 18) + rng() * 22;
    const rot = ang + Math.PI * 0.5 + (rng() - 0.5) * 0.65;
    drawPointedIvyLeaf(lx, ly, leafLen, rot, Math.round(206 + rng() * 42));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export function createSoftPuffTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size * 0.5;
  const g = ctx.createRadialGradient(c, c, 4, c, c, c * 0.95);
  g.addColorStop(0.0, "rgba(255, 250, 244, 0.88)");
  g.addColorStop(0.45, "rgba(246, 236, 232, 0.44)");
  g.addColorStop(1.0, "rgba(235, 224, 226, 0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
