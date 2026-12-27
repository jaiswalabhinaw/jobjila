/* Jobjila /jobs/ filters. The job cards are already in the page as plain HTML
   (built by scripts/jobs.js), so Google reads them without this script. Here
   we only show or hide cards by role/skill text, city, experience and the
   date a job was posted, and sort them newest or oldest first, using the
   data-* attributes each card carries. */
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
  var sortIn = document.getElementById("jfSort");
  var dateIn = document.getElementById("jfDate");
  var todayBtn = document.getElementById("jfToday");
  var clearBtn = document.getElementById("jfDateClear");
  var original = cards.slice(); /* build order: newest first */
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

  /* Today's date in India, as YYYY-MM-DD, whatever the visitor's clock zone. */
  function todayIST() {
    var d = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000);
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (day < 10 ? "0" : "") + day;
  }

  function sortCards() {
    var order = original.slice();
    if (sortIn && sortIn.value === "old") {
      order.sort(function (a, b) {
        return (a.getAttribute("data-date") || "").localeCompare(b.getAttribute("data-date") || "") ||
          original.indexOf(a) - original.indexOf(b);
      });
    }
    order.forEach(function (c) { list.insertBefore(c, empty); });
  }

  var kind = ""; /* the big box that is switched on: hr, company, walkin or fresher */

  function render() {
    var q = (roleIn.value || "").trim().toLowerCase();
    var day = dateIn ? dateIn.value : "";
    var city = cityIn.value;
    var band = expIn.value;
    var shown = 0;
    cards.forEach(function (c) {
      var ok = true;
      if (city && (" " + (c.getAttribute("data-city") || "") + " ").indexOf(" " + city + " ") === -1) ok = false;
      if (ok && kind && !has(c, kind)) ok = false;
      if (ok && band && !expMatch(c, band)) ok = false;
      if (ok && q && (c.getAttribute("data-q") || "").indexOf(q) === -1) ok = false;
      if (ok && day && c.getAttribute("data-date") !== day) ok = false;
      c.hidden = !ok;
      if (ok) shown++;
    });
    empty.textContent = day && shown === 0
      ? "No jobs were posted on that date. Pick another date or choose All dates."
      : "No jobs match these filters. Try fewer filters.";
    empty.hidden = shown !== 0;
    count.textContent = shown === cards.length ? baseText : shown + " of " + cards.length + " jobs";
  }

  var box = document.getElementById("jobKinds");
  var allBtn = document.getElementById("jobKindAll");
  var tiles = box ? Array.prototype.slice.call(box.querySelectorAll("button")) : [];
  var asked = (location.search.match(/[?&]show=([a-z]+)/) || [])[1];
  function has(card, k) { return (" " + (card.getAttribute("data-kind") || "") + " ").indexOf(" " + k + " ") !== -1; }
  function setKind(k) {
    kind = k;
    tiles.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-kind") === k)); });
    allBtn.hidden = !k;
    render();
  }
  if (box && allBtn) {
    box.hidden = false;
    tiles.forEach(function (b) {
      var k = b.getAttribute("data-kind");
      b.querySelector("[data-n]").textContent = cards.filter(function (c) { return has(c, k); }).length;
      b.addEventListener("click", function () {
        setKind(kind === k ? "" : k);
        count.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    });
    allBtn.addEventListener("click", function () { setKind(""); });
    if (asked && tiles.some(function (b) { return b.getAttribute("data-kind") === asked; })) setKind(asked);
  }

  form.hidden = false;
  form.addEventListener("submit", function (e) { e.preventDefault(); });
  roleIn.addEventListener("input", render);
  cityIn.addEventListener("change", render);
  expIn.addEventListener("change", render);
  if (dateIn) {
    var dates = cards.map(function (c) { return c.getAttribute("data-date") || ""; }).filter(Boolean).sort();
    if (dates.length) { dateIn.min = dates[0]; dateIn.max = todayIST() > dates[dates.length - 1] ? todayIST() : dates[dates.length - 1]; }
    dateIn.addEventListener("change", render);
    dateIn.addEventListener("input", render);
  }
  if (todayBtn && dateIn) todayBtn.addEventListener("click", function () { dateIn.value = todayIST(); render(); });
  if (clearBtn && dateIn) clearBtn.addEventListener("click", function () { dateIn.value = ""; render(); });
  if (sortIn) sortIn.addEventListener("change", function () { sortCards(); render(); });
})();
