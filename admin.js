/* لوحة تحكم الموقع — بتحفظ التعديلات مباشرة على GitHub */
(function () {
  var KEY = 'ah-admin-cfg-v1';
  var API = 'https://api.github.com';
  var CFG = null;
  var state = { lectures: [], site: null, editing: null };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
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
    return Promise.all([getFile('lectures.json'), getFile('site.json')]).then(function (r) {
      state.lectures = r[0] ? (JSON.parse(r[0].text).lectures || []) : [];
      state.site = r[1] ? JSON.parse(r[1].text) : {};
      renderLectures(); fillSettings();
    }).catch(function (e) { toast(e.message || 'مش قادر أقرأ ملفات الموقع.', 'err'); });
  }

  /* ---------- lectures ---------- */
  function renderLectures() {
    var box = $('#lecList');
    if (!state.lectures.length) {
      box.innerHTML = '<p class="hint" style="margin:0">مفيش محاضرات لسه. ضيف أول واحدة من الفورم اللي فوق.</p>';
      return;
    }
    box.innerHTML = state.lectures.map(function (l, i) {
      var hasPdf = !!l.pdf, hasVid = !!l.video;
      return '<div class="item"><div class="n">' + (i + 1 < 10 ? '0' : '') + (i + 1) + '</div>' +
        '<div class="t"><b>' + esc(l.title || 'بدون عنوان') + '</b><span>' +
        (l.date ? esc(arDate(l.date)) : 'بدون تاريخ') +
        (hasVid ? ' · حصة ✓' : ' · مفيش لينك حصة') +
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
    $('#pDate').value = todayISO();
    $('#formTitle').textContent = 'إضافة محاضرة جديدة';
    $('#pCancel').classList.add('hidden');
    $('#pSave').textContent = 'حفظ المحاضرة';
  }
  function editLecture(i) {
    var l = state.lectures[i];
    state.editing = i;
    $('#pTitle').value = l.title || '';
    $('#pDesc').value = l.desc || '';
    $('#pVideo').value = l.video || '';
    $('#pDate').value = l.date || todayISO();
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
    $('#lecForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var title = $('#pTitle').value.trim();
      var video = $('#pVideo').value.trim();
      if (!title) { toast('اكتب عنوان المحاضرة.', 'err'); return; }
      if (video && !/^https?:\/\//i.test(video)) { toast('لينك الحصة لازم يبدأ بـ https://', 'err'); return; }
      var fileInput = $('#pFile'), file = fileInput.files && fileInput.files[0];
      var btn = $('#pSave'), idx = state.editing, arr = state.lectures.slice();
      var item = idx != null ? Object.assign({}, arr[idx]) : { id: 'lec-' + Date.now() };
      item.title = title;
      item.desc = $('#pDesc').value.trim();
      item.video = video;
      item.date = $('#pDate').value || todayISO();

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

  function init() {
    loadCfg();
    wireGate(); wireTabs(); wireForm(); wireSettings();
    $('#pDate').value = todayISO();
    if (CFG) { showApp(); loadAll(); } else { showGate(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
