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
var s=document.createElement('style');s.textContent='#pst-promo{position:fixed;right:12px;top:112px;z-index:9999;width:108px;height:108px;box-sizing:border-box;border-radius:50%;background:rgba(255,222,87,.88);backdrop-filter:blur(8px);border:2px solid #d5a519;box-shadow:0 5px 18px #0002;display:grid;place-items:center;text-align:center;font:700 12px/1.2 system-ui;color:#493500}#pst-promo a{color:#493500;text-decoration:none;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:100%;padding:8px;box-sizing:border-box}#pst-promo small{font-size:10px;font-weight:600}#pst-promo .pst-icon{font-size:19px} .pst-role-promo{margin:16px 0;padding:14px;border:1px solid #d5a519;border-radius:12px;background:rgba(255,235,145,.65);color:#493500;font:15px/1.5 system-ui}.pst-role-promo a{color:#634500;font-weight:700;text-decoration:underline}@media(max-width:600px){#pst-promo{top:auto;bottom:76px;right:12px;width:74px;height:74px;font-size:9px}#pst-promo a{padding:4px}#pst-promo .pst-icon{font-size:14px}#pst-promo small{font-size:8.5px}}';document.head.appendChild(s);
var yt='https://www.youtube.com/@presalestalk',wa='https://wa.me/918756680477?text='+encodeURIComponent('I am interested in the next Presales live class. Source: '+location.hostname+location.pathname);
var frames=[['Presales Training','Watch Now',yt],['Want to Enroll?','Contact Us',wa],['Free Career Test','Check Skills','https://rolebasedtraining.in/career-assessment.html?source=jobjila'],['Launch Your Course','Start Teaching','https://rolebasedtraining.in/lms/studio.html']],n=0;
var b=document.createElement('aside');b.id='pst-promo';b.hidden=true;b.style.display='none';b.innerHTML='<a target="_blank" rel="noopener noreferrer"><span class="pst-icon">▶</span><span id="pst-message"></span><small id="pst-action"></small></a>';document.body.appendChild(b);
function render(){var a=b.querySelector('a');a.href=frames[n][2];a.setAttribute('aria-label',frames[n][0]+' — '+frames[n][1]);b.querySelector('#pst-message').textContent=frames[n][0];b.querySelector('#pst-action').textContent=frames[n][1];if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&b.animate)b.animate([{transform:'scale(.3)',opacity:0},{transform:'scale(1.08)',opacity:1,offset:.7},{transform:'scale(1)',opacity:1}],{duration:500});}
setTimeout(function(){b.hidden=false;b.style.display='grid';render();setInterval(function(){if(b.matches(':hover')||b.contains(document.activeElement))return;n=(n+1)%frames.length;render()},5000)},3000);
function chime(){try{if(sessionStorage.getItem('pst-chime'))return;sessionStorage.setItem('pst-chime','1');var C=window.AudioContext||window.webkitAudioContext;if(!C)return;var ctx=new C();ctx.resume().then(function(){var o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.setValueAtTime(660,ctx.currentTime);o.frequency.setValueAtTime(880,ctx.currentTime+.09);g.gain.setValueAtTime(.025,ctx.currentTime);g.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.22);o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+.23);o.onended=function(){ctx.close()}}).catch(function(){ctx.close()})}catch(e){}}
document.addEventListener('pointerdown',chime,{once:true,passive:true});
if(!/^\/(?:job\/[^/]+|jobs\/[^/]+\.html)/i.test(location.pathname))return;
var h=document.querySelector('h1');if(!h)return;var t=h.textContent.toLowerCase(),url='',label='';
var rules=[[/pre.?sales|solution architect/,'https://rolebasedtraining.in/presales.html','Presales & Solution Architect Training'],[/service delivery|\bsdm\b/,'https://rolebasedtraining.in/sdm.html','Service Delivery Management Training'],[/itsm|itil|service management/,'https://jobjila.com/training/itsm-service-management/','IT Service Management Training'],[/aws|amazon web/,'https://jobjila.com/training/aws-cloud/','AWS Cloud Training'],[/azure/,'https://jobjila.com/training/azure-cloud/','Azure Cloud Training'],[/\boci\b|oracle cloud/,'https://jobjila.com/training/oci-oracle-cloud/','Oracle Cloud Training'],[/data analy|power bi/,'https://jobjila.com/training/data-analytics-power-bi/','Data Analytics Training'],[/\bai\b|automation/,'https://jobjila.com/training/ai-automation-for-it/','AI & Automation Training'],[/cloud|infrastructure|it operations|devops|system admin/,'https://jobjila.com/training/it-infrastructure/','Cloud & IT Infrastructure Training']];
for(var i=0;i<rules.length;i++){if(rules[i][0].test(t)){url=rules[i][1];label=rules[i][2];break}}
if(url&&!document.querySelector('.pst-role-promo')){
var role=/service delivery|\bsdm\b/.test(t)?'Service Delivery Manager':/pre.?sales/.test(t)?'Presales Consultant':/aws|amazon web/.test(t)?'AWS':/azure/.test(t)?'Azure':/\boci\b|oracle cloud/.test(t)?'OCI':/solution architect/.test(t)?'Solution Architect':/cloud|infrastructure|devops|system admin|it operations/.test(t)?'Cloud Infrastructure':'';
if(!role)return;
var source=location.hostname==='jobjila.com'?'jobjila':'roletraining',base='https://rolebasedtraining.in/',hub=base+'interview-preparation.html?role='+encodeURIComponent(role)+'&source='+source,test=base+'career-assessment.html?role='+encodeURIComponent(['AWS','Azure','OCI','Cloud Infrastructure'].includes(role)?'Cloud Architect':role)+'&source='+source;
var course=role==='AWS'?'https://jobjila.com/training/aws-cloud/':role==='Azure'?'https://jobjila.com/training/azure-cloud/':role==='OCI'?'https://jobjila.com/training/oci-oracle-cloud/':url;
var a=document.createElement('aside');a.className='pst-role-promo';a.style.cssText='background:#fff;color:#173246;border:1px solid #d9e2e4;border-radius:14px;padding:18px;margin:22px 0;font:16px/1.5 system-ui';var heading=document.createElement('h2');heading.textContent='Prepare for this opportunity';heading.style.cssText='font-size:20px;margin:0 0 12px;color:#173246';a.appendChild(heading);
var links=[['☑','Take Free Readiness Test',test],['▤','Practice '+role+' Interview Questions',hub+'#questions'],['⇩','Download '+(role==='Service Delivery Manager'?'SLA & RACI':role==='Presales Consultant'?'RFP & BoM':'Planning')+' Template',hub+'#download'],['▶','Watch Free '+role+' Training',hub+'#videos'],['🎓','Explore Live Training',course]];
if(/pre.?sales/.test(t))links.splice(1,0,['▤','Free Presales Interview Guide – 100 Questions & Answers',base+'presales-interview-guide.html?source='+source]);
if(/pre.?sales/.test(t)){var mock=base+'presales-mock-assessment.html?source='+source;links.splice(2,0,['☑','Take Advanced Presales Mock Interview & Get Scorecard',mock]);var prompt=document.createElement('aside');prompt.id='pst-mock-popup';prompt.style.cssText='position:fixed;left:12px;bottom:140px;width:min(220px,calc(100vw - 32px));box-sizing:border-box;font:13px/1.35 system-ui;z-index:9001;background:white;border:1px solid #15803d;border-radius:10px;padding:10px;box-shadow:0 4px 20px #0003';var close=document.createElement('button');close.textContent='Dismiss';close.style.cssText='float:right;font-size:12px';close.onclick=function(){prompt.remove();try{sessionStorage.setItem('presales-mock-dismissed','1')}catch(e){}};var title=document.createElement('strong');title.textContent='↕ Presales Mock Test';title.style.cssText='display:block;padding:3px 0;font-size:13px';var desc=document.createElement('p');desc.textContent='20 questions • Free scorecard';desc.style.cssText='margin:6px 0';var go=document.createElement('a');go.href=mock;go.textContent='Start Free Test';go.style.cssText='display:block;background:#15803d;color:white;padding:7px;border-radius:7px;text-align:center;font-weight:700;text-decoration:none';prompt.append(close,title,desc,go);setTimeout(function(){try{if(sessionStorage.getItem('presales-mock-dismissed'))return}catch(e){}document.body.appendChild(prompt)},6000)}
links.forEach(function(x){var l=document.createElement('a');l.href=x[2];l.style.cssText='display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid #edf0f0;color:#173246;text-decoration:none;font-weight:600';var i=document.createElement('span');i.textContent=x[0];i.setAttribute('aria-hidden','true');var v=document.createElement('span');v.textContent=x[1];v.style.flex='1';var arrow=document.createElement('span');arrow.textContent='›';l.append(i,v,arrow);a.appendChild(l)});var note=document.createElement('small');note.textContent='Optional learning resources. Training is not required to apply.';a.appendChild(note);
var main=document.querySelector('main')||h.parentElement;var apply=Array.from(main.querySelectorAll('a')).filter(function(l){return /apply|hiring source/i.test(l.textContent)||/^(mailto:|tel:)/.test(l.getAttribute('href')||'')});if(apply.length){var last=apply[apply.length-1],parent=last.closest('p');if(parent&&main.contains(parent))parent.insertAdjacentElement('afterend',a);else main.appendChild(a)}else main.appendChild(a);
}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

