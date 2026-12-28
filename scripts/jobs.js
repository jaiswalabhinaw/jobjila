/**
 * Jobjila's own job pages, built as plain HTML from data/jobs.json so Google
 * can read every job without running JavaScript.
 *
 *   /jobs/            every job, with role / city / experience filters (js/jobs.js)
 *   /jobs/<city>/     jobs in one city, e.g. /jobs/noida/
 *   /jobs/<kind>/     jobs of one kind, e.g. /jobs/fresher/, /jobs/walk-in/
 *   /job/<slug>/      one job: full details, HR contact, apply buttons and
 *                     JobPosting schema for Google Jobs
 *
 * The two sites split jobs instead of copying them: Jobjila lists local,
 * non-IT, fresher and walk-in jobs; rolebasedtraining.in lists IT and
 * role-based jobs. A job must appear on only one of the two, or Google treats
 * the second copy as a duplicate. See the "Jobs" section of README.md for the
 * data format.
 *
 * Jobs are never deleted by the build. Once a job's validThrough date has
 * passed (15 days after publishedDate when not given) it leaves the lists and
 * the sitemap, and its own page stays up marked as closed, without JobPosting
 * schema. Old entries are removed from data/jobs.json by hand once a month;
 * only then does the job's page go. A city or kind page without an open job
 * stays and says so (scripts/closed-lists.js).
 */

/* Rules for adding a job are in JOB-RULES.md. Check new jobs with
   `node scripts/check-jobs.js` before pushing. */
const fs = require("fs");
const path = require("path");
const jobGuide = require("./job-guide");
const jobShort = require("./job-short");
const closedLists = require("./closed-lists");
const {
  ROOT, site, esc, write, fmtDate, head, footer, crumb, faqBlock,
  orgLd, breadcrumbLd, faqLd, TITLE_MAX, openCourses, cities: trainingCities,
} = require("./lib");

const DATA = path.join(ROOT, "data", "jobs.json");
const RBT_JOBS = "https://rolebasedtraining.in/job-search.html";
const DEFAULT_DAYS = 30; // Portal default listing window; genuine supplied closing dates take precedence. Generator changes trigger a rebuild.
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/* Cities matched against the free-text location. Order matters: Greater Noida
   is tested before Noida so "Greater Noida" is not also counted as Noida. */
const CITIES = [
  { slug: "greater-noida", name: "Greater Noida", region: "Uttar Pradesh", re: /\b(?:greater\s*noida)\b/i },
  { slug: "noida",         name: "Noida",         region: "Uttar Pradesh", re: /\b(?:noida)\b/i, unless: /\bgreater\s*noida\b/i },
  { slug: "ghaziabad",     name: "Ghaziabad",     region: "Uttar Pradesh", re: /\b(?:ghaziabad)\b/i },
  { slug: "delhi",         name: "Delhi",         region: "Delhi",         re: /\b(?:delhi)\b/i },
  { slug: "gurugram",      name: "Gurugram",      region: "Haryana",       re: /\b(?:gurugram|gurgaon)\b/i },
  { slug: "faridabad",     name: "Faridabad",     region: "Haryana",       re: /\b(?:faridabad)\b/i },
  { slug: "lucknow",       name: "Lucknow",       region: "Uttar Pradesh", re: /\b(?:lucknow)\b/i },
  { slug: "jaipur",        name: "Jaipur",        region: "Rajasthan",     re: /\b(?:jaipur)\b/i },
  { slug: "hyderabad",     name: "Hyderabad",     region: "Telangana",     re: /\b(?:hyderabad)\b/i },
  { slug: "bengaluru",     name: "Bengaluru",     region: "Karnataka",     re: /\b(?:bengaluru|bangalore)\b/i },
  { slug: "chennai",       name: "Chennai",       region: "Tamil Nadu",    re: /\b(?:chennai)\b/i },
  { slug: "mumbai",        name: "Mumbai",        region: "Maharashtra",   re: /\b(?:mumbai)\b/i },
  { slug: "pune",          name: "Pune",          region: "Maharashtra",   re: /\b(?:pune)\b/i },
  { slug: "kolkata",       name: "Kolkata",       region: "West Bengal",   re: /\b(?:kolkata)\b/i },
  { slug: "ahmedabad",     name: "Ahmedabad",     region: "Gujarat",       re: /\b(?:ahmedabad)\b/i },
  { slug: "patna",         name: "Patna",         region: "Bihar",         re: /\b(?:patna)\b/i },
  { slug: "ranchi",        name: "Ranchi",        region: "Jharkhand",     re: /\b(?:ranchi)\b/i },
  { slug: "chandigarh",    name: "Chandigarh",    region: "Chandigarh",    re: /\b(?:chandigarh|mohali|panchkula)\b/i },
  { slug: "bhubaneswar",   name: "Bhubaneswar",   region: "Odisha",        re: /\b(?:bhubaneswar)\b/i },
  { slug: "remote",        name: "Remote",        region: "",              re: /\b(?:remote|work from home|wfh)\b/i },
];

const text = (j) => `${j.title} ${j.skills} ${j.category}`;

