// Shared sample content and small helpers for the three static Rome UI pages.
// The numbers are what the running city showed for AD 320 (and data.js is exported from the plan);
// the residents other than Titus Licinius Priscus are placeholder names for layout.
(function () {
  var D = window.RomeData;

  var M = {
    city: {
      year: 320,
      era: "Late antique Christian Rome",
      blurb:
        "From Constantine's victory at the Milvian Bridge to the deposition of the last western emperor: imperial Christian basilicas outside and inside the walls, the capital moved to Constantinople (330), temples closed (391-392).",
      people: 800000,
      popRange: "500k to 1.00M",
      trend: -0.1,
      buildings: 15091,
      monuments: 144,
      ruins: 6,
      rising: 2,
      streetsKm: 279,
      residents: 1600,
      outdoors: 1199,
      lifeBirth: 30.4,
      lifeAdult: 51,
      intact: 96,
      clock: "16:40",
      hora: "hora undecima",
      visitors: 2,
      coin: "nummi",
      purse: 12,
    },
    resources: [
      { id: "people", icon: "people", value: "800k", label: "People" },
      { id: "houses", icon: "house", value: "15k", label: "Buildings" },
      { id: "monuments", icon: "column", value: "144", label: "Monuments" },
      { id: "grain", icon: "grain", value: "1,042", label: "Grain" },
      { id: "water", icon: "water", value: "5", label: "Aqueducts" },
      { id: "wine", icon: "wine", value: "1,135", label: "Wine" },
      { id: "works", icon: "stone", value: "2", label: "Works" },
      { id: "purse", icon: "coins", value: "12", label: "nummi" },
    ],
    economy: { routes: 220, deliveries: 15163, shops: 9884, share: 67 },
    goods: [
      { label: "Firewood and charcoal", icon: "sack", n: 1735, routes: 26, color: "#a07a52", from: "Porta Aurelia, Porta Tiburtina", how: "by cart" },
      { label: "Olive oil", icon: "amphora", n: 1556, routes: 26, color: "#9aa63a", from: "Horrea Agrippiana, Emporium", how: "by cart, at night" },
      { label: "Wool and cloth", icon: "sack", n: 1512, routes: 24, color: "#d06a8a", from: "Porta Aurelia, Horrea Agrippiana", how: "on porters' backs", now: true },
      { label: "Vegetables and fruit", icon: "sack", n: 1226, routes: 24, color: "#6fb04a", from: "Trajan's Markets, Porta Ostiensis", how: "on porters' backs" },
      { label: "Wine", icon: "wine", n: 1135, routes: 29, color: "#a8436f", from: "Horrea Agrippiana, Horrea Galbana", how: "by cart, at night" },
      { label: "Grain", icon: "grain", n: 1042, routes: 19, color: "#e2b84a", from: "Porta Aurelia, Horrea Agrippiana", how: "by cart, at night" },
      { label: "Water", icon: "water", n: 1010, routes: 14, color: "#4aa3d9", from: "Lacus Juturnae", how: "on porters' backs", now: true },
      { label: "Iron and bronze", icon: "shield", n: 772, routes: 18, color: "#8f9aa6", from: "Emporium, Horrea Galbana", how: "on porters' backs" },
    ],
    grainTonnes: 160000,
    chronicle: [
      { year: 271, title: "Aurelian walls the city", text: "After barbarian raids reach Italy, Aurelian begins a brick wall 19 km round the city; it is finished under Probus." },
      { year: 283, title: "The fire of Carinus", text: "Fire burns the Senate house, the Basilica Julia and the Forum of Caesar; Diocletian rebuilds them." },
      { year: 312, title: "Constantine wins at the Milvian Bridge", text: "Constantine defeats Maxentius north of the city, disbands the Praetorian Guard and begins the great churches of the Lateran and St Peter's." },
    ],
    notables: [
      { name: "Flavia Julia Helena", short: "Helena", title: "Augusta, mother of Constantine", age: "about 72", status: "Living at the Sessorian Palace; made Augusta in 324", place: "Sessorian Palace", here: true, x: 2560, z: 500 },
      { name: "Sylvester I", short: "Sylvester", title: "Bishop of Rome", age: "about 50", status: "Bishop of Rome; the Lateran basilica and St Peter's rise in his time", place: "Lateran Patriarchium", here: true, x: 1720, z: 700 },
      { name: "Flavius Valerius Constantinus", short: "Constantine", title: "Emperor Constantine", age: "about 48", status: "Ruling from Trier, Sirmium and Serdica", place: "", here: false },
    ],
    otherAges: [
      { name: "Marcus Tullius Cicero", title: "Orator and consul", year: "63 BC" },
      { name: "Gaius Julius Caesar", title: "General, statesman, dictator", year: "46 BC" },
      { name: "Imperator Caesar Augustus", title: "Caesar's heir, first emperor", year: "2 BC" },
      { name: "Publius Aelius Hadrianus", title: "Emperor Hadrian", year: "AD 126" },
      { name: "Gregory I", title: "Pope Gregory the Great", year: "AD 595" },
      { name: "Cola di Rienzo", title: "Tribune of the Roman people", year: "1347" },
    ],
    residents: [
      { name: "Titus Licinius Priscus", job: "artisan", rank: "citizen", doing: "gathering at Basilica Julia", where: "Civic Archive", dist: 38, out: true },
      { name: "Aurelia Severa", job: "guide", rank: "citizen", doing: "walking the Sacra Via", where: "on the street", dist: 61, out: true },
      { name: "Gaius Vettius Felix", job: "baker", rank: "freed", doing: "at the ovens of his pistrinum", where: "Bakery", dist: 84, out: false },
      { name: "Flavia Paulla", job: "wool-seller", rank: "citizen", doing: "selling cloth in the Argiletum", where: "on the street", dist: 112, out: true },
      { name: "Onesimus", job: "porter", rank: "enslaved", doing: "carrying oil from the Horrea Agrippiana", where: "on the street", dist: 140, out: true },
      { name: "Lucius Annius Crispus", job: "notary", rank: "citizen", doing: "copying deeds", where: "Record office", dist: 166, out: false },
    ],
    selected: {
      name: "Titus Licinius Priscus",
      line: "Age 37 · artisan · citizen · Gens Licinia",
      born: "AD 283",
      died: "AD 353",
      lifePct: 53,
      now: "gathering at Basilica Julia",
      plan: [
        { from: 0, to: 5.8, label: "Apartment 3 (cenaculum)", kind: "home" },
        { from: 5.8, to: 7.3, label: "Notary's office", kind: "errand" },
        { from: 7.3, to: 13, label: "Civic Archive, Basilica Julia", kind: "work" },
        { from: 13, to: 13.7, label: "Upstairs kitchen", kind: "meal" },
        { from: 13.7, to: 17, label: "Civic Archive, Basilica Julia", kind: "work" },
        { from: 17, to: 19.5, label: "Baths of Trajan", kind: "leisure" },
        { from: 19.5, to: 24, label: "Apartment 3 (cenaculum)", kind: "home" },
      ],
    },
    quests: [
      { title: "Call on Sylvester", giver: "Word in the street", icon: "laurel", reward: 20, active: true,
        brief: "Sylvester I (Bishop of Rome) is at the Lateran Patriarchium. Find him and pay your respects.",
        steps: [{ t: "Find Sylvester I at the Lateran Patriarchium and greet him", done: false }] },
      { title: "Carry water", giver: "Lacus Juturnae", icon: "amphora", reward: 26,
        brief: "The shops of the Campus are waiting on water from the Lacus Juturnae. Fetch a load and carry it there (1,065 m).",
        steps: [{ t: "Collect water at Lacus Juturnae", done: true }, { t: "Bring it to the shops of the Campus", done: false }] },
      { title: "Learn the city", giver: "A visitor's curiosity", icon: "column", reward: 18,
        brief: "Walk to the Rostra, the Arch of Septimius Severus and the Temple of the Deified Julius Caesar.",
        steps: [{ t: "Visit the Rostra of Caesar and Augustus", done: true }, { t: "Visit the Arch of Septimius Severus", done: false }, { t: "Visit the Temple of the Deified Julius Caesar", done: false }] },
      { title: "The talk of the street", giver: "Your own ears", icon: "people", reward: 9,
        brief: "Stop three passers-by and ask what they are about today.",
        steps: [{ t: "Talk with three residents (1/3)", done: false }] },
    ],
    inventory: [
      { name: "Purse", icon: "coins", qty: 12, note: "12 nummi. What you earn from errands goes in here." },
      { name: "Wax tablet", icon: "tablet", qty: 1, note: "Your errands are scratched on it." },
      { name: "Loaf of bread", icon: "bread", qty: 2, note: "A round loaf scored into eight wedges, still warm from the pistrinum." },
      { name: "Water (errand)", icon: "amphora", qty: 1, note: "For the shops of the Campus." },
      { name: "Favour of Helena", icon: "seal", qty: 1, note: "Flavia Julia Helena knows your face now." },
    ],
    dock: [
      { id: "status", label: "World", icon: "laurel", key: "1" },
      { id: "economy", label: "Economy", icon: "scales", key: "2" },
      { id: "resources", label: "Resources", icon: "amphora", key: "3" },
      { id: "map", label: "Map", icon: "map", key: "4" },
      { id: "people", label: "People", icon: "people", key: "5" },
      { id: "quests", label: "Errands", icon: "scroll", key: "Q" },
      { id: "inventory", label: "Inventory", icon: "satchel", key: "I" },
    ],
    titles: {
      status: "State of the city",
      economy: "Economy",
      resources: "Resources",
      map: "Map",
      people: "People",
      quests: "Errands",
      inventory: "Inventory",
      menu: "Menu",
    },
    kindColor: {
      founding: "#e8c170", construction: "#e8c170", renewal: "#e8c170", cultural: "#c9a6e0", religious: "#c9a6e0",
      political: "#d9d2c0", fire: "#ff7a4d", sack: "#ff5a4d", war: "#ff5a4d", siege: "#ff5a4d", destruction: "#ff7a4d",
      plague: "#b9d36a", famine: "#b9d36a", flood: "#58a8de", earthquake: "#d0a070", other: "#d9d2c0",
    },
  };

  M.fmtYear = function (y) {
    y = Math.round(y);
    return y < 0 ? -y + " BC" : y < 1000 ? "AD " + Math.max(1, y) : String(y);
  };

  M.toRoman = function (n) {
    var t = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
    var out = "";
    n = Math.max(1, Math.round(n));
    t.forEach(function (p) { while (n >= p[0]) { out += p[1]; n -= p[0]; } });
    return out;
  };

  M.auc = function (y) { return y > 0 ? y + 753 : y + 754; };

  /** People in the city in a year: log-linear between the plan's estimates. */
  M.popAt = function (year) {
    var pts = D.population;
    if (year <= pts[0][0]) return pts[0][1];
    for (var i = 1; i < pts.length; i++) {
      if (year <= pts[i][0]) {
        var a = pts[i - 1], b = pts[i], t = (year - a[0]) / Math.max(1, b[0] - a[0]);
        return Math.exp(Math.log(a[1]) + (Math.log(b[1]) - Math.log(a[1])) * t);
      }
    }
    return pts[pts.length - 1][1];
  };

  /** 0..1 along the timeline. */
  M.yearT = function (y) { return (y - D.range[0]) / (D.range[1] - D.range[0]); };

  /** SVG path of the population curve (log scale) in a w x h box; closed underneath when `area`. */
  M.popPath = function (w, h, area) {
    var lo = Math.log(1000), hi = Math.log(1200000), d = "";
    for (var i = 0; i <= 120; i++) {
      var y = D.range[0] + ((D.range[1] - D.range[0]) * i) / 120;
      var v = (Math.log(M.popAt(y)) - lo) / (hi - lo);
      d += (i ? "L" : "M") + ((i / 120) * w).toFixed(1) + " " + (h - Math.max(0, Math.min(1, v)) * h).toFixed(1);
    }
    return area ? d + "L" + w + " " + h + "L0 " + h + "Z" : d;
  };

  M.eraAt = function (y) {
    return D.eras.filter(function (e) { return y >= e.from && y < e.to; })[0] || D.eras[D.eras.length - 1];
  };

  /**
   * Draw the plan of Rome in AD 320 on a canvas.
   * style: { land, quarter, water, street, major, wall, site, ruin, green, mark, view }
   * opts: { span (metres across), cx, cz, marks: [{x, z}], view: {x, z, bearing} }
   */
  M.drawPlan = function (canvas, style, opts) {
    opts = opts || {};
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cssW = canvas.clientWidth || canvas.width, cssH = canvas.clientHeight || canvas.height;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    var g = canvas.getContext("2d");
    var W = canvas.width, H = canvas.height;
    var span = opts.span || 7200, cx = opts.cx || 0, cz = opts.cz || 0;
    var k = Math.min(W, H) / span;
    var X = function (x) { return W / 2 + (x - cx) * k; };
    var Y = function (z) { return H / 2 + (z - cz) * k; };
    var path = function (pts, close) {
      g.beginPath();
      pts.forEach(function (p, i) { if (i) g.lineTo(X(p[0]), Y(p[1])); else g.moveTo(X(p[0]), Y(p[1])); });
      if (close) g.closePath();
    };
    g.fillStyle = style.land;
    g.fillRect(0, 0, W, H);
    if (style.grid) {
      g.strokeStyle = style.grid;
      g.lineWidth = 1;
      g.beginPath();
      for (var m = -6000; m <= 6000; m += 500) { g.moveTo(X(m), 0); g.lineTo(X(m), H); g.moveTo(0, Y(m)); g.lineTo(W, Y(m)); }
      g.stroke();
    }
    var P = D.plan;
    g.fillStyle = style.quarter;
    P.districts.forEach(function (d) { g.globalAlpha = 0.35 + Math.min(0.5, d.d * 0.5); path(d.p, true); g.fill(); });
    g.globalAlpha = 0.75;
    g.fillStyle = style.green;
    P.green.forEach(function (poly) { path(poly, true); g.fill(); });
    g.globalAlpha = 1;
    g.lineCap = "round";
    g.lineJoin = "round";
    P.water.forEach(function (w) {
      if (w.k === "river" || w.k === "canal") { g.strokeStyle = style.water; g.lineWidth = Math.max(1.5 * dpr, w.w * k); path(w.p, false); g.stroke(); }
      else { g.fillStyle = style.water; path(w.p, true); g.fill(); }
    });
    P.streets.forEach(function (s) {
      g.strokeStyle = s.m ? style.major : style.street;
      g.globalAlpha = s.m ? 0.95 : 0.65;
      g.lineWidth = Math.max((s.m ? 1.2 : 0.7) * dpr, 9 * k);
      path(s.p, false);
      g.stroke();
    });
    g.globalAlpha = 1;
    P.walls.forEach(function (w) {
      g.strokeStyle = style.wall;
      g.lineWidth = Math.max(1.6 * dpr, 10 * k);
      g.setLineDash(w.ruin ? [3 * dpr, 3 * dpr] : []);
      path(w.p, w.closed);
      g.stroke();
    });
    g.setLineDash([]);
    P.sites.forEach(function (s) {
      g.fillStyle = s.r ? style.ruin : style.site;
      g.strokeStyle = s.r ? style.ruin : style.site;
      g.globalAlpha = s.o ? 0.45 : 0.95;
      if (s.line) { g.lineWidth = Math.max(1 * dpr, 8 * k); path(s.line, false); g.stroke(); }
      else if (s.poly) { path(s.poly, true); g.fill(); }
      else {
        g.save();
        g.translate(X(s.x), Y(s.z));
        g.rotate(((s.b - 90) * Math.PI) / 180);
        var L = Math.max(2 * dpr, s.L * k), Wd = Math.max(2 * dpr, s.W * k);
        g.fillRect(-L / 2, -Wd / 2, L, Wd);
        g.restore();
      }
    });
    g.globalAlpha = 1;
    if (opts.outline) {
      g.setLineDash([]);
      path(opts.outline, true);
      g.globalAlpha = 0.2;
      g.fillStyle = style.view;
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = style.view;
      g.lineWidth = 2.2 * dpr;
      g.stroke();
    }
    (opts.marks || []).forEach(function (n) {
      var sx = X(n.x), sy = Y(n.z), r = 4 * dpr;
      g.fillStyle = style.mark;
      g.strokeStyle = style.land;
      g.lineWidth = dpr;
      g.beginPath();
      for (var i = 0; i < 10; i++) {
        var a = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r;
        g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
      g.stroke();
    });
    if (opts.view) {
      var vx = X(opts.view.x), vy = Y(opts.view.z), reach = Math.max(12 * dpr, (opts.view.reach || 520) * k);
      g.save();
      g.translate(vx, vy);
      g.rotate(((opts.view.bearing || 30) * Math.PI) / 180);
      g.fillStyle = style.view;
      g.globalAlpha = 0.25;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(-reach * 0.42, -reach);
      g.lineTo(reach * 0.42, -reach);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = style.view;
      g.lineWidth = 1.4 * dpr;
      g.stroke();
      g.restore();
      g.fillStyle = style.view;
      g.beginPath();
      g.arc(vx, vy, 2.6 * dpr, 0, Math.PI * 2);
      g.fill();
    }
  };

  window.RomeMock = M;
})();
