/**
 * A city or kind page that has no open job now. The page used to be deleted, so
 * its link in Google opened a "not found" page. It stays now: it says that no job
 * is open, shows the newest jobs, and is marked noindex until a job is open again.
 */
const fs = require("fs");
const path = require("path");
const { ROOT, esc, write, head, footer, crumb } = require("./lib");

/* Lists that were deleted before this file existed. */
const EARLIER = ["accounts", "bhubaneswar"];

module.exports = function closedLists(lists, openSlugs, show) {
  const kept = [];
  for (const l of lists) {
    if (openSlugs.has(l.slug)) continue;
    if (!EARLIER.includes(l.slug) && !fs.existsSync(path.join(ROOT, "jobs", l.slug, "index.html"))) continue;
    const url = `/jobs/${l.slug}/`;
    write(path.join("jobs", l.slug, "index.html"), head({
      title: `${l.name} Jobs: None Open Today | Jobjila`,
      description: `No ${l.name} job is open on Jobjila today. See the newest jobs with the HR contact or company apply link.`,
      canonical: url, noindex: true, track: "consult",
    }) + `
<section class="page-hero" data-pillar="talent">
  <div class="wrap">
    ${crumb([{ name: "Home", url: "/" }, { name: "Jobs", url: "/jobs/" }, { name: l.name, url }])}
    <span class="eyebrow">Jobs</span>
    <h1>${esc(l.name)}: no job is open today</h1>
    <p>The last jobs of this list are closed. New jobs come every morning.</p>
    <div class="btns"><a class="btn btn-ondark btn-lg" href="/jobs/">See all open jobs</a></div>
  </div>
</section>

<section>
  <div class="wrap">
    <h2>Newest jobs</h2>
    ${show(url)}
  </div>
</section>
` + footer());
    kept.push(l.slug);
  }
  return kept;
};