/* Kinds of job. Each has its own wording so no two pages read the same. */
const ROLES = [
  { slug: "fresher", name: "Fresher", label: "fresher", h1: "Fresher jobs with the HR contact",
    title: "Fresher Jobs with Direct HR Contact | Jobjila",
    intro: "Openings that take freshers or people with up to a year of experience.",
    test: (j) => { const r = yearRange(j.experience); return !!r && r[0] === 0; } },
  { slug: "walk-in", name: "Walk-in", label: "walk-in", h1: "Walk-in interviews",
    title: "Walk-in Jobs and Interviews | Jobjila",
    intro: "Employers holding walk-in interviews. Check the date and venue on the job page before you go.",
    test: (j) => j.walkIn },
  { slug: "sales", name: "Sales", label: "sales", h1: "Sales and business development jobs",
    title: "Sales Jobs with Direct HR Contact | Jobjila",
    intro: "Field sales, inside sales, relationship officer and business development roles.",
    test: (j) => /sales|business development|relationship (officer|manager)|telecaller|marketing executive/i.test(text(j)) },
  { slug: "accounts", name: "Accounts", label: "accounts", h1: "Accounts and finance jobs",
    title: "Accounts and Finance Jobs with HR Contact | Jobjila",
    intro: "Accountant, accounts executive, finance and chartered accountant roles.",
    test: (j) => /account|finance|chartered|\bca\b|tally|gst|bookkeep/i.test(text(j)) },
  { slug: "hr", name: "HR", label: "HR", h1: "HR and recruiter jobs",
    title: "HR and Recruiter Jobs with HR Contact | Jobjila",
    intro: "HR generalist, recruiter and talent acquisition roles.",
    test: (j) => /\bhr\b|human resources|recruit|talent acquisition/i.test(j.title) },
  { slug: "pharma", name: "Pharma", label: "pharma and manufacturing", h1: "Pharma and manufacturing jobs",
    title: "Pharma and Manufacturing Jobs | Jobjila",
    intro: "Production, quality, lab and plant roles in pharma and manufacturing.",
    test: (j) => /pharma|chemist|production|quality (control|assurance)|\bqc\b|\bqa\b.*(plant|pharma)|lab|r&d|plant|manufactur|operator/i.test(text(j)) },
  { slug: "healthcare", name: "Healthcare", label: "healthcare", h1: "Healthcare and hospital jobs",
    title: "Healthcare and Hospital Jobs | Jobjila",
    intro: "Doctor, nurse, health coach and hospital roles.",
    test: (j) => /medical|doctor|nurse|hospital|health coach|clinic|pharmacist/i.test(j.title) },
  { slug: "non-it", name: "Non-IT", label: "non-IT", h1: "Non-IT jobs with the HR contact",
    title: "Non-IT Jobs with Direct HR Contact | Jobjila",
    intro: "Every role outside IT: HR, sales, accounts, healthcare, manufacturing and more.",
    test: (j) => j.category === "Non-IT" },
];

/* The years a job asks for, as [lowest, highest]: "Fresher" -> [0,1],
   "2–5 years" -> [2,5], "5+ years" -> [5,∞]. An age limit is ignored.
   null when the text names no years at all. */
function yearRange(exp) {
  const e = String(exp || "").toLowerCase().replace(/age\s*(limit)?\s*\d+/g, "");
  const fresher = /fresher|trainee|entry level|no experience/.test(e);
  const nums = e.match(/\d+(?:\.\d+)?\+?/g) || [];
  if (!nums.length) return fresher ? [0, 1] : null;
  let lo = Infinity, hi = 0;
  for (const n of nums) {
    const v = parseFloat(n);
    if (v < lo) lo = v;
    if (n.endsWith("+")) hi = Infinity; else if (v > hi) hi = v;
  }
  if (fresher) lo = 0;
  if (hi < lo) hi = lo;
  return [lo, hi];
}

const citiesOf = (j) => CITIES.filter((c) => c.re.test(j.location) && !(c.unless && c.unless.test(j.location)));

const slugify = (x) => String(x).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "")
  .replace(/[\s_]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 80);

