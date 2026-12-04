"use client";

// Aurelia Severa, baker of the Subura and the player's guide, drawn as her own 3D figure: the `vilica`
// body (seed 4480) in the flour apron with the bread basket she wears in the Forum vignette
// (`historicalEventStage.ts`), lit and graded by the wardrobe stage like the figure in the equipment panel.
//
// Every portrait on screen shares one small offscreen stage (one WebGL context); each frame is copied into
// the portrait's own canvas. The stage is built on first use and let go a few seconds after the last
// portrait leaves.
import React, { useEffect, useRef } from "react";
import type { CharacterAnimState } from "@/scene/romanCharacterRig";
import type { WardrobeStage } from "@/scene/wardrobeStage";
import type { CharacterCombatLoadout } from "./combatCatalog";

export type AureliaMood = "welcome" | "point" | "drama" | "proud" | "idle";
/** `bust`: waist up, for the round button; `figure`: head to foot, for the guide card */
export type AureliaFraming = "bust" | "figure";

export const AURELIA_ROLE = "vilica";
export const AURELIA_SEED = 4480;
export const AURELIA_COSTUME = "baker_bread_basket";

interface FramingSpec {
  /** height / width of the portrait */
  aspect: number;
  /** world box the camera fits: [minX, minY, minZ, maxX, maxY, maxZ] */
  box: readonly [number, number, number, number, number, number];
  yaw: number;
  pitch: number;
}

const FRAMING: Record<AureliaFraming, FramingSpec> = {
  bust: { aspect: 1, box: [-0.42, 0.78, -0.3, 0.46, 1.62, 0.3], yaw: 0.28, pitch: 0.05 },
  // wide enough on her left for the bread basket and on her right for the raised hand
  figure: { aspect: 1.22, box: [-0.6, 0.0, -0.3, 0.68, 1.62, 0.3], yaw: 0.34, pitch: 0.1 },
};

/** her wave in the street is brisk (2.8 Hz); at this size half that reads as a greeting, not a flutter */
const ANIM_TIME_SCALE: Partial<Record<CharacterAnimState, number>> = { wave: 0.5 };

/**
 * Only two of the body's states suit her: the wave she greets the Forum with, and standing at rest. Both
 * keep the bread basket level at her hip (12° and 25° from upright); talking lifts the forearms and stands the
 * basket on its edge beside her face (107°). `audit_held_vessels.ts --portrait` holds this list to that.
 */
export const AURELIA_PORTRAIT_ANIMS = ["wave", "idle"] as const satisfies readonly CharacterAnimState[];

function animFor(mood: AureliaMood): (typeof AURELIA_PORTRAIT_ANIMS)[number] {
  return mood === "welcome" || mood === "proud" ? "wave" : "idle";
}

function pixelRatio(): number {
  return Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
}

// --- the shared stage ------------------------------------------------------------------------------

interface Portrait {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  framing: AureliaFraming;
  mood: AureliaMood;
  onScreen: boolean;
}

const portraits = new Set<Portrait>();
let stage: WardrobeStage | null = null;
let emptyLoadout: CharacterCombatLoadout | null = null;
let loading = false;
let failed = false;
let raf = 0;
let lastDraw = 0;
let stageW = 0;
let stageH = 0;
let releaseTimer: ReturnType<typeof setTimeout> | null = null;
let observer: IntersectionObserver | null = null;

function ensureStage(): void {
  if (stage || loading || failed) return;
  loading = true;
  void Promise.all([import("@/scene/wardrobeStage"), import("./eventCostumes")])
    .then(([ws, ec]) => {
      loading = false;
      if (portraits.size === 0) return;
      const s = new ws.WardrobeStage(document.createElement("canvas"), {
        transparent: true,
        pixelRatio: pixelRatio(),
        role: AURELIA_ROLE,
        seed: AURELIA_SEED,
      });
      // plain clothes first (this also resets the worn-gear swaps), then her own apron and basket
      s.setLoadout(ws.EMPTY_LOADOUT);
      new ec.EventCostumeManager(s.rig.characterMaterial).applyCostume(s.actor, AURELIA_COSTUME);
      emptyLoadout = ws.EMPTY_LOADOUT;
      stage = s;
      stageW = 0;
      stageH = 0;
      lastDraw = 0;
      if (!raf) raf = requestAnimationFrame(frame);
    })
    .catch((err: unknown) => {
      loading = false;
      failed = true;
      console.error("Aurelia's portrait could not be drawn", err);
    });
}

