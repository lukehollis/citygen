// Wardrobe stage: one small studio that draws the real in-game wearable gear (the same geometry and the
// same gouache material the player and the fighters wear) either on the character or alone.
// It serves three things with one set of meshes, so they can never drift apart:
//   1. the living figure in the equipment panel (what you wear is what you see),
//   2. the gear icons (baked from these meshes, see scripts/bake_roman_gear_icons.ts),
//   3. the close-up review sheets of the wardrobe art gate.
import * as THREE from "three";
import type {
  ArmorItemId,
  CharacterCombatLoadout,
  ChestArmorId,
  FootArmorId,
  GearItemId,
  HelmetId,
  LegArmorId,
  OffHandId,
  WeaponId,
} from "@/components/rome-hud/combatCatalog";
import {
  WARDROBE_CHEST_IDS,
  WARDROBE_FOOT_IDS,
  WARDROBE_GEAR_IDS,
  WARDROBE_HELMET_IDS,
  WARDROBE_LEG_IDS,
  WARDROBE_OFFHAND_IDS,
  WARDROBE_WEAPON_IDS,
} from "@/components/rome-hud/gearIconSheet";
import { buildGearCacheGeometry, type GearCacheKind } from "./armory/gearCaches";
import { buildItemGeometry, itemViewOf, type ItemEntry, type ItemSet } from "./items/itemKit";
import { RomanArmoryManager } from "./romanArmoryMeshes";
import {
  createRomanCharacterRigFactory,
  type CharacterAnimState,
  type RomanCharacterActor,
  type RomanCharacterRigFactory,
  type RomanRoleId,
} from "./romanCharacterRig";

export type WardrobeGearKind = "weapon" | "offhand" | "head" | "chest" | "legs" | "feet";

export {
  WARDROBE_CHEST_IDS,
  WARDROBE_FOOT_IDS,
  WARDROBE_GEAR_IDS,
  WARDROBE_HELMET_IDS,
  WARDROBE_LEG_IDS,
  WARDROBE_OFFHAND_IDS,
  WARDROBE_WEAPON_IDS,
};

export function wardrobeGearKind(id: GearItemId): WardrobeGearKind {
  if ((WARDROBE_WEAPON_IDS as readonly string[]).includes(id)) return "weapon";
  if ((WARDROBE_OFFHAND_IDS as readonly string[]).includes(id)) return "offhand";
  if ((WARDROBE_HELMET_IDS as readonly string[]).includes(id)) return "head";
  if ((WARDROBE_CHEST_IDS as readonly string[]).includes(id)) return "chest";
  if ((WARDROBE_LEG_IDS as readonly string[]).includes(id)) return "legs";
  return "feet";
}

export const EMPTY_LOADOUT: CharacterCombatLoadout = {
  mainHand: null,
  offHand: null,
  head: null,
  chest: null,
  legs: null,
  feet: null,
};

export function loadoutOfSingle(id: GearItemId): CharacterCombatLoadout {
  const kind = wardrobeGearKind(id);
  const l: CharacterCombatLoadout = { ...EMPTY_LOADOUT };
  if (kind === "weapon") l.mainHand = id as WeaponId;
  else if (kind === "offhand") l.offHand = id as OffHandId;
  else if (kind === "head") l.head = id as HelmetId;
  else if (kind === "chest") l.chest = id as ChestArmorId;
  else if (kind === "legs") l.legs = id as LegArmorId;
  else l.feet = id as FootArmorId;
  return l;
}

export interface WardrobeView {
  /** turn of the subject about the vertical, radians (0 = facing the camera) */
  yaw?: number;
  /** camera pitch above the horizon, radians */
  pitch?: number;
  /** 1 = subject fills the frame; smaller pulls back */
  zoom?: number;
}

export interface WardrobeDollView extends WardrobeView {
  /** frame only part of the figure: world-space y range in metres */
  focus?: [number, number];
  anim?: CharacterAnimState;
  time?: number;
  /** hide the body and show the gear alone, assembled as worn */
  gearOnly?: boolean;
  /** frame a fixed box [minX, minY, minZ, maxX, maxY, maxZ] so the figure does not jump as kit changes */
  frameBox?: readonly [number, number, number, number, number, number];
  /**
   * seconds since the last drawn pose: a live figure steps its crossfade mixer by this much, so a change of
   * `anim` blends. Unset, the pose settles on `anim` at once (icons, sheets).
   */
  dt?: number;
}