const addDays = (iso, n) => {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/* Reads data/jobs.json, keeps well-formed jobs (open or closed), and
   fills in the slug, dates and flags every page needs. Uses the same field
   names as rolebasedtraining.in's jobs.json. */
function loadJobs(today) {
  if (!fs.existsSync(DATA)) return [];
  let list;
  try { list = JSON.parse(fs.readFileSync(DATA, "utf8")); } catch (e) {
    throw new Error("data/jobs.json is not valid JSON: " + e.message);
  }
  if (!Array.isArray(list)) throw new Error("data/jobs.json must be a list");
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== "object") continue;
    const j = {
      title: str(raw.title, 140),
      company: str(raw.company, 120),
      location: str(raw.location, 140),
      experience: str(raw.experience, 140),
      skills: str(raw.skills, 300),
      category: str(raw.category, 40),
      description: str(raw.description, 4000),
      summary: str(raw.summary, 600),
      whoShouldApply: str(raw.whoShouldApply, 400),
      salary: str(raw.salary, 80),
      employmentType: str(raw.employmentType, 20).toUpperCase(),
      email: /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(str(raw.email)) ? str(raw.email) : "",
      phone: str(raw.phone, 40).replace(/[^\d+\s()-]/g, "").trim(),
      applyUrl: /^https:\/\/[^\s"'<>]+$/.test(str(raw.applyUrl)) ? str(raw.applyUrl) : "",
      publishedDate: DATE.test(str(raw.publishedDate)) ? str(raw.publishedDate) : (DATE.test(str(raw.postedDate)) ? str(raw.postedDate) : ""),
      // Keep portal listing date separate from the employer's verified original post date.
      salaryMin: Number(raw.salaryMin) > 0 ? Number(raw.salaryMin) : 0,
      salaryMax: Number(raw.salaryMax) > 0 ? Number(raw.salaryMax) : 0,
      salaryUnit: ["YEAR", "MONTH", "WEEK", "DAY", "HOUR"].includes(raw.salaryUnit) ? raw.salaryUnit : "",
      streetAddress: str(raw.streetAddress, 200),
      postalCode: /^[1-9]\d{5}$/.test(str(raw.postalCode)) ? str(raw.postalCode) : "",
      companyList: str(raw.companyList, 80),
      originalPostedDate: DATE.test(str(raw.originalPostedDate)) ? str(raw.originalPostedDate) : "",
    };
    // The same job is on rolebasedtraining.in: people can still open it here, but only
    // one of the two pages should be in Google.
    j.mainOnRbt = raw.mainOnRbt === true;
    if (!j.title || !j.company || !j.location || !j.publishedDate) continue;
    if (!j.email && !j.phone && !j.applyUrl) continue; /* a job nobody can apply to is not listed */
    // Employer-provided closing dates take precedence. Preserve an existing
    // closing date for walk-in events; other legacy validThrough values were
    // portal defaults and are replaced with the 30-day listing window.
    j.walkIn = raw.walkIn === true || /walk[\s-]?in/i.test(`${j.title} ${j.description}`);
    j.validThrough = DATE.test(str(raw.employerClosingDate)) ? str(raw.employerClosingDate)
      : (j.walkIn && DATE.test(str(raw.validThrough)) ? str(raw.validThrough) : addDays(j.publishedDate, DEFAULT_DAYS));
    // Only a closing date from the notice itself is told to Google. The 30-day default is ours.
    j.closingKnown = DATE.test(str(raw.employerClosingDate)) || (j.walkIn && DATE.test(str(raw.validThrough)));
    j.expired = j.validThrough < today;
    /* slug: given, or taken from a rolebasedtraining-style detailUrl, or built from company + title */
    const fromDetail = (str(raw.detailUrl).match(/^jobs\/([a-z0-9-]+)\.html$/) || [])[1];
    let slug = slugify(str(raw.slug) || fromDetail || `${j.company} ${j.title}`);
    if (!slug) continue;
    for (let n = 2; seen.has(slug); n++) slug = `${slug.replace(/-\d+$/, "")}-${n}`;
    seen.add(slug);
    j.slug = slug;
    j.url = `/job/${slug}/`;
    out.push(j);
  }
  return out.sort((a, b) => b.publishedDate.localeCompare(a.publishedDate) || Boolean(b.email || b.phone) - Boolean(a.email || a.phone) || a.title.localeCompare(b.title));
}

const newest = (list) => list.reduce((m, j) => (j.publishedDate > m ? j.publishedDate : m), "");

/* ---------- blocks ---------- */

/* The cross-site box: Jobjila's lists are local and non-IT, so point IT and
   role-based job seekers to rolebasedtraining.in. Small and inline. */
const JOIN = site.groupLink ? `<p><a class="btn btn-wa btn-lg" href="${esc(site.groupLink)}" target="_blank" rel="noopener">Join our WhatsApp group for daily jobs</a></p>` : "";
const PROMO = JOIN + `<aside class="job-promo">
      <p><b>Experienced in IT?</b> Cloud, presales, QA, service delivery and trainer jobs, plus Job Ready training, are on <a href="${RBT_JOBS}" rel="noopener">RoleBasedTraining.in</a>.</p>
    </aside>`;

/* The promise every jobs page leads with. */
const USP = `<div class="job-usp">
      <h2>Apply directly to HR. No hide and seek.</h2>
      <p class="job-usp-tag">Apply directly to HR + training to crack the job</p>
      <p>See the recruiter's real email or phone, or the company's own apply page, apply in one tap, and follow up yourself, unlike job sites where you never know who gets your CV.</p>
      <ul>
        <li>No middleman: HR contact or company apply link</li>
        <li>Talk and follow up directly</li>
        <li>Fresh jobs added daily</li>
      </ul>
    </div>`;

const SAFETY = `<p class="small muted" style="margin-top:2rem">Jobs are collected from public hiring posts with an HR contact and from companies' own career pages. Apply directly to the employer. Nobody should ask you for money for a job or an interview. We never charge candidates anything. <a href="/for-candidates/">How we work with candidates</a>.</p>`;

