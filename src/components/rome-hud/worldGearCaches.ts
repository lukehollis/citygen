// Discoverable 3D Roman weapon racks, armory chests, smithy benches, and dock crates
// placed deterministically across real Rome landmarks and districts. Players start unarmed
// and find weapons, shields, and armor by exploring the city, completing errands, buying
// from armorers, or winning arena bouts.
import { buildGearCacheGeometry, type GearCacheGeometry } from "@/scene/armory/gearCaches";
import * as THREE from "three";
import type { RomanArmoryManager } from "@/scene/romanArmoryMeshes";
import type { MusedCitySceneController } from "@/worlds/cities/engine";
import {
  ARMOR_BY_ID,
  gearDisplayName,
  isArmorItemId,
  isOffHandId,
  isWeaponId,
  type GearItemId,
} from "./combatCatalog";
import { findFreeSpotNear } from "./companionController";

export type GearCacheKind = "chest" | "rack" | "crate" | "altar";

export interface GearCacheSpec {
  id: string;
  name: string;
  kind: GearCacheKind;
  districtHint: string;
  /** Ordered landmark id/name matchers to anchor onto standing sites in the active era. */
  siteMatchers: readonly RegExp[];
  /** Guaranteed fallback coordinates near the historical district if landmark hasn't been built yet. */
  fallback: readonly [number, number];
  /** Offset outside landmark bounding footprint so cache stands clearly on open street/plaza. */
  edgePadM?: number;
  /** Gear items discovered when the player searches this cache. */
  gearIds: readonly GearItemId[];
  /** Optional small coin bonus found alongside the gear. */
  bonusCoins: number;
  /** Which 3D item mesh to display mounted/hovering above the cache. */
  displayItem: GearItemId;
  flavor: string;
}

