/* لوحة تحكم الموقع — بتحفظ التعديلات مباشرة على GitHub */
(function () {
  var KEY = 'ah-admin-cfg-v1';
  var API = 'https://api.github.com';
  var CFG = null;
  var state = { lectures: [], site: null, editing: null, exams: [], editingExam: null, qs: [], codes: [], codesFor: null, pdfs: [] };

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

  /* ---------- ملفات الـ PDF ---------- */
  /* المحاضرة بقى ليها أكتر من ملف. القديمة ليها `pdf` واحد بس. */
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
  function pdfDefaultName(f, n, total) {
    if (f && f.file) return String(f.file.name || '').replace(/\.pdf$/i, '');
    return (total > 1 ? 'ملف ' + (n + 1) : 'ملف المحاضرة');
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
  /* أسئلة الامتحانات بقت في الفايربيز — بنجيبها ونحطها على الامتحانات */
  var examDocs = {};
  function mergeExamDocs() {
    if (!(window.AH && AH.listExams && AH.enabled && AH.enabled() && AH.isAdmin())) return Promise.resolve(0);
    return AH.listExams().then(function (docs) {
      examDocs = {};
      docs.forEach(function (d) { examDocs[String(d.id)] = d; });
      var n = 0;
      state.exams.forEach(function (x) {
        var d = examDocs[String(x.id)];
        if (d && d.questions) { x.questions = d.questions; x._q = true; n++; }
      });
      if (n) renderExams();
      return n;
    }).catch(function () { return 0; });
  }

  function jsonSafe(list) {
    return list.map(function (x) {
      var o = Object.assign({}, x);
      o.qCount = (o.questions || []).length || +o.qCount || 0;
      delete o.questions;
      delete o._q;
      return o;
    });
  }

  function loadAll() {
    return Promise.all([getFile('lectures.json'), getFile('site.json'), getFile('exams.json')]).then(function (r) {
      state.lectures = r[0] ? (JSON.parse(r[0].text).lectures || []) : [];
      state.site = r[1] ? JSON.parse(r[1].text) : {};
      state.exams = r[2] ? (JSON.parse(r[2].text).exams || []) : [];
      renderLectures(); fillSettings(); fillLectureSelect(); renderExams();
      if (!state.qs.length) state.qs = [blankQ()];
      renderQs();
      mergeExamDocs();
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
  function renderPdfs() {
    var box = $('#pPdfs');
    if (!box) return;
    if (!state.pdfs.length) {
      box.innerHTML = '<p class="hint" style="margin:8px 0 0">مفيش ملفات مضافة. اختار ملف أو أكتر من فوق.</p>';
      return;
    }
    box.innerHTML = state.pdfs.map(function (f, i) {
      var label = f.file ? f.file.name : String(f.path || '').split('/').pop();
      return '<div class="prow" data-i="' + i + '">' +
        '<span class="pico">' + (f.file ? 'جديد' : 'PDF') + '</span>' +
        '<input type="text" class="pname" value="' + esc(f.name || '') + '" placeholder="' + esc(label) + '">' +
        '<button type="button" class="btn btn-danger btn-sm pdell">حذف</button></div>';
    }).join('');
    $$('.pname', box).forEach(function (inp) {
      inp.addEventListener('input', function () {
        var row = inp.closest('.prow');
        var f = state.pdfs[+row.getAttribute('data-i')];
        if (f) f.name = inp.value;
      });
    });
    $$('.pdell', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var row = b.closest('.prow');
        var i = +row.getAttribute('data-i');
        var f = state.pdfs[i];
        if (!f) return;
        if (!f.file && !confirm('هتشيل «' + (f.name || String(f.path).split('/').pop()) + '» من المحاضرة؟\nالملف نفسه بيفضل مرفوع، بس الطالب مش هيشوفه.')) return;
        state.pdfs.splice(i, 1);
        renderPdfs();
      });
    });
  }
  function wirePdfs() {
    var inp = $('#pFile');
    if (!inp) return;
    inp.addEventListener('change', function () {
      var files = Array.prototype.slice.call(inp.files || []);
      files.forEach(function (f) {
        if (!/\.pdf$/i.test(f.name)) { toast('«' + f.name + '» مش PDF.', 'err'); return; }
        if (f.size > 25 * 1024 * 1024) { toast('«' + f.name + '» أكبر من 25 ميجا.', 'err'); return; }
        state.pdfs.push({ name: '', file: f });
      });
      inp.value = '';
      renderPdfs();
    });
  }

  function renderLectures() {
    var box = $('#lecList');
    if (!state.lectures.length) {
      box.innerHTML = '<p class="hint" style="margin:0">مفيش محاضرات لسه. ضيف أول واحدة من الفورم اللي فوق.</p>';
      return;
    }
    box.innerHTML = state.lectures.map(function (l, i) {
      var npdf = pdfOf(l).length, nparts = partsOfLec(l).length || (+l.parts || 0);
      var isCode = String(l.access || '') === 'code';
      return '<div class="item"><div class="n">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</div>' +
        '<div class="t"><b>' + esc(l.title || 'بدون عنوان') + (isCode ? ' <em class="badge wait">بالكود</em>' : '') + '</b><span>' +
        GRADE_LABEL[gradeOf(l)] + ' · ' + (l.date ? esc(arDate(l.date)) : 'بدون تاريخ') +
        (nparts ? (nparts > 1 ? ' · ' + nparts + ' أجزاء ✓' : ' · حصة ✓') : ' · مفيش لينك حصة') +
        (npdf ? ' · ' + (npdf > 1 ? '<bdi>' + npdf + '</bdi> ملفات PDF ✓' : 'PDF ✓') : ' · مفيش PDF') + '</span></div>' +
        '<div class="ops">' +
        '<a class="btn btn-ghost btn-sm" href="lecture.html?id=' + encodeURIComponent(l.id || '') + '" target="_blank" rel="noopener">معاينة</a>' +
        '<button class="btn btn-ghost btn-sm" data-codes="' + i + '">الأكواد</button>' +
        '<button class="btn btn-ghost btn-sm" data-edit="' + i + '">تعديل</button>' +
        '<button class="btn btn-danger btn-sm" data-del="' + i + '">حذف</button></div></div>';
    }).join('');
    $$('[data-edit]', box).forEach(function (b) {
      b.addEventListener('click', function () { editLecture(+b.getAttribute('data-edit')); });
    });
    $$('[data-del]', box).forEach(function (b) {
      b.addEventListener('click', function () { delLecture(+b.getAttribute('data-del')); });
    });
    $$('[data-codes]', box).forEach(function (b) {
      b.addEventListener('click', function () { openCodes(state.lectures[+b.getAttribute('data-codes')]); });
    });
  }
  function resetForm() {
    state.editing = null;
    $('#lecForm').reset();
    renderParts([{ title: '', url: '' }]);
    state.pdfs = []; renderPdfs();
    $('#pDate').value = todayISO();
    $('#pGrade').value = 'three';
    $('#pAccess').value = 'open';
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
    $('#pAccess').value = String(l.access || '') === 'code' ? 'code' : 'open';
    $('#pFile').value = '';
    state.pdfs = pdfOf(l); renderPdfs();
    $('#formTitle').textContent = 'تعديل: ' + (l.title || 'محاضرة');
    $('#pCancel').classList.remove('hidden');
    $('#pSave').textContent = 'حفظ التعديل';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    /* اللينكات بقت في الفايربيز — بنجيبها قبل ما تحفظ عشان ما يتمسحوش */
    if (window.AH && AH.enabled && AH.enabled() && AH.isAdmin()) {
      AH.getLectureMedia(l.id).then(function (m) {
        if (!m || state.editing !== i) return;
        var vs = (m.videos && m.videos.length) ? m.videos : (m.video ? [{ title: '', url: m.video }] : []);
        if (vs.length) renderParts(vs);
        if (m.access === 'code' || m.access === 'open') $('#pAccess').value = m.access;
      }).catch(function () {});
    }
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
    wirePdfs();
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
      /* حماية: لو الخانات فاضية والحصة ليها أجزاء محفوظة، ما نمسحهاش بالساهل */
      if (!parts.length && state.editing != null && (+(state.lectures[state.editing] || {}).parts || 0) > 0) {
        var saved = +state.lectures[state.editing].parts || 0;
        if (!confirm('الحصة دي فيها ' + saved + ' جزء محفوظين، والخانات فاضية دلوقتي.\nلو كملت، الأجزاء المحفوظة هتتشال. نكمل؟')) return;
      }
      var access = $('#pAccess').value === 'code' ? 'code' : 'open';
      var canMedia = !!(window.AH && AH.saveLectureMedia && AH.enabled && AH.enabled() && AH.isAdmin());
      var hadMedia = idx != null && (String((arr[idx] || {}).access || '') === 'code' || (+((arr[idx] || {}).parts) || 0) > 0);
      if ((access === 'code' || hadMedia) && !canMedia) {
        toast('لازم تكون داخل بحسابك في تاب «الطلاب» الأول — لينكات الحصة بتتخزن في الفايربيز، من غير كده مش هينفع أحفظ التعديل ده.', 'err');
        return;
      }

      var btn = $('#pSave'), idx = state.editing, arr = state.lectures.slice();
      var picks = state.pdfs.filter(function (x) { return x.file; });
      for (var k2 = 0; k2 < picks.length; k2++) {
        if (picks[k2].file.size > 25 * 1024 * 1024) {
          toast('«' + picks[k2].file.name + '» أكبر من 25 ميجا. صغّره وجرّب تاني.', 'err'); return;
        }
      }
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
      item.access = access;

      /* اللينكات بتتحفظ في Firestore (مش في الريبو العام) لما المستر يكون داخل */
      var media = null;
      if (canMedia) {
        media = { videos: parts, video: parts.length ? parts[0].url : '', access: access };
        item.parts = parts.length;
        delete item.videos;
        item.video = '';
      }

      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنحفظ…';
      var chain = Promise.resolve();
      chain = chain.then(function () {
        var num = idx != null ? idx + 1 : arr.length + 1;
        var base = 'lec-' + (num < 10 ? '0' + num : num) + (slug(title) ? '-' + slug(title) : '');
        var used = {};
        arr.forEach(function (x, i) {
          if (!x || i === idx) return;
          pdfOf(x).forEach(function (f) { used[f.path] = 1; });
        });
        var out = [], i2 = 0;
        function step() {
          if (i2 >= state.pdfs.length) return Promise.resolve(out);
          var f = state.pdfs[i2++];
          if (!f.file) {
            if (f.path) { used[f.path] = 1; out.push({ name: f.name || '', path: f.path }); }
            return step();
          }
          var n2 = out.length + 1;
          var name = base + (n2 > 1 ? '-' + n2 : '') + '.pdf', k3 = 2;
          while (used[name]) { name = base + '-' + n2 + '-' + (k3++) + '.pdf'; }
          used[name] = 1;
          $('#pProg').classList.remove('hidden');
          $('#pProg i').style.width = Math.round((i2 / (state.pdfs.length + 1)) * 80) + '%';
          return f.file.arrayBuffer().then(function (buf) {
            return putFile(name, bufToB64(buf), 'رفع ملف: ' + title, null);
          }).then(function () {
            out.push({ name: f.name || '', path: name });
            return step();
          });
        }
        return step().then(function (list) {
          if (list.length) { item.pdfs = list; item.pdf = list[0].path; }
          else { delete item.pdfs; delete item.pdf; }
        });
      });
      chain.then(function () {
        if (!media) return;
        return AH.saveLectureMedia(item.id, media).catch(function (e) {
          /* حصة بالأكواد: مينفعش اللينكات ترجع للملف العام */
          if (access === 'code') {
            toast('مش قادر أحفظ لينكات الحصة في الفايربيز، والحصة بالأكواد مينفعش لينكاتها تبقى في الملف العام. جرّب تاني.', 'err');
            throw e;
          }
          /* لو الفايربيز رفض، نرجّع اللينكات للملف العادي عشان المحاضرة متضيعش */
          if (parts.length) { item.videos = parts; item.video = parts[0].url; }
          toast('مش قادر أحفظ اللينكات في الفايربيز — اتحفظت في الملف العادي.', 'err');
        });
      }).then(function () {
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

  /* ---------- أكواد الحصص ---------- */
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(txt).catch(function () { fallbackCopy(txt); });
    }
    fallbackCopy(txt);
    return Promise.resolve();
  }
  function fallbackCopy(txt) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function codesReady() {
    return !!(window.AH && AH.enabled && AH.enabled() && AH.isAdmin());
  }

  function openCodes(lecture) {
    var card = $('#codesCard');
    if (!card || !lecture) return;
    state.codesFor = lecture;
    state.codes = [];
    $('#codesTitle').textContent = lecture.title || 'محاضرة';
    $('#cNote').value = '';
    $('#cShared').value = '';
    card.classList.remove('hidden');
    $('#codesList').innerHTML = '<p class="note">بجيب الأكواد…</p>';
    loadCodes();
    card.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function loadCodes() {
    var l = state.codesFor;
    if (!l) return;
    if (!codesReady()) {
      $('#codesList').innerHTML = '<p class="note err">الأكواد محتاجة تكون داخل بحسابك في تاب «الطلاب» فوق.</p>';
      return;
    }
    AH.listCodes(l.id).then(function (list) {
      state.codes = list;
      renderCodes();
    }).catch(function (e) {
      $('#codesList').innerHTML = '<p class="note err">مش قادر أقرأ الأكواد. ' +
        esc((e && e.message) || 'اتأكد إن قواعد الفايربيز اتنشرت.') + '</p>';
    });
  }

  function codeStatus(c) {
    if (c.revoked) return { cls: 'bad', txt: 'ملغي', extra: '' };
    if (c.usedBy) {
      return { cls: 'ok', txt: 'اتستخدم', extra: (c.usedByName ? ' — ' + c.usedByName : '') + (c.usedAt ? ' · ' + AH.fmtDay(c.usedAt) : '') };
    }
    if (c.shared) return { cls: 'wait', txt: 'مشترك', extra: ' — مفتوح لأي طالب يدخله' };
    return { cls: 'wait', txt: 'متاح', extra: '' };
  }

  function codeMessage(c) {
    var t = (state.codesFor && state.codesFor.title) || 'الحصة';
    return 'السلام عليكم' + (c.note ? ' ' + c.note : '') + '،\n' +
      'كود حصة «' + t + '»: ' + AH.prettyCode(c.id) + '\n' +
      'افتح المنصة، ادخل الحصة، واكتب الكود. الكود ده ليك انت لوحدك وبيشتغل مرة واحدة بس.';
  }

  function renderCodes() {
    var box = $('#codesList');
    if (!box) return;
    var list = state.codes || [];
    if (!list.length) {
      box.innerHTML = '<p class="note">مفيش أكواد للحصة دي لسه. دوس «اعمل كود جديد».';
      return;
    }
    box.innerHTML = list.map(function (c) {
      var st = codeStatus(c);
      return '<div class="item code-item" data-code="' + esc(c.id) + '">' +
        '<div class="n key">' + (c.revoked ? '×' : (c.usedBy ? '✓' : '🔑')) + '</div>' +
        '<div class="t"><b class="code-txt">' + esc(AH.prettyCode(c.id)) + '</b>' +
        '<span>' + (c.note ? 'لمين: ' + esc(c.note) + ' · ' : '') +
        '<em class="badge ' + st.cls + '">' + esc(st.txt) + '</em>' + esc(st.extra) + '</span></div>' +
        '<div class="ops">' +
        '<button class="btn btn-ghost btn-sm" type="button" data-ccopy="' + esc(c.id) + '">نسخ</button>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-cwa="' + esc(c.id) + '">واتساب</button>' +
        (c.revoked ? '' : '<button class="btn btn-ghost btn-sm" type="button" data-crev="' + esc(c.id) + '">إلغاء</button>') +
        '<button class="btn btn-danger btn-sm" type="button" data-cdel="' + esc(c.id) + '">حذف</button>' +
        '</div></div>';
    }).join('');

    $$('[data-ccopy]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        copyText(AH.prettyCode(b.getAttribute('data-ccopy'))).then(function () { toast('اتنسخ ✓'); });
      });
    });
    $$('[data-cwa]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-cwa'), c = null;
        (state.codes || []).forEach(function (x) { if (x.id === id) c = x; });
        if (!c) return;
        window.open('https://wa.me/?text=' + encodeURIComponent(codeMessage(c)), '_blank', 'noopener');
      });
    });
    $$('[data-crev]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-crev');
        if (!confirm('تلغي الكود ' + AH.prettyCode(id) + '؟ مش هيشتغل خلاص.')) return;
        AH.revokeCode(id).then(loadCodes).catch(function (e) { toast((e && e.message) || 'فشل.', 'err'); });
      });
    });
    $$('[data-cdel]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-cdel');
        if (!confirm('تحذف الكود ' + AH.prettyCode(id) + ' خالص؟')) return;
        AH.deleteCode(id).then(loadCodes).catch(function (e) { toast((e && e.message) || 'فشل.', 'err'); });
      });
    });
  }

  function wireCodes() {
    var card = $('#codesCard');
    if (!card || card.__wired) return;
    card.__wired = true;
    $('#cNew').addEventListener('click', function () {
      var l = state.codesFor;
      if (!l) return;
      if (!codesReady()) { toast('سجّل دخول بحسابك في تاب «الطلاب» الأول.', 'err'); return; }
      var btn = $('#cNew');
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بيعمل كود…';
      AH.createCode(l, { note: $('#cNote').value.trim(), shared: $('#cShared').value === '1' })
        .then(function (id) {
          toast('الكود الجديد: ' + AH.prettyCode(id) + ' ✓');
          $('#cNote').value = '';
          return loadCodes();
        }).catch(function (e) {
          toast((e && e.message) || 'مش قادر أعمل كود.', 'err');
        }).then(function () {
          btn.disabled = false; btn.textContent = 'اعمل كود جديد';
        });
    });
    $('#cClose').addEventListener('click', function () {
      card.classList.add('hidden');
      state.codesFor = null;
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
        GRADE_LABEL[gradeOf(x)] + ' · ' + n + (n === 1 ? ' سؤال' : ' أسئلة') +
        ' · النجاح <bdi>' + (x.pass == null ? 50 : x.pass) + '%</bdi>' +
        (x.minutes ? ' · ' + x.minutes + ' دقيقة' : '') +
        (x.shuffle === false ? '' : ' · لخبطة') +
        (x.strict === false ? ' · كل الأسئلة مرة واحدة' : ' · سؤال واحد + وقت') +
        (x.lecture ? ' · مرتبط بمحاضرة' : '') + '</span></div>' +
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
        '<textarea data-q="' + i + '" rows="2" placeholder="اكتب السؤال هنا">' + esc(q.q || '') + '</textarea>' +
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
      if (t.hasAttribute('data-q')) { var qi = +t.getAttribute('data-q'); if (!isNaN(qi) && state.qs[qi]) state.qs[qi].q = t.value; return; }
      if (t.hasAttribute('data-qwhy')) { var wi = +t.getAttribute('data-qwhy'); if (!isNaN(wi) && state.qs[wi]) state.qs[wi].why = t.value; return; }
      if (t.hasAttribute('data-qopt')) {
        var p = t.getAttribute('data-qopt').split('-');
        if (state.qs[+p[0]] && state.qs[+p[0]].options) state.qs[+p[0]].options[+p[1]] = t.value;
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
    var ep0 = $('#ePass'); if (ep0) ep0.value = 50;
    var em0 = $('#eMinutes'); if (em0) em0.value = '';
    var es0 = $('#eShuffle'); if (es0) es0.checked = true;
    var et0 = $('#eStrict'); if (et0) et0.checked = true;
    $('#exFormTitle').textContent = 'إضافة امتحان جديد';
    $('#eSave').textContent = 'حفظ الامتحان';
    $('#eCancel').classList.add('hidden');
    renderQs();
  }

  function editExam(i) {
    var x = state.exams[i];
    if (!x._q && !(x.questions || []).length && +x.qCount > 0) {
      toast('أسئلة الامتحان ده في الفايربيز — سجّل دخول المستر من تاب «الطلاب» الأول.', 'err');
      return;
    }
    state.editingExam = i;
    $('#eTitle').value = x.title || '';
    $('#eDesc').value = x.desc || '';
    var ep = $('#ePass'); if (ep) ep.value = (x.pass == null ? 50 : x.pass);
    var em = $('#eMinutes'); if (em) em.value = (x.minutes == null ? '' : x.minutes);
    var es = $('#eShuffle'); if (es) es.checked = (x.shuffle !== false);
    var et = $('#eStrict'); if (et) et.checked = (x.strict !== false);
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
      var pv = parseInt(($('#ePass') || {}).value, 10);
      item.pass = isNaN(pv) ? 50 : Math.max(0, Math.min(100, pv));
      var mv = parseInt(($('#eMinutes') || {}).value, 10);
      if (mv > 0) item.minutes = Math.max(1, Math.min(240, mv)); else delete item.minutes;
      item.shuffle = !($('#eShuffle') && $('#eShuffle').checked === false);
      item.strict = !($('#eStrict') && $('#eStrict').checked === false);
      item.questions = cleaned;
      if (idx != null) arr[idx] = item; else arr.push(item);

      var btn = $('#eSave');
      btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنحفظ…';
      $('#eProg').classList.remove('hidden');
      $('#eProg i').style.width = '55%';
      var canFs = !!(window.AH && AH.saveExamDoc && AH.enabled && AH.enabled() && AH.isAdmin());
      if (canFs) item._q = true;
      var fsOK = true;
      var pre = Promise.resolve();
      if (canFs) {
        pre = AH.saveExamDoc(item.id, Object.assign({}, item, { qCount: cleaned.length })).catch(function () {
          fsOK = false;
          toast('مش قادر أحفظ الأسئلة في الفايربيز — هتتحفظ في الملف العام.', 'err');
        });
      }
      pre.then(function () {
        var payload = (canFs && fsOK) ? jsonSafe(arr) : arr;
        return saveJSON('exams.json', { exams: payload }, (idx != null ? 'تعديل امتحان: ' : 'إضافة امتحان: ') + title);
      })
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

  window.AH_ADMIN = {
    getFile: function (p) { return getFile(p); },
    saveJSON: function (p, o, m) { return saveJSON(p, o, m); },
    toast: toast,
    cfg: function () { return CFG; },
    mergeExams: function () { return mergeExamDocs(); },
    reloadExams: function () { return loadAll(); }
  };

  function init() {
    loadCfg();
    wireGate(); wireTabs(); wireForm(); wireSettings(); wireExamForm(); syncExamGrade(); wireCodes();
    renderParts([{ title: '', url: '' }]);
    $('#pDate').value = todayISO();
    if (CFG) { showApp(); loadAll(); } else { showGate(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ==========================================================================
   تبويب الطلاب — الموافقات، المشاهدات، درجات الامتحانات
   ========================================================================== */
(function () {
  var AH = window.AH;
  if (!AH) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return AH.esc(s); }
  function el(id) { return document.getElementById(id); }

  var students = [], loaded = {}, pendingUnsub = null, started = false, booted = false;
  var EXAMS = {};

  function loadExams() {
    return fetch('exams.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (d) {
        EXAMS = {};
        (d.exams || []).forEach(function (x) { EXAMS[String(x.id)] = x; });
      }).catch(function () {});
  }

  /* --------------------------------------------------------------- render */
  function renderPending(list) {
    var box = el('stPending');
    if (!box) return;
    var badge = el('pendBadge');
    if (list === null) {
      box.innerHTML = '<p class="note err">مش قادر أقرأ الطلبات. جرّب تحديث الصفحة.</p>';
      return;
    }
    if (badge) { badge.textContent = list.length; badge.hidden = !list.length; }
    var cnt = el('stPendCount'); if (cnt) cnt.textContent = list.length;
    if (!list.length) { box.innerHTML = '<p class="note">مفيش طلبات مستنية دلوقتي.</p>'; return; }
    box.innerHTML = list.map(function (u) {
      return '<div class="item" data-pend="' + esc(u.uid) + '">' +
        '<div class="n">' + esc(String(u.name || '?').slice(0, 1)) + '</div>' +
        '<div class="t"><b>' + esc(u.name || 'بدون اسم') + '</b><span>' + esc(u.email || '') + ' · ' + esc(AH.fmtWhen(u.createdAt)) + '</span>' +
        (u.phone ? '<span dir="ltr">' + esc(u.phone) + '</span>' : '') + '</div>' +
        '<div class="ops"><button class="btn btn-gold btn-sm" data-ok type="button">موافق</button>' +
        '<button class="btn btn-danger btn-sm" data-no type="button">ارفض</button></div></div>';
    }).join('');
    $$('[data-ok]', box).forEach(function (b) { b.addEventListener('click', function () { decide(b, 'approved'); }); });
    $$('[data-no]', box).forEach(function (b) { b.addEventListener('click', function () { decide(b, 'rejected'); }); });
  }

  function decide(btn, status) {
    var row = btn.closest('[data-pend]');
    if (!row) return;
    var uid = row.getAttribute('data-pend');
    var ops = row.querySelector('.ops');
    ops.innerHTML = '<span class="note">لحظة…</span>';
    AH.setUserStatus(uid, status).then(function () {
      if (window.AH_ADMIN) AH_ADMIN.toast(status === 'approved' ? 'تمت الموافقة ✓' : 'اترفض.');
      loadStudents();
    }).catch(function (e) {
      if (window.AH_ADMIN) AH_ADMIN.toast((e && e.message) || 'مش قادر أنفّذ.', 'err');
      ops.innerHTML = '';
    });
  }

  function statusBadge(u) {
    if (u.status === 'approved') return '<span class="badge ok">مفعّل</span>';
    if (u.status === 'pending') return '<span class="badge wait">مستني</span>';
    if (u.status === 'deleted') return '<span class="badge bad">متشال</span>';
    return '<span class="badge bad">مرفوض</span>';
  }

  function renderStudents() {
    var box = el('stList');
    if (!box) return;
    var live = students.filter(function (u) { return u.status !== 'deleted'; });
    if (!live.length) { box.innerHTML = '<p class="note">لسه مفيش طلاب مسجلين.</p>'; renderDeleted(); return; }
    box.innerHTML = live.map(function (u) {
      return '<div class="stu" data-uid="' + esc(u.uid) + '">' +
        '<div class="stu-top">' +
        '<button class="stu-head" type="button">' +
        '<span class="av">' + esc(String(u.name || '?').slice(0, 1)) + '</span>' +
        '<span class="stu-main"><b>' + esc(u.name || 'بدون اسم') + '</b><span>' + esc(u.email || '') + ' · انضم ' + esc(AH.fmtDay(u.createdAt)) + '</span>' +
        (u.phone ? '<span class="stu-phone" dir="ltr">' + esc(u.phone) + '</span>' : '') + '</span>' +
        statusBadge(u) +
        '<span class="stu-sum" data-sum></span>' +
        '</button>' +
        '<button class="btn btn-danger btn-sm stu-del" type="button" data-delbtn title="مسح الطالب من المنصة">مسح</button>' +
        '</div>' +
        '<div class="stu-body" hidden></div></div>';
    }).join('');
    $$('.stu-head', box).forEach(function (h) {
      h.addEventListener('click', function () { toggle(h.parentNode.parentNode); });
    });
    $$('[data-delbtn]', box).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        var row = b.closest('.stu');
        if (!row) return;
        var uid = row.getAttribute('data-uid');
        var u = null;
        for (var i = 0; i < students.length; i++) { if (String(students[i].uid) === String(uid)) { u = students[i]; break; } }
        if (u) askDelete(u);
      });
    });
    renderDeleted();
  }

  /* ------------------------------------------------- الطلاب المتشالين */
  function renderDeleted() {
    var card = el('stDelCard'), box = el('stDelList'), cnt = el('stDelCount');
    if (!card || !box) return;
    var list = students.filter(function (u) { return u.status === 'deleted'; });
    if (cnt) cnt.textContent = list.length;
    if (!list.length) { card.classList.add('hidden'); box.innerHTML = ''; return; }
    card.classList.remove('hidden');
    box.innerHTML = list.map(function (u) {
      return '<div class="item" data-del="' + esc(u.uid) + '">' +
        '<div class="n">' + esc(String(u.name || '?').slice(0, 1)) + '</div>' +
        '<div class="t"><b>' + esc(u.name || 'بدون اسم') + '</b><span>' + esc(u.email || '') +
        (u.deletedAt ? ' · اتشال ' + esc(AH.fmtWhen(u.deletedAt)) : ' · متشال') + '</span></div>' +
        '<div class="ops"><button class="btn btn-ghost btn-sm" data-restore type="button">رجّعه</button></div></div>';
    }).join('');
    $$('[data-restore]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var row = b.closest('[data-del]');
        if (!row) return;
        var uid = row.getAttribute('data-del');
        b.disabled = true; b.textContent = 'لحظة…';
        AH.restoreStudent(uid).then(function () {
          if (window.AH_ADMIN) AH_ADMIN.toast('رجّعته ✓ — هيرجع يطلب موافقة من جديد');
          loadStudents(true);
        }).catch(function (e) {
          b.disabled = false; b.textContent = 'رجّعه';
          if (window.AH_ADMIN) AH_ADMIN.toast((e && e.message) || 'مش قادر أرجّعه.', 'err');
        });
      });
    });
  }

  /* ------------------------------------------------- مسح طالب (تأكيد) */
  var delTarget = null;

  function askDelete(u) {
    var m = el('delModal'), t = el('delText'), yes = el('delYes');
    if (!m || !t) return;
    delTarget = u;
    t.innerHTML = 'متأكد إنك عايز تمسح <b>' + esc(u.name || u.email || 'الطالب') + '</b>؟<br>' +
      'هيتشال من المنصة خالص، ومش هيقدر يدخل ولا يفتح أي حصة تاني، ومشاهداته ودرجاته هتتشال معاه. ' +
      'لو غلطت، هتلاقيه تحت في «الطلاب المتشالين» وتقدر ترجّعه.';
    if (yes) { yes.disabled = false; yes.textContent = 'امسح نهائي'; }
    m.classList.remove('hidden');
  }

  function closeDelete() {
    var m = el('delModal');
    if (m) m.classList.add('hidden');
    delTarget = null;
  }

  function doDelete() {
    if (!delTarget) return;
    var u = delTarget, yes = el('delYes');
    if (yes) { yes.disabled = true; yes.textContent = 'بمسح…'; }
    AH.deleteStudent(u.uid, u.name).then(function () {
      closeDelete();
      if (window.AH_ADMIN) AH_ADMIN.toast('اتمسح ✓ مش هيقدر يدخل تاني');
      loadStudents(true);
    }).catch(function (e) {
      if (yes) { yes.disabled = false; yes.textContent = 'امسح نهائي'; }
      if (window.AH_ADMIN) AH_ADMIN.toast((e && e.message) || 'مش قادر أمسح الطالب.', 'err');
    });
  }

  function summary(d) {
    var v = (d.views || []).length, r = (d.results || []).length, u = (d.unlocks || []).length;
    return v + ' جزء · ' + r + ' امتحان' + (u ? ' · ' + u + ' كود' : '');
  }

  function hasSheet(x) {
    return !!(x && x.answers && x.answers.length);
  }
  /* ورقة إجابة محاولة واحدة: كل سؤال، جاوب إيه، والصح إيه */
  function sheetHTML(x) {
    if (!hasSheet(x)) {
      return '<p class="note">المحاولة دي اتسجلت قبل ما نبدأ نحفظ الإجابات، فمفيش تفاصيل لكل سؤال — الدرجة والوقت بس.</p>';
    }
    return '<div class="anslist">' + x.answers.map(function (a, i) {
      var ok = !!(a && a.ok);
      var ans = a && a.a ? String(a.a) : '';
      return '<div class="ansrow ' + (ok ? 'is-ok' : 'is-no') + '">' +
        '<div class="ansq"><span class="ansn">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</span>' +
        '<span>' + esc((a && a.q) || '') + '</span></div>' +
        '<div class="ansa"><span class="k">جاوب:</span>' +
        (ans ? '<b>' + esc(ans) + '</b>' : '<b class="miss">مش متجاوب</b>') + '</div>' +
        (ok ? '' : '<div class="ansc"><span class="k">الصح:</span><b>' + esc((a && a.c) || '') + '</b></div>') +
        '<span class="ansmark">' + (ok ? '✓' : '✗') + '</span>' +
        '</div>';
    }).join('') + '</div>';
  }
  /* فتح وقفل ورقة الإجابة */
  function wireSheets(root) {
    if (!root) return;
    $$('.exam-row', root).forEach(function (row) {
      function flip() {
        var sh = row.nextElementSibling;
        if (!sh || !sh.classList.contains('stu-sheet')) return;
        sh.hidden = !sh.hidden;
        row.classList.toggle('open', !sh.hidden);
      }
      row.addEventListener('click', flip);
      row.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
      });
    });
  }

  function detailHTML(d, p) {
    var v = d.views || [], r = d.results || [], u = d.unlocks || [];
    p = p || {};
    var info = '<div class="stu-sec"><h4>بيانات الطالب</h4>' +
      '<div class="stu-row"><span class="stu-k">الاسم</span><span class="stu-v">' + esc(p.name || '—') + '</span></div>' +
      '<div class="stu-row"><span class="stu-k">الإيميل</span><span class="stu-v" dir="ltr">' + esc(p.email || '—') + '</span></div>' +
      '<div class="stu-row"><span class="stu-k">الموبايل</span><span class="stu-v" dir="ltr">' +
        (p.phone ? '<a href="tel:' + esc(p.phone) + '">' + esc(p.phone) + '</a>' : 'مش مسجل') + '</span></div></div>';
    var vh = v.length ? v.map(function (x) {
      var t = (x.lectureTitle || x.lectureId || 'محاضرة');
      var pt = x.partTitle ? ' — ' + x.partTitle : ' — الجزء ' + ((+x.part || 0) + 1);
      return '<div class="stu-row"><span class="stu-k">' + esc(t) + esc(pt) + '</span>' +
        '<span class="stu-v">' + (+x.count || 0) + ' من ' + AH.maxViews + ' · آخر مرة ' + esc(AH.fmtWhen(x.lastAt)) + '</span></div>';
    }).join('') : '<p class="note">لسه مفتحش أي جزء.</p>';
    var rh = r.length ? r.map(function (x) {
      var a = AH.toDate(x.startedAt), b = AH.toDate(x.finishedAt);
      var dur = (a && b) ? Math.round((b.getTime() - a.getTime()) / 1000) : null;
      var exDef = EXAMS[String(x.examId)] || {};
      var need = AH.passMark(exDef);
      var pct = (+x.total ? Math.round((+x.correct / +x.total) * 100) : 0);
      var okMark = pct >= need;
      return '<div class="stu-row exam-row" role="button" tabindex="0">' +
        '<span class="stu-k">' + esc(x.examTitle || x.examId || 'امتحان') +
        ' <span class="badge ' + (okMark ? 'ok' : 'wait') + '">' + (okMark ? 'عدّى' : 'لسه <bdi>' + need + '%</bdi>') + '</span></span>' +
        '<span class="stu-v"><b>' + (+x.correct || 0) + '/' + (+x.total || 0) + '</b>' +
        ' · بدأ ' + esc(AH.fmtClock(x.startedAt)) + ' · خلّص ' + esc(AH.fmtClock(x.finishedAt)) +
        (dur != null ? ' · ' + esc(AH.fmtMinutes(dur)) : '') +
        ' · ' + esc(AH.fmtDay(x.finishedAt)) + '</span>' +
        '<span class="caret">' + (hasSheet(x) ? '▾' : '') + '</span></div>' +
        '<div class="stu-sheet" hidden>' + sheetHTML(x) + '</div>';
    }).join('') : '<p class="note">لسه محلش أي امتحان.</p>';
    var uh = u.length ? u.map(function (x) {
      return '<div class="stu-row"><span class="stu-k">' + esc(x.lectureTitle || x.lectureId || 'محاضرة') +
        ' <span class="badge ok">فتحة ' + (+x.round || 1) + '</span></span>' +
        '<span class="stu-v">كود <bdi>' + esc(AH.prettyCode(x.code || '')) + '</bdi> · ' + esc(AH.fmtWhen(x.at)) + '</span></div>';
    }).join('') : '<p class="note">لسه مفتحش أي حصة بكود.</p>';
    return info +
      '<div class="stu-sec"><h4>حصص فتحها بكود <span>' + u.length + '</span></h4>' + uh + '</div>' +
      '<div class="stu-sec"><h4>المشاهدات <span>' + v.length + '</span></h4>' + vh + '</div>' +
      '<div class="stu-sec"><h4>الامتحانات <span>' + r.length + '</span></h4>' + rh + '</div>';
  }

  function toggle(stu) {
    var body = stu.querySelector('.stu-body');
    var uid = stu.getAttribute('data-uid');
    if (!body) return;
    if (!body.hidden) { body.hidden = true; stu.classList.remove('open'); return; }
    body.hidden = false; stu.classList.add('open');
    var prof = null;
    for (var i = 0; i < students.length; i++) { if (String(students[i].uid) === String(uid)) { prof = students[i]; break; } }
    if (loaded[uid]) { body.innerHTML = detailHTML(loaded[uid], prof); wireSheets(body); return; }
    body.innerHTML = '<p class="note">بجيب البيانات…</p>';
    AH.studentData(uid).then(function (d) {
      loaded[uid] = d;
      body.innerHTML = detailHTML(d, prof);
      wireSheets(body);
      var sum = stu.querySelector('[data-sum]');
      if (sum) sum.textContent = summary(d);
    }).catch(function () {
      body.innerHTML = '<p class="note err">مش قادر أقرأ بيانات الطالب.</p>';
    });
  }

  function loadStudents(force) {
    var box = el('stList');
    if (!box) return;
    if (!students.length || force) box.innerHTML = '<p class="note">بجيب الطلاب…</p>';
    loaded = {};
    AH.listStudents().then(function (list) {
      students = list;
      renderStudents();
    }).catch(function () {
      box.innerHTML = '<p class="note err">مش قادر أقرأ الطلاب. اتأكد من صلاحيات Firestore.</p>';
    });
  }

  function loadAll() {
    var btn = el('stAll');
    if (!students.length) { if (window.AH_ADMIN) AH_ADMIN.toast('مفيش طلاب.', 'err'); return; }
    var i = 0;
    if (btn) { btn.disabled = true; btn.textContent = 'بجيب… 0/' + students.length; }
    function next() {
      if (i >= students.length) {
        if (btn) { btn.disabled = false; btn.textContent = 'اعرض بيانات كل الطلاب'; }
        if (window.AH_ADMIN) AH_ADMIN.toast('تم ✓');
        return;
      }
      var u = students[i];
      if (btn) btn.textContent = 'بجيب… ' + (i + 1) + '/' + students.length;
      AH.studentData(u.uid).then(function (d) {
        loaded[u.uid] = d;
        var stu = $('.stu[data-uid="' + u.uid + '"]');
        if (stu) {
          var body = stu.querySelector('.stu-body');
          if (body && !body.hidden) { body.innerHTML = detailHTML(d, u); wireSheets(body); }
          var sum = stu.querySelector('[data-sum]');
          if (sum) sum.textContent = summary(d);
        }
      }).catch(function () {}).then(function () { i++; next(); });
    }
    next();
  }

  /* ------------------------------------------------ links to Firestore */
  function countUnsecure() {
    var note = el('stSecure');
    var A = window.AH_ADMIN;
    if (!A || !A.cfg()) { if (note) note.textContent = 'سجّل دخول GitHub الأول (من تاب المحاضرات).'; return; }
    if (note) note.textContent = 'بشوف المحاضرات…';
    A.getFile('lectures.json').then(function (f) {
      if (!f) { if (note) note.textContent = 'مفيش lectures.json.'; return; }
      var list = (JSON.parse(f.text).lectures) || [];
      var open = list.filter(function (l) {
        return (Array.isArray(l.videos) && l.videos.length) || l.video;
      }).length;
      if (note) {
        note.className = 'note';
        note.textContent = open
          ? ('فيه ' + open + ' محاضرة لينكاتها لسه في الملف العام (أي حد يقدر يشوفها من GitHub). دوس الزرار ده مرة واحدة.')
          : 'تمام — كل لينكات المحاضرات بقت في الفايربيز.';
      }
    }).catch(function () { if (note) note.textContent = 'مش قادر أقرأ lectures.json.'; });
  }

  function countExamDocs() {
    var note = el('stSecureExamsNote');
    var A = window.AH_ADMIN;
    if (!note) return;
    if (!A || !A.cfg()) { note.textContent = 'سجّل دخول GitHub الأول (من تاب المحاضرات).'; return; }
    if (!(AH.listExams)) { note.textContent = ''; return; }
    note.textContent = 'بشوف الامتحانات…';
    A.getFile('exams.json').then(function (f) {
      if (!f) { note.textContent = 'مفيش exams.json.'; return; }
      var list = (JSON.parse(f.text).exams) || [];
      var open = list.filter(function (x) { return (x.questions || []).length; }).length;
      note.className = 'note';
      note.textContent = open
        ? ('فيه ' + open + ' امتحان أسئلته لسه في الملف العام. دوس الزرار مرة واحدة.')
        : 'تمام — أسئلة كل الامتحانات بقت في الفايربيز.';
    }).catch(function () { note.textContent = 'مش قادر أقرأ exams.json.'; });
  }

  function secureExamQuestions() {
    var A = window.AH_ADMIN;
    if (!A || !A.cfg()) { AH_ADMIN.toast('سجّل دخول GitHub الأول.', 'err'); return; }
    if (!(window.AH && AH.saveExamDoc && AH.enabled && AH.enabled() && AH.isAdmin())) {
      AH_ADMIN.toast('سجّل دخول المستر الأول (فوق في نفس الصفحة).', 'err'); return;
    }
    if (!confirm('هننقل أسئلة كل الامتحانات للفايربيز ونشيلها من الملف العام. نكمل؟')) return;
    var note = el('stSecureExamsNote'), btn = el('stSecureExams');
    if (btn) { btn.disabled = true; btn.textContent = 'بنقل…'; }
    if (note) { note.className = 'note'; note.textContent = 'بجيب الامتحانات…'; }
    var moved = 0, empty = 0;
    A.getFile('exams.json').then(function (f) {
      if (!f) throw new Error('مفيش exams.json في الريبو.');
      var data = JSON.parse(f.text);
      var list = data.exams || [];
      var chain = Promise.resolve();
      list.forEach(function (x) {
        chain = chain.then(function () {
          var qs = x.questions || [];
          if (!qs.length) { empty++; x.qCount = +x.qCount || 0; return; }
          if (note) note.textContent = 'بنقل: ' + (x.title || x.id) + '…';
          return AH.saveExamDoc(x.id, x).then(function () {
            moved++;
            x.qCount = qs.length;
            delete x.questions;
          });
        });
      });
      return chain.then(function () {
        return A.saveJSON('exams.json', { exams: list }, 'نقل أسئلة الامتحانات للفايربيز');
      });
    }).then(function () {
      if (note) note.textContent = 'تم: ' + moved + ' امتحان اتأمّن' + (empty ? '، و' + empty + ' مفيش فيه أسئلة' : '') + '.';
      AH_ADMIN.toast('تم ✓');
      if (AH_ADMIN.reloadExams) AH_ADMIN.reloadExams();
    }).catch(function (e) {
      if (note) note.textContent = (e && e.message) || 'فشل.';
      AH_ADMIN.toast((e && e.message) || 'فشل.', 'err');
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'انقل أسئلة الامتحانات للفايربيز'; }
    });
  }

  function secureVideos() {
    var A = window.AH_ADMIN;
    if (!A || !A.cfg()) { AH_ADMIN.toast('سجّل دخول GitHub الأول.', 'err'); return; }
    if (!confirm('هننقل لينكات كل المحاضرات للفايربيز ونشيلها من الملف العام. نكمل؟')) return;
    var note = el('stSecure'), btn = el('stSecureGo');
    if (btn) { btn.disabled = true; btn.textContent = 'بنقل…'; }
    if (note) { note.className = 'note'; note.textContent = 'بجيب قائمة المحاضرات…'; }
    var moved = 0, skip = 0;
    A.getFile('lectures.json').then(function (f) {
      if (!f) throw new Error('مفيش lectures.json في الريبو.');
      var data = JSON.parse(f.text);
      var list = data.lectures || [];
      var chain = Promise.resolve();
      list.forEach(function (l) {
        chain = chain.then(function () {
          var videos = Array.isArray(l.videos) && l.videos.length
            ? l.videos
            : (l.video ? [{ title: '', url: l.video }] : []);
          if (!videos.length) { skip++; return; }
          if (note) note.textContent = 'بنقل: ' + (l.title || l.id) + '…';
          return AH.saveLectureMedia(l.id, { videos: videos, video: l.video || '', access: l.access === 'code' ? 'code' : 'open' }).then(function () {
            moved++;
            l.parts = videos.length;
            delete l.videos;
            l.video = '';
          });
        });
      });
      return chain.then(function () {
        return A.saveJSON('lectures.json', { lectures: list }, 'نقل لينكات الحصص للفايربيز');
      });
    }).then(function () {
      if (note) note.textContent = 'تم: ' + moved + ' محاضرة اتأمنت' + (skip ? '، و' + skip + ' ملهاش لينكات' : '') + '.';
      AH_ADMIN.toast('تم ✓');
    }).catch(function (e) {
      if (note) note.textContent = (e && e.message) || 'فشل.';
      AH_ADMIN.toast((e && e.message) || 'فشل.', 'err');
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = 'انقل اللينكات للفايربيز'; }
    });
  }

  /* ---------------------------------------------------------------- state */
  function showSignin(msg, disabled) {
    el('stSignin').classList.remove('hidden');
    el('stApp').classList.add('hidden');
    var n = el('stSigninNote');
    if (n) { n.textContent = msg || ''; n.className = 'note' + (msg ? ' err' : ''); }
    var f = el('stForm');
    if (f) {
      $$('input, button', f).forEach(function (x) {
        if (x.id === 'stOutTop') return;
        x.disabled = !!disabled;
      });
    }
    var out = el('stOutTop');
    if (out) out.hidden = !AH.state.user;
  }

  function showApp() {
    el('stSignin').classList.add('hidden');
    el('stApp').classList.remove('hidden');
  }

  function onState(st) {
    if (!el('stSignin')) return;
    if (!AH.enabled || !AH.enabled()) {
      showSignin('الحسابات محتاجة إعدادات Firebase في ملف firebase-config.js (لازم تحطها الأول).', true);
      return;
    }
    if (!st.ready) return;
    if (st.error === 'noconfig') { showSignin('الحسابات محتاجة إعدادات Firebase في ملف firebase-config.js.', true); return; }
    if (!st.user) { showSignin('', false); return; }
    if (!AH.isAdmin()) {
      showSignin('الإيميل ده (' + st.user.email + ') مش إيميل المستر. اخرج وسجّل بإيميلك إنت.', true);
      return;
    }
    showApp();
    start();
  }

  function start() {
    if (started) return;
    started = true;
    var who = el('stWho');
    if (who) {
      who.innerHTML = 'داخل كـ <b>' + esc(AH.state.user.email) + '</b> · <a href="#" id="stOut">خروج من الحساب</a>';
      var out = document.getElementById('stOut');
      if (out) out.addEventListener('click', function (e) { e.preventDefault(); AH.signOut(); location.reload(); });
    }
    pendingUnsub = AH.watchPending(renderPending);
    loadExams().then(loadStudents, loadStudents);
    if (window.AH_ADMIN && AH_ADMIN.mergeExams) AH_ADMIN.mergeExams();
    countExamDocs();
    var rl = el('stReload'); if (rl) rl.addEventListener('click', function () { loadStudents(true); countUnsecure(); });
    var dYes = el('delYes'); if (dYes) dYes.addEventListener('click', doDelete);
    var dNo = el('delNo'); if (dNo) dNo.addEventListener('click', closeDelete);
    var dM = el('delModal');
    if (dM) dM.addEventListener('click', function (e) { if (e.target === dM) closeDelete(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDelete(); });
    var all = el('stAll'); if (all) all.addEventListener('click', loadAll);
    var go = el('stSecureGo'); if (go) go.addEventListener('click', secureVideos);
    var gx = el('stSecureExams'); if (gx) gx.addEventListener('click', secureExamQuestions);
    countUnsecure();
  }

  function init() {
    if (booted) return;
    booted = true;
    var form = el('stForm');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = el('stEmail').value.trim(), pass = el('stPass').value;
      var btn = el('stGo'), note = el('stSigninNote');
      if (!email || !pass) { if (note) { note.textContent = 'اكتب الإيميل والباسورد.'; note.className = 'note err'; } return; }
      btn.disabled = true; btn.textContent = 'بيدخل…';
      AH.signIn(email, pass).then(function () {
        btn.disabled = false; btn.textContent = 'دخول';
      }).catch(function (err) {
        btn.disabled = false; btn.textContent = 'دخول';
        if (note) { note.textContent = AH.authError(err); note.className = 'note err'; }
      });
    });
    var top = el('stOutTop');
    if (top) top.addEventListener('click', function () { AH.signOut(); location.reload(); });
    AH.on(onState);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