/* Big boxes that filter the list: the HR contact is what makes this site different. */
const KINDS = `<h2 class="jk-head">No middleman. Talk to HR directly.</h2>
    <p class="jk-sub">Tap a box to see only those jobs.</p>
    <div class="jk" id="jobKinds" role="group" aria-label="Kind of job" hidden>
      <button class="hr" type="button" data-kind="hr" aria-pressed="false"><span class="ic" aria-hidden="true">📞</span><b>Talk to HR</b><small>Call or email the recruiter yourself. Follow up directly.</small><span class="n" data-n></span></button>
      <button class="k3" type="button" data-kind="walkin" aria-pressed="false"><span class="ic" aria-hidden="true">🚶</span><b>Walk-in</b><small>Go with your resume. Date and address given.</small><span class="n" data-n></span></button>
      <button class="k4" type="button" data-kind="fresher" aria-pressed="false"><span class="ic" aria-hidden="true">🎓</span><b>Freshers</b><small>No experience or up to 1 year.</small><span class="n" data-n></span></button>
      <button class="co" type="button" data-kind="company" aria-pressed="false"><span class="ic" aria-hidden="true">🏢</span><b>Company Direct</b><small>Apply on the company’s own career page.</small><span class="n" data-n></span></button>
    </div>
    <button type="button" class="jk-all" id="jobKindAll" hidden>✕ Show all jobs</button>`;

const hasHr = (j) => Boolean(j.email || j.phone);

/* The Chandigarh page also covers Mohali and Panchkula, but Google must get the real town. */
const townOf = (c, location) => {
  const near = c.slug === "chandigarh" && !/chandigarh/i.test(location) && /mohali|panchkula/i.exec(location);
  if (!near) return { addressLocality: c.name, addressRegion: c.region || undefined };
  return /mohali/i.test(near[0]) ? { addressLocality: "Mohali", addressRegion: "Punjab" } : { addressLocality: "Panchkula", addressRegion: "Haryana" };
};

function card(j) {
  const r = yearRange(j.experience);
  const kinds = [hasHr(j) ? "hr" : "company", j.walkIn ? "walkin" : "", r && r[0] === 0 ? "fresher" : ""].filter(Boolean).join(" ");
  const attrs = [
    `data-city="${esc(citiesOf(j).map((c) => c.slug).join(" "))}"`,
    `data-q="${esc([j.title, j.company, j.skills, j.category, j.location].join(" ").toLowerCase())}"`,
    `data-date="${esc(j.publishedDate)}"`,
    `data-kind="${kinds}"`,
    r ? `data-ylo="${r[0]}" data-yhi="${r[1] === Infinity ? "inf" : r[1]}"` : "",
  ].filter(Boolean).join(" ");
  return `<article class="course-card job-card" ${attrs}>
        <span class="strip"></span>
        <div class="body">
          <span class="jbadge ${hasHr(j) ? "hr" : "co"}">${hasHr(j) ? "📞 Talk to HR" : "🏢 Company Direct"}</span>
          <h3><a href="${j.url}">${esc(j.title)}</a></h3>
          <span class="job-co">${esc(j.company)}</span>
          <span class="chips">${[j.location, j.experience].filter(Boolean).map((c) => `<span class="chip chip-line">${esc(c)}</span>`).join("")}${j.walkIn ? `<span class="chip chip-line">Walk-in</span>` : ""}</span>
          <div class="card-cta">
            <span class="dur">Listed ${esc(fmtDate(j.publishedDate))}</span>
            <a class="btn btn-line" href="${j.url}">View &amp; apply</a>
          </div>
        </div>
      </article>`;
}

const EMPTY = `<p>No jobs listed right now. New local, non-IT, fresher and walk-in jobs are added every morning.</p>`;
const cards = (list) => (list.length ? list.map(card).join("\n      ") : EMPTY);

/* Links to every city and kind page that exists, so each page passes link
   weight to the others and visitors can move sideways. */
function browse(groups, current) {
  const row = (label, items) => (items.length ? `<div class="job-browse-row"><b>${label}</b>
      ${items.map((p) => (p.url === current
    ? `<span class="chip" aria-current="page">${esc(p.name)} (${p.jobs.length})</span>`
    : `<a class="chip chip-line" href="${p.url}">${esc(p.name)} (${p.jobs.length})</a>`)).join("\n      ")}
    </div>` : "");
  if (!groups.cities.length && !groups.roles.length) return "";
  return `<nav class="job-browse" aria-label="Browse jobs">
    ${row("By city", groups.cities)}
    ${row("By kind", groups.roles)}
  </nav>`;
}

const COMMON_FAQS = [
  { q: "What jobs does Jobjila list?", a: `Fresher jobs (IT included), local, non-IT and walk-in jobs, each with the employer's own HR email, phone or apply link. Experienced IT and role-based jobs, such as cloud, presales and QA, are listed on <a href="${RBT_JOBS}" rel="noopener">RoleBasedTraining.in</a>.` },
  { q: "Do I pay anything to apply?", a: "No. You apply directly to the employer. Nobody should ever ask you for money for a job, an interview or a registration. If anyone does, in our name or anyone else's, it is a fraud." },
  { q: "Is every job still open?", a: `Each job shows the date it was listed and leaves this list ${DEFAULT_DAYS} days later, or sooner if the employer gives a closing date. A role can still close earlier, so check with the employer when you apply.` },
];

