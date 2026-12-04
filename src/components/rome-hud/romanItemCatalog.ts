// Comprehensive 240-item historically grounded Roman Inventory Catalog & 3D Prop Icon Atlas Registry.
// Every item maps 1:1 to an icon baked from its own 3D mesh (`src/scene/items/`, `bun scripts/bake_roman_item_icons.ts`) and packed in
// `/worlds/cities/item-icons/roman-items-atlas.webp` (16 cols x 15 rows, 160x160 cells).
//
// Strictly respects historical non-anachronism across all eras of Rome:
//   Iron Age (< -625 BCE): pastoral barter, impasto pottery, bronze spears, hide bucklers, salt cakes.
//   Republican & Imperial (-625..549 CE): coinage transitions, legionary & gladiator armory,
//     public thermae strigils (-264..536 CE), annona tokens (-123..536 CE), Mediterranean pantry.
//   Medieval Rome (>= 550 CE): denari/soldi/florins, barbuta helms, kite shields, pewter flagons,
//     illuminated psalters, papal charters, reliquary crosses & pilgrim badges.

import type { IconName } from "./icons";

export type RomanItemCategory =
  | "weapons"
  | "shields"
  | "armor"
  | "food"
  | "drink"
  | "tools"
  | "clothing"
  | "currency"
  | "writing"
  | "medicine"
  | "culture"
  | "cargo";

export type RomanItemRarity = "common" | "uncommon" | "rare" | "imperial";

export interface RomanItemCategoryMeta {
  id: RomanItemCategory;
  label: string;
  latin: string;
  fallbackIcon: IconName;
  blurb: string;
}

export const ROMAN_ITEM_CATEGORIES: readonly RomanItemCategoryMeta[] = [
  { id: "weapons", label: "Weapons", latin: "Arma", fallbackIcon: "sword", blurb: "Legionary blades, spears, javelins, bows, and arena weaponry." },
  { id: "shields", label: "Shields & Standards", latin: "Scuta et Signa", fallbackIcon: "shield", blurb: "Tower shields, bucklers, gladiator nets, battle standards, and war horns." },
  { id: "armor", label: "Armor & Helms", latin: "Loricae et Galeae", fallbackIcon: "helmet", blurb: "Helmets, cuirasses, military belts, greaves, and marching boots." },
  { id: "food", label: "Food & Pantry", latin: "Cibus", fallbackIcon: "bread", blurb: "Hearth loaves, sausages, fish, cheeses, fruits, honey, and street stews." },
  { id: "drink", label: "Wine & Vessels", latin: "Vinum et Vasa", fallbackIcon: "amphora", blurb: "Vintage amphorae, goblets, Samian ware, oil cruets, casks, and cookware." },
  { id: "tools", label: "Tools & Trades", latin: "Instrumenta", fallbackIcon: "gear", blurb: "Forging hammers, surveyor gromae, querns, shears, scales, and workshop gear." },
  { id: "clothing", label: "Attire & Jewels", latin: "Vestis et Ornamenta", fallbackIcon: "seal", blurb: "Togas, tunics, cloaks, calcei, gold fibulae, signet rings, and bullae." },
  { id: "currency", label: "Coinage & Trade", latin: "Pecunia et Merces", fallbackIcon: "coins", blurb: "Purses, aurei, denarii, salt cakes, grain tokens, bullion, and eastern dyes." },
  { id: "writing", label: "Scrolls & Civic", latin: "Litterae", fallbackIcon: "scroll", blurb: "Wax tablets, papyrus rolls, codices, diplomas, charters, and city maps." },
  { id: "medicine", label: "Bath & Medicine", latin: "Medicina et Balnea", fallbackIcon: "water", blurb: "Bath strigils, bronze scalpels, theriac phials, herbs, salves, and scents." },
  { id: "culture", label: "Ritual & Culture", latin: "Sacra et Ludi", fallbackIcon: "laurel", blurb: "Laurel crowns, votives, glowing oil lamps, lyres, dice, and stage masks." },
  { id: "cargo", label: "Cargo & City Props", latin: "Onera et Supellex", fallbackIcon: "sack", blurb: "Carrara marble, roof tiles, timbers, strongboxes, and miniature Roman props." },
] as const;

import { withBasePath } from "@/lib/appBasePath";
import { ITEM_ATLAS_HASH } from "./iconAtlasVersions";

export const ROMAN_ITEM_ATLAS = {
  // ?v= changes with every bake, so a cached old atlas never shows after a deploy
  url: withBasePath(`/worlds/cities/item-icons/roman-items-atlas.webp?v=${ITEM_ATLAS_HASH}`),
  cols: 16,
  rows: 15,
  cellSize: 160,
  width: 2560,
  height: 2400,
} as const;

export interface RomanItemDef {
  id: string;
  name: string;
  latin: string;
  category: RomanItemCategory;
  subcategory: string;
  rarity: RomanItemRarity;
  eraFrom: number;
  eraTo: number;
  /** Base value in Imperial asses (4 asses = 1 sestertius; converted to period currency/barter). */
  valueAs: number;
  weightKg: number;
  stackable: boolean;
  maxStack: number;
  consumable?: { hp: number; stamina?: number; verb: string };
  combatKind?: "weapon" | "offhand" | "armor";
  goodId?: string;
  propSource?: string;
  note: string;
}

type RawItemTuple = [
  id: string,
  name: string,
  latin: string,
  category: RomanItemCategory,
  subcategory: string,
  rarity: RomanItemRarity,
  eraFrom: number,
  eraTo: number,
  valueAs: number,
  weightKg: number,
  note: string,
  extra?: Partial<Pick<RomanItemDef, "stackable" | "maxStack" | "consumable" | "combatKind" | "goodId" | "propSource">>,
];

