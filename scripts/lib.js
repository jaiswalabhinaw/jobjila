/**
 * Shared building blocks for the Jobjila site generator.
 * Every page renders through these helpers so navigation, footer and SEO
 * tags can never drift apart between pages.
 */

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, "data", f), "utf8"));

const site = read("site.json");
const { courses } = read("courses.json");
const { cities } = read("cities.json");
const { articles } = read("articles.json");

const openCourses = courses.filter((c) => c.status === "open");
const trackOf = (id) => site.tracks.find((t) => t.id === id) || { name: id };

/* ---------- utilities ---------- */

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const inr = (n) => "\u20b9" + Number(n).toLocaleString("en-IN");

const fmtDate = (iso) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  });

/**
 * Google truncates titles at roughly 60 characters, so anything past that is
 * never seen. Returns `full` when it fits, otherwise the shorter `fallback` —
 * which lets each page ask for the brand suffix without risking the keyword.
 */
const TITLE_MAX = 60;
const fit = (full, fallback) => (full.length <= TITLE_MAX ? full : fallback);

const wa = (message) => `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;

/** WhatsApp link that asks for a course's fee by name, rather than publishing a number. */
const waPriceAsk = (courseName) => wa(`Hi Jobjila, what is the price for ${courseName}?`);

const WA_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.14-.14.3-.35.45-.53.15-.18.2-.3.3-.5.1-.2.05-.38-.02-.53-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.53.07-.8.38-.28.3-1.05 1.02-1.05 2.5s1.08 2.9 1.23 3.1c.15.2 2.12 3.24 5.14 4.54.72.31 1.28.5 1.71.63.72.23 1.37.2 1.89.12.58-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.42-.07-.13-.27-.2-.57-.35zM12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.86 9.86 0 0 0 4.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23a8.23 8.23 0 0 1 8.24 8.24c0 4.54-3.7 8.23-8.24 8.23z"/></svg>`;

const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

function write(rel, contents) {
  const full = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents, "utf8");
  console.log("  " + rel);
}

/** Words in an article's own body — used for BlogPosting.wordCount. */
function countWords(a) {
  const parts = [a.intro, a.excerpt, ...(a.takeaways || [])];
  (a.sections || []).forEach((sec) => {
    parts.push(sec.h, ...(sec.p || []), ...(sec.p2 || []), ...(sec.list || []), sec.note || "");
    if (sec.table) parts.push(sec.table.caption, ...sec.table.rows.flat());
  });
  (a.faqs || []).forEach((f) => parts.push(f.q, f.a));
  return parts.join(" ").trim().split(/\s+/).length;
}

/* ---------- structured data ---------- */

const orgLd = {
  "@context": "https://schema.org",
  "@type": ["Organization", "EducationalOrganization", "EmploymentAgency"],
  "@id": site.url + "/#organization",
  name: site.name,
  legalName: site.legalName,
  url: site.url,
  description: site.description,
  email: site.email,
  telephone: "+" + site.whatsapp,
  slogan: site.tagline,
  logo: { "@type": "ImageObject", url: site.url + "/assets/logo.png", width: 512, height: 512 },
  image: site.url + "/assets/og/default.jpg",
  founder: { "@id": site.url + "/#founder" },
  contactPoint: {
    "@type": "ContactPoint",
    contactType: "customer service",
    telephone: "+" + site.whatsapp,
    email: site.email,
    areaServed: "IN",
    availableLanguage: ["en", "hi"],
  },
  knowsAbout: [
    "Amazon Web Services", "Microsoft Azure", "Oracle Cloud Infrastructure",
    "ITIL 4", "IT service management", "IT infrastructure", "Presales consulting",
    "Power BI", "Cloud cost optimisation",
    "IT recruitment", "Technical hiring", "Contract staffing",
  ],
  address: {
    "@type": "PostalAddress",
    addressLocality: site.locality,
    addressRegion: site.region,
    addressCountry: site.country,
  },
  areaServed: cities.map((c) => ({ "@type": "City", name: c.name })),
  ...((site.social || []).filter(Boolean).length ? { sameAs: site.social.filter(Boolean) } : {}),
};

/* The founder as a first-class entity. Every article is authored by this
   Person, which is the site's only real E-E-A-T signal until there are
   reviews or an independent track record to point at. */
const personLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": site.url + "/#founder",
  name: site.founder.name,
  jobTitle: site.founder.role,
  description: site.founder.bio,
  email: site.email,
  worksFor: { "@id": site.url + "/#organization" },
  url: site.url + "/about/",
  knowsAbout: [
    "Cloud architecture", "AWS", "Microsoft Azure", "Oracle Cloud Infrastructure",
    "ITIL 4", "IT service management", "IT infrastructure", "Presales consulting",
  ],
  ...(site.founder.linkedin ? { sameAs: [site.founder.linkedin] } : {}),
};

const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": site.url + "/#website",
  url: site.url,
  name: site.name,
  publisher: { "@id": site.url + "/#organization" },
  inLanguage: "en-IN",
};

const breadcrumbLd = (trail) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: trail.map((t, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: t.name,
    item: site.url + t.url,
  })),
});

const faqLd = (faqs) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

const courseLd = (c, city) => {
  const url = `${site.url}/training/${c.slug}/${city ? city.slug + "/" : ""}`;
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: city ? `${c.name} Training in ${city.name}` : `${c.name} Training`,
    description: c.metaDescription,
    url,
    provider: { "@id": site.url + "/#organization" },
    educationalLevel: c.level,
    teaches: c.outcomes,
    inLanguage: "en-IN",
    offers: {
      "@type": "Offer",
      category: "Paid",
      availability: "https://schema.org/InStock",
      url,
    },
    hasCourseInstance: {
      "@type": "CourseInstance",
      courseMode: "Online",
      courseWorkload: c.effort,
      location: { "@type": "VirtualLocation", url },
    },
  };
};

const articleLd = (a) => ({
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  "@id": `${site.url}/blog/${a.slug}/#article`,
  headline: a.title,
  description: a.metaDescription,
  url: `${site.url}/blog/${a.slug}/`,
  mainEntityOfPage: { "@type": "WebPage", "@id": `${site.url}/blog/${a.slug}/` },
  image: `${site.url}/assets/blog/${a.slug}.jpg`,
  datePublished: a.published,
  dateModified: a.updated || a.published,
  author: { "@id": site.url + (a.team ? "/#organization" : "/#founder") },
  publisher: { "@id": site.url + "/#organization" },
  inLanguage: "en-IN",
  keywords: (a.keywords || []).join(", "),
  articleSection: trackOf(a.track).name,
  wordCount: countWords(a),
  isAccessibleForFree: true,
});

const serviceLd = (name, description, url) => ({
  "@context": "https://schema.org",
  "@type": "Service",
  name,
  description,
  url: site.url + url,
  provider: { "@id": site.url + "/#organization" },
  areaServed: { "@type": "Country", name: "India" },
});

/* ---------- analytics ---------- */

const GA_ID = ((site.analytics || {}).ga4 || "").trim();

/**
 * Google Analytics 4. Loaded async so it never blocks rendering.
 *
 * Keep "Google Signals" OFF in the GA4 property. With it on, Google may use
 * the data for advertising personalisation, which would make the Privacy
 * Policy's "no advertising or cross-site tracking pixels" claim untrue.
 */
function analyticsTag() {
  if (!GA_ID) return "";
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(GA_ID)}"></script>
<script>
window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}
gtag('js',new Date());gtag('config',${JSON.stringify(GA_ID)},{page_location:location.origin+location.pathname});
</script>
`;
}

/* ---------- chrome ---------- */

/* Loaded with media="print" and swapped to "all" on load, so the webfonts
   never block first paint. theme.css has a real fallback stack for each.
   Reduced weights: Sans (400,600,700) + Serif (400,ital 400) only. Mono uses system. */
const FONTS = "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;600;700&family=IBM+Plex+Serif:ital,wght@0,400;1,400&display=swap";

/* The five ecosystem pillars, in the order they are presented everywhere.
   Labels changed with the 2026 rebrand; the URLs deliberately did NOT, so
   everything Google has already indexed keeps resolving. */
const NAV = [
  { href: "/", label: "Home" },
  { href: "/solutions/", label: "Solutions" },
  { href: "/it-advisory/", label: "Consulting" },
  { href: "/recruitment/", label: "Talent &amp; Hiring" },
  { href: "/training/", label: "Training" },
  { href: "/marketplace/", label: "Courses" },
  { href: "/jobs/", label: "Jobs" },
  { href: "/partners/", label: "Partner Network" },
  { href: "/portfolio/", label: "Portfolio" },
  { href: "/blog/", label: "Resources" },
  { href: "/about/", label: "About" },
];

const SEARCH_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-4.3-4.3"/></svg>`;