/* ---------- pages ---------- */

function jobsHub(all, groups, updated) {
  const t = [{ name: "Home", url: "/" }, { name: "Jobs", url: "/jobs/" }];
  return head({
    title: "Latest Jobs with Direct HR Contact | Jobjila",
    description: "Local, non-IT, fresher and walk-in jobs added every morning, with the HR contact or company apply link. Filter by role, city and experience. Free to apply.",
    canonical: "/jobs/",
    extraLd: [orgLd, breadcrumbLd(t), faqLd(COMMON_FAQS)],
    track: "consult",
  }) + `
<section class="page-hero" data-pillar="talent">
  <div class="wrap">
    ${crumb(t)}
    <span class="eyebrow">Jobs</span>
    <h1>Latest jobs, with the HR contact</h1>
    <p>Local, non-IT, fresher and walk-in jobs every morning, with the employer's own email or phone, or the company's apply page. Filter, open the job, and apply directly. Free, and it always will be.</p>
  </div>
</section>

<section>
  <div class="wrap">
    ${KINDS}
    ${USP}
    ${browse(groups, "/jobs/")}
    <form class="job-filters" id="jobFilters" role="search" aria-label="Filter jobs" hidden>
      <div class="jf-field">
        <label for="jfRole">Role or skill</label>
        <input type="search" id="jfRole" placeholder="e.g. sales, accounts, HR" autocomplete="off">
      </div>
      <div class="jf-field">
        <label for="jfCity">City</label>
        <select id="jfCity">
          <option value="">All cities</option>
          ${groups.cities.map((c) => `<option value="${c.slug}">${esc(c.name)}</option>`).join("\n          ")}
        </select>
      </div>
      <div class="jf-field">
        <label for="jfExp">Experience</label>
        <select id="jfExp">
          <option value="">Any experience</option>
          <option value="fresher">Fresher (0&ndash;1 year)</option>
          <option value="1-3">1&ndash;3 years</option>
          <option value="3-5">3&ndash;5 years</option>
          <option value="5+">5+ years</option>
        </select>
      </div>
      <div class="jf-field">
        <label for="jfSort">Sort by date</label>
        <select id="jfSort">
          <option value="new">Newest first</option>
          <option value="old">Oldest first</option>
        </select>
      </div>
      <div class="jf-field">
        <label for="jfDate">Posted on (calendar)</label>
        <div class="jf-date">
          <input type="date" id="jfDate" aria-describedby="jfDateHint">
          <button type="button" class="chip chip-line" id="jfToday">Today</button>
          <button type="button" class="chip chip-line" id="jfDateClear">All dates</button>
        </div>
        <span class="small muted" id="jfDateHint">Pick a date to see only the jobs posted that day.</span>
      </div>
    </form>
    <p class="job-count small muted" id="jobCount" aria-live="polite">${all.length} ${all.length === 1 ? "job" : "jobs"}${updated ? `, updated ${esc(fmtDate(updated))}` : ""}</p>
    <div class="cards" id="jobList">
      ${cards(all)}
    </div>
    ${PROMO}
    ${SAFETY}
  </div>
</section>

<section class="sunk">
  <div class="wrap">
    ${faqBlock(COMMON_FAQS, "Questions about these jobs").replace('style="margin-top:3rem"', "")}
  </div>
</section>
<script src="/js/jobs.js?v=20261228" defer></script>
` + footer();
}

/* A short, data-led summary so each list page says something of its own:
   how many openings, how many take freshers, and who is hiring. */
function summary(list) {
  const companies = [...new Set(list.map((j) => j.company))].slice(0, 4);
  const fresher = list.filter(ROLES[0].test).length;
  const walkin = list.filter((j) => j.walkIn).length;
  const bits = [];
  if (fresher) bits.push(`${fresher} open to freshers`);
  if (walkin) bits.push(`${walkin} walk-in`);
  return `${list.length} ${list.length === 1 ? "opening" : "openings"} right now${bits.length ? ` (${bits.join(", ")})` : ""}, from employers including ${companies.map(esc).join(", ")}.`;
}

/* Live online courses for the same city, on city job lists only. */
function cityCourses(url) {
  const city = trainingCities.find((c) => url === `/jobs/${c.slug}/`);
  if (!city) return "";
  return `<h2 style="margin-top:2.5rem">Learn the skills for jobs in ${esc(city.name)}</h2>
    <p class="muted">Live online classes. The first class is free.</p>
    <div class="chips">${openCourses.map((c) => `<a class="chip" href="/training/${c.slug}/${city.slug}/">${esc(c.short)} training</a>`).join("")}</div>`;
}