// Canonical 240 Roman items in exact 16x15 atlas order matching pack_atlas.py!
const RAW_ITEMS: readonly RawItemTuple[] = [
  // ======================== 1. WEAPONS (26) ========================
  ["gladius_pompeii", "Gladius Pompeianus", "Gladius Pompeianus", "weapons", "Short Sword", "uncommon", -27, 450, 120, 0.85, "Parallel-edged Imperial legionary short sword with ribbed bone grip and brass guard.", { combatKind: "weapon" }],
  ["gladius_hispaniensis", "Gladius Hispaniensis", "Gladius Hispaniensis", "weapons", "Leaf Sword", "uncommon", -220, 100, 140, 0.95, "Classic waisted Republican leaf-bladed sword forged after Iberian patterns for cut and thrust.", { combatKind: "weapon" }],
  ["gladius_mainz", "Gladius Mainz", "Gladius Mogontiacensis", "weapons", "Tapered Sword", "rare", -20, 180, 165, 0.92, "Augustan Rhine-frontier short sword with dramatic tapered point and silvered hilt collar."],
  ["spatha", "Spatha Equitum", "Spatha", "weapons", "Cavalry Sword", "rare", 50, 1450, 190, 1.15, "Long Roman cavalry and late-imperial slashing blade commanding wide sweeping arcs.", { combatKind: "weapon" }],
  ["pugio", "Pugio Dagger", "Pugio Militaris", "weapons", "Dagger", "common", -140, 350, 56, 0.45, "Broad leaf-bladed military sidearm dagger with riveted bronze-inlaid hilt.", { combatKind: "weapon" }],
  ["hasta", "Hasta Spear", "Hasta", "weapons", "Thrusting Spear", "common", -753, 1450, 72, 1.55, "Ash-shafted Roman thrusting spear with iron leaf blade, bronze butt-spike, and crimson wool tuft.", { combatKind: "weapon" }],
  ["pilum", "Weighted Pilum", "Pilum", "weapons", "Javelin", "uncommon", -300, 410, 88, 2.1, "Lead-weighted legionary javelin with slender iron shank built to pierce and foul enemy shields.", { combatKind: "weapon", stackable: true, maxStack: 6 }],
  ["trident", "Fuscina Trident", "Fuscina Retiarii", "weapons", "Arena Polearm", "rare", -100, 440, 130, 1.8, "Iconic three-pronged Retiarius arena trident socketed in burnished bronze.", { combatKind: "weapon" }],
  ["sica", "Thraex Sica", "Sica", "weapons", "Curved Blade", "rare", -150, 440, 115, 0.72, "Sharply angled Thracian gladiator blade crafted to hook around a rival's tower shield.", { combatKind: "weapon" }],
  ["dolabra", "Dolabra War-Axe", "Dolabra", "weapons", "War Axe", "uncommon", -100, 476, 135, 2.2, "Heavy Roman legionary axe and armor-cracking pick used both in sieges and campworks.", { combatKind: "weapon" }],
  ["arcus", "Arcus Composite Bow", "Arcus Romanus", "weapons", "Composite Bow", "uncommon", -200, 1450, 128, 0.9, "Horn-and-sinew auxiliary recurve bow capped with bone siyahs and linen string.", { combatKind: "weapon" }],
  ["rudis", "Rudis Practice Sword", "Rudis", "weapons", "Wooden Sword", "common", -264, 440, 14, 0.55, "Seasoned oak sparring sword of the Ludus Magnus and traditional emblem of a freed gladiator.", { combatKind: "weapon" }],
  ["falcata", "Iberian Falcata", "Ensis Falcatus", "weapons", "Recurve Blade", "rare", -300, 120, 155, 1.05, "Forward-weighted Mediterranean chopping sword with bronze knuckle guard and horsehead pommel."],
  ["verutum", "Velites Verutum", "Verutum", "weapons", "Light Javelin", "common", -350, 150, 44, 0.95, "Compact Republican skirmisher dart fitted with a leather amentum throwing loop.", { stackable: true, maxStack: 8 }],
  ["plumbata", "Plumbata War Dart", "Plumbata Martiobarbulus", "weapons", "War Dart", "uncommon", 250, 600, 32, 0.35, "Late Roman lead-weighted fletched hand-dart carried five-deep inside the hollow of a shield.", { stackable: true, maxStack: 10 }],
  ["funda", "Balearic Funda Sling", "Funda et Glandes", "weapons", "Sling", "common", -1000, 1450, 22, 0.3, "Braided wool auxiliary sling paired with cast lead acorn-shaped glandes bullets."],
  ["sagittae_quiver", "Pharetra & Sagittae", "Pharetra Sagittarum", "weapons", "Arrows", "common", -300, 1450, 48, 0.85, "Stitched ox-hide quiver bristling with iron-tipped crimson-fletched Roman war arrows.", { stackable: true, maxStack: 5 }],
  ["caestus", "Gladiator Caestus", "Caestus", "weapons", "Gauntlet", "uncommon", -300, 440, 64, 0.65, "Strapped ox-hide arena boxing glove reinforced with hammered bronze knuckle studs."],
  ["vitis_centurionis", "Centurion's Vitis", "Vitis Centurionis", "weapons", "Officer Staff", "rare", -200, 476, 95, 0.6, "Knotted grapevine-wood rod of office capped in brass, carried by Roman centurions."],
  ["clava_iron", "Iron-Studded Clava", "Clava Ferrata", "weapons", "War Club", "common", -1000, 1450, 42, 1.75, "Heavy tapered oak bludgeon banded with forged iron rings and riveted spikes."],
  ["falx_dacica", "Dacian Falx", "Falx Dacica", "weapons", "Sickle Poleblade", "rare", 50, 350, 160, 1.9, "Inward-curving two-handed Danubian war-scythe feared enough to force Roman helmet cross-braces."],
  ["lancea", "Auxiliary Lancea", "Lancea", "weapons", "Cavalry Lance", "uncommon", -50, 600, 92, 1.65, "Slender leaf-bladed Roman cavalry lance dressed with a crimson-and-gold swallowtail pennon."],
  ["contus", "Cataphract Contus", "Contus Sarmaticus", "weapons", "Shock Lance", "rare", 120, 650, 150, 2.6, "Long bronze-ringed two-handed shock lance wielded by armored late-imperial heavy horse."],
  ["scorpio_bolt", "Scorpio Torsion Bolt", "Catapulta Telum", "weapons", "Artillery Bolt", "uncommon", -200, 500, 38, 0.75, "Heavy wooden-finned iron quarrel launched with pinpoint force from Roman torsion engines.", { stackable: true, maxStack: 12 }],
  ["caltrop_tribulus", "Iron Tribulus Caltrops", "Tribuli Ferrei", "weapons", "Trap", "common", -300, 1450, 28, 0.4, "Four-spiked forged iron snares that always land one needle upright against enemy cavalry.", { stackable: true, maxStack: 12 }],
  ["bronze_spear_archaic", "Hill-Clan Bronze Spear", "Hasta Aenea", "weapons", "Archaic Spear", "uncommon", -1000, -500, 62, 1.35, "Leaf-cast bronze spear lashed with rawhide to seasoned Latian ash — armament of early Tiber hill-clans."],

  // ======================== 2. SHIELDS & STANDARDS (14) ========================
  ["scutum_imperial", "Imperial Scutum", "Scutum Legionis", "shields", "Tower Shield", "uncommon", -27, 320, 150, 6.2, "Curved rectangular madder-red legionary tower shield bound in brass with winged thunderbolts and iron boss.", { combatKind: "offhand" }],
  ["scutum_praetorian", "Praetorian Scutum", "Scutum Praetorianum", "shields", "Guard Shield", "imperial", -27, 312, 240, 5.8, "Curved oval Tyrian-crimson Praetorian shield adorned with gilt laurel emblems and brass boss.", { combatKind: "offhand" }],
  ["parma_gladiator", "Gladiator Parma", "Parmula", "shields", "Buckler", "common", -264, 440, 74, 2.4, "Nimble circular woad-blue bronze-rimmed arena buckler prized for rapid counter-parries.", { combatKind: "offhand" }],
  ["retiarius_net", "Retiarius Net", "Rete", "shields", "Snare Net", "uncommon", -100, 440, 82, 2.1, "Lead-weighted braided hemp gladiator casting net flung to entangle heavy-armed foes.", { combatKind: "offhand" }],
  ["scutum_republican", "Republican Oval Scutum", "Scutum Antiquum", "shields", "Oval Shield", "common", -400, -10, 118, 7.1, "Tall curved linen-faced Republican shield stiffened by a vertical oak spina rib and iron barleycorn boss."],
  ["clipeus_archaic", "Archaic Bronze Clipeus", "Clipeus Aeneus", "shields", "Hoplite Shield", "rare", -753, -300, 175, 6.5, "Deeply dished hammered-bronze round shield of the Servian first-class phalanx."],
  ["parmula_thraex", "Thraex Parmula", "Parmula Thraecis", "shields", "Arena Shield", "uncommon", -150, 440, 86, 2.8, "Compact square curved bronze-trimmed shield carried opposite the hooked Thracian sica."],
  ["cetra_auxiliary", "Auxiliary Cetra", "Cetra", "shields", "Target Shield", "common", -250, 450, 66, 2.0, "Compact embossed ox-hide skirmisher shield studded with bronze bosses."],
  ["scutum_late_round", "Late Imperial Round Scutum", "Clipeus Comitatensis", "shields", "Round Shield", "uncommon", 284, 650, 132, 4.8, "Broad circular 4th-century infantry shield painted with crimson field and gilded solar blazon."],
  ["buckler_boiled_hide", "Iron Age Hide Buckler", "Pelte Coriacea", "shields", "Hide Shield", "common", -1000, -550, 40, 1.9, "Boiled stitched ox-hide buckler braced with split oak — carried by early Palatine herdsmen-warriors."],
  ["medieval_kite_shield", "Commune Kite Shield", "Scudo Comunale", "shields", "Kite Shield", "uncommon", 900, 1450, 140, 4.2, "Teardrop medieval Roman militia shield emblazoned with crimson and gold senatorial cross."],
  ["aquila_standard", "Legionary Aquila Standard", "Aquila Legionis", "shields", "Battle Standard", "imperial", -107, 476, 600, 3.8, "Sacred gilded-bronze perched eagle atop silver phalerae discs — the soul and honor of a Roman legion."],
  ["vexillum_banner", "Cavalry Vexillum", "Vexillum", "shields", "Banner", "rare", -200, 550, 195, 2.2, "Fringed crimson textile troop flag suspended from a gilded crossbar for detached vexillationes."],
  ["cornu_horn", "Bronze Cornu War-Horn", "Cornu", "shields", "Signal Horn", "rare", -300, 500, 165, 2.7, "Coiled circular brass legionary horn braced with oak, sounding battle orders across the din."],

  // ======================== 3. ARMOR & HELMETS (26) ========================
  ["galea_montefortino", "Montefortino Galea", "Galea Montefortino", "armor", "Helmet", "common", -400, 50, 96, 1.4, "Hammered bronze Republican dome helmet with top plume knob and hinged cheek-plates.", { combatKind: "armor" }],
  ["galea_imperialis", "Imperial Gallic Galea", "Galea Imperialis", "armor", "Helmet", "uncommon", -10, 280, 145, 1.65, "Forged iron legionary helmet with brass brow reinforcement and wide sloping neck-guard.", { combatKind: "armor" }],
  ["galea_centurionis", "Centurion Crested Galea", "Galea Centurionis", "armor", "Officer Helm", "imperial", -50, 320, 260, 1.9, "Burnished bronze officer helm crowned with a sweeping transverse crimson horsehair crista.", { combatKind: "armor" }],
  ["cassis_murmillo", "Murmillo Visor Helm", "Cassis Murmillonis", "armor", "Gladiator Helm", "rare", -50, 440, 210, 3.4, "Broad-brimmed Colosseum heavy gladiator helmet with perforated iron face-visor and tall crest.", { combatKind: "armor" }],
  ["cassis_thraex", "Thraex Griffin Helm", "Cassis Thraecis", "armor", "Gladiator Helm", "rare", -50, 440, 205, 3.1, "Ornate burnished-bronze Thracian arena helmet sculpted with a forward-sweeping griffin crest.", { combatKind: "armor" }],
  ["galea_coolus", "Coolus Bronze Galea", "Galea Coolus", "armor", "Helmet", "common", -100, 120, 112, 1.45, "Spun-copper-alloy early Imperial legionary helmet with brow band and practical neck flange."],
  ["cassis_secutor", "Secutor Smooth Helm", "Cassis Secutoris", "armor", "Gladiator Helm", "rare", 30, 440, 195, 3.2, "Egg-smooth anti-net visor helmet pierced only by twin narrow eye-holes to foil the Retiarius."],
  ["cassis_provocator", "Provocator Visor Helm", "Cassis Provocatoris", "armor", "Gladiator Helm", "uncommon", -50, 400, 175, 2.7, "Feathered brimless visor helm worn by agile Provocator duelists who opened afternoon munera."],
  ["spangenhelm_late", "Intercisa Ridge Helm", "Cassis Intercisa", "armor", "Late Helmet", "rare", 284, 650, 190, 1.85, "4th-century silvered iron ridge helmet with bold golden crest spine and nasal guard."],
  ["medieval_barbuta", "Medieval Barbuta Helm", "Barbuta Romana", "armor", "Medieval Helm", "rare", 1250, 1450, 220, 2.3, "14th-century forged Italian steel visorless helmet featuring a classic T-shaped facial aperture."],
  ["subarmalis", "Quilted Subarmalis", "Subarmalis", "armor", "Chest Padding", "common", -400, 600, 62, 1.8, "Padded linen-and-leather arming gambeson with shoulder straps and protective lower tabs.", { combatKind: "armor" }],
  ["lorica_hamata", "Lorica Hamata Mail", "Lorica Hamata", "armor", "Mail Hauberk", "uncommon", -300, 650, 210, 8.8, "Riveted iron ring-mail hauberk with doubled shoulder capes and bronze S-clasps.", { combatKind: "armor" }],
  ["lorica_segmentata", "Lorica Segmentata", "Lorica Segmentata", "armor", "Banded Plate", "rare", -10, 290, 275, 8.2, "Overlapping articulated forged-iron torso hoops and laminated pauldrons hinged in brass.", { combatKind: "armor" }],
  ["lorica_squamata", "Lorica Squamata", "Lorica Squamata", "armor", "Scale Armor", "rare", -100, 550, 245, 9.1, "Burnished bronze overlapping scale-armor corselet prized by cavalry officers and champions.", { combatKind: "armor" }],
  ["lorica_musculata", "Lorica Musculata", "Lorica Musculata", "armor", "Muscle Cuirass", "imperial", -300, 500, 480, 6.4, "Heroic sculpted gilt-bronze anatomical cuirass bound with a crimson general's cinctorium sash.", { combatKind: "armor" }],
  ["pectorale_bronze", "Republican Pectorale", "Pectorale Aeneum", "armor", "Breastplate", "common", -500, -50, 98, 2.4, "Embossed square bronze heart-protector strapped across the chest with crossed ox-hide belts."],
  ["manica_armguard", "Iron Manica Sleeve", "Manica Ferrea", "armor", "Arm Guard", "uncommon", 50, 440, 115, 2.1, "Articulated overlapping forged-iron arm-guard protecting the sword arm in war and arena."],
  ["galerus_shoulder", "Retiarius Galerus", "Galerus", "armor", "Shoulder Guard", "uncommon", -50, 440, 108, 1.6, "Flared curved bronze shoulder-and-neck shield strapped to the Retiarius's left arm."],
  ["balteus_gladiator", "Gladiator Balteus", "Balteus et Subligaculum", "armor", "Leg Belt", "common", -264, 440, 54, 1.1, "Wide hammered-bronze arena waist belt over pleated crimson linen loin-wrap.", { combatKind: "armor" }],
  ["cingulum_militare", "Cingulum Militare", "Cingulum Militare", "armor", "Military Belt", "uncommon", -100, 450, 92, 1.35, "Studded ox-hide legionary belt hung with brass-tipped leather pteryges apron strips.", { combatKind: "armor" }],
  ["ocreae_cuisses", "Iron Cuisses & Apron", "Feminalia Ferrea", "armor", "Thigh Armor", "rare", 0, 476, 165, 3.2, "Layered forged-iron thigh lames strapped over quilted linen for heavy melee clashes.", { combatKind: "armor" }],
  ["pteryges_imperator", "Imperial Pteryges", "Pteryges Imperatoris", "armor", "Officer Skirt", "imperial", -27, 500, 290, 2.6, "Double-tier gilded bronze and Tyrian-crimson leather officer pteryges guarding hips and thighs.", { combatKind: "armor" }],
  ["caligae", "Hobnailed Caligae", "Caligae", "armor", "Marching Boots", "common", -200, 400, 32, 0.95, "Classic open-strapped oiled leather legionary marching sandals with iron-hobnailed soles.", { combatKind: "armor" }],
  ["fasciae_perones", "Gladiator Shin Wraps", "Fasciae Crurales", "armor", "Shin Wraps", "common", -300, 600, 38, 0.85, "Cross-gartered linen shin bindings laced cleanly over supple rawhide arena boots.", { combatKind: "armor" }],
  ["ocreae_ferreae", "Forged Iron Ocreae", "Ocreae Ferreae", "armor", "Iron Greaves", "uncommon", -200, 550, 128, 2.4, "Anatomically shaped forged iron shin greaves buckled firmly over marching war boots.", { combatKind: "armor" }],
  ["ocreae_aureae", "Gilded Champion Greaves", "Ocreae Aureae", "armor", "Champion Greaves", "imperial", -100, 500, 250, 2.5, "Embossed burnished-gold champion greaves with molded knee bosses prized by Colosseum victors.", { combatKind: "armor" }],

  // ======================== 4. FOOD, BREAD & PROVISIONS (28) ========================
  ["bread", "Panis Quadratus", "Panis Quadratus", "food", "Bakery", "common", -300, 1450, 2, 0.55, "Round Pompeian hearth loaf tied with twine and scored into eight warm wedges.", { stackable: true, maxStack: 16, consumable: { hp: 6, stamina: 25, verb: "Eat" }, goodId: "bread" }],
  ["spelt_cake", "Far Spelt Hearth-Cake", "Libum Farreum", "food", "Archaic Bread", "common", -1000, 550, 2, 0.4, "Unleavened roasted emmer spelt cakes baked on hot volcanic hearth stones.", { stackable: true, maxStack: 16, consumable: { hp: 5, stamina: 20, verb: "Eat" }, goodId: "bread" }],
  ["hard_tack_buccellatum", "Legionary Buccellatum", "Buccellatum", "food", "Army Ration", "common", -300, 650, 2, 0.35, "Twice-baked iron-hard legionary marching biscuits bundled in hemp cord for long campaigns.", { stackable: true, maxStack: 20, consumable: { hp: 4, stamina: 35, verb: "Chew" }, goodId: "bread" }],
  ["sesame_bread_roll", "Honey & Sesame Libum", "Libum Melleum", "food", "Pastry", "uncommon", -400, 550, 5, 0.45, "Sweet ricotta-and-flour ritual cake glazed in Hyblaean honey and baked on fragrant bay leaves.", { stackable: true, maxStack: 12, consumable: { hp: 8, stamina: 30, verb: "Eat" }, goodId: "bread" }],
  ["lucanian_sausage", "Lucanian Pork Sausages", "Lucanicae", "food", "Butcher", "common", -250, 1450, 7, 0.65, "Smoked southern pork sausages richly seasoned with cumin, pine nuts, pepper, and bay.", { stackable: true, maxStack: 10, consumable: { hp: 9, stamina: 30, verb: "Eat" }, goodId: "meat" }],
  ["salted_ham", "Cured Perna Ham", "Perna Salita", "food", "Butcher", "uncommon", -500, 1450, 14, 1.8, "Salt-cured and oak-smoked leg of Umbrian pork hung in tavern rafters.", { stackable: true, maxStack: 6, consumable: { hp: 12, stamina: 35, verb: "Eat" }, goodId: "meat" }],
  ["roasted_boar_haunch", "Roasted Umbrian Boar", "Aper Assus", "food", "Banquet", "rare", -400, 1450, 28, 2.2, "Honey-and-rosemary glazed wild boar roast plated on glossy coral-red Samian ware.", { stackable: true, maxStack: 4, consumable: { hp: 16, stamina: 45, verb: "Feast on" }, goodId: "meat" }],
  ["grilled_dormice", "Glazed Glires Skewers", "Glires Farsi", "food", "Delicacy", "rare", -150, 450, 32, 0.35, "Patrician banquet skewers roasted with wild honey and toasted poppy seeds.", { stackable: true, maxStack: 8, consumable: { hp: 10, stamina: 25, verb: "Savor" }, goodId: "luxuries" }],
  ["tiber_mullet", "Fresh Tiber Red Mullet", "Mullus Tiberinus", "food", "Fishmonger", "uncommon", -1000, 1450, 9, 0.7, "Prized silvery-coral Mediterranean red mullet laid fresh on cool fig leaves.", { stackable: true, maxStack: 10, consumable: { hp: 8, stamina: 25, verb: "Eat" }, goodId: "fish" }],
  ["salted_mackerel", "Salsamenta Salted Fish", "Salsamenta", "food", "Fishmonger", "common", -800, 1450, 5, 0.6, "Pair of brined Ostian mackerel strung on hemp twine for street markets and camp rations.", { stackable: true, maxStack: 12, consumable: { hp: 6, stamina: 22, verb: "Eat" }, goodId: "fish" }],
  ["oysters_lucrine", "Lucrine Lake Oysters", "Ostrea Lucrina", "food", "Delicacy", "rare", -150, 500, 24, 0.75, "Fresh pearlescent Campanian oysters farmed in Baiae and rushed to patrician tables.", { stackable: true, maxStack: 8, consumable: { hp: 11, stamina: 30, verb: "Eat" }, goodId: "fish" }],
  ["garum_bottle", "Pompeii Garum Sauce", "Garum Sociorum", "food", "Condiment", "uncommon", -300, 550, 12, 0.8, "Wax-stoppered clay amphoriskos of prized fermented fish sauce — the savory soul of Roman cooking.", { stackable: true, maxStack: 8, consumable: { hp: 4, stamina: 20, verb: "Taste" }, goodId: "fish" }],
  ["pecorino_cheese", "Pecorino Cheese Wheel", "Caseus Ovillus", "food", "Dairy", "common", -1000, 1450, 6, 1.1, "Firm aged Sabine sheep's-milk cheese wheel waxed against summer heat.", { stackable: true, maxStack: 8, consumable: { hp: 8, stamina: 28, verb: "Eat" }, goodId: "produce" }],
  ["pressed_olives", "Bowl of Roman Olives", "Olivae Conditae", "food", "Orchard", "common", -700, 1450, 3, 0.45, "Samian dish piled with brined green and purple Campanian olives seasoned with fennel.", { stackable: true, maxStack: 16, consumable: { hp: 5, stamina: 18, verb: "Eat" }, goodId: "produce" }],
  ["fresh_figs", "Basket of Purple Figs", "Fici Recentes", "food", "Orchard", "common", -1000, 1450, 3, 0.5, "Woven wicker punnet brimming with sweet ripe Latian figs bursting with ruby seeds.", { stackable: true, maxStack: 16, consumable: { hp: 6, stamina: 24, verb: "Eat" }, goodId: "produce" }],
  ["pomegranates", "Punic Pomegranates", "Mala Punica", "food", "Orchard", "uncommon", -400, 1450, 5, 0.65, "Trio of crowned crimson pomegranates prized equally for banquet tables and dye-vats.", { stackable: true, maxStack: 12, consumable: { hp: 7, stamina: 25, verb: "Eat" }, goodId: "produce" }],
  ["orchard_apples", "Sabine Apples & Pears", "Mala et Pira", "food", "Orchard", "common", -1000, 1450, 3, 0.6, "Rush basket overflowing with crisp blushing Sabine orchard apples and honey pears.", { stackable: true, maxStack: 16, consumable: { hp: 6, stamina: 22, verb: "Eat" }, goodId: "produce" }],
  ["grapes_cluster", "Campanian Wine Grapes", "Uvae Falernae", "food", "Vineyard", "common", -800, 1450, 4, 0.5, "Heavy sun-warmed bunch of dark purple Falernian grapes freshly snipped from the trellis.", { stackable: true, maxStack: 16, consumable: { hp: 6, stamina: 24, verb: "Eat" }, goodId: "produce" }],
  ["honey_comb_jar", "Hyblaean Honey Pot", "Mel Hyblaeum", "food", "Sweetener", "uncommon", -1000, 1450, 11, 0.9, "Ribbed terracotta honey jar dripping with fragrant Sicilian thyme honey and raw comb.", { stackable: true, maxStack: 8, consumable: { hp: 10, stamina: 35, verb: "Spoon" }, goodId: "luxuries" }],
  ["dates_walnuts", "Syrian Dates & Walnuts", "Caryotae et Juglandes", "food", "Dried Fruit", "uncommon", -200, 1450, 9, 0.45, "Turned cedar dish of sweet Levantine dates and cracked Italian walnuts.", { stackable: true, maxStack: 12, consumable: { hp: 7, stamina: 30, verb: "Eat" }, goodId: "produce" }],
  ["puls_porridge_bowl", "Bowl of Emmer Puls", "Puls Farrea", "food", "Staple Meal", "common", -1000, 600, 2, 0.5, "Steaming terracotta bowl of ancient Roman emmer wheat porridge drizzled with green olive oil.", { stackable: true, maxStack: 8, consumable: { hp: 7, stamina: 28, verb: "Eat" }, goodId: "grain" }],
  ["chickpea_stew", "Thermopolium Hot Stew", "Cicer et Puls Calida", "food", "Street Food", "common", -300, 550, 4, 0.65, "Hearty spiced lentil, chickpea, and pork street-counter stew ladled straight from sunken dolia.", { stackable: true, maxStack: 8, consumable: { hp: 11, stamina: 36, verb: "Eat" }, goodId: "meat" }],
  ["leeks_onions", "Leeks & Red Onions", "Porri et Cepae", "food", "Produce", "common", -1000, 1450, 2, 0.55, "Fresh market-garden bundle of sweet green Ostian leeks and crisp crimson onions.", { stackable: true, maxStack: 16, consumable: { hp: 4, stamina: 15, verb: "Eat" }, goodId: "produce" }],
  ["cabbage_greens", "Roman Brassica Cabbage", "Brassica", "food", "Produce", "common", -1000, 1450, 2, 0.7, "Crisp leafy Roman cabbage famously praised by Cato the Elder as the cure for all ailments.", { stackable: true, maxStack: 12, consumable: { hp: 5, stamina: 18, verb: "Eat" }, goodId: "produce" }],
  ["egg_basket", "Basket of Farm Eggs", "Ova Gallinacea", "food", "Farmstead", "common", -1000, 1450, 3, 0.45, "Straw-lined clay dish holding fresh speckled hen eggs — the classic start of a Roman cena.", { stackable: true, maxStack: 12, consumable: { hp: 6, stamina: 20, verb: "Eat" }, goodId: "produce" }],
  ["roast_fowl", "Spiced Roast Capon", "Gallus Assus", "food", "Banquet", "uncommon", -500, 1450, 16, 1.35, "Golden-brown roast fowl brushed with lovage, pepper, and reduced grape must on an oak trencher.", { stackable: true, maxStack: 4, consumable: { hp: 14, stamina: 40, verb: "Eat" }, goodId: "meat" }],
  ["wheat_sheaf", "Emmer Wheat Sheaf", "Manipulus Triticum", "food", "Grain", "common", -1000, 1450, 3, 1.4, "Tied golden harvest sheaf of Italian emmer wheat ready for threshing and millstones.", { stackable: true, maxStack: 20, goodId: "grain" }],
  ["flour_sack", "Sack of Siligo Flour", "Saccus Farinae", "food", "Milled Grain", "common", -600, 1450, 5, 2.5, "Plump tied linen sack brimming with finely bolted white siligo wheat flour.", { stackable: true, maxStack: 12, goodId: "flour" }],

  // ======================== 5. DRINK, WINE & VESSELS (18) ========================
  ["falernian_amphora", "Falernian Wine Amphora", "Amphora Falerna", "drink", "Vintage Wine", "rare", -250, 450, 28, 3.8, "Tall Campanian pointed wine amphora sealed with red plaster and aged ten summers.", { stackable: true, maxStack: 4, consumable: { hp: 10, stamina: 35, verb: "Drink" }, goodId: "wine" }],
  ["sabine_wine_jug", "Sabine Wine Pitcher", "Oenochoe Vini", "drink", "Table Wine", "common", -600, 600, 4, 1.2, "Pinched-lip terracotta pitcher of crisp everyday Sabine table wine.", { stackable: true, maxStack: 8, consumable: { hp: 6, stamina: 25, verb: "Drink" }, goodId: "wine" }],
  ["mulsum_flask", "Spiced Mulsum Flask", "Mulsum", "drink", "Honey Wine", "uncommon", -300, 550, 12, 0.9, "Fluted amber blown-glass decanter filled with warm sweet honeyed aperitif wine.", { stackable: true, maxStack: 8, consumable: { hp: 9, stamina: 35, verb: "Drink" }, goodId: "wine" }],
  ["posca_canteen", "Legionary Posca Canteen", "Posca Militaris", "drink", "Army Drink", "common", -300, 550, 3, 0.85, "Stitched ox-hide marching flask of watered wine-vinegar that kept legions hydrated on the march.", { stackable: true, maxStack: 6, consumable: { hp: 6, stamina: 45, verb: "Drink" }, goodId: "water" }],
  ["wine_goblet", "Silver Scyphus Goblet", "Scyphus Argenteus", "drink", "Silverware", "imperial", -200, 500, 180, 0.65, "Chased twin-handled silver banquet chalice rimmed in gold and brimming with ruby Falernian.", { consumable: { hp: 8, stamina: 30, verb: "Sip" }, goodId: "luxuries" }],
  ["samian_bowl", "Terra Sigillata Bowl", "Vas Arretinum", "drink", "Fine Pottery", "uncommon", -50, 400, 14, 0.5, "Glossy coral-red molded Arretine tableware bowl admired from Britain to the Nile.", { stackable: true, maxStack: 6, goodId: "pottery" }],
  ["olive_oil_amphora", "Baetican Oil Amphora", "Amphora Olearia", "drink", "Olive Oil", "common", -100, 450, 16, 4.2, "Globular Spanish Dressel 20 olive-oil shipping jar — millions of its sherds built Monte Testaccio.", { stackable: true, maxStack: 4, goodId: "oil" }],
  ["oil_cruet", "Glass Oil Cruet", "Unguentarium", "drink", "Glassware", "uncommon", -100, 550, 11, 0.3, "Slender sea-green blown-glass cruet filled with first-press Sabine olive oil.", { stackable: true, maxStack: 10, goodId: "oil" }],
  ["water_hydria", "Fountain Water Hydria", "Hydria Aquaria", "drink", "Water Vessel", "common", -650, 600, 5, 1.8, "Three-handled terracotta water jar balanced on the shoulder from the nearest street lacus.", { stackable: true, maxStack: 4, consumable: { hp: 5, stamina: 35, verb: "Drink" }, goodId: "water" }],
  ["bronze_situla", "Bronze Situla Bucket", "Situla Aenea", "drink", "Banquet Vessel", "rare", -500, 550, 56, 1.9, "Riveted burnished-bronze wine-mixing pail with arched gilt swing handle.", { goodId: "metal" }],
  ["ceramic_dolium", "Storage Dolium Jar", "Dolium", "drink", "Cellar Vat", "common", -600, 600, 26, 8.5, "Heavy wide-bellied terracotta cellar vat sunk into bakery and tavern floors to store grain or wine.", { goodId: "pottery", propSource: "dolium-jars.glb" }],
  ["oak_wine_barrel", "Gallic Oak Wine Cask", "Cupa Lignea", "drink", "Cask", "uncommon", 100, 1450, 34, 6.4, "Iron-hooped staved oak wine barrel adopted from Cisalpine Gaul for river and wagon transport.", { goodId: "wine", propSource: "barrels.glb" }],
  ["wooden_tankard", "Tavern Oak Tankard", "Poculum Ligneum", "drink", "Tavernware", "common", -500, 1450, 4, 0.45, "Brass-hooped staved oak cup serving brisk red wine in Subura popinae.", { stackable: true, maxStack: 8, consumable: { hp: 5, stamina: 22, verb: "Drink" }, goodId: "wine" }],
  ["cooking_olla", "Clay Cooking Olla", "Olla Fictilis", "drink", "Cookware", "common", -1000, 1450, 5, 1.3, "Soot-blackened terracotta stewing pot with fitted lid for insula brazier cookery.", { goodId: "pottery" }],
  ["mortarium_bowl", "Culinary Mortarium", "Mortarium", "drink", "Cookware", "common", -300, 600, 8, 1.6, "Heavy gritted-clay pouring bowl with stone pestle for grinding garlic, herbs, and spices.", { goodId: "pottery" }],
  ["impasto_pitcher", "Iron Age Impasto Jug", "Urceus Impasto", "drink", "Archaic Pottery", "common", -1000, -550, 5, 1.1, "Hand-coiled dark burnished clay pitcher made by early Latian hill-village potters.", { goodId: "pottery" }],
  ["blown_glass_beaker", "Alexandrian Glass Beaker", "Calix Vitreus", "drink", "Luxury Glass", "rare", -50, 500, 36, 0.28, "Translucent turquoise footed glass cup blown by Syrian and Alexandrian glassmasters.", { stackable: true, maxStack: 6, goodId: "luxuries" }],
  ["pewter_flagon", "Medieval Pewter Flagon", "Boccale di Peltro", "drink", "Medieval Tavern", "uncommon", 700, 1450, 22, 0.95, "Hinged-lid medieval Roman osteria wine flagon poured along the Campo de' Fiori.", { consumable: { hp: 6, stamina: 24, verb: "Drink" }, goodId: "wine" }],

  // ======================== 6. TOOLS & CRAFT EQUIPMENT (24) ========================
  ["smithing_hammer", "Faber Forging Hammer", "Malleus Fabrilis", "tools", "Smithing", "common", -753, 1450, 22, 1.8, "Ash-handled cross-peen iron hammer swung in every Roman fabrica ferraria.", { goodId: "metal" }],
  ["forging_tongs", "Blacksmith Tongs", "Forcipes", "tools", "Smithing", "common", -753, 1450, 24, 1.5, "Long hinged iron pincers built to grip white-hot sword blades straight from the charcoal hearth.", { goodId: "metal" }],
  ["anvil_portable", "Horned Bench Anvil", "Incus Parva", "tools", "Smithing", "uncommon", -600, 1450, 68, 7.5, "Forged iron horned armorer's and jeweler's anvil seated on an oak stump.", { goodId: "metal" }],
  ["carpenter_adze", "Lignarius Iron Adze", "Ascia", "tools", "Woodworking", "common", -800, 1450, 20, 1.3, "Curved transverse timber-shaping blade used to dress ship frames and house rafters.", { goodId: "metal" }],
  ["roman_bow_saw", "Tensioned Bow-Saw", "Serra Lignaria", "tools", "Woodworking", "common", -500, 1450, 26, 1.2, "H-frame carpenter's saw tensioned with twisted hemp cord and wooden toggle.", { goodId: "timber" }],
  ["mason_chisel_mallet", "Stonecutter's Mallet", "Malleus et Scalprum", "tools", "Masonry", "common", -600, 1450, 22, 1.4, "Turned hardwood carving mallet paired with a forged iron point chisel for travertine and marble.", { goodId: "stone" }],
  ["plumb_bob_groma", "Surveyor's Groma", "Groma Agrimensoris", "tools", "Surveying", "rare", -400, 550, 96, 1.9, "Brass cross-staff with four hanging plumb-bobs used to lay out Rome's straight roads and aqueducts."],
  ["bread_peel", "Baker's Bread Peel", "Pala Pistoria", "tools", "Baking", "common", -400, 1450, 10, 1.1, "Long flat oak oven paddle used in pistrina to slide fresh loaves onto scorching brick hearths."],
  ["hand_quern", "Basalt Rotary Quern", "Mola Manuaria", "tools", "Milling", "common", -400, 1450, 32, 6.2, "Paired volcanic basalt millstones turned by hand to grind daily wheat rations in camp and kitchen.", { goodId: "stone" }],
  ["iron_sickle", "Falx Messoria Sickle", "Falx Messoria", "tools", "Farming", "common", -753, 1450, 16, 0.7, "Curved forged-iron grain sickle for reaping golden Campagna wheat harvests."],
  ["pruning_knife", "Vineyard Falx Knife", "Falx Vinitoria", "tools", "Viticulture", "common", -600, 1450, 14, 0.55, "Hooked billhook with rear spur crafted specially for Roman vine-dressers."],
  ["iron_spade", "Legionary Spade", "Pala Militaris", "tools", "Engineering", "common", -300, 1450, 18, 1.7, "Iron-shod oak entrenching shovel used nightly by legions to dig fortified camp ditches."],
  ["cobbler_awl", "Cobbler's Awl & Knife", "Subula Sutoris", "tools", "Leatherwork", "common", -600, 1450, 14, 0.35, "Bone-handled stitching awl and crescent leather-cutting knife from a caligae workshop."],
  ["wool_shears", "Bronze Spring Shears", "Forfices", "tools", "Textiles", "common", -500, 1450, 18, 0.45, "Single-piece U-spring Roman shears used by Sabine shepherds, fullers, and tailors."],
  ["loom_shuttle", "Bone Shuttle & Spindle", "Radius et Fusus", "tools", "Weaving", "common", -1000, 1450, 12, 0.25, "Carved bone weaving shuttle wound with madder yarn alongside a clay-weighted drop spindle."],
  ["butcher_cleaver", "Lanius Iron Cleaver", "Cultrum Lanionis", "tools", "Butchery", "common", -500, 1450, 20, 1.05, "Broad rectangular forged iron butcher's blade from the Macellum meat stalls."],
  ["fish_creel", "Wicker Fish Creel", "Corbis Piscatoria", "tools", "Fishing", "common", -1000, 1450, 11, 0.65, "Hinged woven willow river basket packed with fresh Tiber catch.", { goodId: "fish" }],
  ["bronze_ladle", "Thermopolium Ladle", "Simpulum Aeneum", "tools", "Kitchen", "common", -400, 600, 15, 0.4, "Deep-bowled bronze serving ladle with swan-neck hook for wine and hot lentil stews."],
  ["balance_scales", "Argentarius Coin Balance", "Libra Argentarii", "tools", "Banking", "rare", -400, 1450, 74, 0.75, "Precision suspended brass beam scale used by Forum bankers to weigh gold aurei and silver denarii."],
  ["steelyard_scale", "Roman Statera Steelyard", "Statera", "tools", "Mercantile", "uncommon", -200, 1450, 52, 1.2, "Graduated bronze balance bar with sliding counterweight standard across Roman markets."],
  ["porter_yoke", "Porter's Shoulder Yoke", "Ferculum", "tools", "Transport", "common", -1000, 1450, 12, 1.5, "Curved ash carrying yoke fitted with coiled hemp slings for Emporium dock porters."],
  ["potter_rib_mold", "Figulus Lamp Mold", "Forma Lucernae", "tools", "Pottery", "common", -300, 550, 16, 0.9, "Two-part carved terracotta mold and wooden smoothing rib for mass-producing oil lamps."],
  ["shepherd_crook", "Pastor Pedum Crook", "Pedum", "tools", "Pastoral", "common", -1000, 1450, 8, 0.85, "Curved seasoned ash shepherd's staff carried along the Palatine pastures and transhumance trails."],
  ["iron_pickaxe", "Quarryman's Pickaxe", "Dolabra Fossoria", "tools", "Quarrying", "common", -600, 1450, 24, 2.3, "Double-ended iron stone-breaking pick forged for Tibur travertine quarries and road crews."],

  // ======================== 7. CLOTHING, GARMENTS & ACCESSORIES (18) ========================
  ["toga_praetexta", "Toga Praetexta", "Toga Praetexta", "clothing", "Senatorial Robe", "imperial", -509, 450, 260, 2.4, "Folded ivory wool toga bordered in Tyrian purple — the unmistakable civic badge of senators and magistrates.", { goodId: "cloth" }],
  ["wool_tunic", "Belted Wool Tunica", "Tunica Clava", "clothing", "Everyday Attire", "common", -753, 600, 24, 0.9, "Everyday Roman wool tunic woven with vertical madder stripes and belted at the waist.", { goodId: "cloth" }],
  ["matron_stola", "Matron's Stola & Palla", "Stola et Palla", "clothing", "Matron Attire", "uncommon", -400, 450, 84, 1.3, "Pleated madder-and-saffron matron's gown draped with an indigo wool palla mantle.", { goodId: "cloth" }],
  ["sagum_cloak", "Legionary Sagum Cloak", "Sagum", "clothing", "Military Cloak", "common", -300, 550, 46, 1.6, "Heavy coarse crimson wool military cloak pinned at the right shoulder against rain and night frost.", { goodId: "cloth" }],
  ["cucullus_hood", "Rainproof Cucullus", "Cucullus", "clothing", "Travel Hood", "common", -800, 1450, 26, 0.95, "Thick fulled brown wool hooded shoulder-capelet favored by travelers, shepherds, and carters.", { goodId: "cloth" }],
  ["leather_calcei", "Senatorial Red Calcei", "Calcei Patricii", "clothing", "Footwear", "rare", -400, 450, 115, 0.85, "High-laced crimson patrician leather shoes fastened with black thongs and ivory crescent lunulae."],
  ["straw_petasus", "Woven Straw Petasus", "Petasus", "clothing", "Sun Hat", "common", -600, 1450, 8, 0.25, "Broad-brimmed woven reed sun-hat worn by vine-dressers, messengers, and summer travelers."],
  ["gold_fibula", "Gold Crossbow Fibula", "Fibula Aurea", "clothing", "Jewelry", "imperial", 200, 550, 320, 0.14, "Heavy hinged imperial gold cloak clasp with onion finials awarded to senior commanders and prefects.", { goodId: "luxuries" }],
  ["bronze_fibula", "Bronze Bow Fibula", "Fibula Aenea", "clothing", "Brooch", "common", -1000, 400, 18, 0.08, "Spiral-spring cast bronze safety brooch worn across Iron Age and Republican Rome."],
  ["gold_signet_ring", "Gold Signet Ring", "Anulus Aureus", "clothing", "Signet Ring", "imperial", -300, 1450, 280, 0.04, "Equestrian gold ring set with a carved red carnelian intaglio for stamping legal wax seals.", { goodId: "luxuries" }],
  ["bulla_amulet", "Golden Bulla Amulet", "Bulla Aurea", "clothing", "Heirloom", "rare", -600, 400, 140, 0.09, "Lentoid embossed protective gold neck locket worn by freeborn Roman youths until coming of age."],
  ["ivory_hairpins", "Ivory Comb & Hairpins", "Pecten et Acus", "clothing", "Vanity", "uncommon", -400, 600, 34, 0.15, "Double-toothed carved ivory dressing comb paired with gold-and-pearl ornamental hairpins."],
  ["amber_necklace", "Baltic Amber Necklace", "Monile Sucinum", "clothing", "Jewelry", "rare", -200, 550, 190, 0.18, "Glowing translucent honey-amber bead strand brought south from the northern sea along the Amber Road.", { goodId: "luxuries" }],
  ["emerald_earrings", "Emerald & Pearl Earrings", "Inaures Smaragdinae", "clothing", "Jewelry", "imperial", -100, 550, 270, 0.05, "Paired Roman gold crescent earrings hung with Egyptian emeralds and Red Sea pearls.", { goodId: "luxuries" }],
  ["silver_mirror", "Silver Speculum Mirror", "Speculum Argenteum", "clothing", "Vanity", "rare", -300, 550, 135, 0.45, "Highly polished silver disc hand mirror chased with a golden wreath rim and turned handle.", { goodId: "luxuries" }],
  ["leather_satchel", "Wayfarer's Leather Pera", "Pera Coriacea", "clothing", "Bag", "common", -753, 1450, 28, 0.65, "Supple buckled ox-hide shoulder satchel for carrying tablets, coins, and road rations."],
  ["medieval_surcoat", "Baronial Fur Surcoat", "Sopravveste Baronale", "clothing", "Medieval Noble", "rare", 1000, 1450, 210, 1.7, "Crimson medieval Roman noble surcoat trimmed in white ermine and gold baronial embroidery.", { goodId: "cloth" }],
  ["pilgrim_badge", "St. Peter Pilgrim Badge", "Signum Peregrini", "clothing", "Medieval Token", "common", 900, 1450, 12, 0.06, "Cast lead scallop badge of the crossed keys pinned to caps by pilgrims visiting St. Peter's."],

  // ======================== 8. COINAGE, TOKENS & TRADE GOODS (18) ========================
  ["purse", "Roman Coin Purse", "Marsupium", "currency", "Coin Pouch", "common", -625, 1450, 12, 0.25, "Drawstring leather coin pouch jingling with daily earnings and market change.", { stackable: true, maxStack: 9999 }],
  ["gold_aureus", "Imperial Gold Aureus", "Aureus", "currency", "Gold Coin", "imperial", -46, 312, 400, 0.008, "Pure struck gold coin worth 25 silver denarii or 100 sestertii under the Principate.", { stackable: true, maxStack: 999 }],
  ["silver_denarius", "Silver Denarius", "Denarius Argenteus", "currency", "Silver Coin", "uncommon", -211, 275, 16, 0.004, "Iconic Roman silver coin worth 4 sestertii — roughly a day's skilled artisan pay.", { stackable: true, maxStack: 999 }],
  ["brass_sestertius", "Orichalcum Sestertius", "Sestertius", "currency", "Brass Coin", "common", -23, 275, 4, 0.025, "Large gleaming warm-brass Imperial coin — the standard unit of Roman accounting (HS).", { stackable: true, maxStack: 999 }],
  ["copper_as", "Struck Copper As", "As Aereus", "currency", "Copper Coin", "common", -211, 300, 1, 0.011, "Everyday ruddy copper small change — two asses buy a fresh loaf, one pays the bath entry.", { stackable: true, maxStack: 999 }],
  ["gold_solidus", "Constantinian Solidus", "Solidus Aureus", "currency", "Late Gold Coin", "imperial", 312, 1100, 420, 0.0045, "High-purity 4.5-gram gold coin introduced by Constantine that stabilized Mediterranean trade for centuries.", { stackable: true, maxStack: 999 }],
  ["aes_rude", "Archaic Aes Rude Bronze", "Aes Rude", "currency", "Weighed Bronze", "common", -625, -280, 8, 0.35, "Rough cast early-Roman bronze weight lumps traded by balance before struck coinage.", { stackable: true, maxStack: 99 }],
  ["aes_grave", "Cast Aes Grave As", "Aes Grave", "currency", "Cast Bronze Coin", "uncommon", -280, -211, 12, 0.32, "Heavy cast Republican bronze pound coin stamped with two-faced Janus and a ship's prow.", { stackable: true, maxStack: 99 }],
  ["medieval_denari", "Roman Senate Denari", "Provisini del Senato", "currency", "Medieval Coin", "uncommon", 550, 1450, 16, 0.004, "Medieval silver provisini struck by the Roman Commune alongside gleaming Italian gold florins.", { stackable: true, maxStack: 999 }],
  ["salt_cake", "Via Salaria Salt Cake", "Salarium", "currency", "Barter Commodity", "common", -1000, 550, 6, 1.2, "Pressed crystalline salt block bound in Tiber reeds — the ancient wealth of Rome's Salt Road.", { stackable: true, maxStack: 20, goodId: "goods" }],
  ["annona_token", "Tessera Frumentaria", "Tessera Frumentaria", "currency", "State Token", "rare", -123, 536, 48, 0.06, "Stamped lead state grain-dole entitlement token redeemed monthly at the Porticus Minucia."],
  ["arena_tessera", "Colosseum Seat Tessera", "Tessera Amphitheatri", "currency", "Event Ticket", "uncommon", 80, 440, 24, 0.03, "Carved ivory amphitheatre admission ticket incised with gate archway and tier number."],
  ["silver_ingot", "Treasury Silver Ingot", "Later Argenteus", "currency", "Bullion", "imperial", -300, 1450, 450, 1.6, "Stamped trapezoidal Roman bullion bar cast for provincial payrolls and imperial reserves.", { stackable: true, maxStack: 10, goodId: "metal" }],
  ["copper_oxhide_ingot", "Bronze Trade Ingot", "Aes Cyprium", "currency", "Foundry Metal", "uncommon", -1000, 600, 64, 4.5, "Four-eared cast reddish-copper foundry ingot shipped from Cyprus and Etruria.", { stackable: true, maxStack: 8, goodId: "metal" }],
  ["tyrian_purple_dye", "Tyrian Murex Purple", "Purpura Tyria", "currency", "Imperial Dye", "imperial", -400, 650, 340, 0.4, "Sealed alabaster pot of priceless Phoenician murex-shell purple reserved for imperial trim.", { stackable: true, maxStack: 6, goodId: "luxuries" }],
  ["madder_dye_bundle", "Madder & Saffron Skeins", "Lana Tincta", "currency", "Dyed Yarn", "common", -600, 1450, 22, 0.7, "Tied skeins of freshly dyed crimson madder, golden saffron, and woad blue wool.", { stackable: true, maxStack: 12, goodId: "cloth" }],
  ["silk_bolt", "Serica Silk Bolt", "Sericum", "currency", "Eastern Luxury", "imperial", -50, 1450, 310, 1.2, "Rolled shimmering turquoise-and-gold eastern silk traded from Alexandria and Palmyra.", { stackable: true, maxStack: 6, goodId: "luxuries" }],
  ["frankincense_chest", "Arabian Incense Casket", "Arcula Turis", "currency", "Exotic Resin", "rare", -300, 1450, 145, 1.1, "Inlaid cedar spice chest brimming with fragrant golden frankincense and crimson myrrh tears.", { goodId: "luxuries" }],

  // ======================== 9. WRITING, SCROLLS & CIVIC RECORDS (14) ========================
  ["tablet", "Wax Pugillares Tablet", "Tabulae Ceratae", "writing", "Notebook", "common", -625, 650, 8, 0.35, "Hinged double wooden wax notebook paired with a pointed bronze stylus for accounts and errands.", { goodId: "books" }],
  ["papyrus_scroll", "Volumen Papyrus Scroll", "Volumen Papyri", "writing", "Book Scroll", "uncommon", -400, 600, 24, 0.3, "Egyptian papyrus book-roll wound on twin turned cedar rods with hanging crimson title tag.", { stackable: true, maxStack: 10, goodId: "books" }],
  ["scroll_case_capsa", "Leather Scroll Capsa", "Capsa Libraria", "writing", "Library Case", "rare", -300, 550, 68, 1.5, "Strapped cylindrical leather book-bucket holding five annotated scrolls for senators and advocates.", { goodId: "books" }],
  ["parchment_codex", "Bound Parchment Codex", "Codex Membranaceus", "writing", "Bound Book", "rare", 100, 1450, 95, 1.1, "Crimson leather-bound vellum codex fitted with gilt bosses and brass corner clasps.", { goodId: "books" }],
  ["inkwell_reed_pen", "Bronze Inkwell & Calamus", "Atramentarium et Calamus", "writing", "Scribe Kit", "common", -400, 1450, 16, 0.35, "Cylindrical bronze soot-ink pot paired with a sharpened Nile reed writing pen.", { goodId: "books" }],
  ["wax_seal", "Crimson Signet Favour", "Sigillum Cerae", "writing", "Civic Seal", "uncommon", -500, 1450, 20, 0.08, "Stamped scarlet wax seal on ribbon attesting patronage, introduction, or safe passage."],
  ["gossip_scroll", "Street Broadsheet", "Acta Diurna", "writing", "News Note", "common", -100, 1450, 6, 0.1, "Twine-bound street broadsheet of Forum decrees, circus odds, and Subura whispers.", { stackable: true, maxStack: 12 }],
  ["military_diploma", "Bronze Military Diploma", "Diploma Militare", "writing", "Citizenship Deed", "imperial", 50, 350, 180, 0.65, "Wired twin engraved bronze tablets certifying honorable discharge and Roman citizenship."],
  ["tally_stick", "Notched Oak Tally Stick", "Taleae Ligneae", "writing", "Archaic Ledger", "common", -1000, 1450, 3, 0.25, "Seasoned carved oak counting rod deeply notched to record grain debts and salt exchanges."],
  ["abacus_roman", "Pocket Bronze Abacus", "Abacus Aeneus", "writing", "Calculator", "rare", -200, 600, 58, 0.35, "Slotted brass pocket plate with sliding beads for swift commercial reckoning in sestertii."],
  ["parchment_charter", "Papal Sealed Charter", "Bulla et Charta", "writing", "Medieval Deed", "rare", 600, 1450, 130, 0.35, "Rolled medieval vellum estate grant hung with a heavy circular lead Papal bulla on crimson cord."],
  ["illuminated_psalter", "Illuminated Psalter Quire", "Psalterium Illuminatum", "writing", "Manuscript", "imperial", 550, 1450, 220, 0.45, "Gold-leaf, vermilion, and ultramarine medieval manuscript leaf penned in a Roman abbey scriptorium.", { goodId: "books" }],
  ["city_map_forma", "Forma Urbis Marble Plan", "Forma Urbis Romae", "writing", "Cartography", "imperial", 200, 1450, 260, 2.8, "Engraved Carrara marble street-plan tablet incised with Rome's avenues and Flavian Amphitheatre."],
  ["legal_edict_bronze", "Bronze Senate Lex Plaque", "Tabula Legis", "writing", "Civic Decree", "rare", -450, 550, 140, 2.4, "Pedimented bronze plaque engraved with gilded senatorial statutes for public posting."],

  // ======================== 10. BATH, MEDICINE, HERBS & ALCHEMY (16) ========================
  ["bronze_strigil", "Bath Strigil & Aryballos", "Strigilis et Aryballos", "medicine", "Thermae Kit", "common", -264, 536, 18, 0.45, "Curved bronze skin-scraper ringed to a sea-green oil flask — mandatory kit for Rome's public thermae."],
  ["surgical_scalpel", "Medicus Scalpel & Forceps", "Scalpellum Chirurgicum", "medicine", "Surgery", "rare", -300, 600, 64, 0.22, "Steel-bladed bronze surgical knife paired with precision physician's forceps.", { goodId: "metal" }],
  ["apothecary_mortar", "Marble Mortar & Pestle", "Mortarium Medici", "medicine", "Apothecary", "uncommon", -500, 1450, 36, 2.1, "Turned white marble grinding bowl filled with freshly crushed healing herbs."],
  ["theriac_vial", "Phial of Theriac Antidote", "Theriaca Andromachi", "medicine", "Elixir", "rare", -100, 1450, 54, 0.25, "Wax-sealed emerald glass phial of compound imperial antidote brewed from sixty rare botanicals.", { stackable: true, maxStack: 6, consumable: { hp: 16, stamina: 50, verb: "Drink" }, goodId: "luxuries" }],
  ["dried_herbs_bundle", "Silphium & Rosemary", "Herbae Salutares", "medicine", "Botanicals", "common", -1000, 1450, 8, 0.2, "Aromatic tied bouquet of healing rosemary, sage, and wild scarlet poppies.", { stackable: true, maxStack: 16, consumable: { hp: 5, stamina: 18, verb: "Steep" }, goodId: "produce" }],
  ["linen_bandages", "Surgeon's Linen Bandage", "Fascia Linea", "medicine", "First Aid", "common", -600, 1450, 6, 0.2, "Neatly rolled bleached linen field dressing pinned with a bronze clasp.", { stackable: true, maxStack: 12, consumable: { hp: 10, verb: "Apply" }, goodId: "cloth" }],
  ["opium_poppy_jar", "Poppy & Willow Salve", "Unguentum Papaveris", "medicine", "Ointment", "uncommon", -300, 1450, 24, 0.4, "Glazed apothecary pot of soothing willow-bark and poppy-seed poultice.", { stackable: true, maxStack: 8, consumable: { hp: 12, verb: "Apply" } }],
  ["saffron_pouch", "Saffron Spice Pouch", "Crocus Cilicium", "medicine", "Spice", "rare", -300, 1450, 42, 0.15, "Stitched golden leather pouch spilling fragrant crimson Cilician saffron threads.", { stackable: true, maxStack: 10, goodId: "luxuries" }],
  ["alabaster_perfume", "Alabastron Myrrh Scent", "Alabastron", "medicine", "Perfume", "rare", -400, 550, 72, 0.35, "Banded honey-alabaster scent flask filled with pressed Arabian myrrh oil.", { goodId: "luxuries" }],
  ["pumice_sponge", "Bath Sponge & Pumice", "Spongia et Pumex", "medicine", "Hygiene", "common", -600, 1450, 5, 0.2, "Porous Mediterranean sea sponge paired with grey volcanic smoothing pumice."],
  ["cupping_vessel", "Bronze Cupping Vessel", "Cucurbitula", "medicine", "Medical Tool", "uncommon", -300, 600, 28, 0.35, "Bell-shaped hammered bronze physician's cupping vessel heated to draw out humors."],
  ["sulfur_pot", "Fuller's Sulfur Pot", "Sulphur et Creta", "medicine", "Workshop Mineral", "common", -500, 1450, 9, 0.9, "Clay workshop pot heaped with yellow volcanic sulfur and cleansing fuller's earth."],
  ["beehive_wax", "Golden Beeswax Cakes", "Cera Flava", "medicine", "Wax", "common", -1000, 1450, 7, 0.5, "Molded golden raw beeswax discs prized for writing tablets, salves, and sealing tapers.", { stackable: true, maxStack: 16 }],
  ["willow_tonic", "Herbal Fever Draught", "Decoctum Salicis", "medicine", "Tonic", "common", -800, 1450, 12, 0.45, "Corked pale terracotta bottle of bitter willow-bark and mint restorative tonic.", { stackable: true, maxStack: 8, consumable: { hp: 12, stamina: 35, verb: "Drink" } }],
  ["rose_water_flask", "Rosewater Sprinkler", "Aqua Rosacea", "medicine", "Essence", "uncommon", -200, 1450, 26, 0.35, "Long-necked bulbous glass sprinkler steeped with fragrant Campanian rose petals.", { stackable: true, maxStack: 8, consumable: { hp: 6, stamina: 25, verb: "Refresh with" }, goodId: "luxuries" }],
  ["incense_resins", "Myrrh & Spikenard Bowl", "Murra et Nardus", "medicine", "Aromatics", "rare", -400, 1450, 48, 0.4, "Footed brass dish holding aromatic translucent amber myrrh and Indian spikenard chunks.", { goodId: "luxuries" }],

  // ======================== 11. RELIGION, RITUAL, GAMES & CULTURE (16) ========================
  ["laurel_wreath", "Triumphal Laurel Wreath", "Corona Triumphalis", "culture", "Honor Crown", "imperial", -509, 500, 360, 0.35, "Gilded bay-laurel victory crown tied with crimson ribbon — supreme emblem of a Roman Triumph."],
  ["civic_oak_crown", "Corona Civica Oak Crown", "Corona Civica", "culture", "Military Honor", "imperial", -450, 450, 320, 0.3, "Woven oak-leaf and golden acorn crown awarded only to a soldier who saved a fellow citizen's life."],
  ["bronze_patera", "Bronze Libation Patera", "Patera Sacra", "culture", "Ritual Dish", "uncommon", -753, 420, 44, 0.6, "Shallow embossed ritual pouring dish with central boss used to offer wine at temple altars."],
  ["incense_acerra", "Swinging Bronze Censer", "Turibulum", "culture", "Ritual Censer", "rare", -400, 1450, 76, 1.1, "Chained gilded-bronze incense thurible glowing with fragrant hot embers."],
  ["lar_figurine", "Household Lar Statuette", "Lar Familiaris", "culture", "Shrine Idol", "rare", -600, 420, 92, 0.85, "Dancing bronze household guardian statuette holding a raised golden rhyton horn and patera."],
  ["votive_terracotta", "Terracotta Votive Bust", "Donarium Fictile", "culture", "Votive", "common", -753, 420, 10, 0.75, "Molded painted clay offering dedicated at healing shrines and crossroads compita."],
  ["roman_oil_lamp", "Terracotta Lucerna Lamp", "Lucerna Fictilis", "culture", "Lighting", "common", -500, 800, 5, 0.3, "Molded red-slip clay oil lamp with volute nozzle casting a warm golden hearth flame.", { stackable: true, maxStack: 10, goodId: "pottery" }],
  ["bronze_lantern", "Watchman's Bronze Lantern", "Lanterna Aenea", "culture", "Lighting", "uncommon", -300, 1450, 34, 0.95, "Caged cylindrical bronze night-watchman lantern fitted with translucent horn panes."],
  ["beeswax_candle", "Brass Candlestick & Taper", "Candelabrum et Cereus", "culture", "Lighting", "common", 250, 1450, 12, 0.55, "Lit golden beeswax taper mounted in a turned brass socket for basilicas and evening studies.", { stackable: true, maxStack: 10 }],
  ["lyre_cithara", "Roman Cithara Lyre", "Cithara", "culture", "Instrument", "rare", -600, 600, 110, 1.4, "Ivory-armed tortoiseshell musical lyre strung with gleaming taut strings for odes and banquets."],
  ["panpipes_syrinx", "Shepherd's Reed Syrinx", "Syrinx", "culture", "Instrument", "common", -1000, 1450, 9, 0.25, "Seven graduated river-cane pipes lashed in leather — heard on Roman hillsides since Iron Age times."],
  ["bone_dice_knucklebones", "Ivory Dice & Knucklebones", "Tesserae et Tali", "culture", "Games", "common", -1000, 1450, 6, 0.12, "Carved crimson-pipped bone dice beside astragali knucklebones tossed in every tavern and barracks."],
  ["latrunculi_board", "Latrunculi Game Set", "Ludus Latrunculorum", "culture", "Board Game", "uncommon", -200, 600, 38, 1.3, "Checkered marble strategy board with white and obsidian pawns — the favored tactical game of legionaries."],
  ["tragic_mask", "Theatre Persona Mask", "Persona Tragica", "culture", "Theatre", "uncommon", -300, 550, 32, 0.65, "Painted terracotta Roman stage mask crowned with a high onkos wig for Pompey's Theatre."],
  ["wooden_spinning_top", "Child's Spinning Top", "Turbo Ligneus", "culture", "Toy", "common", -500, 1450, 3, 0.15, "Turned ash wood top striped in madder and woad spun by children across marble porticoes."],
  ["rosary_cross", "Reliquary Pectoral Cross", "Crux Reliquiaria", "culture", "Medieval Relic", "rare", 550, 1450, 125, 0.18, "Hinged gilded-bronze medieval Roman pectoral cross set with a glowing carnelian cabochon."],

  // ======================== 12. MATERIALS, CARGO & CITY PROPS (22) ========================
  ["marble_block", "Carrara Marble Ashlar", "Marmor Lunense", "cargo", "Building Stone", "uncommon", -100, 1450, 48, 18.0, "Chiseled white Luna marble ashlar fitted with a forged iron lewis lifting clamp.", { stackable: true, maxStack: 10, goodId: "stone" }],
  ["travertine_capital", "Corinthian Column Capital", "Capitulum Corinthium", "cargo", "Architectural", "rare", -200, 1450, 145, 22.0, "Sculpted travertine-and-marble column capital carved with acanthus foliage and corner volutes.", { goodId: "stone" }],
  ["terracotta_tegula", "Roof Tegula & Imbrex", "Tegula et Imbrex", "cargo", "Roofing", "common", -600, 1450, 6, 4.5, "Interlocking flanged terracotta Roman pan tile paired with its curved ridge imbrex.", { stackable: true, maxStack: 20, goodId: "stone" }],
  ["oak_timber_bundle", "Seasoned Oak Beams", "Trabes Querceae", "cargo", "Timber", "common", -1000, 1450, 18, 14.0, "Corded stack of squared Roman joinery timbers felled in the Apennine forests.", { stackable: true, maxStack: 10, goodId: "timber", propSource: "log-stack.glb" }],
  ["iron_nails_bundle", "Legionary Iron Nails", "Clavi Ferrei", "cargo", "Hardware", "common", -500, 1450, 12, 1.4, "Tied bundle of heavy square-shanked forged iron spikes for bridge timbering and siegeworks.", { stackable: true, maxStack: 20, goodId: "metal" }],
  ["charcoal_sack", "Oak Charcoal Basket", "Carbones", "cargo", "Fuel", "common", -1000, 1450, 4, 3.2, "Wicker hod heaped with dense oak lump charcoal for forges, hypocausts, and braziers.", { stackable: true, maxStack: 16, goodId: "fuel" }],
  ["grain_modius", "Bronze-Bound Grain Modius", "Modius Frumenti", "cargo", "Measure", "uncommon", -400, 600, 26, 6.8, "Official bronze-hooped wooden grain bucket holding 8.75 liters of wheat with leveling strickle.", { goodId: "grain" }],
  ["wool_fleece_bale", "Raw Sabine Wool Bale", "Vellus Lanae", "cargo", "Textiles", "common", -1000, 1450, 16, 4.8, "Plump corded bale of sheared creamy Sabine highland wool ready for the fullonica.", { stackable: true, maxStack: 10, goodId: "cloth" }],
  ["leather_hides", "Tanned Ox-Hide Rolls", "Coria Bovina", "cargo", "Leather", "common", -1000, 1450, 22, 3.6, "Supple rolled oak-bark-tanned leather hides from the Trastevere tanneries.", { stackable: true, maxStack: 10, goodId: "cloth" }],
  ["hemp_rope_coil", "Harbor Hemp Hawser", "Funis Cannabinus", "cargo", "Rigging", "common", -800, 1450, 10, 2.4, "Neatly coiled thick golden hemp ship's rope for Ostian cranes and Tiber barges.", { stackable: true, maxStack: 12, goodId: "goods" }],
  ["brass_door_key", "Roman Bronze Rotary Key", "Clavis Aenea", "cargo", "Household", "common", -300, 1450, 14, 0.14, "Ornate ring-bowed warded bronze key guarding a domus atrium door or wine cellar."],
  ["iron_strongbox", "Iron-Bound Arca Chest", "Arca Ferrata", "cargo", "Furniture", "rare", -300, 1450, 160, 14.0, "Heavy oak household money strongbox banded in forged iron with brass keyhole escutcheon."],
  ["folding_sella", "Sella Curulis Stool", "Sella Curulis", "cargo", "Magistrate Seat", "imperial", -509, 500, 290, 5.2, "Ivory-inlaid crossed-leg folding chair topped with a Tyrian velvet cushion — seat of consuls and praetors."],
  // --- Items that are the city's own street props (`.glb`), modelled again as items ---
  ["bronze_brazier", "Tripod Coal Brazier", "Focus Aereus", "cargo", "City Prop", "uncommon", -650, 550, 64, 9.5, "Sculpted bronze three-legged temple and atrium coal brazier glowing with warm embers.", { propSource: "brazier-tripod.glb" }],
  ["market_basket", "Market Produce Baskets", "Corbes Mercatus", "cargo", "City Prop", "common", -800, 1450, 14, 3.8, "Clustered woven street-market baskets brimming with fresh seasonal produce.", { goodId: "produce", propSource: "produce-baskets.glb" }],
  ["olive_urn", "Terracotta Olive Urn", "Urna Olearia", "cargo", "City Prop", "uncommon", -600, 1450, 38, 12.0, "Monumental molded garden and courtyard terracotta urn planted with clipped Mediterranean olive.", { propSource: "urn-olive.glb" }],
  ["votive_altar_mini", "Travertine Votive Altar", "Ara Votiva", "cargo", "City Prop", "rare", -700, 420, 120, 28.0, "Molded stone sanctuary altar carved with bolster volutes for incense and libations.", { propSource: "votive-altar.glb" }],
  ["wicker_beehive", "Campagna Straw Beehive", "Alveare", "cargo", "City Prop", "common", -1000, 1450, 22, 4.2, "Coiled straw skep hives tended along the villa rustica orchards for honey and beeswax.", { propSource: "beehives.glb" }],
  ["amphora_crate", "Export Amphora Stack", "Amphorae Emporii", "cargo", "City Prop", "uncommon", -800, 1000, 54, 16.0, "Bundled Emporium river-dock cargo cluster of terracotta wine and oil amphorae.", { goodId: "wine", propSource: "amphorae.glb" }],
  ["cargo_handcart", "Porter's Handcart", "Plaustrum Manuale", "cargo", "City Prop", "uncommon", -800, 1450, 68, 19.0, "Spoked timber two-wheel street handcart nimble enough for Rome's narrow daytime alleys.", { propSource: "handcart.glb" }],
  ["harbor_corbita_model", "Corbita Merchantman Deed", "Navis Corbita", "cargo", "City Prop", "imperial", -650, 550, 520, 0.5, "Bill of lading and miniature guild model of a round-hulled Ostian grain freighter.", { propSource: "corbita.glb" }],
  ["equestrian_bronze_mini", "Imperial Equestrian Bronze", "Statua Equestris", "cargo", "City Prop", "imperial", -300, 1450, 480, 12.0, "Gilded bronze imperial horse-and-rider tribute modeled after Forum honorary monuments.", { propSource: "statue-equestrian.glb" }],
];

