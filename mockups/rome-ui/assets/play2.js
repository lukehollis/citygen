// Parts for the genre and hybrid variations of the Corners game screen. A page marks containers
// with data-part="sel|cmd|cbar|hot9|vitals|log|keys|age|lenses|rings|objective|found|tabstrip" and
// they are filled for the current view (bird's-eye or on foot). The sidebar bodies live in sidebar.js.
(function () {
  var M = RomeMock, D = RomeData, I = RomeIcon, P = RomePlay;
  var c = M.city, s = M.selected, Y = c.year;
  var KIND = { home: "#4b3a33", errand: "#a8843f", work: "#d9b062", meal: "#e0694d", leisure: "#f4ebdc" };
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

  function fill(v) {
    v = v === "street" ? "street" : "aerial";
    document.querySelectorAll("[data-part]").forEach(function (el) { var f = PARTS[el.dataset.part]; if (f) el.innerHTML = f(v); });
  }

  // the neutral strip above the game screen: which variation, which view, sidebar closed or open
  var SETS = {
    corners: ["Roma · Corners, round two", [["corners-command", "1 · Command"], ["corners-council", "2 · Council"], ["corners-wayfarer", "3 · Wayfarer"], ["corners-satchel", "4 · Satchel"], ["corners-stances", "5 · Two stances"], ["corners-ages", "6 · Ages"], ["corners-tabs", "7 · Tabs"]]],
    way: ["Roma · Wayfarer ideas", [["way-trail", "A · Trail"], ["way-sight", "B · Eagle sight"], ["way-viewpoints", "C · Viewpoints"], ["way-echoes", "D · Echoes"], ["way-parley", "E · Parley"], ["way-wheel", "F · Wheel"]]],
  };
  var bar = document.getElementById("review");
  if (bar) {
    var set = SETS[bar.dataset.set || "corners"];
    bar.innerHTML = "<b>" + set[0] + "</b>" + set[1].map(function (pg) { return '<a href="' + pg[0] + '.html"' + (bar.dataset.page === pg[0] ? ' aria-current="page"' : "") + ">" + pg[1] + "</a>"; }).join("") +
      '<a href="index.html">All</a><span class="sp"></span><button data-view="aerial">Bird’s-eye</button><button data-view="street">On foot</button><span style="width:10px"></span><span>Sidebar:</span><button data-side="closed">closed</button><button data-side="open">open</button>';
  }

  window.RomeParts = { fill: fill, parts: PARTS };
})();
