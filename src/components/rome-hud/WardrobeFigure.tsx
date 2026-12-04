"use client";

// The living figure of the equipment panel: the player's own body wearing exactly what is equipped,
// drawn with the same meshes and material as the figure in the street. Drag to turn it.
import React, { useEffect, useRef } from "react";
import type { CharacterCombatLoadout } from "./combatCatalog";
import type { WardrobeStage } from "@/scene/wardrobeStage";

export interface WardrobeFigureProps {
  loadout: CharacterCombatLoadout;
  width?: number;
  height?: number;
  className?: string;
  label?: string;
}

/** the figure's own frame: head to foot with room for a crest and a carried shield */
const FRAME_BOX = [-0.4, 0.0, -0.26, 0.4, 1.7, 0.26] as const;
const REST_YAW = 0.42;

export function WardrobeFigure({ loadout, width = 188, height = 272, className, label }: WardrobeFigureProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadoutRef = useRef(loadout);
  const yawRef = useRef(REST_YAW);
  const dirtyRef = useRef(true);

  useEffect(() => {
    loadoutRef.current = loadout;
    dirtyRef.current = true;
  }, [loadout]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let stage: WardrobeStage | null = null;
    let raf = 0;
    let cancelled = false;
    let last = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!stage || document.hidden) return;
      // the figure breathes; twenty frames a second is plenty for that
      if (!dirtyRef.current && now - last < 50) return;
      last = now;
      dirtyRef.current = false;
      stage.renderDoll(loadoutRef.current, {
        yaw: yawRef.current,
        pitch: 0.07,
        anim: "idle",
        time: now / 1000,
        frameBox: FRAME_BOX,
      });
    };

    void import("@/scene/wardrobeStage").then((mod) => {
      if (cancelled) return;
      stage = new mod.WardrobeStage(canvas, { transparent: true, pixelRatio: dpr });
      stage.setSize(width, height);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      dirtyRef.current = true;
      raf = requestAnimationFrame(frame);
    });

    let dragging = false;
    let lastX = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      yawRef.current += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
      dirtyRef.current = true;
    };
    const up = (e: PointerEvent) => {
      dragging = false;
      if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") yawRef.current -= 0.3;
      else if (e.key === "ArrowRight") yawRef.current += 0.3;
      else return;
      e.preventDefault();
      e.stopPropagation();
      dirtyRef.current = true;
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("keydown", key);

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("keydown", key);
      stage?.dispose();
      stage = null;
    };
  }, [width, height]);

  return (
    <canvas
      ref={canvasRef}
      className={className ? `rh-wear-figure ${className}` : "rh-wear-figure"}
      width={width}
      height={height}
      role="img"
      tabIndex={0}
      aria-label={label ?? "You, wearing what is equipped. Drag or use the arrow keys to turn."}
    />
  );
}
