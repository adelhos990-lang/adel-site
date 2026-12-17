/* لوحة تحكم الموقع — بتحفظ التعديلات مباشرة على GitHub */
(function () {
  var KEY = 'ah-admin-cfg-v1';
  var API = 'https://api.github.com';
  var CFG = null;
  var state = { lectures: [], site: null, editing: null, exams: [], editingExam: null, qs: [] };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var GRADE_LABEL = { three: 'الثالث الثانوي', two: 'الثاني الثانوي' };
  function gradeOf(x) { return x && x.grade === 'two' ? 'two' : 'three'; }
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  function toast(msg, kind) {
    var t = $('#toast');
    t.className = 'toast show ' + (kind || 'ok');
    t.textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.className = 'toast'; }, kind === 'err' ? 9000 : 5000);
  }
  function b64ToText(b64) {
    var bin = atob(String(b64).replace(/\s/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function toB64(str) {
    var bytes = new TextEncoder().encode(str), bin = '', chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(bin);
  }
  function bufToB64(buf) {
    var bytes = new Uint8Array(buf), bin = '', chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    return btoa(bin);
  }
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1); if (m.length < 2) m = '0' + m;
    var day = String(d.getDate()); if (day.length < 2) day = '0' + day;
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function arDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    try { return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(d); }
    catch (e) { return iso; }
  }
  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  }

  /* ---------- GitHub ---------- */
  function gh(path, opts) {
    opts = opts || {};
    var headers = {
      'Authorization': 'Bearer ' + CFG.token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
    if (opts.body) headers['Content-Type'] = 'application/json';
    return fetch(API + path, { method: opts.method || 'GET', headers: headers, body: opts.body }).then(function (res) {
      if (res.status === 404) return { __missing: true };
      return res.text().then(function (txt) {
        var data = null;
        try { data = txt ? JSON.parse(txt) : null; } catch (e) { data = null; }
        if (res.status === 401) throw new Error('التوكن مش مقبول. اتأكد إنك نسخته كامل وملزوقه صح.');
        if (res.status === 403) throw new Error('الصلاحية ناقصة. لازم التوكن يكون فيه Contents: Read and write على الريبو ده.');
        if (res.status === 409 || res.status === 422) throw new Error('فيه تعديل تاني حصل في نفس الوقت. اعمل تحديث وجرّب تاني.');
        if (!res.ok) throw new Error((data && data.message) || ('خطأ من GitHub: ' + res.status));
        return data;
      });
    });
  }
  function repoPath(p) { return '/repos/' + CFG.owner + '/' + CFG.repo + '/contents/' + p; }
  function getFile(path) {
    return gh(repoPath(path) + '?ref=' + encodeURIComponent(CFG.branch)).then(function (d) {
      if (!d || d.__missing) return null;
      return { sha: d.sha, text: b64ToText(d.content || '') };
    });
  }
  function putFile(path, base64, message, sha) {
    var body = { message: message, content: base64, branch: CFG.branch };
    if (sha) body.sha = sha;
    return gh(repoPath(path), { method: 'PUT', body: JSON.stringify(body) });
  }
  function saveJSON(path, obj, message) {
    return (function attempt(n) {
      return getFile(path).then(function (cur) {
        return putFile(path, toB64(JSON.stringify(obj, null, 2) + '\n'), message, cur ? cur.sha : null);
      }).catch(function (e) {
        if (n > 0) throw e;
        return sleep(700).then(function () { return attempt(n + 1); });
      });
    })(0);
  }

  /* ---------- config ---------- */
  function loadCfg() {
    try { CFG = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { CFG = null; }
    if (CFG && (!CFG.owner || !CFG.repo || !CFG.token)) CFG = null;
  }
  function persist(c) { CFG = c; localStorage.setItem(KEY, JSON.stringify(c)); }
  function showGate() {
    $('#gate').classList.remove('hidden'); $('#app').classList.add('hidden');
    var o = $('#gOut'); if (o) o.classList.add('hidden');
  }
  function showApp() {
    $('#gate').classList.add('hidden'); $('#app').classList.remove('hidden');
    var o = $('#gOut'); if (o) o.classList.remove('hidden');
    $('#who').textContent = CFG.owner + '/' + CFG.repo;
    var open = $('#openSite');
    if (open) open.href = 'https://' + CFG.owner + '.github.io/' + CFG.repo + '/';
  }
  function wireGate() {
    $('#gateForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var cfg = {
        owner: $('#gOwner').value.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\/.*$/, ''),
        repo: $('#gRepo').value.trim().replace(/^.*\//, ''),
        branch: ($('#gBranch').value.trim() || 'main'),
        token: $('#gToken').value.trim()
      };
      if (!cfg.owner || !cfg.repo || !cfg.token) { toast('كمّل الثلاث خانات الأول.', 'err'); return; }
      var btn = $('#gSave'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنتحقق…';
      persist(cfg);
      gh('/repos/' + cfg.owner + '/' + cfg.repo).then(function (repo) {
        if (!repo || repo.__missing) throw new Error('مش لاقي الريبو. اتأكد من اسم حسابك واسم الريبو.');
        return getFile('lectures.json').then(function (f) {
          if (!f) throw new Error('الريبو موجود بس ملفات الموقع مش جواه. اتأكد إنك رفعت الملفات كلها.');
          var perms = repo.permissions || {};
          if (perms.push === false) toast('التحقق نجح، بس شكل التوكن مش عليه صلاحية كتابة.', 'err');
          showApp(); return loadAll();
        });
      }).catch(function (err) {
        localStorage.removeItem(KEY); CFG = null;
        toast(err.message || 'مش عارف أوصل لـ GitHub.', 'err');
        showGate();
      }).then(function () { btn.disabled = false; btn.textContent = 'تحقق وابدأ'; });
    });
    $('#gOut').addEventListener('click', function () {
      localStorage.removeItem(KEY); CFG = null; showGate(); $('#gToken').value = '';
    });
  }
  function wireTabs() {
    $$('.tabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.tabs button').forEach(function (x) { x.classList.remove('on'); });
        b.classList.add('on');
        $$('[data-panel]').forEach(function (p) {
          p.classList.toggle('hidden', p.getAttribute('data-panel') !== b.getAttribute('data-tab'));
        });
      });
    });
  }

  /* ---------- data ---------- */
  function loadAll() {
    return Promise.all([getFile('lectures.json'), getFile('site.json'), getFile('exams.json')]).then(function (r) {
      state.lectures = r[0] ? (JSON.parse(r[0].text).lectures || []) : [];
      state.site = r[1] ? JSON.parse(r[1].text) : {};
      state.exams = r[2] ? (JSON.parse(r[2].text).exams || []) : [];
      renderLectures(); fillSettings(); fillLectureSelect(); renderExams();
      if (!state.qs.length) state.qs = [blankQ()];
      renderQs();
    }).catch(function (e) { toast(e.message || 'مش قادر أقرأ ملفات الموقع.', 'err'); });
  }

  /* ---------- lectures ---------- */
  function partsOfLec(l) {
    var out = [];
    if (l && Object.prototype.toString.call(l.videos) === '[object Array]') {
      l.videos.forEach(function (p) {
        var u = String((p && p.url) || '').trim();
        if (u) out.push({ title: String((p && p.title) || '').trim(), url: u });
      });
    }
    if (!out.length && l && l.video) out.push({ title: '', url: String(l.video) });
    return out;
  }
  function renumberParts() {
    $$('.part-row', $('#pParts')).forEach(function (row, i) {
      var pn = $('.pn', row);
      if (pn) pn.textContent = (i + 1 < 10 ? '0' : '') + (i + 1);
    });
  }
  function addPartRow(p) {
    p = p || {};
    var row = document.createElement('div');
    row.className = 'part-row';
    row.innerHTML = '<span class="pn"></span>' +
      '<input class="pPartTitle" type="text" placeholder="عنوان الجزء (مثال: الجزء الأول: النطق)">' +
      '<input class="pPartUrl" type="url" placeholder="https://www.youtube.com/watch?v=...">' +
      '<button class="btn btn-danger btn-sm pPartDel" type="button">حذف</button>';
    $('.pPartTitle', row).value = p.title || '';
    $('.pPartUrl', row).value = p.url || '';
    $('.pPartDel', row).addEventListener('click', function () {
      row.parentNode.removeChild(row);
      if (!$('.part-row', $('#pParts'))) addPartRow({});
      renumberParts();
    });
    $('#pParts').appendChild(row);
    renumberParts();
  }
  function renderParts(list) {
    var box = $('#pParts');
    if (!box) return;
    box.innerHTML = '';
    (list && list.length ? list : [{ title: '', url: '' }]).forEach(function (p) { addPartRow(p); });
  }
  function readParts() {
    var out = [];
    $$('.part-row', $('#pParts')).forEach(function (row) {
      var u = $('.pPartUrl', row).value.trim();
      if (!u) return;
      out.push({ title: $('.pPartTitle', row).value.trim(), url: u });
    });
    return out;
  }
  function renderLectures() {
    var box = $('#lecList');
    if (!state.lectures.length) {
      box.innerHTML = '<p class="hint" style="margin:0">مفيش محاضرات لسه. ضيف أول واحدة من الفورم اللي فوق.</p>';
      return;
    }
    box.innerHTML = state.lectures.map(function (l, i) {
      var hasPdf = !!l.pdf, nparts = partsOfLec(l).length;
      return '<div class="item"><div class="n">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</div>' +
        '<div class="t"><b>' + esc(l.title || 'بدون عنوان') + '</b><span>' +
        GRADE_LABEL[gradeOf(l)] + ' · ' + (l.date ? esc(arDate(l.date)) : 'بدون تاريخ') +
        (nparts ? (nparts > 1 ? ' · ' + nparts + ' أجزاء ✓' : ' · حصة ✓') : ' · مفيش لينك حصة') +
        (hasPdf ? ' · PDF ✓' : ' · مفيش PDF') + '</span></div>' +
        '<div class="ops">' +
        '<a class="btn btn-ghost btn-sm" href="lecture.html?id=' + encodeURIComponent(l.id || '') + '" target="_blank" rel="noopener">معاينة</a>' +
        '<button class="btn btn-ghost btn-sm" data-edit="' + i + '">تعديل</button>' +
        '<button class="btn btn-danger btn-sm" data-del="' + i + '">حذف</button></div></div>';
    }).join('');
    $$('[data-edit]', box).forEach(function (b) {
      b.addEventListener('click', function () { editLecture(+b.getAttribute('data-edit')); });
    });
    $$('[data-del]', box).forEach(function (b) {
      b.addEventListener('click', function () { delLecture(+b.getAttribute('data-del')); });
    });
  }
  function resetForm() {
    state.editing = null;
    $('#lecForm').reset();
    renderParts([{ title: '', url: '' }]);
    $('#pDate').value = todayISO();
    $('#pGrade').value = 'three';
    $('#formTitle').textContent = 'إضافة محاضرة جديدة';
    $('#pCancel').classList.add('hidden');
    $('#pSave').textContent = 'حفظ المحاضرة';
  }
  function editLecture(i) {
    var l = state.lectures[i];
    state.editing = i;
    $('#pTitle').value = l.title || '';
    $('#pDesc').value = l.desc || '';
    renderParts(partsOfLec(l));
    $('#pDate').value = l.date || todayISO();
    $('#pGrade').value = gradeOf(l);
    $('#pFile').value = '';
    $('#formTitle').textContent = 'تعديل: ' + (l.title || 'محاضرة');
    $('#pCancel').classList.remove('hidden');
    $('#pSave').textContent = 'حفظ التعديل';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function delLecture(i) {
    var l = state.lectures[i];
    if (!confirm('متأكد إنك عايز تحذف «' + (l.title || 'المحاضرة') + '»؟')) return;
    var arr = state.lectures.slice();
    arr.splice(i, 1);
    toast('بنحذف…');
    saveJSON('lectures.json', { lectures: arr }, 'حذف محاضرة: ' + (l.title || '')).then(function () {
      state.lectures = arr; renderLectures(); resetForm();
      toast('اتحذفت. الموقع هيتحدّث خلال دقيقة.');
    }).catch(function (e) { toast(e.message, 'err'); });
  }
  function wireForm() {
    $('#pCancel').addEventListener('click', resetForm);
    $('#pAddPart').addEventListener('click', function () { addPartRow({}); });
    $('#lecForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = $('#pTitle').value.trim();
      var parts = readParts();
      if (!title) { toast('اكتب عنوان المحاضرة.', 'err'); return; }
      for (var pi = 0; pi < parts.length; pi++) {
        if (!/^https?:\/\//i.test(parts[pi].url)) {
          toast('لينك الجزء ' + (pi + 1) + ' لازم يبدأ بـ https://', 'err'); return;
        }
      }
      var fileInput = $('#pFile'), file = fileInput.files && fileInput.files[0];
      var btn = $('#pSave'), idx = state.editing, arr = state.lectures.slice();
      var item = idx != null ? Object.assign({}, arr[idx]) : { id: 'lec-' + Date.now() };
      item.title = title;
      item.desc = $('#pDesc').value.trim();
      if (parts.length === 1 && !parts[0].title) {
        item.video = parts[0].url;
        delete item.videos;
      } else if (parts.length) {
        item.videos = parts;
        item.video = parts[0].url;
      } else {
        item.video = '';
        delete item.videos;
      }
      item.date = $('#pDate').value || todayISO();
      item.grade = $('#pGrade').value === 'two' ? 'two' : 'three';

      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنحفظ…';
      var chain = Promise.resolve();
      if (file) {
        if (file.size > 25 * 1024 * 1024) {
          btn.disabled = false; btn.textContent = idx != null ? 'حفظ التعديل' : 'حفظ المحاضرة';
          toast('الملف كبير (أكتر من 25 ميجا). صغّره وجرّب تاني.', 'err'); return;
        }
        if (!/\.pdf$/i.test(file.name)) {
          btn.disabled = false; btn.textContent = idx != null ? 'حفظ التعديل' : 'حفظ المحاضرة';
          toast('لازم ملف PDF.', 'err'); return;
        }
        chain = chain.then(function () {
          $('#pProg').classList.remove('hidden');
          $('#pProg i').style.width = '40%';
          return file.arrayBuffer().then(function (buf) {
            var num = idx != null ? idx + 1 : arr.length + 1;
            var base = 'lec-' + (num < 10 ? '0' + num : num) + (slug(title) ? '-' + slug(title) : '');
            var name = base + '.pdf', n = 2;
            var others = arr.filter(function (x, i) { return x && x.pdf && i !== idx; })
                            .map(function (x) { return x.pdf; });
            while (others.indexOf(name) > -1) { name = base + '-' + (n++) + '.pdf'; }
            var path = name;
            return putFile(path, bufToB64(buf), 'رفع ملف: ' + title, null).then(function () {
              $('#pProg i').style.width = '85%';
              item.pdf = path;
            });
          });
        });
      }
      chain.then(function () {
        if (idx != null) arr[idx] = item; else arr.push(item);
        return saveJSON('lectures.json', { lectures: arr },
          (idx != null ? 'تعديل محاضرة: ' : 'إضافة محاضرة: ') + title);
      }).then(function () {
        $('#pProg i').style.width = '100%';
        setTimeout(function () { $('#pProg').classList.add('hidden'); $('#pProg i').style.width = '0'; }, 700);
        state.lectures = arr; renderLectures(); resetForm();
        toast('تم الحفظ ✓ الموقع هيتحدّث خلال دقيقة.');
      }).catch(function (err) {
        $('#pProg').classList.add('hidden'); $('#pProg i').style.width = '0';
        toast(err.message || 'الحفظ فشل.', 'err');
      }).then(function () {
        btn.disabled = false;
        btn.textContent = state.editing != null ? 'حفظ التعديل' : 'حفظ المحاضرة';
      });
    });
  }

  /* ---------- settings ---------- */
  function fillSettings() {
    var s = state.site || {};
    ['name_ar', 'name_en', 'title_ar', 'title_en', 'tagline_ar', 'bio_ar', 'phone', 'whatsapp', 'email'].forEach(function (k) {
      var el = $('#s_' + k); if (el) el.value = s[k] || '';
    });
    var prev = $('#photoPreview');
    if (prev) {
      if (s.photo) { prev.src = s.photo; prev.classList.remove('hidden'); }
      else prev.classList.add('hidden');
    }
  }
  function wireSettings() {
    $('#siteForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var s = Object.assign({}, state.site || {});
      ['name_ar', 'name_en', 'title_ar', 'title_en', 'tagline_ar', 'bio_ar', 'phone', 'whatsapp', 'email'].forEach(function (k) {
        var el = $('#s_' + k); if (el) s[k] = el.value.trim();
      });
      var fileInput = $('#s_photo'), file = fileInput.files && fileInput.files[0];
      var btn = $('#sSave'); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنحفظ…';
      var chain = Promise.resolve();
      if (file) {
        if (file.size > 6 * 1024 * 1024) {
          btn.disabled = false; btn.textContent = 'حفظ البيانات';
          toast('الصورة كبيرة (أكتر من 6 ميجا). صغّرها وجرّب تاني.', 'err'); return;
        }
        chain = file.arrayBuffer().then(function (buf) {
          var ext = /png$/i.test(file.type) ? 'png' : 'jpg';
          var path = 'photo-' + Date.now() + '.' + ext;
          return putFile(path, bufToB64(buf), 'تحديث صورة الموقع', null).then(function () { s.photo = path; });
        });
      }
      chain.then(function () { return saveJSON('site.json', s, 'تحديث بيانات الموقع'); })
        .then(function () {
          state.site = s; fillSettings();
          toast('تم الحفظ ✓ الموقع هيتحدّث خلال دقيقة.');
        }).catch(function (err) { toast(err.message || 'الحفظ فشل.', 'err'); })
        .then(function () { btn.disabled = false; btn.textContent = 'حفظ البيانات'; });
    });
  }

  /* ---------- exams ---------- */
  function toAsciiDigits(s) {
    return String(s == null ? '' : s)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }
  function blankQ() { return { q: '', options: ['', '', '', ''], answer: 0, why: '' }; }
  function normQ(q) {
    var o = (q && q.options ? q.options : []).slice(0, 4);
    while (o.length < 4) o.push('');
    return { q: (q && q.q) || '', options: o, answer: (q && typeof q.answer === 'number') ? q.answer : 0, why: (q && q.why) || '' };
  }

  function fillLectureSelect() {
    var sel = $('#eLecture'); if (!sel) return;
    var cur = sel.value;
    sel.innerHTML = '<option value="">بدون</option>' + state.lectures.map(function (l, i) {
      return '<option value="' + esc(l.id || '') + '">' + GRADE_LABEL[gradeOf(l)] + ' · ' + esc(l.title || ('Lec.' + (i + 1))) + '</option>';
    }).join('');
    if (cur) sel.value = cur;
  }

  function renderExams() {
    var box = $('#exList'); if (!box) return;
    if (!state.exams.length) {
      box.innerHTML = '<p class="hint" style="margin:0">مفيش امتحانات لسه. اعمل أول امتحان من الفورم اللي فوق.</p>';
      return;
    }
    box.innerHTML = state.exams.map(function (x, i) {
      var n = (x.questions || []).length;
      return '<div class="item"><div class="n">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</div>' +
        '<div class="t"><b>' + esc(x.title || 'بدون عنوان') + '</b><span>' +
        GRADE_LABEL[gradeOf(x)] + ' · ' + n + (n === 1 ? ' سؤال' : ' أسئلة') + (x.lecture ? ' · مرتبط بمحاضرة' : '') + '</span></div>' +
        '<div class="ops">' +
        '<a class="btn btn-ghost btn-sm" href="exam.html?id=' + encodeURIComponent(x.id || '') + '" target="_blank" rel="noopener">معاينة</a>' +
        '<button class="btn btn-ghost btn-sm" data-exedit="' + i + '">تعديل</button>' +
        '<button class="btn btn-danger btn-sm" data-exdel="' + i + '">حذف</button></div></div>';
    }).join('');
    $$('[data-exedit]', box).forEach(function (b) {
      b.addEventListener('click', function () { editExam(+b.getAttribute('data-exedit')); });
    });
    $$('[data-exdel]', box).forEach(function (b) {
      b.addEventListener('click', function () { delExam(+b.getAttribute('data-exdel')); });
    });
  }

  function renderQs() {
    var box = $('#qList'); if (!box) return;
    if (!state.qs.length) {
      box.innerHTML = '<p class="hint" style="margin:0">لسه مفيش أسئلة. اضغط «+ أضيف سؤال».</p>';
      return;
    }
    box.innerHTML = state.qs.map(function (q, i) {
      return '<div class="qrow" data-i="' + i + '">' +
        '<div class="qrow-head"><span class="qn">' + (i + 1) + '</span>' +
        '<button class="btn btn-danger btn-sm" type="button" data-qdel="' + i + '">حذف السؤال</button></div>' +
        '<label>السؤال</label>' +
        '<textarea data-q rows="2" placeholder="اكتب السؤال هنا">' + esc(q.q || '') + '</textarea>' +
        '<div class="opts-edit">' + q.options.map(function (o, j) {
          return '<label class="opt-edit' + (q.answer === j ? ' on' : '') + '">' +
            '<input type="radio" name="ans' + i + '" value="' + j + '" data-qans="' + i + '"' + (q.answer === j ? ' checked' : '') + '>' +
            '<input type="text" data-qopt="' + i + '-' + j + '" value="' + esc(o || '') + '" placeholder="اختيار ' + (j + 1) + '">' +
            '</label>';
        }).join('') + '</div>' +
        '<label>توضيح الإجابة (اختياري)</label>' +
        '<input type="text" data-qwhy="' + i + '" value="' + esc(q.why || '') + '" placeholder="ليه الإجابة دي صح؟">' +
        '</div>';
    }).join('');
  }

  function wireQList() {
    var box = $('#qList');
    if (!box || box.__wired) return;
    box.__wired = true;
    box.addEventListener('input', function (ev) {
      var t = ev.target;
      if (t.hasAttribute('data-q')) { state.qs[+t.getAttribute('data-q')].q = t.value; return; }
      if (t.hasAttribute('data-qwhy')) { state.qs[+t.getAttribute('data-qwhy')].why = t.value; return; }
      if (t.hasAttribute('data-qopt')) {
        var p = t.getAttribute('data-qopt').split('-');
        state.qs[+p[0]].options[+p[1]] = t.value;
      }
    });
    box.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t.hasAttribute('data-qans')) return;
      var i = +t.getAttribute('data-qans');
      state.qs[i].answer = +t.value;
      var row = t.closest('.qrow');
      if (row) $$('.opt-edit', row).forEach(function (lab) {
        var r = $('input[type=radio]', lab);
        lab.classList.toggle('on', r && +r.value === state.qs[i].answer);
      });
    });
    box.addEventListener('click', function (ev) {
      var b = ev.target.closest ? ev.target.closest('[data-qdel]') : null;
      if (!b) return;
      state.qs.splice(+b.getAttribute('data-qdel'), 1);
      renderQs();
    });
  }

  function resetExamForm() {
    state.editingExam = null;
    state.qs = [blankQ()];
    var f = $('#exForm'); if (f) f.reset();
    $('#eGrade').value = 'three';
    $('#exFormTitle').textContent = 'إضافة امتحان جديد';
    $('#eSave').textContent = 'حفظ الامتحان';
    $('#eCancel').classList.add('hidden');
    renderQs();
  }

  function editExam(i) {
    var x = state.exams[i];
    state.editingExam = i;
    $('#eTitle').value = x.title || '';
    $('#eDesc').value = x.desc || '';
    fillLectureSelect();
    $('#eLecture').value = x.lecture || '';
    $('#eGrade').value = gradeOf(x);
    state.qs = (x.questions && x.questions.length ? x.questions : [blankQ()]).map(normQ);
    $('#exFormTitle').textContent = 'تعديل: ' + (x.title || 'امتحان');
    $('#eSave').textContent = 'حفظ التعديل';
    $('#eCancel').classList.remove('hidden');
    renderQs();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function delExam(i) {
    var x = state.exams[i];
    if (!confirm('متأكد إنك عايز تحذف «' + (x.title || 'الامتحان') + '»؟')) return;
    var arr = state.exams.slice();
    arr.splice(i, 1);
    toast('بنحذف…');
    saveJSON('exams.json', { exams: arr }, 'حذف امتحان: ' + (x.title || '')).then(function () {
      state.exams = arr; renderExams(); resetExamForm();
      toast('اتحذف. الموقع هيتحدّث خلال دقيقة.');
    }).catch(function (e) { toast(e.message, 'err'); });
  }

  function parsePaste(text) {
    var out = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var parts = line.split('|').map(function (s) { return s.trim(); });
      if (parts.length < 3) return;
      var q = parts[0], rest = parts.slice(1), ans = -1;
      var last = rest[rest.length - 1];
      var lastNum = toAsciiDigits(last);
      if (rest.length > 2 && /^[1-9]$/.test(lastNum)) { ans = parseInt(lastNum, 10) - 1; rest = rest.slice(0, -1); }
      else {
        for (var k = 0; k < rest.length; k++) {
          if (rest[k].charAt(0) === '*') { ans = k; rest[k] = rest[k].slice(1).trim(); break; }
        }
      }
      rest = rest.filter(function (o) { return o !== ''; }).slice(0, 4);
      if (rest.length < 2) return;
      if (ans < 0 || ans >= rest.length) ans = 0;
      out.push({ q: q, options: rest.concat(['', '', '', '']).slice(0, 4), answer: ans, why: '' });
    });
    return out;
  }

  function syncExamGrade() {
    var sel = $('#eLecture'), g = $('#eGrade');
    if (!sel || !g) return;
    sel.addEventListener('change', function () {
      var id = sel.value, found = null;
      for (var i = 0; i < state.lectures.length; i++) {
        if (String(state.lectures[i].id) === String(id)) { found = state.lectures[i]; break; }
      }
      if (found) g.value = gradeOf(found);
    });
  }
  function wireExamForm() {
    if (!$('#exForm')) return;
    wireQList();
    $('#qAdd').addEventListener('click', function () {
      state.qs.push(blankQ());
      renderQs();
      var rows = $$('.qrow');
      if (rows.length) rows[rows.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' });
      var last = $$('[data-q]');
      if (last.length) last[last.length - 1].focus();
    });
    $('#eCancel').addEventListener('click', resetExamForm);
    $('#ePasteGo').addEventListener('click', function () {
      var qs = parsePaste($('#ePaste').value);
      if (!qs.length) { toast('مفيش أسئلة مفهومة في النص. اتأكد من الفواصل | بين الأجزاء.', 'err'); return; }
      var keep = state.qs.filter(function (q) { return String(q.q || '').trim(); });
      state.qs = keep.concat(qs);
      $('#ePaste').value = '';
      renderQs();
      toast('اتحوّل ' + qs.length + ' سؤال. راجعهم وبعدين احفظ.');
    });
    $('#exForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = $('#eTitle').value.trim();
      if (!title) { toast('اكتب عنوان الامتحان.', 'err'); return; }
      var cleaned = [], qs = state.qs;
      for (var i = 0; i < qs.length; i++) {
        var q = qs[i], text = String(q.q || '').trim();
        if (!text) continue;
        var pairs = [];
        for (var j = 0; j < q.options.length; j++) {
          var v = String(q.options[j] || '').trim();
          if (v) pairs.push({ v: v, j: j });
        }
        if (pairs.length < 2) { toast('السؤال رقم ' + (i + 1) + ' محتاج اختيارين على الأقل.', 'err'); return; }
        if (!String(q.options[q.answer] || '').trim()) { toast('اختار الإجابة الصح للسؤال رقم ' + (i + 1) + '.', 'err'); return; }
        var ans = 0;
        for (var k = 0; k < pairs.length; k++) { if (pairs[k].j === q.answer) { ans = k; break; } }
        cleaned.push({ q: text, options: pairs.map(function (p) { return p.v; }), answer: ans, why: String(q.why || '').trim() });
      }
      if (!cleaned.length) { toast('ضيف سؤال واحد على الأقل.', 'err'); return; }

      var idx = state.editingExam, arr = state.exams.slice();
      var item = idx != null ? Object.assign({}, arr[idx]) : { id: 'exam-' + Date.now() };
      item.title = title;
      item.desc = $('#eDesc').value.trim();
      item.lecture = $('#eLecture').value || '';
      item.grade = $('#eGrade').value === 'two' ? 'two' : 'three';
      item.questions = cleaned;
      if (idx != null) arr[idx] = item; else arr.push(item);

      var btn = $('#eSave');
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنحفظ…';
      $('#eProg').classList.remove('hidden');
      $('#eProg i').style.width = '55%';
      saveJSON('exams.json', { exams: arr }, (idx != null ? 'تعديل امتحان: ' : 'إضافة امتحان: ') + title)
        .then(function () {
          $('#eProg i').style.width = '100%';
          setTimeout(function () { $('#eProg').classList.add('hidden'); $('#eProg i').style.width = '0'; }, 700);
          state.exams = arr; renderExams(); resetExamForm();
          toast('تم الحفظ ✓ الموقع هيتحدّث خلال دقيقة.');
        })
        .catch(function (err) {
          $('#eProg').classList.add('hidden'); $('#eProg i').style.width = '0';
          toast(err.message || 'الحفظ فشل.', 'err');
        })
        .then(function () {
          btn.disabled = false;
          btn.textContent = state.editingExam != null ? 'حفظ التعديل' : 'حفظ الامتحان';
        });
    });
  }

  function init() {
    loadCfg();
    wireGate(); wireTabs(); wireForm(); wireSettings(); wireExamForm(); syncExamGrade();
    renderParts([{ title: '', url: '' }]);
    $('#pDate').value = todayISO();
    if (CFG) { showApp(); loadAll(); } else { showGate(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
