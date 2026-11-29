// Central Tiny Glade Art Database — Character Wardrobe Shard `u13`
// R15 x Tiny Glade Roman Senatorial, Magisterial & Sacred Civic Wardrobe Set:
// `roman-senator-m` (Ordo Senatorius), `roman-leader-m` (Magistratus Curulis), `roman-priest-m` (Flamen / Collegium Vestae).

import type { BufferGeometry } from "three";
import { TgGeoBuilder } from "../kit/tgGeometryKit";
import type { CharacterWardrobeBlueprint } from "../types";

export type SenatorialWardrobeId =
  | "roman-senator-m"
  | "roman-leader-m"
  | "roman-priest-m";

export const CHAR_SHARD_U13: CharacterWardrobeBlueprint[] = [
  {
    meta: {
      id: "character:rome:roman-senator-m",
      title: "Roman Senator (Ordo Senatorius)",
      latinName: "Senator (Vir Clarissimus — Tunica Laticlavia & Toga)",
      category: "character",
      culture: "roman",
      eraSpan: [-509, 476],
      landmarkIds: [
        "a-forum-square", "a-curia-hostilia", "a-basilica-aemilia", "a-basilica-julia",
        "a-temple-concord", "a-temple-castor", "a3-forum-augustus", "a3-mars-ultor",
        "a3-forum-trajan", "a4-curia-pompey",
      ],
      dimensionsM: [0.68, 0.5, 1.56],
      materials: [
        "Fullered Apulian ivory wool (lana alba)",
        "Tyrian murex-plum woven wool (purpura Tyria — latus clavus)",
        "Alum-tanned crimson patrician leather (calcei mullei)",
        "Carved elephant ivory (lunula shoe crescent)",
        "Hammered gold (anulus aureus signet ring)",
        "Alexandrian papyrus & turned ebony (volumen scroll)",
      ],
      tinyGladeDetails: [
        "Beveled R15 cylinder head (r = 0.138 m, bevel = 0.050 m) with 3D relief eyes, catchlights, rosy cheeks, curved smile, and Minkowski C1 deep-nape hair cap with silver-pewter temple locks",
        "Continuous slope-matched Tyrian-plum (#5c3456) latus clavus stripes down UpperTorso, LowerTorso, and articulated U-curved skirt panels",
        "Conformal semicircular wool toga/pallium drape with soft folded chest sinus, terracotta-ochre selvedge border, and #3b263e plum crease AO",
        "Crimson patrician mullei boots (#8c2f2b) with criss-cross black leather corrigiae ankle thongs and 3D curved ivory lunula crescents",
        "Left-hand gold anulus signet ring and turned-ebony umbilicus papyrus volumen scroll with crimson wax seal and hanging parchment titulus",
        "Matte gouache warp-weft wool shader (roughness = 0.89), subtle portico travertine hem dust (mudWear = 0.14), and +2 cm #2c1c30 ground contact shadow",
      ],
      historicalSources: [
        "Ara Pacis Augustae south & north processional friezes (13-9 BC; Claridge, Rome, pp. 207-215)",
        "Platner & Ashby (1929): Curia, Forum Romanum, Basilica Julia, Temple of Concord, Temple of Castor",
        "LTUR (Steinby, ed., 1993-2000), s.v. Curia Iulia, Forum Augustum, Basilica Paulli",
        "Lanciani, Forma Urbis Romae (1893-1901), sheets 22 & 29 (Forum Romanum & Imperial Fora)",
        "Quintilian, Institutio Oratoria 11.3.137-149 (senatorial toga sinus, umbo, and latus clavus proportions)",
        "Lillian M. Wilson, The Roman Toga (1924); Sebesta & Bonfante, The World of Roman Costume (1994)",
      ],
      districtTag: "Forum Romanum & Imperial Fora",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 4752,
        triangleCount: 1584,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded all cylindrical head, neck, and hair crown primitives to watertight outward-CCW geometry matching exact R15 head proportions (r = 0.138 m, bevel = 0.050 m); verified y = 0.000 grounding, 0.68 x 0.50 x 1.56 m envelope bounds, and rome.json landmark provenance.",
      },
    },
    musedCharacterId: "roman-senator-m",
    r15RoleId: "dominus",
    body: "male",
    socialClass: "senatorial",
    garmentSummary:
      "Fullered Apulian ivory wool tunica laticlavia woven with broad Tyrian-plum lati clavi stripes beneath a conformal semicircular wool toga/pallium with sweeping chest sinus and terracotta-ochre selvedge; crimson patrician calcei mullei boots bound with black corrigiae straps and ivory lunula crescents, plus a left-hand gold anulus signet ring.",
    palette: {
      tunicHex: "#f3ead8",
      overgarmentHex: "#efe2cc",
      trimHex: "#5c3456",
      headwearHex: "#4a474f",
      footwearHex: "#8c2f2b",
      hairHex: "#3a373e",
    },
    signatureProp:
      "Sealed Alexandrian papyrus volumen scroll (senatus consultum / oration notes) with turned ebony umbilicus knobs, crimson beeswax seal, and hanging parchment titulus tag",
    haunts: [
      "forum", "basilica", "temple", "baths",
      "Forum Romanum (a-forum-square)", "Curia Hostilia (a-curia-hostilia)",
      "Basilica Julia (a-basilica-julia)", "Forum of Augustus (a3-forum-augustus)",
    ],
  },
  {
    meta: {
      id: "character:rome:roman-leader-m",
      title: "Roman Curule Magistrate & Consul",
      latinName: "Magistratus Curulis (Consul / Praetor — Toga Praetexta)",
      category: "character",
      culture: "roman",
      eraSpan: [-509, 476],
      landmarkIds: [
        "a-forum-square", "a-comitium", "a-rostra-vetera", "a-rostra-augusti",
        "a-tabularium", "a-basilica-julia", "a2-jupiter", "a2-domus-flavia",
        "a2-domus-augustana", "a3-forum-caesar", "a3-basilica-ulpia", "a4-saepta",
      ],
      dimensionsM: [0.7, 0.52, 1.58],
      materials: [
        "Chalk-fullered bright white wool (toga praetexta / lana candida)",
        "Double-dipped murex Tyrian purple wool (dibapha praetexta limbus & latus clavus)",
        "Gilt bronze & carnelian intaglio (magisterial buckle & signet anulus)",
        "Alum-tanned crimson patrician calfskin (calcei mullei)",
        "Carved ivory (scipio eburneus baton & ankle lunula crescents)",
        "Turned ebony, papyrus & crimson sealing wax (consular edictum volumen)",
      ],
      tinyGladeDetails: [
        "Full-volume chalk-fullered toga praetexta conformal wrap with layered balteus roll, sweeping sinus fold, and broad double-dipped murex-purple (#6b2848) border band",
        "Continuous slope-matched Tyrian-purple latus clavus stripes across UpperTorso, LowerTorso, and pleated skirt panels",
        "Beveled R15 cylinder head with sculpted Julio-Claudian/Trajanic cropped hair waves (nape drop <= headY - 0.092 m, topSunBleach <= 0.03) and 3D catchlight facial relief",
        "Crimson patrician mullei boots (#85262a) with criss-cross black leather corrigiae straps and curved ivory lunula ankle crescents",
        "Right-hand carved ivory scipio eburneus ceremonial baton with gilt-bronze eagle finial and left-hand sealed magisterial edictum scroll",
        "Matte gouache woven-wool shader (roughness = 0.89), subtle chalk-white shoulder sun-bleach, plum hem-fold AO, and +2 cm ground contact puddle",
      ],
      historicalSources: [
        "Augustus of Prima Porta & Imperial Togate Magistrate Statues (Claridge, Rome, pp. 74-82, 146-154)",
        "Platner & Ashby (1929): Rostra, Comitium, Tabularium, Domus Flavia, Saepta Julia, Basilica Ulpia",
        "LTUR (Steinby, ed., 1993-2000), s.v. Rostra Augusti, Tabularium, Domus Augustana, Forum Traiani",
        "Lanciani, Forma Urbis Romae (1893-1901), sheets 22 & 29 (Forum Romanum, Capitoline & Palatine)",
        "Livy 1.8.2-3 & 34.7.2-3 (toga praetexta, sella curulis, and magisterial insignia); Pliny NH 9.60-65 (dibapha purple)",
        "Shelley Stone, 'The Toga: From National to Ceremonial Costume' in Sebesta & Bonfante (1994)",
      ],
      districtTag: "Forum Romanum, Capitoline & Palatine",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 5364,
        triangleCount: 1788,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded head, hair crown, civic wreath, and ivory scipio eburneus cylinders to watertight outward-CCW geometry; widened civic wreath to clear the back hair cap cleanly; verified y = 0.000 grounding and 0.70 x 0.52 x 1.58 m envelope bounds.",
      },
    },
    musedCharacterId: "roman-leader-m",
    r15RoleId: "dominus",
    body: "male",
    socialClass: "senatorial",
    garmentSummary:
      "Chalk-fullered bright white toga praetexta bordered along its sweeping sinus and diagonal balteus fold with double-dipped Tyrian murex-purple (#6b2848), worn over a tunica laticlavia, crimson patrician calcei mullei with black corrigiae and ivory lunulae, gilt bronze belt buckle, gold intaglio anulus, sealed consular edictum scroll, and carved ivory scipio eburneus baton.",
    palette: {
      tunicHex: "#f6efe0",
      overgarmentHex: "#f2e9d6",
      trimHex: "#6b2848",
      headwearHex: "#cfa046",
      footwearHex: "#85262a",
      hairHex: "#2e2629",
    },
    signatureProp:
      "Carved ivory scipio eburneus baton crowned with a gilt-bronze eagle finial, paired with a wax-sealed magisterial edictum volumen scroll",
    haunts: [
      "forum", "basilica", "palace", "temple",
      "Rostra of Caesar and Augustus (a-rostra-augusti)", "Tabularium (a-tabularium)",
      "Domus Flavia (a2-domus-flavia)", "Basilica Ulpia (a3-basilica-ulpia)",
    ],
  },
  {
    meta: {
      id: "character:rome:roman-priest-m",
      title: "Roman State Priest (Veiled Flamen & Vestal College Officiant)",
      latinName: "Flamen Dialis / Pontifex (Capite Velato & Collegium Vestae)",
      category: "character",
      culture: "roman",
      eraSpan: [-620, 394],
      landmarkIds: [
        "a-regia", "a-temple-vesta", "a-atrium-vestae", "a2-jupiter",
        "a-temple-saturn", "a-temple-divus-julius", "a2-apollo-palatinus",
        "a4-ara-pacis", "a4-pantheon", "a-temple-venus-roma",
      ],
      dimensionsM: [0.7, 0.54, 1.64],
      materials: [
        "Purified unbleached white sacrificial wool (lana pura — toga praetexta & laena)",
        "White calfskin from a sacrificed victim (albogalerus / galerus cap)",
        "Turned olive-wood rod bound with spun white wool (apex & filum)",
        "Scarlet-and-ivory twisted wool fillets (infula & vittae shared with Vestal Virgins)",
        "Cast sacrificial bronze (omphalos patera libation phiale & fibula clasp)",
        "Inlaid cypress-wood & brass (acerra incense casket)",
      ],
      tinyGladeDetails: [
        "Minkowski C1 seamless capite velato sacrificial toga hood & white leather albogalerus cap topped with turned olive-wood apex spike (>= +9 mm head clearance)",
        "Twisted crimson-and-ivory woolen infula & hanging vittae fillets (shared sacred regalia of Flamines, Pontifices, and suffibulum-veiled Virgines Vestales of Atrium Vestae)",
        "Heavy double-folded white wool laena / toga praetexta conformal wrap edged with murex-crimson (#7a2c3d) sacral border and #3b263e plum fold AO",
        "Closed stitched russet sacrificial calcei (#6b3c2d) grounded at y = 0.000 m with subtle altar-ash and marble-step hem wear",
        "Embossed cast-bronze patera libation dish (central omphalos boss) in right hand and inlaid cypress-wood acerra incense casket in left hand",
        "Matte gouache hand-painted wool/linen textile relief (roughness = 0.89), zero glossy plastic shine, and soft plum ground-contact shadow",
      ],
      historicalSources: [
        "Ara Pacis Augustae south frieze (13-9 BC): four Flamines Maiores wearing galerus & apex behind Augustus capite velato (Claridge, Rome, pp. 210-213)",
        "Statue of Augustus as Pontifex Maximus from Via Labicana (c. 12 BC, Palazzo Massimo alle Terme; capite velato toga praetexta)",
        "Atrium Vestae portrait statues of the Virgines Vestales Maximae (sex crines, infula, vittae, pinned suffibulum veil)",
        "Platner & Ashby (1929): Regia, Aedes Vestae, Atrium Vestae, Ara Pacis Augustae, Templum Iovis Optimi Maximi",
        "LTUR (Steinby, ed., 1993-2000), s.v. Regia, Vesta Aedes, Atrium Vestae, Ara Pacis Augustae",
        "Lanciani, Forma Urbis Romae (1893-1901), sheets 15, 22 & 29 (Campus Martius, Forum Romanum, Capitoline)",
        "Aulus Gellius, Noctes Atticae 10.15 (Flamen Dialis dress: albogalerus, apex, laena); Festus s.v. Suffibulum & Infula",
      ],
      districtTag: "Sacra Via, Regia, Atrium Vestae & Capitoline",
      audit: {
        passed: true,
        auditedBy: "critic-c16",
        vertexCount: 5472,
        triangleCount: 1824,
        zeroNaN: true,
        grounded: true,
        footprintBounded: true,
        tinyGladeScore: 9,
        notes: "Upgraded capite velato hood, albogalerus cap, olive-wood apex, Vestal suffibulum crown, bronze patera, and hearth lucerna cylinders to watertight outward-CCW winding; verified y = 0.000 grounding, 0.70 x 0.54 x 1.64 m bounds, and -620..394 CE dating.",
      },
    },
    musedCharacterId: "roman-priest-m",
    r15RoleId: "dominus",
    body: "male",
    socialClass: "sacred",
    garmentSummary:
      "Purified white woolen tunica and double-folded toga praetexta / laena drawn capite velato over the head in ritus Romanus (or paired with the flamen's white leather albogalerus cap, olive-wood apex spike, and wool filum disc), bound with scarlet-and-ivory infula and vittae fillets echoed by the suffibulum-veiled Vestal Virgins of the adjacent Atrium Vestae; closed russet calcei, embossed bronze patera libation dish, and cypress-wood acerra incense casket.",
    palette: {
      tunicHex: "#f7f2e6",
      overgarmentHex: "#f5eee0",
      trimHex: "#7a2c3d",
      headwearHex: "#f6f0e4",
      footwearHex: "#6b3c2d",
      hairHex: "#4a3e3a",
    },
    signatureProp:
      "Embossed cast-bronze patera libation phiale (with central omphalos boss) and inlaid cypress-wood acerra incense casket with brass corner mounts",
    haunts: [
      "temple", "shrine", "altar", "forum",
      "Regia (a-regia)", "Temple of Vesta (a-temple-vesta)", "Atrium Vestae (a-atrium-vestae)",
      "Temple of Jupiter Optimus Maximus (a2-jupiter)", "Ara Pacis Augustae (a4-ara-pacis)",
    ],
  },
];