export type WardrobeCell =
  | ({ kind: "prop"; id: string; shadow?: boolean } & WardrobeView)
  | ({ kind: "cache"; cache: GearCacheKind; open?: boolean } & WardrobeView)
  | ({ kind: "item"; id: GearItemId } & WardrobeView)
  | ({ kind: "doll"; loadout: Partial<CharacterCombatLoadout> } & WardrobeDollView);

export interface WardrobeStageOptions {
  /** transparent background (icons, the panel figure); otherwise a warm studio backdrop */
  transparent?: boolean;
  pixelRatio?: number;
  role?: RomanRoleId;
  seed?: number;
  /** soft ground shadow under the figure */
  groundShadow?: boolean;
}

/** Per-piece presentation of an icon: how it is turned so its silhouette reads at 40 px. */
const ICON_VIEW: Partial<Record<WardrobeGearKind, WardrobeView>> = {
  weapon: { yaw: 0.0, pitch: 0.0, zoom: 1.0 },
  offhand: { yaw: -0.5, pitch: 0.12, zoom: 1.0 },
  head: { yaw: 0.62, pitch: 0.16, zoom: 1.0 },
  chest: { yaw: 0.5, pitch: 0.14, zoom: 1.0 },
  legs: { yaw: 0.5, pitch: 0.14, zoom: 1.0 },
  feet: { yaw: 0.72, pitch: 0.2, zoom: 1.0 },
};

const STUDIO_BACKDROP = new THREE.Color("#2b1d17");
const FIGURE_FILL = 1.15;
const FIGURE_SKY = "#aeb4c0";
const PROP_FILL = 1.15;
const PROP_SKY = "#aeb4c0";

const GRADE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;
/** The game's own filmic curve (`DioramaFinishShader` in postprocessing.ts), without its lens effects. */
const GRADE_FRAGMENT = /* glsl */ `
  uniform sampler2D tDiffuse;
  varying vec2 vUv;
  vec3 filmicTinyGlade(vec3 x) {
    x = max(vec3(0.0), x) * 1.06;
    const float a = 2.42;
    const float b = 0.035;
    const float c = 2.36;
    const float d = 0.58;
    const float e = 0.14;
    vec3 mapped = clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
    float luma = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
    mapped = mix(vec3(luma), mapped, 1.12);
    return pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
  }
  void main() {
    // the target holds colour times coverage: grade the colour, then put the coverage back
    vec4 t = texture2D(tDiffuse, vUv);
    float a = clamp(t.a, 0.0, 1.0);
    vec3 c = a > 0.001 ? t.rgb / a : vec3(0.0);
    gl_FragColor = vec4(filmicTinyGlade(c) * a, a);
  }
`;
const MISSING_MATERIAL = new THREE.MeshBasicMaterial({ color: "#5a5654" });
/** Polearms are drawn from here to the point: the whole shaft would leave a hair-line in a small slot. */
const ICON_FROM_Z: Partial<Record<GearItemId, number>> = { hasta: 0.2, pilum: 0.08, trident: 0.26 };

const _pv = new THREE.Vector3();
function partialBox(geo: THREE.BufferGeometry, mesh: THREE.Mesh, fromZ: number, out: THREE.Box3): void {
  const pos = geo.getAttribute("position");
  mesh.updateMatrixWorld(true);
  out.makeEmpty();
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) < fromZ) continue;
    _pv.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
    out.expandByPoint(_pv);
  }
}

const WEAPON_BASIS = new THREE.Matrix4();
const BASIS_X = new THREE.Vector3(1, 0, 0);
const BASIS_Y = new THREE.Vector3(0, 1, 0);
const BASIS_Z = new THREE.Vector3(0, 0, 1);
const BASIS_NEG_X = new THREE.Vector3(-1, 0, 0);
const BASIS_NEG_Z = new THREE.Vector3(0, 0, -1);

/**
 * The stage owns its own rig factory, so its lighting never touches the city's characters.
 * It is cheap: one figure, a few hundred kilobytes of geometry, drawn on demand.
 */
