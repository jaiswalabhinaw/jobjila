/* Jobjila /jobs/ — reads rolebasedtraining.in's jobs.json in the browser and
   lists it with role, city and experience filters. Every value from the file
   is written with textContent, never as HTML, so nothing in a job can inject
   markup. Each card links to the job's own page on rolebasedtraining.in. */
(function () {
  "use strict";

  var list = document.getElementById("jobList");
  var count = document.getElementById("jobCount");
  if (!list || !count) return;

  var SOURCE = list.getAttribute("data-source") || "https://rolebasedtraining.in";
  var ALL_JOBS = SOURCE + "/job-search.html";
  var roleIn = document.getElementById("jfRole");
  var cityIn = document.getElementById("jfCity");
  var expIn = document.getElementById("jfExp");
  var form = document.getElementById("jobFilters");
  var jobs = [];

  function str(v) { return typeof v === "string" ? v.trim() : ""; }

  /* Only the site's own job pages are linked; anything else in the file
     falls back to the full list rather than sending people somewhere unknown. */
  function jobLink(j) {
    var d = str(j.detailUrl);
    return /^jobs\/[a-z0-9-]+\.html$/.test(d) ? SOURCE + "/" + d : ALL_JOBS;
  }

  /* The years a job asks for, as [lowest, highest]. Listings say things like
     "Fresher", "2–5 years", "5+ years" or "Senior: 6.5–8; Assistant: 2.5–4",
     so take every number, ignore an age limit, and treat "fresher" as 0 and a
     trailing "+" as open-ended. null when the text gives no years at all. */
  function yearRange(exp) {
    var e = str(exp).toLowerCase().replace(/age\s*(limit)?\s*\d+/g, "");
    var fresher = /fresher|trainee|entry level|no experience/.test(e);
    var nums = (e.match(/\d+(?:\.\d+)?\+?/g) || []);
    if (!nums.length) return fresher ? [0, 1] : null;
    var lo = Infinity, hi = 0;
    nums.forEach(function (n) {
      var open = n.slice(-1) === "+";
      var v = parseFloat(n);
      if (v < lo) lo = v;
      if (open) hi = Infinity; else if (v > hi) hi = v;
    });
    if (fresher) lo = 0;
    if (hi < lo) hi = lo;
    return [lo, hi];
  }

  var BANDS = { "fresher": [0, 1], "1-3": [1, 3], "3-5": [3, 5], "5+": [5, Infinity] };

  /* A job shows under every band its range touches, so "0–5 years" appears
     for freshers and for 3–5 years alike. */
  function expMatch(j, band) {
    if (!band || !BANDS[band]) return true;
    var r = yearRange(j.experience);
    if (!r) return false;
    var b = BANDS[band];
    return r[0] <= b[1] && r[1] >= b[0];
  }

  function cityOf(j) { return str(j.location); }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function fmtDate(iso) {
    var d = new Date(str(iso) + "T00:00:00");
    if (isNaN(d)) return "";
    return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }

  function card(j) {
    var href = jobLink(j);
    var a = el("article", "course-card job-card");
    a.appendChild(el("span", "strip"));
    var body = el("div", "body");

    var h = el("h3");
    var hl = el("a", "", str(j.title) || "Job opening");
    hl.href = href; hl.target = "_blank"; hl.rel = "noopener";
    h.appendChild(hl);
    body.appendChild(h);

    if (str(j.company)) body.appendChild(el("span", "job-co", str(j.company)));

    var chips = el("span", "chips");
    [cityOf(j), str(j.experience), str(j.category)].forEach(function (c) {
      if (c) chips.appendChild(el("span", "chip chip-line", c));
    });
    body.appendChild(chips);

    if (str(j.skills)) body.appendChild(el("span", "desc", str(j.skills)));

    var foot = el("div", "card-cta");
    var when = fmtDate(j.publishedDate || j.postedDate);
    if (when) foot.appendChild(el("span", "dur", "Listed " + when));
    var btn = el("a", "btn btn-line", "View & apply");
    btn.href = href; btn.target = "_blank"; btn.rel = "noopener";
    foot.appendChild(btn);
    body.appendChild(foot);

    a.appendChild(body);
    return a;
  }

  function render() {
    var q = str(roleIn && roleIn.value).toLowerCase();
    var city = str(cityIn && cityIn.value);
    var band = str(expIn && expIn.value);
    var shown = jobs.filter(function (j) {
      if (city && cityOf(j) !== city) return false;
      if (!expMatch(j, band)) return false;
      if (q) {
        var hay = [j.title, j.company, j.skills, j.category, j.description].map(str).join(" ").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    list.textContent = "";
    shown.forEach(function (j) { list.appendChild(card(j)); });
    count.textContent = shown.length === jobs.length
      ? jobs.length + " jobs"
      : shown.length + " of " + jobs.length + " jobs";
    if (!shown.length && jobs.length) {
      var p = el("p", "", "No jobs match these filters. Try fewer filters.");
      list.appendChild(p);
    }
  }

  function fail() {
    list.textContent = "";
    count.textContent = "";
    var p = el("p", "", "The job list could not load right now. ");
    var a = el("a", "", "See all jobs on rolebasedtraining.in");
    a.href = ALL_JOBS; a.rel = "noopener";
    p.appendChild(a);
    list.appendChild(p);
  }

  if (form) form.addEventListener("submit", function (e) { e.preventDefault(); });
  [roleIn, cityIn, expIn].forEach(function (n) {
    if (n) n.addEventListener(n.tagName === "SELECT" ? "change" : "input", render);
  });

  fetch(SOURCE + "/jobs.json", { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      if (!Array.isArray(data)) throw new Error("bad data");
      jobs = data.filter(function (j) { return j && typeof j === "object" && str(j.title); });
      jobs.sort(function (a, b) {
        return str(b.publishedDate || b.postedDate).localeCompare(str(a.publishedDate || a.postedDate));
      });
      var cities = {};
      jobs.forEach(function (j) { var c = cityOf(j); if (c) cities[c] = true; });
      Object.keys(cities).sort().forEach(function (c) {
        var o = el("option", "", c); o.value = c; cityIn.appendChild(o);
      });
      render();
    })
    .catch(fail);
})();