function listPage({ url, name, h1, title, description, intro, list, groups, eyebrow }) {
  const t = [{ name: "Home", url: "/" }, { name: "Jobs", url: "/jobs/" }, { name, url }];
  return head({ title, description, canonical: url, extraLd: [orgLd, breadcrumbLd(t)], track: "consult" }) + `
<section class="page-hero" data-pillar="talent">
  <div class="wrap">
    ${crumb(t)}
    <span class="eyebrow">${esc(eyebrow)}</span>
    <h1>${esc(h1)}</h1>
    <p>${esc(intro)} ${summary(list)}</p>
  </div>
</section>

<section>
  <div class="wrap">
    ${USP}
    ${browse(groups, url)}
    <div class="cards">
      ${cards(list)}
    </div>
    <p style="margin-top:1.5rem"><a href="/jobs/">See all ${groups.total} jobs</a></p>
    ${cityCourses(url)}
    ${PROMO}
    ${SAFETY}
  </div>
</section>
` + footer();
}

/* Titles and descriptions must be unique and short or the SEO audit fails
   the build, which would stop every job update. So each job tries a few
   wordings and falls back to a numbered one that always fits. */
function pickUnique(options, used, max, numbered) {
  for (const o of options) if (o.length <= max && !used.has(o)) { used.add(o); return o; }
  for (let n = 2; ; n++) { const o = numbered(n); if (!used.has(o)) { used.add(o); return o; } }
}

const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "\u2026");

function jobLd(j) {
  const cities = citiesOf(j).filter((c) => c.slug !== "remote");
  const remote = /remote|work from home|wfh/i.test(j.location);
  const ld = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: j.title,
    description: (j.description || `${j.company} is hiring for ${j.title} in ${j.location}.`)
      .split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("")
      + (j.skills ? `<p>Skills: ${esc(j.skills)}</p>` : "")
      + (j.experience ? `<p>Experience: ${esc(j.experience)}</p>` : ""),
    datePosted: j.originalPostedDate,
    hiringOrganization: { "@type": "Organization", name: j.company },
    identifier: { "@type": "PropertyValue", name: "Jobjila", value: j.slug },
    directApply: false,
    url: site.url + j.url,
  };
  if (["FULL_TIME", "PART_TIME", "CONTRACTOR", "TEMPORARY", "INTERN", "VOLUNTEER", "PER_DIEM", "OTHER"].includes(j.employmentType)) ld.employmentType = j.employmentType;
  if (j.closingKnown) ld.validThrough = `${j.validThrough}T23:59:59+05:30`;
  if (cities.length) {
    ld.jobLocation = cities.map((c) => ({
      "@type": "Place",
      address: { "@type": "PostalAddress", ...townOf(c, j.location), addressCountry: "IN" },
    }));
  } else if (!remote) {
    /* "Vapi, Gujarat" or "Pithampur, Dhar (Madhya Pradesh)": town first, state if written */
    const [town, ...rest] = j.location.replace(/[()]/g, ",").split(",").map((x) => x.trim()).filter(Boolean);
    const state = rest.find((x) => /^(Gujarat|Madhya Pradesh|Andhra Pradesh|Telangana|Tamil Nadu|Karnataka|Kerala|Maharashtra|Rajasthan|Uttar Pradesh|Haryana|Punjab|Odisha|West Bengal|Bihar|Goa|Himachal Pradesh|Uttarakhand)$/i.test(x));
    ld.jobLocation = { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: town, addressRegion: state, addressCountry: "IN" } };
  }
  /* One exact workplace only: an address must not be copied to several cities. */
  const place = Array.isArray(ld.jobLocation) ? (ld.jobLocation.length === 1 ? ld.jobLocation[0] : null) : ld.jobLocation;
  if (place && j.streetAddress) place.address.streetAddress = j.streetAddress;
  if (place && j.postalCode) place.address.postalCode = j.postalCode;
  if (j.salaryMin && j.salaryUnit) {
    ld.baseSalary = { "@type": "MonetaryAmount", currency: "INR", value: { "@type": "QuantitativeValue", minValue: j.salaryMin, maxValue: j.salaryMax || j.salaryMin, unitText: j.salaryUnit } };
  }
  if (remote) {
    ld.jobLocationType = "TELECOMMUTE";
    ld.applicantLocationRequirements = { "@type": "Country", name: "India" };
  }
  return ld;
}

/* A plain Indian mobile number (10 digits starting 6–9, with or without +91)
   can take a WhatsApp link; anything else gets a call button only. */
function waNumber(phone) {
  const d = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (/^[6-9]\d{9}$/.test(d)) return "91" + d;
  if (/^91[6-9]\d{9}$/.test(d)) return d;
  return "";
}