export const ROMAN_ITEMS: readonly RomanItemDef[] = RAW_ITEMS.map(
  ([id, name, latin, category, subcategory, rarity, eraFrom, eraTo, valueAs, weightKg, note, extra]) => ({
    id,
    name,
    latin,
    category,
    subcategory,
    rarity,
    eraFrom,
    eraTo,
    valueAs,
    weightKg,
    stackable: extra?.stackable ?? false,
    maxStack: extra?.maxStack ?? (extra?.stackable ? 16 : 1),
    consumable: extra?.consumable,
    combatKind: extra?.combatKind,
    goodId: extra?.goodId,
    propSource: extra?.propSource ?? "Sculpted 3D Asset",
    note,
  })
);

export type RomanItemId = (typeof RAW_ITEMS)[number][0];

export const ROMAN_ITEM_BY_ID: Record<string, RomanItemDef> = Object.fromEntries(
  ROMAN_ITEMS.map((item) => [item.id, item])
);

export interface ItemAtlasCell {
  index: number;
  col: number;
  row: number;
}

export const ROMAN_ITEM_ATLAS_CELL: Record<string, ItemAtlasCell> = Object.fromEntries(
  ROMAN_ITEMS.map((item, index) => [
    item.id,
    { index, col: index % ROMAN_ITEM_ATLAS.cols, row: Math.floor(index / ROMAN_ITEM_ATLAS.cols) },
  ])
);

