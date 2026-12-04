// The Roman armoury: every wearable piece (weapon, shield, helmet, cuirass, belt, greave) and what flies
// (arrow, pilum, net), each built once and shared by every wearer, drawn with the characters' own gouache
// material. The pieces themselves are sculpted in `./armory/*`; this file mounts them on a figure's bones.
import * as THREE from "three";
import type {
  ArmorItemId,
  CharacterCombatLoadout,
  ChestArmorId,
  FootArmorId,
  HelmetId,
  LegArmorId,
  OffHandId,
  WeaponId,
} from "@/components/rome-hud/combatCatalog";
import { buildChestArmorGeometries, type ChestArmorGeos } from "./armory/cuirasses";
import { buildFootArmorGeometries, type FootArmorGeos } from "./armory/footArmor";
import { buildHelmetGeometry } from "./armory/helmets";
import { buildLegArmorGeometries, type LegArmorGeos } from "./armory/legArmor";
import { buildProjectileGeometry, type ProjectileVisualKind } from "./armory/projectiles";
import { buildOffHandGeometry } from "./armory/shields";
import { buildWeaponGeometry } from "./armory/weapons";
import type { RomanCarryMain, RomanCarryOff, RomanCharacterActor } from "./romanCharacterRig";

export type { ProjectileVisualKind };

// ============================================================================
// ARMOURY MANAGER: one shared geometry per piece, mounted on a wearer's bones
// ============================================================================

interface ActorArmorySlots {
  loadoutKey: string;
  meshes: THREE.Mesh[];
}

/** How each weapon is carried in peace: the rig shapes the arm to suit (see `setWornGear`). */
export function carryOfWeapon(id: WeaponId | null): RomanCarryMain {
  if (!id) return null;
  if (id === "hasta" || id === "pilum" || id === "trident") return "pole";
  if (id === "arcus") return "bow";
  if (id === "dolabra") return "tool";
  return "blade";
}

export function carryOfOffHand(id: OffHandId | null): RomanCarryOff {
  if (!id) return null;
  if (id === "retiarius_net") return "net";
  if (id === "parma_gladiator") return "buckler";
  return "shield";
}

export class RomanArmoryManager {
  private readonly weaponGeos = new Map<WeaponId, THREE.BufferGeometry>();
  private readonly offHandGeos = new Map<OffHandId, THREE.BufferGeometry>();
  private readonly helmetGeos = new Map<HelmetId, THREE.BufferGeometry>();
  private readonly chestGeos = new Map<ChestArmorId, ChestArmorGeos>();
  private readonly legGeos = new Map<LegArmorId, LegArmorGeos>();
  private readonly footGeos = new Map<FootArmorId, FootArmorGeos>();
  private readonly projGeos = new Map<ProjectileVisualKind, THREE.BufferGeometry>();
  private readonly actorSlots = new WeakMap<RomanCharacterActor, ActorArmorySlots>();

  constructor(readonly material: THREE.MeshStandardMaterial) {}

  getWeaponGeometry(id: WeaponId): THREE.BufferGeometry {
    let geo = this.weaponGeos.get(id);
    if (!geo) {
      geo = buildWeaponGeometry(id);
      this.weaponGeos.set(id, geo);
    }
    return geo;
  }

  getOffHandGeometry(id: OffHandId): THREE.BufferGeometry {
    let geo = this.offHandGeos.get(id);
    if (!geo) {
      geo = buildOffHandGeometry(id);
      this.offHandGeos.set(id, geo);
    }
    return geo;
  }

  getHelmetGeometry(id: HelmetId): THREE.BufferGeometry {
    let geo = this.helmetGeos.get(id);
    if (!geo) {
      geo = buildHelmetGeometry(id);
      this.helmetGeos.set(id, geo);
    }
    return geo;
  }

  getChestGeometry(id: ChestArmorId): ChestArmorGeos {
    let geos = this.chestGeos.get(id);
    if (!geos) {
      geos = buildChestArmorGeometries(id);
      this.chestGeos.set(id, geos);
    }
    return geos;
  }

  getLegGeometry(id: LegArmorId): LegArmorGeos {
    let geos = this.legGeos.get(id);
    if (!geos) {
      geos = buildLegArmorGeometries(id);
      this.legGeos.set(id, geos);
    }
    return geos;
  }

  getFootGeometry(id: FootArmorId): FootArmorGeos {
    let geos = this.footGeos.get(id);
    if (!geos) {
      geos = buildFootArmorGeometries(id);
      this.footGeos.set(id, geos);
    }
    return geos;
  }