function jobPage(j, used, groups) {
  const t = [{ name: "Home", url: "/" }, { name: "Jobs", url: "/jobs/" }, { name: j.title, url: j.url }];
  const sfx = " | Jobjila";
  const city = (citiesOf(j)[0] || {}).name || j.location;
  /* Shorter forms of the job title: without brackets, then without the
     part after a dash ("Customer Support Executive – Banking Voice (Walk-in)"
     -> "Customer Support Executive – Banking Voice" -> "Customer Support Executive"). */
  const t1 = j.title.replace(/\s*\([^)]*\)/g, "").trim();
  const t2 = t1.split(/\s[\u2013\u2014-]\s/)[0].trim();
  const forms = [...new Set([j.title, t1, t2])];
  const title = pickUnique([
    ...forms.map((f) => `${f} at ${j.company}, ${city}${sfx}`),
    ...forms.map((f) => `${f} at ${j.company}${sfx}`),
    ...forms.map((f) => `${f}, ${city}${sfx}`),
    ...forms.map((f) => `${f}${sfx}`),
  ], used.titles, TITLE_MAX, (n) => `${cut(t2, TITLE_MAX - sfx.length - 4)} ${n}${sfx}`);
  const description = pickUnique([
    cut(`${j.company} is hiring: ${j.title} in ${j.location}.${j.experience ? ` ${j.experience}.` : ""} ${j.email || j.phone ? "Apply directly to HR, free." : "Apply on the company website, free."}`, 160),
  ], used.descs, 160, (n) => cut(`${j.company} is hiring: ${j.title} in ${j.location}. Listed ${j.publishedDate}, ref ${n}.`, 160));

  const subject = `Application for ${j.title} - ${j.company}`;
  const wa = j.phone ? waNumber(j.phone) : "";
  const buttons = [
    j.email ? `<a class="btn btn-lg" style="background:#0b766a;color:#fff;border:none;" href="mailto:${esc(j.email)}?subject=${encodeURIComponent(subject)}">Email your resume</a>` : "",
    j.phone ? `<a class="btn btn-line btn-lg" href="tel:${esc(j.phone.replace(/[^\d+]/g, ""))}">Call HR</a>` : "",
    wa ? `<a class="btn btn-wa btn-lg" href="https://wa.me/${wa}?text=${encodeURIComponent(`Hi, I saw the ${j.title} opening at ${j.company} on Jobjila and would like to apply.`)}" target="_blank" rel="noopener">WhatsApp HR</a>` : "",
    j.applyUrl ? `<a class="btn btn-line btn-lg" href="${esc(j.applyUrl)}" target="_blank" rel="nofollow noopener">${j.companyList ? "Apply on the company website" : "Apply on the original listing"}</a>` : "",
  ].filter(Boolean).join("\n      ");
  const shareText = `${j.title} at ${j.company}, ${city}\nApply directly to HR + training to crack the job\n${site.url}${j.url}`;
  const share = `<a class="btn btn-wa btn-lg" href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener">Share on WhatsApp</a>`;

  const facts = [
    ["Company", j.company], ["Location", j.location], ["Experience", j.experience],
    ["Salary", j.salary], ["Skills", j.skills],
    ["Listed", fmtDate(j.publishedDate)], [j.expired ? "Closed" : j.closingKnown ? "Open until" : "Listed here until", fmtDate(j.validThrough)],
  ].filter(([, v]) => v);

  const related = groups.all.filter((x) => x !== j && citiesOf(x).some((c) => citiesOf(j).includes(c))).slice(0, 3);

  return head({
    title, description, canonical: j.url, noindex: j.mainOnRbt,
    /* A closed job keeps its page but loses the JobPosting schema, so Google
       Jobs stops showing it. */
    extraLd: (j.expired || j.mainOnRbt || !j.originalPostedDate) ? [orgLd, breadcrumbLd(t)] : [orgLd, breadcrumbLd(t), jobLd(j)],
    track: "consult",
  }) + `
<section class="page-hero" data-pillar="talent">
  <div class="wrap">
    ${crumb(t)}
    <span class="eyebrow">${esc(j.company)}${j.walkIn ? " &middot; Walk-in" : ""}</span>
    <h1>${esc(j.title)}</h1>
    <p>${esc(j.location)}${j.experience ? ` &middot; ${esc(j.experience)}` : ""}</p>
    ${j.expired
    ? `<div class="callout callout-sm"><p>This job closed on ${esc(fmtDate(j.validThrough))}. <a href="/jobs/">See the jobs open now</a>.</p></div>`
    : `<div class="btns">
      ${buttons}
    </div>
    <div class="btns" style="margin-top:.75rem">
      ${share}
    </div>`}
  </div>
</section>

<section>
  <div class="wrap">
    <div class="job-detail">
      <dl class="job-facts">
        ${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("\n        ")}
        ${j.email ? `<div><dt>HR email</dt><dd><a href="mailto:${esc(j.email)}?subject=${encodeURIComponent(subject)}">${esc(j.email)}</a></dd></div>` : ""}
        ${j.phone ? `<div><dt>HR phone</dt><dd><a href="tel:${esc(j.phone.replace(/[^\d+]/g, ""))}">${esc(j.phone)}</a></dd></div>` : ""}
        ${j.email || j.phone ? `<div class="small muted">HR contact shared by the recruiter</div>` : ""}
      </dl>
      ${j.description ? `<div class="stack"><h2>About the job</h2>${j.description.split(/\n+/).map((p) => `<p>${esc(p)}</p>`).join("")}</div>` : ""}
    </div>
    ${j.expired ? "" : `<div class="stack" style="margin-top:2.5rem">${jobGuide(j, esc)}${jobShort(j)}</div>`}
    ${related.length ? `<h2 style="margin-top:2.5rem">More jobs nearby</h2>
    <div class="cards">
      ${related.map(card).join("\n      ")}
    </div>` : ""}
    <p style="margin-top:1.5rem"><a href="/jobs/">See all jobs</a></p>
    ${PROMO}
    ${SAFETY}
  </div>
</section>
` + footer();
}

