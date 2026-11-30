"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import {
  createTinyGladeCityPostPipeline,
  registerAllTinyGladeArtShards,
  tinyGladeArtDB,
} from "@/art-db";
import WorldNavPill from "@/components/WorldNavPill";
import RomeTalkPanel from "@/components/RomeTalkPanel";
import type { TalkPersona } from "@/worlds/cities/api/musedClient";
import {
  createRomanCharacterRigFactory,
  type CharacterAnimState,
  type RomanCharacterActor,
  type RomanRoleId,
} from "@/scene/romanCharacterRig";
import {
  buildMusedCityScene,
  loadMusedCityPlan,
  type MusedCityCameraSpec,
  type MusedInteriorView,
  type MusedCitySceneController,
  type MusedCitySelection,
} from "@/worlds/cities/engine";

interface RomeDistrictPreset {
  id: string;
  label: string;
  landmarkId?: string;
  spec: MusedCityCameraSpec;
}

const ROME_PLAN_RADIUS = 4500;
const ROME_CITY_ID = "cXNFjbGOE44r";

const ROME_PRESETS: RomeDistrictPreset[] = [
  {
    id: "forum",
    label: "Forum",
    landmarkId: "a-forum-square",
    spec: { distance: 215, pitch: -38, heading: 32 },
  },
  {
    id: "colosseum",
    label: "Colosseum",
    landmarkId: "a3-colosseum",
    spec: { distance: 245, pitch: -36, heading: -42 },
  },
  {
    id: "pantheon",
    label: "Pantheon",
    landmarkId: "a4-pantheon",
    spec: { distance: 165, pitch: -35, heading: 18 },
  },
  {
    id: "trajan",
    label: "Trajan",
    landmarkId: "a3-forum-trajan",
    spec: { distance: 210, pitch: -38, heading: -28 },
  },
  {
    id: "baths",
    label: "Baths",
    landmarkId: "a3-baths-trajan",
    spec: { distance: 250, pitch: -38, heading: 24 },
  },
  {
    id: "circus",
    label: "Circus",
    landmarkId: "a2-circus-maximus",
    spec: { distance: 340, pitch: -36, heading: 48 },
  },
  {
    id: "subura",
    label: "Subura",
    spec: { x: 380, z: -300, distance: 115, pitch: -32, heading: 22 },
  },
  {
    id: "emporium",
    label: "Emporium",
    landmarkId: "a2-emporium",
    spec: { distance: 220, pitch: -32, heading: -55 },
  },
  {
    id: "campus-martius",
    label: "Campus Martius",
    spec: { x: -720, z: -760, distance: 560, pitch: -36, heading: 18 },
  },
  {
    id: "trastevere",
    label: "Trastevere",
    spec: { x: -950, z: 400, distance: 720, pitch: -40, heading: 68 },
  },
  {
    id: "aerial",
    label: "Seven Hills",
    spec: { x: 250, z: 120, distance: 6200, pitch: -58, heading: 24 },
  },
  {
    id: "horizon",
    label: "Horizon",
    spec: { x: -150, z: 200, distance: 2850, pitch: -22, heading: 38 },
  },
];

interface EraButton {
  id: string;
  label: string;
  year: number;
}

const ERA_PRESETS: EraButton[] = [
  { id: "archaic", label: "509 BCE", year: -509 },
  { id: "republic", label: "146 BCE", year: -146 },
  { id: "augustus", label: "14 CE", year: 14 },
  { id: "trajanic", label: "117 CE", year: 117 },
  { id: "constantine", label: "320 CE", year: 320 },
  { id: "late", label: "410 CE", year: 410 },
];

interface HourPreset {
  id: string;
  label: string;
  hour: number;
}

const HOUR_PRESETS: HourPreset[] = [
  { id: "sunset", label: "Sunset", hour: 17.35 },
  { id: "morning", label: "Morning", hour: 8.3 },
  { id: "midday", label: "Midday", hour: 12.6 },
  { id: "dusk", label: "Dusk", hour: 19.35 },
];