// ============================================================================
// PROCEDURAL 3D TINY GLADE GOUACHE R15 WARDROBE & REGALIA GEOMETRY BUILDER
// ============================================================================

const SKIN_WARM = "#e4b998";
const SKIN_SHADE = "#cf9f7d";
const EYE_INK = "#22191c";
const EYE_CATCHLIGHT = "#fff6ea";
const CHEEK_BLUSH = "#df9184";
const SMILE_INK = "#3d201e";
const CORRIGIAE_LEATHER = "#261f1d";
const IVORY_LUNULA = "#f5ebd6";
const GILT_BRONZE = "#d4a442";
const AGED_BRONZE = "#8a6a38";
const EBONY_WOOD = "#3c2518";
const PAPYRUS_CREAM = "#ede0c4";
const WAX_CRIMSON = "#a63228";
const CYPRESS_WOOD = "#7e5538";
const LAUREL_GREEN = "#4c7238";

function addOutwardCylinder(
  g: TgGeoBuilder,
  cx: number,
  baseY: number,
  cz: number,
  rBottom: number,
  rTop: number,
  h: number,
  hex: string,
  segs = 12,
  glow = 0.0
): void {
  const n = Math.max(4, Math.trunc(segs));
  const safeH = Math.max(1e-4, h);
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2;
    const a1 = ((i + 1) / n) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const b0: [number, number, number] = [cx + c0 * rBottom, baseY, cz + s0 * rBottom];
    const b1: [number, number, number] = [cx + c1 * rBottom, baseY, cz + s1 * rBottom];
    const t0: [number, number, number] = [cx + c0 * rTop, baseY + safeH, cz + s0 * rTop];
    const t1: [number, number, number] = [cx + c1 * rTop, baseY + safeH, cz + s1 * rTop];
    const sh = 0.94 + 0.08 * Math.cos(a0 - 0.6);
    if (rTop > 0.002) {
      g.quad(b1, b0, t0, t1, hex, sh, glow);
      g.tri(cx, baseY + safeH, cz, t1[0], t1[1], t1[2], t0[0], t0[1], t0[2], hex, 1.05, glow);
    } else {
      g.tri(b1[0], b1[1], b1[2], b0[0], b0[1], b0[2], cx, baseY + safeH, cz, hex, sh, glow);
    }
    if (rBottom > 0.002) {
      g.tri(cx, baseY, cz, b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], hex, 0.78, glow);
    }
  }
}

