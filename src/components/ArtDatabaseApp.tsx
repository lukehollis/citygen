"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  registerAllTinyGladeArtShards,
  tinyGladeArtDB,
  type ArtAssetCategory,
  type TinyGladeArtAssetMeta,
} from "@/art-db";
import WorldNavPill from "@/components/WorldNavPill";
import { createRomanCharacterRigFactory } from "@/scene/romanCharacterRig";
import {
  cityMaterial,
  cityUniforms,
  lifeTexture,
  propMaterial,
  setInstanceLife,
} from "@/worlds/cities/engine/materials";
import { paletteFor } from "@/worlds/cities/engine/palette";
import { BLENDER_CRAFTED_PROPS, propGeometry } from "@/worlds/cities/engine/propLayer";
import { PROP_KINDS } from "@/worlds/cities/engine/props";
import { makeRng } from "@/worlds/cities/engine/rng";
import { meshDataToGeometry } from "@/worlds/cities/engine/scene";
import { beginLifeTable, MeshBuilder, meshSolid, stamp, type Solid } from "@/worlds/cities/engine/solids";
import { FOREVER } from "@/worlds/cities/engine/time";

const GLB_FLORA_KINDS = new Set<string>([
  "bush",
  "bush-dry",
  "hedge",
  "tuft",
  "tuft-meadow",
  "tuft-dry",
  "wildflowers",
  "poppies",
  "reeds",
  "moss-cushion",
  "wall-ivy",
  "flowers",
  "planter",
  "plaza-tree-planter",
  "roman-garden-bed",
  "flower-bed-stone",
]);