function frame(now: number): void {
  raf = requestAnimationFrame(frame);
  if (!stage || !emptyLoadout || document.hidden) return;
  // one body serves every portrait, so they all strike the pose of the first one on screen
  let anim: CharacterAnimState | null = null;
  for (const p of portraits) {
    if (p.onScreen) {
      anim = animFor(p.mood);
      break;
    }
  }
  if (!anim) return;
  // a wave wants about two dozen frames a second; breathing at rest is happy with a dozen
  if (now - lastDraw < 1000 / (anim === "idle" ? 12 : 24)) return;
  // the first draw of a frame moves the crossfade on; the others show the same pose
  let dt = lastDraw ? Math.min(0.25, (now - lastDraw) / 1000) : 0.25;
  lastDraw = now;
  const time = (now / 1000) * (ANIM_TIME_SCALE[anim] ?? 1);
  for (const p of portraits) {
    if (!p.onScreen) continue;
    const spec = FRAMING[p.framing];
    if (p.width !== stageW || p.height !== stageH) {
      stage.setSize(p.width, p.height);
      stageW = p.width;
      stageH = p.height;
    }
    stage.renderDoll(emptyLoadout, {
      yaw: spec.yaw,
      pitch: spec.pitch,
      anim,
      time,
      dt,
      frameBox: spec.box,
    });
    dt = 0;
    p.ctx.clearRect(0, 0, p.canvas.width, p.canvas.height);
    p.ctx.drawImage(stage.renderer.domElement, 0, 0, p.canvas.width, p.canvas.height);
  }
}

function addPortrait(p: Portrait): void {
  if (releaseTimer) {
    clearTimeout(releaseTimer);
    releaseTimer = null;
  }
  portraits.add(p);
  if (typeof IntersectionObserver !== "undefined") {
    observer ??= new IntersectionObserver((entries) => {
      for (const e of entries) {
        for (const q of portraits) if (q.canvas === e.target) q.onScreen = e.isIntersecting;
      }
    });
    observer.observe(p.canvas);
  }
  ensureStage();
  if (stage && !raf) raf = requestAnimationFrame(frame);
}

function removePortrait(p: Portrait): void {
  portraits.delete(p);
  observer?.unobserve(p.canvas);
  if (portraits.size > 0 || releaseTimer) return;
  // the card gives way to the button as the tour ends: keep the stage over that swap
  releaseTimer = setTimeout(() => {
    releaseTimer = null;
    if (portraits.size > 0) return;
    cancelAnimationFrame(raf);
    raf = 0;
    stage?.dispose();
    stage = null;
  }, 4000);
}

// --- the portrait ----------------------------------------------------------------------------------

export function AureliaMiniFigure({
  mood = "idle",
  size = 68,
  framing = "figure",
}: {
  mood?: AureliaMood;
  /** width in CSS pixels */
  size?: number;
  framing?: AureliaFraming;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitRef = useRef<Portrait | null>(null);
  const moodRef = useRef(mood);
  const width = Math.round(size);
  const height = Math.round(size * FRAMING[framing].aspect);

  useEffect(() => {
    moodRef.current = mood;
    if (portraitRef.current) portraitRef.current.mood = mood;
  }, [mood]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = pixelRatio();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const p: Portrait = {
      canvas,
      ctx,
      width,
      height,
      framing,
      mood: moodRef.current,
      onScreen: true,
    };
    portraitRef.current = p;
    addPortrait(p);
    return () => {
      removePortrait(p);
      portraitRef.current = null;
    };
  }, [width, height, framing]);

  return (
    <canvas
      ref={canvasRef}
      className={`rh-aurelia-canvas is-${framing}`}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
