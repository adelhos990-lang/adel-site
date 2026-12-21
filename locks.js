/* ==========================================================================
   Eng. Adel Hossam — parts, locks & view counting
   أجزاء الحصة: القفل بالترتيب + عدّ المشاهدات (٣ دقايق تشغيل فعلي)
   ========================================================================== */
(function () {
  var AH = window.AH;
  if (!AH) return;

  var L = (AH.Lecture = {});

  var IC = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12 5 5L20 6"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };
  function esc(s) { return AH.esc(s); }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function ytId(url) {
    var m = String(url || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : '';
  }
  function isYT(url) { return !!ytId(url); }

  /* ---------------------------------------------------------- YouTube API */
  var ytPromise = null;
  function loadYT() {
    if (ytPromise) return ytPromise;
    ytPromise = new Promise(function (res, rej) {
      if (window.YT && window.YT.Player) return res(window.YT);
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () {
        if (typeof prev === 'function') { try { prev(); } catch (e) {} }
        res(window.YT);
      };
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.onerror = function () { rej(new Error('yt-load')); };
      document.head.appendChild(s);
      var tries = 0;
      var t = setInterval(function () {
        tries++;
        if (window.YT && window.YT.Player) { clearInterval(t); res(window.YT); }
        else if (tries > 40) { clearInterval(t); rej(new Error('yt-timeout')); }
      }, 400);
    });
    return ytPromise;
  }

  /* --------------------------------------------------------------- states */
  function info(parts, views, i, opts) {
    var v = views[i] || null;
    var count = v ? (+v.count || 0) : 0;
    var prevCount = 0;
    if (i > 0 && views[i - 1]) prevCount = +views[i - 1].count || 0;
    return {
      count: count,
      locked: !opts.admin && !opts.plain && i > 0 && prevCount < 1,
      out: !opts.admin && !opts.plain && count >= AH.maxViews,
      prevTitle: i > 0 ? (parts[i - 1].title || ('الجزء ' + i)) : ''
    };
  }

  function badge(st) {
    if (st.count <= 0) return '';
    var left = Math.max(0, AH.maxViews - st.count);
    return '<span class="vbadge">' + IC.eye + ' مشاهدة ' + st.count + ' من ' + AH.maxViews + '</span>';
  }

  function lockHTML(st) {
    return '<div class="part-lock">' +
      '<span class="lk">' + IC.lock + '</span>' +
      '<b>الجزء ده مقفول</b>' +
      '<p>اتفرج على «' + esc(st.prevTitle) + '» الأول — أول ما تخلص ٣ دقايق منه، الجزء ده هيفتح لوحده.</p>' +
      '</div>';
  }
  function outHTML() {
    return '<div class="part-lock out">' +
      '<span class="lk">' + IC.eye + '</span>' +
      '<b>خلصت مشاهداتك</b>' +
      '<p>الجزء ده اتفتح ' + AH.maxViews + ' مرات وخلاص. لو محتاج تشوفه تاني، كلّم المستر.</p>' +
      '<a class="chip solid" href="#" data-wa-ask>كلّم المستر</a>' +
      '</div>';
  }

  function bodyHTML(lec, parts, views, i, opts) {
    var p = parts[i], st = info(parts, views, i, opts);
    if (st.locked) return lockHTML(st);
    if (st.out) return outHTML();

    var id = ytId(p.url);
    if (opts.plain) {
      /* من غير حسابات: نفس الشكل القديم بالظبط */
      if (id) {
        return '<button class="video-card" type="button" data-embed="https://www.youtube-nocookie.com/embed/' + esc(id) + '?autoplay=1&rel=0">' +
          '<span class="poster" style="background-image:url(https://i.ytimg.com/vi/' + esc(id) + '/hqdefault.jpg)"></span>' +
          '<span class="playbig">' + IC.play + '</span>' +
          '<span class="vlabel">YouTube · اضغط للتشغيل</span></button>';
      }
      return '<a class="video-card linkcard" href="' + esc(p.url) + '" target="_blank" rel="noopener">' +
        '<span class="playbig">' + IC.play + '</span><span class="vlabel">افتح الجزء ده</span></a>';
    }

    if (id) {
      return '<button class="video-card" type="button" data-play="' + i + '">' +
        '<span class="poster" style="background-image:url(https://i.ytimg.com/vi/' + esc(id) + '/hqdefault.jpg)"></span>' +
        '<span class="playbig">' + IC.play + '</span>' +
        '<span class="vlabel">YouTube · اضغط للتشغيل</span>' +
        badge(st) + '</button>';
    }
    return '<a class="video-card linkcard" href="' + esc(p.url) + '" target="_blank" rel="noopener" data-link="' + i + '">' +
      '<span class="playbig">' + IC.play + '</span><span class="vlabel">افتح الجزء ده</span></a>' +
      (opts.admin ? '' : '<p class="part-note">الجزء ده مش على يوتيوب، فالمشاهدة بتتحسب بمجرد ما تفتحه.</p>') +
      badge(st);
  }

  function innerHTML(lec, parts, views, i, opts) {
    var p = parts[i], head = '';
    if (parts.length > 1 || p.title) {
      head = '<div class="part-t"><span class="pn">' + pad(i + 1) + '</span><span>' + esc(p.title || ('الجزء ' + (i + 1))) + '</span></div>';
    }
    return head + bodyHTML(lec, parts, views, i, opts);
  }

  L.html = function (lec, parts, views, opts) {
    opts = opts || {};
    if (!parts.length) return '<div class="empty small"><h3>لسه مفيش لينك للحصة</h3><p>هيتحط هنا أول ما ينزل.</p></div>';
    var top = '';
    if (!opts.plain && !opts.admin) {
      var done = 0;
      parts.forEach(function (p, i) { if (views[i] && (+views[i].count || 0) > 0) done++; });
      top = '<div class="parts-note"><span>' + parts.length + ' أجزاء · كل جزء ' + AH.maxViews + ' مشاهدات</span>' +
        '<span class="pn-prog">اتفرجت على ' + done + ' من ' + parts.length + '</span></div>';
    }
    if (opts.admin) top = '<div class="parts-note admin"><span>إنت المستر — كل الأجزاء مفتوحة والعدّ مش شغال عليك.</span></div>';
    return top + parts.map(function (p, i) {
      return '<div class="part" data-partwrap="' + i + '">' + innerHTML(lec, parts, views, i, opts) + '</div>';
    }).join('');
  };

  /* --------------------------------------------------------------- wiring */
  L.wire = function (root, lec, parts, views, opts) {
    opts = opts || {};
    root.querySelectorAll('[data-embed]').forEach(function (vc) {
      vc.addEventListener('click', function () {
        var frame = document.createElement('iframe');
        frame.src = vc.getAttribute('data-embed');
        frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
        frame.allowFullscreen = true;
        var w = document.createElement('div');
        w.className = 'video-frame';
        w.appendChild(frame);
        vc.parentNode.replaceChild(w, vc);
      });
    });
    root.querySelectorAll('[data-wa-ask]').forEach(function (a) {
      a.addEventListener('click', function (ev) {
        ev.preventDefault();
        var num = '201283858059';
        try { if (window.__siteSettings && window.__siteSettings.whatsapp) num = String(window.__siteSettings.whatsapp).replace(/[^\d]/g, ''); } catch (e) {}
        window.open('https://wa.me/' + num + '?text=' + encodeURIComponent('السلام عليكم يا هندسة، خلصت مشاهداتي في جزء محتاج أشوفه تاني'), '_blank', 'noopener');
      });
    });
    root.querySelectorAll('[data-play]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        play(root, lec, parts, views, +btn.getAttribute('data-play'), opts);
      });
    });
    root.querySelectorAll('[data-link]').forEach(function (a) {
      a.addEventListener('click', function () {
        var i = +a.getAttribute('data-link');
        countView(root, lec, parts, views, i, opts);
      });
    });
  };

  function play(root, lec, parts, views, i, opts) {
    var wrap = root.querySelector('[data-partwrap="' + i + '"]');
    if (!wrap) return;
    var btn = wrap.querySelector('.video-card');
    var id = ytId(parts[i].url);
    if (!btn || !id) return;

    var holder = document.createElement('div');
    holder.className = 'video-frame';
    var mount = document.createElement('div');
    holder.appendChild(mount);
    btn.parentNode.replaceChild(holder, btn);

    var bar = document.createElement('div');
    bar.className = 'watch-bar';
    bar.innerHTML = '<i></i><span>بنجهّز الفيديو…</span>';
    holder.parentNode.insertBefore(bar, holder.nextSibling);

    var secs = 0, timer = null, done = false, player = null;

    function paint() {
      var left = Math.max(0, AH.viewSeconds - secs);
      bar.querySelector('i').style.width = Math.min(100, (secs / AH.viewSeconds) * 100) + '%';
      bar.querySelector('span').textContent = done
        ? 'اتحسبت مشاهدة'
        : 'فاضل ' + AH.clock(left) + ' والمشاهدة تتحسب';
    }

    function tick() {
      secs++;
      paint();
      if (secs >= AH.viewSeconds) {
        if (timer) { clearInterval(timer); timer = null; }
        done = true;
        paint();
        countView(root, lec, parts, views, i, opts, bar, wrap);
      }
    }

    function onState(ev) {
      var s = ev.data;
      if (s === 1) { if (!timer && !done) timer = setInterval(tick, 1000); }
      else if (timer) { clearInterval(timer); timer = null; }
    }

    loadYT().then(function (YT) {
      player = new YT.Player(mount, {
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { rel: 0, playsinline: 1, origin: location.origin, enablejsapi: 1 },
        events: {
          onReady: function (e) { try { e.target.playVideo(); } catch (err) {} },
          onStateChange: onState
        }
      });
      paint();
    }).catch(function () {
      bar.querySelector('span').textContent = 'مش قادر أشغّل الفيديو. اعمل تحديث للصفحة.';
    });
  }

  function countView(root, lec, parts, views, i, opts, bar, wrap) {
    if (!wrap) wrap = root.querySelector('[data-partwrap="' + i + '"]');
    if (!bar && wrap) bar = wrap.querySelector('.watch-bar');
    var cur = views[i] ? (+views[i].count || 0) : 0;
    if (cur >= AH.maxViews) return;
    var msg = document.createElement('div');
    msg.className = 'watch-msg';
    msg.textContent = 'بنسجل المشاهدة…';

    AH.addView(lec.id, i, lec.title, parts[i].title, cur, opts.round).then(function () {
      views[i] = { lectureId: String(lec.id), part: i, count: cur + 1, lastAt: new Date() };
      var now = cur + 1;

      var holder = bar;
      if (holder && holder.parentNode) {
        holder.parentNode.insertBefore(msg, holder.nextSibling);
        if (bar) { bar.querySelector('i').style.width = '100%'; bar.querySelector('span').textContent = 'اتحسبت مشاهدة ' + now + ' من ' + AH.maxViews; }
      }

      var prog = root.querySelector('.pn-prog');
      if (prog) {
        var seen = 0;
        parts.forEach(function (p, ix) { if (views[ix] && (+views[ix].count || 0) > 0) seen++; });
        prog.textContent = 'اتفرجت على ' + seen + ' من ' + parts.length;
      }

      var unlocked = false;
      var next = root.querySelector('[data-partwrap="' + (i + 1) + '"]');
      if (next) {
        next.innerHTML = innerHTML(lec, parts, views, i + 1, opts);
        L.wire(next, lec, parts, views, opts);
        unlocked = true;
      }

      if (now >= AH.maxViews) {
        msg.className = 'watch-msg warn';
        msg.innerHTML = '<b>دي آخر مشاهدة للجزء ده (' + now + ' من ' + AH.maxViews + ').</b> خلصت مشاهداتك، كلّم المستر لو محتاج تشوفه تاني.' +
          '<a class="chip" href="#" data-wa-ask>كلّم المستر</a>';
        L.wire(msg, lec, parts, views, opts);
      } else {
        msg.className = 'watch-msg ok';
        msg.innerHTML = '<b>اتحسبت مشاهدة (' + now + ' من ' + AH.maxViews + ').</b>' +
          (unlocked ? ' الجزء اللي بعده اتفتح.' : '');
      }
    }).catch(function (e) {
      msg.className = 'watch-msg warn';
      msg.textContent = (e && e.code === 'permission-denied')
        ? 'مش قادر أسجل المشاهدة. اتأكد إن حسابك متوافق عليه من المستر.'
        : 'مش قادر أسجل المشاهدة — اتأكد من النت وجرّب تاني.';
      if (bar && bar.parentNode) bar.parentNode.insertBefore(msg, bar.nextSibling);
      else if (wrap) wrap.appendChild(msg);
    });
  }
})();
