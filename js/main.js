/* Jobjila — shared front-end behaviour.
   There are no forms on this site by design: every call to action opens a
   pre-filled WhatsApp chat instead, which needs no backend and converts
   better than a form. See scripts/lib.js -> wa(). */
(function () {
  "use strict";

  var toggle = document.getElementById("navToggle");
  var mobileNav = document.getElementById("mobileNav");

  if (toggle && mobileNav) {
    toggle.addEventListener("click", function () {
      var open = mobileNav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });

    // Close the menu when a link inside it is followed.
    mobileNav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        mobileNav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ---------- Sharing ----------
     Two upgrades over the plain links, both progressive: without JS the
     WhatsApp link and the other share links still work, and the copy button
     falls back to selecting the URL. */
  Array.prototype.forEach.call(document.querySelectorAll("[data-share]"), function (box) {
    var url = box.getAttribute("data-share-url");
    var title = box.getAttribute("data-share-title");

    // 1. Native share sheet where the device has one (almost all phones).
    //    One tap reaches WhatsApp, Instagram, Telegram, SMS - everything.
    var primary = box.querySelector("[data-share-whatsapp]");
    var label = box.querySelector("[data-share-label]");
    if (primary && navigator.share) {
      if (label) label.textContent = "Share";
      primary.addEventListener("click", function (e) {
        e.preventDefault();
        navigator.share({ title: title, text: title, url: url }).catch(function () {
          /* user dismissed the sheet - nothing to do */
        });
      });
    }

    // 2. Copy link, with the button itself as the confirmation.
    var copyBtn = box.querySelector("[data-share-copy]");
    if (!copyBtn) return;
    copyBtn.addEventListener("click", function () {
      var target = copyBtn.getAttribute("data-copy");
      var span = copyBtn.querySelector("span");
      var original = span ? span.textContent : "";

      function done(ok) {
        if (!span) return;
        span.textContent = ok ? "Link copied" : "Press Ctrl+C";
        copyBtn.classList.toggle("is-copied", ok);
        setTimeout(function () {
          span.textContent = original;
          copyBtn.classList.remove("is-copied");
        }, 2000);
      }

      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(target).then(function () { done(true); }, function () { fallback(); });
      } else {
        fallback();
      }

      function fallback() {
        // http:// or an older browser - select the text so Ctrl+C works.
        var input = document.createElement("input");
        input.value = target;
        input.setAttribute("readonly", "");
        input.style.position = "fixed";
        input.style.opacity = "0";
        document.body.appendChild(input);
        input.select();
        input.setSelectionRange(0, 99999);
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(input);
        done(ok);
      }
    });
  });


  /* ---------- Scroll reveal ----------
     Progressive: elements are only hidden once JS marks them, so with JS off
     or reduced-motion on, everything is simply visible from the start. */
  var motionOK = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (motionOK && "IntersectionObserver" in window) {
    var targets = document.querySelectorAll(".head, .cards, .ladder, .grid, .hero-stats, .faq, .band");
    if (targets.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
        });
      }, { rootMargin: "0px 0px -8% 0px", threshold: .05 });
      Array.prototype.forEach.call(targets, function (el) {
        el.classList.add("reveal");
        io.observe(el);
      });
    }
  }

  /* ---------- conversion tracking ----------
     This site has no forms, so a WhatsApp click IS the conversion. Without
     this, analytics would only show page views and never tell you which page
     actually produced an enquiry — which is the one thing worth knowing.

     Silently does nothing when analytics is off (gtag undefined), so the site
     works identically with no Measurement ID configured. */
  document.addEventListener("click", function (e) {
    if (typeof window.gtag !== "function") return;
    var el = e.target;
    var link = el && el.closest ? el.closest("a[href]") : null;
    if (!link) return;

    var href = link.getAttribute("href") || "";
    var label = (link.querySelector("span") || {}).textContent || link.textContent || "";
    label = label.trim().slice(0, 60);

    if (href.indexOf("wa.me/?text=") !== -1) {
      // Visitor is sharing this page with their own contacts.
      window.gtag("event", "share", { method: "whatsapp", content_type: "page", item_id: location.pathname });
    } else if (href.indexOf("wa.me/") !== -1) {
      // Visitor is messaging us. The real goal.
      window.gtag("event", "contact_whatsapp", { page_path: location.pathname, button_label: label });
    } else if (href.indexOf("linkedin.com/sharing") !== -1) {
      window.gtag("event", "share", { method: "linkedin", content_type: "page", item_id: location.pathname });
    } else if (href.indexOf("mailto:") === 0) {
      window.gtag("event", "contact_email", { page_path: location.pathname });
    }
  });

  // Copy-link is a share too, but it is a button rather than a link.
  document.addEventListener("click", function (e) {
    if (typeof window.gtag !== "function") return;
    var el = e.target;
    var btn = el && el.closest ? el.closest("[data-share-copy]") : null;
    if (btn) window.gtag("event", "share", { method: "copy_link", content_type: "page", item_id: location.pathname });
  });

  // Hide the floating WhatsApp button while the footer is on screen, so it
  // never sits on top of the footer links.
  var float = document.querySelector(".wa-float");
  var siteFooter = document.querySelector(".site-footer");

  if (float && siteFooter && "IntersectionObserver" in window) {
    new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          float.style.opacity = entry.isIntersecting ? "0" : "1";
          float.style.pointerEvents = entry.isIntersecting ? "none" : "auto";
        });
      },
      { rootMargin: "0px 0px -80px 0px" }
    ).observe(siteFooter);
  }

  // ---- Site search ----------------------------------------------------
  // The index is a small JSON file written at build time. It is fetched once,
  // on first open, so no page pays for search it never uses.
  var panel = document.getElementById("searchPanel");
  var openBtn = document.getElementById("searchOpen");
  var closeBtn = document.getElementById("searchClose");
  var input = document.getElementById("searchInput");
  var results = document.getElementById("searchResults");
  var index = null;
  var loading = false;

  function render(list, q) {
    if (!q) { results.innerHTML = '<p class="search-hint">Type to search courses, services and guides.</p>'; return; }
    if (!list.length) { results.innerHTML = '<p class="search-hint">Nothing matched &ldquo;' + q.replace(/[<>&]/g, "") + '&rdquo;.</p>'; return; }
    results.innerHTML = list.slice(0, 12).map(function (r) {
      return '<a class="search-hit" href="' + r.u + '"><b>' + r.t + '</b><span>' + r.d + '</span></a>';
    }).join("");
  }

  function run() {
    var q = input.value.trim().toLowerCase();
    if (!index) { render([], q); return; }
    if (!q) { render([], ""); return; }
    var terms = q.split(/\s+/);
    var scored = [];
    for (var i = 0; i < index.length; i++) {
      var it = index[i];
      var hay = (it.t + " " + it.d).toLowerCase();
      var score = 0, ok = true;
      for (var j = 0; j < terms.length; j++) {
        if (hay.indexOf(terms[j]) === -1) { ok = false; break; }
        if (it.t.toLowerCase().indexOf(terms[j]) !== -1) score += 2; else score += 1;
      }
      if (ok) scored.push([score, it]);
    }
    scored.sort(function (a, b) { return b[0] - a[0]; });
    render(scored.map(function (x) { return x[1]; }), q);
  }

  function load() {
    if (index || loading) return;
    loading = true;
    fetch("/search-index.json")
      .then(function (r) { return r.json(); })
      .then(function (d) { index = d; loading = false; run(); })
      .catch(function () { loading = false; results.innerHTML = '<p class="search-hint">Search is unavailable right now.</p>'; });
  }

  function openSearch() {
    if (!panel) return;
    panel.hidden = false;
    document.body.style.overflow = "hidden";
    load();
    render([], "");
    input.focus();
  }
  function closeSearch() {
    if (!panel) return;
    panel.hidden = true;
    document.body.style.overflow = "";
    input.value = "";
  }

  if (openBtn) openBtn.addEventListener("click", openSearch);
  if (closeBtn) closeBtn.addEventListener("click", closeSearch);
  if (input) input.addEventListener("input", run);
  if (panel) panel.addEventListener("click", function (e) { if (e.target === panel) closeSearch(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && panel && !panel.hidden) closeSearch();
    if ((e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey))) && panel && panel.hidden) {
      var tag = (document.activeElement && document.activeElement.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      e.preventDefault(); openSearch();
    }
  });
})();