/* The wordmark: a "J" glyph plus the descriptor line, used in header and footer. */
const LOGO_MARK = `<svg viewBox="0 0 30 34" width="27" height="31" fill="none" aria-hidden="true"><path d="M20 2h7v20a10 10 0 0 1-10 10 10 10 0 0 1-9.4-6.6l6-2.2A3.6 3.6 0 0 0 17 25.6c2 0 3-1.3 3-3.6V2Z" fill="currentColor"/><circle cx="6.5" cy="6.5" r="4.5" fill="currentColor"/></svg>`;

function head({ title, description, canonical, extraLd = [], ogImage, track, ogType = "website", published, modified, noindex = false }) {
  const url = site.url + canonical;
  const image = site.url + (ogImage || "/assets/og/default.jpg");
  const artMeta = ogType === "article"
    ? `<meta property="article:published_time" content="${esc(published || "")}">
<meta property="article:modified_time" content="${esc(modified || published || "")}">
<meta property="article:author" content="${esc(site.founder.name)}">\n`
    : "";
  return `<!doctype html>
<html lang="en"${track ? ` data-track="${track}"` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${noindex ? "noindex, follow" : "index, follow, max-image-preview:large, max-snippet:-1"}">

<meta property="og:type" content="${esc(ogType)}">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:locale" content="en_IN">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${esc(image)}">
<meta name="twitter:image:alt" content="${esc(title)}">
${artMeta}
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="/css/theme.css">
<link rel="preload" as="style" href="${FONTS}">
<link rel="stylesheet" href="${FONTS}" media="print" onload="this.media='all'">
<noscript><link rel="stylesheet" href="${FONTS}"></noscript>
${extraLd.map(jsonLd).join("\n")}
${analyticsTag()}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap bar">
    <a class="logo" href="/">
      <span class="logo-j">${LOGO_MARK}</span>
      <span class="logo-text"><b>JOBJILA</b><span>People | Skills | Technology | Growth</span></span>
    </a>
    <nav class="site-nav" aria-label="Main">
      ${NAV.map((n) => `<a href="${n.href}"${canonical === n.href ? ' aria-current="page"' : ""}>${n.label}</a>`).join("\n      ")}
    </nav>
    <div class="bar-actions">
      <button class="icon-btn" id="searchOpen" aria-label="Search this site">${SEARCH_ICON}</button>
      <a class="btn btn-blue btn-get" href="/solutions/">Get Started <span aria-hidden="true">&rarr;</span></a>
      <a class="btn btn-wa btn-wa-compact" href="${wa("Hi Jobjila, I would like to know more.")}" target="_blank" rel="noopener">${WA_ICON}<span>WhatsApp</span></a>
      <button class="nav-toggle" id="navToggle" aria-expanded="false" aria-controls="mobileNav" aria-label="Open menu"><i></i></button>
    </div>
  </div>
  <div class="wrap">
    <nav class="mobile-nav" id="mobileNav" aria-label="Mobile">
      ${NAV.map((n) => `<a href="${n.href}">${n.label}</a>`).join("\n      ")}
      <a href="/contact/">Contact</a>
    </nav>
  </div>
</header>
<main id="main">
<nav class="promo-links" aria-label="Free tools"><a id="career-roadmap-link" href="https://rolebasedtraining.in/career-roadmap.html">Free Career Growth Roadmap →</a><a id="daily-challenge-link" href="https://rolebasedtraining.in/daily-challenge.html">Daily IT Interview Challenge — Play Free →</a><a id="free-resume-checker-link" href="https://rolebasedtraining.in/resume-checker.html?source=jobjila">Free Resume &amp; ATS Readiness Checker →</a></nav>`;
}

