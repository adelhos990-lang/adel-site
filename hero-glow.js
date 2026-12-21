/* ==========================================================================
   Eng. Adel Hossam — سطر بينوّر مع النزول
   النبذة كلها («منصة مستر عادل حسام... الحلم مش بعيد») بتبقى باهتة،
   وكل ما تنزل بالصفحة بتولّع كلمة كلمة مع لمعة خفيفة،
   ولو رجعت لفوق بتطفى تاني. الحركة كلها على حسب مكانك في الصفحة.

   من غير JS أو لو الجهاز طالب حركة أقل (prefers-reduced-motion)
   السطر بيفضل زي ما هو، عادي ومقروء.
   ========================================================================== */
(function () {
  'use strict';
  var AHG = (window.AHGlow = window.AHGlow || {});

  function reduceMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }

  var state = null;      // { el, lit: [nodes] }
  var listening = false;
  var ticking = false;
  var cssDone = false;

  /* الستايل بيتحط من هنا عشان يشتغل في الوضعين (الفاتح والداكن)
     من غير ما يعتمد على أنهي ملف CSS متحمّل */
  var CSS = ''
    + '.glow-line{display:block;white-space:normal;--glow-lit:#0B7A6B;--glow-glow:rgba(15,157,138,.42);--glow-dim:.26}'
    + 'html[data-theme="dark"] .glow-line{--glow-lit:#F2C879;--glow-glow:rgba(242,200,121,.45);--glow-dim:.24}'
    + '.glow-line .gw{position:relative;display:inline-block;white-space:pre}'
    + '.glow-line .gw-d{opacity:var(--glow-dim)}'
    + '.glow-line .gw-l{position:absolute;inset:0;color:var(--glow-lit);opacity:0;pointer-events:none;'
    + 'user-select:none;-webkit-user-select:none;text-shadow:0 0 10px var(--glow-glow),0 0 22px var(--glow-glow)}'
    + '@media (prefers-reduced-motion:reduce){.glow-line .gw-l{transition:none}}';

  function injectCSS() {
    if (cssDone) return;
    cssDone = true;
    try {
      var s = document.createElement('style');
      s.id = 'ah-glow-style';
      s.textContent = CSS;
      document.head.appendChild(s);
    } catch (e) {}
  }

  function progress() {
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    var doc = document.documentElement;
    var y = (window.pageYOffset != null) ? window.pageYOffset : (doc.scrollTop || 0);
    /* صفحة مش بتتسكرول (شاشة كبيرة) → السطر يبقى منوّر على طول */
    if ((doc.scrollHeight - vh) < 40) return 1;
    var r = state.el.getBoundingClientRect();
    var top = r.top + y;
    var bottom = top + r.height;
    var startAt = Math.max(0, top - vh * 0.85);          // أول ما النبذة تبان من تحت
    var endAt = Math.max(startAt + vh * 0.5, bottom - vh * 0.45);
    var p = (y - startAt) / Math.max(1, endAt - startAt);
    return p < 0 ? 0 : (p > 1 ? 1 : p);
  }

  function paint() {
    if (!state || !state.lit.length) return;
    var n = state.lit.length;
    var u = progress() * (n + 1);
    for (var i = 0; i < n; i++) {
      var v = u - i;
      if (v < 0) v = 0; else if (v > 1) v = 1;
      state.lit[i].style.opacity = v.toFixed(3);
    }
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    raf(function () { ticking = false; paint(); });
  }

  function listen() {
    if (listening) return;
    listening = true;
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('touchmove', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('orientationchange', onScroll, { passive: true });
  }

  /* بيلف كل كلمة في النبذة، كل كلمة ليها نسخة باهتة ونسخة منوّرة فوقها */
  function build(p, raw) {
    var lines = String(raw).split(/\r?\n/);
    var line = document.createElement('span');
    line.className = 'glow-line';

    var total = 0;
    lines.forEach(function (ln, li) {
      var words = ln.trim().split(/\s+/).filter(Boolean);
      if (li > 0) line.appendChild(document.createElement('br'));
      words.forEach(function (w, k) {
        var word = document.createElement('span');
        word.className = 'gw';
        var dim = document.createElement('span');
        dim.className = 'gw-d';
        dim.textContent = w;
        var lit = document.createElement('span');
        lit.className = 'gw-l';
        lit.setAttribute('aria-hidden', 'true');
        lit.textContent = w;
        word.appendChild(dim);
        word.appendChild(lit);
        line.appendChild(word);
        if (k < words.length - 1) line.appendChild(document.createTextNode(' '));
        total++;
      });
    });
    if (!total) return false;

    p.textContent = '';
    p.appendChild(line);
    p.setAttribute('data-glow', '1');

    state = { el: line, lit: Array.prototype.slice.call(line.querySelectorAll('.gw-l')) };
    listen();
    paint();
    return true;
  }

  /* site.js بينادي الدالة دي بعد ما النبذة تتحمّل من site.json */
  AHG.enhance = function () {
    if (reduceMotion()) return;
    var p = document.querySelector('[data-site="bio_ar"]');
    if (!p) return;
    /* لو السطر لسه متبني ومكانه في الصفحة → خلاص */
    if (state && state.el && state.el.parentNode === p && p.getAttribute('data-glow') === '1') return;
    state = null;
    var raw = p.textContent || '';
    if (!raw.trim()) return;
    injectCSS();
    build(p, raw);
  };

  /* لو site.json ماوصلش (نت واقع) السطر الثابت في الصفحة بيتظبط لوحده */
  function boot() {
    setTimeout(function () {
      if (state) return;
      AHG.enhance();
    }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
