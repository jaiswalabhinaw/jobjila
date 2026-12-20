/* Jobjila /jobs/ filters. The job cards are already in the page as plain HTML
   (built by scripts/jobs.js), so Google reads them without this script. Here
   we only show or hide cards by role/skill text, city and experience, using
   the data-* attributes each card carries. */
(function () {
  "use strict";

  var list = document.getElementById("jobList");
  var form = document.getElementById("jobFilters");
  var count = document.getElementById("jobCount");
  if (!list || !form || !count) return;

  var cards = Array.prototype.slice.call(list.querySelectorAll(".job-card"));
  if (!cards.length) return;

  var roleIn = document.getElementById("jfRole");
  var cityIn = document.getElementById("jfCity");
  var expIn = document.getElementById("jfExp");
  var baseText = count.textContent;
  var BANDS = { "fresher": [0, 1], "1-3": [1, 3], "3-5": [3, 5], "5+": [5, Infinity] };

  var empty = document.createElement("p");
  empty.textContent = "No jobs match these filters. Try fewer filters.";
  empty.hidden = true;
  list.appendChild(empty);

  /* A job shows under every experience band its range touches, so
     "0–5 years" appears for freshers and for 3–5 years alike. */
  function expMatch(card, band) {
    var b = BANDS[band];
    if (!b) return true;
    var lo = card.getAttribute("data-ylo");
    var hi = card.getAttribute("data-yhi");
    if (lo === null || hi === null) return false;
    lo = parseFloat(lo);
    hi = hi === "inf" ? Infinity : parseFloat(hi);
    return lo <= b[1] && hi >= b[0];
  }

  function render() {
    var q = (roleIn.value || "").trim().toLowerCase();
    var city = cityIn.value;
    var band = expIn.value;
    var shown = 0;
    cards.forEach(function (c) {
      var ok = true;
      if (city && (" " + (c.getAttribute("data-city") || "") + " ").indexOf(" " + city + " ") === -1) ok = false;
      if (ok && band && !expMatch(c, band)) ok = false;
      if (ok && q && (c.getAttribute("data-q") || "").indexOf(q) === -1) ok = false;
      c.hidden = !ok;
      if (ok) shown++;
    });
    empty.hidden = shown !== 0;
    count.textContent = shown === cards.length ? baseText : shown + " of " + cards.length + " jobs";
  }

  form.hidden = false;
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  roleIn.addEventListener("input", render);
  cityIn.addEventListener("change", render);
  expIn.addEventListener("change", render);
})();
