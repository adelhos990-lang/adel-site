/* ==========================================================================
   Eng. Adel Hossam — scroll reveal
   كل عنصر بيظهر أول ما يدخل الشاشة: شفافية من 0 لـ 1 ورفعة 14px بتخف،
   والكروت اللي في صف واحد بتظهر ورا بعضها (ستagger 70ms، بحد أقصى 210ms).

   - IntersectionObserver بس، مفيش مكتبات.
   - الإخفاء بيتم من الجافاسكربت بس، فلو الـ JS مشتغلش الصفحة عادية.
   - العناصر اللي فوق الشاشة وقت التحميل مابتتلمسش (مفيش وميض عند الفتح).
   - الحركة بتحصل مرة واحدة: مش بتتكرر لما ترجع تطلع وتنزل.
   - prefers-reduced-motion: كل حاجة بتظهر على طول من غير حركة.
   - عنصر النبذة بتاع «كلمة كلمة بتنوّر» (data-glow) مابيتلمسش خالص،
     عشان حركته مع النزول تفضل شغالة زي ما هي.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  /* من غير IntersectionObserver أو لو الجهاز طالب حركة أقل: مفيش أي إخفاء */
  if (!('IntersectionObserver' in window)) return;
  if (mq && mq.matches) return;

  var SEL = [
    '.sec-head',
    '.feature',
    '.entry',
    '.about .q',
    '.foot-grid > *',
    '.foot-note',
    '.step',
    '.grade-card',
    '.foot-brand',
    '.foot-links',
    '.about .quote',
    '.page-head',
    '.lec-card',
    '.block',
    '.toolbar',
    '.empty',
    '.result'
  ].join(',');

  var STEP = 70;        /* الفارق بين كارت واللي بعده */
  var CAP = 210;        /* أقصى تأخير في الصف */
  var MARGIN = '0px 0px -40px 0px';   /* يظهر قبل ما يوصل لآخر الشاشة بشوية */
  var GRIDS = ['features', 'entries', 'foot-grid', 'blocks', 'grid'];

  var cssDone = false;
  function injectCSS() {
    if (cssDone) return;
    cssDone = true;
    var s = document.createElement('style');
    s.id = 'ah-rv-style';
    s.textContent =
      '.ah-rv{opacity:0;translate:0 14px}' +
      '.ah-rv.ah-in{opacity:1;translate:0 0;transition:' +
      'opacity .34s cubic-bezier(.2,.7,.3,1) var(--ah-d,0ms),' +
      'translate .42s cubic-bezier(.2,.7,.3,1) var(--ah-d,0ms)}' +
      '@media (prefers-reduced-motion:reduce){.ah-rv,.ah-rv.ah-in{opacity:1;translate:0 0;transition:none}}';
    document.head.appendChild(s);
  }

  var io = new IntersectionObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (!e.isIntersecting) continue;
      e.target.classList.add('ah-in');
      io.unobserve(e.target);
    }
  }, { rootMargin: MARGIN, threshold: 0.01 });

  function inGrid(el) {
    var p = el.parentNode;
    if (!p || !p.classList) return -1;
    for (var i = 0; i < GRIDS.length; i++) {
      if (p.classList.contains(GRIDS[i])) return Array.prototype.indexOf.call(p.children, el);
    }
    return -1;
  }

  function skip(el) {
    if (!el.closest) return false;
    return !!el.closest('[data-glow], .glow-line, [data-site="bio_ar"]');
  }

  function scan() {
    var vh = window.innerHeight || doc.clientHeight || 0;
    var els = document.querySelectorAll(SEL);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.getAttribute('data-rv')) continue;
      if (skip(el)) { el.setAttribute('data-rv', 'skip'); continue; }
      el.setAttribute('data-rv', '1');
      var r = el.getBoundingClientRect();
      /* اللي ظاهر خلاص (أو نصه في الشاشة) مابنخبيهوش، عشان مفيش وميض عند الفتح */
      if (r.top < vh * 0.9 && r.bottom > 0) continue;
      var idx = inGrid(el);
      if (idx > 0) el.style.setProperty('--ah-d', Math.min(idx * STEP, CAP) + 'ms');
      injectCSS();
      el.classList.add('ah-rv');
      io.observe(el);
    }
  }

  /* لو وصل لآخر الصفحة: اللي فاضل يظهر على طول، عشان مفيش حاجة تفضل مخبية */
  function flush() {
    var left = document.querySelectorAll('.ah-rv:not(.ah-in)');
    for (var i = 0; i < left.length; i++) {
      left[i].classList.add('ah-in');
      io.unobserve(left[i]);
    }
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    raf(function () {
      ticking = false;
      var y = window.pageYOffset || doc.scrollTop || 0;
      if (y + (window.innerHeight || doc.clientHeight) >= doc.scrollHeight - 4) flush();
    });
  }

  /* المحتوى اللي site.js بيرسمه بعدين (المحاضرات والامتحانات) بيتشاف كمان */
  var t1 = null;
  function later() { clearTimeout(t1); t1 = setTimeout(scan, 120); }

  function boot() {
    scan();
    setTimeout(scan, 700);
    setTimeout(scan, 1800);
    if (window.MutationObserver) {
      try {
        var mo = new MutationObserver(later);
        mo.observe(document.body, { childList: true, subtree: true });
      } catch (err) {}
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', later, { passive: true });
    window.addEventListener('orientationchange', later, { passive: true });
    onScroll();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
