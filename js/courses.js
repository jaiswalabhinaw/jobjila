/* The course list of RoleBasedTraining.in. Reads only the public list, so hidden courses never show. */
(function () {
  var box = document.getElementById('rbtCourses');
  if (!box) return;
  var SITE = 'https://rolebasedtraining.in', PRESALES = 'presales-final';
  var URL_ = 'https://firestore.googleapis.com/v1/projects/rolebasedtraining-7a27e/databases/(default)/documents/lmsCatalog?pageSize=50' +
    ['title', 'line', 'level', 'lessonCount', 'cover', 'public'].map(function (f) { return '&mask.fieldPaths=' + f; }).join('');
  var COLOURS = ['#09243b,#14507a', '#065f46,#0d9488', '#5b21b6,#8b5cf6', '#9a3412,#c2570c'];
  function val(f, k) { var v = f && f[k]; return v ? (v.stringValue != null ? v.stringValue : v.integerValue) || '' : ''; }
  function el(tag, text, cls) { var n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; }
  fetch(URL_).then(function (r) { if (!r.ok) throw Error(r.status); return r.json(); }).then(function (d) {
    var list = (d.documents || []).map(function (x) {
      var id = x.name.split('/').pop(), f = x.fields;
      return { id: id, open: !!(f && f.public && f.public.booleanValue === true), title: val(f, 'title') || id, line: val(f, 'line'), level: val(f, 'level'), lessons: +val(f, 'lessonCount') || 0, cover: +val(f, 'cover') || 0 };
    }).filter(function (c) { return c.open || c.id === PRESALES; });
    list.sort(function (a, b) { return (b.id === PRESALES) - (a.id === PRESALES); });
    if (!list.length) return;
    box.replaceChildren.apply(box, list.map(function (c) {
      var url = SITE + (c.id === PRESALES ? '/course/' : '/lms/#/c/' + encodeURIComponent(c.id));
      var cell = el('div', '', 'rbt-cell'), a = el('a', '', 'rbt-course'), top = el('strong', c.title), s = el('a', '↗ Share on WhatsApp', 'rbt-share');
      a.href = url; top.style.background = 'linear-gradient(135deg,' + (COLOURS[c.cover] || COLOURS[0]) + ')';
      a.append(top, el('span', c.line), el('small', [c.lessons ? c.lessons + (c.lessons === 1 ? ' lesson' : ' lessons') : '', c.level].filter(Boolean).join(' · ')), el('b', 'See the course →'));
      s.href = 'https://wa.me/?text=' + encodeURIComponent('*' + c.title + '*\n' + (c.line ? c.line + '\n' : '') + '\n' + url);
      s.target = '_blank'; s.rel = 'noopener'; s.setAttribute('aria-label', 'Share ' + c.title + ' on WhatsApp');
      var buy = el('a', 'Buy on WhatsApp', 'rbt-buy'), acts = el('div', '', 'rbt-acts');
      buy.href = 'https://wa.me/918756680477?text=' + encodeURIComponent('Hi Jobjila, I want to join the ' + c.title + ' course.'); buy.target = '_blank'; buy.rel = 'noopener';
      s.textContent = '↗ Share'; acts.append(buy, s); cell.append(a, acts); return cell;
    }));
  }).catch(function () {});
})();