interface GuidedTourStop {
  id: string;
  title: string;
  x?: number;
  z?: number;
  landmark?: string;
  camera?: { distance?: number; pitch?: number; heading?: number };
  say: string[];
}

interface GuidedTourData {
  guide: { name: string; occupation: string; greeting: string };
  stops: GuidedTourStop[];
}

interface HeroCitizenInstance {
  actor: RomanCharacterActor;
  anim: CharacterAnimState;
  agentIndex: number;
  speed: number;
  phase: number;
}

function activeCityCounts(city: MusedCitySceneController["city"], year: number) {
  let buildings = 0;
  const lots = city.lots.f;
  for (let i = 0; i < lots.length; i += 8) {
    if (year >= lots[i + 5] && year < lots[i + 6]) buildings++;
  }
  return {
    buildings,
    landmarks: city.sites.filter((site) => year >= site.from && year < site.to).length,
  };
}

const HERO_ROLES: { role: RomanRoleId; anim: CharacterAnimState; speed: number }[] = [
  { role: "dominus", anim: "walk", speed: 0.78 },
  { role: "vilicus", anim: "inspect_tablet", speed: 0.0 },
  { role: "vilica", anim: "carry_walk", speed: 0.85 },
  { role: "cellarius", anim: "carry_walk", speed: 0.82 },
  { role: "aquaria", anim: "walk", speed: 0.9 },
  { role: "agricola", anim: "chat", speed: 0.0 },
  { role: "vindemiator", anim: "walk", speed: 0.88 },
  { role: "pastor", anim: "walk", speed: 0.76 },
  { role: "bubulcus", anim: "carry_walk", speed: 0.8 },
  { role: "puella", anim: "wave", speed: 0.0 },
  { role: "dominus", anim: "chat", speed: 0.0 },
  { role: "vilica", anim: "walk", speed: 0.86 },
  { role: "aquaria", anim: "carry_walk", speed: 0.84 },
  { role: "puella", anim: "walk", speed: 0.92 },
];