  createProjectileMesh(kind: ProjectileVisualKind): THREE.Mesh {
    let geo = this.projGeos.get(kind);
    if (!geo) {
      geo = buildProjectileGeometry(kind);
      this.projGeos.set(kind, geo);
    }
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.name = `RomanProjectile_${kind}`;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    return mesh;
  }

  /**
   * Attaches the full 3D Roman weapons, off-hand shield/net, and 4-slot armor directly
   * onto an R15 RomanCharacterActor's skeletal pivots. No-op when loadout hasn't changed.
   */
  equipActor(actor: RomanCharacterActor, loadout: CharacterCombatLoadout): void {
    const key = [
      loadout.mainHand ?? "",
      loadout.offHand ?? "",
      loadout.head ?? "",
      loadout.chest ?? "",
      loadout.legs ?? "",
      loadout.feet ?? "",
    ].join("|");

    const prev = this.actorSlots.get(actor);
    if (prev && prev.loadoutKey === key) return;

    // Remove previous mounted armory meshes (shared cached geometries remain alive!)
    if (prev) {
      for (const m of prev.meshes) {
        m.parent?.remove(m);
      }
    }

    const meshes: THREE.Mesh[] = [];
    const mount = (parent: THREE.Group, geo: THREE.BufferGeometry, name: string) => {
      const m = new THREE.Mesh(geo, this.material);
      m.name = name;
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      meshes.push(m);
    };

    if (loadout.mainHand) {
      mount(actor.bones.handR, this.getWeaponGeometry(loadout.mainHand), `EquipMain_${loadout.mainHand}`);
    }
    if (loadout.offHand) {
      mount(actor.bones.handL, this.getOffHandGeometry(loadout.offHand), `EquipOff_${loadout.offHand}`);
    }
    if (loadout.head) {
      mount(actor.bones.neck, this.getHelmetGeometry(loadout.head), `EquipHead_${loadout.head}`);
    }
    if (loadout.chest) {
      const c = this.getChestGeometry(loadout.chest);
      mount(actor.bones.chest, c.torso, `EquipChest_${loadout.chest}`);
      mount(actor.bones.shoulderL, c.shoulderL, `EquipPauldronL_${loadout.chest}`);
      mount(actor.bones.shoulderR, c.shoulderR, `EquipPauldronR_${loadout.chest}`);
    }
    if (loadout.legs) {
      const l = this.getLegGeometry(loadout.legs);
      if (l.pelvis) mount(actor.bones.pelvis, l.pelvis, `EquipBelt_${loadout.legs}`);
      if (l.thighL) mount(actor.bones.hipL, l.thighL, `EquipThighL_${loadout.legs}`);
      if (l.thighR) mount(actor.bones.hipR, l.thighR, `EquipThighR_${loadout.legs}`);
      // aprons and strips hang from the tunic skirt's panels so they swing clear of the thighs
      if (l.skirtFront) mount(actor.bones.skirtFront, l.skirtFront, `EquipApronFront_${loadout.legs}`);
      if (l.skirtBack) mount(actor.bones.skirtBack, l.skirtBack, `EquipApronBack_${loadout.legs}`);
    }
    if (loadout.feet) {
      const f = this.getFootGeometry(loadout.feet);
      mount(actor.bones.kneeL, f.shinL, `EquipShinL_${loadout.feet}`);
      mount(actor.bones.kneeR, f.shinR, `EquipShinR_${loadout.feet}`);
      mount(actor.bones.ankleL, f.bootL, `EquipBootL_${loadout.feet}`);
      mount(actor.bones.ankleR, f.bootR, `EquipBootR_${loadout.feet}`);
    }

    actor.setCombatEquipFlags(Boolean(loadout.mainHand), Boolean(loadout.offHand));
    actor.setWornGear({
      helmet: Boolean(loadout.head),
      cuirass: Boolean(loadout.chest),
      belt: Boolean(loadout.legs),
      boots: Boolean(loadout.feet),
      carryMain: carryOfWeapon(loadout.mainHand),
      carryOff: carryOfOffHand(loadout.offHand),
    });
    this.actorSlots.set(actor, { loadoutKey: key, meshes });
  }

  /** Build a lightweight first-person camera-mounted weapon & shield viewmodel rig (Minecraft-style!). */
  createFirstPersonViewmodel(): FirstPersonCombatViewmodel {
    return new FirstPersonCombatViewmodel(this, this.material);
  }

