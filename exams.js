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
          var qn = cleanQuestions(ex).length, lec = lecOf(ex);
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

  function renderExamNow(page) {
    var startedAt = new Date();
    var id = new URLSearchParams(location.search).get('id');
    Promise.all([loadJSON('exams.json'), loadJSON('lectures.json').catch(function () { return { lectures: [] }; })])
      .then(function (r) {
        var exams = r[0].exams || [], lectures = r[1].lectures || [];
        var i = -1;
        for (var k = 0; k < exams.length; k++) { if (String(exams[k].id) === String(id)) { i = k; break; } }
        if (i < 0 && exams.length === 1) i = 0;
        if (i < 0) {
          page.innerHTML = emptyBox('الامتحان ده مش موجود', 'يمكن اتمسح أو اللينك قديم.',
            '<p style="margin-top:14px"><a class="chip solid" href="index.html#grade">اختار صفك</a></p>');
          return;
        }
        var ex = exams[i], qs = cleanQuestions(ex);
        var passMark = (function () { var p = parseInt(ex.pass, 10); return isNaN(p) ? 50 : Math.max(0, Math.min(100, p)); })();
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

        var answers = qs.map(function () { return -1; });
        var submitted = false;

        page.innerHTML =
          (new URLSearchParams(location.search).get('lec')
            ? '<div class="exam-gate-note"><b>امتحن الأول.</b> المحاضرة مش هتفتح غير لما تعدّي الامتحان ده — والنجاح من <bdi>' + passMark + '%</bdi>.</div>'
            : '') +
          '<div class="crumbs"><a href="index.html">الرئيسية</a><span>/</span>' +
          '<a href="' + gPage + '">' + GRADE_LABEL[exGrade] + '</a><span>/</span>' +
          '<span style="opacity:1;color:var(--muted)">' + esc(ex.title || 'امتحان') + '</span></div>' +
          '<div class="lec-head"><span class="num big">' + pad(i + 1) + '<small>EXAM</small></span>' +
          '<div><h1>' + esc(ex.title || ('امتحان ' + (i + 1))) + '</h1>' +
          (ex.desc ? '<p class="lead">' + esc(ex.desc) + '</p>' : '') +
          '<div class="meta"><span>' + qs.length + (qs.length === 1 ? ' سؤال' : ' أسئلة') + ' · اختيار من متعدد · النجاح من <bdi>' + passMark + '%</bdi></span>' +
          (lec ? '<a class="tag" href="lecture.html?id=' + encodeURIComponent(lec.id) + '">' + ICON.book + ' ' + esc(lec.title || 'المحاضرة') + '</a>' : '') +
          '</div></div></div>' +
          '<div id="examResult"></div>' +
          '<div class="q-list" id="qList">' + qs.map(function (q, qi) {
            return '<div class="qcard" data-q="' + qi + '">' +
              '<div class="qtop"><span class="qn">' + pad(qi + 1) + '</span>' +
              '<div class="qt">' + esc(q.q) + '</div></div>' +
              '<div class="opts">' + (q.options || []).map(function (o, oi) {
                return '<button class="opt" type="button" data-opt="' + oi + '">' +
                  '<span class="mk"><i></i></span><span class="ot">' + esc(o) + '</span></button>';
              }).join('') + '</div></div>';
          }).join('') + '</div>';

        var bar = document.createElement('div');
        bar.className = 'exam-bar';
        bar.innerHTML = '<div class="wrap"><div class="exam-bar-in">' +
          '<span class="exam-prog" id="examProg">جاوبت ٠ من ' + qs.length + '</span>' +
          '<button class="btn btn-gold" id="examSubmit" type="button">سلّم الامتحان</button>' +
          '</div></div>';
        document.body.appendChild(bar);
        document.body.classList.add('has-bar');

        var prog = $('#examProg');
        function countAnswered() { return answers.filter(function (a) { return a >= 0; }).length; }
        function updateProg() {
          var n = countAnswered();
          prog.textContent = 'جاوبت ' + n + ' من ' + qs.length;
          prog.classList.toggle('done', n === qs.length);
        }

        $('#qList').addEventListener('click', function (ev) {
          var btn = ev.target.closest ? ev.target.closest('.opt') : null;
          if (!btn || submitted) return;
          var qc = btn.closest('.qcard');
          var qi = +qc.getAttribute('data-q'), oi = +btn.getAttribute('data-opt');
          answers[qi] = oi;
          $$('.opt', qc).forEach(function (b) { b.classList.toggle('sel', b === btn); });
          updateProg();
        });

        $('#examSubmit').addEventListener('click', function () {
          if (submitted) return;
          var first = -1;
          for (var n = 0; n < answers.length; n++) { if (answers[n] < 0) { first = n; break; } }
          if (first > -1) {
            var left = qs.length - countAnswered();
            prog.textContent = 'فاضل ' + left + (left === 1 ? ' سؤال' : ' أسئلة') + ' مش متجاوب' + (left === 1 ? '' : 'ة');
            prog.classList.add('warn');
            var target = $('.qcard[data-q="' + first + '"]');
            if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
            setTimeout(function () { updateProg(); prog.classList.remove('warn'); }, 3200);
            return;
          }
          submitted = true;
          grade();
        });

        function grade() {
          var correct = 0;
          qs.forEach(function (q, qi) {
            var ok = answers[qi] === +q.answer;
            if (ok) correct++;
            var qc = $('.qcard[data-q="' + qi + '"]');
            qc.classList.add(ok ? 'is-right' : 'is-wrong');
            $$('.opt', qc).forEach(function (b) {
              var oi = +b.getAttribute('data-opt');
              b.disabled = true;
              b.classList.remove('sel');
              if (oi === +q.answer) b.classList.add('right');
              else if (oi === answers[qi]) b.classList.add('wrong');
            });
            var note = document.createElement('div');
            note.className = 'qnote ' + (ok ? 'ok' : 'no');
            note.innerHTML = '<b>' + (ok ? ICON.check + ' صح' : ICON.x + ' غلط') + '</b>' +
              (ok ? '' : '<span>الإجابة الصح: ' + esc((q.options || [])[+q.answer] || '') + '</span>') +
              (q.why ? '<em>' + esc(q.why) + '</em>' : '');
            qc.appendChild(note);
          });

          var total = qs.length, pct = Math.round((correct / total) * 100);
          var msg = pct >= 90 ? 'ممتاز! كده تمام.'
            : pct >= 75 ? 'حلو جدًا. راجع اللي غلط وهتلاقيه واخد علامة.'
            : pct >= 50 ? 'مقبول، بس محتاج تراجع المحاضرة تاني.'
            : 'راجع المحاضرة والملف تاني، وبعدين حل الامتحان من أول وجديد.';
          var res = $('#examResult');
          var passed = pct >= passMark;
          var lecHref = ex.lecture ? ('lecture.html?id=' + encodeURIComponent(ex.lecture)) : '';
          res.innerHTML = '<div class="result ' + (pct >= 75 ? 'good' : pct >= 50 ? 'mid' : 'low') + '">' +
            '<span class="en">Your score</span>' +
            '<div class="score">' + correct + '<span>/' + total + '</span></div>' +
            '<div class="pct">' + pct + '%</div>' +
            '<p class="rpass ' + (passed ? 'ok' : 'no') + '">' +
              (passed
                ? (ICON.check + ' عدّيت — النجاح من <bdi>' + passMark + '%</bdi>' + (lecHref ? ' والمحاضرة اتفتحت.' : '.'))
                : (ICON.x + ' لسه محتاج <bdi>' + passMark + '%</bdi>' + (lecHref ? ' عشان تفتح المحاضرة.' : '') + ' جرّب تاني.')) +
            '</p>' +
            '<p class="rmsg">' + esc(msg) + '</p>' +
            '<p class="rsaved" id="examSaved"></p>' +
            '<div class="racts">' +
            (passed && lecHref ? '<a class="chip solid" href="' + lecHref + '">افتح المحاضرة</a>' : '') +
            '<button class="btn btn-ghost" type="button" id="examAgain">حل تاني</button>' +
            '<a class="chip" href="' + gPage + '">امتحانات الصف</a></div>' +
            '</div>';
          bar.parentNode.removeChild(bar);
          document.body.classList.remove('has-bar');
          res.scrollIntoView({ behavior: 'smooth', block: 'start' });
          var again = $('#examAgain');
          if (again) again.addEventListener('click', function () { location.reload(); });

          var saved = $('#examSaved');
          if (window.AH && AH.recordExam && AH.enabled && AH.enabled() && AH.isApproved() && !AH.isAdmin()) {
            if (saved) { saved.className = 'rsaved'; saved.textContent = 'بنسجل درجتك…'; }
            AH.recordExam({
              examId: ex.id, examTitle: ex.title || '', correct: correct, total: total, startedAt: startedAt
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

        updateProg();
      })
      .catch(function () {
        page.innerHTML = emptyBox('مش قادر أحمّل الامتحان', 'جرّب تحديث الصفحة.');
      });
  }

  document.addEventListener('DOMContentLoaded', function () {
    renderExamList(); renderExam();
  });
})();
