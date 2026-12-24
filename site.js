/* Eng. Adel Hossam — site runtime */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pdf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6"/><path d="M9 11h2"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    dl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 11 5 5 5-5"/><path d="M5 21h14"/></svg>',
    inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h5l2 3h4l2-3h5"/><path d="M5 5h14l2 7v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5z"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1z"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><path d="m9 13 2 2 4-4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="8" r="4.5"/><path d="m11.5 11.5 8 8"/><path d="m16.5 16.5 2-2"/><path d="m19 19 2-2"/></svg>'
  };
  function loadJSON(path) {
    return fetch(path + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('missing ' + path);
      return r.json();
    });
  }
  function fmtDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    try {
      return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return iso; }
  }
  function safeUrl(u) {
    u = String(u || '').trim();
    if (/^https?:\/\//i.test(u)) return u;
    if (/^(mailto:|tel:)/i.test(u)) return u;
    return '';
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  var GRADE_LABEL = { three: 'الثالث الثانوي', two: 'الثاني الثانوي' };
  function gradeOf(x) { return x && x.grade === 'two' ? 'two' : 'three'; }
  /* وضع الحصة: مفتوحة للكل ولا محتاجة كود من المستر */
  function accessOf(l) { return (l && String(l.access) === 'code') ? 'code' : 'open'; }
  function gradePage(g) { return g === 'two' ? 'secondary-two.html' : 'secondary-three.html'; }

  function videoInfo(url) {
    var u = safeUrl(url);
    if (!u) return null;
    var m = u.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (m) return { kind: 'youtube', id: m[1], url: u, label: 'YouTube' };
    m = u.match(/drive\.google\.com\/(?:file\/d\/|open\?id=)([A-Za-z0-9_-]{10,})/);
    if (m) return { kind: 'drive', id: m[1], url: u, label: 'Google Drive' };
    m = u.match(/vimeo\.com\/(\d+)/);
    if (m) return { kind: 'vimeo', id: m[1], url: u, label: 'Vimeo' };
    return { kind: 'link', url: u, label: 'رابط الحصة' };
  }

  /* A lecture can hold several video parts. Older lectures have a single `video`. */
  function partsOf(l) {
    var out = [], vs = l && l.videos;
    if (Object.prototype.toString.call(vs) === '[object Array]') {
      vs.forEach(function (p) {
        var url = safeUrl(typeof p === 'string' ? p : (p && p.url));
        if (url) out.push({ title: String((p && p.title) || '').trim(), url: url });
      });
    }
    if (!out.length) {
      var one = safeUrl(l && l.video);
      if (one) out.push({ title: '', url: one });
    }
    return out;
  }

  /* A lecture can hold several PDFs. Older lectures have a single `pdf`. */
  function isPdfPath(p) { return /^[\w./-]+\.pdf$/i.test(String(p || '')); }
  function pdfOf(l) {
    var out = [], seen = {};
    function push(name, path) {
      path = String(path || '').trim();
      if (!isPdfPath(path) || seen[path]) return;
      seen[path] = 1;
      out.push({ name: String(name || '').trim(), path: path });
    }
    var list = l && l.pdfs;
    if (Object.prototype.toString.call(list) === '[object Array]') {
      list.forEach(function (f) {
        if (typeof f === 'string') push('', f);
        else if (f) push(f.name, f.path || f.url || f.file);
      });
    }
    push('', l && l.pdf);
    return out;
  }
  function pdfName(f, n, total) {
    return (f && f.name) || (total > 1 ? 'ملف ' + (n + 1) : 'ملف المحاضرة');
  }
  function fileLabel(path) {
    return String(path || '').split('/').pop();
  }

  /* ---- site settings ---- */
  function applySite() {
    loadJSON('site.json').then(function (s) {
      window.__siteSettings = s;
      $$('[data-site]').forEach(function (el) {
        var v = s[el.getAttribute('data-site')];
        if (v) el.textContent = v;
      });
      /* آخر سطر في النبذة بينوّر مع النزول (hero-glow.js) */
      if (window.AHGlow && typeof window.AHGlow.enhance === 'function') {
        try { window.AHGlow.enhance(); } catch (e) {}
      }
      $$('[data-photo]').forEach(function (wrap) {
        var img = $('img', wrap);
        if (!img) return;
        img.alt = (s.name_ar || '') + ' — ' + (s.title_ar || '');
        img.addEventListener('error', function () { wrap.classList.add('is-empty'); });
        img.addEventListener('load', function () { wrap.classList.remove('is-empty'); });
        if (s.photo) { img.src = s.photo; } else { wrap.classList.add('is-empty'); }
      });
      $$('[data-wa]').forEach(function (a) {
        if (s.whatsapp) {
          a.href = 'https://wa.me/' + String(s.whatsapp).replace(/[^\d]/g, '') +
            '?text=' + encodeURIComponent('السلام عليكم يا هندسة، جاي من الموقع');
          a.target = '_blank'; a.rel = 'noopener';
        }
      });
      $$('[data-mail]').forEach(function (a) {
        if (s.email) a.href = 'mailto:' + s.email; else a.style.display = 'none';
      });
      $$('[data-exam-count]').forEach(function (el) {
        loadJSON('exams.json').then(function (d) {
          var g = el.getAttribute('data-exam-count');
          var n = (d.exams || []).filter(function (x) { return !g || g === 'all' || gradeOf(x) === g; }).length;
          el.textContent = n === 0 ? 'لا يوجد بعد' : (n === 1 ? 'امتحان واحد' : n + ' امتحانات');
        }).catch(function () { el.textContent = ''; });
      });
      $$('[data-count]').forEach(function (el) {
        loadJSON('lectures.json').then(function (d) {
          var g = el.getAttribute('data-count');
          var n = (d.lectures || []).filter(function (x) { return !g || g === 'all' || gradeOf(x) === g; }).length;
          el.textContent = n === 0 ? 'لا يوجد بعد'
            : n === 1 ? 'محاضرة واحدة'
            : n === 2 ? 'محاضرتين'
            : (n <= 10 ? n + ' محاضرات' : n + ' محاضرة');
        }).catch(function () { el.textContent = ''; });
      });
      if (s.name_ar) document.title = document.title.replace('|', '|');
    }).catch(function () { /* static defaults stay */ });
  }

  /* ---- lecture list (one grade per page) ---- */
  function renderLectureList() {
    var box = $('#lecList');
    if (!box) return;
    var grade = document.body.getAttribute('data-grade') || 'three';
    var search = $('#lecSearch');
    var items = [];
    var unlocks = {};
    function card(l, i) {
      var parts = partsOf(l), pdfs = pdfOf(l), hasPdf = pdfs.length > 0;
      var nParts = partCount(l);
      var coded = accessOf(l) === 'code';
      var openNow = coded && unlocks[String(l.id || '')];
      var accessTag = !coded ? ''
        : (openNow ? '<span class="tag ok">' + ICON.check + ' مفتوحة ليك</span>'
                   : '<span class="tag lock">' + ICON.lock + ' بالكود</span>');
      return '<a class="lec-card" href="lecture.html?id=' + encodeURIComponent(l.id || 'lec-' + (i + 1)) + '">' +
        '<span class="num">' + pad(i + 1) + '<small>LEC</small></span>' +
        '<span class="body"><h3>' + esc(l.title || ('Lec.' + (i + 1))) + '</h3>' +
        (l.desc ? '<p>' + esc(l.desc) + '</p>' : '') +
        '<span class="meta">' + (l.date ? '<span>' + esc(fmtDate(l.date)) + '</span>' : '') +
        accessTag +
        (nParts ? '<span class="tag">' + ICON.play + ' ' + (nParts > 1 ? (nParts === 2 ? 'جزءان' : nParts + ' أجزاء') : 'حصة') + '</span>' : '') +
        (hasPdf ? '<span class="tag">' + ICON.pdf + (pdfs.length > 1 ? ' <bdi>' + pdfs.length + '</bdi> PDF' : ' PDF') + '</span>' : '') + '</span></span>' +
        '<span class="chev">' + ICON.chev + '</span></a>';
    }
    function paint() {
      var q = (search && search.value || '').trim().toLowerCase();
      var list = items.filter(function (l) {
        return !q || ((l.title || '') + ' ' + (l.desc || '')).toLowerCase().indexOf(q) > -1;
      });
      if (!items.length) {
        box.innerHTML = '<div class="empty"><div class="ico">' + ICON.inbox + '</div>' +
          '<h3>مفيش محاضرات لسه</h3><p>أول ما تنزل أول محاضرة هتلاقيها هنا على طول.</p></div>';
        return;
      }
      if (!list.length) {
        box.innerHTML = '<div class="empty"><div class="ico">' + ICON.inbox + '</div><h3>مفيش نتيجة</h3><p>جرّب كلمة تانية.</p></div>';
        return;
      }
      box.innerHTML = list.map(function (l) { return card(l, items.indexOf(l)); }).join('');
    }
    loadJSON('lectures.json').then(function (d) {
      items = (d.lectures || []).filter(function (l) { return gradeOf(l) === grade; });
      var coded = items.some(function (l) { return accessOf(l) === 'code'; });
      var useAccounts = !!(window.AH && AH.enabled && AH.enabled());
      if (!coded || !useAccounts) { paint(); return; }
      AH.getUnlocks().then(function (m) { unlocks = m || {}; paint(); })
        .catch(function () { paint(); });
    }).catch(function () {
      box.innerHTML = '<div class="empty"><h3>مش قادر أحمّل قائمة المحاضرات</h3><p>افتح الصفحة من لينك الموقع، مش من ملف على الجهاز.</p></div>';
    });
    if (search) search.addEventListener('input', paint);
  }

  /* ---- single lecture page ---- */
  function partCount(l) {
    var n = parseInt(l && l.parts, 10);
    if (n > 0) return n;
    return partsOf(l).length;
  }

  function renderLecture() {
    var page = $('#lecturePage');
    if (!page) return;
    if (window.AH && AH.gate) {
      AH.gate(page, { onApproved: function () { renderLectureNow(page); } });
    } else {
      renderLectureNow(page);
    }
  }

  function renderLectureNow(page) {
    var id = new URLSearchParams(location.search).get('id');
    var useAccounts = !!(window.AH && AH.Lecture && AH.enabled && AH.enabled());
    var isAdmin = !!(window.AH && AH.isAdmin && AH.isAdmin());
    loadJSON('lectures.json').then(function (d) {
      var all = d.lectures || [];
      var i = -1;
      for (var k = 0; k < all.length; k++) { if (String(all[k].id) === String(id)) { i = k; break; } }
      if (i < 0 && all.length === 1) i = 0;
      if (i < 0) {
        page.innerHTML = '<div class="empty"><div class="ico">' + ICON.inbox + '</div>' +
          '<h3>المحاضرة دي مش موجودة</h3><p>يمكن اتمسحت أو اللينك قديم.</p>' +
          '<p style="margin-top:14px"><a class="chip solid" href="index.html">رجوع للرئيسية</a></p></div>';
        return;
      }
      var l = all[i];
      /* حصة بالأكواد: مش هتفتح غير لما الطالب يدخل كود صح */
      var needCode = useAccounts && !isAdmin && accessOf(l) === 'code';
      var round = 1;
      var openP;
      if (!useAccounts) {
        openP = Promise.resolve(true);
      } else {
        openP = AH.getUnlock(l.id).then(function (un) {
          round = un ? (+un.round || 1) : 1;
          if (un || !needCode) return true;
          renderCodeGate(page, all, l);
          return false;
        });
      }
      return openP.then(function (open) {
        if (!open) return;
        return lessonGate(l, isAdmin, useAccounts).then(function (ok) {
          if (!ok) return;
          return renderLecturePage(page, all, l, i, useAccounts, isAdmin, round);
        });
      });
    }).catch(function () {
      page.innerHTML = '<div class="empty"><h3>\u0645\u0634 \u0642\u0627\u062f\u0631 \u0623\u062d\u0645\u0651\u0644 \u0627\u0644\u0645\u062d\u0627\u0636\u0631\u0629</h3><p>\u062c\u0631\u0651\u0628 \u062a\u062d\u062f\u064a\u062b \u0627\u0644\u0635\u0641\u062d\u0629.</p></div>';
    });
  }

  /* ------------------------------------------------------- حصة بالأكواد */
  function codeMsg(e) {
    var r = e && e.reason;
    if (r === 'wrong') return 'الكود ده مش موجود. راجع الكود مع المستر.';
    if (r === 'used') return 'الكود ده اتستخدم قبل كده على حساب تاني. كلّم المستر يطلعلك واحد جديد.';
    if (r === 'revoked') return 'الكود ده ملغي. كلّم المستر.';
    if (r === 'other') return 'الكود ده لحصة تانية، مش الحصة دي.';
    if (r === 'short') return 'الكود ناقص. اكتبه كامل زي ما المستر بعته.';
    if (r === 'signedout') return 'سجّل دخول الأول.';
    if (r === 'denied') return 'مش قادر أفتح الحصة. اتأكد إن حسابك متوافق عليه من المستر.';
    if (r === 'offline') return 'النت واقع. جرّب تاني.';
    return 'حصلت مشكلة، جرّب تاني.';
  }

  function renderCodeGate(page, all, l) {
    var lg = gradeOf(l);
    var items = all.filter(function (x) { return gradeOf(x) === lg; });
    var idx = items.indexOf(l);
    document.title = (l.title || 'محاضرة') + ' | م. عادل حسام';
    page.innerHTML =
      '<div class="crumbs"><a href="index.html">الرئيسية</a><span>/</span>' +
      '<a href="' + gradePage(lg) + '">' + GRADE_LABEL[lg] + '</a><span>/</span>' +
      '<span style="opacity:1;color:var(--muted)">' + esc(l.title || 'محاضرة') + '</span></div>' +
      '<div class="lec-head"><span class="num big">' + pad(idx + 1) + '<small>LEC</small></span>' +
      '<div><h1>' + esc(l.title || ('Lec.' + (idx + 1))) + '</h1>' +
      (l.desc ? '<p class="lead">' + esc(l.desc) + '</p>' : '') +
      (l.date ? '<div class="meta"><span>' + esc(fmtDate(l.date)) + '</span></div>' : '') +
      '</div></div>' +
      '<div class="gate-card code-gate">' +
      '<div class="gate-ico">' + ICON.lock + '</div>' +
      '<h2>الحصة دي بالكود</h2>' +
      '<p class="gate-sub">الحصة دي مش مفتوحة للكل. كلّم المستر وهو هيديك كود، واكتبه هنا وتفتح على طول.</p>' +
      '<form class="gate-form" data-code-form novalidate>' +
      '<label for="codeInput">الكود</label>' +
      '<input id="codeInput" class="code-input" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-2345">' +
      '<div class="gate-err" data-code-err hidden></div>' +
      '<button class="btn btn-gold" type="submit" data-code-go>افتح الحصة</button>' +
      '</form>' +
      '<p class="gate-note">الكود لطالب واحد، وبيشتغل مرة واحدة بس.</p>' +
      '<div class="gate-actions"><a class="btn btn-ghost" href="#" data-code-wa>' + ICON.key + ' اطلب كود من المستر</a></div>' +
      '</div>';

    var wa = page.querySelector('[data-code-wa]');
    if (wa) {
      var num = '201283858059';
      try { if (window.__siteSettings && window.__siteSettings.whatsapp) num = String(window.__siteSettings.whatsapp).replace(/[^\d]/g, ''); } catch (e) {}
      wa.href = 'https://wa.me/' + num + '?text=' +
        encodeURIComponent('السلام عليكم يا هندسة، عايز كود حصة «' + (l.title || '') + '»');
      wa.target = '_blank'; wa.rel = 'noopener';
    }

    var form = page.querySelector('[data-code-form]');
    var input = page.querySelector('#codeInput');
    var err = page.querySelector('[data-code-err]');
    var btn = page.querySelector('[data-code-go]');
    if (!form || !input) return;
    input.addEventListener('input', function () {
      var v = String(input.value || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
      if (v !== input.value) input.value = v;
    });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      err.hidden = true;
      var val = input.value.trim();
      if (val.replace(/[^A-Za-z0-9]/g, '').length < 6) {
        err.textContent = 'اكتب الكود كامل.';
        err.hidden = false;
        input.focus();
        return;
      }
      btn.disabled = true; btn.textContent = 'بنتأكد…';
      AH.redeemCode(val, l).then(function () {
        btn.textContent = 'اتفتحت ✓';
        setTimeout(function () { renderLectureNow(page); }, 450);
      }).catch(function (e) {
        btn.disabled = false; btn.textContent = 'افتح الحصة';
        err.textContent = codeMsg(e);
        err.hidden = false;
        input.focus(); input.select();
      });
    });
  }

  /* امتحان الحصة بيقفل الحصة: مفيش فيديو ولا أجزاء غير لما الطالب يعدّي */
  function lessonGate(l, isAdmin, useAccounts) {
    if (!useAccounts || isAdmin) return Promise.resolve(true);
    return loadJSON('exams.json').then(function (d) {
      var mine = (d.exams || []).filter(function (x) {
        if (!x || String(x.lecture || '') !== String(l.id || '')) return false;
        if (+x.qCount > 0) return true;
        return (x.questions || []).some(function (q) { return q && String(q.q || '').trim(); });
      });
      if (!mine.length) return true;
      var ex = mine[0];
      return AH.getResults().then(function (res) {
        if (AH.bestPct(res, ex.id) >= AH.passMark(ex)) return true;
        var back = 'lecture.html?id=' + encodeURIComponent(l.id);
        location.replace('exam.html?id=' + encodeURIComponent(ex.id) + '&lec=1&back=' + encodeURIComponent(back));
        return false;
      });
    }).catch(function () { return true; });
  }

  function renderLecturePage(page, all, l, i, useAccounts, isAdmin, round) {
    var lg = gradeOf(l);
    round = +round > 1 ? +round : 1;
      var mediaP = (window.AH && AH.getLectureMedia)
        ? AH.getLectureMedia(l.id).catch(function () { return null; })
        : Promise.resolve(null);
      var viewsP = useAccounts
        ? AH.getViews(l.id, round).catch(function () { return {}; })
        : Promise.resolve({});

      return Promise.all([mediaP, viewsP]).then(function (r) {
        var media = r[0], views = r[1] || {};
        var src = (media && ((media.videos && media.videos.length) || media.video)) ? media : l;
        var parts = partsOf(src);
        var items = all.filter(function (x) { return gradeOf(x) === lg; });
        i = items.indexOf(l);
        var pdfs = pdfOf(l);
        document.title = (l.title || 'محاضرة') + ' | م. عادل حسام';

        var session = '';
        if (useAccounts) {
          session = AH.Lecture.html(l, parts, views, { admin: isAdmin, round: round });
        } else if (parts.length) {
          session = parts.map(function (pt, pi) {
            var pv = videoInfo(pt.url), inner = '';
            if (pv.kind === 'youtube') {
              inner = '<button class="video-card" type="button" data-embed="https://www.youtube-nocookie.com/embed/' + esc(pv.id) + '?autoplay=1&rel=0">' +
                '<span class="poster" style="background-image:url(https://i.ytimg.com/vi/' + esc(pv.id) + '/hqdefault.jpg)"></span>' +
                '<span class="playbig">' + ICON.play + '</span>' +
                '<span class="vlabel">' + esc(pv.label) + ' · اضغط للتشغيل</span></button>';
            } else if (pv.kind === 'drive') {
              inner = '<a class="video-card linkcard" href="' + esc(pv.url) + '" target="_blank" rel="noopener">' +
                '<span class="playbig">' + ICON.play + '</span><span class="vlabel">افتح الجزء ده على Google Drive</span></a>';
            } else {
              inner = '<a class="video-card linkcard" href="' + esc(pv.url) + '" target="_blank" rel="noopener">' +
                '<span class="playbig">' + ICON.play + '</span><span class="vlabel">افتح الجزء ده</span></a>';
            }
            var head = '';
            if (parts.length > 1 || pt.title) {
              head = '<div class="part-t"><span class="pn">' + pad(pi + 1) + '</span><span>' + esc(pt.title || ('الجزء ' + (pi + 1))) + '</span></div>';
            }
            return '<div class="part">' + head + inner + '</div>';
          }).join('');
        } else {
          session = '<div class="empty small"><h3>لسه مفيش لينك للحصة</h3><p>هيتحط هنا أول ما ينزل.</p></div>';
        }

        var pdf = '';
        if (pdfs.length) {
          pdf = '<div class="pdf-rows">' + pdfs.map(function (f, fi) {
            var nm = pdfName(f, fi, pdfs.length);
            return '<div class="pdf-row">' +
              '<span class="pdf-ico">' + ICON.pdf + '</span>' +
              '<span class="pdf-nm"><b>' + esc(nm) + '</b><small>' + esc(fileLabel(f.path)) + '</small></span>' +
              '<span class="pdf-acts">' +
                (window.innerWidth >= 900
                  ? '<button class="chip pdf-here" type="button" data-src="' + esc(f.path) + '">' + ICON.eye + ' اعرض هنا</button>'
                  : '') +
                '<a class="chip solid" href="' + esc(f.path) + '" target="_blank" rel="noopener">' + ICON.eye + ' افتح</a>' +
                '<a class="chip" href="' + esc(f.path) + '" download>' + ICON.dl + ' تحميل</a>' +
              '</span></div>';
          }).join('') + '</div>';
        } else {
          pdf = '<div class="empty small"><h3>لسه مفيش ملف PDF</h3><p>هيترفع هنا مع المحاضرة.</p></div>';
        }

        loadJSON('exams.json').then(function (e) {
          var mine = (e.exams || []).filter(function (x) { return x && String(x.lecture || '') === String(l.id || ''); });
          if (!mine.length) return;
          var host = $('#lectureExams');
          if (!host) return;
          host.innerHTML = '<section class="block"><div class="bhead"><span class="bico">' + ICON.exam + '</span>' +
            '<div><h2>امتحان المحاضرة</h2><span class="en">Quiz</span></div></div>' +
            '<div class="exam-chips">' + mine.map(function (x) {
              var n = +x.qCount || (x.questions || []).length;
              return '<a class="chip solid" href="exam.html?id=' + encodeURIComponent(x.id) + '">' +
                ICON.exam + ' <bdi>' + esc(x.title || 'امتحان') + '</bdi> · ' + n + ' أسئلة</a>';
            }).join('') + '</div></section>';
        }).catch(function () {});

        var prev = i > 0 ? items[i - 1] : null, next = i < items.length - 1 ? items[i + 1] : null;
        var nav = '<div class="lec-nav">' +
          (prev ? '<a class="chip" href="lecture.html?id=' + encodeURIComponent(prev.id) + '">' + ICON.next + ' ' + esc(prev.title || 'السابقة') + '</a>' : '<span></span>') +
          (next ? '<a class="chip" href="lecture.html?id=' + encodeURIComponent(next.id) + '">' + esc(next.title || 'التالية') + ' ' + ICON.chev + '</a>' : '<span></span>') +
          '</div>';

        page.innerHTML =
          '<div class="crumbs"><a href="index.html">الرئيسية</a><span>/</span>' +
          '<a href="' + gradePage(lg) + '">' + GRADE_LABEL[lg] + '</a><span>/</span>' +
          '<span style="opacity:1;color:var(--muted)">' + esc(l.title || 'محاضرة') + '</span></div>' +
          '<div class="lec-head"><span class="num big">' + pad(i + 1) + '<small>LEC</small></span>' +
          '<div><h1>' + esc(l.title || ('Lec.' + (i + 1))) + '</h1>' +
          (l.desc ? '<p class="lead">' + esc(l.desc) + '</p>' : '') +
          (l.date ? '<div class="meta"><span>' + esc(fmtDate(l.date)) + '</span></div>' : '') +
          '</div></div>' +
          '<div class="blocks">' +
          '<section class="block"><div class="bhead"><span class="bico">' + ICON.play + '</span>' +
          '<div><h2>الحصة</h2><span class="en">Session</span></div></div><div id="lecSession">' + session + '</div></section>' +
          '<section class="block"><div class="bhead"><span class="bico">' + ICON.pdf + '</span>' +
          '<div><h2>ملف المحاضرة</h2><span class="en">PDF</span></div></div>' + pdf + '</section>' +
          '</div><div id="lectureExams"></div>' + nav;

        if (useAccounts) {
          AH.Lecture.wire($('#lecSession'), l, parts, views, { admin: isAdmin, round: round });
        } else {
          $$('.video-card[data-embed]').forEach(function (vc) {
            vc.addEventListener('click', function () {
              var frame = document.createElement('iframe');
              frame.src = vc.getAttribute('data-embed');
              frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
              frame.allowFullscreen = true;
              frame.setAttribute('title', l.title || 'حصة');
              var wrap = document.createElement('div');
              wrap.className = 'video-frame';
              wrap.appendChild(frame);
              vc.parentNode.replaceChild(wrap, vc);
            });
          });
        }
        $$('.pdf-here').forEach(function (b) {
          b.addEventListener('click', function () {
            var row = b.closest('.pdf-row');
            var openBox = row && row.nextElementSibling;
            if (openBox && openBox.classList.contains('pdf-preview')) {
              openBox.parentNode.removeChild(openBox);
              return;
            }
            $$('.pdf-preview').forEach(function (x) { x.parentNode.removeChild(x); });
            var f = document.createElement('iframe');
            f.src = b.getAttribute('data-src');
            f.title = 'معاينة الملف';
            var box = document.createElement('div');
            box.className = 'pdf-preview';
            box.appendChild(f);
            row.parentNode.insertBefore(box, row.nextSibling);
          });
        });
      });
  }

  /* ---- install as app ---- */
  var deferredPrompt = null;
  function hideInstallCards() {
    $$('[data-install-card]').forEach(function (c) { c.classList.add('hidden'); });
    $$('[data-install]').forEach(function (b) { b.classList.add('hidden'); });
  }
  function isStandalone() {
    return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }
  function setupInstall() {
    var standalone = isStandalone();
    if (standalone) hideInstallCards();
    try {
      var mq = window.matchMedia('(display-mode: standalone)');
      var onChange = function (e) { if (e.matches) hideInstallCards(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
      else if (mq.addListener) mq.addListener(onChange);
    } catch (err) {}
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferredPrompt = e;
      $$('[data-install]').forEach(function (b) { b.classList.remove('hidden'); });
    });
    $$('[data-install]').forEach(function (b) {
      if (standalone) { b.classList.add('hidden'); }
      b.addEventListener('click', function () {
        if (deferredPrompt) {
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function () { deferredPrompt = null; });
        } else {
          var tip = $('#installTip');
          if (tip) { tip.classList.remove('hidden'); tip.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        }
      });
    });
    window.addEventListener('appinstalled', function () {
      hideInstallCards();
    });
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') return;
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    applySite(); renderLectureList(); renderLecture(); setupInstall(); registerSW();
    var y = $('#year'); if (y) y.textContent = new Date().getFullYear();
  });
})();