/* Free Career Kit CTA — independent of existing promotion */
(function(){function kit(){if(document.getElementById('career-kit-cta')||/admin|career-kit|privacy|terms/i.test(location.pathname))return;var a=document.createElement('a');a.id='career-kit-cta';a.href='https://rolebasedtraining.in/career-kit.html?source=jobjila';a.textContent='🎁 Free Career Kit';a.style.cssText='position:fixed;left:10px;bottom:76px;z-index:9000;background:#15803d;color:white;padding:10px 14px;border-radius:24px;font:700 13px system-ui;text-decoration:none;box-shadow:0 3px 12px #0003';document.body.appendChild(a)}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',kit);else kit()})();

/* Move promotional overlays without triggering their links on drag. */
(function(){function attach(el,handle){if(!el||el.dataset.dragReady)return;el.dataset.dragReady='1';handle.style.touchAction='none';handle.style.cursor='grab';var p=null,moved=false;handle.addEventListener('pointerdown',function(e){if(e.button!==0||e.target.closest('button'))return;var r=el.getBoundingClientRect();p={id:e.pointerId,x:e.clientX,y:e.clientY,l:r.left,t:r.top};moved=false});handle.addEventListener('pointermove',function(e){if(!p||p.id!==e.pointerId)return;var dx=e.clientX-p.x,dy=e.clientY-p.y;if(!moved&&Math.hypot(dx,dy)<7)return;if(!moved){moved=true;handle.setPointerCapture(e.pointerId)}el.style.right='auto';el.style.bottom='auto';el.style.left=Math.max(4,Math.min(innerWidth-el.offsetWidth-4,p.l+dx))+'px';el.style.top=Math.max(4,Math.min(innerHeight-el.offsetHeight-4,p.t+dy))+'px';e.preventDefault()});function end(){p=null;setTimeout(function(){moved=false},350)}handle.addEventListener('pointerup',end);handle.addEventListener('pointercancel',end);el.addEventListener('click',function(e){if(moved){e.preventDefault();e.stopImmediatePropagation()}},true)}function scan(){['pst-promo','career-kit-cta','pst-mock-popup'].forEach(function(id){var el=document.getElementById(id);if(el)attach(el,id==='pst-mock-popup'?el.querySelector('strong'):el)})}function init(){scan();new MutationObserver(scan).observe(document.body,{childList:true,subtree:true})}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init()})();

;(()=>{function resumeLink(){if(document.getElementById('free-resume-checker-link'))return;const main=document.querySelector('main');if(!main)return;const a=document.createElement('a');a.id='free-resume-checker-link';a.href='https://rolebasedtraining.in/resume-checker.html?source=jobjila';a.textContent='Free Resume & ATS Readiness Checker →';a.style.cssText='display:block;margin:12px auto;padding:12px 16px;max-width:960px;background:#eaf2ff;color:#164b9c;border:1px solid #c5d9f5;border-radius:10px;font-weight:700;text-decoration:none';main.prepend(a)}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',resumeLink);else resumeLink()})();

;(()=>{function dailyChallengeLink(){if(document.getElementById('daily-challenge-link'))return;const main=document.querySelector('main');if(!main)return;const a=document.createElement('a');a.id='daily-challenge-link';a.href='https://rolebasedtraining.in/daily-challenge.html';a.textContent='Daily IT Interview Challenge — Play Free →';a.style.cssText='display:block;margin:12px auto;padding:12px 16px;max-width:960px;background:#eaf2ff;color:#164b9c;border:1px solid #c5d9f5;border-radius:10px;font-weight:700;text-decoration:none';main.prepend(a)}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',dailyChallengeLink);else dailyChallengeLink()})();

;(()=>{function careerRoadmapLink(){if(document.getElementById('career-roadmap-link'))return;const main=document.querySelector('main');if(!main)return;const a=document.createElement('a');a.id='career-roadmap-link';a.href='https://rolebasedtraining.in/career-roadmap.html';a.textContent='Free Career Growth Roadmap →';a.style.cssText='display:block;margin:12px auto;padding:12px 16px;max-width:960px;background:#eaf2ff;color:#164b9c;border:1px solid #c5d9f5;border-radius:10px;font-weight:700;text-decoration:none';main.prepend(a)}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',careerRoadmapLink);else careerRoadmapLink()})();

;document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a');if(!a||typeof window.gtag!=='function')return;var u;try{u=new URL(a.href,location.href)}catch{return}var name='';if(u.hostname==='rolebasedtraining.in')name='training_site_click';else if(u.origin===location.origin&&/^\/job\//.test(u.pathname))name='job_detail_click';else if(/^mailto:|^tel:/.test(a.href)||a.matches('[data-apply]')||/^apply\b/i.test(a.textContent.trim()))name='job_apply_click';if(name)window.gtag('event',name,{site_name:'jobjila',page_path:location.pathname});});

/* Video cards load the YouTube player only after a click */
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.yt-lite');
  if (!b) return;
  var f = document.createElement('iframe');
  f.className = 'yt-frame';
  f.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.yt + '?autoplay=1&rel=0&start=' + (b.dataset.start || 0);
  f.title = (b.getAttribute('aria-label') || 'Video').replace('Play the video: ', '');
  f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  f.allowFullscreen = true;
  b.replaceWith(f);
});
