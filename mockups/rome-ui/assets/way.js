// Small helpers for the Wayfarer ideas: icons in static markup (data-i="name:size") and the two
// held-key states a page can show (data-toggle="sight" or "wheel"; V and Q do the same).
(function () {
  document.querySelectorAll("[data-i]").forEach(function (el) {
    var p = el.dataset.i.split(":");
    el.insertAdjacentHTML("afterbegin", RomeIcon(p[0], +(p[1] || 16)));
  });
  var stage = document.getElementById("stage");
  var flip = function (k) { if (stage.dataset[k]) stage.dataset[k] = stage.dataset[k] === "on" ? "off" : "on"; };
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-toggle]");
    if (t) flip(t.dataset.toggle);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "v" || e.key === "V") flip("sight");
    if (e.key === "q" || e.key === "Q") flip("wheel");
  });
})();