export interface WorldGearCacheView {
  id: string;
  name: string;
  kind: GearCacheKind;
  place: string;
  districtHint: string;
  gearIds: readonly GearItemId[];
  bonusCoins: number;
  flavor: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

/**
 * 17 curated Roman gear caches across Urbs Aeterna covering all 33 weapons, off-hands,
 * and wearable armor pieces (11 weapons + 4 off-hands + 18 armor pieces).
 */
export const WORLD_GEAR_CACHE_SPECS: readonly GearCacheSpec[] = [
  {
    id: "cache_forum_watchpost",
    name: "Forum Watchpost Footlocker",
    kind: "chest",
    districtHint: "Forum Romanum & Tabularium",
    siteMatchers: [/^a-forum-square$/i, /^a-tabularium$/i, /forum romanum/i],
    fallback: [18, 22],
    edgePadM: 4,
    gearIds: ["pugio", "caligae"],
    bonusCoins: 6,
    displayItem: "pugio",
    flavor: "An urban vigiles locker beside the Forum steps holding a bronze-hilted pugio and oiled marching caligae.",
  },
  {
    id: "cache_velabrum_smithy",
    name: "Velabrum Armorer's Bench",
    kind: "rack",
    districtHint: "Velabrum & Horrea Agrippiana",
    siteMatchers: [/^a-horrea-agrippiana$/i, /^m1-s-giorgio-velabro$/i, /velabr|horrea/i],
    fallback: [-108, 124],
    edgePadM: 5,
    gearIds: ["galea_montefortino", "subarmalis"],
    bonusCoins: 5,
    displayItem: "galea_montefortino",
    flavor: "A bronze-worker's bench between the Palatine and Tiber with a hammered Montefortino helm and padded subarmalis.",
  },
  {
    id: "cache_ludus_practice_rack",
    name: "Ludus Magnus Practice Rack",
    kind: "rack",
    districtHint: "Ludus Magnus (Gladiator School)",
    siteMatchers: [/^a3-ludus-magnus$/i, /ludus magnus/i, /^a3-colosseum$/i],
    fallback: [560, 145],
    edgePadM: 6,
    gearIds: ["rudis", "parma_gladiator"],
    bonusCoins: 6,
    displayItem: "rudis",
    flavor: "Domitian's training rack stacked with seasoned oak rudis swords and nimble bronze-rimmed parma bucklers.",
  },
  {
    id: "cache_colosseum_murmillo_chest",
    name: "Flavian Murmillo Locker",
    kind: "chest",
    districtHint: "Colosseum North Arcade",
    siteMatchers: [/^a3-colosseum$/i, /colosseum|flavian amphitheatre/i],
    fallback: [425, 175],
    edgePadM: 7,
    gearIds: ["gladius_hispaniensis", "cassis_murmillo"],
    bonusCoins: 10,
    displayItem: "cassis_murmillo",
    flavor: "A heavy iron-banded gladiator trunk outside the Flavian arches containing a crested Murmillo visor helm and leaf blade.",
  },
  {
    id: "cache_colosseum_thraex_rack",
    name: "Thracian Duelist Rack",
    kind: "rack",
    districtHint: "Colosseum South Approach",
    siteMatchers: [/^a3-colossus$/i, /^a3-baths-titus$/i, /^a3-colosseum$/i],
    fallback: [468, 240],
    edgePadM: 6,
    gearIds: ["sica", "cassis_thraex"],
    bonusCoins: 10,
    displayItem: "sica",
    flavor: "Curved Thracian sica steel and a griffin-crested bronze helm left beside the amphitheatre staging yard.",
  },
  {
    id: "cache_colosseum_retiarius_crate",
    name: "Retiarius Arena Crate",
    kind: "crate",
    districtHint: "Meta Sudans & Via Triumphalis",
    siteMatchers: [/^a3-baths-trajan$/i, /^a3-colosseum$/i, /colosseum/i],
    fallback: [360, 142],
    edgePadM: 6,
    gearIds: ["trident", "retiarius_net"],
    bonusCoins: 10,
    displayItem: "trident",
    flavor: "A salt-weathered pine crate holding a three-pronged iron fuscina trident and lead-weighted gladiator snare net.",
  },
  {
    id: "cache_forum_augustus_armory",
    name: "Forum of Augustus Legion Chest",
    kind: "chest",
    districtHint: "Imperial Fora (Forum of Augustus & Caesar)",
    siteMatchers: [/^a3-forum-augustus$/i, /^a3-forum-caesar$/i, /forum of augustus/i],
    fallback: [92, -112],
    edgePadM: 5,
    gearIds: ["gladius_pompeii", "cingulum_militare"],
    bonusCoins: 8,
    displayItem: "gladius_pompeii",
    flavor: "Near the Temple of Mars Ultor rests a legionary chest fitted with a Pompeii-pattern gladius and brass-studded cingulum.",
  },
  {
    id: "cache_trajan_markets_forge",
    name: "Trajan's Market Ironmonger",
    kind: "rack",
    districtHint: "Trajan's Markets & Subura",
    siteMatchers: [/^a3-trajan-markets$/i, /^a3-forum-trajan$/i, /trajan/i],
    fallback: [84, -242],
    edgePadM: 6,
    gearIds: ["lorica_hamata", "ocreae_ferreae"],
    bonusCoins: 10,
    displayItem: "lorica_hamata",
    flavor: "Riveted iron ring-mail hauberk and forged shin greaves displayed beside the vaulted market hemicycle.",
  },
  {
    id: "cache_castra_praetoria_vault",
    name: "Castra Praetoria Barracks Chest",
    kind: "chest",
    districtHint: "Castra Praetoria (Northeast Ramparts)",
    siteMatchers: [/^a3-castra-praetoria$/i, /castra praetoria/i, /^a3-baths-diocletian$/i],
    fallback: [1080, -740],
    edgePadM: 7,
    gearIds: ["lorica_segmentata", "scutum_imperial"],
    bonusCoins: 14,
    displayItem: "scutum_imperial",
    flavor: "Standard-issue laminated iron lorica segmentata and a brass-rimmed madder tower scutum from the cohort barracks.",
  },
  {
    id: "cache_praetorian_tribune_armory",
    name: "Praetorian Tribune Armory",
    kind: "chest",
    districtHint: "Viminal & Baths of Diocletian",
    siteMatchers: [/^a3-baths-diocletian$/i, /^a3-baths-constantine$/i, /^a3-arch-gallienus$/i],
    fallback: [860, -610],
    edgePadM: 6,
    gearIds: ["scutum_praetorian", "galea_imperialis"],
    bonusCoins: 14,
    displayItem: "scutum_praetorian",
    flavor: "An officer's painted oval Praetorian scutum and forged Imperial Gallic helmet stowed along the Viminal ridge.",
  },
  {
    id: "cache_castra_peregrina_depot",
    name: "Castra Peregrina Pioneer Depot",
    kind: "crate",
    districtHint: "Caelian Hill & Castra Peregrina",
    siteMatchers: [/^a2-castra-peregrina$/i, /^a2-arch-dolabella$/i, /castra peregrina/i],
    fallback: [650, 485],
    edgePadM: 6,
    gearIds: ["pilum", "dolabra"],
    bonusCoins: 10,
    displayItem: "dolabra",
    flavor: "Provincial legionaries on the Caelian kept lead-weighted throwing pila and heavy dolabra pioneer axes ready here.",
  },
  {
    id: "cache_circus_maximus_stables",
    name: "Circus Maximus Charioteer Trunk",
    kind: "crate",
    districtHint: "Circus Maximus Valley",
    siteMatchers: [/^a2-circus-maximus$/i, /^a2-arch-titus-circus$/i, /circus maximus/i],
    fallback: [-24, 415],
    edgePadM: 7,
    gearIds: ["balteus_gladiator", "fasciae_perones"],
    bonusCoins: 8,
    displayItem: "balteus_gladiator",
    flavor: "Outside the starting carceres sits a faction trunk with a hammered bronze balteus belt and arena shin wraps.",
  },
  {
    id: "cache_emporium_wharf_crate",
    name: "Emporium Auxiliary Supply Crate",
    kind: "crate",
    districtHint: "Emporium River Port & Aventine Wharf",
    siteMatchers: [/^a2-emporium$/i, /^a2-horrea-galbae$/i, /^a2-porticus-aemilia$/i],
    fallback: [-685, 805],
    edgePadM: 7,
    gearIds: ["arcus", "lorica_squamata"],
    bonusCoins: 12,
    displayItem: "arcus",
    flavor: "Unloaded from an Ostian freighter: a Syrian horn-and-sinew composite bow and burnished bronze scale cuirass.",
  },
  {
    id: "cache_campus_martius_rack",
    name: "Campus Martius Drill Rack",
    kind: "rack",
    districtHint: "Campus Martius (Pantheon & Saepta Julia)",
    siteMatchers: [/^a4-saepta$/i, /^a4-pantheon$/i, /^a4-pantheon-agrippa$/i, /^a4-theatre-pompey$/i],
    fallback: [-305, -445],
    edgePadM: 6,
    gearIds: ["hasta", "ocreae_cuisses"],
    bonusCoins: 10,
    displayItem: "hasta",
    flavor: "On the old Field of Mars where legions once mustered stands a drill rack bearing an ash-shafted hasta and iron cuisses.",
  },
  {
    id: "cache_capitoline_arsenal",
    name: "Capitoline Citadel Vault",
    kind: "altar",
    districtHint: "Capitoline Hill & Temple of Jupiter",
    siteMatchers: [/^a2-jupiter$/i, /^a2-jupiter-archaic$/i, /jupiter optimus/i],
    fallback: [-148, -32],
    edgePadM: 6,
    gearIds: ["galea_centurionis", "ocreae_aureae"],
    bonusCoins: 15,
    displayItem: "galea_centurionis",
    flavor: "A votive dedication on the Capitoline crest offering a plumed Centurion galea and gilded bronze champion greaves.",
  },
  {
    id: "cache_palatine_imperial_chest",
    name: "Palatine Imperial Guard Chest",
    kind: "chest",
    districtHint: "Palatine Hill Imperial Palaces",
    siteMatchers: [/^a2-domus-tiberiana$/i, /^a2-stadium-palatine$/i, /^a2-severan-palace$/i, /^a2-apollo-palatinus$/i],
    fallback: [62, 224],
    edgePadM: 6,
    gearIds: ["lorica_musculata", "pteryges_imperator"],
    bonusCoins: 18,
    displayItem: "lorica_musculata",
    flavor: "From the imperial palace terrace: a heroic sculpted bronze lorica musculata cuirass and Tyrian-crimson officer pteryges.",
  },
  {
    id: "cache_tiber_island_bridge_chest",
    name: "Tiber Bridgehead Cavalry Trunk",
    kind: "chest",
    districtHint: "Tiber Island & Pons Fabricius",
    siteMatchers: [/^a4-pons-fabricius$/i, /^a4-aesculapius$/i, /^m1-torre-caetani$/i, /^a4-castel-santangelo$/i, /^a4-theatre-marcellus$/i],
    fallback: [-425, 138],
    edgePadM: 6,
    gearIds: ["spatha"],
    bonusCoins: 12,
    displayItem: "spatha",
    flavor: "An auxiliary cavalry trunk tucked near the Tiber crossing holding a long steel spatha slashing sword.",
  },
];

const FIND_HINT_MAP = new Map<GearItemId, { cacheId: string; cacheName: string; districtHint: string }>();
for (const spec of WORLD_GEAR_CACHE_SPECS) {
  for (const gearId of spec.gearIds) {
    FIND_HINT_MAP.set(gearId, {
      cacheId: spec.id,
      cacheName: spec.name,
      districtHint: spec.districtHint,
    });
  }
}

/** Where in Rome a player can find a given weapon, shield, or armor piece. */
export function gearFindLocation(id: GearItemId): { cacheId: string; cacheName: string; districtHint: string } | null {
  return FIND_HINT_MAP.get(id) ?? null;
}

export function gearFindHintText(id: GearItemId): string {
  const loc = FIND_HINT_MAP.get(id);
  return loc ? `Find at ${loc.cacheName} (${loc.districtHint})` : "Find in Roman caches or win in the Colosseum";
}

interface PlacedCache {
  spec: GearCacheSpec;
  place: string;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  root: THREE.Group;
  lid: THREE.Mesh | null;
  displayGroup: THREE.Group;
  beaconRing: THREE.Mesh;
  beaconGlow: THREE.Mesh;
  phase: number;
}

/**
 * Renders interactive 3D weapon racks, armory chests, crates, and votive plinths
 * in the live Three.js Rome scene, each crowned with its real RomanArmoryManager 3D mesh.
 */
export class WorldGearCacheLayer {
  readonly group = new THREE.Group();
  private caches: PlacedCache[] = [];
  private collectedIds = new Set<string>();

