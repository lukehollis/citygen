"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { loadAndEnhanceRomanVilla } from "@/scene/villaEnhancer";
import { createSkyAndLighting } from "@/scene/skyAndLighting";
import { createWoodlandAndClutter } from "@/scene/foliageAndTerrain";
import { createRomanBackgroundVista } from "@/scene/romanBackgroundVista";
import { createRomanCropFields } from "@/scene/romanCropFields";
import { createRomanOutbuildings } from "@/scene/romanOutbuildings";
import { createWoodlandFauna } from "@/scene/woodlandFauna";
import { createRomanFarmAnimals } from "@/scene/romanFarmAnimals";
import { createRomanVillagers } from "@/scene/romanVillagers";
import { createVolumetricLight } from "@/scene/volumetricLight";
import { createTinyGladePostPipeline } from "@/scene/postprocessing";
import WorldNavPill from "@/components/WorldNavPill";

interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
}

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: "sunset-glade",
    label: "Clearing",
    position: [-6.1, 2.95, -16.0],
    target: [-0.9, 3.35, 0.4],
    fov: 41,
  },
  {
    id: "porta-courtyard",
    label: "Porta",
    position: [1.35, 2.35, -11.9],
    target: [-0.65, 1.35, -2.4],
    fov: 42,
  },
  {
    id: "vineyard-seges",
    label: "Crops",
    position: [-0.35, 4.45, -22.6],
    target: [-8.85, 1.45, -10.6],
    fov: 44,
  },
  {
    id: "workshops-horreum",
    label: "Workshops",
    position: [-9.5, 4.0, -24.5],
    target: [-12.0, 1.45, -8.5],
    fov: 42,
  },
  {
    id: "pond-paddock",
    label: "Pasture",
    position: [-2.15, 3.65, -16.8],
    target: [5.55, 1.05, -8.2],
    fov: 42,
  },
  {
    id: "porticus-dolia",
    label: "Portico",
    position: [-3.4, 2.45, -4.9],
    target: [1.35, 1.65, -0.7],
    fov: 42,
  },
  {
    id: "diorama-birdseye",
    label: "Diorama",
    position: [-12.8, 18.8, -28.4],
    target: [-2.8, 1.45, -6.4],
    fov: 42,
  },
];

interface TimePreset {
  id: string;
  label: string;
  time: number;
  azimuth: number;
}

const TIME_PRESETS: TimePreset[] = [
  { id: "golden-sunset", label: "Sunset", time: 0.76, azimuth: -124 },
  { id: "morning-glade", label: "Morning", time: 0.31, azimuth: 118 },
  { id: "sunny-noon", label: "Midday", time: 0.52, azimuth: -65 },
  { id: "blue-hour", label: "Dusk", time: 0.91, azimuth: -135 },
];

function syncRangeCssVars(el: HTMLInputElement | null) {
  if (!el) return;
  el.style.setProperty("--attr-min", el.min || "0");
  el.style.setProperty("--attr-max", el.max || "100");
  el.style.setProperty("--control-value", el.value);
}