function addBeveledR15Head(
  g: TgGeoBuilder,
  neckBaseY: number,
  hairHex: string,
  silverTemples: boolean
): number {
  const headCenterY = neckBaseY + 0.168;
  addOutwardCylinder(g, 0, neckBaseY - 0.014, 0, 0.056, 0.054, 0.068, SKIN_SHADE, 12);

  // Iconic Roblox beveled upright cylinder head (3-tier frustum stack, r = 0.138, h = 0.262, bevel = 0.050)
  const rCore = 0.088;
  const rBarrel = 0.138;
  const chinY = headCenterY - 0.131;
  const lowBevTopY = headCenterY - 0.081;
  const highBevBotY = headCenterY + 0.081;
  const crownY = headCenterY + 0.131;

  addOutwardCylinder(g, 0, chinY, 0, rCore, rBarrel, lowBevTopY - chinY, SKIN_SHADE, 18);
  addOutwardCylinder(g, 0, lowBevTopY, 0, rBarrel, rBarrel, highBevBotY - lowBevTopY, SKIN_WARM, 18);
  addOutwardCylinder(g, 0, highBevBotY, 0, rBarrel, rCore, crownY - highBevBotY, SKIN_WARM, 18);

  // 3D relief facial features aligned tangentially to the cylinder front (rotY = -ang aligns +Z outward)
  const eyeY = headCenterY + 0.016;
  const eyeAng = 0.245;
  for (const side of [-1, 1] as const) {
    const ang = side * eyeAng;
    const ex = (rBarrel + 0.002) * Math.sin(ang);
    const ez = (rBarrel + 0.002) * Math.cos(ang);
    g.box(ex, eyeY - 0.016, ez, 0.021, 0.032, 0.009, EYE_INK, -ang);
    g.box(
      (rBarrel + 0.006) * Math.sin(ang + 0.03),
      eyeY + 0.003,
      (rBarrel + 0.006) * Math.cos(ang + 0.03),
      0.007, 0.007, 0.005, EYE_CATCHLIGHT, -ang
    );
    g.box(
      (rBarrel + 0.003) * Math.sin(ang),
      eyeY + 0.027,
      (rBarrel + 0.003) * Math.cos(ang),
      0.03, 0.008, 0.009, hairHex, -ang
    );
    const blushAng = side * 0.39;
    g.box(
      (rBarrel + 0.001) * Math.sin(blushAng),
      headCenterY - 0.021,
      (rBarrel + 0.001) * Math.cos(blushAng),
      0.028, 0.014, 0.006, CHEEK_BLUSH, -blushAng
    );
  }

  // Curved 3D smile arc
  const smileSegs = 6;
  for (let i = 0; i < smileSegs; i++) {
    const u0 = (i / Math.max(1, smileSegs)) * 2 - 1;
    const u1 = ((i + 1) / Math.max(1, smileSegs)) * 2 - 1;
    const th0 = u0 * 0.165;
    const th1 = u1 * 0.165;
    const y0 = headCenterY - 0.032 - (1 - u0 * u0) * 0.01;
    const y1 = headCenterY - 0.032 - (1 - u1 * u1) * 0.01;
    g.limb(
      [(rBarrel + 0.004) * Math.sin(th0), y0, (rBarrel + 0.004) * Math.cos(th0)],
      [(rBarrel + 0.004) * Math.sin(th1), y1, (rBarrel + 0.004) * Math.cos(th1)],
      0.0042, 0.0042, SMILE_INK, 6
    );
  }

  // Deep-nape sculpted gouache hair cap (crown clearance >= +14 mm, 85%+ back-skull coverage)
  addOutwardCylinder(g, 0, headCenterY + 0.068, -0.008, 0.156, 0.148, 0.056, hairHex, 18);
  addOutwardCylinder(g, 0, headCenterY + 0.122, -0.008, 0.148, 0.088, 0.034, hairHex, 18);
  g.box(0, headCenterY - 0.094, -0.096, 0.252, 0.172, 0.098, hairHex);
  for (const side of [-1, 1] as const) {
    const lockHex = silverTemples ? "#b8b2aa" : hairHex;
    g.box(side * 0.132, headCenterY - 0.012, -0.018, 0.042, 0.106, 0.118, lockHex);
    g.limb(
      [side * 0.092, headCenterY + 0.092, 0.115],
      [side * 0.018, headCenterY + 0.074, 0.144],
      0.015, 0.011, hairHex, 6
    );
  }
  return headCenterY;
}