function footer() {
  /* +91 87566 80477 — same number as the WhatsApp line. */
  const phone = "+91 " + site.whatsapp.slice(2, 7) + " " + site.whatsapp.slice(7);
  const links = [
    ["/", "Home"], ["/solutions/", "Solutions"], ["/it-advisory/", "Consulting"],
    ["/recruitment/", "Talent &amp; Hiring"], ["/training/", "Training"], ["/marketplace/", "Courses"], ["https://rolebasedtraining.in/lms/studio.html", "Teach with us"], ["/locations/", "Locations"],
    ["/partners/", "Partner Network"], ["/portfolio/", "Portfolio"],
    ["/blog/", "Resources"], ["/about/", "About"], ["/contact/", "Contact"],
    ["/it-support/", "IT Support"],
    ["/network/", "Consultant Network"],
  ];
  const half = Math.ceil(links.length / 2);
  const col = (set) => `<ul class="flist">${set.map(([h, l]) => `<li><a href="${h}">${l}</a></li>`).join("")}</ul>`;

  return `</main>
<footer class="site-footer">
  <div class="wrap">
    <div class="fgrid">
      <div class="fbrand">
        <a class="logo logo-mark" href="/">
          <span class="logo-j">${LOGO_MARK}</span>
          <span class="logo-text"><b>JOBJILA</b><span>People | Skills | Technology | Growth</span></span>
        </a>
        <p class="fine">${esc(site.description)}</p>
        <p class="fsocial"><a href="https://www.linkedin.com/company/jobjila/" target="_blank" rel="noopener" aria-label="Jobjila on LinkedIn"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9h4v12H3V9Zm7 0h3.8v1.7h.05A4.2 4.2 0 0 1 17.6 8.7c4 0 4.4 2.4 4.4 5.6V21h-4v-5.7c0-1.4 0-3.1-1.9-3.1s-2.2 1.5-2.2 3V21h-4V9Z"/></svg></a></p>
      </div>

      <div class="fquick">
        <h4>Quick Links</h4>
        <div class="fquick-cols">
          ${col(links.slice(0, half))}
          ${col(links.slice(half))}
        </div>
      </div>

      <div>
        <h4>Contact Us</h4>
        <ul class="flist fcontact">
          <li><a href="mailto:${esc(site.email)}">${esc(site.email)}</a></li>
          <li><a href="tel:+${esc(site.whatsapp)}">${phone}</a></li>
          <li>${esc(site.locality)}, ${esc(site.region)}, India</li>
        </ul>
      </div>

      <div>
        <h4>Subscribe to Our Updates</h4>
        <p class="fine">Get the latest insights, opportunities and events.</p>
        <form class="fsub" method="POST" action="https://formsubmit.co/${esc(site.email)}">
          <input type="hidden" name="_subject" value="Newsletter signup from jobjila.com">
          <input type="hidden" name="_captcha" value="false">
          <input type="hidden" name="_template" value="table">
          <input type="hidden" name="_next" value="${esc(site.url)}/thanks/">
          <label class="vh" for="subEmail">Your email address</label>
          <input type="email" id="subEmail" name="email" placeholder="Your email address" required>
          <button type="submit" aria-label="Subscribe"><span aria-hidden="true">&rarr;</span></button>
        </form>
      </div>
    </div>

    <div class="fbot">
      <p class="fine"><strong>Jobjila never charges a candidate a fee &mdash; not for a job, an interview, a placement or a CV review.</strong> Our recruitment work is paid for by the employer who is hiring. Training and recruitment are separate services: a course fee buys teaching, not a job, an interview or a place on any shortlist. We do not guarantee employment to anyone. Salary figures anywhere on this site are market observations, not commitments. Training fees are refundable as set out in our <a href="/refund-policy/">Refund Policy</a>.</p>
      <div class="fbot-row">
        <p class="fine">&copy; ${new Date().getFullYear()} ${esc(site.legalName)}. All rights reserved.</p>
        <p class="fine flegal"><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/sitemap.xml">Sitemap</a></p>
      </div>
    </div>
  </div>
</footer>

<div class="search-panel" id="searchPanel" hidden>
  <div class="search-box" role="dialog" aria-modal="true" aria-label="Search this site">
    <div class="search-field">
      ${SEARCH_ICON}
      <label class="vh" for="searchInput">Search</label>
      <input type="search" id="searchInput" placeholder="Search courses, services, guides\u2026" autocomplete="off">
      <button class="icon-btn" id="searchClose" aria-label="Close search">&times;</button>
    </div>
    <div class="search-results" id="searchResults"></div>
  </div>
</div>

<a class="wa-float" href="${wa("Hi Jobjila, I have a question.")}" target="_blank" rel="noopener" aria-label="Chat on WhatsApp">${WA_ICON}<span>Chat with us</span></a>
<script src="/js/main.js" defer></script>
</body>
</html>`;
}