/* Presales Talk promotion — isolated, dismissible, no tracking. */
(function(){
function init(){
if(document.getElementById('pst-promo')||/\/(?:admin|job-admin-demo|post-job)(?:[./]|$)/i.test(location.pathname))return;
var s=document.createElement('style');s.textContent='#pst-promo{position:fixed;right:12px;top:110px;z-index:9999;max-width:min(245px,70vw);background:rgba(255,222,87,.88);backdrop-filter:blur(8px);color:#493500;border:1px solid #d5a519;border-radius:12px;padding:12px 15px;box-shadow:0 4px 18px #0003;font:600 13px/1.4 system-ui;text-align:center;min-width:180px;animation:none}#pst-promo a{color:#493500;text-decoration:none;display:block}#pst-promo button{position:absolute;right:5px;top:3px;background:none;border:0;color:white;font:22px system-ui;cursor:pointer}#pst-promo small{display:block;font-weight:400} .pst-role-promo{margin:20px 0;padding:16px;border:1px solid #cbd5e1;border-radius:12px;background:rgba(255,235,145,.65);color:#493500;font:15px/1.5 system-ui}.pst-role-promo a{color:#9b1720;font-weight:700;text-decoration:underline}@keyframes pstpulse{50%{box-shadow:0 0 0 6px #e5393540}}@media(prefers-reduced-motion:reduce){#pst-promo{animation:none}}@media(max-width:600px){#pst-promo{top:95px;max-width:190px;font-size:11px;padding:10px 12px}}';document.head.appendChild(s);
var yt='https://www.youtube.com/@presalestalk';
var closed=false;try{closed=sessionStorage.getItem('pst-dismissed')==='1'}catch(e){}
if(true){var b=document.createElement('aside');b.id='pst-promo';b.innerHTML='<a target="_blank" rel="noopener noreferrer" href="'+yt+'"><small>▶ PRESALES TALK</small><span id="pst-message">Presales &amp; Solution Architect Training</span><small id="pst-action">Watch free on YouTube →</small></a>';document.body.appendChild(b);var n=0;var frames=[['Presales & Solution Architect Training','Watch free on YouTube →',yt],['Want to enroll?','Contact for next live class →','https://wa.me/918756680477?text=I%20am%20interested%20in%20the%20next%20Presales%20live%20class']];setInterval(function(){n=(n+1)%frames.length;var a=b.querySelector('a');a.href=frames[n][2];b.querySelector('#pst-message').textContent=frames[n][0];b.querySelector('#pst-action').textContent=frames[n][1];if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&b.animate)b.animate([{transform:'rotateX(-75deg)',opacity:.3},{transform:'rotateX(0)',opacity:1}],{duration:420});},5000);}
if(!/^\/(?:job\/[^/]+|jobs\/[^/]+\.html)/i.test(location.pathname))return;
var h=document.querySelector('h1');if(!h)return;var t=h.textContent.toLowerCase(),url='',label='';
if(/pre.?sales|solution architect/.test(t)){url=yt;label='Presales & Solution Architect Training';}
else if(/service delivery|\bsdm\b/.test(t)){url='https://rolebasedtraining.in/sdm.html';label='Service Delivery Management Training';}
else if(/itsm|itil|service management/.test(t)){url='https://jobjila.com/training/itsm-service-management/';label='IT Service Management Training';}
else if(/aws|amazon web/.test(t)){url='https://jobjila.com/training/';label='AWS Cloud Training';}
else if(/azure/.test(t)){url='https://jobjila.com/training/';label='Azure Cloud Training';}
else if(/\boci\b|oracle cloud/.test(t)){url='https://jobjila.com/training/';label='Oracle Cloud Training';}
else if(/cloud|infrastructure|it operations|devops|system admin/.test(t)){url='https://jobjila.com/training/it-infrastructure/';label='Cloud & IT Infrastructure Training';}
if(url){var a=document.createElement('aside');a.className='pst-role-promo';a.innerHTML='<strong>Prepare for your next role</strong><br><a target="_blank" rel="noopener noreferrer" href="'+url+'">'+label+' →</a><br><small>Optional training promotion — not a requirement to apply.</small>';var main=document.querySelector('main')||h.parentElement;h.insertAdjacentElement('afterend',a);}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