export class WardrobeStage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
  readonly rig: RomanCharacterRigFactory;
  readonly armory: RomanArmoryManager;
  readonly actor: RomanCharacterActor;

  private readonly turntable = new THREE.Group();
  private readonly itemPivot = new THREE.Group();
  private readonly itemHolder = new THREE.Group();
  private readonly key: THREE.DirectionalLight;
  private readonly fill: THREE.HemisphereLight;
  private readonly rim: THREE.DirectionalLight;
  private readonly ground: THREE.Mesh;
  private readonly transparent: boolean;
  private readonly box = new THREE.Box3();
  private readonly tmpBox = new THREE.Box3();
  private readonly tmpVec = new THREE.Vector3();
  private readonly sphere = new THREE.Sphere();
  private readonly size = new THREE.Vector3();
  private readonly centre = new THREE.Vector3();
  private readonly sunWorld = new THREE.Vector3();
  private bodyHidden = false;
  private currentLoadoutKey = "";
  private width = 1;
  private height = 1;
  private disposed = false;
  private readonly target: THREE.WebGLRenderTarget;
  private readonly gradeMaterial: THREE.ShaderMaterial;
  private readonly gradeScene = new THREE.Scene();
  private readonly gradeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, opts: WardrobeStageOptions = {}) {
    this.transparent = opts.transparent ?? true;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: this.transparent,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "low-power",
    });
    this.renderer.setPixelRatio(opts.pixelRatio ?? 1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // The stage draws into a linear target and is graded once on the way to the canvas, exactly as the
    // city's post pipeline grades the game. The gouache material mixes its soft-wrap light in after the
    // tone-mapping chunk, in linear numbers: drawn straight to a tone-mapped canvas that part of every
    // colour came out as its linear value (dark and over-saturated), which the game never shows.
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthBuffer: true });
    this.gradeMaterial = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: this.target.texture } },
      vertexShader: GRADE_VERTEX,
      fragmentShader: GRADE_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      toneMapped: false,
    });
    const gradeQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.gradeMaterial);
    gradeQuad.frustumCulled = false;
    this.gradeScene.add(gradeQuad);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setClearColor(STUDIO_BACKDROP, this.transparent ? 0 : 1);

    this.rig = createRomanCharacterRigFactory();
    // The city's contact-shade pass reads alpha 0.85 as "a character is here". On the stage alpha is
    // coverage, so the figure must be opaque.
    const mat = this.rig.characterMaterial;
    const baseCompile = mat.onBeforeCompile.bind(mat);
    const baseKey = mat.customProgramCacheKey.bind(mat);
    mat.onBeforeCompile = (shader, renderer) => {
      baseCompile(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace("gl_FragColor.a = 0.85;", "gl_FragColor.a = 1.0;");
    };
    mat.customProgramCacheKey = () => `${baseKey()}_stage`;

    this.armory = new RomanArmoryManager(mat);
    this.actor = this.rig.createActor(opts.role ?? "vilicus", opts.seed ?? 4242);
    this.actor.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });

    // A low warm sun from the front-left, a cool-grey sky fill, a faint warm kick from behind.
    this.key = new THREE.DirectionalLight("#ffe6c8", 2.3);
    this.key.position.set(-2.6, 4.2, 3.4);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.012;
    this.key.shadow.radius = 5;
    const sc = this.key.shadow.camera;
    sc.left = -1.6;
    sc.right = 1.6;
    sc.top = 2.2;
    sc.bottom = -0.6;
    sc.near = 0.5;
    sc.far = 14;
    this.fill = new THREE.HemisphereLight("#cdd3dc", "#84705c", FIGURE_FILL);
    this.rim = new THREE.DirectionalLight("#ffd9b0", 0.6);
    this.rim.position.set(2.8, 2.4, -3.2);
    this.scene.add(this.key, this.key.target, this.fill, this.rim);

    const u = this.rig.sharedUniforms;
    this.sunWorld.copy(this.key.position).normalize();
    u.uSunDir.value.copy(this.sunWorld);
    u.uSunColor.value.set("#ffe0bc");
    u.uSkyColor.value.set(FIGURE_SKY);
    u.uFogColor.value.set("#2b1d17");
    u.uSunIntensity.value = 3.0;

    const groundMat = new THREE.ShadowMaterial({ color: "#150b08", opacity: opts.groundShadow === false ? 0 : 0.42 });
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(2.4, 48), groundMat);
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);

    this.turntable.add(this.actor.root);
    this.scene.add(this.turntable);
    this.itemHolder.add(this.itemPivot);
    this.itemHolder.visible = false;
    this.scene.add(this.itemHolder);
  }

  setSize(width: number, height: number): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.renderer.setSize(this.width, this.height, false);
    const pr = this.renderer.getPixelRatio();
    this.target.setSize(Math.max(1, Math.round(this.width * pr)), Math.max(1, Math.round(this.height * pr)));
  }

  /** Aim the next draw at a rectangle of the linear target (CSS pixels, origin bottom-left). */
  private aim(x: number, y: number, w: number, h: number, scissor: boolean): void {
    const pr = this.renderer.getPixelRatio();
    this.target.viewport.set(x * pr, y * pr, w * pr, h * pr);
    this.target.scissor.set(x * pr, y * pr, w * pr, h * pr);
    this.target.scissorTest = scissor;
    this.renderer.setRenderTarget(this.target);
  }

  /** Grade the linear target onto the canvas. */
  private present(): void {
    this.target.scissorTest = false;
    this.renderer.setRenderTarget(null);
    this.renderer.setViewport(0, 0, this.width, this.height);
    this.renderer.setScissorTest(false);
    this.renderer.clear();
    this.renderer.render(this.gradeScene, this.gradeCamera);
  }

  // --- the figure ---------------------------------------------------------------------------------

  setLoadout(loadout: Partial<CharacterCombatLoadout>): void {
    const full: CharacterCombatLoadout = { ...EMPTY_LOADOUT, ...loadout };
    const key = JSON.stringify(full);
    if (key === this.currentLoadoutKey) return;
    this.currentLoadoutKey = key;
    this.armory.equipActor(this.actor, full);
    this.applyBodyVisibility();
  }

  private applyBodyVisibility(): void {
    const hidden = this.bodyHidden;
    this.actor.root.traverse((o) => {
      if (!(o as THREE.Mesh).isMesh) return;
      const isGear = o.name.startsWith("Equip");
      o.castShadow = true;
      o.receiveShadow = true;
      if (!isGear) {
        // keep the pivots animating; only stop the body meshes drawing
        (o as THREE.Mesh).layers.set(hidden ? 1 : 0);
      } else {
        (o as THREE.Mesh).layers.set(0);
      }
    });
  }

  private pose(anim: CharacterAnimState, time: number, dt?: number): void {
    // two steps so the crossfade mixer settles on the asked state, or one live step of `dt`
    const steps = dt === undefined ? 2 : 1;
    for (let i = 0; i < steps; i++) {
      this.actor.applyPose(dt ?? (i === 0 ? 0 : 0.25), {
        anim,
        time,
        moveSpeed: 0,
        lookYaw: 0,
        lookPitch: 0,
        phase: 0,
        attackProgress: 0,
        shieldRaised: false,
      });
    }
    this.actor.root.updateMatrixWorld(true);
  }

  /** Bounds of what is drawn of the figure (gear only when the body is hidden). */
  private figureBounds(gearOnly: boolean, out: THREE.Box3): THREE.Box3 {
    out.makeEmpty();
    this.actor.root.updateMatrixWorld(true);
    this.actor.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible) return;
      let p: THREE.Object3D | null = m.parent;
      while (p) {
        if (!p.visible) return;
        p = p.parent;
      }
      if (gearOnly && !m.name.startsWith("Equip")) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      this.tmpBox.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld);
      out.union(this.tmpBox);
    });
    return out;
  }

  private frame(box: THREE.Box3, view: WardrobeView, aspect: number, pad = 1.12): void {
    box.getBoundingSphere(this.sphere);
    box.getSize(this.size);
    box.getCenter(this.centre);
    const pitch = view.pitch ?? 0.1;
    const zoom = view.zoom ?? 1;
    const vFov = (this.camera.fov * Math.PI) / 180;
    const tanV = Math.tan(vFov / 2);
    const tanH = tanV * aspect;
    // fit the box as seen: its eight corners in the camera's right / up / forward axes
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    let dist = 0.05;
    for (let k = 0; k < 8; k++) {
      const x = (k & 1 ? this.box.max.x : this.box.min.x) - this.centre.x;
      const y = (k & 2 ? this.box.max.y : this.box.min.y) - this.centre.y;
      const z = (k & 4 ? this.box.max.z : this.box.min.z) - this.centre.z;
      const up = y * cp - z * sp;
      const toward = y * sp + z * cp;
      dist = Math.max(dist, toward + (Math.abs(up) * pad) / tanV, toward + (Math.abs(x) * pad) / tanH);
    }
    dist /= zoom;
    this.camera.aspect = aspect;
    this.camera.near = Math.max(0.02, dist - this.sphere.radius * 3);
    this.camera.far = dist + this.sphere.radius * 6 + 8;
    this.camera.position.set(
      this.centre.x,
      this.centre.y + Math.sin(pitch) * dist,
      this.centre.z + Math.cos(pitch) * dist
    );
    this.camera.lookAt(this.centre);
    this.camera.updateProjectionMatrix();
  }

  private prepareDoll(view: WardrobeDollView, aspect: number): void {
    this.itemHolder.visible = false;
    this.turntable.visible = true;
    this.ground.visible = !view.gearOnly;
    if (this.bodyHidden !== Boolean(view.gearOnly)) {
      this.bodyHidden = Boolean(view.gearOnly);
      this.applyBodyVisibility();
    }
    this.camera.layers.set(0);
    this.turntable.rotation.y = view.yaw ?? 0;
    this.pose(view.anim ?? "idle", view.time ?? 0.6, view.dt);
    this.turntable.updateMatrixWorld(true);
    this.figureBounds(Boolean(view.gearOnly), this.box);
    if (this.box.isEmpty()) this.box.set(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 1.5, 0.3));
    if (view.frameBox) {
      this.box.min.set(view.frameBox[0], view.frameBox[1], view.frameBox[2]);
      this.box.max.set(view.frameBox[3], view.frameBox[4], view.frameBox[5]);
    }
    if (view.focus) {
      this.box.min.y = view.focus[0];
      this.box.max.y = view.focus[1];
    }
    this.frame(this.box, view, aspect, view.gearOnly ? 1.04 : 1.06);
  }

  // --- a piece alone ------------------------------------------------------------------------------

  /**
   * Hand-held pieces are drawn from their own geometry, turned so the blade or the shield face reads.
   * Body armour is drawn as worn (helmet with crest, cuirass with its shoulders, greaves as a pair)
   * with the body hidden, so the icon is the assembled piece and not a pile of parts.
   */
  private prepareItem(id: GearItemId, view: WardrobeView, aspect: number): void {
    const kind = wardrobeGearKind(id);
    const v = { ...ICON_VIEW[kind], ...stripUndefined(view) };
    if (kind === "weapon" || kind === "offhand") {
      this.turntable.visible = false;
      this.itemHolder.visible = true;
      this.ground.visible = false;
      this.camera.layers.set(0);
      this.itemPivot.clear();
      const geo =
        kind === "weapon" ? this.armory.getWeaponGeometry(id as WeaponId) : this.armory.getOffHandGeometry(id as OffHandId);
      const mesh = new THREE.Mesh(geo, this.rig.characterMaterial);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const c = geo.boundingBox!.getCenter(new THREE.Vector3());
      mesh.position.copy(c).multiplyScalar(-1);
      this.itemPivot.add(mesh);
      this.itemPivot.rotation.set(0, 0, 0);
      if (kind === "weapon") {
        // hand space: blade along +Z, edges ±Y, flats ±X. Stand it up with a flat to the camera, then lean
        // it like a piece laid on a table. The bow's limbs run along Y, its belly toward -Z.
        if (id === "arcus") WEAPON_BASIS.makeBasis(BASIS_Z, BASIS_Y, BASIS_NEG_X);
        else if (id === "trident") WEAPON_BASIS.makeBasis(BASIS_X, BASIS_NEG_Z, BASIS_Y);
        else WEAPON_BASIS.makeBasis(BASIS_Z, BASIS_X, BASIS_Y);
        this.itemPivot.quaternion.setFromRotationMatrix(WEAPON_BASIS);
        this.itemHolder.rotation.set(0, v.yaw ?? 0, id === "arcus" ? -0.3 : -Math.PI * 0.25, "ZYX");
      } else {
        // shields: +Z is the tall axis, +X the painted face
        this.itemPivot.rotation.set(-Math.PI / 2, -Math.PI / 2, 0, "YXZ");
        this.itemHolder.rotation.set(0, v.yaw ?? 0, 0);
      }
      if (id === "retiarius_net") {
        // the net hangs from the fist down the arm's line
        this.itemPivot.rotation.set(0, 0, 0);
        this.itemHolder.rotation.set(0, 0.5, 0.12, "ZYX");
      }
      this.itemHolder.updateMatrixWorld(true);
      const from = ICON_FROM_Z[id];
      if (from !== undefined) partialBox(geo, mesh, from, this.box);
      else this.box.setFromObject(this.itemHolder);
      this.frame(this.box, { ...v, yaw: 0 }, aspect, 1.03);
      return;
    }
    this.setLoadout(loadoutOfSingle(id));
    this.prepareDoll({ ...v, gearOnly: true, anim: "idle", time: 0.6 }, aspect);
  }

  // --- inventory items ------------------------------------------------------------------------------

  private readonly itemEntries = new Map<string, ItemEntry>();
  private readonly itemGeos = new Map<string, THREE.BufferGeometry>();
  private missingGeo: THREE.BufferGeometry | null = null;

  /** Make a set of inventory items drawable (a category module's `ITEMS`). Later sets replace earlier ids. */
  registerItems(set: ItemSet): void {
    for (const [id, entry] of Object.entries(set)) {
      this.itemEntries.set(id, entry);
      this.itemGeos.get(id)?.dispose();
      this.itemGeos.delete(id);
    }
  }

  hasItem(id: string): boolean {
    return this.itemEntries.has(id);
  }

  itemGeometry(id: string): THREE.BufferGeometry | null {
    const entry = this.itemEntries.get(id);
    if (!entry) return null;
    let geo = this.itemGeos.get(id);
    if (!geo) {
      geo = buildItemGeometry(id, entry);
      this.itemGeos.set(id, geo);
    }
    return geo;
  }

  /** Fingerprint of the given items' geometry, for the icon atlas's freshness check. */
  itemSignature(ids: readonly string[]): string {
    let h = 2166136261;
    for (const id of ids) {
      const geo = this.itemGeometry(id);
      if (!geo) continue;
      const pos = geo.getAttribute("position");
      const tint = geo.getAttribute("aBaseColor");
      h = Math.imul(h ^ pos.count, 16777619);
      const step = Math.max(1, Math.floor(pos.count / 256));
      for (let i = 0; i < pos.count; i += step) {
        h = Math.imul(h ^ Math.round(pos.getX(i) * 1e5), 16777619);
        h = Math.imul(h ^ Math.round(pos.getY(i) * 1e5), 16777619);
        h = Math.imul(h ^ Math.round(pos.getZ(i) * 1e5), 16777619);
        h = Math.imul(h ^ Math.round(tint.getX(i) * 255), 16777619);
      }
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }

  /**
   * An inventory item on the table, seen as a still life: from a little above, turned to its best side.
   * An id with no builder draws a plain grey slab, so a gap in a sheet can never pass for an item.
   */
  private prepareProp(id: string, shadow: boolean, view: WardrobeView, aspect: number): void {
    this.turntable.visible = false;
    this.itemHolder.visible = true;
    this.ground.visible = shadow;
    this.camera.layers.set(0);
    this.itemPivot.clear();
    this.itemPivot.rotation.set(0, 0, 0);
    const entry = this.itemEntries.get(id);
    const own = entry ? itemViewOf(entry) : {};
    const v = { yaw: 0.55, pitch: 0.42, zoom: 1, ...stripUndefined(own), ...stripUndefined(view) };
    let geo = this.itemGeometry(id);
    if (!geo) {
      this.missingGeo ??= new THREE.BoxGeometry(0.3, 0.02, 0.3).translate(0, 0.01, 0);
      geo = this.missingGeo;
    }
    const mesh = new THREE.Mesh(geo, entry ? this.rig.characterMaterial : MISSING_MATERIAL);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.itemPivot.add(mesh);
    this.itemHolder.rotation.set(0, v.yaw, 0);
    this.itemHolder.updateMatrixWorld(true);
    this.box.setFromObject(this.itemHolder);
    this.frameTight(mesh, { pitch: v.pitch, zoom: v.zoom }, aspect, shadow ? 1.16 : 1.07);
  }

  /**
   * Frame a mesh by what is seen of it, not by its box: every vertex is fitted to the cell and the view
   * is centred on the picture the item makes, so a round pot or a leaning blade fills its icon the way a
   * worn piece does. `this.box` must already hold the mesh's world box.
   */
  private frameTight(mesh: THREE.Mesh, view: WardrobeView, aspect: number, pad: number): void {
    this.box.getBoundingSphere(this.sphere);
    this.box.getCenter(this.centre);
    const pitch = view.pitch ?? 0.1;
    const zoom = view.zoom ?? 1;
    const tanV = Math.tan((this.camera.fov * Math.PI) / 360);
    const tanH = tanV * aspect;
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const pos = mesh.geometry.getAttribute("position");
    const step = Math.max(1, Math.ceil(pos.count / 8000));
    const n = Math.ceil(pos.count / step);
    const pts = new Float32Array(n * 3);
    const p = this.tmpVec;
    for (let i = 0, k = 0; i < pos.count; i += step, k += 3) {
      p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).sub(this.centre);
      pts[k] = p.x; // right
      pts[k + 1] = p.y * cp - p.z * sp; // up
      pts[k + 2] = p.y * sp + p.z * cp; // toward the camera
    }
    let ox = 0;
    let oy = 0;
    let dist = 0.05;
    for (let pass = 0; pass < 4; pass++) {
      dist = 0.05;
      for (let k = 0; k < pts.length; k += 3) {
        dist = Math.max(dist, pts[k + 2] + (Math.abs(pts[k + 1] - oy) * pad) / tanV, pts[k + 2] + (Math.abs(pts[k] - ox) * pad) / tanH);
      }
      let u0 = Infinity;
      let u1 = -Infinity;
      let v0 = Infinity;
      let v1 = -Infinity;
      for (let k = 0; k < pts.length; k += 3) {
        const d = dist - pts[k + 2];
        const u = (pts[k] - ox) / (d * tanH);
        const w = (pts[k + 1] - oy) / (d * tanV);
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
        if (w < v0) v0 = w;
        if (w > v1) v1 = w;
      }
      ox += (u0 + u1) * 0.5 * dist * tanH;
      oy += (v0 + v1) * 0.5 * dist * tanV;
    }
    dist /= zoom;
    this.centre.set(this.centre.x + ox, this.centre.y + oy * cp, this.centre.z - oy * sp);
    this.camera.aspect = aspect;
    this.camera.near = Math.max(0.02, dist - this.sphere.radius * 3);
    this.camera.far = dist + this.sphere.radius * 6 + 8;
    this.camera.position.set(this.centre.x, this.centre.y + sp * dist, this.centre.z + cp * dist);
    this.camera.lookAt(this.centre);
    this.camera.updateProjectionMatrix();
  }

  /** A gear cache (strongbox, rack, crate, altar) standing on the ground. */
  private prepareCache(kind: GearCacheKind, open: boolean, view: WardrobeView, aspect: number): void {
    this.turntable.visible = false;
    this.itemHolder.visible = true;
    this.ground.visible = true;
    this.camera.layers.set(0);
    this.itemPivot.clear();
    this.itemPivot.rotation.set(0, 0, 0);
    this.itemHolder.rotation.set(0, view.yaw ?? 0.6, 0);
    const geo = buildGearCacheGeometry(kind);
    const body = new THREE.Mesh(geo.body, this.rig.characterMaterial);
    body.castShadow = true;
    body.receiveShadow = true;
    this.itemPivot.add(body);
    if (geo.lid) {
      const lid = new THREE.Mesh(geo.lid, this.rig.characterMaterial);
      lid.castShadow = true;
      lid.receiveShadow = true;
      if (open) {
        lid.position.set(0, 0.72, -0.24);
        lid.rotation.x = -1.15;
      } else lid.position.set(0, 0.6, 0);
      this.itemPivot.add(lid);
    }
    this.itemHolder.updateMatrixWorld(true);
    this.box.setFromObject(this.itemHolder);
    this.frame(this.box, { pitch: 0.32, ...stripUndefined(view), yaw: 0 }, aspect, 1.1);
  }

  // --- drawing ------------------------------------------------------------------------------------

  renderDoll(loadout: Partial<CharacterCombatLoadout>, view: WardrobeDollView = {}): void {
    this.setLoadout(loadout);
    this.prepareDoll(view, this.width / this.height);
    this.light(false);
    this.aim(0, 0, this.width, this.height, false);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.present();
  }

  renderItem(id: GearItemId, view: WardrobeView = {}): void {
    this.prepareItem(id, view, this.width / this.height);
    this.light(false);
    this.aim(0, 0, this.width, this.height, false);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.present();
  }

  /** A grid of cells in one frame: the review sheets and the icon sheet are both drawn this way. */
  renderSheet(cells: readonly WardrobeCell[], cols: number, cellW: number, cellH: number): { width: number; height: number } {
    const rows = Math.ceil(cells.length / cols);
    this.setSize(cols * cellW, rows * cellH);
    this.aim(0, 0, this.width, this.height, false);
    this.renderer.clear();
    cells.forEach((cell, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = col * cellW;
      const y = (rows - 1 - row) * cellH;
      this.aim(x, y, cellW, cellH, true);
      this.light(cell.kind === "prop");
      if (cell.kind === "item") this.prepareItem(cell.id, cell, cellW / cellH);
      else if (cell.kind === "cache") this.prepareCache(cell.cache, Boolean(cell.open), cell, cellW / cellH);
      else if (cell.kind === "prop") this.prepareProp(cell.id, cell.shadow !== false, cell, cellW / cellH);
      else {
        this.setLoadout(cell.loadout);
        this.prepareDoll(cell, cellW / cellH);
      }
      this.renderer.render(this.scene, this.camera);
    });
    this.light(false);
    this.present();
    return { width: cols * cellW, height: rows * cellH };
  }

  /**
   * A still life is seen from above, so more of it faces away from the sun than of a standing figure:
   * items get a little more sky than gear, or a shelf of clay and timber reads as brown on a dark panel.
   */
  private light(prop: boolean): void {
    this.fill.intensity = prop ? PROP_FILL : FIGURE_FILL;
    this.rig.sharedUniforms.uSkyColor.value.set(prop ? PROP_SKY : FIGURE_SKY);
  }

  /**
   * A fingerprint of every wearable piece's geometry. The icon bake stores it; the wardrobe gate compares
   * it, so icons that no longer match the meshes fail the gate instead of shipping stale.
   */
  geometrySignature(): string {
    let h = 2166136261;
    const eat = (geo: THREE.BufferGeometry | null): void => {
      if (!geo) return;
      const pos = geo.getAttribute("position");
      h = Math.imul(h ^ pos.count, 16777619);
      const step = Math.max(1, Math.floor(pos.count / 512));
      for (let i = 0; i < pos.count; i += step) {
        h = Math.imul(h ^ Math.round(pos.getX(i) * 1e5), 16777619);
        h = Math.imul(h ^ Math.round(pos.getY(i) * 1e5), 16777619);
        h = Math.imul(h ^ Math.round(pos.getZ(i) * 1e5), 16777619);
      }
    };
    for (const id of WARDROBE_WEAPON_IDS) eat(this.armory.getWeaponGeometry(id));
    for (const id of WARDROBE_OFFHAND_IDS) eat(this.armory.getOffHandGeometry(id));
    for (const id of WARDROBE_HELMET_IDS) eat(this.armory.getHelmetGeometry(id));
    for (const id of WARDROBE_CHEST_IDS) {
      const c = this.armory.getChestGeometry(id);
      eat(c.torso);
      eat(c.shoulderL);
      eat(c.shoulderR);
    }
    for (const id of WARDROBE_LEG_IDS) {
      const l = this.armory.getLegGeometry(id);
      for (const geo of [l.pelvis, l.thighL, l.thighR, l.skirtFront, l.skirtBack]) eat(geo);
    }
    for (const id of WARDROBE_FOOT_IDS) {
      const f = this.armory.getFootGeometry(id);
      eat(f.shinL);
      eat(f.bootL);
    }
    return (h >>> 0).toString(16).padStart(8, "0");
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.armory.dispose();
    for (const geo of this.itemGeos.values()) geo.dispose();
    this.itemGeos.clear();
    this.missingGeo?.dispose();
    this.rig.dispose();
    this.ground.geometry.dispose();
    (this.ground.material as THREE.Material).dispose();
    this.target.dispose();
    this.gradeMaterial.dispose();
    this.renderer.dispose();
  }
}

function stripUndefined<T extends object>(o: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k of Object.keys(o) as (keyof T)[]) if (o[k] !== undefined) out[k] = o[k];
  return out;
}

export type { ArmorItemId };