/* ---------- blocks ---------- */

/** A heading that exists for the document outline and for screen readers,
    but is not shown. Used where a visible heading would change the design. */
const vh = (tag, text) => `<${tag} class="vh">${esc(text)}</${tag}>`;

function crumb(trail) {
  return `<nav class="crumb" aria-label="Breadcrumb"><ol>
  ${trail.map((t, i) => (i === trail.length - 1
    ? `<li><span aria-current="page">${esc(t.name)}</span></li>`
    : `<li><a href="${t.url}">${esc(t.name)}</a></li>`)).join("\n  ")}
</ol></nav>`;
}

/**
 * Course card. The whole card links to the course page, and a separate
 * WhatsApp button enquires about that specific course — so the message
 * arrives already naming the course, duration and fee.
 */
function courseCard(c, index = 0) {
  const ask = wa(`Hi Jobjila, I want the free first class for ${c.name} (${c.duration}). Please share the next batch dates.`);
  const priceAsk = waPriceAsk(c.name);
  const animClass = index % 2 === 0 ? "card-rotate" : "card-flip-outer";
  const hasFlip = animClass === "card-flip-outer";

  const cardContent = `<span class="strip"></span>
  <div class="body">
    <span class="chips"><span class="chip">${esc(trackOf(c.track).name)}</span></span>
    <h3><a href="/training/${c.slug}/">${esc(c.name)}</a></h3>
    <p class="desc">${esc(c.tagline)}</p>
    <div class="foot">
      <a class="fee" href="${priceAsk}" target="_blank" rel="noopener">Ask fee on WhatsApp</a>
      <span class="dur">${esc(c.duration)}</span>
    </div>
    <div class="card-cta">
      <a class="btn btn-wa" href="${ask}" target="_blank" rel="noopener">${WA_ICON}<span>Free class</span></a>
      <a class="btn btn-line" href="/training/${c.slug}/">Syllabus</a>
    </div>
  </div>`;

  if (hasFlip) {
    return `<article class="course-card ${animClass}" data-track="${c.track}">
  <div class="card-flip">
    <div class="card-flip-front">
      ${cardContent}
    </div>
    <div class="card-flip-back">
      <div><strong>${esc(c.name)}</strong></div>
      <div style="font-size:0.8125rem;margin-top:0.5rem;">${esc(c.tagline)}</div>
    </div>
  </div>
</article>`;
  } else {
    return `<article class="course-card ${animClass}" data-track="${c.track}">
  ${cardContent}
</article>`;
  }
}

function faqBlock(faqs, heading = "Questions") {
  if (!faqs.length) return "";
  return `<section class="stack" style="margin-top:3rem">
  <h2>${esc(heading)}</h2>
  <div class="faq">
    ${faqs.map((f) => `<details>
      <summary>${esc(f.q)}</summary>
      <div class="ans"><p>${esc(f.a)}</p></div>
    </details>`).join("\n    ")}
  </div>
</section>`;
}

function band({ title, body, label, message }) {
  return `<div class="band">
  <div>
    <h2>${esc(title)}</h2>
    <p>${esc(body)}</p>
  </div>
  <a class="btn btn-wa btn-lg" href="${wa(message)}" target="_blank" rel="noopener">${WA_ICON}<span>${esc(label)}</span></a>
</div>`;
}

