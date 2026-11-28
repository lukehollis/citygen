/** East is +X; south is +Z. A compressed Khufu-period landscape, not a surveyed reconstruction.
 * Spatial relationships follow Digital Giza's general plan and AERA's plateau / harbour maps.
 * Later Khafre, Menkaure and Sphinx monuments are deliberately absent from this period.
 */
export const gizaSite = {
  pyramid: { x: -38, z: -110, scale: 1.75 },
  quarry: { x: -43, z: -57, w: 39, d: 30 },
  causeway: {
    from: [3, -110] as [number, number],
    to: [76, -139] as [number, number],
    width: 4.8,
  },
  valley: { x: 76, z: -139 },
  settlement: { x: 4, z: 110 },
  queens: [-95, -81, -67].map((z) => ({ x: 6, z, scale: 0.34 })),
  enclosure: { half: 26.5, gate: 5.5 },
  boatPits: [
    { x: -51, z: -79.5, rotation: Math.PI / 2, covered: true },
    { x: -31, z: -79.5, rotation: Math.PI / 2, covered: true },
    { x: -5, z: -123, rotation: 0, covered: false },
    { x: -5, z: -98, rotation: 0, covered: false },
    { x: 13, z: -117, rotation: Math.atan2(73, -29), covered: false },
  ],
  sources: [
    {
      title: "Digital Giza · General plan of Giza",
      url: "https://giza.fas.harvard.edu/photos/80/full/",
    },
    {
      title: "Digital Giza · Khufu Causeway",
      url: "https://giza.fas.harvard.edu/sites/1780/full/",
    },
    {
      title: "Digital Giza · Eastern Cemetery plan",
      url: "https://giza.fas.harvard.edu/mapsandplans/50905/full/",
    },
    {
      title: "Digital Giza · Khufu Pyramid and enclosure",
      url: "https://giza.fas.harvard.edu/sites/1782/full/",
    },
    {
      title: "Digital Giza · Khufu Boat Pits",
      url: "https://giza.fas.harvard.edu/sites/1779/full/",
    },
    {
      title: "AERA · Lost Port City of the Pyramids, AERAGRAM 14-1, pp. 2–7",
      url: "https://aeraweb.org/wp-content/uploads/2022/08/aeragram14_1.pdf",
    },
    {
      title: "Sheisha et al. · Nile waterscapes, PNAS (2022), Figure 1",
      url: "https://www.pnas.org/doi/full/10.1073/pnas.2202530119",
    },
    {
      title: "Yale Egyptology · Khufu rock-inscription site and bipod-mast boats",
      url: "https://egyptology.yale.edu/expeditions/current-expeditions/elkab-desert-survey-project/beyond-borg-el-hamam-khufu-site",
    },
  ],
};

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function gizaBanks(z: number): [number, number] {
  return [
    118 + Math.sin(z * 0.019) * 6 - 32 * Math.exp(-((z + 120) ** 2) / 2200),
    190 + Math.sin(z * 0.013 + 0.4) * 5,
  ];
}

function relief(x: number, z: number): number {
  // A limestone plateau to the west, falling toward the eastern delivery basin.
  // The eastern temple and queens occupy the plateau too; the descent begins farther east.
  const scarp = 57 + Math.sin(z * 0.018) * 7;
  const upland = smooth(scarp + 25, scarp - 25, x) * smooth(-29, -57, z);
  const plateau = upland * (12 + Math.sin(x * 0.028) * Math.cos(z * 0.022) * 0.9);
  const westernRidge = smooth(-88, -168, x) * (3 + Math.sin(z * 0.024) * 1.3);
  const wadi = Math.exp(-((x + 111) ** 2 / 430 + (z + 175) ** 2 / 1400)) * 4.1;
  return Math.max(0, plateau + westernRidge - wadi);
}

export function gizaTerrain(x: number, z: number): number {
  const [west, east] = gizaBanks(z);
  if (x > west && x < east) return -1.85;
  const shore = Math.min(Math.abs(x - west), Math.abs(x - east));
  if (shore < 4) return -1.85 + smooth(0, 4, shore) * 1.85;
  let h = relief(x, z);
  // A surveyed pyramid occupies a level bedrock foundation, never a hillside.
  const pad =
    (1 - smooth(27, 35, Math.abs(x - gizaSite.pyramid.x))) *
    (1 - smooth(27, 35, Math.abs(z - gizaSite.pyramid.z)));
  h = h * (1 - pad) + 12 * pad;
  for (const queen of gizaSite.queens) {
    const p =
      (1 - smooth(5, 7, Math.abs(x - queen.x))) *
      (1 - smooth(5, 7, Math.abs(z - queen.z)));
    h = h * (1 - p) + relief(queen.x, queen.z) * p;
  }
  // A broad, cut quarry south of Khufu's monument; surrounding haul ground stays level.
  const q = gizaSite.quarry;
  const edge = Math.min(
    q.w / 2 - Math.abs(x - q.x),
    q.d / 2 - Math.abs(z - q.z)
  );
  const cut = 1.4 * (smooth(-2, 0, edge) + smooth(2, 4, edge) + smooth(6, 8, edge));
  h = Math.max(0, h - cut);
  // The playable craft and receiving court occupies the low desert south of the plateau.
  if (Math.abs(x) < 70 && z > -27 && z < 74) h = 0;
  return h;
}

/** Protect monument, cemetery streets, quarry and causeway from random planting. */
export function gizaReserved(x: number, z: number, margin = 0): boolean {
  if (x > -139 - margin && x < 61 + margin && z > -151 - margin && z < -66 + margin)
    return true;
  const q = gizaSite.quarry;
  if (Math.abs(x - q.x) < q.w / 2 + 5 + margin && Math.abs(z - q.z) < q.d / 2 + 5 + margin)
    return true;
  const { from, to, width } = gizaSite.causeway;
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const t = Math.max(
    0,
    Math.min(1, ((x - from[0]) * dx + (z - from[1]) * dz) / (dx * dx + dz * dz))
  );
  return Math.hypot(x - from[0] - t * dx, z - from[1] - t * dz) < width / 2 + 3 + margin;
}
