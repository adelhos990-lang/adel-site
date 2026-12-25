/* الامتحانات — قائمة الامتحانات وصفحة الحل */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var ICON = {
    inbox: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h5l2 3h4l2-3h5"/><path d="M5 5h14l2 7v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5z"/></svg>',
    chev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5v15"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 5 5L20 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    exam: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6a1 1 0 0 1 1 1v1H8V4a1 1 0 0 1 1-1z"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><path d="m9 13 2 2 4-4"/></svg>'
  };
  var GRADE_LABEL = { three: 'الثالث الثانوي', two: 'الثاني الثانوي' };
  function gradeOf(x) { return x && x.grade === 'two' ? 'two' : 'three'; }
  function loadJSON(path) {
    return fetch(path + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('missing ' + path);
      return r.json();
    });
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function cleanQuestions(ex) {
    return (ex.questions || []).filter(function (q) {
      return q && String(q.q || '').trim() && (q.options || []).filter(function (o) { return String(o || '').trim(); }).length >= 2;
    });
  }
  function emptyBox(title, text, extra) {
    return '<div class="empty"><div class="ico">' + ICON.exam + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p>' + (extra || '') + '</div>';
  }

  /* ---------------- list of exams ---------------- */
  function renderExamList() {
    var all = $('#examList');
    var box = all || $('#gradeExamsList');
    if (!box) return;
    var g = document.body.getAttribute('data-grade');
    var only = all ? null : (g === 'two' ? 'two' : 'three');
    Promise.all([loadJSON('exams.json'), loadJSON('lectures.json').catch(function () { return { lectures: [] }; })])
      .then(function (r) {
        var exams = r[0].exams || [], lectures = r[1].lectures || [];
        if (only) {
          exams = exams.filter(function (ex) { return gradeOf(ex) === only; });
        }
        if (!exams.length) {
          box.innerHTML = emptyBox('مفيش امتحانات لسه', only
            ? 'أول ما ينزل امتحان للصف ده هتلاقيه هنا، وتحله وتطلعلك درجتك على طول.'
            : 'أول ما ينزل امتحان هتلاقيه هنا، وتحله وتطلعلك درجتك على طول.');
          return;
        }
        var lecOf = function (ex) {
          if (!ex.lecture) return null;
          for (var k = 0; k < lectures.length; k++) { if (String(lectures[k].id) === String(ex.lecture)) { return lectures[k]; } }
          return null;
        };
        var n = 0;
        var card = function (ex) {
          n += 1;
          var qn = (+ex.qCount || cleanQuestions(ex).length), lec = lecOf(ex);
          return '<a class="lec-card" href="exam.html?id=' + encodeURIComponent(ex.id || ('exam-' + n)) + '">' +
            '<span class="num">' + pad(n) + '<small>EXAM</small></span>' +
            '<span class="body"><h3>' + esc(ex.title || ('امتحان ' + n)) + '</h3>' +
            (ex.desc ? '<p>' + esc(ex.desc) + '</p>' : '') +
            '<span class="meta"><span>' + qn + (qn === 1 ? ' سؤال' : ' أسئلة') + '</span>' +
            (lec ? '<span class="tag">' + ICON.book + ' ' + esc(lec.title || 'محاضرة') + '</span>' : '') +
            '</span></span><span class="chev">' + ICON.chev + '</span></a>';
        };
        if (only) {
          box.innerHTML = exams.map(card).join('');
          return;
        }
        box.innerHTML = ['three', 'two'].map(function (gg) {
          var list = exams.filter(function (ex) { return gradeOf(ex) === gg; });
          if (!list.length) return '';
          return '<div class="grp"><span class="grp-t">' + GRADE_LABEL[gg] + '</span><i></i></div>' + list.map(card).join('');
        }).join('');
      })
      .catch(function () {
        box.innerHTML = emptyBox('مش قادر أحمّل الامتحانات', 'افتح الصفحة من لينك الموقع، مش من ملف على الجهاز.');
      });
  }

  /* ---------------- take one exam ---------------- */
  function renderExam() {
    var page = $('#examPage');
    if (!page) return;
    if (window.AH && AH.gate) {
      AH.gate(page, { onApproved: function () { renderExamNow(page); } });
    } else {
      renderExamNow(page);
    }
  }

  function passMarkOf(ex) {
    var p = parseInt(ex && ex.pass, 10);
    return isNaN(p) ? 50 : Math.max(0, Math.min(100, p));
  }
  function minutesOf(ex, n) {
    var m = parseInt(ex && ex.minutes, 10);
    if (!(m > 0)) m = Math.max(1, n);          /* الافتراضي: دقيقة لكل سؤال */
    return Math.max(1, Math.min(240, m));
  }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function shuffled(arr, rnd) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function renderExamNow(page) {
    var startedAt = new Date();
    var id = new URLSearchParams(location.search).get('id');
    /* الأسئلة بقت في الفايربيز؛ exams.json فيه البيانات بس */
    var docP = (window.AH && AH.getExam) ? AH.getExam(id) : Promise.resolve(null);
    Promise.all([loadJSON('exams.json'), loadJSON('lectures.json').catch(function () { return { lectures: [] }; }), docP])
      .then(function (r) {
        var exams = r[0].exams || [], lectures = r[1].lectures || [], doc = r[2];
        if (doc && doc.questions && exams.length) {
          for (var z = 0; z < exams.length; z++) {
            if (String(exams[z].id) === String(doc.id || id)) { exams[z] = Object.assign({}, exams[z], doc); break; }
          }
        }
        var i = -1;
        for (var k = 0; k < exams.length; k++) { if (String(exams[k].id) === String(id)) { i = k; break; } }
        if (i < 0 && exams.length === 1) i = 0;
        if (i < 0) {
          page.innerHTML = emptyBox('الامتحان ده مش موجود', 'يمكن اتمسح أو اللينك قديم.',
            '<p style="margin-top:14px"><a class="chip solid" href="index.html#grade">اختار صفك</a></p>');
          return;
        }
        var ex = exams[i], qs = cleanQuestions(ex);
        var exGrade = gradeOf(ex);
        var gPage = exGrade === 'two' ? 'secondary-two.html' : 'secondary-three.html';
        document.title = (ex.title || 'امتحان') + ' | م. عادل حسام';
        if (!qs.length) {
          page.innerHTML = emptyBox('الامتحان لسه مفيش فيه أسئلة', 'هيظهر هنا أول ما الأسئلة تتنزل.',
            '<p style="margin-top:14px"><a class="chip solid" href="' + gPage + '">رجوع للصف</a></p>');
          return;
        }
        var lec = null;
        if (ex.lecture) {
          for (var m = 0; m < lectures.length; m++) { if (String(lectures[m].id) === String(ex.lecture)) { lec = lectures[m]; break; } }
        }
        var accounts = !!(window.AH && AH.enabled && AH.enabled() && AH.isApproved && AH.isApproved());

        function startExam() {
          var prep = (accounts && AH.getResults)
            ? AH.getResults().then(function (res) {
                var n = 0;
                (res || []).forEach(function (x) { if (String(x.examId) === String(ex.id)) n++; });
                return { attempt: n + 1, seed: (AH.uid() || 'me') + '|' + ex.id + '|' + (n + 1) };
              })
            : Promise.resolve({ attempt: 1, seed: 'anon|' + ex.id + '|1' });

          return prep.then(function (info) {
            buildExam(page, ex, qs, {
              passMark: passMarkOf(ex), exGrade: exGrade, gPage: gPage, lec: lec,
              startedAt: startedAt, attempt: info.attempt, seed: info.seed, accounts: accounts
            });
          });
        }

        /* الحصة متقفلة بكود؟ مفيش امتحان قبل الكود — حتى لو الطالب فتح لينك الامتحان على طول */
        var isTeacher = !!(window.AH && AH.isAdmin && AH.isAdmin());
        if (accounts && !isTeacher && lec && String(lec.access || '') === 'code') {
          return AH.getUnlock(lec.id).catch(function () { return null; }).then(function (un) {
            if (un) return startExam();
            location.replace('lecture.html?id=' + encodeURIComponent(lec.id));
          });
        }
        return startExam();
      })
      .catch(function () {
        page.innerHTML = emptyBox('مش قادر أحمّل الامتحان', 'جرّب تحديث الصفحة.');
      });
  }

  function buildExam(page, ex, qs, ctx) {
    var passMark = ctx.passMark, gPage = ctx.gPage, lec = ctx.lec;
    var minutes = minutesOf(ex, qs.length);
    /* المستر بيشوف الامتحان كله مرة واحدة، والطالب حسب إعداد الامتحان */
    var isTeacher = !!(window.AH && AH.isAdmin && AH.isAdmin());
    var strict = (ex.strict !== false) && !isTeacher;
    var shuffleOn = ex.shuffle !== false;
    var rnd = mulberry32(hashStr(ctx.seed));
    var clk = (window.AH && AH.clock) ? AH.clock : function (n) { var m = Math.floor(n / 60), r = n % 60; return m + ':' + (r < 10 ? '0' + r : r); };

    /* الأسئلة والاختيارات: ترتيب مختلف لكل طالب ولكل محاولة */
    var items = qs.map(function (q, qi) {
      var opts = (q.options || []).map(function (o, oi) { return { text: String(o == null ? '' : o), oi: oi }; })
        .filter(function (o) { return o.text.trim(); });
      return { qi: qi, text: q.q, why: q.why, answer: +q.answer, options: opts };
    });
    if (shuffleOn) {
      items = shuffled(items, rnd);
      items.forEach(function (it) { it.options = shuffled(it.options, rnd); });
    }

    var answers = items.map(function () { return -1; });
    var cur = 0, submitted = false;

    /* الوقت: بنحفظ آخر ميعاد عشان التحديث ميرجّعش الوقت من الأول */
    var storeKey = 'ah-exam-' + ex.id + '-' + ctx.attempt;
    var deadline = 0;
    if (strict) {
      try { var sv = parseInt(localStorage.getItem(storeKey), 10); if (sv > 0) deadline = sv; } catch (e) {}
      if (!deadline) {
        deadline = Date.now() + minutes * 60000;
        try { localStorage.setItem(storeKey, String(deadline)); } catch (e) {}
      }
    }

    page.innerHTML =
      (new URLSearchParams(location.search).get('lec')
        ? '<div class="exam-gate-note"><b>امتحن الأول.</b> المحاضرة مش هتفتح غير لما تعدّي الامتحان ده — والنجاح من <bdi>' + passMark + '%</bdi>.</div>'
        : '') +
      '<div class="crumbs"><a href="index.html">الرئيسية</a><span>/</span>' +
      '<a href="' + gPage + '">' + GRADE_LABEL[ctx.exGrade] + '</a><span>/</span>' +
      '<span style="opacity:1;color:var(--muted)">' + esc(ex.title || 'امتحان') + '</span></div>' +
      '<div class="lec-head"><span class="num big">01<small>EXAM</small></span>' +
      '<div><h1>' + esc(ex.title || 'امتحان') + '</h1>' +
      (ex.desc ? '<p class="lead">' + esc(ex.desc) + '</p>' : '') +
      '<div class="meta"><span>' + items.length + (items.length === 1 ? ' سؤال' : ' أسئلة') +
      ' · النجاح من <bdi>' + passMark + '%</bdi> · ' + minutes + ' دقيقة</span>' +
      (lec ? '<a class="tag" href="lecture.html?id=' + encodeURIComponent(lec.id) + '">' + ICON.book + ' ' + esc(lec.title || 'المحاضرة') + '</a>' : '') +
      '</div></div></div>' +
      '<div id="examResult"></div>' +
      '<div id="qWrap"' + (strict ? '' : ' class="q-list"') + '></div>' +
      (strict
        ? '<div class="q-nav">' +
          '<button class="btn btn-ghost" type="button" id="qPrev">السابق</button>' +
          '<div class="q-dots" id="qDots"></div>' +
          '<button class="btn btn-gold" type="button" id="qNext">التالي</button>' +
          '</div>' +
          '<p class="q-hint">سؤال واحد في الصفحة — الوقت بيعد، وترتيب الأسئلة والاختيارات مختلف لكل طالب.</p>'
        : (isTeacher ? '<p class="q-hint">إنت المستر — شايف الامتحان كله مرة واحدة.</p>' : ''));

    var qWrap = $('#qWrap'), dots = $('#qDots'), prog = null, timerEl = null;

    var bar = document.createElement('div');
    bar.className = 'exam-bar';
    bar.innerHTML = '<div class="wrap"><div class="exam-bar-in">' +
      (strict ? '<span class="exam-timer" id="examTimer">—</span>' : '') +
      '<span class="exam-prog" id="examProg">جاوبت 0 من ' + items.length + '</span>' +
      '<button class="btn btn-gold" id="examSubmit" type="button">سلّم الامتحان</button>' +
      '</div></div>';
    document.body.appendChild(bar);
    document.body.classList.add('has-bar');
    prog = $('#examProg');
    timerEl = $('#examTimer');

    function answeredCount() { return answers.filter(function (a) { return a >= 0; }).length; }
    function updateProg() {
      var n = answeredCount();
      if (prog) {
        prog.textContent = 'جاوبت ' + n + ' من ' + items.length;
        prog.classList.toggle('done', n === items.length);
      }
    }
    function paintDots() {
      if (!dots) return;
      dots.innerHTML = items.map(function (it, k) {
        var cls = 'q-dot' + (answers[k] >= 0 ? ' done' : '') + (k === cur ? ' cur' : '');
        return '<button type="button" class="' + cls + '" data-jump="' + k + '">' + (k + 1) + '</button>';
      }).join('');
    }
    function renderQ(n) {
      cur = Math.max(0, Math.min(items.length - 1, n));
      var it = items[cur];
      qWrap.innerHTML = '<div class="qcard" data-q="' + cur + '">' +
        '<div class="qtop"><span class="qn">' + pad(cur + 1) + '</span>' +
        '<div class="qt">' + esc(it.text) + '</div></div>' +
        '<div class="opts">' + it.options.map(function (o) {
          return '<button class="opt' + (answers[cur] === o.oi ? ' sel' : '') + '" type="button" data-opt="' + o.oi + '">' +
            '<span class="mk"><i></i></span><span class="ot">' + esc(o.text) + '</span></button>';
        }).join('') + '</div></div>';
      var pv = $('#qPrev'), nx = $('#qNext');
      if (pv) pv.disabled = cur === 0;
      if (nx) {
        nx.disabled = cur === items.length - 1;
        nx.textContent = cur === items.length - 1 ? 'آخر سؤال' : 'التالي';
      }
      paintDots();
    }

    qWrap.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('.opt') : null;
      if (!btn || submitted) return;
      var card = btn.closest ? btn.closest('.qcard') : null;
      var k = card ? +card.getAttribute('data-q') : cur;
      answers[k] = +btn.getAttribute('data-opt');
      Array.prototype.forEach.call((card || qWrap).querySelectorAll('.opt'), function (b) {
        b.classList.toggle('sel', b === btn);
      });
      paintDots(); updateProg();
    });
    if (dots) {
      dots.addEventListener('click', function (ev) {
        var b = ev.target.closest ? ev.target.closest('[data-jump]') : null;
        if (!b || submitted) return;
        renderQ(+b.getAttribute('data-jump'));
      });
    }
    var pvBtn = $('#qPrev'), nxBtn = $('#qNext');
    if (pvBtn) pvBtn.addEventListener('click', function () { renderQ(cur - 1); });
    if (nxBtn) nxBtn.addEventListener('click', function () { renderQ(cur + 1); });

    function tick() {
      var left = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      if (timerEl) {
        timerEl.textContent = 'فاضل ' + clk(left);
        timerEl.classList.toggle('warn', left <= 60);
      }
      if (left <= 0) {
        clearInterval(tid);
        if (!submitted) { submitted = true; grade(true); }
      }
    }
    var tid = strict ? setInterval(tick, 1000) : 0;

    var submitBtn = $('#examSubmit');
    if (submitBtn) {
      submitBtn.addEventListener('click', function () {
        if (submitted) return;
        var left = answers.filter(function (a) { return a < 0; }).length;
        if (left && !confirm('فيه ' + left + ' سؤال مش متجاوب. تسلّم كده؟')) return;
        submitted = true;
        grade(false);
      });
    }

    function optText(it, oi) {
      var out = '';
      it.options.forEach(function (o) { if (o.oi === oi) out = o.text; });
      return out;
    }

    function grade(auto) {
      clearInterval(tid);
      var correct = 0;
      var review = items.map(function (it, k) {
        var chosen = answers[k];
        var ok = chosen === it.answer;
        if (ok) correct++;
        return '<div class="qcard ' + (ok ? 'is-right' : 'is-wrong') + '">' +
          '<div class="qtop"><span class="qn">' + pad(k + 1) + '</span>' +
          '<div class="qt">' + esc(it.text) + '</div></div>' +
          '<div class="opts">' + it.options.map(function (o) {
            var cls = o.oi === it.answer ? ' right' : (o.oi === chosen ? ' wrong' : '');
            return '<button class="opt' + cls + '" type="button" disabled>' +
              '<span class="mk"><i></i></span><span class="ot">' + esc(o.text) + '</span></button>';
          }).join('') + '</div>' +
          '<div class="qnote ' + (ok ? 'ok' : 'no') + '"><b>' + (ok ? ICON.check + ' صح' : ICON.x + ' غلط') + '</b>' +
          (ok ? '' : '<span>' + (chosen < 0 ? 'مش متجاوب — ' : '') + 'الإجابة الصح: ' + esc(optText(it, it.answer)) + '</span>') +
          (it.why ? '<em>' + esc(it.why) + '</em>' : '') +
          '</div></div>';
      }).join('');

      var total = items.length, pct = Math.round((correct / total) * 100);
      var passed = pct >= passMark;
      var msg = pct >= 90 ? 'ممتاز! كده تمام.'
        : pct >= 75 ? 'حلو جدًا. راجع اللي غلط وهتلاقيه واخد علامة.'
        : pct >= 50 ? 'مقبول، بس محتاج تراجع المحاضرة تاني.'
        : 'راجع المحاضرة والملف تاني، وبعدين حل الامتحان من أول وجديد.';
      var res = $('#examResult');
      var lecHref = ex.lecture ? ('lecture.html?id=' + encodeURIComponent(ex.lecture)) : '';
      res.innerHTML = '<div class="result ' + (pct >= 75 ? 'good' : pct >= 50 ? 'mid' : 'low') + '">' +
        '<span class="en">' + (auto ? 'Time is up' : 'Your score') + '</span>' +
        '<div class="score">' + correct + '<span>/' + total + '</span></div>' +
        '<div class="pct">' + pct + '%</div>' +
        '<p class="rpass ' + (passed ? 'ok' : 'no') + '">' +
        (passed
          ? (ICON.check + ' عدّيت — النجاح من <bdi>' + passMark + '%</bdi>' + (lecHref ? ' والمحاضرة اتفتحت.' : '.'))
          : (ICON.x + ' لسه محتاج <bdi>' + passMark + '%</bdi>' + (lecHref ? ' عشان تفتح المحاضرة.' : '') + ' جرّب تاني.')) +
        '</p>' +
        '<p class="rmsg">' + esc(auto ? 'خلص وقت الامتحان، واتسلّم اللي اتجاوب.' : msg) + '</p>' +
        '<p class="rsaved" id="examSaved"></p>' +
        '<div class="racts">' +
        (passed && lecHref ? '<a class="chip solid" href="' + lecHref + '">افتح المحاضرة</a>' : '') +
        '<button class="btn btn-ghost" type="button" id="examAgain">حل تاني</button>' +
        '<a class="chip" href="' + gPage + '">امتحانات الصف</a></div>' +
        '</div>';

      qWrap.innerHTML = '<div class="q-review">' + review + '</div>';
      var nav = $('.q-nav'); if (nav && nav.parentNode) nav.parentNode.removeChild(nav);
      var hint = $('.q-hint'); if (hint && hint.parentNode) hint.parentNode.removeChild(hint);

      if (bar.parentNode) bar.parentNode.removeChild(bar);
      document.body.classList.remove('has-bar');
      try { localStorage.removeItem(storeKey); } catch (e) {}
      res.scrollIntoView({ behavior: 'smooth', block: 'start' });

      var again = $('#examAgain');
      if (again) again.addEventListener('click', function () { location.reload(); });

      var saved = $('#examSaved');
      if (window.AH && AH.recordExam && AH.enabled && AH.enabled() && AH.isApproved() && !AH.isAdmin()) {
        if (saved) { saved.className = 'rsaved'; saved.textContent = 'بنسجل درجتك…'; }
        /* ورقة الإجابات: كل سؤال، جاوب إيه، والصح إيه — بالنص مش بالأرقام
           عشان تفضل صح حتى لو أسئلة الامتحان اتغيرت بعدين */
        var sheet = items.map(function (it, k) {
          var chosen = answers[k];
          return {
            q: String(it.text || ''),
            a: chosen >= 0 ? optText(it, chosen) : '',
            c: optText(it, it.answer),
            ok: chosen === it.answer
          };
        });
        AH.recordExam({
          examId: ex.id, examTitle: ex.title || '', correct: correct, total: total, startedAt: ctx.startedAt,
          answers: sheet
        }).then(function () {
          if (saved) { saved.className = 'rsaved ok'; saved.textContent = 'درجتك اتسجلت عند المستر.'; }
        }).catch(function (e) {
          if (saved) {
            saved.className = 'rsaved warn';
            saved.textContent = (e && e.code === 'permission-denied')
              ? 'مش قادر أسجل الدرجة — حسابك مش متوافق عليه.'
              : 'مش قادر أسجل الدرجة — اتأكد من النت وجرّب تاني.';
          }
        });
      } else if (saved) {
        saved.style.display = 'none';
      }
    }

    function renderAll() {
      qWrap.innerHTML = items.map(function (it, k) {
        return '<div class="qcard" data-q="' + k + '">' +
          '<div class="qtop"><span class="qn">' + pad(k + 1) + '</span>' +
          '<div class="qt">' + esc(it.text) + '</div></div>' +
          '<div class="opts">' + it.options.map(function (o) {
            return '<button class="opt' + (answers[k] === o.oi ? ' sel' : '') + '" type="button" data-opt="' + o.oi + '">' +
              '<span class="mk"><i></i></span><span class="ot">' + esc(o.text) + '</span></button>';
          }).join('') + '</div></div>';
      }).join('');
    }

    if (strict) { renderQ(0); tick(); }
    else { renderAll(); }
    updateProg();
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderExamList(); renderExam();
  });
})();