export function isRomanItemId(id: string): boolean {
  return id in ROMAN_ITEM_BY_ID;
}

export function getItemAtlasCell(id: string): ItemAtlasCell | null {
  return ROMAN_ITEM_ATLAS_CELL[id] ?? null;
}

export function romanItemsForYear(year: number): RomanItemDef[] {
  const yr = Math.round(year);
  return ROMAN_ITEMS.filter((it) => yr >= it.eraFrom && yr <= it.eraTo);
}

/** Formats base Imperial `as` value in historically accurate period currency or Iron Age barter. */
export function formatRomanItemPrice(valueAs: number, year: number): string {
  const yr = Math.round(year);
  if (yr < -625) {
    if (valueAs <= 4) return "1 spelt measure";
    if (valueAs <= 16) return `${Math.max(1, Math.round(valueAs / 6))} salt cake${Math.round(valueAs / 6) === 1 ? "" : "s"}`;
    return `${Math.max(2, Math.round(valueAs / 10))} bronze barter rings`;
  }
  if (yr < -211) {
    return `${Math.max(1, Math.round(valueAs))} aes`;
  }
  if (yr < 312) {
    if (valueAs >= 400) return `${(valueAs / 400).toFixed(valueAs % 400 === 0 ? 0 : 1)} aurei`;
    if (valueAs >= 32) return `${Math.round(valueAs / 4)} HS`;
    if (valueAs >= 8) return `${(valueAs / 4).toFixed(valueAs % 4 === 0 ? 0 : 1)} HS`;
    return `${valueAs} as${valueAs === 1 ? "" : "ses"}`;
  }
  if (yr < 550) {
    if (valueAs >= 280) return `${(valueAs / 400).toFixed(1)} solidi`;
    return `${Math.max(1, Math.round(valueAs * 12))} nummi`;
  }
  // Medieval Rome (>= 550 CE): denari, soldi (12 denari), lire (240 denari)
  if (valueAs >= 120) return `${(valueAs / 120).toFixed(1)} lire`;
  if (valueAs >= 12) return `${Math.round(valueAs / 6)} soldi`;
  return `${Math.max(1, Math.round(valueAs * 2))} denari`;
}

