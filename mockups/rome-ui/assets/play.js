// Shared content and behaviour for the three gameplay HUD variations. A page provides the layout
// and containers; this fills them with the same sample content so only the arrangement differs:
//   #menu #date #clock #place #tracker #waypoint #mini  [data-res="ids"]  [data-dock="ids"]
//   [data-hot]  #panel (#panelTitle #panelBody #panelClose)  #tmRead #tmSlab
(function () {
  var M = RomeMock, D = RomeData, I = RomeIcon;
  var $ = function (id) { return document.getElementById(id); };
  var set = function (id, html) { var el = $(id); if (el) el.innerHTML = html; };
  var c = M.city;
  var MAP = { land: "#efe9db", quarter: "#d8cdb6", water: "#7fa3b5", street: "#8a7868", major: "#4f4036", wall: "#8e2b22", site: "#2f241e", ruin: "#a59c8c", green: "#9aa77a", mark: "#b8860b", view: "#a3261c" };
  var figures = D.figures.filter(function (f) { return f.here; });
  var DOCK = {
    status: ["World", "laurel"], economy: ["Economy", "scales"], resources: ["Resources", "amphora"], map: ["Map", "map"], people: ["People", "people"],
    quests: ["Errands", "scroll"], inventory: ["Satchel", "satchel"], walk: ["Walk", "walk"], time: ["Time", "hourglass"], tour: ["Tour", "flag"], menu: ["Menu", "menu"],
  };
  var RES = {};
  M.resources.forEach(function (r) { RES[r.id] = r; });

  // --- panel contents ---------------------------------------------------------------------------------
  function census(l, v, n) { return "<div><dt>" + l + "</dt><dd>" + v + (n ? "<small>" + n + "</small>" : "") + "</dd></div>"; }
  function band(l, pct, t) { return '<div class="band"><div class="band-head"><span>' + l + "</span><b>" + t + '</b></div><div class="band-track"><div class="band-fill" style="width:' + pct + '%"></div></div></div>'; }
  function tablet(icon, name, a, b, d, away, act) {
    return '<li class="wax' + (away ? " away" : "") + '"><span class="seal">' + I(icon, 20) + "</span><div><b>" + name + "</b><span>" + a + "</span><span><em>" + b + "</em></span>" + (d ? "<small>" + d + "</small>" : "") + "</div>" + (act || "") + "</li>";
  }
  var go = '<button class="plaque sm">' + I("target", 14) + "</button>";
  var TITLES = { status: "State of the city", economy: "Economy", resources: "Resources", map: "Map", people: "People", quests: "Errands", inventory: "Satchel", menu: "Menu", tour: "Guided tour" };
  var BODY = {
    status: function () {
      return "<p><b>" + c.era + "</b> — " + c.blurb + "</p><dl class='census'>" +
        census("People", "c. 800,000", c.popRange + " (estimate)") + census("Trend", c.trend + "% a decade", "steady") +
        census("Houses and shops", c.buildings.toLocaleString()) + census("Monuments", c.monuments, c.ruins + " in ruin · " + c.rising + " rising") +
        census("Streets", c.streetsKm + " km") + census("Residents followed", "1,600", c.outdoors.toLocaleString() + " out of doors now") + "</dl>" +
        band("Monuments standing", c.intact, c.intact + "%") + band("Life expectancy at birth", (c.lifeBirth / 50) * 100, c.lifeBirth + " years · " + c.lifeAdult + " for adults") +
        '<h3 class="rubric">Chronicle</h3><ul class="told">' + M.chronicle.map(function (e) { return '<li><b class="y">' + M.fmtYear(e.year) + "</b><div><b>" + e.title + "</b><span>" + e.text + "</span></div></li>"; }).join("") + "</ul>";
    },
    economy: function () {
      var e = M.economy, max = M.goods[0].n;
      return "<dl class='census'>" + census("Supply routes", e.routes) + census("Deliveries", e.deliveries.toLocaleString(), "shops and sites supplied") + census("Shops and workshops", e.shops.toLocaleString(), e.share + "% of buildings") + "</dl>" +
        '<div class="row" style="margin-bottom:8px"><button class="plaque">' + I("routes", 16) + " Show the carriers' routes</button></div>" +
        '<h3 class="rubric">What the carters and porters bring</h3><ul class="goods">' + M.goods.map(function (g) {
          return "<li>" + I(g.icon, 22) + "<div><b>" + g.label + "</b>" + (g.now ? ' <em style="color:var(--good)">on the road now</em>' : "") + '<span class="bar" style="width:' + (g.n / max) * 100 + "%;background:" + g.color + '"></span><small>' + g.how + ", from " + g.from + '</small></div><b class="n">' + g.n.toLocaleString() + "</b></li>";
        }).join("") + "</ul>";
    },
    resources: function () {
      return "<p>A city of about <b>800,000</b> eats roughly <b>" + M.grainTonnes.toLocaleString() + " tonnes</b> of grain a year (reckoned at 200 kg a head).</p>" +
        '<h3 class="rubric">In the storehouses</h3><ul class="cards">' + M.goods.map(function (g) { return '<li class="wax">' + I(g.icon, 22) + "<b>" + g.label + "</b><span>" + g.n.toLocaleString() + " deliveries · " + g.routes + " routes</span><small>from " + g.from + "</small></li>"; }).join("") +
        '</ul><h3 class="rubric">Public works</h3><ul class="told">' + D.infrastructure.map(function (r) { return '<li><b class="y">' + r.count + "</b><div><b>" + r.label + "</b><span>" + r.names.join(", ") + (r.count > r.names.length ? ", and more" : "") + "</span></div></li>"; }).join("") + "</ul>";
    },
    map: function () {
      return '<div class="tabs"><button class="plaque sm">Whole city</button><button class="plaque sm purple">Centre</button><button class="plaque sm">Quarter</button></div><div class="bigmap marble"><canvas id="bigmap"></canvas></div>' +
        '<p class="fine" style="margin-top:8px">Click or drag on the plan to move the view; stars mark named figures.</p><h3 class="rubric">Go to</h3><div class="row">' +
        ["Forum", "Colosseum", "Pantheon", "Trajan", "Baths", "Circus", "Subura", "Emporium", "Trastevere", "Seven Hills"].map(function (p) { return '<button class="plaque sm">' + p + "</button>"; }).join("") + "</div>";
    },
    people: function () {
      return '<div class="tabs"><button class="plaque sm purple">Named (3)</button><button class="plaque sm">Residents</button><button class="plaque sm">Other ages</button></div><ul class="tablets">' +
        D.figures.map(function (n) { return tablet("laurel", n.name, n.title + " · " + n.age, n.status, n.here ? "At " + n.place : "", !n.here, n.here ? go : ""); }).join("") + "</ul>" +
        '<h3 class="rubric">In the streets nearby</h3><ul class="tablets">' + M.residents.slice(0, 4).map(function (r) { return tablet(r.out ? "walk" : "house", r.name, r.job + " · " + r.rank, r.doing, r.where + " · " + r.dist + " m", !r.out, go); }).join("") + "</ul>" +
        '<h3 class="rubric">Other ages</h3><ul class="told">' + M.otherAges.map(function (o) { return '<li><b class="y">' + o.year + "</b><div><b>" + o.name + "</b><span>" + o.title + "</span></div></li>"; }).join("") + "</ul>";
    },
    quests: function () {
      return M.quests.map(function (q) {
        return '<div class="quest papyrus scroll' + (q.active ? " on" : "") + '"><span class="pay">' + q.reward + " " + c.coin + "</span><h3>" + q.title + '</h3><div class="who">' + q.giver + "</div><p>" + q.brief + '</p><ul class="steps">' +
          q.steps.map(function (x) { return '<li class="' + (x.done ? "done" : "") + '">' + I(x.done ? "check" : "pin", 15) + x.t + "</li>"; }).join("") + '</ul><button class="plaque sm' + (q.active ? "" : " purple") + '">' + (q.active ? "Set aside" : "Take it") + "</button></div>";
      }).join("");
    },
    inventory: function () {
      var cells = "";
      for (var i = 0; i < 15; i++) {
        var it = M.inventory[i];
        cells += "<li" + (i === 0 ? ' class="sel"' : "") + ">" + (it ? I(it.icon, 30) + (it.qty > 1 ? "<span>" + it.qty + "</span>" : "") : "") + "</li>";
      }
      return '<ul class="floor tesserae">' + cells + '</ul><h3 class="rubric">' + M.inventory[0].name + '</h3><p class="dim">' + M.inventory[0].note + "</p>";
    },
    tour: function () {
      var T = D.tour, s = T.stops[2];
      return "<p><b>" + T.guide.name + "</b>, who " + T.guide.occupation + ".</p><h3 class='rubric'>" + s.title + " · stop 3 of " + T.stops.length + "</h3><p>" + s.say[0] + "</p>" +
        '<div class="row"><button class="plaque sm">' + I("back", 14) + ' Back</button><button class="plaque sm purple">Walk on ' + I("chevron", 14) + '</button><button class="plaque sm">' + I("talk", 14) + " Talk with her</button></div>";
    },
    menu: function () {
      return '<div class="menu-list">' + [["play", "Return to Rome", "purple"], ["walk", "Walk the streets"], ["hourglass", "Time control"], ["flag", "Guided tour"], ["gear", "Display and clock"], ["palette", "Interface style"], ["eye", "Hide the interface"]].map(function (m) {
        return '<button class="plaque ' + (m[2] || "") + '">' + I(m[0], 18) + " " + m[1] + "</button>";
      }).join("") + "</div>";
    },
  };

  var stage, cfg, open = null, side = false;

  // force: open this body even if it is already showing (used by the sidebar open/closed states)
  function openPanel(id, force) {
    var el = $("panel");
    open = id && (force || id !== open) ? id : null;
    side = !!open;
    stage.dataset.side = side ? "open" : "closed";
    document.querySelectorAll(".review [data-side]").forEach(function (b) { b.setAttribute("aria-pressed", String((b.dataset.side === "open") === side)); });
    document.querySelectorAll("[data-cmd]").forEach(function (b) { if (BODY[b.dataset.cmd]) b.setAttribute("aria-pressed", String(b.dataset.cmd === open)); });
    if (!el) return;
    if (!open) { el.hidden = true; return; }
    el.hidden = false;
    set("panelTitle", TITLES[open]);
    set("panelBody", BODY[open]());
    $("panelBody").scrollTop = 0;
    var big = $("bigmap");
    if (big) M.drawPlan(big, MAP, { span: 3600, cx: 200, cz: 60, marks: figures, view: cfg.view });
  }

  function setView(v) {
    stage.dataset.view = v;
    document.querySelectorAll(".review [data-view]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.view === v)); });
    document.querySelectorAll('[data-cmd="walk"]').forEach(function (b) {
      var onFoot = v === "street";
      b.innerHTML = "<span>" + I(onFoot ? "eagle" : "walk", b.dataset.ico ? +b.dataset.ico : 26) + "</span>" + (b.dataset.bare !== undefined ? "" : "<i>" + (onFoot ? "Fly" : "Walk") + "</i>");
      b.title = onFoot ? "Rise to the bird's-eye view (Tab)" : "Walk the streets (Tab)";
      b.setAttribute("aria-pressed", String(onFoot));
    });
    set("place", v === "street" ? "<b>Clivus Suburanus</b><small>Subura</small>" : "<b>" + cfg.place[0] + "</b><small>" + cfg.place[1] + "</small>");
    var mini = $("mini");
    if (mini) M.drawPlan(mini, MAP, v === "street" ? { span: 520, cx: 380, cz: -300, marks: figures, view: { x: 380, z: -300, bearing: 20, reach: 90 } } : { span: 7200, marks: figures, view: cfg.view });
    var keep = side && cfg.sidebar;
    open = null;
    if (cfg.onView) cfg.onView(v);
    if (keep && v !== "time") openPanel(cfg.sidebar[v] || cfg.sidebar.aerial, true);
    else openPanel(null);
  }

  function setSide(on) {
    var v = stage.dataset.view === "street" ? "street" : "aerial";
    if (on) openPanel((cfg.sidebar && cfg.sidebar[v]) || "status", true);
    else openPanel(null);
  }

  function boot(config) {
    cfg = config;
    stage = $("stage");
    RomeTex.dress("domus");
    var bare = function (el) { return el && el.dataset.bare !== undefined; };

    var menu = $("menu");
    if (menu) menu.innerHTML = I("menu", bare(menu) ? 24 : 17) + (bare(menu) ? "" : " Menu");
    set("date", '<b class="incised">A·V·C ' + M.toRoman(M.auc(c.year)) + "</b><small>" + M.fmtYear(c.year) + " · " + c.era + "</small>");
    set("clock", "<b>" + c.clock + "</b><small>" + c.hora + "</small>");
    document.querySelectorAll("[data-res]").forEach(function (el) {
      el.innerHTML = el.dataset.res.split(",").map(function (id) { var r = RES[id]; return '<span class="res" title="' + r.label + '">' + I(r.icon, 17) + "<b>" + r.value + "</b><small>" + r.label + "</small></span>"; }).join("");
    });
    document.querySelectorAll("[data-dock]").forEach(function (el) {
      var size = +(el.dataset.ico || 26), noLabel = bare(el);
      el.innerHTML = el.dataset.dock.split(",").map(function (id) {
        if (id === "|") return '<span class="sep"></span>';
        var d = DOCK[id];
        return '<button class="medal" data-cmd="' + id + '" title="' + d[0] + '"' + (noLabel ? " data-bare" : "") + ' data-ico="' + size + '"><span>' + I(d[1], size) + "</span>" + (noLabel ? "" : "<i>" + d[0] + "</i>") + "</button>";
      }).join("");
    });
    document.querySelectorAll("[data-hot]").forEach(function (el) {
      el.innerHTML = M.inventory.slice(0, 5).map(function (it, i) { return "<li" + (i === 3 ? ' class="sel"' : "") + ' title="' + it.name + '">' + I(it.icon, 24) + (it.qty > 1 ? "<span>" + it.qty + "</span>" : "") + "</li>"; }).join("");
    });
    var q = M.quests[1];
    set("tracker", "<h3>" + q.title + "<small>" + q.reward + " " + c.coin + '</small></h3><ul class="steps">' + q.steps.map(function (x) { return '<li class="' + (x.done ? "done" : "") + '">' + I(x.done ? "check" : "pin", 15) + x.t + "</li>"; }).join("") + "</ul>");
    set("waypoint", I("pin", 26) + "<span>Campus · 412 m</span>");
    set("compass", '<span style="left:14%">NW</span><span class="c" style="left:36%">N</span><span style="left:58%">NE</span><span class="c" style="left:80%">E</span><span class="goal" style="left:66%"></span>');
    var close = $("panelClose");
    if (close) close.innerHTML = I("close", 14);

    // time control
    var Y = c.year, span = D.range[1] - D.range[0];
    set("tmRead", '<div class="k">Time control</div><div class="y incised">' + M.fmtYear(Y) + "</div><div><b>" + c.era + "</b></div><p>c. 800,000 people · 158 monuments · 23 great streets.</p>");
    set("tmSlab", '<div class="tm-top">' + ["back", "rewind", "play", "forward", "chevron"].map(function (n, i) { return '<button class="plaque' + (i === 2 ? " purple" : "") + '">' + I(n, 16) + "</button>"; }).join("") +
      '<span style="width:10px"></span>' + [5, 10, 25, 50, 100].map(function (v) { return '<button class="plaque sm' + (v === 25 ? " purple" : "") + '">' + v + "</button>"; }).join("") +
      '<span class="fine">years a second</span><span class="sp"></span><button class="plaque purple">Enter Rome in ' + M.fmtYear(Y) + '</button><button class="plaque" data-view="aerial">Close</button></div>' +
      '<div class="tm-strip"><div class="eras">' + D.eras.map(function (e) { return '<span style="width:' + ((Math.min(e.to, D.range[1]) - e.from) / span) * 100 + '%">' + e.name + "</span>"; }).join("") + "</div>" +
      '<svg viewBox="0 0 1000 44" preserveAspectRatio="none"><path d="' + M.popPath(1000, 44, true) + '" fill="rgba(163,38,28,.14)"/><path d="' + M.popPath(1000, 44) + '" fill="none" stroke="#a3261c" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>' +
      '<div class="ticks">' + D.events.map(function (e) { return '<i title="' + M.fmtYear(e.year) + " · " + e.title + '" style="left:' + M.yearT(e.year) * 100 + '%"></i>'; }).join("") + "</div>" +
      '<div class="ax">' + [-1000, -800, -600, -400, -200, 1, 200, 400, 600, 800, 1000, 1200, 1400].map(function (y) { return '<span style="left:' + M.yearT(y) * 100 + '%">' + M.fmtYear(y) + "</span>"; }).join("") + "</div>" +
      '<div class="hand" style="left:' + M.yearT(Y) * 100 + '%"><b>' + M.fmtYear(Y) + "</b></div></div>");

    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-view], [data-side], [data-cmd], #menu, #panelClose, #date");
      if (!t) return;
      if (t.dataset.side) return setSide(t.dataset.side === "open");
      if (t.dataset.view) return setView(t.dataset.view);
      if (t.id === "menu") return openPanel("menu");
      if (t.id === "panelClose") return openPanel(null);
      if (t.id === "date") return setView("time");
      var cmd = t.dataset.cmd;
      if (cmd === "walk") return setView(stage.dataset.view === "street" ? "aerial" : "street");
      if (cmd === "time") return setView("time");
      if (cmd === "menu") return openPanel("menu");
      if (BODY[cmd]) openPanel(cmd);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Tab") { e.preventDefault(); setView(stage.dataset.view === "street" ? "aerial" : "street"); }
      else if (e.key === "Escape") { if (stage.dataset.view === "time") setView("aerial"); else openPanel(open ? null : "menu"); }
    });
    var start = (location.hash || "#" + (cfg.start || "aerial")).slice(1).split("+");
    if (start[1] === "open") side = true;
    setView(start[0]);
  }

  window.RomePlay = { boot: boot, bodies: BODY, titles: TITLES, open: openPanel, setView: function (v) { setView(v); }, setSide: setSide, MAP: MAP, figures: figures };
})();