/* ---------- build ---------- */

let URLS = [];

/* Deletes generated pages under jobs/ or job/ that this build did not write. */
function prune(dirName, keep) {
  const dir = path.join(ROOT, dirName);
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory() || keep.has(e.name) || !/^[a-z0-9-]+$/.test(e.name)) continue;
    const files = fs.readdirSync(path.join(dir, e.name));
    const idx = path.join(dir, e.name, "index.html");
    if (files.length === 1 && files[0] === "index.html" && /\| Jobjila<\/title>/.test(fs.readFileSync(idx, "utf8"))) {
      fs.rmSync(path.join(dir, e.name), { recursive: true });
      console.log(`  removed ${dirName}/${e.name}/ (no longer listed)`);
    }
  }
}

function buildJobs() {
  const today = new Date().toISOString().slice(0, 10);
  const every = loadJobs(today);
  const all = every.filter((j) => !j.expired); /* open jobs: what the lists and sitemap show */
  const updated = newest(all);
  /* Reminders for whoever adds jobs. They do not stop the build. */
  const noDate = all.filter((j) => !j.originalPostedDate && !j.mainOnRbt).map((j) => j.slug);
  const thin = all.filter((j) => !j.mainOnRbt && j.description.split(/\s+/).length < 60).map((j) => j.slug);
  if (noDate.length) console.log(`NOTE ${noDate.length} open jobs have no originalPostedDate, so they are not in Google Jobs: ${noDate.join(", ")}`);
  if (thin.length) console.log(`NOTE ${thin.length} open jobs have a description under 60 words: ${thin.join(", ")}`);

  const cityPages = CITIES.map((c) => ({ ...c, url: `/jobs/${c.slug}/`, jobs: all.filter((j) => citiesOf(j).includes(c)) }))
    .filter((p) => p.jobs.length);
  const rolePages = ROLES.map((r) => ({ ...r, url: `/jobs/${r.slug}/`, jobs: all.filter(r.test) }))
    .filter((p) => p.jobs.length);
  const groups = { cities: cityPages, roles: rolePages, total: all.length, all };

  write(path.join("jobs", "index.html"), jobsHub(all, groups, updated));

  for (const p of cityPages) {
    const n = p.jobs.length;
    const remote = p.slug === "remote";
    write(path.join("jobs", p.slug, "index.html"), listPage({
      url: p.url, name: p.name, groups, list: p.jobs, eyebrow: "Jobs by city",
      h1: remote ? "Remote and work-from-home jobs" : `Jobs in ${p.name}, with the HR contact`,
      title: remote ? "Remote and Work-from-Home Jobs | Jobjila" : `Jobs in ${p.name} with Direct HR Contact | Jobjila`,
      description: `${n} current ${n === 1 ? "job" : "jobs"} in ${p.name}, with the HR contact or company apply link. New jobs every morning. Free to apply, no fee ever.`,
      intro: remote ? "Jobs you can do from home or with a remote option." : `Current openings in and around ${p.name}.`,
    }));
  }

  for (const p of rolePages) {
    const n = p.jobs.length;
    write(path.join("jobs", p.slug, "index.html"), listPage({
      url: p.url, name: p.name, groups, list: p.jobs, eyebrow: "Jobs by kind",
      h1: p.h1, title: p.title, intro: p.intro,
      description: `${n} current ${p.label} ${n === 1 ? "job" : "jobs"}, with the HR contact or company apply link. Updated every morning. Free to apply, no fee ever.`,
    }));
  }

  const used = { titles: new Set(), descs: new Set() };
  /* Every job keeps its page, open or closed; closed ones say so. */
  for (const j of every) write(path.join("job", j.slug, "index.html"), jobPage(j, used, groups));

  /* A list without an open job keeps its page, so its link never breaks. */
  const open = new Set([...cityPages, ...rolePages].map((p) => p.slug));
  const closed = closedLists([...CITIES, ...ROLES], open, (url) => `${browse(groups, url)}<div class="cards">${cards(all.slice(0, 6))}</div>`);
  prune("jobs", new Set([...open, ...closed]));
  /* A job page goes only when its entry has been taken out of data/jobs.json. */
  prune("job", new Set(every.map((j) => j.slug)));

  URLS = [
    { url: "/jobs/", priority: "0.8", freq: "daily", lastmod: updated },
    ...[...cityPages, ...rolePages].map((p) => ({ url: p.url, priority: "0.6", freq: "daily", lastmod: newest(p.jobs) })),
    ...all.filter((j) => !j.mainOnRbt).map((j) => ({ url: j.url, priority: "0.5", freq: "weekly", lastmod: j.publishedDate })),
  ];
  return 1 + cityPages.length + rolePages.length + every.length;
}

buildJobs.urls = () => URLS;
module.exports = buildJobs;
