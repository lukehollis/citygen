"use client";

// Wardrobe studio: every wearable piece and every inventory item drawn from its mesh, alone and (for
// gear) on the figure. It is the review surface of the wardrobe art gate: `window.__wardrobe` drives it,
// here and in the self-contained harness the capture and bake scripts bundle for themselves.
//   /items/wardrobe                 the gear
//   /items/wardrobe?items=food      one category of inventory items (or ?items=all)
import React, { useEffect, useRef } from "react";
import { ITEM_CATEGORIES, ITEM_CATEGORY_LOADERS, type ItemCategoryName } from "@/scene/items";
import type { WardrobeCell } from "@/scene/wardrobeStage";
import { installWardrobeHook, type WardrobeReviewHook } from "@/scene/wardrobeStudioHook";

export type { WardrobeReviewHook };

export default function RomanWardrobeStudioApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const params = new URLSearchParams(window.location.search);
    const wanted = params.get("items");
    const { hook, dispose } = installWardrobeHook(canvas, { transparent: params.get("alpha") === "1", ready: !wanted });
    let cancelled = false;
    const markReady = () => {
      if (mainRef.current) mainRef.current.dataset.wardrobe = "ready";
    };

    const cols = wanted ? 8 : 9;
    const cell = Math.max(96, Math.floor(window.innerWidth / cols));
    if (!wanted) {
      hook.sheet(
        hook.gearIds.map((id): WardrobeCell => ({ kind: "item", id })),
        cols,
        cell,
        cell
      );
      markReady();
    } else {
      const names = wanted === "all" ? [...ITEM_CATEGORIES] : wanted.split(",").filter((n): n is ItemCategoryName => (ITEM_CATEGORIES as readonly string[]).includes(n));
      void Promise.all(names.map((n) => ITEM_CATEGORY_LOADERS[n]().then((m) => hook.registerItems(m.ITEMS)))).then(() => {
        if (cancelled) return;
        const ids = hook.catalog.filter((c) => !c.gear && (names as string[]).includes(c.category)).map((c) => c.id);
        hook.sheet(
          ids.map((id): WardrobeCell => ({ kind: "prop", id })),
          cols,
          cell,
          cell
        );
        hook.ready = true;
        markReady();
      });
    }
    return () => {
      cancelled = true;
      dispose();
    };
  }, []);

  return (
    <main ref={mainRef} style={{ minHeight: "100vh", margin: 0, background: "#1c120e", color: "#e9dcc3", overflow: "auto" }} data-wardrobe="loading">
      <canvas ref={canvasRef} style={{ display: "block" }} />
    </main>
  );
}
