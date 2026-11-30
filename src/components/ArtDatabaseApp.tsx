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
import { cityMaterial, cityUniforms, lifeTexture } from "@/worlds/cities/engine/materials";
import { paletteFor } from "@/worlds/cities/engine/palette";
import { makeRng } from "@/worlds/cities/engine/rng";
import { meshDataToGeometry } from "@/worlds/cities/engine/scene";
import { beginLifeTable, MeshBuilder, meshSolid, stamp, type Solid } from "@/worlds/cities/engine/solids";
import { FOREVER } from "@/worlds/cities/engine/time";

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
    return tinyGladeArtDB.getAllMetadata();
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
    loadAsset: (meta: TinyGladeArtAssetMeta | null) => void;
  } | null>(null);
  const selectedMetaRef = useRef(selectedMeta);

  useEffect(() => {
    selectedMetaRef.current = selectedMeta;
    previewTargetRef.current?.loadAsset(selectedMeta);
  }, [selectedMeta]);

  useEffect(() => {
    const host = canvasHostRef.current;
    if (!host) return;
    registerAllTinyGladeArtShards();

    let disposed = false;
    let rafId = 0;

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

    const camera = new THREE.PerspectiveCamera(40, w / h, 0.25, 1200);
    camera.position.set(36, 26, 42);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;

    const hemi = new THREE.HemisphereLight("#ffe8cc", "#5d4758", 1.05);
    const sun = new THREE.DirectionalLight("#ffd49e", 2.4);
    sun.position.set(85, 110, 65);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(hemi, sun);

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

    const loadAsset = (meta: TinyGladeArtAssetMeta | null) => {
      clearRoot();
      if (!meta) return;
      const pal = paletteFor("roman");
      const [L, W, H] = meta.dimensionsM;

      if (meta.category === "monument") {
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
          if (!geo.getAttribute("normal")) geo.computeVertexNormals();
          const mat = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.88,
            metalness: 0.04,
          });
          const m = new THREE.Mesh(geo, mat);
          m.castShadow = true;
          m.receiveShadow = true;
          m.userData.previewDispose = () => {
            geo.dispose();
            mat.dispose();
          };
          assetRoot.add(m);
        }
      } else if (meta.category === "flora") {
        const bp = tinyGladeArtDB.getFlora().find((f) => f.meta.id === meta.id);
        if (bp) {
          const geo = bp.buildGeometry(0, 0);
          if (!geo.getAttribute("normal")) geo.computeVertexNormals();
          const mat = new THREE.MeshStandardMaterial({
            vertexColors: true,
            roughness: 0.91,
            metalness: 0.0,
          });
          const m = new THREE.Mesh(geo, mat);
          m.castShadow = true;
          m.userData.previewDispose = () => {
            geo.dispose();
            mat.dispose();
          };
          assetRoot.add(m);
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

      assetRoot.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(assetRoot);
      const center = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const span = Math.max(4, size.x, size.z, size.y);
      const plinthScale = Math.max(0.25, Math.min(4.5, (span * 0.78) / 28));
      plinth.scale.set(plinthScale, 1, plinthScale);
      plinth.position.set(center.x, -0.7, center.z);
      const dist = Math.max(5.5, span * 1.58);
      const targetY = bounds.min.y + size.y * 0.38;
      controls.target.set(center.x, targetY, center.z);
      camera.position.set(
        center.x + dist * 0.45,
        targetY + Math.max(2.4, size.y * 0.25 + dist * 0.18),
        center.z + dist * 1.05
      );
      controls.update();
    };

    previewTargetRef.current = { loadAsset };
    loadAsset(selectedMetaRef.current);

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
      assetRoot.rotation.y = Math.sin(now * 0.00025) * 0.35;
      controls.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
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
    <main className="glade-artdb-shell" aria-label="Central Tiny Glade Art Database">
      <WorldNavPill currentPath="/art-db" />

      <section className="glade-artdb-sidebar" aria-label="Filterable asset catalog">
        <header className="glade-artdb-header">
          <h1>Central Tiny Glade Art Database</h1>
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
                <strong>Tiny Glade Craft:</strong> {selectedMeta.tinyGladeDetails.join(" · ")}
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