  /** Audit helper verifying every weapon, shield, and armor mesh has finite vertices and valid bounds. */
  auditAllGeometries(): {
    weapons: number;
    offHands: number;
    armors: number;
    nanCount: number;
    totalTriangles: number;
  } {
    const checkGeo = (geo: THREE.BufferGeometry) => {
      const pos = geo.getAttribute("position");
      let nans = 0;
      for (let i = 0; i < pos.count; i++) {
        if (
          !Number.isFinite(pos.getX(i)) ||
          !Number.isFinite(pos.getY(i)) ||
          !Number.isFinite(pos.getZ(i))
        ) {
          nans++;
        }
      }
      const tris = Math.floor((geo.index ? geo.index.count : pos.count) / 3);
      return { nans, tris };
    };

    const weaponIds: WeaponId[] = [
      "gladius_pompeii",
      "gladius_hispaniensis",
      "spatha",
      "pugio",
      "hasta",
      "pilum",
      "trident",
      "sica",
      "dolabra",
      "arcus",
      "rudis",
    ];
    const offIds: OffHandId[] = [
      "scutum_imperial",
      "scutum_praetorian",
      "parma_gladiator",
      "retiarius_net",
    ];
    const helmIds: HelmetId[] = [
      "galea_montefortino",
      "galea_imperialis",
      "galea_centurionis",
      "cassis_murmillo",
      "cassis_thraex",
    ];
    const chestIds: ChestArmorId[] = [
      "subarmalis",
      "lorica_hamata",
      "lorica_segmentata",
      "lorica_squamata",
      "lorica_musculata",
    ];
    const legIds: LegArmorId[] = [
      "balteus_gladiator",
      "cingulum_militare",
      "ocreae_cuisses",
      "pteryges_imperator",
    ];
    const footIds: FootArmorId[] = [
      "caligae",
      "fasciae_perones",
      "ocreae_ferreae",
      "ocreae_aureae",
    ];

    let nanCount = 0;
    let totalTriangles = 0;
    const tally = (g: THREE.BufferGeometry) => {
      const r = checkGeo(g);
      nanCount += r.nans;
      totalTriangles += r.tris;
    };

    for (const id of weaponIds) tally(this.getWeaponGeometry(id));
    for (const id of offIds) tally(this.getOffHandGeometry(id));
    for (const id of helmIds) tally(this.getHelmetGeometry(id));
    for (const id of chestIds) {
      const c = this.getChestGeometry(id);
      tally(c.torso);
      tally(c.shoulderL);
      tally(c.shoulderR);
    }
    for (const id of legIds) {
      const l = this.getLegGeometry(id);
      for (const geo of [l.pelvis, l.thighL, l.thighR, l.skirtFront, l.skirtBack]) if (geo) tally(geo);
    }
    for (const id of footIds) {
      const f = this.getFootGeometry(id);
      tally(f.shinL);
      tally(f.shinR);
      tally(f.bootL);
      tally(f.bootR);
    }
    const projKinds: ProjectileVisualKind[] = ["arrow", "pilum", "net"];
    for (const pk of projKinds) {
      const m = this.createProjectileMesh(pk);
      tally(m.geometry);
    }

    return {
      weapons: weaponIds.length,
      offHands: offIds.length,
      armors: helmIds.length + chestIds.length + legIds.length + footIds.length,
      nanCount,
      totalTriangles,
    };
  }

  dispose(): void {
    for (const g of this.weaponGeos.values()) g.dispose();
    for (const g of this.offHandGeos.values()) g.dispose();
    for (const g of this.helmetGeos.values()) g.dispose();
    for (const c of this.chestGeos.values()) {
      c.torso.dispose();
      c.shoulderL.dispose();
      c.shoulderR.dispose();
    }
    for (const l of this.legGeos.values()) {
      for (const geo of [l.pelvis, l.thighL, l.thighR, l.skirtFront, l.skirtBack]) geo?.dispose();
    }
    for (const f of this.footGeos.values()) {
      f.shinL.dispose();
      f.shinR.dispose();
      f.bootL.dispose();
      f.bootR.dispose();
    }
    for (const g of this.projGeos.values()) g.dispose();
    this.weaponGeos.clear();
    this.offHandGeos.clear();
    this.helmetGeos.clear();
    this.chestGeos.clear();
    this.legGeos.clear();
    this.footGeos.clear();
    this.projGeos.clear();
  }
}

export class FirstPersonCombatViewmodel {
  readonly group = new THREE.Group();
  private readonly rightHand = new THREE.Group();
  private readonly leftHand = new THREE.Group();
  private rightMesh: THREE.Mesh | null = null;
  private leftMesh: THREE.Mesh | null = null;
  private curWeapon: WeaponId | null = null;
  private curOffHand: OffHandId | null = null;

