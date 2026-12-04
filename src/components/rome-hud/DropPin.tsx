"use client";

import { useEffect, useRef } from "react";
import type { HudApi } from "./hudTypes";
import { Icon } from "./icons";

/**
 * The spot you picked from above, marked on the city itself with the one thing to do there: go
 * down and walk it. Clicking the capsule is the same as double-clicking the spot; Enter does it
 * from the keyboard. The mark follows its place as the camera moves.
 */
export default function DropPin({
  api,
  spot,
  onExplore,
}: {
  api: HudApi;
  spot: { x: number; z: number };
  onExplore: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const goRef = useRef<HTMLButtonElement | null>(null);
  const exploreRef = useRef(onExplore);
  useEffect(() => {
    exploreRef.current = onExplore;
  }, [onExplore]);

  useEffect(() => {
    let raf = 0;
    let checkedAt = -Infinity;
    let covered = false;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const el = ref.current;
      if (!el) return;
      const ctrl = api.getController();
      const p = ctrl ? api.project(spot.x, ctrl.heightAt(spot.x, spot.z), spot.z) : null;
      if (!p || !p.visible) {
        el.style.visibility = "hidden";
        return;
      }
      // the open card of whatever was clicked sits on the right: a spot under it is left to the
      // card's own button, and beside it the capsule moves over rather than slide underneath
      const card = document.querySelector(".glade-inspect-card")?.getBoundingClientRect();
      const right = card ? card.left : window.innerWidth;
      if (card && p.x > right - 6 && p.y > card.top && p.y < card.bottom) {
        el.style.visibility = "hidden";
        return;
      }
      const half = (goRef.current?.offsetWidth ?? 170) / 2;
      const shift = Math.min(0, right - 10 - (p.x + half)) + Math.max(0, 10 - (p.x - half));
      // The mark is drawn over the city's own labels and speech, but never over a panel, a bar
      // or a corner of the interface: a few times a second, see what else is at the capsule.
      const now = performance.now();
      if (now - checkedAt > 150) {
        checkedAt = now;
        const under = document
          .elementsFromPoint(p.x + shift, p.y - 41)
          .find((node) => !el.contains(node));
        covered =
          !!under &&
          !under.closest(".glade-viewport, .glade-overlay-layer, .rh-wm, .rh-evspeech-layer");
      }
      if (covered) {
        el.style.visibility = "hidden";
        return;
      }
      el.style.visibility = "";
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      el.style.setProperty("--rh-drop-shift", `${shift.toFixed(1)}px`);
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [api, spot]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target;
      // Enter on a button, link or field belongs to that control
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName))
      ) {
        return;
      }
      exploreRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div ref={ref} className="rh-drop" style={{ visibility: "hidden" }}>
      <span className="rh-drop-dot" aria-hidden="true" />
      <button
        ref={goRef}
        type="button"
        className="rh-drop-go"
        title="Go down and walk here (Enter, or double-click the city)"
        onClick={() => exploreRef.current()}
      >
        <Icon name="walk" size={14} />
        <span>Explore here</span>
        <kbd aria-hidden="true">↵</kbd>
      </button>
    </div>
  );
}