// Direct map for livingWorld.ts trade tool IDs & economy goods
const TRADE_TOOL_TO_ITEM: Record<string, string> = {
  "tool-pistrinum": "bread_peel",
  "tool-fornaio": "bread_peel",
  "tool-thermopolium": "bronze_ladle",
  "tool-caupona": "sabine_wine_jug",
  "tool-osteria": "pewter_flagon",
  "tool-faber": "smithing_hammer",
  "tool-fabbro": "forging_tongs",
  "tool-aerarius": "anvil_portable",
  "tool-aurifex": "balance_scales",
  "tool-orefice": "balance_scales",
  "tool-sutor": "cobbler_awl",
  "tool-calzolaio": "cobbler_awl",
  "tool-fullonica": "sulfur_pot",
  "tool-tinctor": "madder_dye_bundle",
  "tool-lanarius": "loom_shuttle",
  "tool-medicus": "surgical_scalpel",
  "tool-speziale": "apothecary_mortar",
  "tool-librarius": "inkwell_reed_pen",
  "tool-scriba": "tablet",
  "tool-notaio": "parchment_charter",
  "tool-argentarius": "balance_scales",
  "tool-cambiavalute": "balance_scales",
  "tool-figulus": "potter_rib_mold",
  "tool-marmorarius": "mason_chisel_mallet",
  "tool-lignarius": "roman_bow_saw",
  "tool-lanius": "butcher_cleaver",
  "tool-piscarius": "fish_creel",
  "annona-token": "annona_token",
  "bath-kit": "bronze_strigil",
  "porter-gear": "porter_yoke",
  "school-kit": "tablet",
  "child-amulet": "bulla_amulet",
  "child-iron": "bone_dice_knucklebones",
  "child-sling": "funda",
  "gossip": "gossip_scroll",
};