function formatKindTitle(kind: string): string {
  return kind
    .split("-")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function buildGlbPropMetadata(): TinyGladeArtAssetMeta[] {
  return Object.entries(PROP_KINDS)
    .filter(([, spec]) => Boolean(spec.file))
    .map(([kind, spec]) => {
      const isFlora = GLB_FLORA_KINDS.has(kind);
      const crafted = BLENDER_CRAFTED_PROPS.has(kind);
      const from = spec.from ?? -753;
      const to = spec.to ?? 1450;
      const footprint = Math.max(0.5, Number(((spec.scale ?? 1) * 1.4).toFixed(2)));
      return {
        id: `glb:${kind}`,
        title: formatKindTitle(kind),
        latinName: spec.file ?? `${kind}.glb`,
        category: (isFlora ? "flora" : "prop") as ArtAssetCategory,
        culture: (from >= 550 ? "medieval" : "roman") as TinyGladeArtAssetMeta["culture"],
        eraSpan: [from, to] as [number, number],
        dimensionsM: [footprint, footprint, footprint] as [number, number, number],
        materials: crafted
          ? ["Sculpted 3D Asset", "Painted Surface Shader"]
          : ["Architectural Prop", "Painted Surface Shader"],
        tinyGladeDetails: [
          crafted ? "Hand-sculpted 3D historical asset" : "Historical city 3D prop",
          `Active era ${from}..${to} · view ${spec.view} m`,
        ],
        historicalSources: [
          `public/worlds/cities/props/${spec.file}`,
        ],
        districtTag: crafted ? "Sculpted 3D Prop" : "City Prop",
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

function buildPropInstancedPreview(sourceGeo: THREE.BufferGeometry, foliage: boolean): THREE.InstancedMesh {
  const geo = sourceGeo.clone();
  const vCount = geo.getAttribute("position")?.count ?? 0;
  if (!geo.getAttribute("normal")) geo.computeVertexNormals();
  if (!geo.getAttribute("aGlow")) {
    geo.setAttribute("aGlow", new THREE.BufferAttribute(new Float32Array(vCount), 1));
  }
  if (!geo.getAttribute("aMatClass")) {
    geo.setAttribute("aMatClass", new THREE.BufferAttribute(new Float32Array(vCount), 1));
  }
  if (!geo.getAttribute("aPropUv")) {
    const uvs = new Float32Array(vCount * 2).fill(-100);
    geo.setAttribute("aPropUv", new THREE.BufferAttribute(uvs, 2));
  }
  setInstanceLife(geo, new Float32Array([-100000, 100000]));
  const mat = propMaterial(false, foliage);
  const mesh = new THREE.InstancedMesh(geo, mat, 1);
  mesh.setMatrixAt(0, new THREE.Matrix4());
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.previewDispose = () => {
    geo.dispose();
    mat.dispose();
  };
  return mesh;
}

interface ArtDbReviewHandle {
  list: () => string[];
  select: (id: string) => Promise<{
    id: string;
    title: string;
    tris: number;
    bounds: { min: number[]; max: number[]; size: number[] };
  } | null>;
  setCamera: (yawRad: number, pitchRad: number, distScale?: number) => void;
}

declare global {
  interface Window {
    __artDbReview?: ArtDbReviewHandle;
  }
}

const CATEGORY_FILTERS: { id: "all" | ArtAssetCategory; label: string }[] = [
  { id: "all", label: "All" },
  { id: "monument", label: "Monuments" },
  { id: "linear", label: "Bridges & Aqueducts" },
  { id: "archetype", label: "Archetypes" },
  { id: "vernacular", label: "Vernacular" },
  { id: "prop", label: "Props & Ships" },
  { id: "flora", label: "Flora & Moss" },
  { id: "character", label: "R15 Citizens" },
];

function buildSolidsPreviewMesh(solids: Solid[]): THREE.Mesh {
  const lt = beginLifeTable();
  const stamped = stamp(solids, FOREVER, 0);
  const mb = new MeshBuilder();
  for (const s of stamped) {
    meshSolid(mb, s, 0);
  }
  const meshData = mb.build();
  const geo = meshDataToGeometry(meshData);
  const previewLifeTexture = lifeTexture(lt.done());
  cityUniforms.uLifeTex.value = previewLifeTexture;
  cityUniforms.uYear.value = 120;
  const mat = cityMaterial(0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.previewDispose = () => {
    geo.dispose();
    mat.dispose();
    previewLifeTexture.dispose();
  };
  return mesh;
}

export default function ArtDatabaseApp() {
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const [category, setCategory] = useState<"all" | ArtAssetCategory>("all");
  const [query, setQuery] = useState("");
  const assets = useMemo<TinyGladeArtAssetMeta[]>(() => {
    registerAllTinyGladeArtShards();
    return [...tinyGladeArtDB.getAllMetadata(), ...buildGlbPropMetadata()];
  }, []);
  const [selectedId, setSelectedId] = useState<string>(() => {
    registerAllTinyGladeArtShards();
    const list = tinyGladeArtDB.getAllMetadata();
    return list[0]?.id ?? "";
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return assets.filter((a) => {
      if (category !== "all") {
        if (category === "prop" && a.category !== "prop" && a.category !== "watercraft") {
          return false;
        } else if (category !== "prop" && a.category !== category) {
          return false;
        }
      }
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.latinName.toLowerCase().includes(q) ||
        a.districtTag.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
      );
    });
  }, [assets, category, query]);

  const selectedMeta = useMemo(
    () => assets.find((a) => a.id === selectedId) ?? filtered[0] ?? null,
    [assets, filtered, selectedId]
  );

  const previewTargetRef = useRef<{
    loadAsset: (meta: TinyGladeArtAssetMeta | null) => Promise<{
      tris: number;
      bounds: { min: number[]; max: number[]; size: number[] };
    } | null>;
    setCamera: (yawRad: number, pitchRad: number, distScale?: number) => void;
  } | null>(null);
  const selectedMetaRef = useRef(selectedMeta);
  const skipEffectIdRef = useRef<string | null>(null);
  const assetsRef = useRef(assets);
  useEffect(() => {
    assetsRef.current = assets;
  }, [assets]);

  useEffect(() => {
    selectedMetaRef.current = selectedMeta;
    if (selectedMeta && skipEffectIdRef.current === selectedMeta.id) {
      skipEffectIdRef.current = null;
      return;
    }
    void previewTargetRef.current?.loadAsset(selectedMeta);
  }, [selectedMeta]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    registerAllTinyGladeArtShards();

    let disposed = false;
    let rafId = 0;
    let loadSeq = 0;
    let turntablePaused = false;
    let framedCenter = new THREE.Vector3();
    let framedDist = 6;
    let framedTargetY = 1;

    const w = host.clientWidth || 720;
    const h = host.clientHeight || 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#2b222c");
    scene.fog = new THREE.Fog("#2b222c", 180, 720);

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.08, 1200);
    camera.position.set(36, 26, 42);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;

    const hemi = new THREE.HemisphereLight("#ffe8cc", "#5d4758", 1.15);
    const sun = new THREE.DirectionalLight("#ffd49e", 2.5);
    sun.position.set(85, 110, 65);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(hemi, sun);

    cityUniforms.uYear.value = 120;
    cityUniforms.uNight.value = 0;

    // Cozy diorama turntable plinth
    const plinthGeo = new THREE.CylinderGeometry(28, 30, 1.4, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: "#6d7d4b",
      roughness: 0.92,
      metalness: 0.0,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.7;
    plinth.receiveShadow = true;
    scene.add(plinth);

    const assetRoot = new THREE.Group();
    scene.add(assetRoot);
    const rigFactory = createRomanCharacterRigFactory();

    const clearRoot = () => {
      while (assetRoot.children.length > 0) {
        const child = assetRoot.children[0];
        assetRoot.remove(child);
        child.traverse((obj) => {
          const disposePreview = obj.userData.previewDispose as (() => void) | undefined;
          disposePreview?.();
        });
      }
    };

    const setCameraOrbit = (yawRad: number, pitchRad: number, distScale = 1) => {
      turntablePaused = true;
      assetRoot.rotation.y = 0;
      const r = Math.max(0.8, framedDist * distScale);
      const cp = Math.cos(pitchRad);
      const sp = Math.sin(pitchRad);
      controls.target.set(framedCenter.x, framedTargetY, framedCenter.z);
      camera.position.set(
        framedCenter.x + Math.sin(yawRad) * cp * r,
        framedTargetY + sp * r,
        framedCenter.z + Math.cos(yawRad) * cp * r
      );
      controls.update();
      renderer.render(scene, camera);
    };

    const loadAsset = async (meta: TinyGladeArtAssetMeta | null) => {
      const seq = ++loadSeq;
      clearRoot();
      if (!meta) return null;
      const pal = paletteFor("roman");
      const [L, W, H] = meta.dimensionsM;

      if (meta.id.startsWith("glb:")) {
        const kind = meta.id.slice(4);
        const geo = await propGeometry(kind);
        if (disposed || seq !== loadSeq) return null;
        if (geo) {
          assetRoot.add(buildPropInstancedPreview(geo, meta.category === "flora"));
        }
      } else if (meta.category === "monument") {
        const bp = tinyGladeArtDB.getMonuments().find((m) => m.meta.id === meta.id);
        if (bp) {
          const p = { c: [0, 0] as [number, number], L, W, H, rot: 0, y: 0 };
          const solids = bp.build(tinyGladeArtDB.makeMonumentCtx(p, pal, "roman"));
          assetRoot.add(buildSolidsPreviewMesh(solids));
        }
      } else if (meta.category === "archetype") {
        const bp = tinyGladeArtDB.getArchetypes().find((a) => a.meta.id === meta.id);
        if (bp) {
          const p = { c: [0, 0] as [number, number], L, W, H, rot: 0, y: 0 };
          const solids = bp.build(tinyGladeArtDB.makeMonumentCtx(p, pal, "roman"));
          assetRoot.add(buildSolidsPreviewMesh(solids));
        }
      } else if (meta.category === "linear") {
        const bp = tinyGladeArtDB.getLinearMonuments().find((l) => l.meta.id === meta.id);
        if (bp) {
          const samples = [-36, -24, -12, 0, 12, 24, 36].map((x) => ({
            p: [x, 0] as [number, number],
            dir: [1, 0] as [number, number],
            y: Math.abs(x) > 26 ? 4 : 0,
          }));
          const solids = bp.buildLinear(samples, W || 8, H || 16, pal, makeRng(77));
          assetRoot.add(buildSolidsPreviewMesh(solids));
        }
      } else if (meta.category === "vernacular") {
        const bp = tinyGladeArtDB.getVernacular().find((v) => v.meta.id === meta.id);
        if (bp) {
          const fakeGround = {
            minUnder: () => 0,
            height: () => 0,
          } as unknown as import("@/worlds/cities/engine/ground").Ground;
          const built = bp.build({
            c: [0, 0],
            w: L || 14,
            d: W || 14,
            rot: 0,
            front: [0, 1],
            y: 0,
            year: Math.floor((meta.eraSpan[0] + meta.eraSpan[1]) / 2),
            floors: Math.max(2, Math.round((H || 12) / 3.4)),
            floorH: 3.4,
            wealth: 0.6,
            density: 0.85,
            use: "residential",
            shop: true,
            terrace: false,
            wallColor: pal.walls[0],
            roofColor: pal.roofs[0],
            pal,
            culture: "roman",
            districtCtx: {
              d: { id: "preview", name: "Preview", points: [] },
              poly: [],
              angle: 0,
              life: FOREVER,
              culture: "roman",
              pal,
              area: 400,
            },
            ground: fakeGround,
            rng: makeRng(42),
            info: { floors: 4, shop: true },
          });
          assetRoot.add(buildSolidsPreviewMesh(built.solids));
        }
      } else if (meta.category === "prop" || meta.category === "watercraft") {
        const bp = tinyGladeArtDB.getProps().find((p) => p.meta.id === meta.id);
        if (bp) {
          const geo = bp.buildGeometry(0);
          assetRoot.add(buildPropInstancedPreview(geo, false));
          geo.dispose();
        }
      } else if (meta.category === "flora") {
        const bp = tinyGladeArtDB.getFlora().find((f) => f.meta.id === meta.id);
        if (bp) {
          const geo = bp.buildGeometry(0, 0);
          assetRoot.add(buildPropInstancedPreview(geo, true));
          geo.dispose();
        } else {
          const propBp = tinyGladeArtDB.getProps().find((p) => p.meta.id === meta.id);
          if (propBp) {
            const geo = propBp.buildGeometry(0);
            assetRoot.add(buildPropInstancedPreview(geo, true));
            geo.dispose();
          }
        }
      } else if (meta.category === "character") {
        const bp = tinyGladeArtDB.getCharacters().find((c) => c.meta.id === meta.id);
        const actor = rigFactory.createActor(bp?.r15RoleId ?? "dominus", 101);
        actor.applyPose(0.016, {
          anim: "idle",
          time: 1.2,
          moveSpeed: 0,
          lookYaw: 0.15,
          lookPitch: 0,
          phase: 0,
        });
        assetRoot.add(actor.root);
      }

      assetRoot.position.set(0, 0, 0);
      assetRoot.rotation.y = 0;
      assetRoot.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(assetRoot);
      const displayLiftY = !bounds.isEmpty() && bounds.min.y < -0.05 ? -bounds.min.y + 0.01 : 0;
      if (displayLiftY > 0) {
        assetRoot.position.y = displayLiftY;
        assetRoot.updateMatrixWorld(true);
      }
      const center = bounds.isEmpty() ? new THREE.Vector3() : bounds.getCenter(new THREE.Vector3());
      center.y += displayLiftY;
      const size = bounds.isEmpty() ? new THREE.Vector3(2, 2, 2) : bounds.getSize(new THREE.Vector3());
      const smallProp = meta.id.startsWith("glb:") || meta.category === "prop" || meta.category === "flora";
      const span = Math.max(smallProp ? 0.85 : 4, size.x, size.z, size.y);
      const plinthScale = Math.max(smallProp ? 0.05 : 0.25, Math.min(4.5, (span * 0.76) / 28));
      plinth.scale.set(plinthScale, 1, plinthScale);
      plinth.position.set(center.x, -0.7, center.z);
      const dist = Math.max(smallProp ? 1.65 : 5.5, span * 1.62);
      const targetY = bounds.isEmpty() ? 0.5 : bounds.min.y + displayLiftY + size.y * 0.42;
      framedCenter = center;
      framedDist = dist;
      framedTargetY = targetY;
      controls.target.set(center.x, targetY, center.z);
      camera.position.set(
        center.x + dist * 0.48,
        targetY + Math.max(smallProp ? 0.55 : 2.4, size.y * 0.24 + dist * 0.22),
        center.z + dist * 0.98
      );
      controls.update();
      renderer.render(scene, camera);

      let tris = 0;
      assetRoot.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) {
          const idx = mesh.geometry.index;
          const pos = mesh.geometry.getAttribute("position");
          tris += idx ? Math.floor(idx.count / 3) : pos ? Math.floor(pos.count / 3) : 0;
        }
      });
      return {
        tris,
        bounds: {
          min: [bounds.min.x, bounds.min.y, bounds.min.z],
          max: [bounds.max.x, bounds.max.y, bounds.max.z],
          size: [size.x, size.y, size.z],
        },
      };
    };

    previewTargetRef.current = { loadAsset, setCamera: setCameraOrbit };
    void loadAsset(selectedMetaRef.current);

    window.__artDbReview = {
      list: () => assetsRef.current.map((a) => a.id),
      select: async (id: string) => {
        const meta = assetsRef.current.find((a) => a.id === id) ?? null;
        if (!meta) return null;
        turntablePaused = true;
        skipEffectIdRef.current = meta.id;
        selectedMetaRef.current = meta;
        setSelectedId(meta.id);
        const info = await loadAsset(meta);
        if (!info) return null;
        return { id: meta.id, title: meta.title, ...info };
      },
      setCamera: (yawRad: number, pitchRad: number, distScale = 1) => {
        setCameraOrbit(yawRad, pitchRad, distScale);
      },
    };

    const onResize = () => {
      if (!host) return;
      const nw = host.clientWidth || 720;
      const nh = host.clientHeight || 640;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener("resize", onResize);

    const tick = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      cityUniforms.uTime.value = now * 0.001;
      if (!turntablePaused) {
        assetRoot.rotation.y = Math.sin(now * 0.00025) * 0.35;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      delete window.__artDbReview;
      controls.dispose();
      clearRoot();
      previewTargetRef.current = null;
      rigFactory.dispose();
      plinthGeo.dispose();
      plinthMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <main className="glade-artdb-shell" aria-label="Urbs Aeterna Architectural Archive">
      <WorldNavPill currentPath="/art-db" />

      <section className="glade-artdb-sidebar" aria-label="Filterable asset catalog">
        <header className="glade-artdb-header">
          <h1>Urbs Aeterna Architectural Archive</h1>
          <p>
            {assets.length} Registered Multi-World Assets · Historical Provenance &amp; Critic Audits
          </p>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Colosseum, Pantheon, Subura, Corbita…"
            aria-label="Search art database assets"
            className="glade-artdb-search"
          />
          <div role="group" aria-label="Asset categories" className="glade-era-pills">
            {CATEGORY_FILTERS.map((cf) => (
              <button
                key={cf.id}
                type="button"
                aria-pressed={category === cf.id}
                onClick={() => setCategory(cf.id)}
                className="glade-btn"
              >
                {cf.label}
              </button>
            ))}
          </div>
        </header>

        <div className="glade-artdb-grid">
          {filtered.map((item) => {
            const active = selectedMeta?.id === item.id;
            return (
              <article
                key={item.id}
                data-selected={active ? "true" : "false"}
                className="glade-asset-card"
              >
                <header>
                  <h2>{item.title}</h2>
                  <span>
                    {item.category} · {item.districtTag}
                  </span>
                </header>
                <p>
                  <em>{item.latinName}</em> — {item.tinyGladeDetails.slice(0, 2).join("; ")}
                </p>
                <footer>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(item.id)}
                    className="glade-btn"
                  >
                    {active ? "Inspecting in 3D" : `Inspect ${item.title}`}
                  </button>
                </footer>
              </article>
            );
          })}
          {filtered.length === 0 && (
            <p className="glade-inspect-body">
              No matching assets yet — subagent shards register directly here.
            </p>
          )}
        </div>
      </section>

      <section className="glade-artdb-stage" aria-label="Live 3D turntable and dossier">
        <div ref={canvasHostRef} className="glade-artdb-canvas" />
        {selectedMeta && (
          <details className="glade-artdb-dossier">
            <summary aria-label="Toggle selected asset historical dossier">
              <strong>{selectedMeta.title}</strong>
              <span>Historical dossier</span>
            </summary>
            <div>
              <h2>
                {selectedMeta.title} (<em>{selectedMeta.latinName}</em>)
              </h2>
              <p>
                <strong>District:</strong> {selectedMeta.districtTag} ·{" "}
                <strong>Envelope:</strong> {selectedMeta.dimensionsM.join(" × ")} m ·{" "}
                <strong>Materials:</strong> {selectedMeta.materials.join(", ")}
              </p>
              <p>
                <strong>Architectural Craft:</strong> {selectedMeta.tinyGladeDetails.join(" · ")}
              </p>
              <p>
                <strong>Sources:</strong> {selectedMeta.historicalSources.join("; ")}
              </p>
              {selectedMeta.audit && (
                <p>
                  <strong>Critic Review ({selectedMeta.audit.tinyGladeScore}/10):</strong>{" "}
                  {selectedMeta.audit.passed ? "PASSED" : "NEEDS FIX"} —{" "}
                  {selectedMeta.audit.notes}
                </p>
              )}
            </div>
          </details>
        )}
      </section>
    </main>
  );
}
