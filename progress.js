/* تقدم الطالب — صفحة للقراءة بس، بتقرا من نفس بيانات الحساب اللي بتتسجل في الحصص والامتحانات */
(function () {
  var page = document.getElementById('progressPage');
  if (!page) return;

  var GRADE_LABEL = { three: 'الثالث الثانوي', two: 'الثاني الثانوي' };
  var IC = {
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 4-6"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5z"/><path d="M8 7h8M8 11h6"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l2 2 4-4"/><path d="M20 12a8 8 0 1 1-4-6.9"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function gradeOf(x) { return x && x.grade === 'two' ? 'two' : 'three'; }
  function gradePage(g) { return g === 'two' ? 'secondary-two.html' : 'secondary-three.html'; }
  function loadJSON(path) {
    return fetch(path + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('missing ' + path);
      return r.json();
    });
  }
  function partsCount(l) {
    var n = parseInt(l && l.parts, 10);
    if (n > 0) return n;
    var vs = l && l.videos;
    if (Object.prototype.toString.call(vs) === '[object Array]' && vs.length) return vs.length;
    return (l && l.video) ? 1 : 0;
  }
  function pctOf(r) {
    var t = +r.total || 0;
    return t > 0 ? Math.round(((+r.correct || 0) / t) * 100) : 0;
  }
  function when(ts) {
    try {
      var d = ts && ts.toDate ? ts.toDate() : (ts instanceof Date ? ts : new Date(ts));
      if (!d || isNaN(d.getTime())) return '';
      return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short' }).format(d);
    } catch (e) { return ''; }
  }

  function card(html) {
    return '<div class="block"><div class="prog-empty">' + html + '</div></div>';
  }

  function teacherView() {
    page.innerHTML = '<div class="crumbs"><a href="index.html">الرئيسية</a><span>/</span><span style="opacity:1;color:var(--muted)">تقدمي</span></div>' +
      '<div class="lec-head"><div><h1>تقدمي</h1><p class="lead">الصفحة دي للطلبة.</p></div></div>' +
      card('<span class="pe-ico">' + IC.chart + '</span><h3>إنت داخل بحساب المستر</h3>' +
        '<p>تقدم كل طالب بيتابَع من لوحة التحكم. الصفحة دي بتورّي الطالب مشاهداته ودرجاته هو.</p>' +
        '<p style="margin-top:14px"><a class="chip solid" href="admin.html">افتح لوحة التحكم</a></p>');
  }

  function emptyView(name) {
    page.innerHTML = '<div class="crumbs"><a href="index.html">الرئيسية</a><span>/</span><span style="opacity:1;color:var(--muted)">تقدمي</span></div>' +
      '<div class="lec-head"><div><h1>تقدمي</h1>' +
      (name ? '<p class="lead">أهلاً <b>' + esc(name) + '</b>. هنا هتلاقي كل اللي عملته على المنصة.</p>' : '') +
      '</div></div>' +
      card('<span class="pe-ico">' + IC.book + '</span><h3>لسه مبدأتش</h3>' +
        '<p>أول ما تفتح محاضرة وتتفرج على جزء، وأول ما تحل امتحان، هتلاقي هنا كل حاجة: الأجزاء اللي خلصتها، ومشاهداتك، ودرجاتك.</p>' +
        '<p style="margin-top:14px"><a class="chip solid" href="secondary-three.html">الثالث الثانوي</a> ' +
        '<a class="chip" href="secondary-two.html">الثاني الثانوي</a></p>');
  }

  function render() {
    if (window.AH && AH.isAdmin && AH.isAdmin()) { teacherView(); return; }
    var uid = (window.AH && AH.uid) ? AH.uid() : '';
    if (!uid || !window.AH || !AH.db) {
      page.innerHTML = card('<span class="pe-ico">' + IC.chart + '</span><h3>مش قادر أفتح تقدمك</h3><p>اعمل تحديث للصفحة وجرّب تاني.</p>');
      return;
    }
    var base = AH.db.collection('users').doc(uid);
    function col(name) {
      return base.collection(name).get().then(function (qs) {
        var a = []; qs.forEach(function (d) { var v = d.data() || {}; a.push(v); }); return a;
      }).catch(function () { return []; });
    }
    Promise.all([loadJSON('lectures.json'), loadJSON('exams.json'), col('views'), col('results'), col('unlocks')])
      .then(function (r) {
        paint(r[0].lectures || [], r[1].exams || [], r[2], r[3], r[4]);
      })
      .catch(function () {
        page.innerHTML = card('<span class="pe-ico">' + IC.chart + '</span><h3>مش قادر أحمّل بياناتك</h3><p>اتأكد من النت واعمل تحديث للصفحة.</p>');
      });
  }

  function paint(lectures, exams, views, results, unlocks) {
    var name = '';
    try { name = (AH.profile && AH.profile() && AH.profile().name) || ''; } catch (e) { name = ''; }

    var un = {};
    unlocks.forEach(function (u) { un[String(u.lectureId || '')] = u; });

    /* مشاهدات كل محاضرة: {lectureId: {round: {part: count}}} */
    var vmap = {};
    views.forEach(function (v) {
      var id = String(v.lectureId || '');
      var rd = +v.round > 1 ? +v.round : 1;
      if (!vmap[id]) vmap[id] = {};
      if (!vmap[id][rd]) vmap[id][rd] = {};
      vmap[id][rd][+v.part || 0] = +v.count || 0;
    });
    function viewsOf(l) {
      var id = String(l.id || '');
      var rd = un[id] ? (+un[id].round > 1 ? +un[id].round : 1) : 1;
      var m = (vmap[id] && vmap[id][rd]) || {};
      var total = 0, parts = 0;
      Object.keys(m).forEach(function (k) { if (m[k] > 0) { total += m[k]; parts++; } });
      return { round: rd, total: total, parts: parts, map: m };
    }

    /* الامتحانات المرتبطة بكل محاضرة */
    var exByLec = {};
    exams.forEach(function (x) {
      if (!x || !x.lecture) return;
      var id = String(x.lecture);
      (exByLec[id] = exByLec[id] || []).push(x);
    });
    function bestFor(examId) {
      var best = -1, tries = 0;
      results.forEach(function (r) {
        if (String(r.examId) !== String(examId)) return;
        tries++;
        var p = pctOf(r);
        if (p > best) best = p;
      });
      return { best: best, tries: tries };
    }
    function passOf(x) {
      var p = parseInt(x && x.pass, 10);
      return isNaN(p) ? 50 : Math.max(0, Math.min(100, p));
    }

    var openedLectures = 0, taken = 0, sum = 0;
    lectures.forEach(function (l) { if (viewsOf(l).total > 0) openedLectures++; });
    results.forEach(function (r) { taken++; sum += pctOf(r); });
    var avg = taken ? Math.round(sum / taken) : null;

    /* المحاضرات اللي ليها نشاط */
    var active = lectures.filter(function (l) {
      if (viewsOf(l).total > 0) return true;
      var ex = exByLec[String(l.id || '')] || [];
      return ex.some(function (x) { return bestFor(x.id).tries > 0; });
    });

    if (!active.length) { emptyView(name); return; }

    var rowsByGrade = { three: [], two: [] };
    active.forEach(function (l) { rowsByGrade[gradeOf(l)].push(l); });

    var head = '<div class="crumbs"><a href="index.html">الرئيسية</a><span>/</span><span style="opacity:1;color:var(--muted)">تقدمي</span></div>' +
      '<div class="lec-head"><span class="num big">' + IC.chart + '</span><div><h1>تقدمي</h1>' +
      '<p class="lead">' + (name ? esc(name.split(' ')[0]) + '، ' : '') + 'كل اللي عملته على المنصة في مكان واحد.</p></div></div>' +
      '<div class="prog-stats">' +
      '<div class="pstat"><b>' + openedLectures + '</b><span>محاضرات بدأتها</span></div>' +
      '<div class="pstat"><b>' + taken + '</b><span>امتحانات حليتها</span></div>' +
      '<div class="pstat"><b>' + (avg == null ? '—' : avg + '%') + '</b><span>متوسط درجاتك</span></div>' +
      '</div>';

    var body = ['three', 'two'].map(function (g) {
      var list = rowsByGrade[g];
      if (!list.length) return '';
      return '<section class="block"><div class="bhead"><span class="bico">' + IC.book + '</span>' +
        '<div><h2>' + GRADE_LABEL[g] + '</h2><span class="en">Lectures</span></div></div>' +
        '<div class="prog-list">' + list.map(function (l) { return rowHTML(l); }).join('') + '</div></section>';
    }).join('');

    page.innerHTML = head + '<div class="blocks">' + body + '</div>';

    function rowHTML(l) {
      var v = viewsOf(l);
      var nParts = partsCount(l);
      var capped = nParts * (window.AH && AH.maxViews ? AH.maxViews : 3);
      var id = String(l.id || '');
      var locked = (String(l.access || '') === 'code') && !un[id];
      var state = locked
        ? '<span class="tag lock">' + IC.lock + ' مقفولة بالكود</span>'
        : (String(l.access || '') === 'code' ? '<span class="tag ok">' + IC.check + ' مفتوحة بالكود</span>' : '<span class="tag">مفتوحة</span>');

      var meta = [];
      if (nParts) {
        meta.push(nParts + (nParts === 1 ? ' جزء' : ' أجزاء'));
        meta.push('اتفرجت على ' + v.parts + ' من ' + nParts);
        meta.push('<bdi>' + v.total + '</bdi> من <bdi>' + capped + '</bdi> مشاهدة');
      } else {
        meta.push('لسه مفيش أجزاء على المحاضرة دي');
      }

      var exs = exByLec[id] || [];
      var examHTML;
      if (!exs.length) {
        examHTML = '<div class="pex none">مفيش امتحان على المحاضرة دي.</div>';
      } else {
        var x = exs[0];
        var need = passOf(x);
        var b = bestFor(x.id);
        if (!b.tries) {
          examHTML = '<div class="pex none"><b>امتحان المحاضرة:</b> لسه محلوش · النجاح من <bdi>' + need + '%</bdi></div>';
        } else if (b.best >= need) {
          examHTML = '<div class="pex ok"><b>امتحان المحاضرة:</b> ' + IC.check + ' عدّيت · أفضل درجة <bdi>' + b.best + '%</bdi> (النجاح <bdi>' + need + '%</bdi>)' +
            (b.tries > 1 ? ' · <bdi>' + b.tries + '</bdi> محاولات' : '') + '</div>';
        } else {
          examHTML = '<div class="pex no"><b>امتحان المحاضرة:</b> لسه · أفضل درجة <bdi>' + b.best + '%</bdi> والنجاح من <bdi>' + need + '%</bdi>' +
            (b.tries > 1 ? ' · <bdi>' + b.tries + '</bdi> محاولات' : '') + '</div>';
        }
      }

      return '<div class="prog-row' + (locked ? ' is-locked' : '') + '">' +
        '<div class="prog-top"><a class="prog-t" href="lecture.html?id=' + encodeURIComponent(id) + '">' + esc(l.title || 'محاضرة') + '</a>' + state + '</div>' +
        '<div class="prog-meta"><span class="pe">' + IC.eye + '</span>' + meta.join(' · ') + '</div>' +
        examHTML +
        '</div>';
    }
  }

  if (window.AH && AH.gate) {
    AH.gate(page, { onApproved: render });
  } else {
    page.innerHTML = card('<span class="pe-ico">' + IC.chart + '</span><h3>مش قادر أفتح تقدمك</h3><p>اعمل تحديث للصفحة وجرّب تاني.</p>');
  }
})();