function shareRow({ url, text, heading = "Know someone this would help?" }) {
  const full = site.url + url;
  return `<section class="share" data-share data-share-url="${esc(full)}" data-share-title="${esc(text)}">
  <div>
    <h2>${esc(heading)}</h2>
    <p>The link opens with the course name and duration in the preview.</p>
  </div>
  <div class="btns">
    <a class="btn btn-wa" data-share-wa href="https://wa.me/?text=${encodeURIComponent(text + " " + full)}" target="_blank" rel="noopener">${WA_ICON}<span data-share-label>Share</span></a>
    <button class="btn btn-line" type="button" data-share-copy data-copy="${esc(full)}"><span>Copy link</span></button>
    <a class="btn btn-line" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(full)}" target="_blank" rel="noopener"><span>LinkedIn</span></a>
  </div>
</section>`;
}

/** The trust ladder — the site's central promise, reused on several pages. */
function ladder() {
  const p = site.pricing;
  return `<div class="ladder">
  <div class="rung">
    <div class="amt">${inr(0)}<small>First class</small></div>
    <div>
      <h3>Attend the first class free</h3>
      <p>Any course. No payment, no card details, no registration form. Message us and we send the joining link.</p>
    </div>
  </div>
  <div class="rung">
    <div class="amt">${inr(p.bookingAmount)}<small>Refundable</small></div>
    <div>
      <h3>Book your seat, only if you want to continue</h3>
      <p>Held against your fee. Decide it is not for you and the full ${inr(p.bookingAmount)} comes back &mdash; no explanation needed.</p>
    </div>
  </div>
  <div class="rung">
    <div class="amt">Bal.<small>Before class ${p.payBeforeSession}</small></div>
    <div>
      <h3>Pay the balance once you are sure</h3>
      <p>By then you have attended two full sessions and met your trainer, and we have already quoted you the fee in writing on WhatsApp &mdash; no hidden charges.</p>
    </div>
  </div>
  <div class="rung">
    <div class="amt">${p.refundDays}d<small>Refund window</small></div>
    <div>
      <h3>Still refundable for ${p.refundDays} days</h3>
      <p>Attended ${p.refundMaxSessions} sessions or fewer, within ${p.refundDays} days of your batch starting? Ask, and we refund in full within ${p.refundDays} working days.</p>
    </div>
  </div>
</div>`;
}

/** The six things we refuse to promise. This is the page's credibility thesis. */
function honestBlock() {
  const items = [
    ["We do not guarantee a job.", "We provide training, an assessed project, resume review and interview practice. Nobody can guarantee employment, and any institute that does is selling you something else."],
    ["We do not guarantee income.", "Salary and freelance figures anywhere on this site are market observations, not commitments to you."],
    ["We do not charge candidates for a job, an interview or a placement.", "Employers pay us to recruit. Candidates pay us nothing, ever. As a learner you pay for training and nothing else. Anyone asking you for a registration, security deposit or laptop fee is not us."],
    ["We do not mix training with hiring.", "Paying for a course does not buy a job, an interview, or a place on a shortlist. If we put a former student forward for a role, it is because an employer’s brief fits them — never because they bought a course from us."],
    ["We do not surprise you with the price.", "Message us the course name on WhatsApp and we quote the fee in writing before you pay anything &mdash; and it does not change once quoted."],
    ["We do not pressure you with deadlines.", "No countdown timers, no \u201ctwo seats left\u201d. If a batch is full, we tell you the next date."],
  ];
  return `<section class="honest">
  <div class="wrap">
    <span class="eyebrow">Read this before you pay anyone</span>
    <h2>What we do not promise</h2>
    <p>Training companies in India routinely promise things they cannot deliver. Here is what we will not tell you, so you can hold us to it.</p>
    <div class="list">
      ${items.map(([b, p], i) => `<div>
        <span class="mark">${String(i + 1).padStart(2, "0")}</span>
        <div><b>${esc(b)}</b><p>${esc(p)}</p></div>
      </div>`).join("\n      ")}
    </div>
  </div>
</section>`;
}

module.exports = {
  ROOT, site, courses, openCourses, cities, articles, trackOf,
  esc, inr, wa, waPriceAsk, WA_ICON, write, fmtDate, vh, fit, TITLE_MAX, GA_ID,
  head, footer, crumb, courseCard, faqBlock, band, shareRow, ladder, honestBlock,
  orgLd, personLd, websiteLd, breadcrumbLd, faqLd, courseLd, articleLd, serviceLd,
};