export default function RomanGladeApp() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const sunSliderRef = useRef<HTMLInputElement | null>(null);
  const azSliderRef = useRef<HTMLInputElement | null>(null);
  const sunbeamsSliderRef = useRef<HTMLInputElement | null>(null);
  const breezeSliderRef = useRef<HTMLInputElement | null>(null);
  const tiltSliderRef = useRef<HTMLInputElement | null>(null);

  const atmoPopoverId = useId().replace(/:/g, "") + "-atmo-popover";
  const lorePopoverId = useId().replace(/:/g, "") + "-lore-popover";

  const [activeCamId, setActiveCamId] = useState<string>("sunset-glade");
  const [activeTimeId, setActiveTimeId] = useState<string>("golden-sunset");
  const [timeOfDay, setTimeOfDay] = useState<number>(0.76);
  const [sunAzimuth, setSunAzimuth] = useState<number>(-124);
  const [sunbeams, setSunbeams] = useState<number>(1.0);
  const [breeze, setBreeze] = useState<number>(1.0);
  const [tiltShift, setTiltShift] = useState<number>(0.42);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState<string>("");

  // Live mutable refs read inside requestAnimationFrame without re-mounting WebGL
  const stateRef = useRef({
    timeOfDay: 0.76,
    sunAzimuth: -124,
    sunbeams: 1.0,
    breeze: 1.0,
    tiltShift: 0.42,
    isPaused: false,
    needsSingleRender: true,
    desiredCamPos: new THREE.Vector3(...CAMERA_PRESETS[0].position),
    desiredTarget: new THREE.Vector3(...CAMERA_PRESETS[0].target),
    desiredFov: CAMERA_PRESETS[0].fov,
    animatingCamera: false,
  });

  const wakeRenderLoopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    stateRef.current.timeOfDay = timeOfDay;
    stateRef.current.sunAzimuth = sunAzimuth;
    stateRef.current.sunbeams = sunbeams;
    stateRef.current.breeze = breeze;
    stateRef.current.tiltShift = tiltShift;
    stateRef.current.isPaused = isPaused;
    stateRef.current.needsSingleRender = true;
    wakeRenderLoopRef.current?.();
  }, [timeOfDay, sunAzimuth, sunbeams, breeze, tiltShift, isPaused]);

  // Progressive enhancement polyfill for Popover API & roving-tabindex fallback for focusgroup
  useEffect(() => {
    if (
      typeof HTMLElement !== "undefined" &&
      !Object.hasOwn(HTMLElement.prototype, "popover")
    ) {
      import("@oddbird/popover-polyfill");
    }

    const bar = toolbarRef.current;
    if (!bar || "focusGroup" in HTMLElement.prototype) return;

    const items = Array.from(
      bar.querySelectorAll<HTMLButtonElement>("button")
    );
    items.forEach((b, i) => {
      b.tabIndex = i === 0 ? 0 : -1;
    });

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement;
      if (items.includes(target)) {
        items.forEach((b) => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const curIdx = items.indexOf(document.activeElement as HTMLButtonElement);
      if (curIdx === -1) return;
      const rtl = getComputedStyle(bar).direction === "rtl";
      let nextIdx = -1;
      if (e.key === "ArrowRight") {
        nextIdx = (curIdx + (rtl ? -1 : 1) + items.length) % items.length;
      } else if (e.key === "ArrowLeft") {
        nextIdx = (curIdx + (rtl ? 1 : -1) + items.length) % items.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = items.length - 1;
      }
      if (nextIdx !== -1) {
        e.preventDefault();
        items[nextIdx].focus();
      }
    };

    bar.addEventListener("focusin", onFocusIn);
    bar.addEventListener("keydown", onKeyDown);
    return () => {
      bar.removeEventListener("focusin", onFocusIn);
      bar.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    syncRangeCssVars(sunSliderRef.current);
    syncRangeCssVars(azSliderRef.current);
    syncRangeCssVars(sunbeamsSliderRef.current);
    syncRangeCssVars(breezeSliderRef.current);
    syncRangeCssVars(tiltSliderRef.current);
  }, [timeOfDay, sunAzimuth, sunbeams, breeze, tiltShift]);

  // Mount Three.js Tiny Glade Roman Villa Scene
  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;

    let disposed = false;
    let rafId = 0;

    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      preserveDrawingBuffer: true,
      stencil: false,
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // Tone mapping handled in our custom DioramaFinishShader so colors never double-map
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.id = "roman-glade-canvas";
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";

    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const preset0 = CAMERA_PRESETS[0];
    const camera = new THREE.PerspectiveCamera(
      preset0.fov,
      width / height,
      0.25,
      330
    );
    camera.position.set(...preset0.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...preset0.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.minDistance = 2.2;
    controls.maxDistance = 62.0;
    controls.maxPolarAngle = Math.PI * 0.482; // Keep camera gently above meadow grass!
    controls.minPolarAngle = 0.14;
    controls.update();

    let loopRunning = false;
    let tickFn: (() => void) | null = null;
    const ensureLoop = () => {
      if (!disposed && !loopRunning && tickFn) {
        loopRunning = true;
        rafId = requestAnimationFrame(tickFn);
      }
    };
    wakeRenderLoopRef.current = ensureLoop;

    const cancelAutoCam = () => {
      stateRef.current.animatingCamera = false;
      stateRef.current.needsSingleRender = true;
      ensureLoop();
    };
    const markDirtyOnControl = () => {
      stateRef.current.needsSingleRender = true;
      ensureLoop();
    };
    controls.addEventListener("start", cancelAutoCam);
    controls.addEventListener("change", markDirtyOnControl);

    const postPipeline = createTinyGladePostPipeline(
      renderer,
      scene,
      camera,
      width,
      height,
      dpr
    );

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, Math.floor(entry.contentRect.width));
        const h = Math.max(1, Math.floor(entry.contentRect.height));
        const nextDpr = Math.min(window.devicePixelRatio || 1, 1.35);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(nextDpr);
        renderer.setSize(w, h);
        postPipeline.setSize(w, h, nextDpr);
        stateRef.current.needsSingleRender = true;
        ensureLoop();
      }
    });
    resizeObserver.observe(host);

    const clock = new THREE.Clock();
    let backgroundVistaCleanup: (() => void) | null = null;
    let cropFieldsCleanup: (() => void) | null = null;
    let outbuildingsCleanup: (() => void) | null = null;
    let faunaCleanup: (() => void) | null = null;
    let farmAnimalsCleanup: (() => void) | null = null;
    let villagersCleanup: (() => void) | null = null;
    let volumetricsCleanup: (() => void) | null = null;

    (async () => {
      const villa = await loadAndEnhanceRomanVilla(scene);
      if (disposed) return;

      const atmoRig = createSkyAndLighting(scene, villa.anchors.lanterns);
      const woodland = createWoodlandAndClutter(scene, villa.anchors);
      const backgroundVista = createRomanBackgroundVista(scene);
      const cropFields = createRomanCropFields(scene, villa.anchors);
      const outbuildings = createRomanOutbuildings(scene, villa.anchors);
      const fauna = createWoodlandFauna(scene, villa.anchors);
      const farmAnimals = createRomanFarmAnimals(scene, villa.anchors);
      const villagers = createRomanVillagers(scene, villa.anchors);
      const volumetrics = createVolumetricLight(scene, villa.anchors);
      backgroundVistaCleanup = () => backgroundVista.dispose();
      cropFieldsCleanup = () => cropFields.dispose();
      outbuildingsCleanup = () => outbuildings.dispose();
      faunaCleanup = () => fauna.dispose();
      farmAnimalsCleanup = () => farmAnimals.dispose();
      villagersCleanup = () => villagers.dispose();
      volumetricsCleanup = () => volumetrics.dispose();

      let frozenElapsed = 0;

      // Initial synchronous update before revealing frame
      atmoRig.update(
        stateRef.current.timeOfDay,
        stateRef.current.sunAzimuth,
        frozenElapsed
      );
      villa.update(frozenElapsed, stateRef.current.breeze, atmoRig.state);
      woodland.update(frozenElapsed, stateRef.current.breeze, atmoRig.state);
      backgroundVista.update(
        frozenElapsed,
        stateRef.current.breeze,
        atmoRig.state
      );
      outbuildings.update(
        frozenElapsed,
        stateRef.current.breeze,
        atmoRig.state
      );
      fauna.update(frozenElapsed, atmoRig.state);
      villagers.update(0, atmoRig.state);
      farmAnimals.update(
        frozenElapsed,
        atmoRig.state,
        villagers.getActiveFeedBroadcasts(),
        villagers.getVillagerPositions()
      );
      cropFields.update(
        frozenElapsed,
        stateRef.current.breeze,
        atmoRig.state,
        farmAnimals.getPondSwimmers()
      );
      volumetrics.update(
        frozenElapsed,
        atmoRig.state,
        stateRef.current.sunbeams
      );
      postPipeline.update(camera, stateRef.current.tiltShift, {
        sunLight: atmoRig.sunLight,
        atmo: atmoRig.state,
        elapsed: frozenElapsed,
        sunbeamsIntensity: stateRef.current.sunbeams,
      });

      setIsLoaded(true);

      tickFn = () => {
        loopRunning = false;
        if (disposed) return;

        const st = stateRef.current;
        const dt = clock.getDelta();
        if (!st.isPaused) {
          frozenElapsed += dt;
        }

        if (st.animatingCamera) {
          camera.position.lerp(st.desiredCamPos, 0.09);
          controls.target.lerp(st.desiredTarget, 0.09);
          camera.fov = THREE.MathUtils.lerp(camera.fov, st.desiredFov, 0.09);
          camera.updateProjectionMatrix();
          st.needsSingleRender = true;
          if (
            camera.position.distanceTo(st.desiredCamPos) < 0.03 &&
            controls.target.distanceTo(st.desiredTarget) < 0.03
          ) {
            st.animatingCamera = false;
          }
        }

        const didControlMove = controls.update();

        atmoRig.update(st.timeOfDay, st.sunAzimuth, frozenElapsed);
        villa.update(frozenElapsed, st.breeze, atmoRig.state);
        woodland.update(frozenElapsed, st.breeze, atmoRig.state);
        backgroundVista.update(frozenElapsed, st.breeze, atmoRig.state);
        outbuildings.update(frozenElapsed, st.breeze, atmoRig.state);
        fauna.update(frozenElapsed, atmoRig.state);
        villagers.update(frozenElapsed, atmoRig.state);
        farmAnimals.update(
          frozenElapsed,
          atmoRig.state,
          villagers.getActiveFeedBroadcasts(),
          villagers.getVillagerPositions()
        );
        cropFields.update(
          frozenElapsed,
          st.breeze,
          atmoRig.state,
          farmAnimals.getPondSwimmers()
        );
        volumetrics.update(frozenElapsed, atmoRig.state, st.sunbeams);
        postPipeline.update(camera, st.tiltShift, {
          sunLight: atmoRig.sunLight,
          atmo: atmoRig.state,
          elapsed: frozenElapsed,
          sunbeamsIntensity: st.sunbeams,
        });
        postPipeline.render();

        st.needsSingleRender = false;

        if (!st.isPaused || st.animatingCamera || didControlMove) {
          ensureLoop();
        }
      };

      ensureLoop();
    })();

    return () => {
      disposed = true;
      wakeRenderLoopRef.current = null;
      cancelAnimationFrame(rafId);
      controls.removeEventListener("start", cancelAutoCam);
      controls.removeEventListener("change", markDirtyOnControl);
      controls.dispose();
      resizeObserver.disconnect();
      backgroundVistaCleanup?.();
      cropFieldsCleanup?.();
      outbuildingsCleanup?.();
      faunaCleanup?.();
      farmAnimalsCleanup?.();
      villagersCleanup?.();
      volumetricsCleanup?.();
      postPipeline.dispose();
      renderer.dispose();
    };
  }, []);

  const selectCameraPreset = (p: CameraPreset) => {
    setActiveCamId(p.id);
    stateRef.current.desiredCamPos.set(...p.position);
    stateRef.current.desiredTarget.set(...p.target);
    stateRef.current.desiredFov = p.fov;
    stateRef.current.animatingCamera = true;
    stateRef.current.needsSingleRender = true;
    wakeRenderLoopRef.current?.();
    setStatusAnnouncement(`Camera moved to ${p.label}`);
  };

  const selectTimePreset = (tp: TimePreset) => {
    setActiveTimeId(tp.id);
    setTimeOfDay(tp.time);
    setSunAzimuth(tp.azimuth);
    setStatusAnnouncement(`Lighting set to ${tp.label}`);
  };

  const saveSnapshot = () => {
    const canvas = document.getElementById(
      "roman-glade-canvas"
    ) as HTMLCanvasElement | null;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const link = document.createElement("a");
    link.download = `villa-glade-${activeCamId}-${activeTimeId}.jpg`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setStatusAnnouncement("Saved glade photo snapshot");
  };

  const timeLabel =
    timeOfDay < 0.38
      ? "Morning Glade"
      : timeOfDay < 0.62
      ? "Sunny Midday"
      : timeOfDay < 0.84
      ? "Golden Sunset"
      : "Starlit Dusk";

  return (
    <main className="glade-shell">
      <div ref={canvasHostRef} className="glade-viewport" />

      {!isLoaded && (
        <div className="glade-loader" aria-live="polite">
          <div className="glade-loader-pill">
            <span className="glade-spinner" aria-hidden="true" />
            <span>Waking the Roman Villa Glade…</span>
          </div>
        </div>
      )}

      {/* Subtle corner title badge */}
      <div className="glade-badge">
        <h1>Villa Rustica in Silva</h1>
        <p>Blender 5.0 Kit × Three.js Tiny Glade Shader Engine</p>
      </div>

      <WorldNavPill currentPath="/" />

      {/* Screen-reader live region outside toolbar per modern-web-guidance `toolbar` */}
      <p role="status" className="sr-only">
        {statusAnnouncement}
      </p>

      {/* Compact single-row bottom toolbar (< 10% viewport height) */}
      <div
        ref={toolbarRef}
        role="toolbar"
        {...({ focusgroup: "toolbar wrap" } as Record<string, string>)}
        aria-label="Roman villa glade controls"
        aria-controls="roman-glade-canvas"
        className="glade-toolbar"
      >
        <div role="group" aria-label="Camera viewpoints" className="glade-group">
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={activeCamId === p.id}
              onClick={() => selectCameraPreset(p)}
              className="glade-btn"
              title={`View: ${p.label}`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <span
          role="separator"
          aria-orientation="vertical"
          className="glade-sep"
        />

        <div role="group" aria-label="Time of day" className="glade-group">
          {TIME_PRESETS.map((tp) => (
            <button
              key={tp.id}
              type="button"
              aria-pressed={activeTimeId === tp.id}
              onClick={() => selectTimePreset(tp)}
              className="glade-btn"
              title={`Atmosphere: ${tp.label}`}
            >
              {tp.label}
            </button>
          ))}
        </div>

        <span
          role="separator"
          aria-orientation="vertical"
          className="glade-sep"
        />

        {/* Secondary controls tucked into native Popovers per content-first-noise-reduction */}
        <div role="group" aria-label="Inspector panels" className="glade-group">
          <button
            type="button"
            popoverTarget={atmoPopoverId}
            className="glade-btn glade-btn-accent"
            title="Open sun, breeze, and diorama focus sliders"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
            <span>Sun</span>
          </button>

          <button
            type="button"
            aria-pressed={isPaused}
            onClick={() => {
              setIsPaused((prev) => {
                const next = !prev;
                setStatusAnnouncement(next ? "Photo freeze on" : "Photo freeze off");
                return next;
              });
            }}
            className="glade-btn"
            title="Freeze breeze and clouds for photo inspection"
          >
            <span>Freeze</span>
          </button>

          <button
            type="button"
            onClick={saveSnapshot}
            className="glade-btn"
            aria-label="Save photo snapshot"
            title="Save photo snapshot"
          >
            <span>Photo</span>
          </button>

          <button
            type="button"
            popoverTarget={lorePopoverId}
            className="glade-btn"
            title="Historical Roman comparanda notes"
          >
            <span>Lore</span>
          </button>
        </div>
      </div>

      {/* Popover 1: Tiny Glade Sun Compass, Breeze & Miniature Diorama Sliders */}
      <section
        id={atmoPopoverId}
        popover="auto"
        aria-label="Sun, breeze, and diorama settings"
        className="glade-popover"
      >
        <div className="glade-popover-head">
          <h2>Sun &amp; Diorama Tuning</h2>
          <span>{timeLabel}</span>
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="slider-time">Time of Day</label>
            <span>{Math.round(timeOfDay * 100)}%</span>
          </div>
          <input
            ref={sunSliderRef}
            id="slider-time"
            type="range"
            min="0.22"
            max="0.96"
            step="0.01"
            value={timeOfDay}
            aria-valuetext={timeLabel}
            onChange={(e) => {
              setActiveTimeId("custom");
              setTimeOfDay(parseFloat(e.target.value));
              syncRangeCssVars(e.currentTarget);
            }}
          />
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="slider-azimuth">Sun Compass</label>
            <span>{sunAzimuth}°</span>
          </div>
          <input
            ref={azSliderRef}
            id="slider-azimuth"
            type="range"
            min="-180"
            max="180"
            step="1"
            value={sunAzimuth}
            aria-valuetext={`${sunAzimuth} degrees`}
            onChange={(e) => {
              setActiveTimeId("custom");
              setSunAzimuth(parseFloat(e.target.value));
              syncRangeCssVars(e.currentTarget);
            }}
          />
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="slider-sunbeams">Sunbeams</label>
            <span>{Math.round(sunbeams * 100)}%</span>
          </div>
          <input
            ref={sunbeamsSliderRef}
            id="slider-sunbeams"
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={sunbeams}
            aria-valuetext={`${Math.round(sunbeams * 100)} percent sunbeams`}
            onChange={(e) => {
              setSunbeams(parseFloat(e.target.value));
              syncRangeCssVars(e.currentTarget);
            }}
          />
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="slider-breeze">Woodland Breeze</label>
            <span>{Math.round(breeze * 100)}%</span>
          </div>
          <input
            ref={breezeSliderRef}
            id="slider-breeze"
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={breeze}
            aria-valuetext={`${Math.round(breeze * 100)} percent breeze`}
            onChange={(e) => {
              setBreeze(parseFloat(e.target.value));
              syncRangeCssVars(e.currentTarget);
            }}
          />
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="slider-tilt">Diorama Tilt-Shift</label>
            <span>{Math.round(tiltShift * 100)}%</span>
          </div>
          <input
            ref={tiltSliderRef}
            id="slider-tilt"
            type="range"
            min="0"
            max="1"
            step="0.02"
            value={tiltShift}
            aria-valuetext={`${Math.round(tiltShift * 100)} percent tilt shift`}
            onChange={(e) => {
              setTiltShift(parseFloat(e.target.value));
              syncRangeCssVars(e.currentTarget);
            }}
          />
        </div>
      </section>

      {/* Popover 2: Historical Roman Villa Rustica Comparanda */}
      <section
        id={lorePopoverId}
        popover="auto"
        aria-label="Historical Roman villa comparanda"
        className="glade-popover glade-popover-wide"
      >
        <div className="glade-popover-head">
          <h2>Archaeological Comparanda</h2>
          <span>1st c. BCE – 1st c. CE</span>
        </div>
        <ul className="glade-lore-list">
          <li>
            <strong>Villa Regina at Boscoreale:</strong> Compact courtyard{" "}
            <em>villa rustica</em> with Tuscan <em>porticus</em> (Pompeian-red
            lower column shafts), sunken terracotta <em>dolia defossa</em> with{" "}
            <em>opercula</em> lids in the <em>cella vinaria</em>, and stone
            cistern <em>puteal</em>.
          </li>
          <li>
            <strong>Campanian Sacro-Idyllic Frescoes:</strong> Corner{" "}
            <em>turris</em> dovecote tower with exterior masonry stairs, low{" "}
            <em>tegulae et imbrices</em> roofs, rustic <em>trichila</em>{" "}
            grapevine pergola, and freestanding round-arched <em>porta</em>.
          </li>
          <li>
            <strong>
              Campanian <em>Familia Rustica</em> (Cato &amp; Columella):
            </strong>{" "}
            Working agricultural household led by the estate steward (
            <em>vilicus</em>) and matron (<em>vilica</em>), alongside the
            vine-dresser (<em>vindemiator</em>), wine-cellar worker (
            <em>cellarius</em>), water-bearer (<em>aquaria</em>), hooded
            shepherd (<em>pastor</em>), visiting <em>dominus</em>, and a
            freeborn child wearing a golden protective <em>bulla</em>.
          </li>
          <li>
            <strong>
              <em>Pars Fructuaria &amp; Rustica</em> Workshops:
            </strong>{" "}
            Raised <em>horreum</em> granary on <em>suspensurae</em> piers,{" "}
            <em>opus listatum</em> cylindrical <em>turris granaria</em> silo,
            rotary lava <em>trapetum</em> &amp; lever-screw <em>prelum</em>{" "}
            olive press, blacksmith&apos;s <em>fabrica</em> forge &amp; oak
            workbench, Pompeian <em>pistrinum</em> mill &amp; brick{" "}
            <em>furnus</em> bread oven, wayside <em>compitum</em> shrine, woven{" "}
            <em>apiarium</em> hives, and distant <em>Aqua Campana</em> valley
            aqueduct.
          </li>
          <li>
            <strong>Tiny Glade Craftsmanship:</strong> Authored in Blender 5.0
            with plump beveled stone quoins, voussoirs, and individual 3D clay
            tiles, paired with spherical-normal painterly brushstroke foliage,
            wall-hugging lavender spikes, and warm-plum contact AO.
          </li>
        </ul>
      </section>
    </main>
  );
}