  constructor(
    private readonly armory: RomanArmoryManager,
    private readonly material: THREE.MeshStandardMaterial
  ) {
    this.group.name = "FirstPersonCombatViewmodel";
    this.group.visible = false;
    this.rightHand.rotation.order = "YXZ";
    this.leftHand.rotation.order = "YXZ";
    this.group.add(this.rightHand);
    this.group.add(this.leftHand);
  }

  syncEquipment(weapon: WeaponId | null, offHand: OffHandId | null): void {
    if (weapon !== this.curWeapon) {
      this.curWeapon = weapon;
      if (this.rightMesh) {
        this.rightHand.remove(this.rightMesh);
        this.rightMesh = null;
      }
      if (weapon) {
        this.rightMesh = new THREE.Mesh(this.armory.getWeaponGeometry(weapon), this.material);
        this.rightMesh.castShadow = false;
        this.rightMesh.receiveShadow = false;
        this.rightHand.add(this.rightMesh);
      }
    }
    if (offHand !== this.curOffHand) {
      this.curOffHand = offHand;
      if (this.leftMesh) {
        this.leftHand.remove(this.leftMesh);
        this.leftMesh = null;
      }
      if (offHand) {
        this.leftMesh = new THREE.Mesh(this.armory.getOffHandGeometry(offHand), this.material);
        this.leftMesh.castShadow = false;
        this.leftMesh.receiveShadow = false;
        this.leftHand.add(this.leftMesh);
      }
    }
  }

  update(opts: {
    camera: THREE.PerspectiveCamera;
    visible: boolean;
    time: number;
    moving: boolean;
    attackProgress: number;
    attacking: boolean;
    blocking: boolean;
    bowDraw: number;
  }): void {
    this.group.visible = opts.visible && (this.rightMesh !== null || this.leftMesh !== null);
    if (!this.group.visible) return;

    this.group.position.copy(opts.camera.position);
    this.group.quaternion.copy(opts.camera.quaternion);

    const bob = opts.moving ? Math.sin(opts.time * 8.5) * 0.015 : Math.sin(opts.time * 2.1) * 0.004;
    const swing = opts.attacking ? Math.sin(opts.attackProgress * Math.PI) : 0;

    // Right hand weapon in lower-right foreground (-Z is camera forward, +Y is up; Euler YXZ!)
    const isPolearm =
      this.curWeapon === "hasta" || this.curWeapon === "pilum" || this.curWeapon === "trident";
    const isBow = this.curWeapon === "arcus";
    const weaponScale = isPolearm ? 0.56 : isBow ? 0.72 : 0.84;
    this.rightHand.scale.setScalar(weaponScale);

    if (isBow) {
      // Composite Arcus held upright on right side, drawing smoothly back toward cheek
      this.rightHand.position.set(
        0.24 - opts.bowDraw * 0.09,
        -0.15 + bob + opts.bowDraw * 0.04,
        -0.58 + opts.bowDraw * 0.07
      );
      this.rightHand.rotation.set(0.06, Math.PI + 0.06, -0.16);
    } else {
      // Iconic Minecraft/Skyrim diagonal-up forward blade poise -> sweeping forward-left chop!
      this.rightHand.position.set(
        0.34 - swing * 0.28,
        -0.33 + bob - swing * 0.1,
        -0.54 - swing * 0.16
      );
      this.rightHand.rotation.set(
        -0.84 + swing * 1.18,
        Math.PI + 0.24 + swing * 0.52,
        -0.2 + swing * 0.36
      );
    }

    // Left hand shield/net: local +Z is tall axis -> rx = -PI/2 stands shield UPRIGHT along +Y!
    // Then ry rotates outer painted face (+X) forward toward camera -Z when blocking!
    const blockLerp = opts.blocking ? 1 : 0;
    const isLargeScutum =
      this.curOffHand === "scutum_imperial" || this.curOffHand === "scutum_praetorian";
    const shieldScale = isLargeScutum ? 0.54 : 0.74;
    this.leftHand.scale.setScalar(shieldScale);
    this.leftHand.position.set(
      THREE.MathUtils.lerp(-0.44, -0.23, blockLerp),
      THREE.MathUtils.lerp(-0.34, -0.28, blockLerp) + bob * 0.5,
      THREE.MathUtils.lerp(-0.62, -0.58, blockLerp)
    );
    this.leftHand.rotation.set(
      -Math.PI * 0.5,
      THREE.MathUtils.lerp(0.68, 1.36, blockLerp),
      THREE.MathUtils.lerp(0.14, 0.04, blockLerp)
    );
  }
}

export type { ArmorItemId };