  // one sculpted geometry per kind of container, shared by every cache of that kind
  private readonly cacheGeos = new Map<GearCacheKind, GearCacheGeometry>();
  private readonly ringMat = new THREE.MeshBasicMaterial({
    color: "#f0c869",
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private readonly glowMat = new THREE.MeshBasicMaterial({
    color: "#f5d784",
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  private readonly ringGeo = new THREE.RingGeometry(0.68, 0.88, 24);
  private readonly glowGeo = new THREE.CircleGeometry(0.68, 20);

  constructor(private readonly armory: RomanArmoryManager) {
    this.group.name = "Rome_World_Gear_Caches";
  }

  /** Rebuild and ground all 17 world gear caches for the current era & standing sites. */
  rebuild(opts: {
    ctrl: MusedCitySceneController;
    year: number;
    heightAt: (x: number, z: number) => number;
    blocked: (x: number, z: number) => boolean;
    collectedIds?: ReadonlySet<string>;
  }): void {
    this.clearMeshes();
    if (opts.collectedIds) {
      this.collectedIds = new Set(opts.collectedIds);
    }

    const yr = Math.round(opts.year);
    const standingSites = opts.ctrl.city.sites.filter((s) => yr >= s.from && yr < s.to);

    for (let idx = 0; idx < WORLD_GEAR_CACHE_SPECS.length; idx++) {
      const spec = WORLD_GEAR_CACHE_SPECS[idx];
      let anchorX = spec.fallback[0];
      let anchorZ = spec.fallback[1];
      let place = spec.districtHint;

      // Prefer anchoring beside a real standing landmark in this era
      let matchedSite: (typeof standingSites)[number] | undefined;
      for (const rx of spec.siteMatchers) {
        matchedSite = standingSites.find((s) => rx.test(s.id) || rx.test(s.name));
        if (matchedSite) break;
      }

      if (matchedSite) {
        place = matchedSite.name.replace(/\s*\(.*\)$/, "");
        const pad = spec.edgePadM ?? 6;
        // Place neatly just outside the landmark's footprint perimeter along an indexed angle
        const ang = matchedSite.rot + ((idx * 1.17) % (Math.PI * 2));
        const halfL = Math.max(4, matchedSite.L * 0.5);
        const halfW = Math.max(4, matchedSite.W * 0.5);
        const isOpenPlaza =
          matchedSite.type === "plaza" ||
          matchedSite.type === "forum" ||
          matchedSite.type === "market" ||
          matchedSite.type === "harbor";
        const radial = isOpenPlaza
          ? Math.min(18, Math.min(halfL, halfW) * 0.45)
          : Math.max(halfL, halfW) + pad;
        anchorX = matchedSite.x + Math.cos(ang) * radial;
        anchorZ = matchedSite.z + Math.sin(ang) * radial;
      }

      const spot = findFreeSpotNear(anchorX, anchorZ, opts.blocked, 28);
      const y = opts.heightAt(spot.x, spot.z);
      const collected = this.collectedIds.has(spec.id);

      const built = this.createCacheMesh(spec, idx, collected);
      built.root.position.set(spot.x, y, spot.z);
      built.root.rotation.y = (idx * 0.93) % (Math.PI * 2);
      this.group.add(built.root);

      this.caches.push({
        spec,
        place,
        x: spot.x,
        y,
        z: spot.z,
        collected,
        root: built.root,
        lid: built.lid,
        displayGroup: built.displayGroup,
        beaconRing: built.beaconRing,
        beaconGlow: built.beaconGlow,
        phase: idx * 0.71,
      });
    }
  }

  private createCacheMesh(
    spec: GearCacheSpec,
    idx: number,
    collected: boolean
  ): {
    root: THREE.Group;
    lid: THREE.Mesh | null;
    displayGroup: THREE.Group;
    beaconRing: THREE.Mesh;
    beaconGlow: THREE.Mesh;
  } {
    const root = new THREE.Group();
    root.name = `GearCache_${spec.id}_${idx}`;
    let lid: THREE.Mesh | null = null;
    let displayY = 1.05;

    // The container is sculpted with the gear kit and drawn with the gear's own material, so a strongbox
    // and the helmet found in it are made of the same world.
    const built = this.cacheGeometry(spec.kind);
    const body = new THREE.Mesh(built.body, this.armory.material);
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);
    if (built.lid) {
      lid = new THREE.Mesh(built.lid, this.armory.material);
      lid.position.set(0, 0.6, 0);
      lid.castShadow = true;
      if (collected) {
        lid.position.set(0, 0.72, -0.24);
        lid.rotation.x = -1.15;
      }
      root.add(lid);
    }
    displayY = built.displayY;

    // Mount the actual 3D Roman weapon, shield, or armor mesh from RomanArmoryManager!
    const displayGroup = this.buildDisplayModel(spec.displayItem);
    displayGroup.position.set(0, displayY, 0);
    displayGroup.visible = !collected;
    root.add(displayGroup);

    const beaconRing = new THREE.Mesh(this.ringGeo, this.ringMat);
    beaconRing.rotation.x = -Math.PI * 0.5;
    beaconRing.position.y = 0.05;
    beaconRing.visible = !collected;
    root.add(beaconRing);

    const beaconGlow = new THREE.Mesh(this.glowGeo, this.glowMat);
    beaconGlow.rotation.x = -Math.PI * 0.5;
    beaconGlow.position.y = 0.03;
    beaconGlow.visible = !collected;
    root.add(beaconGlow);

    return { root, lid, displayGroup, beaconRing, beaconGlow };
  }

  private buildDisplayModel(itemId: GearItemId): THREE.Group {
    const holder = new THREE.Group();
    const mat = this.armory.material;
    if (isWeaponId(itemId)) {
      const mesh = new THREE.Mesh(this.armory.getWeaponGeometry(itemId), mat);
      mesh.rotation.set(0.32, 0, -0.45);
      mesh.scale.setScalar(1.05);
      holder.add(mesh);
    } else if (isOffHandId(itemId)) {
      const mesh = new THREE.Mesh(this.armory.getOffHandGeometry(itemId), mat);
      mesh.rotation.set(0, Math.PI * 0.15, 0);
      mesh.scale.setScalar(0.95);
      holder.add(mesh);
    } else if (isArmorItemId(itemId)) {
      const def = ARMOR_BY_ID[itemId];
      if (def.slot === "head") {
        const mesh = new THREE.Mesh(this.armory.getHelmetGeometry(itemId as "galea_imperialis"), mat);
        mesh.scale.setScalar(1.35);
        holder.add(mesh);
      } else if (def.slot === "chest") {
        const geos = this.armory.getChestGeometry(itemId as "lorica_segmentata");
        const mesh = new THREE.Mesh(geos.torso, mat);
        mesh.scale.setScalar(1.1);
        holder.add(mesh);
      } else if (def.slot === "legs") {
        const geos = this.armory.getLegGeometry(itemId as "cingulum_militare");
        const primary = geos.pelvis ?? geos.thighL ?? geos.skirtFront;
        if (primary) {
          const mesh = new THREE.Mesh(primary, mat);
          mesh.scale.setScalar(1.25);
          holder.add(mesh);
        }
      } else {
        const geos = this.armory.getFootGeometry(itemId as "caligae");
        const meshL = new THREE.Mesh(geos.bootL, mat);
        meshL.position.x = -0.14;
        const meshR = new THREE.Mesh(geos.bootR, mat);
        meshR.position.x = 0.14;
        holder.add(meshL, meshR);
      }
    }
    return holder;
  }

  syncCollected(collectedIds: ReadonlySet<string>): void {
    this.collectedIds = new Set(collectedIds);
    for (const c of this.caches) {
      const isCol = this.collectedIds.has(c.spec.id);
      if (c.collected === isCol) continue;
      c.collected = isCol;
      c.displayGroup.visible = !isCol;
      c.beaconRing.visible = !isCol;
      c.beaconGlow.visible = !isCol;
      if (c.lid) {
        if (isCol) {
          c.lid.position.set(0, 0.72, -0.24);
          c.lid.rotation.x = -1.15;
        } else {
          c.lid.position.set(0, 0.6, 0);
          c.lid.rotation.x = 0;
        }
      }
    }
  }

  markCollected(id: string): WorldGearCacheView | null {
    const found = this.caches.find((c) => c.spec.id === id);
    if (!found || found.collected) return null;
    this.collectedIds.add(id);
    found.collected = true;
    found.displayGroup.visible = false;
    found.beaconRing.visible = false;
    found.beaconGlow.visible = false;
    if (found.lid) {
      found.lid.position.set(0, 0.72, -0.24);
      found.lid.rotation.x = -1.15;
    }
    return this.toView(found);
  }

  /** Gentle floating rotation for uncollected 3D gear displays. */
  update(timeSec: number): void {
    for (const c of this.caches) {
      if (c.collected) continue;
      c.displayGroup.rotation.y = timeSec * 1.15 + c.phase;
      const baseY =
        c.spec.kind === "altar"
          ? 1.38
          : c.spec.kind === "rack"
            ? 1.24
            : 1.14;
      c.displayGroup.position.y = baseY + Math.sin(timeSec * 2.2 + c.phase) * 0.06;
      const pulse = 1 + Math.sin(timeSec * 2.8 + c.phase) * 0.08;
      c.beaconRing.scale.setScalar(pulse);
    }
  }

  getCaches(): WorldGearCacheView[] {
    return this.caches.map((c) => this.toView(c));
  }

  nearestUncollected(x: number, z: number, maxDist = Infinity): (WorldGearCacheView & { dist: number }) | null {
    let best: PlacedCache | null = null;
    let bestD = maxDist;
    for (const c of this.caches) {
      if (c.collected) continue;
      const d = Math.hypot(c.x - x, c.z - z);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    return best ? { ...this.toView(best), dist: bestD } : null;
  }

  private toView(c: PlacedCache): WorldGearCacheView {
    return {
      id: c.spec.id,
      name: c.spec.name,
      kind: c.spec.kind,
      place: c.place,
      districtHint: c.spec.districtHint,
      gearIds: c.spec.gearIds,
      bonusCoins: c.spec.bonusCoins,
      flavor: c.spec.flavor,
      x: c.x,
      y: c.y,
      z: c.z,
      collected: c.collected,
    };
  }

  private clearMeshes(): void {
    for (const c of this.caches) {
      this.group.remove(c.root);
    }
    this.caches.length = 0;
  }

  private cacheGeometry(kind: GearCacheKind): GearCacheGeometry {
    let geo = this.cacheGeos.get(kind);
    if (!geo) {
      geo = buildGearCacheGeometry(kind);
      this.cacheGeos.set(kind, geo);
    }
    return geo;
  }

  dispose(): void {
    this.clearMeshes();
    this.ringMat.dispose();
    this.glowMat.dispose();
    for (const geo of this.cacheGeos.values()) {
      geo.body.dispose();
      geo.lid?.dispose();
    }
    this.cacheGeos.clear();
    this.ringGeo.dispose();
    this.glowGeo.dispose();
  }
}

export function formatCacheContents(gearIds: readonly GearItemId[]): string {
  return gearIds.map((id) => gearDisplayName(id)).join(" & ");
}