export default function RomeTinyGladeApp() {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const eraPopoverId = useId().replace(/:/g, "") + "-rome-era-popover";
  const tourPopoverId = useId().replace(/:/g, "") + "-rome-tour-popover";

  const [isLoaded, setIsLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [activePresetId, setActivePresetId] = useState("forum");
  const [year, setYear] = useState(320);
  const [activeHourId, setActiveHourId] = useState("sunset");
  const [hour, setHour] = useState(17.35);
  const [showFlows, setShowFlows] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [sunbeams, setSunbeams] = useState(1.0);
  const [tiltShift, setTiltShift] = useState(0.18);
  const [cityStats, setCityStats] = useState<{
    buildings: number;
    landmarks: number;
    artDbCount: number;
    eraName: string;
  }>({ buildings: 0, landmarks: 0, artDbCount: 0, eraName: "Constantinian Rome" });
  const [selection, setSelection] = useState<MusedCitySelection | null>(null);
  const [talkPersona, setTalkPersona] = useState<TalkPersona | null>(null);
  const [interiorView, setInteriorView] = useState<MusedInteriorView | null>(null);
  const [interiorError, setInteriorError] = useState<string | null>(null);
  const [tour, setTour] = useState<GuidedTourData | null>(null);
  const [tourStopIdx, setTourStopIdx] = useState(0);

  const controllerRef = useRef<MusedCitySceneController | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<MapControls | null>(null);

  const liveRef = useRef({
    year: 320,
    hour: 17.35,
    isPaused: false,
    sunbeams: 1.0,
    tiltShift: 0.18,
    desiredPos: new THREE.Vector3(),
    desiredTarget: new THREE.Vector3(),
    animatingCam: false,
  });

  useEffect(() => {
    if (
      typeof HTMLElement !== "undefined" &&
      !Object.hasOwn(HTMLElement.prototype, "popover")
    ) {
      import("@oddbird/popover-polyfill");
    }
    fetch("/worlds/cities/tours/rome.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: GuidedTourData | null) => {
        if (d) setTour(d);
      });
  }, []);

  useEffect(() => {
    liveRef.current.year = year;
    liveRef.current.hour = hour;
    liveRef.current.isPaused = isPaused;
    liveRef.current.sunbeams = sunbeams;
    liveRef.current.tiltShift = tiltShift;
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.setYear(year);
      ctrl.setHour(hour);
      setCityStats({
        ...activeCityCounts(ctrl.city, year),
        artDbCount: tinyGladeArtDB.getAllMetadata().length,
        eraName: ctrl.city.era.name,
      });
    }
  }, [year, hour, isPaused, sunbeams, tiltShift]);

  useEffect(() => {
    controllerRef.current?.setShowGoodsFlows(showFlows);
  }, [showFlows]);

  const flyToSpec = (spec: MusedCityCameraSpec, landmarkId?: string) => {
    const ctrl = controllerRef.current;
    const cam = cameraRef.current;
    if (!ctrl || !cam) return;
    let resolved: MusedCityCameraSpec = { ...spec };
    if (landmarkId) {
      const site = ctrl.city.sites.find((s) => s.id === landmarkId);
      if (site) {
        resolved = { ...spec, x: site.x, z: site.z };
      }
    }
    const tempCam = cam.clone();
    const targetOut = new THREE.Vector3();
    ctrl.placeCamera(tempCam, resolved, targetOut);
    liveRef.current.desiredPos.copy(tempCam.position);
    liveRef.current.desiredTarget.copy(targetOut);
    liveRef.current.animatingCam = true;
  };

  const openLotInterior = (lot: number) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    const data = ctrl.city.lots.f;
    const x = data[lot * 8], z = data[lot * 8 + 1];
    const w = data[lot * 8 + 3], d = data[lot * 8 + 4];
    flyToSpec({ x, z, targetY: ctrl.heightAt(x, z) + 1.1, distance: Math.max(26, Math.max(w, d) * 1.85 + 12), pitch: -48, heading: 24 + data[lot * 8 + 2] * 180 / Math.PI });
    setInteriorError(null);
    try {
      setInteriorView(ctrl.openInterior(lot));
    } catch (error) {
      setInteriorError(error instanceof Error ? error.message : String(error));
    }
  };

  const openSiteInterior = (siteId: string) => {
    const ctrl = controllerRef.current;
    const site = ctrl?.city.sites.find(candidate => candidate.id === siteId);
    if (!ctrl || !site) return;
    const interiorSpan = Math.min(48, Math.max(site.L, site.W));
    flyToSpec({ x: site.x, z: site.z, targetY: ctrl.heightAt(site.x, site.z) + 1.25, distance: Math.max(34, interiorSpan * 1.75 + 12), pitch: -47, heading: 24 + site.rot * 180 / Math.PI });
    setInteriorError(null);
    try {
      setInteriorView(ctrl.openInterior(siteId));
    } catch (error) {
      setInteriorError(error instanceof Error ? error.message : String(error));
    }
  };

  const closeLotInterior = () => {
    controllerRef.current?.closeInterior();
    setInteriorView(null);
    setInteriorError(null);
  };

  const chooseInteriorFloor = (floor: number) => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.setInteriorFloor(floor);
    const view = ctrl.interior;
    setInteriorView(view);
    const selectedFloor = view?.floors.find(candidate => candidate.index === floor);
    if (view && selectedFloor) {
      flyToSpec({
        x: view.center[0], z: view.center[1], targetY: selectedFloor.y + 1.1,
        distance: Math.max(26, Math.max(view.w, view.d) * 1.85 + 12), pitch: -48, heading: 24 + view.rot * 180 / Math.PI,
      });
    }
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    registerAllTinyGladeArtShards();

    let disposed = false;
    let rafId = 0;

    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 1.5, 64000);
    cameraRef.current = camera;

    const controls = new MapControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.minDistance = 24;
    controls.maxDistance = ROME_PLAN_RADIUS * 3;
    controls.maxPolarAngle = Math.PI * 0.475;
    controlsRef.current = controls;

    const cancelFly = () => {
      liveRef.current.animatingCam = false;
    };
    controls.addEventListener("start", cancelFly);

    const post = createTinyGladeCityPostPipeline(
      renderer,
      scene,
      width,
      height,
      dpr
    );

    // High-quality R15 bodies are bound to actual simulated crowd agents after the city is built.
    const rigFactory = createRomanCharacterRigFactory();
    const heroGroup = new THREE.Group();
    heroGroup.name = "Rome_R15_Hero_Citizens";
    scene.add(heroGroup);
    const heroCitizens: HeroCitizenInstance[] = HERO_ROLES.map((spec, idx) => {
      const actor = rigFactory.createActor(spec.role, 300 + idx * 17);
      heroGroup.add(actor.root);
      return {
        actor,
        anim: spec.anim,
        agentIndex: -1,
        speed: spec.speed,
        phase: idx * 0.85,
      };
    });

    let cityCtrl: MusedCitySceneController | null = null;
    let pointerDownPos: { x: number; y: number } | null = null;

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e: PointerEvent) => {
      if (!pointerDownPos || !cityCtrl) return;
      const moved = Math.hypot(
        e.clientX - pointerDownPos.x,
        e.clientY - pointerDownPos.y
      );
      pointerDownPos = null;
      if (moved > 5) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const picked = cityCtrl.pick(
        e.clientX - rect.left,
        e.clientY - rect.top,
        camera,
        rect.width,
        rect.height
      );
      cityCtrl.closeInterior();
      setInteriorView(null);
      setSelection(picked);
      setTalkPersona(null);
    };
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    loadMusedCityPlan("rome").then((plan) => {
      if (disposed) return;
      cityCtrl = buildMusedCityScene(plan, {
        year: liveRef.current.year,
        hour: liveRef.current.hour,
        maxBuildings: 16000,
        maxPeople: 1600,
        shadowMapSize: 2048,
      });
      controllerRef.current = cityCtrl;
      scene.fog = cityCtrl.fog;
      scene.background = cityCtrl.horizonColor;
      scene.add(cityCtrl.group);

      // Frame Forum Romanum on initial open
      const forumSite = cityCtrl.city.sites.find((s) => s.id === "a-forum-square");
      const initTarget = new THREE.Vector3();
      cityCtrl.placeCamera(
        camera,
        {
          x: forumSite?.x ?? 0,
          z: forumSite?.z ?? 0,
          distance: 215,
          pitch: -38,
          heading: 32,
        },
        initTarget
      );
      controls.target.copy(initTarget);
      controls.update();
      const heroAgents = new Set<number>();
      heroCitizens.forEach((hero, index) => {
        const angle = (index / heroCitizens.length) * Math.PI * 2;
        const radius = 18 + (index % 4) * 16;
        const x = initTarget.x + Math.cos(angle) * radius, z = initTarget.z + Math.sin(angle) * radius;
        hero.agentIndex = cityCtrl!.crowd.nearest(x, z, 1200, heroAgents);
        hero.actor.root.visible = hero.agentIndex >= 0;
        if (hero.agentIndex >= 0) heroAgents.add(hero.agentIndex);
      });
      cityCtrl.setHeroAgents(heroAgents);

      setCityStats({
        ...activeCityCounts(cityCtrl.city, cityCtrl.year),
        artDbCount: tinyGladeArtDB.getAllMetadata().length,
        eraName: cityCtrl.city.era.name,
      });
      setIsLoaded(true);
    }).catch((error: unknown) => {
      if (disposed) return;
      console.error("Unable to load Tiny Glade Rome", error);
      setLoadFailed(true);
    });

    const onResize = () => {
      if (!host) return;
      const w = host.clientWidth || window.innerWidth;
      const h = host.clientHeight || window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(w, h);
      post.setSize(w, h, nextDpr);
    };
    window.addEventListener("resize", onResize);

    let lastNow: number | null = null;
    let simElapsed = 0;
    const sunDirVec = new THREE.Vector3();

    const tick = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      if (lastNow === null) lastNow = now;
      const rawDt = Math.min(0.05, Math.max(0, (now - lastNow) * 0.001));
      lastNow = now;
      const dt = liveRef.current.isPaused ? 0 : rawDt;
      simElapsed += dt;

      if (liveRef.current.animatingCam) {
        const alpha = 1 - Math.exp(-5.0 * Math.max(0.016, rawDt));
        camera.position.lerp(liveRef.current.desiredPos, alpha);
        controls.target.lerp(liveRef.current.desiredTarget, alpha);
        if (
          camera.position.distanceTo(liveRef.current.desiredPos) < 0.8 &&
          controls.target.distanceTo(liveRef.current.desiredTarget) < 0.8
        ) {
          liveRef.current.animatingCam = false;
        }
      }
      controls.update();

      if (cityCtrl) {
        // Keep time-of-day pinned to user's selected hour unless unpaused gentle drift
        cityCtrl.setHour(liveRef.current.hour);
        cityCtrl.update(dt, camera, controls.target);

        const hourRad = ((liveRef.current.hour - 6) / 12) * Math.PI;
        const elev = Math.sin(hourRad);
        sunDirVec.set(Math.cos(hourRad), Math.max(-0.35, elev), 0.45).normalize();
        const dayFactor = Math.max(0, Math.min(1, elev * 2.5 + 0.25));

        // Update R15 Hero Roman Citizens around camera focus when zoomed within <= 380m
        const camDist = camera.position.distanceTo(controls.target);
        heroGroup.visible = camDist < 420 && liveRef.current.year <= 600;
        if (heroGroup.visible) {
          rigFactory.sharedUniforms.uSunDir.value.copy(sunDirVec);
          if (cityCtrl.sunLight) {
            rigFactory.sharedUniforms.uSunColor.value.copy(cityCtrl.sunLight.color);
            rigFactory.sharedUniforms.uSunIntensity.value = Math.min(2.2, cityCtrl.sunLight.intensity * 0.55);
          }
          rigFactory.sharedUniforms.uFogColor.value.copy(cityCtrl.horizonColor);

          for (const hc of heroCitizens) {
            const info = cityCtrl.crowd.agentInfo(hc.agentIndex);
            if (!info || !info.active) {
              hc.actor.root.visible = false;
              continue;
            }
            hc.actor.root.visible = true;
            hc.actor.root.position.set(info.x, info.y, info.z);
            hc.actor.root.rotation.y = info.heading;
            hc.actor.applyPose(dt, {
              anim: info.walking ? "walk" : hc.anim,
              time: simElapsed + hc.phase,
              moveSpeed: info.walking ? hc.speed : 0,
              lookYaw: Math.sin(simElapsed * 0.7 + hc.phase) * 0.22,
              lookPitch: 0,
              phase: hc.phase,
            });
          }
        }

        post.updateAndRender({
          camera,
          sunLight: cityCtrl.sunLight,
          sunDirection: sunDirVec,
          dayFactor,
          focusTarget: controls.target,
          elapsed: simElapsed,
          tiltShift: liveRef.current.tiltShift,
          sunbeamsIntensity: liveRef.current.sunbeams,
        });
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.removeEventListener("start", cancelFly);
      controls.dispose();
      cityCtrl?.dispose();
      rigFactory.dispose();
      post.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  const formatYear = (y: number) =>
    y < 0 ? `${Math.abs(Math.round(y))} BCE` : `${Math.round(y)} CE`;
  const formatHour = (h: number) => {
    const hour = Math.floor(h) % 24;
    const minutes = Math.round((h - Math.floor(h)) * 60);
    return `${String(hour).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  };

  const goToTourStop = (idx: number) => {
    if (!tour) return;
    const clamped = (idx + tour.stops.length) % tour.stops.length;
    setTourStopIdx(clamped);
    const stop = tour.stops[clamped];
    if (year !== 320) setYear(320);
    flyToSpec(
      {
        x: stop.x,
        z: stop.z,
        distance: stop.camera?.distance ?? 195,
        pitch: stop.camera?.pitch ?? -36,
        heading: stop.camera?.heading ?? 28,
      },
      stop.landmark
    );
  };

  return (
    <main className="glade-shell" aria-label="Urbs Aeterna Tiny Glade 3D Roman City">
      <div ref={hostRef} className="glade-viewport" />

      <div className="glade-badge">
        <h1>Urbs Aeterna — {formatYear(year)}</h1>
        <p>
          {cityStats.eraName} · {cityStats.landmarks} Landmarks ·{" "}
          {cityStats.buildings.toLocaleString()} Buildings · {cityStats.artDbCount} Art DB Assets
        </p>
      </div>

      <WorldNavPill currentPath="/rome" />

      {!isLoaded && (
        <div
          role={loadFailed ? "alert" : "status"}
          aria-live={loadFailed ? "assertive" : "polite"}
          className="glade-loader"
        >
          <div className="glade-loader-pill">
            {!loadFailed && <span className="glade-spinner" aria-hidden="true" />}
            <span>
              {loadFailed
                ? "Rome couldn’t be loaded. Check your connection and try again."
                : "Sculpting Tiny Glade Rome across the Seven Hills…"}
            </span>
            {loadFailed && (
              <button
                type="button"
                className="glade-btn glade-btn-accent"
                onClick={() => window.location.reload()}
              >
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      {/* Non-blocking selection lore card when user clicks a monument, insula, or citizen */}
      {selection && (
        <aside className="glade-inspect-card" aria-label="Selected Roman feature">
          <div className="glade-popover-head">
            <h2>
              {selection.kind === "site"
                ? selection.site.name
                : selection.kind === "person"
                  ? selection.person.name
                  : selection.kind === "lot"
                    ? selection.lot.title
                    : `${selection.flow.good} Supply`}
            </h2>
            <button
              type="button"
              className="glade-btn"
              onClick={() => { setSelection(null); setTalkPersona(null); }}
              aria-label="Close feature card"
            >
              Close
            </button>
          </div>
          {selection.kind === "site" && (
            <div className="glade-inspect-body">
              <p>
                <strong>{selection.site.type.replace(/_/g, " ")}</strong> (
                {formatYear(selection.site.built)} –{" "}
                {selection.site.to > 2050 ? "present" : formatYear(selection.site.to)}
                ). {selection.site.description ?? "Monumental Roman landmark on the Seven Hills."}
              </p>
              {["baths", "gymnasium"].includes(selection.site.type) && (
                <button type="button" className="glade-btn glade-btn-accent" onClick={() => openSiteInterior(selection.site.id)}>
                  Explore baths and palaestra
                </button>
              )}
            </div>
          )}
          {selection.kind === "person" && (
            <div className="glade-inspect-body">
              <p>
                <strong>{selection.person.occupation}</strong> · {selection.activityShown}. Home:{" "}
                {selection.person.homeShown ?? selection.person.home}.
                {selection.inside && ` Inside: ${selection.inside.roomShown}, floor ${selection.inside.floor + 1}.`}
              </p>
              <details className="glade-day-plan" open>
                <summary>Individual full-day plan</summary>
                <ol>
                  {selection.schedule.map((stop, index) => (
                    <li key={`${stop.from}-${stop.node}-${index}`}>
                      <time>{formatHour(stop.from)}–{formatHour(stop.to)}</time>
                      <span>{stop.interior ? `${stop.labelShown} · ${stop.interior.roomShown} (floor ${stop.interior.floor + 1})` : stop.labelShown}</span>
                    </li>
                  ))}
                </ol>
              </details>
              <button
                type="button"
                className="glade-btn glade-btn-accent"
                onClick={() => setTalkPersona({
                  name: selection.person.name,
                  age: selection.person.age,
                  sex: selection.person.sex,
                  occupation: selection.person.occupation,
                  social_class: selection.person.status,
                  home: selection.person.home,
                  workplace: selection.person.work,
                  family: selection.person.family,
                  activity_now: selection.activity,
                  carrying: selection.carrying ?? undefined,
                  year,
                  era_name: cityStats.eraName,
                  culture: "roman",
                  city_name: "Rome",
                  facts: selection.schedule.map((stop) => `${formatHour(stop.from)}–${formatHour(stop.to)}: ${stop.label}`),
                })}
              >
                Talk to this resident
              </button>
            </div>
          )}
          {selection.kind === "lot" && (
            <div className="glade-inspect-body">
              <p>
                {selection.lot.titleShown} · {selection.lot.floors} storeys in{" "}
                {selection.lot.district ?? "Rome"}.
              </p>
              <button type="button" className="glade-btn glade-btn-accent" onClick={() => openLotInterior(selection.index)}>
                Explore all {selection.lot.floors} {selection.lot.floors === 1 ? "floor" : "floors"}
              </button>
            </div>
          )}
          {selection.kind === "flow" && (
            <p className="glade-inspect-body">
              Moving <strong>{selection.flow.good}</strong> from{" "}
              {selection.flow.from.nameShown} to {selection.flow.to.nameShown}.
            </p>
          )}
        </aside>
      )}

      {(interiorView || interiorError) && (
        <aside className="glade-interior-panel" aria-label="Procedural Roman interior">
          <div className="glade-popover-head">
            <h2>Cutaway interior</h2>
            <button type="button" className="glade-btn" onClick={closeLotInterior}>Return outside</button>
          </div>
          {interiorError && <p role="alert">{interiorError}</p>}
          {interiorView && <div className="glade-interior-floors" role="group" aria-label="Interior floors">
            {interiorView.floors.map((floor) => (
              <button key={floor.index} type="button" className="glade-btn" aria-pressed={interiorView.activeFloor === floor.index} onClick={() => chooseInteriorFloor(floor.index)}>
                Floor {floor.index + 1}
              </button>
            ))}
          </div>}
          {interiorView && <ul className="glade-interior-rooms">
            {interiorView.floors[interiorView.activeFloor]?.rooms.map((room, index) => (
              <li key={`${room.name}-${index}`}><strong>{room.nameShown}</strong><span>{room.kind}</span></li>
            ))}
          </ul>}
          <small>Procedural rooms, furniture, and NPC activity anchors for this actual building.</small>
        </aside>
      )}

      {talkPersona && (
        <RomeTalkPanel cityId={ROME_CITY_ID} persona={talkPersona} onClose={() => setTalkPersona(null)} />
      )}

      {/* Persistent bottom toolbar with scrollable camera views on compact screens */}
      <div role="toolbar" aria-label="Rome camera, era, and atmosphere controls" className="glade-toolbar">
        <div
          role="group"
          aria-label="Roman districts and monuments"
          className="glade-group glade-camera-group"
        >
          {ROME_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={activePresetId === p.id}
              onClick={() => {
                setActivePresetId(p.id);
                setSelection(null);
                setTalkPersona(null);
                closeLotInterior();
                flyToSpec(p.spec, p.landmarkId);
              }}
              className="glade-btn"
            >
              {p.label}
            </button>
          ))}
        </div>

        <span role="separator" aria-orientation="vertical" className="glade-sep" />

        <div role="group" aria-label="Time of day" className="glade-group glade-time-group">
          {HOUR_PRESETS.map((hp) => (
            <button
              key={hp.id}
              type="button"
              aria-pressed={activeHourId === hp.id}
              onClick={() => {
                setActiveHourId(hp.id);
                setHour(hp.hour);
              }}
              className="glade-btn"
            >
              {hp.label}
            </button>
          ))}
        </div>

        <span role="separator" aria-orientation="vertical" className="glade-sep" />

        <div
          role="group"
          aria-label="Timeline, tour, and diorama tools"
          className="glade-group glade-tools-group"
        >
          <button
            type="button"
            popoverTarget={eraPopoverId}
            className="glade-btn glade-btn-accent"
          >
            <span>Era ({formatYear(year)})</span>
          </button>

          <button
            type="button"
            popoverTarget={tourPopoverId}
            className="glade-btn"
          >
            <span>Tour</span>
          </button>

          <button
            type="button"
            aria-pressed={showFlows}
            onClick={() => setShowFlows((v) => !v)}
            className="glade-btn"
          >
            <span>Trade</span>
          </button>

          <button
            type="button"
            aria-pressed={isPaused}
            onClick={() => setIsPaused((v) => !v)}
            className="glade-btn"
          >
            <span>Freeze</span>
          </button>
        </div>
      </div>

      {/* Popover 1: 23-Era Timeline & Diorama Post-Processing */}
      <section
        id={eraPopoverId}
        popover="auto"
        aria-label="Historical era timeline and diorama settings"
        className="glade-popover glade-popover-wide"
      >
        <div className="glade-popover-head">
          <h2>Historical Timeline &amp; Sunbeams</h2>
          <span>{formatYear(year)}</span>
        </div>

        <div className="glade-era-pills">
          {ERA_PRESETS.map((ep) => (
            <button
              key={ep.id}
              type="button"
              aria-pressed={Math.abs(year - ep.year) <= 5}
              onClick={() => setYear(ep.year)}
              className="glade-btn"
            >
              {ep.label}
            </button>
          ))}
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="rome-year-slider">Year (-753 BCE to 600 CE)</label>
            <span>{formatYear(year)}</span>
          </div>
          <input
            id="rome-year-slider"
            type="range"
            min="-753"
            max="600"
            step="1"
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value, 10))}
          />
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="rome-sunbeams">Crepuscular Sunbeams</label>
            <span>{Math.round(sunbeams * 100)}%</span>
          </div>
          <input
            id="rome-sunbeams"
            type="range"
            min="0"
            max="2"
            step="0.05"
            value={sunbeams}
            onChange={(e) => setSunbeams(parseFloat(e.target.value))}
          />
        </div>

        <div className="glade-field">
          <div className="glade-label-row">
            <label htmlFor="rome-tilt">Miniature Tilt-Shift</label>
            <span>{Math.round(tiltShift * 100)}%</span>
          </div>
          <input
            id="rome-tilt"
            type="range"
            min="0"
            max="0.9"
            step="0.02"
            value={tiltShift}
            onChange={(e) => setTiltShift(parseFloat(e.target.value))}
          />
        </div>
      </section>

      {/* Popover 2: Aurelia Severa's Guided Resident Tour of 320 CE Rome */}
      <section
        id={tourPopoverId}
        popover="auto"
        aria-label="Guided tour of Rome with Aurelia Severa"
        className="glade-popover glade-popover-wide"
      >
        {tour ? (
          <>
            <div className="glade-popover-head">
              <h2>
                {tour.stops[tourStopIdx]?.title} ({tourStopIdx + 1}/{tour.stops.length})
              </h2>
              <span>{tour.guide.name}</span>
            </div>
            <div className="glade-tour-copy">
              {tour.stops[tourStopIdx]?.say.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <div className="glade-era-pills">
              <button
                type="button"
                className="glade-btn"
                onClick={() => goToTourStop(tourStopIdx - 1)}
              >
                Prev Stop
              </button>
              <button
                type="button"
                className="glade-btn glade-btn-accent"
                onClick={() => goToTourStop(tourStopIdx)}
              >
                Fly Here
              </button>
              <button
                type="button"
                className="glade-btn"
                onClick={() => goToTourStop(tourStopIdx + 1)}
              >
                Next Stop
              </button>
            </div>
          </>
        ) : (
          <p>Loading Aurelia Severa&apos;s Subura tour…</p>
        )}
      </section>
    </main>
  );
}
