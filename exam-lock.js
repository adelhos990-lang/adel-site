/* ==========================================================================
   Eng. Adel Hossam — حماية صفحة الامتحان
   منع تحديد النص والنسخ والكليك يمين والطباعة، وتعطيل المعاينة عند الخروج
   من الصفحة، وعلامة مائية باسم الطالب.
   الملف ده بيتحمّل في exam.html بس.
   ========================================================================== */
(function () {
  var SETTINGS = {
    watermark: true,      /* علامة مائية باسم الطالب على الصفحة */
    blurOnLeave: true,    /* يبلور المحتوى لما الطالب يخرج من الصفحة أو يبدّل التطبيق */
    blockPrint: true,     /* يمنع الطباعة و«حفظ كـ PDF» */
    clearClipboard: true  /* يفضّي الحافظة بعد زرار PrintScreen على ويندوز */
  };

  function page() { return document.getElementById('examPage'); }
  if (!page()) return;

  var docEl = document.documentElement;
  docEl.classList.add('ah-exam');

  /* ---------------------------------------------------------------- styles */
  var css = '' +
    'html.ah-exam,html.ah-exam body{-webkit-user-select:none;-moz-user-select:none;-ms-user-select:none;user-select:none;' +
    '-webkit-touch-callout:none;-webkit-tap-highlight-color:rgba(0,0,0,0);}' +
    'html.ah-exam img,html.ah-exam a,html.ah-exam svg{-webkit-user-drag:none;user-drag:none;}' +
    'html.ah-exam ::selection{background:transparent;color:inherit;}' +
    'html.ah-exam ::-moz-selection{background:transparent;color:inherit;}' +
    '.ah-exam-wm{position:fixed;inset:0;z-index:5;pointer-events:none;background-repeat:repeat;' +
    'background-position:center top;opacity:.9;}' +
    'html.ah-exam-leave main,html.ah-exam-leave .exam-bar,html.ah-exam-leave footer{filter:blur(16px);' +
    '-webkit-filter:blur(16px);transition:filter .12s linear;}' +
    '@media print{html.ah-exam body>*{display:none !important;}' +
    'html.ah-exam body::after{content:"الامتحان مش متاح للطباعة";display:block !important;padding:48px;' +
    'font-family:sans-serif;font-size:18px;text-align:center;}}';
  var style = document.createElement('style');
  style.setAttribute('data-ah-exam', '');
  style.appendChild(document.createTextNode(css));
  document.head.appendChild(style);

  /* ------------------------------------------------------------ watermark */
  function escXml(s) {
    return String(s == null ? '' : s).replace(/[<>&"']/g, function (c) {
      return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }
  function tile(text) {
    var t = escXml(text);
    var cells = '';
    [26, 92, 158, 224].forEach(function (y) {
      for (var x = -60; x < 420; x += 190) {
        cells += '<text x="' + x + '" y="' + y + '" font-family="Tahoma,Arial,sans-serif" font-size="11.5"' +
          ' fill="#15332F" fill-opacity="0.14" direction="rtl">' + t + '</text>';
      }
    });
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="380" height="260">' +
      '<g transform="rotate(-24 190 130)">' + cells + '</g></svg>';
    return 'url("data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) + '")';
  }
  var wm = null, wmText = '';
  function paintWatermark(text) {
    if (!SETTINGS.watermark) return;
    text = String(text || '').trim() || 'امتحان';
    if (text === wmText) return;
    wmText = text;
    if (!wm) {
      wm = document.createElement('div');
      wm.className = 'ah-exam-wm';
      wm.setAttribute('aria-hidden', 'true');
      document.body.appendChild(wm);
    }
    wm.style.backgroundImage = tile(text);
    wm.style.backgroundSize = '380px 260px';
  }
  paintWatermark('امتحان');
  if (window.AH && AH.on) {
    AH.on(function (st) {
      if (!st || !st.ready) return;
      var p = st.profile || {};
      var label = (p.name || (st.user && st.user.email) || '');
      if (p.email && p.name) label = p.name + ' · ' + p.email;
      paintWatermark(label);
    });
  }

  /* ------------------------------------------------------------- blockers */
  function editable(el) {
    return !!(el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable));
  }
  ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart', 'drop'].forEach(function (type) {
    document.addEventListener(type, function (e) {
      if (editable(e.target)) return;
      e.preventDefault();
      return false;
    }, true);
  });

  document.addEventListener('keydown', function (e) {
    if (editable(e.target)) return;
    var k = String(e.key || '').toLowerCase();
    var mod = e.ctrlKey || e.metaKey;
    if (mod && ['c', 'x', 'a', 'p', 's', 'u'].indexOf(k) > -1) {
      e.preventDefault();
      return false;
    }
    if (SETTINGS.clearClipboard && k === 'printscreen') {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(' ');
      } catch (err) {}
    }
  }, true);

  document.addEventListener('keyup', function (e) {
    if (editable(e.target)) return;
    if (SETTINGS.clearClipboard && String(e.key || '').toLowerCase() === 'printscreen') {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(' ');
      } catch (err) {}
    }
  }, true);

  /* الطباعة: نقفل قبل ما المتصفح يفتح نافذة الطباعة */
  window.addEventListener('beforeprint', function () {
    if (SETTINGS.blockPrint) docEl.classList.add('ah-exam-leave');
  });
  window.addEventListener('afterprint', function () {
    docEl.classList.remove('ah-exam-leave');
  });

  /* الخروج من الصفحة أو تبديل التطبيق: يبلور المحتوى */
  function setLeave(on) {
    if (!SETTINGS.blurOnLeave) return;
    docEl.classList.toggle('ah-exam-leave', !!on);
  }
  document.addEventListener('visibilitychange', function () { setLeave(document.hidden); });
  window.addEventListener('blur', function () { setLeave(true); });
  window.addEventListener('focus', function () { setLeave(false); });
})();
