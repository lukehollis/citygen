// The sidebar bodies for the dark kit (dark.css). Same sample content as before, but set as plain
// rows on one ground: no cards inside frames, one filled button at most. Replaces the bodies that
// play.js defines and adds dossier (the person you selected), codex (the place you are at) and
// acta (what is happening). Also switches the plan to its dark colours.
(function () {
  var M = RomeMock, D = RomeData, I = RomeIcon, P = RomePlay;
  var c = M.city, s = M.selected, B = P.bodies, T = P.titles;
  var onFoot = function () { return document.getElementById("stage").dataset.view === "street"; };
  var clock = function (h) { var m = Math.round((h % 1) * 60); return String(Math.floor(h)).padStart(2, "0") + ":" + String(m).padStart(2, "0"); };

  // the plan in dark: gilt monuments, cinnabar walls, pale streets
  var DARK = { land: "#1a0e0b", quarter: "#3f281f", water: "#4f7584", street: "#8f7c68", major: "#dccbab", wall: "#d4573d", site: "#e3c078", ruin: "#77695c", green: "#3d4d32", mark: "#ffffff", view: "#f4ebdc" };
  Object.keys(DARK).forEach(function (k) { P.MAP[k] = DARK[k]; });

  var h = function (t) { return '<h3 class="sb-h">' + t + "</h3>"; };
  var stat = function (l, v, n) { return "<div><dt>" + l + "</dt><dd>" + v + (n ? "<small>" + n + "</small>" : "") + "</dd></div>"; };
  var meter = function (l, pct, t) { return '<div class="sb-meter"><div><span>' + l + "</span><b>" + t + '</b></div><i><b style="width:' + pct + '%"></b></i></div>'; };
  var row = function (k, title, sub, act, cls) { return "<li" + (cls ? ' class="' + cls + '"' : "") + '><span class="k">' + k + "</span><div><b>" + title + "</b>" + (sub ? "<span>" + sub + "</span>" : "") + "</div>" + (act || "") + "</li>"; };
  var rows = function (items, cls) { return '<ul class="sb-rows' + (cls ? " " + cls : "") + '">' + items.join("") + "</ul>"; };
  var btn = function (label, icon, cls, title) { return '<button class="sb-btn' + (cls ? " " + cls : "") + '"' + (title ? ' title="' + title + '"' : "") + ">" + (icon ? I(icon, 14) : "") + (label || "") + "</button>"; };
  var tabs = function (list, on) { return '<div class="sb-tabs" role="tablist">' + list.map(function (t, i) { return '<button role="tab" aria-selected="' + (i === on) + '">' + t + "</button>"; }).join("") + "</div>"; };
  var acts = function (list) { return '<div class="sb-acts">' + list.join("") + "</div>"; };
  var goTo = btn("", "target", "icon", "Go to");

  B.status = function () {
    return "<p><b>" + c.era + '.</b> <span class="sb-dim">' + c.blurb + "</span></p>" + '<dl class="sb-stats">' +
      stat("People", "c. 800,000", c.popRange + " (estimate)") + stat("Trend", c.trend + "% a decade", "steady") +
      stat("Houses and shops", c.buildings.toLocaleString()) + stat("Monuments", c.monuments, c.ruins + " in ruin · " + c.rising + " rising") +
      stat("Streets", c.streetsKm + " km") + stat("Residents followed", "1,600", c.outdoors.toLocaleString() + " out of doors now") + "</dl>" +
      meter("Monuments standing", c.intact, c.intact + "%") + meter("Life expectancy at birth", (c.lifeBirth / 50) * 100, c.lifeBirth + " years · " + c.lifeAdult + " for adults") +
      h("Chronicle") + rows(M.chronicle.map(function (e) { return row(M.fmtYear(e.year), e.title, e.text); }));
  };

  B.economy = function () {
    var e = M.economy, max = M.goods[0].n;
    return '<dl class="sb-stats three">' + stat("Supply routes", e.routes) + stat("Deliveries", e.deliveries.toLocaleString()) + stat("Shops", e.shops.toLocaleString(), e.share + "% of buildings") + "</dl>" +
      acts([btn("Show the carriers’ routes", "routes")]) + h("What the carters and porters bring") + '<ul class="sb-rows sb-goods">' +
      M.goods.map(function (g) {
        return '<li><span class="k">' + I(g.icon, 20) + "</span><div><b>" + g.label + "</b>" + (g.now ? "<em>on the road now</em>" : "") + '<i class="bar" style="width:' + (g.n / max) * 100 + '%"></i><span>' + g.how + ", from " + g.from + '</span></div><b class="n">' + g.n.toLocaleString() + "</b></li>";
      }).join("") + "</ul>";
  };

  B.resources = function () {
    return "<p>A city of about <b>800,000</b> eats roughly <b>" + M.grainTonnes.toLocaleString() + ' tonnes</b> of grain a year <span class="sb-dim">(reckoned at 200 kg a head)</span>.</p>' +
      h("In the storehouses") + rows(M.goods.map(function (g) { return row(I(g.icon, 20), g.label, g.n.toLocaleString() + " deliveries · " + g.routes + " routes · from " + g.from); }), "icons") +
      h("Public works") + rows(D.infrastructure.map(function (r) { return row(r.count, r.label, r.names.join(", ") + (r.count > r.names.length ? ", and more" : "")); }));
  };

  // the canvas keeps the id play.js draws into when a panel opens
  B.map = function () {
    return tabs(["Whole city", "Centre", "Quarter"], 1) + '<div class="sb-map"><canvas id="bigmap"></canvas></div><p class="sb-note">Click or drag on the plan to move the view; stars mark named figures.</p>' +
      h("Go to") + acts(["Forum", "Colosseum", "Pantheon", "Trajan", "Baths", "Circus", "Subura", "Emporium", "Trastevere", "Seven Hills"].map(function (p) { return btn(p); }));
  };

  B.people = function () {
    var person = function (icon, name, a, b, d, away, act) {
      return '<li class="' + (away ? "away" : "") + '"><span class="sb-face">' + I(icon, 17) + "</span><div><b>" + name + "</b><span>" + a + "</span><span><i>" + b + "</i>" + (d ? " · " + d : "") + "</span></div>" + (act || "") + "</li>";
    };
    return tabs(["Named (3)", "Residents", "Other ages"], 0) + '<ul class="sb-rows sb-people">' +
      D.figures.map(function (n) { return person("laurel", n.name, n.title + " · " + n.age, n.status, "", !n.here, n.here ? goTo : ""); }).join("") + "</ul>" +
      h("In the streets nearby") + '<ul class="sb-rows sb-people">' + M.residents.slice(0, 4).map(function (r) { return person(r.out ? "walk" : "house", r.name, r.job + " · " + r.rank, r.doing, r.dist + " m", !r.out, goTo); }).join("") + "</ul>" +
      h("Other ages") + rows(M.otherAges.map(function (o) { return row(o.year, o.name, o.title); }));
  };

  // the errand in hand is the one the screen is tracking (Carry water)
  B.quests = function () {
    return M.quests.map(function (q, i) {
      var inHand = i === 1;
      return '<article class="sb-errand' + (inHand ? " on" : "") + '">' + (inHand ? '<span class="sb-flag">In hand</span>' : "") + "<header><h3>" + q.title + '</h3><span class="pay">' + q.reward + " " + c.coin + '</span></header><div class="who">' + q.giver + "</div><p>" + q.brief + '</p><ul class="sb-steps">' +
        q.steps.map(function (x) { return '<li class="' + (x.done ? "done" : "") + '">' + I(x.done ? "check" : "pin", 15) + "<span>" + x.t + "</span></li>"; }).join("") + "</ul>" +
        acts(inHand ? [btn("Show the way", "pin", "go"), btn("Set aside")] : [btn("Take it")]) + "</article>";
    }).join("");
  };

  B.inventory = function () {
    var cells = "", it = M.inventory[3];
    for (var i = 0; i < 15; i++) {
      var x = M.inventory[i];
      cells += "<li" + (i === 3 ? ' class="sel"' : "") + (x ? ' title="' + x.name + '"' : "") + ">" + (x ? I(x.icon, 28) + (x.qty > 1 ? "<span>" + x.qty + "</span>" : "") : "") + "</li>";
    }
    return '<ul class="sb-slots">' + cells + "</ul><p><b>" + it.name + '.</b> <span class="sb-dim">' + it.note + "</span></p>" + acts([btn("Hand over", "", "go"), btn("Set down")]) +
      h("Purse") + "<p><b>" + c.purse + " " + c.coin + '.</b> <span class="sb-dim">What you earn from errands goes in here.</span></p>';
  };

  B.tour = function () {
    var t = D.tour, st = t.stops[2];
    return '<p class="sb-meta">' + t.guide.name + " · stop 3 of " + t.stops.length + "</p>" + h(st.title) + '<blockquote class="sb-quote">' + st.say[0] + "</blockquote>" +
      acts([btn("Walk on", "chevron", "go"), btn("Back", "back"), btn("Talk with her", "talk")]);
  };

  B.menu = function () {
    return '<ul class="sb-menu">' + [["play", "Return to Rome", "Esc"], ["walk", "Walk the streets", "Tab"], ["hourglass", "Time control", "T"], ["flag", "Guided tour"], ["gear", "Display and clock"], ["palette", "Interface style"], ["eye", "Hide the interface", "H"]].map(function (m) {
      return "<li><button>" + I(m[0], 18) + "<span>" + m[1] + "</span>" + (m[2] ? "<kbd>" + m[2] + "</kbd>" : "") + "</button></li>";
    }).join("") + "</ul>";
  };

  T.dossier = s.name;
  B.dossier = function () {
    var kin = [["Grandfather", "Gaius Licinius Clemens", "AD 225 to 289", 257], ["Father", "Marcus Licinius Secundus", "AD 253 to 317", 285], ["Mother", "Popidia Procula", "AD 265 to 316", 291]];
    return '<p class="sb-meta">' + s.line + " · born " + s.born + "</p><p><b>Now, " + c.hora + ":</b> " + s.now + ".</p>" + acts([btn("Talk", "talk", "go"), btn("Go to", "target"), btn("Follow", "eye"), btn("Enter", "house")]) +
      h("His day") + '<ul class="sb-rows wide">' + s.plan.map(function (p) { return '<li class="' + (16.67 >= p.from && 16.67 < p.to ? "now" : "") + '"><span class="k">' + clock(p.from) + "–" + clock(p.to) + "</span><div>" + p.label + "</div></li>"; }).join("") + "</ul>" +
      h("His family, through time") + '<ul class="sb-rows plain">' + kin.map(function (k) { return "<li><div><b>" + k[1] + "</b><span>" + k[0] + " · " + k[2] + "</span></div>" + btn("AD " + k[3], "hourglass", "", "See Rome in their day") + "</li>"; }).join("") + "</ul>" +
      '<p class="sb-note">Each year takes you to the same streets in that relative’s lifetime.</p>';
  };

  T.codex = "Codex";
  B.codex = function () {
    if (onFoot()) {
      var q = D.quarters.filter(function (x) { return x.id === "a5-subura-empire"; })[0];
      return '<h3 class="sb-title">Subura</h3><p class="sb-meta">Quarter · ' + q.ha + " ha · about " + q.people / 1000 + "k people · " + q.floors + " storeys</p>" +
        "<p>The packed valley north-east of the Forum: about 95% built up, blocks of five storeys with shops below and the poorest families under the roof.</p>" +
        '<blockquote class="sb-quote">“' + D.tour.stops[3].say[0] + "”<cite>Aurelia Severa, baker</cite></blockquote>" +
        h("Streets") + '<p class="sb-dim">' + q.streets.join(" · ") + "</p>" +
        h("Seen so far") + rows([row(I("check", 15), "Clivus Suburanus", "the street you are on"), row(I("check", 15), "Lacus Juturnae", "fountain by the Forum"), row("?", "Argiletum", "not yet walked", "", "away")], "icons");
    }
    var e = D.codex["a-basilica-julia"];
    return '<h3 class="sb-title">' + e.name + '</h3><p class="sb-meta">' + e.kind.charAt(0).toUpperCase() + e.kind.slice(1) + " · built " + M.fmtYear(e.from) + " · ruined " + M.fmtYear(e.ruin) + "</p><p>" + e.text + "</p>" +
      acts([btn("Enter", "house", "go"), btn("See it built, " + M.fmtYear(e.from), "hourglass"), btn("See it ruined, " + M.fmtYear(e.ruin), "hourglass")]) +
      h("Around it") + rows(D.quarters[0].events.slice(-3).map(function (x) { return row(M.fmtYear(x.year), x.title); }));
  };

  T.acta = "What is happening";
  B.acta = function () {
    var r = function (icon, when, text) { return '<li><span class="k">' + I(icon, 18) + '</span><div><small class="sb-kick">' + when + "</small>" + text + "</div></li>"; };
    return h("This hour") + rows([r("sack", "moving now", "<b>Wool and cloth</b> from the Porta Aurelia: 24 routes."), r("water", "moving now", "<b>Water</b> from the Lacus Juturnae: 14 routes."), r("grain", "20:00, nightfall", "The carts roll: grain, wine, oil, firewood.")], "icons") +
      h("This year") + rows(D.rising.map(function (w) { return r("stone", "rising", "<b>" + w.name + "</b>: begun " + M.fmtYear(w.begun) + ", done " + M.fmtYear(w.done) + "."); }).concat([r("laurel", "in Rome", "<b>Helena</b> at the Sessorian Palace; <b>Sylvester</b> at the Lateran.")]), "icons") +
      h("Ahead") + rows(D.ahead.slice(0, 4).map(function (e) { return row(M.fmtYear(e.year), e.title); }));
  };
})();