const GOOD_TO_ITEM: Record<string, string> = {
  grain: "wheat_sheaf",
  flour: "flour_sack",
  bread: "bread",
  wine: "falernian_amphora",
  oil: "olive_oil_amphora",
  water: "water_hydria",
  fish: "tiber_mullet",
  meat: "lucanian_sausage",
  produce: "fresh_figs",
  cloth: "wool_tunic",
  pottery: "samian_bowl",
  metal: "iron_nails_bundle",
  timber: "oak_timber_bundle",
  stone: "marble_block",
  fuel: "charcoal_sack",
  books: "papyrus_scroll",
  luxuries: "frankincense_chest",
  goods: "market_basket",
};

const ICON_FALLBACK_TO_ITEM: Record<string, string> = {
  sword: "gladius_pompeii",
  dagger: "pugio",
  spear: "hasta",
  trident: "trident",
  axe: "dolabra",
  bow: "arcus",
  shield: "scutum_imperial",
  net: "retiarius_net",
  helmet: "galea_imperialis",
  cuirass: "lorica_segmentata",
  greaves: "cingulum_militare",
  boots: "caligae",
  bread: "bread",
  coins: "purse",
  tablet: "tablet",
  scroll: "papyrus_scroll",
  seal: "wax_seal",
  amphora: "falernian_amphora",
  wine: "wine_goblet",
  grain: "wheat_sheaf",
  water: "water_hydria",
  stone: "marble_block",
  sack: "flour_sack",
  satchel: "leather_satchel",
  laurel: "laurel_wreath",
  scales: "balance_scales",
  column: "travertine_capital",
};

