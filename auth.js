/* ==========================================================================
   Eng. Adel Hossam — accounts & access
   الحسابات والقفل: Firebase Auth + Firestore
   لازم يتحمّل قبل site.js / exams.js / admin.js
   ========================================================================== */
(function () {
  var CFG = window.AH_CONFIG || {};
  var FB = CFG.firebase || {};
  var AH = (window.AH = window.AH || {});

  AH.config = CFG;
  AH.adminEmail = String(CFG.adminEmail || '').trim().toLowerCase();
  AH.viewSeconds = +CFG.viewSeconds > 0 ? Math.round(+CFG.viewSeconds) : 180;
  AH.maxViews = +CFG.maxViews > 0 ? Math.round(+CFG.maxViews) : 3;

  var SDK = [
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth-compat.js',
    'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
  ];

  /* ---------------------------------------------------------------- state */
  var state = { ready: false, error: '', user: null, profile: null, status: 'signedout' };
  AH.state = state;
  AH.auth = null;
  AH.db = null;

  var listeners = [];
  AH.on = function (fn) {
    listeners.push(fn);
    if (state.ready) { try { fn(state); } catch (e) {} }
  };
  function emit() {
    listeners.forEach(function (fn) { try { fn(state); } catch (e) {} });
  }

  AH.isAdmin = function () {
    return !!(state.user && AH.adminEmail && String(state.user.email || '').toLowerCase() === AH.adminEmail);
  };
  AH.isApproved = function () { return AH.isAdmin() || state.status === 'approved'; };
  AH.uid = function () { return state.user ? state.user.uid : ''; };
  AH.profile = function () { return state.profile || null; };
  AH.enabled = function () { return !!(AH.db && AH.auth); };
  AH.signedOut = function () { return !state.user; };

  /* --------------------------------------------------------------- utils */
  AH.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  AH.toDate = function (v) {
    if (!v) return null;
    if (v instanceof Date) return v;
    if (typeof v.toDate === 'function') { try { return v.toDate(); } catch (e) { return null; } }
    if (typeof v === 'number') return new Date(v);
    var d = new Date(v);
    return isNaN(d) ? null : d;
  };
  AH.fmtWhen = function (v) {
    var d = AH.toDate(v);
    if (!d) return '—';
    try {
      return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d);
    } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
  };
  AH.fmtDay = function (v) {
    var d = AH.toDate(v);
    if (!d) return '—';
    try {
      return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
    } catch (e) { return d.toISOString().slice(0, 10); }
  };
  AH.fmtClock = function (v) {
    var d = AH.toDate(v);
    if (!d) return '—';
    try { return new Intl.DateTimeFormat('ar-EG', { hour: '2-digit', minute: '2-digit' }).format(d); }
    catch (e) { return d.toTimeString().slice(0, 5); }
  };
  AH.fmtMinutes = function (seconds) {
    var s = Math.max(0, Math.round(+seconds || 0));
    var m = Math.floor(s / 60), r = s % 60;
    if (m <= 0) return r + ' ثانية';
    return m + ' دقيقة' + (r ? ' و' + r + ' ثانية' : '');
  };
  AH.clock = function (seconds) {
    var s = Math.max(0, Math.round(+seconds || 0));
    var m = Math.floor(s / 60), r = s % 60;
    return m + ':' + (r < 10 ? '0' + r : r);
  };

  /* ------------------------------------------------------------- booting */
  function configOK() {
    return !!(FB.apiKey && FB.projectId &&
      String(FB.apiKey).indexOf('PASTE') !== 0 &&
      String(FB.projectId).indexOf('PASTE') !== 0);
  }

  function loadScript(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }

  var profileUnsub = null;
  var creating = false;

  function watchProfile(user) {
    if (profileUnsub) { try { profileUnsub(); } catch (e) {} profileUnsub = null; }
    var ref = AH.db.collection('users').doc(user.uid);
    profileUnsub = ref.onSnapshot(function (snap) {
      var data = snap.exists ? snap.data() : null;
      /* المستر: لو مفيش ملف ليه، نعمله مرة واحدة */
      if (!data && AH.isAdmin() && !creating) {
        creating = true;
        ref.set({
          name: 'المستر عادل', email: String(user.email || ''), status: 'approved',
          createdAt: AH.serverTimestamp()
        }).catch(function () {}).then(function () { creating = false; });
      }
      state.profile = data;
      state.status = AH.isAdmin() ? 'approved' : ((data && data.status) || 'pending');
      state.ready = true;
      emit();
    }, function (err) {
      state.error = 'profile';
      state.ready = true;
      emit();
    });
  }

  function boot() {
    if (!configOK()) { state.ready = true; state.error = 'noconfig'; emit(); return Promise.resolve(); }
    var chain = Promise.resolve();
    if (!(window.firebase && typeof window.firebase.initializeApp === 'function')) {
      SDK.forEach(function (src) { chain = chain.then(function () { return loadScript(src); }); });
    }
    return chain.then(function () {
      if (!window.firebase.apps.length) window.firebase.initializeApp(FB);
      AH.auth = window.firebase.auth();
      AH.db = window.firebase.firestore();
      AH.serverTimestamp = function () { return window.firebase.firestore.FieldValue.serverTimestamp(); };
      AH.stamp = function (d) { return window.firebase.firestore.Timestamp.fromDate(d); };
      AH.auth.onAuthStateChanged(function (u) {
        state.user = u || null;
        if (!u) {
          if (profileUnsub) { try { profileUnsub(); } catch (e) {} profileUnsub = null; }
          state.profile = null; state.status = 'signedout'; state.ready = true; emit();
          return;
        }
        watchProfile(u);
      });
    }).catch(function (e) {
      state.error = 'boot';
      state.ready = true;
      emit();
    });
  }

  AH.ready = boot();

  /* --------------------------------------------------------- auth actions */
  var ERR = {
    'auth/invalid-email': 'الإيميل مش مكتوب صح.',
    'auth/missing-email': 'اكتب الإيميل الأول.',
    'auth/user-not-found': 'الإيميل ده مش مسجل. لو أول مرة، اختار «حساب جديد».',
    'auth/wrong-password': 'الباسورد غلط.',
    'auth/invalid-credential': 'الإيميل أو الباسورد غلط.',
    'auth/invalid-login-credentials': 'الإيميل أو الباسورد غلط.',
    'auth/email-already-in-use': 'الإيميل ده معمول بيه حساب قبل كده. اختار «دخول».',
    'auth/weak-password': 'الباسورد قصير — ٦ حروف على الأقل.',
    'auth/missing-password': 'اكتب الباسورد.',
    'auth/too-many-requests': 'محاولات كتير غلط. استنى شوية وجرّب تاني.',
    'auth/network-request-failed': 'النت واقع. جرّب تاني.',
    'auth/operation-not-allowed': 'التسجيل بالإيميل مش مفعّل في Firebase — المستر لازم يفعّله من Console ← Authentication ← Sign-in method.',
    'auth/admin-restricted-operation': 'التسجيل مقفول من إعدادات Firebase.'
  };
  function authError(e) {
    var code = (e && e.code) || '';
    if (ERR[code]) return ERR[code];
    if (code === 'permission-denied') return 'مش مسموح. جرّب تعمل تحديث للصفحة.';
    if (code === 'unavailable') return 'مش قادر أوصل للسيرفر. اتأكد من النت.';
    return (e && e.message) || 'حصلت مشكلة. جرّب تاني.';
  }
  AH.authError = authError;

  AH.signUp = function (name, email, pass, phone) {
    name = String(name || '').trim();
    email = String(email || '').trim();
    var ph = String(phone || '').replace(/[^\d]/g, '');
    creating = true;
    return AH.auth.createUserWithEmailAndPassword(email, pass).then(function (cred) {
      var isTeacher = !!AH.adminEmail && email.toLowerCase() === AH.adminEmail;
      var doc = {
        name: name || email.split('@')[0],
        email: email,
        status: isTeacher ? 'approved' : 'pending',
        createdAt: AH.serverTimestamp()
      };
      if (ph) doc.phone = ph;
      var ref = AH.db.collection('users').doc(cred.user.uid);
      return ref.set(doc).catch(function (e) {
        /* لو القواعد رفضت خانة الموبايل لأي سبب، نسجّل الحساب من غيرها
           بدل ما نضيّع التسجيل كله */
        if (!ph || !e || e.code !== 'permission-denied') throw e;
        delete doc.phone;
        return ref.set(doc);
      });
    }).then(function () {
      creating = false;
      return true;
    }, function (e) {
      creating = false;
      /* الحساب اتعمل والملف لأ — نسجّله كـ pending بدل ما نسيبه معلق */
      throw e;
    });
  };

  AH.signIn = function (email, pass) {
    return AH.auth.signInWithEmailAndPassword(String(email || '').trim(), pass);
  };
  AH.signOut = function () { return AH.auth.signOut(); };
  AH.resetPassword = function (email) { return AH.auth.sendPasswordResetEmail(String(email || '').trim()); };

  /* ------------------------------------------------------------ header chip */
  function paintChips() {
    var chips = document.querySelectorAll('[data-authchip]');
    if (!chips.length || !state.ready) return;
    var known = AH.isApproved() || state.status === 'pending' || state.status === 'rejected';
    var nm = (state.profile && state.profile.name) || (state.user && state.user.email) || '';
    chips.forEach(function (a) {
      var b = a.querySelector('b');
      if (known) {
        a.classList.add('on');
        if (b) b.textContent = String(nm || '\u062d\u0633\u0627\u0628\u064a').split(' ')[0];
        a.setAttribute('title', '\u062d\u0633\u0627\u0628\u064a \u2014 ' + nm);
      } else {
        a.classList.remove('on');
        if (b) b.textContent = '\u062f\u062e\u0648\u0644';
        a.setAttribute('title', '\u062f\u062e\u0648\u0644');
      }
    });
  }
  /* لينك «تقدمي» في الهيدر — للطالب المتوافق عليه بس، ومش للمستر */
  function paintProgressLink() {
    var nav = document.querySelector('.topnav');
    if (!nav) return;
    var link = nav.querySelector('[data-progress-link]');
    var want = !!(window.AH && AH.isApproved && AH.isApproved() && AH.isAdmin && !AH.isAdmin());
    if (want && !link) {
      link = document.createElement('a');
      link.className = 'prog-link';
      link.href = 'progress.html';
      link.setAttribute('data-progress-link', '');
      link.setAttribute('title', '\u062a\u0642\u062f\u0645\u064a');
      link.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 4-6"/></svg><b>\u062a\u0642\u062f\u0645\u064a</b>';
      var chip = nav.querySelector('[data-authchip]');
      nav.insertBefore(link, chip || null);
    } else if (!want && link && link.parentNode) {
      link.parentNode.removeChild(link);
    }
  }
  AH.on(paintChips);
  AH.on(paintProgressLink);

  /* --------------------------------------------------------------- icons */
  var IC = {
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5S20 17 20 21"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 5 5L20 6"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 2.5 20h19z"/><path d="M12 10v4"/><path d="M12 17.5v.01"/></svg>'
  };
  AH.icon = IC;

  /* ----------------------------------------------------------------- gate */
  function wrapHTML(inner) { return '<div class="gate-card">' + inner + '</div>'; }

  function loadingHTML() {
    return wrapHTML('<div class="gate-spin" aria-hidden="true"></div><h2>لحظة…</h2><p class="gate-sub">بنجهّز حسابك.</p>');
  }
  function noconfigHTML() {
    return wrapHTML('<div class="gate-ico">' + IC.warn + '</div>' +
      '<h2>المنصة لسه مش متظبطة</h2>' +
      '<p class="gate-sub">الحسابات محتاجة إعدادات Firebase في ملف <code>firebase-config.js</code>. المستر بيعملها دلوقتي.</p>');
  }
  function signedOutHTML() {
    return wrapHTML(
      '<div class="gate-ico">' + IC.lock + '</div>' +
      '<h2>المنصة دي للطلبة المسجلين</h2>' +
      '<p class="gate-sub">اعمل حساب بإيميلك، والمستر هيوافق عليه، وبعدها الحصص تفتحلك.</p>' +
      '<div class="gate-tabs"><button type="button" data-gate-mode="in" class="on">دخول</button><button type="button" data-gate-mode="up">حساب جديد</button></div>' +
      '<form class="gate-form" data-gate-form novalidate>' +
      '<label data-gate-only="up" for="gateName">اسمك</label>' +
      '<input id="gateName" name="name" type="text" autocomplete="name" placeholder="اسمك زي ما المستر يناديك" data-gate-only="up">' +
      '<label for="gateEmail">الإيميل</label>' +
      '<input id="gateEmail" name="email" type="email" autocomplete="email" placeholder="you@example.com" required>' +
      '<label for="gatePass">الباسورد</label>' +
      '<input id="gatePass" name="pass" type="password" autocomplete="current-password" placeholder="٦ حروف على الأقل" required>' +
      '<label data-gate-only="up" for="gatePhone">رقم الموبايل (واتساب)</label>' +
      '<input id="gatePhone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx" maxlength="15" data-gate-only="up">' +
      '<div class="gate-err" data-gate-err hidden></div>' +
      '<button class="btn btn-gold" type="submit" data-gate-go>دخول</button>' +
      '</form>' +
      '<p class="gate-note">لو نسيت الباسورد، كلّم المستر على واتساب وهو بيغيّرهولك.</p>');
  }
  function pendingHTML(p) {
    var name = (p && p.name) ? p.name : '';
    return wrapHTML(
      '<div class="gate-ico wait">' + IC.clock + '</div>' +
      '<h2>حسابك مستني موافقة المستر</h2>' +
      '<p class="gate-sub">' + (name ? 'أهلاً <b>' + AH.esc(name) + '</b>. ' : '') +
      'حسابك اتسجل خلاص، وباقي إن المستر يوافق عليه. الصفحة دي هتتحدث لوحدها أول ما يوافق — سيبها مفتوحة.</p>' +
      '<div class="gate-meta">' + AH.esc((p && p.email) || '') + '</div>' +
      '<div class="gate-actions"><button class="btn btn-ghost" type="button" data-gate-refresh>تحديث الحالة</button>' +
      '<a class="btn btn-ghost" href="#" data-gate-wa>كلّم المستر</a></div>' +
      '<button class="gate-out" type="button" data-gate-out>خروج من الحساب</button>');
  }
  function rejectedHTML(p) {
    return wrapHTML(
      '<div class="gate-ico bad">' + IC.x + '</div>' +
      '<h2>حسابك مش مفعّل</h2>' +
      '<p class="gate-sub">المستر مش موافق على الحساب ده. لو فيه لبس، كلّمه على واتساب وهو هيظبطها.</p>' +
      '<div class="gate-meta">' + AH.esc((p && p.email) || '') + '</div>' +
      '<div class="gate-actions"><a class="btn btn-gold" href="#" data-gate-wa>كلّم المستر</a></div>' +
      '<button class="gate-out" type="button" data-gate-out>خروج من الحساب</button>');
  }
  function deletedHTML(p) {
    return wrapHTML(
      '<div class="gate-ico bad">' + IC.x + '</div>' +
      '<h2>الحساب ده اتشال من المنصة</h2>' +
      '<p class="gate-sub">الحساب ده مش موجود على المنصة خلاص، ومش هتقدر تفتح أي حصة أو امتحان بيه. ' +
      'لو عايز ترجع تاني، كلّم المستر عادل على واتساب وهو هيظبط وضعك.</p>' +
      '<div class="gate-meta">' + AH.esc((p && p.email) || '') + '</div>' +
      '<div class="gate-actions"><a class="btn btn-gold" href="#" data-gate-wa>كلّم المستر</a></div>' +
      '<button class="gate-out" type="button" data-gate-out>خروج من الحساب</button>');
  }

  function waLink(el) {
    if (!el) return;
    var num = '';
    try {
      var s = window.__siteSettings;
      if (s && s.whatsapp) num = String(s.whatsapp).replace(/[^\d]/g, '');
    } catch (e) {}
    el.href = 'https://wa.me/' + (num || '201283858059') + '?text=' + encodeURIComponent('السلام عليكم يا هندسة، جاي من الموقع بخصوص حسابي');
    el.target = '_blank'; el.rel = 'noopener';
  }

  /* يبني بوابة الدخول جوه عنصر، وينادي onApproved لما الحساب يبقى مقبول.
     لو Firebase مش متظبط، بينادي onApproved على طول (الموقع يشتغل زي الأول). */
  AH.gate = function (container, opts) {
    opts = opts || {};
    if (!container) return;
    var opened = false;
    var mode = 'in';
    var lastKey = '';

    function paint() {
      if (!state.ready) { if (container.innerHTML.indexOf('gate-card') < 0) container.innerHTML = loadingHTML(); return; }
      if (state.error === 'noconfig') { open(); return; }
      if (state.error) {
        container.innerHTML = wrapHTML('<div class="gate-ico bad">' + IC.warn + '</div><h2>مش قادر أحمّل الحسابات</h2>' +
          '<p class="gate-sub">اتأكد من النت واعمل تحديث للصفحة.</p>' +
          '<div class="gate-actions"><button class="btn btn-gold" type="button" data-gate-reload>تحديث</button></div>');
        var rl = container.querySelector('[data-gate-reload]');
        if (rl) rl.addEventListener('click', function () { location.reload(); });
        return;
      }
      if (AH.isApproved()) { open(); return; }

      if (state.status === 'signedout') {
        if (lastKey === 'out') return;
        lastKey = 'out';
        container.innerHTML = signedOutHTML();
        var modes = container.querySelectorAll('[data-gate-mode]');
        var onlyUp = container.querySelectorAll('[data-gate-only]');
        function applyMode() {
          modes.forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-gate-mode') === mode); });
          onlyUp.forEach(function (el) { el.style.display = mode === 'up' ? '' : 'none'; });
          var g = container.querySelector('[data-gate-go]');
          if (g) { g.textContent = mode === 'up' ? 'اعمل الحساب' : 'دخول'; g.disabled = false; }
          var pf = container.querySelector('#gatePass');
          if (pf) pf.setAttribute('autocomplete', mode === 'up' ? 'new-password' : 'current-password');
          var e0 = container.querySelector('[data-gate-err]');
          if (e0) e0.hidden = true;
        }
        modes.forEach(function (b) {
          b.addEventListener('click', function () { mode = b.getAttribute('data-gate-mode'); applyMode(); });
        });
        applyMode();
        var form = container.querySelector('[data-gate-form]');
        form.addEventListener('submit', function (ev) {
          ev.preventDefault();
          var err = form.querySelector('[data-gate-err]');
          var btn = form.querySelector('[data-gate-go]');
          var name = (form.querySelector('#gateName').value || '').trim();
          var email = (form.querySelector('#gateEmail').value || '').trim();
          var pass = (form.querySelector('#gatePass').value || '');
          var phoneEl = form.querySelector('#gatePhone');
          var phone = String((phoneEl && phoneEl.value) || '').replace(/[^\d]/g, '');
          function fail(msg) {
            err.textContent = msg; err.hidden = false;
            btn.disabled = false; btn.textContent = mode === 'up' ? 'اعمل الحساب' : 'دخول';
          }
          err.hidden = true;
          if (!email || email.indexOf('@') < 1) return fail('اكتب ايميل صح.');
          if (pass.length < 6) return fail('الباسورد ٦ حروف على الاقل.');
          if (mode === 'up' && !name) return fail('اكتب اسمك.');
          if (mode === 'up' && !/^01[0125]\d{8}$/.test(phone)) {
            return fail('اكتب رقم موبايل مصري صح — ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015.');
          }
          btn.disabled = true; btn.textContent = 'لحظة…';
          var p = mode === 'up' ? AH.signUp(name, email, pass, phone) : AH.signIn(email, pass);
          p.catch(function (e) { fail(authError(e)); });
        });
        return;
      }

      if (state.status === 'rejected') {
        if (lastKey === 'rej') return;
        lastKey = 'rej';
        container.innerHTML = rejectedHTML(state.profile);
        waLink(container.querySelector('[data-gate-wa]'));
        var o1 = container.querySelector('[data-gate-out]');
        if (o1) o1.addEventListener('click', function () { AH.signOut(); });
        return;
      }

      /* حساب اتشال من المنصة — قافل خالص لحد ما المستر يرجّعه */
      if (state.status === 'deleted') {
        if (lastKey === 'del') return;
        lastKey = 'del';
        container.innerHTML = deletedHTML(state.profile);
        waLink(container.querySelector('[data-gate-wa]'));
        var o3 = container.querySelector('[data-gate-out]');
        if (o3) o3.addEventListener('click', function () { AH.signOut(); });
        return;
      }

      /* pending */
      if (lastKey === 'pend') return;
      lastKey = 'pend';
      container.innerHTML = pendingHTML(state.profile);
      waLink(container.querySelector('[data-gate-wa]'));
      var o2 = container.querySelector('[data-gate-out]');
      if (o2) o2.addEventListener('click', function () { AH.signOut(); });
      var rf = container.querySelector('[data-gate-refresh]');
      if (rf) rf.addEventListener('click', function () {
        rf.disabled = true; rf.textContent = 'بشوف…';
        AH.refreshProfile().then(function () {
          rf.disabled = false; rf.textContent = 'تحديث الحالة';
        });
      });
    }

    function open() {
      if (opened) return;
      opened = true;
      container.innerHTML = '';
      container.classList.add('gate-open');
      if (opts.onApproved) opts.onApproved(state);
    }

    AH.on(paint);
  };

  AH.refreshProfile = function () {
    if (!state.user || !AH.db) return Promise.resolve();
    return AH.db.collection('users').doc(state.user.uid).get().then(function (snap) {
      if (snap.exists) {
        state.profile = snap.data();
        state.status = AH.isAdmin() ? 'approved' : (state.profile.status || 'pending');
        emit();
      }
    }).catch(function () {});
  };

  /* ------------------------------------------------------------- student data */
  /* المشاهدات بقت لكل «فتحة»: كود جديد = عدّاد جديد للأجزاء.
     المشاهدات القديمة اللي ملّهاش round بتتحسب فتحة 1. */
  AH.getViews = function (lectureId, round) {
    if (!AH.db || !state.user) return Promise.resolve({});
    var r = +round > 1 ? +round : 1;
    return AH.db.collection('users').doc(state.user.uid).collection('views').get().then(function (qs) {
      var out = {};
      qs.forEach(function (d) {
        var v = d.data() || {};
        if (String(v.lectureId) !== String(lectureId)) return;
        if ((+v.round || 1) !== r) return;
        out[+v.part] = v;
      });
      return out;
    }).catch(function () { return {}; });
  };

  AH.addView = function (lectureId, part, lectureTitle, partTitle, current, round) {
    if (!AH.db || !state.user) return Promise.reject(new Error('not signed in'));
    var r = +round > 1 ? +round : 1;
    var docId = lectureId + '__' + part + (r > 1 ? '__r' + r : '');
    var ref = AH.db.collection('users').doc(state.user.uid).collection('views').doc(docId);
    var now = AH.serverTimestamp();
    if (!current) {
      return ref.set({
        lectureId: String(lectureId), part: +part, round: r,
        lectureTitle: String(lectureTitle || ''), partTitle: String(partTitle || ''),
        count: 1, firstAt: now, lastAt: now
      });
    }
    return ref.update({ count: (+current || 0) + 1, lastAt: now });
  };

  AH.getResults = function () {
    if (!AH.db || !state.user) return Promise.resolve([]);
    return AH.db.collection('users').doc(state.user.uid).collection('results').get().then(function (qs) {
      var out = [];
      qs.forEach(function (d) { var v = d.data() || {}; v.id = d.id; out.push(v); });
      return out;
    }).catch(function () { return []; });
  };

  /* درجة النجاح لكل امتحان: نسبة مئوية، الافتراضي نص الدرجة */
  AH.passMark = function (exam) {
    var p = parseInt(exam && exam.pass, 10);
    if (isNaN(p)) p = 50;
    return Math.max(0, Math.min(100, p));
  };

  /* أعلى نسبة جابها الطالب في الامتحان ده. -1 = لسه محلّوش */
  AH.bestPct = function (results, examId) {
    var best = -1;
    (results || []).forEach(function (r) {
      if (String(r.examId) !== String(examId)) return;
      var tot = +r.total || 0, cor = +r.correct || 0;
      if (tot <= 0) return;
      var pct = Math.round((cor / tot) * 100);
      if (pct > best) best = pct;
    });
    return best;
  };

  AH.recordExam = function (info) {
    if (!AH.db || !state.user) return Promise.reject(new Error('not signed in'));
    return AH.db.collection('users').doc(state.user.uid).collection('results').add({
      examId: String(info.examId || ''),
      examTitle: String(info.examTitle || ''),
      correct: +info.correct || 0,
      total: +info.total || 0,
      startedAt: AH.stamp(info.startedAt || new Date()),
      finishedAt: AH.serverTimestamp(),
      /* ورقة إجابات الطالب: [{q, a, c, ok}] — المحاولات القديمة ملهاش الحقل ده */
      answers: (Object.prototype.toString.call(info.answers) === '[object Array]') ? info.answers : []
    });
  };

  /* لينكات الفيديو بقت في Firestore (مش في الريبو العام) */
  AH.getLectureMedia = function (lectureId) {
    if (!AH.db || !state.user || !AH.isApproved()) return Promise.resolve(null);
    return AH.db.collection('lectures').doc(String(lectureId)).get().then(function (snap) {
      return snap.exists ? snap.data() : null;
    }).catch(function () { return null; });
  };

  /* ================================================================ الأكواد
     كل حصة ليها وضعين: «مفتوحة» لأي طالب متوافق عليه، أو «بالأكواد» —
     لازم كود من المستر. الكود بيتخزن في codes/{CODE}، والفتح بيتسجل في
     users/{uid}/unlocks/{lectureId}. القواعد في firestore.rules هي اللي
     بتمنع الطالب من إنه يفتح من غير كود. */
  AH.accessOf = function (l) {
    return (l && String(l.access) === 'code') ? 'code' : 'open';
  };

  /* الكود بيتكتب بحروف كابيتال وأرقام، والشرطة اللي في النص مش مهمة */
  AH.normCode = function (raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
  };
  AH.prettyCode = function (code) {
    var c = AH.normCode(code);
    return c.length > 4 ? c.slice(0, 4) + '-' + c.slice(4) : c;
  };

  AH.getUnlock = function (lectureId) {
    if (!AH.db || !state.user) return Promise.resolve(null);
    return AH.db.collection('users').doc(state.user.uid).collection('unlocks')
      .doc(String(lectureId)).get()
      .then(function (s) { return s.exists ? s.data() : null; })
      .catch(function () { return null; });
  };

  AH.getUnlocks = function () {
    if (!AH.db || !state.user) return Promise.resolve({});
    return AH.db.collection('users').doc(state.user.uid).collection('unlocks').get()
      .then(function (qs) {
        var out = {};
        qs.forEach(function (d) { out[d.id] = d.data() || {}; });
        return out;
      }).catch(function () { return {}; });
  };

  function redeemError(reason) { return { reason: reason }; }

  /* الطالب بيدخل الكود: نتأكد منه، نعلّمه باسمه، وبعدها نفتحله الحصة. */
  AH.redeemCode = function (raw, lecture) {
    if (!AH.db || !state.user) return Promise.reject(redeemError('signedout'));
    var code = AH.normCode(raw);
    if (code.length < 6) return Promise.reject(redeemError('short'));
    var lectureId = String((lecture && lecture.id) || '');
    var ref = AH.db.collection('codes').doc(code);
    var unref = AH.db.collection('users').doc(state.user.uid).collection('unlocks').doc(lectureId);

    function open() {
      return unref.get().then(function (s) {
        var cur = s.exists ? (s.data() || {}) : null;
        /* نفس الكود اللي اتسجل قبل كده (مثلاً الاتصال قطع بعد ما اتسجل) */
        if (cur && String(cur.code) === code) return true;
        /* كل كود جديد = فتحة جديدة: الأجزاء ترجع من الأول والعدّاد يتصفّر */
        var round = cur ? ((+cur.round || 1) + 1) : 1;
        return unref.set({
          lectureId: lectureId,
          lectureTitle: String((lecture && lecture.title) || ''),
          code: code,
          round: round,
          at: AH.serverTimestamp()
        }).then(function () { return true; });
      });
    }

    return ref.get().then(function (snap) {
      if (!snap.exists) throw redeemError('wrong');
      var d = snap.data() || {};
      if (String(d.lectureId) !== lectureId) throw redeemError('other');
      if (d.revoked === true) throw redeemError('revoked');
      var shared = d.shared === true;
      if (!shared && d.usedBy && String(d.usedBy) !== String(state.user.uid)) throw redeemError('used');
      /* مستخدم قبلي بنفس الحساب (مثلاً الاتصال قطع بعد التسجيل) — نكمّل بس */
      if (shared || d.usedBy) return open();
      var nm = (state.profile && state.profile.name) || state.user.email || '';
      return ref.update({
        usedBy: state.user.uid,
        usedAt: AH.serverTimestamp(),
        usedByName: String(nm)
      }).then(open);
    }).catch(function (e) {
      if (e && e.reason) throw e;
      if (e && e.code === 'permission-denied') throw redeemError('denied');
      if (e && e.code === 'unavailable') throw redeemError('offline');
      throw e;
    });
  };

  /* أسئلة الامتحانات بقت في Firestore (مش في الريبو العام) */
  AH.getExam = function (examId) {
    if (!AH.db || !state.user || !AH.isApproved()) return Promise.resolve(null);
    return AH.db.collection('exams').doc(String(examId)).get().then(function (snap) {
      return snap.exists ? snap.data() : null;
    }).catch(function () { return null; });
  };

  AH.listExams = function () {
    if (!AH.db || !AH.isAdmin()) return Promise.resolve([]);
    return AH.db.collection('exams').get().then(function (qs) {
      var out = [];
      qs.forEach(function (d) { var v = d.data() || {}; v.id = d.id; out.push(v); });
      return out;
    }).catch(function () { return []; });
  };

  AH.saveExamDoc = function (examId, exam) {
    if (!AH.db || !AH.isAdmin()) return Promise.reject(new Error('not admin'));
    return AH.db.collection('exams').doc(String(examId)).set(exam);
  };

  /* --------------------------------------------------------------- admin side */
  AH.watchPending = function (cb) {
    if (!AH.db) return function () {};
    return AH.db.collection('users').where('status', '==', 'pending').onSnapshot(function (qs) {
      var list = [];
      qs.forEach(function (d) { var v = d.data() || {}; v.uid = d.id; list.push(v); });
      list.sort(function (a, b) {
        var ta = AH.toDate(a.createdAt), tb = AH.toDate(b.createdAt);
        return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
      });
      cb(list);
    }, function () { cb(null); });
  };

  AH.listStudents = function () {
    if (!AH.db) return Promise.resolve([]);
    return AH.db.collection('users').get().then(function (qs) {
      var list = [];
      qs.forEach(function (d) {
        var v = d.data() || {}; v.uid = d.id;
        if (String(v.email || '').toLowerCase() === AH.adminEmail) return;
        list.push(v);
      });
      list.sort(function (a, b) {
        var ta = AH.toDate(a.createdAt), tb = AH.toDate(b.createdAt);
        return (ta ? ta.getTime() : 0) - (tb ? tb.getTime() : 0);
      });
      return list;
    });
  };

  AH.setUserStatus = function (uid, status) {
    if (!AH.db) return Promise.reject(new Error('no db'));
    var patch = { status: status };
    if (status === 'approved') patch.approvedAt = AH.serverTimestamp();
    return AH.db.collection('users').doc(uid).update(patch);
  };

  /* مسح طالب من المنصة (للمستر بس).
     1) بنقفل الحساب الأول: status = 'deleted' — من اللحظة دي الطالب مش بيدخل
        ولا بيفتح حصة، لأنه مش approved. الحساب نفسه في Firebase Authentication
        مش بيتشال من المتصفح، فالقفل ده هو اللي بيمنعه.
     2) بنمسح كل اللي تحت الطالب: المشاهدات، نتايج الامتحانات، الحصص المفتوحة. */
  AH.deleteStudent = function (uid, name) {
    if (!AH.db) return Promise.reject(new Error('no db'));
    if (!AH.isAdmin()) return Promise.reject(new Error('الأمر ده للمستر بس.'));
    if (!uid) return Promise.reject(new Error('مفيش حساب.'));
    var base = AH.db.collection('users').doc(String(uid));
    var patch = {
      status: 'deleted',
      deletedAt: AH.serverTimestamp(),
      deletedBy: String(AH.adminEmail || '')
    };
    if (name) patch.deletedName = String(name).slice(0, 80);
    return base.update(patch).then(function () {
      var subs = ['views', 'results', 'unlocks'];
      var removed = 0, kept = 0;
      return Promise.all(subs.map(function (c) {
        return base.collection(c).get().then(function (qs) {
          var jobs = [];
          qs.forEach(function (d) {
            jobs.push(base.collection(c).doc(d.id).delete().then(
              function () { removed++; },
              function () { kept++; }
            ));
          });
          return Promise.all(jobs);
        }).catch(function () {});
      })).then(function () {
        return { removed: removed, kept: kept };
      });
    });
  };

  /* رجّع طالب متشال: بيرجع «مستني موافقة» تاني، والمستر يوافق من طلبات التسجيل */
  AH.restoreStudent = function (uid) {
    if (!AH.db) return Promise.reject(new Error('no db'));
    if (!AH.isAdmin()) return Promise.reject(new Error('الأمر ده للمستر بس.'));
    return AH.db.collection('users').doc(String(uid)).update({
      status: 'pending',
      deletedAt: null,
      deletedBy: null,
      deletedName: null,
      restoredAt: AH.serverTimestamp()
    });
  };

  AH.studentData = function (uid) {
    if (!AH.db) return Promise.resolve({ views: [], results: [], unlocks: [] });
    var base = AH.db.collection('users').doc(uid);
    return Promise.all([
      base.collection('views').get().then(function (qs) {
        var a = []; qs.forEach(function (d) { a.push(d.data() || {}); }); return a;
      }).catch(function () { return []; }),
      base.collection('results').get().then(function (qs) {
        var a = []; qs.forEach(function (d) { a.push(d.data() || {}); }); return a;
      }).catch(function () { return []; }),
      base.collection('unlocks').get().then(function (qs) {
        var a = []; qs.forEach(function (d) { a.push(d.data() || {}); }); return a;
      }).catch(function () { return []; })
    ]).then(function (r) {
      r[0].sort(function (a, b) {
        var ta = AH.toDate(a.lastAt), tb = AH.toDate(b.lastAt);
        return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
      });
      r[1].sort(function (a, b) {
        var ta = AH.toDate(a.finishedAt), tb = AH.toDate(b.finishedAt);
        return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
      });
      r[2].sort(function (a, b) {
        var ta = AH.toDate(a.at), tb = AH.toDate(b.at);
        return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
      });
      return { views: r[0], results: r[1], unlocks: r[2] };
    });
  };

  AH.saveLectureMedia = function (lectureId, media) {
    if (!AH.db || !AH.isAdmin()) return Promise.reject(new Error('not admin'));
    var doc = {
      videos: media.videos || [], video: media.video || '',
      updatedAt: AH.serverTimestamp()
    };
    if (media.access) doc.access = media.access === 'code' ? 'code' : 'open';
    return AH.db.collection('lectures').doc(String(lectureId)).set(doc, { merge: true });
  };

  /* ------------------------------------------------------- أكواد المستر */
  AH.codeRandom = function () {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '', b = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(b);
    else for (var k = 0; k < 8; k++) b[k] = Math.floor(Math.random() * 256);
    for (var i = 0; i < 8; i++) s += A.charAt(b[i] % A.length);
    return s;
  };

  AH.listCodes = function (lectureId) {
    if (!AH.db) return Promise.resolve([]);
    return AH.db.collection('codes').where('lectureId', '==', String(lectureId)).get()
      .then(function (qs) {
        var list = [];
        qs.forEach(function (d) { var v = d.data() || {}; v.id = d.id; list.push(v); });
        list.sort(function (a, b) {
          var ta = AH.toDate(a.createdAt), tb = AH.toDate(b.createdAt);
          return (tb ? tb.getTime() : 0) - (ta ? ta.getTime() : 0);
        });
        return list;
      });
  };

  /* بيعمل كود جديد ويرجّعه. opts: { note, shared } */
  AH.createCode = function (lecture, opts) {
    if (!AH.db || !AH.isAdmin()) return Promise.reject(new Error('not admin'));
    opts = opts || {};
    var tries = 0;
    function attempt() {
      var id = AH.codeRandom();
      var ref = AH.db.collection('codes').doc(id);
      return ref.get().then(function (s) {
        if (s.exists) {
          if (++tries < 5) return attempt();
          throw new Error('مش عارف أعمل كود جديد، جرّب تاني.');
        }
        return ref.set({
          code: id,
          lectureId: String((lecture && lecture.id) || ''),
          lectureTitle: String((lecture && lecture.title) || ''),
          note: String(opts.note || '').slice(0, 60),
          shared: !!opts.shared,
          usedBy: null,
          usedByName: '',
          usedAt: null,
          revoked: false,
          createdAt: AH.serverTimestamp()
        }).then(function () { return id; });
      });
    }
    return attempt();
  };

  AH.revokeCode = function (code) {
    if (!AH.db || !AH.isAdmin()) return Promise.reject(new Error('not admin'));
    return AH.db.collection('codes').doc(AH.normCode(code)).update({
      revoked: true, revokedAt: AH.serverTimestamp()
    });
  };

  AH.deleteCode = function (code) {
    if (!AH.db || !AH.isAdmin()) return Promise.reject(new Error('not admin'));
    return AH.db.collection('codes').doc(AH.normCode(code)).delete();
  };
})();
