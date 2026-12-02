// Parts for the genre and hybrid variations of the Corners game screen. A page marks containers
// with data-part="sel|cmd|cbar|hot9|vitals|log|keys|age|lenses|rings|objective|found|tabstrip" and
// they are filled for the current view (bird's-eye or on foot). Also adds three sidebar bodies:
// dossier (the person you selected), codex (the place you are at), acta (what is happening).
(function () {
  var M = RomeMock, D = RomeData, I = RomeIcon, P = RomePlay;
  var c = M.city, s = M.selected, Y = c.year;
  var KIND = { home: "#55607f", errand: "#a8822e", work: "#8e3b2a", meal: "#5f8a45", leisure: "#3f7f8c" };
  var clock = function (h) { var m = Math.round((h % 1) * 60); return String(Math.floor(h)).padStart(2, "0") + ":" + String(m).padStart(2, "0"); };
  var view = function () { return document.getElementById("stage").dataset.view === "street" ? "street" : "aerial"; };
  var target = M.residents[3]; // the person in front of you on foot
  var era = M.eraAt(Y);

  function ring(pct, size, color) {
    var r = size / 2 - 4, len = 2 * Math.PI * r;
    return '<svg class="ring" viewBox="0 0 ' + size + " " + size + '"><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="rgba(0,0,0,.45)" stroke-width="4"/><circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r +
      '" fill="none" stroke="' + (color || "#e8c170") + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="' + (len * pct).toFixed(1) + " " + len.toFixed(1) + '"/></svg>';
  }

  var PARTS = {
    // what you clicked from above, or who you are facing on foot
    sel: function (v) {
      if (v === "street") {
        return '<span class="seal">' + I("people", 30) + '</span><div><h3 class="incised">' + target.name + '</h3><div class="l">' + target.job + " · " + target.rank + '</div><div class="l">' + target.doing + "</div></div>";
      }
      return '<span class="seal">' + I("people", 30) + '</span><div><h3 class="incised">' + s.name + '</h3><div class="l">' + s.line + '</div><div class="life">' + s.born + '<span><i style="width:' + s.lifePct + '%"></i></span>' + s.died + '</div><div class="l"><b style="font-style:normal">' + c.clock + "</b> " + s.now + '</div><div class="day">' +
        s.plan.map(function (p) { return '<i title="' + p.label + '" style="width:' + ((p.to - p.from) / 24) * 100 + "%;background:" + KIND[p.kind] + '"></i>'; }).join("") + '<u style="left:' + (16.67 / 24) * 100 + '%"></u></div></div>';
    },
    // commands for the selection first, then the global ones
    cmd: function (v) {
      var list = v === "street"
        ? [["talk", "Talk", "E", "", 1], ["eye", "Follow", "F"], ["satchel", "Give", "G"], ["scroll", "Errands", "Q", "quests"], ["satchel", "Satchel", "I", "inventory"], ["map", "Map", "M", "map"], ["eagle", "Fly", "Tab", "walk"], ["hourglass", "Time", "T", "time"], ["menu", "Menu", "Esc", "menu"]]
        : [["target", "Go to", "Z", "", 1], ["eye", "Follow", "F"], ["talk", "Talk", "E"], ["house", "Enter", "R"], ["routes", "Day route", "D"], ["laurel", "Family", "G", "dossier"], ["walk", "Walk here", "Tab", "walk"], ["hourglass", "Time", "T", "time"], ["map", "Map", "M", "map"]];
      return list.map(function (b) { return '<button class="cmdb' + (b[4] ? " hot1" : "") + '"' + (b[3] ? ' data-cmd="' + b[3] + '"' : "") + ">" + I(b[0], 20) + "<i>" + b[1] + "</i><kbd>" + b[2] + "</kbd></button>"; }).join("");
    },
    // the compass carries the places worth walking to
    cbar: function (v) {
      var pois = v === "street"
        ? [["water", "Fountain", "60 m", 24], ["column", "Forum", "480 m", 43], ["pin", "Errand", "412 m", 63, 1], ["laurel", "Sylvester", "1.6 km", 84]]
        : [["column", "Colosseum", "640 m", 22], ["pin", "Errand", "510 m", 58, 1], ["laurel", "Helena", "2.6 km", 80]];
      return '<div class="rule"></div>' + [["W", 8], ["NW", 29], ["N", 50, 1], ["NE", 71], ["E", 92]].map(function (t) { return '<span class="tick' + (t[2] ? " c" : "") + '" style="left:' + t[1] + '%">' + t[0] + "</span>"; }).join("") +
        '<span class="mark"></span>' + pois.map(function (p) { return '<span class="poi' + (p[4] ? " goal" : "") + '" style="left:' + p[3] + '%" title="' + p[1] + '">' + I(p[0], 21) + "<small>" + p[2] + "</small></span>"; }).join("");
    },
    hot9: function () {
      var out = "";
      for (var i = 0; i < 9; i++) {
        var it = M.inventory[i];
        out += '<li class="' + (i === 3 ? "sel" : "") + (it ? "" : " empty") + '"' + (it ? ' title="' + it.name + '"' : "") + "><kbd>" + (i + 1) + "</kbd>" + (it ? I(it.icon, 25) + (it.qty > 1 ? "<span>" + it.qty + "</span>" : "") : "") + "</li>";
      }
      return out;
    },
    // purse, daylight left, and progress on the errand in hand
    vitals: function () {
      return '<span class="purse" title="Purse">' + I("coins", 17) + c.purse + " " + c.coin + '</span><span class="sun" title="Daylight: carts roll at nightfall"><u style="left:' + (16.67 / 24) * 100 + '%"></u></span><span class="purse" title="Bread">' + I("bread", 17) + "2</span>";
    },
    log: function (v) {
      var lines = v === "street"
        ? ["<b>Errand taken:</b> Carry water (26 " + c.coin + ")", "<b>Collected:</b> water at the Lacus Juturnae", "<b>Flavia Paulla</b> greets you: “Salve.”"]
        : ["<b>Selected:</b> " + s.name + ", artisan", "<b>Moving now:</b> wool and cloth, 24 routes", "<b>At 20:00</b> the carts roll: grain, wine, oil"];
      return lines.map(function (l) { return "<p>" + l + "</p>"; }).join("");
    },
    keys: function (v) {
      var list = v === "street" ? [["E", "Talk"], ["F", "Follow"], ["J", "Codex"], ["Tab", "Eagle view"]] : [["Click", "Inspect"], ["Tab", "Descend here"], ["J", "Codex"], ["T", "Time"]];
      return list.map(function (k) { return "<span>" + k[1] + " <kbd>" + k[0] + "</kbd></span>"; }).join("");
    },
    objective: function () {
      var q = M.quests[1];
      return "<small>Errand · 26 " + c.coin + "</small><b>" + q.title + "</b><span>" + q.steps[1].t + " · 412 m</span>";
    },
    found: function (v) {
      return v === "street" ? "<small>Discovered</small><b>Clivus Suburanus</b><span>Subura · added to your codex</span>" : "<small>In view</small><b>Forum Romanum</b><span>the paved square · 71 monuments around it</span>";
    },
    // time as a dial: step to the next thing that happens, run, or open the ages
    age: function () {
      var next = D.rising[0], t = (Y - era.from) / (era.to - era.from);
      return '<div class="age-next shade"><b>NEXT · ' + M.fmtYear(next.done) + "</b><br>" + next.name + " is finished</div>" +
        '<button class="age-main" data-cmd="time" title="Open the ages">' + ring(t, 122) + "<small>" + c.hora + "</small><b>" + M.fmtYear(Y) + "</b><small>" + c.clock + "</small></button>" +
        '<div class="age-side"><button class="plaque sm" title="Back one age">' + I("rewind", 13) + '</button><button class="plaque sm purple" title="Advance to ' + M.fmtYear(next.done) + '">' + I("play", 13) + " " + M.fmtYear(next.done) + '</button><button class="plaque sm" title="On one age">' + I("forward", 13) + "</button></div>";
    },
    lenses: function () {
      return [["people", "People"], ["water", "Water"], ["grain", "Grain"], ["routes", "Trade routes", 1], ["column", "Monuments"]].map(function (l) { return '<span class="seal' + (l[2] ? " on" : "") + '" title="Lens: ' + l[1] + '">' + I(l[0], 16) + "</span>"; }).join("");
    },
    rings: function () {
      var rows = D.rising.map(function (w) { return [(Y - w.begun) / (w.done - w.begun), "stone", w.name, "rising · done " + M.fmtYear(w.done)]; });
      rows.push([(Y - era.from) / (era.to - era.from), "hourglass", era.name, "year " + (Y - era.from) + " of " + (era.to - era.from)]);
      return rows.map(function (r) { return '<div class="ringrow"><span class="ic">' + ring(Math.max(0.04, r[0]), 46) + I(r[1], 17) + "</span><div><b>" + r[2] + "</b><small>" + r[3] + "</small></div></div>"; }).join("");
    },
    tabstrip: function () {
      return [["inventory", "satchel", "Satchel"], ["quests", "scroll", "Errands"], ["people", "people", "People"], ["status", "laurel", "City"], ["map", "map", "Map"], ["codex", "tablet", "Codex"]].map(function (t) {
        return '<button class="medal" data-cmd="' + t[0] + '" title="' + t[2] + '" data-bare><span>' + I(t[1], 20) + "</span></button>";
      }).join("");
    },
  };

  // --- sidebar bodies ----------------------------------------------------------------------------------
  P.titles.dossier = s.name;
  P.bodies.dossier = function () {
    var kin = [["Grandfather", "Gaius Licinius Clemens", "AD 225 to 289", 257], ["Father", "Marcus Licinius Secundus", "AD 253 to 317", 285], ["Mother", "Popidia Procula", "AD 265 to 316", 291]];
    return '<p class="dim" style="font-style:italic">' + s.line + ". Born " + s.born + ".</p><p><b>Now, " + c.hora + ":</b> " + s.now + '.</p><div class="row" style="margin-bottom:6px"><button class="plaque sm">' + I("target", 14) + ' Go to</button><button class="plaque sm">' + I("eye", 14) + ' Follow</button><button class="plaque sm purple">' + I("talk", 14) + ' Talk</button><button class="plaque sm">' + I("house", 14) + " Enter</button></div>" +
      '<h3 class="rubric">His day</h3><ul class="plan-rows">' + s.plan.map(function (p) { var now = 16.67 >= p.from && 16.67 < p.to; return '<li class="' + (now ? "now" : "") + '"><time>' + clock(p.from) + "–" + clock(p.to) + "</time><span>" + p.label + "</span></li>"; }).join("") + "</ul>" +
      '<h3 class="rubric">His family, through time</h3><ul class="kin">' + kin.map(function (k) { return "<li><div><b>" + k[1] + "</b><small>" + k[0] + " · " + k[2] + '</small></div><button class="plaque sm" title="See Rome in their day">' + I("hourglass", 13) + " AD " + k[3] + "</button></li>"; }).join("") + "</ul>" +
      '<p class="fine" style="margin-top:8px">Each button takes you to the same streets in that relative’s lifetime.</p>';
  };
  P.titles.codex = "Codex";
  P.bodies.codex = function () {
    if (view() === "street") {
      var q = D.quarters.filter(function (x) { return x.id === "a5-subura-empire"; })[0];
      return '<h3 class="rubric" style="margin-top:0">Subura</h3><div class="codex-meta"><span class="tag">Quarter</span><span class="tag">' + q.ha + ' ha</span><span class="tag">≈ ' + q.people / 1000 + 'k people</span><span class="tag">' + q.floors + " storeys</span></div>" +
        "<p>The packed valley north-east of the Forum: about 95% built up, blocks of five storeys with shops below and the poorest families under the roof.</p>" +
        '<div class="quote papyrus scroll">“' + D.tour.stops[3].say[0] + '”<br><b style="font-style:normal">Aurelia Severa, baker</b></div>' +
        '<h3 class="rubric">Streets</h3><div class="row">' + q.streets.map(function (n) { return '<span class="tag">' + n + "</span>"; }).join("") + "</div>" +
        '<h3 class="rubric">Seen so far</h3><ul class="told"><li><b class="y">' + I("check", 14) + '</b><div><b>Clivus Suburanus</b><span>the street you are on</span></div></li><li><b class="y">' + I("check", 14) + '</b><div><b>Lacus Juturnae</b><span>fountain by the Forum</span></div></li><li><b class="y">?</b><div><b>Argiletum</b><span>not yet walked</span></div></li></ul>';
    }
    var e = D.codex["a-basilica-julia"];
    return '<h3 class="rubric" style="margin-top:0">' + e.name + '</h3><div class="codex-meta"><span class="tag">' + e.kind + '</span><span class="tag">built ' + M.fmtYear(e.from) + '</span><span class="tag">ruined ' + M.fmtYear(e.ruin) + "</span></div><p>" + e.text + "</p>" +
      '<div class="row" style="margin-bottom:8px"><button class="plaque sm purple">' + I("house", 14) + ' Enter</button><button class="plaque sm">' + I("hourglass", 14) + " See it built, " + M.fmtYear(e.from) + '</button><button class="plaque sm">' + I("hourglass", 14) + " See it ruined, " + M.fmtYear(e.ruin) + "</button></div>" +
      '<h3 class="rubric">Around it</h3><ul class="told">' + D.quarters[0].events.slice(-3).map(function (x) { return '<li><b class="y">' + M.fmtYear(x.year) + "</b><div><b>" + x.title + "</b></div></li>"; }).join("") + "</ul>";
  };
  P.titles.acta = "What is happening";
  P.bodies.acta = function () {
    var row = function (icon, when, text) { return '<li class="wax" style="display:grid;grid-template-columns:26px 1fr;gap:8px;padding:6px 9px;margin-bottom:5px">' + I(icon, 19) + '<div><span style="display:block;font:700 10.5px/1.3 var(--display);letter-spacing:.08em;text-transform:uppercase;color:#c9b596">' + when + "</span>" + text + "</div></li>"; };
    return '<h3 class="rubric" style="margin-top:0">This hour</h3><ul style="list-style:none;margin:0;padding:0">' +
      row("sack", "moving now", "<b>Wool and cloth</b> from the Porta Aurelia: 24 routes.") + row("water", "moving now", "<b>Water</b> from the Lacus Juturnae: 14 routes.") + row("grain", "20:00, nightfall", "The carts roll: grain, wine, oil, firewood.") + "</ul>" +
      '<h3 class="rubric">This year</h3><ul style="list-style:none;margin:0;padding:0">' + D.rising.map(function (w) { return row("stone", "rising", "<b>" + w.name + "</b>: begun " + M.fmtYear(w.begun) + ", done " + M.fmtYear(w.done) + "."); }).join("") +
      row("laurel", "in Rome", "<b>Helena</b> at the Sessorian Palace; <b>Sylvester</b> at the Lateran.") + "</ul>" +
      '<h3 class="rubric">Ahead</h3><ul class="told">' + D.ahead.slice(0, 4).map(function (e) { return '<li><b class="y">' + M.fmtYear(e.year) + "</b><div><b>" + e.title + "</b></div></li>"; }).join("") + "</ul>";
  };

  function fill(v) {
    v = v === "street" ? "street" : "aerial";
    document.querySelectorAll("[data-part]").forEach(function (el) { var f = PARTS[el.dataset.part]; if (f) el.innerHTML = f(v); });
  }

  // the neutral strip above the game screen: which variation, which view, sidebar closed or open
  var PAGES = [["corners-command", "1 · Command"], ["corners-council", "2 · Council"], ["corners-wayfarer", "3 · Wayfarer"], ["corners-satchel", "4 · Satchel"], ["corners-stances", "5 · Two stances"], ["corners-ages", "6 · Ages"], ["corners-tabs", "7 · Tabs"]];
  var bar = document.getElementById("review");
  if (bar) {
    bar.innerHTML = "<b>Roma · Corners, round two</b>" + PAGES.map(function (pg) { return '<a href="' + pg[0] + '.html"' + (bar.dataset.page === pg[0] ? ' aria-current="page"' : "") + ">" + pg[1] + "</a>"; }).join("") +
      '<a href="index.html">All</a><span class="sp"></span><button data-view="aerial">Bird’s-eye</button><button data-view="street">On foot</button><span style="width:10px"></span><span>Sidebar:</span><button data-side="closed">closed</button><button data-side="open">open</button>';
  }

  window.RomeParts = { fill: fill, parts: PARTS };
})();