/**
 * Resolves any player inventory ID, combat gear ID, quest load, resource good, or living-world
 * resident inventory item into its exact, era-appropriate 3D-rendered Roman prop icon ID.
 */
export function resolveItemIconId(opts: {
  id?: string;
  name?: string;
  goodId?: string;
  category?: string;
  icon?: string;
  year?: number;
}): string {
  const { id, name, goodId, icon, year } = opts;
  const yr = year !== undefined ? Math.round(year) : 120;

  // 1. Direct exact catalog ID match (covers all 240 items + all 33 combatCatalog IDs + purse/tablet/bread!)
  if (id && id in ROMAN_ITEM_BY_ID) {
    if (id === "bread" && yr < -300) return "spelt_cake";
    if (id === "tablet" && yr < -625) return "tally_stick";
    if (id === "tablet" && yr >= 600) return "parchment_charter";
    if (id === "purse" && yr < -625) return "salt_cake";
    return id;
  }

  // 2. Known trade tools, tokens & living-world IDs
  if (id && id in TRADE_TOOL_TO_ITEM) {
    if (id === "school-kit" && yr >= 550) return "illuminated_psalter";
    if (id === "child-amulet" && yr >= 400) return "wooden_spinning_top";
    return TRADE_TOOL_TO_ITEM[id];
  }

  // 3. Quest favours & prefixed IDs
  if (id?.startsWith("favour-")) return "wax_seal";
  if (id === "watch-gear") {
    if (yr < -625) return "bronze_spear_archaic";
    if (yr >= 550) return "medieval_kite_shield";
    if (yr >= 312) return "scutum_late_round";
    return "gladius_pompeii";
  }
  if (id === "attire") {
    if (yr >= 550) return "medieval_surcoat";
    if (name?.toLowerCase().includes("toga")) return "toga_praetexta";
    if (name?.toLowerCase().includes("stola")) return "matron_stola";
    return "wool_tunic";
  }
  if (id === "tablets") return yr >= 550 ? "parchment_charter" : "tablet";
  if (id === "sacred") {
    if (yr >= 550) return "illuminated_psalter";
    if (yr >= 313) return "beeswax_candle";
    return "bronze_patera";
  }
  if (id === "tunic" || id === "iron-cloak") return "wool_tunic";
  if (id === "iron-tool") {
    const low = (name ?? "").toLowerCase();
    if (low.includes("spear")) return "bronze_spear_archaic";
    if (low.includes("salt")) return "salt_cake";
    if (low.includes("bowl")) return "impasto_pitcher";
    if (low.includes("spindle")) return "loom_shuttle";
    return "shepherd_crook";
  }

  // 4. Keyword match on living-world item names (richer than generic good fallback!)
  if (name) {
    const low = name.toLowerCase();
    if (low.includes("spelt") || low.includes("hearth-cake")) return "spelt_cake";
    if (low.includes("sausage")) return "lucanian_sausage";
    if (low.includes("ham")) return "salted_ham";
    if (low.includes("boar")) return "roasted_boar_haunch";
    if (low.includes("garum")) return "garum_bottle";
    if (low.includes("mullet")) return "tiber_mullet";
    if (low.includes("mackerel") || low.includes("eel")) return "salted_mackerel";
    if (low.includes("oyster")) return "oysters_lucrine";
    if (low.includes("cheese")) return "pecorino_cheese";
    if (low.includes("fig")) return "fresh_figs";
    if (low.includes("pomegranate")) return "pomegranates";
    if (low.includes("apple")) return "orchard_apples";
    if (low.includes("grape")) return "grapes_cluster";
    if (low.includes("honey") || low.includes("mead")) return "honey_comb_jar";
    if (low.includes("mulsum")) return "mulsum_flask";
    if (low.includes("sabine") && low.includes("wine")) return "sabine_wine_jug";
    if (low.includes("oil lamp") || low.includes("lucerna")) return "roman_oil_lamp";
    if (low.includes("lantern")) return "bronze_lantern";
    if (low.includes("samian")) return "samian_bowl";
    if (low.includes("olla")) return "cooking_olla";
    if (low.includes("impasto")) return "impasto_pitcher";
    if (low.includes("olive oil") || low.includes("lamp oil")) return "oil_cruet";
    if (low.includes("myrrh") || low.includes("frankincense") || low.includes("cinnamon")) return "frankincense_chest";
    if (low.includes("glass")) return "blown_glass_beaker";
    if (low.includes("papyrus") || low.includes("scroll")) return "papyrus_scroll";
    if (low.includes("tablet")) return "tablet";
    if (low.includes("charcoal")) return "charcoal_sack";
    if (low.includes("salt")) return "salt_cake";
    if (low.includes("fibula")) return "bronze_fibula";
    if (low.includes("sickle")) return "iron_sickle";
    if (low.includes("quern")) return "hand_quern";
    if (low.includes("caligae")) return "caligae";
    if (low.includes("cloak")) return "sagum_cloak";
    if (low.includes("tunic")) return "wool_tunic";
    if (low.includes("nail")) return "iron_nails_bundle";
    if (low.includes("knife")) return "pugio";
    if (low.includes("tile")) return "terracotta_tegula";
    if (low.includes("strigil")) return "bronze_strigil";
    if (low.includes("bread") || low.includes("loaf")) return "bread";
    if (low.includes("flour") || low.includes("meal")) return "flour_sack";
    if (low.includes("wheat") || low.includes("grain") || low.includes("barley")) return "grain_modius";
    if (low.includes("wine")) return "falernian_amphora";
    if (low.includes("water") || low.includes("pitcher")) return "water_hydria";
    if (low.includes("timber") || low.includes("beam") || low.includes("plank") || low.includes("pole")) return "oak_timber_bundle";
    if (low.includes("stone") || low.includes("marble") || low.includes("travertine")) return "marble_block";
    if (low.includes("wool") || low.includes("fleece")) return "wool_fleece_bale";
    if (low.includes("hide") || low.includes("leather")) return "leather_hides";
  }

  // 5. Economy `goodId` mapping
  if (goodId && goodId in GOOD_TO_ITEM) {
    if (goodId === "bread" && yr < -300) return "spelt_cake";
    if (goodId === "pottery" && yr < -625) return "impasto_pitcher";
    if (goodId === "wine" && yr >= 700) return "oak_wine_barrel";
    return GOOD_TO_ITEM[goodId];
  }

  // 6. Fallback from legacy HUD `IconName`
  if (icon && icon in ICON_FALLBACK_TO_ITEM) {
    return ICON_FALLBACK_TO_ITEM[icon];
  }

  return "market_basket";
}