function addTogaPraetextaDrape(
  g: TgGeoBuilder,
  chestBaseY: number,
  togaHex: string,
  borderHex: string,
  extraFullSinus: boolean
): void {
  // Diagonal balteus sweep from left (+X) shoulder across chest to right (-X) waist
  const steps = 10;
  for (let i = 0; i < steps; i++) {
    const t0 = i / Math.max(1, steps);
    const t1 = (i + 1) / Math.max(1, steps);
    const x0 = -0.18 + t0 * 0.36;
    const x1 = -0.18 + t1 * 0.36;
    const y0 = chestBaseY + 0.075 + t0 * 0.295;
    const y1 = chestBaseY + 0.075 + t1 * 0.295;
    g.limb([x0, y0, 0.108], [x1, y1, 0.106], 0.036, 0.038, togaHex, 8);
    g.limb([x0, y0 + 0.022, 0.115], [x1, y1 + 0.022, 0.113], 0.013, 0.013, borderHex, 6);
    g.limb([x0, y0 - 0.015, -0.108], [x1, y1 - 0.015, -0.106], 0.036, 0.038, togaHex, 8);
  }

  // Left-shoulder draped overfold, sinus pocket, and lower praetexta hem border
  g.box(0.118, chestBaseY + 0.01, 0.002, 0.165, 0.402, 0.232, togaHex);
  g.box(0.158, chestBaseY + 0.01, 0.112, 0.056, 0.398, 0.018, borderHex);
  const sinusDrop = extraFullSinus ? 0.36 : 0.29;
  g.box(0.018, chestBaseY - sinusDrop, 0.016, 0.376, sinusDrop + 0.06, 0.214, togaHex);
  g.box(0.018, chestBaseY - sinusDrop, 0.118, 0.378, 0.032, 0.016, borderHex);
  g.box(0.018, chestBaseY - sinusDrop, -0.092, 0.378, 0.032, 0.016, borderHex);
}

/**
 * Builds grounded (`y = 0.000 m`), footprint-bounded, zero-NaN 3D Tiny Glade gouache `BufferGeometry`
 * via `TgGeoBuilder` for each senatorial, curule-magistrate, or sacred priesthood wardrobe in `CHAR_SHARD_U13`.
 *
 * - `roman-senator-m` : Senator in tunica laticlavia + toga + mullei boots + sealed volumen scroll.
 * - `roman-leader-m`  : Curule Magistrate / Consul in chalk-fullered toga praetexta + ivory scipio eburneus.
 * - `roman-priest-m`  : `variant % 2 === 0` veiled Flamen Dialis (albogalerus + olive-wood apex + patera & acerra);
 *                       `variant % 2 === 1` Vestal College companion (suffibulum veil + infula/vittae + hearth lucerna).
 */
export function buildSenatorialWardrobeGeometry(
  characterId: SenatorialWardrobeId,
  variant = 0
): BufferGeometry {
  const bp =
    CHAR_SHARD_U13.find((c) => c.musedCharacterId === characterId) ??
    CHAR_SHARD_U13[0];
  const pal = bp.palette;
  const g = new TgGeoBuilder();

  const isMagistrate = characterId === "roman-leader-m";
  const isPriest = characterId === "roman-priest-m";
  const safeVariant = Number.isFinite(variant) ? Math.abs(Math.trunc(variant)) : 0;
  const isVestalVariant = isPriest && safeVariant % 2 === 1;

  // 1. Grounded Footwear at y = 0.000 m (mullei boots with corrigiae & ivory lunulae, or sacred calcei)
  for (const side of [-1, 1] as const) {
    const fx = side * 0.095;
    g.box(fx, 0.0, 0.022, 0.146, 0.024, 0.198, CORRIGIAE_LEATHER);
    g.box(fx, 0.024, 0.016, 0.142, 0.062, 0.186, pal.footwearHex);
    g.box(fx, 0.086, 0.0, 0.136, 0.262, 0.142, isVestalVariant ? pal.tunicHex : SKIN_WARM);

    if (!isPriest) {
      for (let strap = 0; strap < 2; strap++) {
        g.box(fx, 0.105 + strap * 0.042, 0.0, 0.148, 0.018, 0.152, CORRIGIAE_LEATHER, side * 0.14);
      }
      g.limb([fx + side * 0.074, 0.136, 0.018], [fx + side * 0.077, 0.122, 0.0], 0.006, 0.006, IVORY_LUNULA, 6);
      g.limb([fx + side * 0.077, 0.122, 0.0], [fx + side * 0.074, 0.136, -0.018], 0.006, 0.006, IVORY_LUNULA, 6);
    } else {
      g.box(fx, 0.086, 0.004, 0.146, 0.058, 0.152, pal.footwearHex);
    }
  }

  // 2. Tunica Laticlavia / Vestal Stola Skirt, Pelvis Belt & UpperTorso
  const skirtBottomY = isVestalVariant ? 0.145 : 0.34;
  g.box(0, skirtBottomY, 0, 0.352, 0.66 - skirtBottomY, 0.194, pal.tunicHex);
  if (isVestalVariant) {
    g.box(0, 0.112, 0, 0.366, 0.042, 0.204, pal.overgarmentHex);
  }

  g.box(0, 0.64, 0, 0.348, 0.152, 0.188, pal.tunicHex);
  g.box(0, 0.718, 0, 0.368, 0.046, 0.204, isPriest ? pal.trimHex : "#75462f");
  if (!isPriest) {
    g.box(0, 0.714, 0.104, 0.048, 0.054, 0.018, GILT_BRONZE);
  }

  const chestBaseY = 0.768;
  g.box(0, chestBaseY, 0, 0.358, 0.408, 0.19, pal.tunicHex);
  g.box(0, chestBaseY + 0.392, 0.006, 0.192, 0.026, 0.176, pal.trimHex);

  // Continuous Tyrian-plum latus clavus vertical stripes down front & back
  if (!isVestalVariant) {
    for (const side of [-1, 1] as const) {
      for (const zSide of [-1, 1] as const) {
        g.box(
          side * 0.088, skirtBottomY + 0.015, zSide * 0.098,
          0.032, chestBaseY + 0.39 - skirtBottomY, 0.01, pal.trimHex
        );
      }
    }
  }

  // 3. Conformal Draped Toga / Toga Praetexta / Sacrificial Laena or Vestal Palla
  addTogaPraetextaDrape(
    g, chestBaseY, pal.overgarmentHex,
    isMagistrate || isPriest ? pal.trimHex : "#c9743c",
    isMagistrate || isPriest
  );

  // 4. R15 Arms, Sleeves, Cuffed Hands & Gold Patrician Anulus Ring
  for (const side of [-1, 1] as const) {
    const ax = side * 0.244;
    g.box(ax, 0.945, 0, 0.132, 0.198, 0.136, pal.tunicHex);
    g.box(ax, 0.78, 0.012, 0.118, 0.175, 0.122, SKIN_WARM);
    g.box(ax, 0.688, 0.024, 0.116, 0.094, 0.12, SKIN_WARM);
    if (side === 1 && !isVestalVariant) {
      g.box(ax + 0.028, 0.706, 0.072, 0.022, 0.013, 0.022, GILT_BRONZE);
    }
  }

  // 5. Iconic R15 Beveled Cylinder Head, Hair Cap & Sacred Headwear
  const headCenterY = addBeveledR15Head(g, 1.172, pal.hairHex, characterId === "roman-senator-m");

  if (isMagistrate) {
    addOutwardCylinder(g, 0, headCenterY + 0.068, -0.006, 0.162, 0.16, 0.018, pal.headwearHex, 18);
  } else if (isPriest && !isVestalVariant) {
    // Capite velato sacrificial hood + white leather albogalerus cap + olive-wood apex spike
    addOutwardCylinder(g, 0, headCenterY + 0.062, -0.008, 0.166, 0.156, 0.088, pal.headwearHex, 18);
    g.box(0, headCenterY - 0.135, -0.106, 0.304, 0.238, 0.102, pal.headwearHex);
    addOutwardCylinder(g, 0, headCenterY + 0.066, -0.004, 0.17, 0.17, 0.018, pal.trimHex, 18);
    addOutwardCylinder(g, 0, headCenterY + 0.148, -0.006, 0.044, 0.036, 0.018, IVORY_LUNULA, 14);
    addOutwardCylinder(g, 0, headCenterY + 0.166, -0.006, 0.014, 0.004, 0.125, "#9c7244", 10);
  } else if (isVestalVariant) {
    // Vestal Virgin sex crines braided fillet (infula + vittae) & pinned white suffibulum veil
    addOutwardCylinder(g, 0, headCenterY + 0.064, -0.008, 0.168, 0.156, 0.092, pal.headwearHex, 18);
    g.box(0, headCenterY - 0.145, -0.108, 0.308, 0.248, 0.104, pal.headwearHex);
    addOutwardCylinder(g, 0, headCenterY + 0.068, -0.002, 0.173, 0.173, 0.022, pal.trimHex, 18);
    for (const side of [-1, 1] as const) {
      g.box(side * 0.148, headCenterY - 0.165, 0.038, 0.022, 0.232, 0.016, pal.headwearHex);
      g.box(side * 0.148, headCenterY - 0.165, 0.046, 0.012, 0.232, 0.008, pal.trimHex);
    }
    addOutwardCylinder(g, 0, headCenterY - 0.162, 0.108, 0.022, 0.022, 0.014, GILT_BRONZE, 12);
  }

  // 6. Archetype Signature Hand Props (cleanly bounded within [-L/2, +L/2] x [-W/2, +W/2])
  if (!isPriest) {
    // Left-hand sealed Alexandrian papyrus volumen scroll with ebony umbilicus knobs & wax seal
    g.limb([0.135, 0.73, 0.12], [0.292, 0.758, 0.158], 0.025, 0.025, PAPYRUS_CREAM, 10);
    g.limb([0.114, 0.726, 0.115], [0.138, 0.731, 0.121], 0.013, 0.015, EBONY_WOOD, 8);
    g.limb([0.289, 0.757, 0.157], [0.312, 0.762, 0.163], 0.015, 0.013, EBONY_WOOD, 8);
    g.box(0.218, 0.735, 0.165, 0.025, 0.025, 0.014, WAX_CRIMSON);
    g.box(0.246, 0.695, 0.156, 0.021, 0.036, 0.008, "#f5ebd4", 0.2);

    if (isMagistrate) {
      // Right-hand carved ivory scipio eburneus baton with gilt-bronze eagle finial & laurel ring
      addOutwardCylinder(g, -0.252, 0.54, 0.095, 0.014, 0.016, 0.64, IVORY_LUNULA, 10);
      addOutwardCylinder(g, -0.252, 1.18, 0.095, 0.026, 0.018, 0.024, GILT_BRONZE, 10);
      g.box(-0.252, 1.204, 0.095, 0.056, 0.044, 0.032, GILT_BRONZE);
      addOutwardCylinder(g, -0.252, 1.168, 0.095, 0.024, 0.024, 0.012, LAUREL_GREEN, 10);
    }
  } else {
    // Right-hand embossed cast-bronze patera libation dish (with central omphalos boss)
    addOutwardCylinder(g, -0.242, 0.688, 0.145, 0.072, 0.088, 0.022, AGED_BRONZE, 16);
    addOutwardCylinder(g, -0.242, 0.708, 0.145, 0.024, 0.012, 0.014, GILT_BRONZE, 12);

    if (isVestalVariant) {
      // Left-hand glowing bronze Vestal hearth lucerna (eternal flame ember glow = 0.65)
      addOutwardCylinder(g, 0.244, 0.692, 0.135, 0.046, 0.056, 0.038, AGED_BRONZE, 14);
      addOutwardCylinder(g, 0.244, 0.73, 0.135, 0.026, 0.008, 0.036, "#f4a442", 10, 0.65);
    } else {
      // Left-hand inlaid cypress-wood acerra incense casket with brass corner mounts
      g.box(0.244, 0.692, 0.138, 0.106, 0.072, 0.084, CYPRESS_WOOD);
      g.box(0.244, 0.764, 0.138, 0.114, 0.018, 0.092, "#63412a");
      g.box(0.244, 0.742, 0.182, 0.024, 0.022, 0.01, GILT_BRONZE);
    }
  }

  return g.build();
}
