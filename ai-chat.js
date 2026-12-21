/* ============================================================
   مساعد مستر عادل — شات الذكاء الاصطناعي
   ملف واحد: بيضيف الزرار + الشات + الستايل. مفيش مكتبات خارجية.
   الإعدادات كلها في ai-chat-config.js
   ============================================================ */
(function () {
  'use strict';
  if (window.__ahAiChatLoaded) return;
  window.__ahAiChatLoaded = true;

  var CFG      = window.AI_CHAT_CONFIG || {};
  var WORKER   = String(CFG.workerUrl || '').trim();
  var TITLE    = CFG.title || 'مساعد عادل حسام';
  var SUB      = CFG.subtitle || 'اسألني في أي حاجة مش فاهمها';
  var HIDE_EXAM = CFG.hideOnExamPages !== false;          // الافتراضي: يختفي في صفحة الامتحان
  var GATE      = CFG.gateToApprovedStudents !== false;    // الافتراضي: للطلبة المقبولين بس
  var MODE      = CFG.hintOnly === true ? 'hint' : 'full';
  var AVATAR   = CFG.avatar || 'ai-chat-avatar.jpg';
  /* فقاعة فوق زرار الشات: بتفضل ظاهرة، وبتختفي لحظة ما إيدك تلمس الشاشة */
  var TIP_ON   = CFG.introBubble !== false;
  var TIP_X    = String(CFG.introText || 'أنا AI مستر عادل، اسألني وهجاوبك في أي سؤال');
  var MAXLEN   = 1000;
  var STORE    = 'ahai-chat-v1';
  var KEEP     = 12;   // عدد الرسايل المحفوظة
  var SEND_N   = 8;    // عدد الرسايل اللي تتبعت للـAI

  if (/admin/i.test(location.pathname)) return;              // لوحة التحكم مش محتاجة الشات
  var examOpen = /exam/i.test(location.pathname) || !!document.querySelector('.exam-bar');
  if (HIDE_EXAM && examOpen) return;

  /* ---------- الحالة ---------- */
  var msgs = [];
  try { msgs = JSON.parse(sessionStorage.getItem(STORE) || '[]') || []; } catch (e) { msgs = []; }
  if (!Array.isArray(msgs)) msgs = [];
  msgs = msgs.filter(function (m) { return m && (m.role === 'user' || m.role === 'model') && typeof m.text === 'string'; });
  var busy = false, lastSend = 0, open = false;
  var allowed = !GATE;   // مقفول لحد ما نتأكد إن الطالب مسجّل ومقبول

  function save() {
    try { sessionStorage.setItem(STORE, JSON.stringify(msgs.slice(-KEEP))); } catch (e) {}
  }

  /* ---------- الستايل ---------- */
  var CSS = ''
  + '.ahai,.ahai *{box-sizing:border-box}'
  + '.ahai-fab{position:fixed;z-index:9000;inset-inline-end:16px;bottom:calc(16px + env(safe-area-inset-bottom));'
  + 'width:58px;height:58px;border-radius:50%;border:0;padding:4px;cursor:pointer;display:grid;place-items:center;color:#fff;'
  + 'background:linear-gradient(135deg,#12A894,#0B7A6B);box-shadow:0 18px 32px -14px rgba(15,157,138,.9);'
  + 'transition:transform .18s,box-shadow .18s;-webkit-tap-highlight-color:transparent}'
  + '.ahai-fab:hover{transform:translateY(-2px);box-shadow:0 22px 36px -14px rgba(15,157,138,.95)}'
  + '.ahai-fab:active{transform:scale(.96)}'
  + '.ahai-fab svg{width:27px;height:27px;pointer-events:none}'
  + '.ahai-fab-img{width:100%;height:100%;border-radius:50%;object-fit:cover;display:block;pointer-events:none}'
  + '.ahai-fab-fb{display:none;font-family:var(--font-dis),"Baloo Bhaijaan 2",sans-serif;font-weight:800;font-size:15px}'
  + '.ahai-noimg .ahai-fab-img{display:none}'
  + '.ahai-noimg .ahai-fab-fb{display:grid;place-items:center;width:100%;height:100%}'
  + '.ahai-fab-badge{position:absolute;inset-inline-start:-2px;bottom:-2px;width:22px;height:22px;border-radius:50%;'
  + 'background:#fff;color:#0B7A6B;display:grid;place-items:center;pointer-events:none;'
  + 'box-shadow:0 6px 14px -6px rgba(17,71,63,.65)}'
  + '.ahai-fab-badge svg{width:13px;height:13px}'
  + 'html[data-theme="dark"] .ahai-fab-badge{background:#0B1322;color:#F2C879;box-shadow:0 0 0 1px rgba(242,200,121,.5)}'
  + '.ahai-fab .ahai-fab-x{display:none}'
  + '.ahai-fab.is-open .ahai-fab-img,.ahai-fab.is-open .ahai-fab-fb,.ahai-fab.is-open .ahai-fab-badge{display:none}'
  + '.ahai-fab.is-open .ahai-fab-x{display:block}'
  + '.ahai-fab.ahai-lift{bottom:calc(84px + env(safe-area-inset-bottom))}'
  + '.ahai-fab[hidden]{display:none!important}'

  /* فقاعة الترحيب فوق زرار الشات */
  + '.ahai-tip{position:fixed;z-index:8999;inset-inline-end:16px;bottom:calc(84px + env(safe-area-inset-bottom));'
  + 'max-width:min(300px,calc(100vw - 32px));padding:9px 14px;border-radius:15px;pointer-events:none;'
  + 'background:var(--ah-surface);color:var(--ah-text);border:1px solid var(--ah-line);box-shadow:var(--ah-shadow);'
  + 'font-family:var(--font-ar),"IBM Plex Sans Arabic",system-ui,sans-serif;font-size:12.5px;line-height:1.6;'
  + 'opacity:0;transform:translateY(4px);transition:opacity .14s ease,transform .14s ease}'
  + '.ahai-tip.in{opacity:1;transform:none}'
  + '.ahai-tip[hidden]{display:none}'
  + '.ahai-tip::after{content:"";position:absolute;inset-inline-end:26px;bottom:-6px;width:12px;height:12px;'
  + 'background:var(--ah-surface);border-inline-end:1px solid var(--ah-line);border-bottom:1px solid var(--ah-line);'
  + 'transform:rotate(45deg);border-end-end-radius:2px}'
  + '.ahai-tip.ahai-lift{bottom:calc(152px + env(safe-area-inset-bottom))}'
  + '@media (prefers-reduced-motion:reduce){.ahai-tip{transition:none!important}}'

  + '.ahai-panel{position:fixed;z-index:9001;inset-inline-end:16px;bottom:calc(86px + env(safe-area-inset-bottom));'
  + 'width:min(380px,calc(100vw - 24px));height:min(560px,calc(100dvh - 130px));display:flex;flex-direction:column;'
  + 'border-radius:24px;overflow:hidden;background:var(--ah-surface);color:var(--ah-text);border:1px solid var(--ah-line);'
  + 'box-shadow:var(--ah-shadow);font-family:var(--font-ar),"IBM Plex Sans Arabic",system-ui,sans-serif;'
  + 'font-size:14px;line-height:1.8;animation:ahai-in .18s ease-out}'
  + '.ahai-panel[hidden]{display:none}'
  + '@keyframes ahai-in{from{opacity:0;transform:translateY(10px) scale(.99)}to{opacity:1;transform:none}}'
  + '@media (max-width:520px){.ahai-panel{inset-inline:8px;width:auto;bottom:calc(82px + env(safe-area-inset-bottom));'
  + 'height:min(calc(100dvh - 150px),620px)}}'

  + '.ahai-head{display:flex;align-items:center;gap:10px;padding:12px 13px;flex:0 0 auto;'
  + 'background:linear-gradient(135deg,#12A894,#0B7A6B);color:#fff}'
  + '.ahai-mark{width:34px;height:34px;border-radius:50%;flex:0 0 auto;display:grid;place-items:center;'
  + 'font-family:var(--font-dis),"Baloo Bhaijaan 2",sans-serif;font-weight:800;font-size:12px;'
  + 'background:rgba(255,255,255,.22);color:#fff;overflow:hidden;padding:0;position:relative;'
  + 'box-shadow:inset 0 0 0 2px rgba(255,255,255,.85)}'
  + '.ahai-mark img{width:100%;height:100%;object-fit:cover;display:block}'
  + '.ahai-mark .ahai-mark-fb{display:none}'
  + '.ahai-noimg .ahai-mark img{display:none}'
  + '.ahai-noimg .ahai-mark .ahai-mark-fb{display:grid;place-items:center;width:100%;height:100%}'
  + '.ahai-ht{min-width:0;line-height:1.25}'
  + '.ahai-ht b{display:block;font-family:var(--font-dis),"Baloo Bhaijaan 2",sans-serif;font-weight:800;font-size:14.5px}'
  + '.ahai-ht span{display:block;font-size:11px;opacity:.88;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
  + '.ahai-hb{margin-inline-start:auto;display:flex;align-items:center;gap:2px;flex:0 0 auto}'
  + '.ahai-hb button{width:32px;height:32px;border-radius:10px;border:0;background:transparent;color:inherit;'
  + 'cursor:pointer;display:grid;place-items:center;padding:0;opacity:.9;transition:background .15s,opacity .15s}'
  + '.ahai-hb button:hover{background:rgba(255,255,255,.18);opacity:1}'
  + '.ahai-hb svg{width:17px;height:17px}'

  + '.ahai-body{flex:1 1 auto;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;'
  + 'padding:14px;display:flex;flex-direction:column;gap:9px;background:var(--ah-bg);'
  + 'scrollbar-width:thin;scrollbar-color:var(--ah-line) transparent}'
  + '.ahai-body::-webkit-scrollbar{width:6px}'
  + '.ahai-body::-webkit-scrollbar-thumb{background:var(--ah-line);border-radius:99px}'
  + '.ahai-body::-webkit-scrollbar-track{background:transparent}'
  + '.ahai-msg{max-width:88%;padding:10px 13px;border-radius:16px;font-size:13.5px;line-height:1.85;'
  + 'word-wrap:break-word;overflow-wrap:anywhere;white-space:normal;unicode-bidi:plaintext}'
  + '.ahai-msg.a{align-self:flex-start;background:var(--ah-bub);border:1px solid var(--ah-line);'
  + 'border-start-start-radius:6px;color:var(--ah-text)}'
  + '.ahai-msg.u{align-self:flex-end;background:linear-gradient(135deg,#12A894,#0B7A6B);color:#fff;'
  + 'border-start-end-radius:6px;box-shadow:0 10px 20px -14px rgba(15,157,138,.9)}'
  + '.ahai-msg.bad{align-self:flex-start;background:var(--ah-badbg);border:1px solid var(--ah-badline);color:var(--ah-badfg);'
  + 'border-start-start-radius:6px;font-size:12.5px}'
  + '.ahai-msg b{font-weight:700}'
  + '.ahai-msg code{font-family:"Space Grotesk",ui-monospace,monospace;font-size:12.5px;background:var(--ah-code);'
  + 'padding:1px 5px;border-radius:6px;direction:ltr;display:inline-block}'
  + '.ahai-msg .ahai-code{display:block;padding:9px 11px;margin:6px 0;border-radius:10px;white-space:pre-wrap;direction:ltr;text-align:left}'
  + '.ahai-hi{align-self:stretch;background:var(--ah-bub);border:1px solid var(--ah-line);border-radius:18px;'
  + 'padding:13px 14px;font-size:13px;color:var(--ah-text)}'
  + '.ahai-hi b{font-family:var(--font-dis),"Baloo Bhaijaan 2",sans-serif;font-weight:800;font-size:14px;display:block;margin-bottom:4px}'
  + '.ahai-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}'
  + '.ahai-chip{border:1px solid var(--ah-line);background:var(--ah-surface);color:var(--ah-text);border-radius:999px;'
  + 'padding:7px 12px;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer;transition:.15s;line-height:1.6}'
  + '.ahai-chip:hover{border-color:var(--ah-acc);color:var(--ah-acc)}'
  + '.ahai-dots{align-self:flex-start;display:flex;gap:4px;padding:12px 14px;border-radius:16px;'
  + 'background:var(--ah-bub);border:1px solid var(--ah-line);border-start-start-radius:6px}'
  + '.ahai-dots i{width:6px;height:6px;border-radius:50%;background:var(--ah-muted);animation:ahai-b 1s infinite}'
  + '.ahai-dots i:nth-child(2){animation-delay:.15s}.ahai-dots i:nth-child(3){animation-delay:.3s}'
  + '@keyframes ahai-b{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}'

  + '.ahai-form{flex:0 0 auto;display:flex;align-items:flex-end;gap:8px;padding:10px 10px 8px;'
  + 'border-top:1px solid var(--ah-line);background:var(--ah-surface)}'
  + '.ahai-in{flex:1 1 auto;min-height:42px;max-height:110px;resize:none;border:1px solid var(--ah-line);'
  + 'background:var(--ah-input);color:var(--ah-text);border-radius:14px;padding:10px 12px;font-family:inherit;'
  + 'font-size:13.5px;line-height:1.6;outline:none;transition:border-color .15s,box-shadow .15s}'
  + '.ahai-in::placeholder{color:var(--ah-muted)}'
  + '.ahai-in:focus{border-color:var(--ah-acc);box-shadow:0 0 0 3px var(--ah-focus)}'
  + '.ahai-send{flex:0 0 auto;width:42px;height:42px;border-radius:14px;border:0;cursor:pointer;display:grid;place-items:center;'
  + 'color:#fff;background:linear-gradient(135deg,#12A894,#0B7A6B);box-shadow:0 12px 22px -14px rgba(15,157,138,.9);'
  + 'transition:transform .15s,opacity .15s}'
  + '.ahai-send:hover{transform:translateY(-1px)}'
  + '.ahai-send:disabled{opacity:.45;cursor:default;transform:none}'
  + '.ahai-send svg{width:19px;height:19px}'
  + '.ahai-note{flex:0 0 auto;text-align:center;font-size:10.5px;color:var(--ah-muted);padding:0 12px 8px;background:var(--ah-surface)}'

  + '.ahai{--ah-surface:#FFFFFF;--ah-bg:#FFFDF8;--ah-bub:#F3FBF8;--ah-input:#FFFFFF;'
  + '--ah-line:rgba(17,71,63,.12);--ah-text:#15332F;--ah-muted:#6E8783;--ah-acc:#0F9D8A;'
  + '--ah-focus:rgba(15,157,138,.14);--ah-code:rgba(15,157,138,.10);'
  + '--ah-badbg:#FFF1EC;--ah-badline:rgba(242,96,58,.35);--ah-badfg:#8A3A1E;'
  + '--ah-shadow:0 26px 54px -28px rgba(17,71,63,.65)}'
  + 'html[data-theme="dark"] .ahai{--ah-surface:#0B1322;--ah-bg:#080E1A;--ah-bub:rgba(255,255,255,.05);'
  + '--ah-input:rgba(255,255,255,.04);--ah-line:rgba(255,255,255,.12);--ah-text:#EEF3FA;--ah-muted:#9AA9BF;'
  + '--ah-acc:#F2C879;--ah-focus:rgba(242,200,121,.14);--ah-code:rgba(242,200,121,.12);'
  + '--ah-badbg:rgba(247,154,154,.10);--ah-badline:rgba(247,154,154,.32);--ah-badfg:#F7B4B4;'
  + '--ah-shadow:0 34px 70px -34px rgba(0,0,0,.95)}'
  + 'html[data-theme="dark"] .ahai-fab{background:linear-gradient(145deg,#F8DEA8,#D8A94F 60%,#C08F35);color:#1a1206;'
  + 'box-shadow:0 20px 44px -22px rgba(242,200,121,.85)}'
  + 'html[data-theme="dark"] .ahai-fab:hover{box-shadow:0 26px 52px -22px rgba(242,200,121,.95)}'
  + 'html[data-theme="dark"] .ahai-head{background:linear-gradient(145deg,rgba(242,200,121,.20),rgba(242,200,121,.06));'
  + 'border-bottom:1px solid rgba(242,200,121,.28);color:#F2C879}'
  + 'html[data-theme="dark"] .ahai-mark{background:rgba(242,200,121,.18);color:#F2C879;'
  + 'box-shadow:inset 0 0 0 1px rgba(242,200,121,.5)}'
  + 'html[data-theme="dark"] .ahai-hb button:hover{background:rgba(242,200,121,.16)}'
  + 'html[data-theme="dark"] .ahai-msg.u{background:linear-gradient(145deg,#F8DEA8,#D8A94F 60%,#C08F35);color:#1a1206;'
  + 'box-shadow:0 14px 30px -18px rgba(242,200,121,.8)}'
  + 'html[data-theme="dark"] .ahai-msg.u code{background:rgba(0,0,0,.12)}'
  + 'html[data-theme="dark"] .ahai-send{background:linear-gradient(145deg,#F8DEA8,#D8A94F 60%,#C08F35);color:#1a1206;'
  + 'box-shadow:0 14px 30px -18px rgba(242,200,121,.85)}'
  + 'html[data-theme="dark"] .ahai-chip:hover{border-color:rgba(242,200,121,.5);color:#F2C879}'
  + '@media (prefers-reduced-motion:reduce){.ahai-panel,.ahai-fab,.ahai-dots i{animation:none!important;transition:none!important}}';

  function injectCSS() {
    var s = document.createElement('style');
    s.id = 'ahai-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---------- أدوات ---------- */
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmt(t) {
    var s = esc(t);
    s = s.replace(/```([\s\S]*?)```/g, function (_, c) {
      return '<code class="ahai-code">' + c.replace(/^\n+|\n+$/g, '') + '</code>';
    });
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    s = s.replace(/(^|\n)[-•*]\s+/g, '$1• ');
    return s.replace(/\n/g, '<br>');
  }
  function pageLabel() {
    var t = (document.title || '').replace(/\s+/g, ' ').trim();
    return t.slice(0, 80);
  }

  /* ---------- الواجهة ---------- */
  var fab, panel, bodyEl, inputEl, sendEl, dots, tip, tipTimer = null;

  function build() {
    var root = document.createElement('div');
    root.className = 'ahai';
    root.dir = 'rtl';

    fab = document.createElement('button');
    fab.type = 'button';
    fab.className = 'ahai-fab';
    fab.setAttribute('aria-label', TITLE);
    fab.setAttribute('aria-expanded', 'false');
    fab.hidden = !allowed;
    fab.innerHTML = ''
      + '<img class="ahai-fab-img" src="' + esc(AVATAR) + '" alt="" aria-hidden="true">'
      + '<span class="ahai-fab-fb" aria-hidden="true">AI</span>'
      + '<span class="ahai-fab-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4 8.9 8.9 0 0 1-3.6-.8L3 21l1.9-5.4A8.3 8.3 0 0 1 4 11.5 8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5z"/></svg></span>'
      + '<svg class="ahai-fab-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

    panel = document.createElement('div');
    panel.className = 'ahai-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'false');
    panel.setAttribute('aria-label', TITLE);
    panel.hidden = true;
    panel.innerHTML = ''
      + '<div class="ahai-head">'
      +   '<span class="ahai-mark"><img src="' + esc(AVATAR) + '" alt=""><span class="ahai-mark-fb">AI</span></span>'
      +   '<div class="ahai-ht"><b>' + esc(TITLE) + '</b><span>' + esc(SUB) + '</span></div>'
      +   '<div class="ahai-hb">'
      +     '<button type="button" class="ahai-reset" aria-label="محادثة جديدة" title="محادثة جديدة">'
      +       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>'
      +     '</button>'
      +     '<button type="button" class="ahai-close" aria-label="اقفل الشات" title="اقفل">'
      +       '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
      +     '</button>'
      +   '</div>'
      + '</div>'
      + '<div class="ahai-body" role="log" aria-live="polite"></div>'
      + '<form class="ahai-form" autocomplete="off">'
      +   '<textarea class="ahai-in" rows="1" maxlength="' + MAXLEN + '" placeholder="اكتب سؤالك هنا…" aria-label="سؤالك"></textarea>'
      +   '<button type="submit" class="ahai-send" aria-label="إرسال">'
      +     '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12H4"/><path d="m11 5-7 7 7 7"/></svg>'
      +   '</button>'
      + '</form>'
      + '<div class="ahai-note">المساعد ممكن يغلط — راجع الإجابة مع المستر</div>';

    root.appendChild(panel);
    if (TIP_ON) {
      tip = document.createElement('div');
      tip.className = 'ahai-tip';
      tip.setAttribute('role', 'status');
      tip.hidden = true;
      tip.textContent = TIP_X;
      root.appendChild(tip);
    }
    root.appendChild(fab);
    document.body.appendChild(root);

    Array.prototype.forEach.call(root.querySelectorAll('img'), function (im) {
      im.addEventListener('error', function () { root.classList.add('ahai-noimg'); });
      if (im.complete && im.naturalWidth === 0) root.classList.add('ahai-noimg');
    });

    bodyEl = panel.querySelector('.ahai-body');
    inputEl = panel.querySelector('.ahai-in');
    sendEl = panel.querySelector('.ahai-send');

    fab.addEventListener('click', toggle);
    panel.querySelector('.ahai-close').addEventListener('click', function () { setOpen(false); });
    panel.querySelector('.ahai-reset').addEventListener('click', function () {
      msgs = []; save(); render();
      if (window.innerWidth > 520) inputEl.focus();
    });
    panel.querySelector('.ahai-form').addEventListener('submit', function (e) {
      e.preventDefault();
      ask(inputEl.value);
    });
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && window.innerWidth > 520) { e.preventDefault(); ask(inputEl.value); }
    });
    inputEl.addEventListener('input', function () {
      inputEl.style.height = 'auto';
      inputEl.style.height = Math.min(inputEl.scrollHeight, 110) + 'px';
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && open) setOpen(false);
    });
    window.addEventListener('resize', placeFab);
    placeFab();
  }

  /* زرار الشات ميتغطّاش على شريط «سلّم الامتحان» */
  function placeFab() {
    if (!fab) return;
    var bar = document.querySelector('.exam-bar');
    var h = bar ? bar.getBoundingClientRect().height : 0;
    fab.classList.toggle('ahai-lift', h > 0);
    if (tip) tip.classList.toggle('ahai-lift', h > 0);
    panel.style.setProperty('--ah-bar', h ? h + 'px' : '0px');
  }

  /* ---------- فقاعة فوق الزرار ----------
     بتفضل ظاهرة طول الوقت، وبتختفي أول ما الإيد تلمس الشاشة،
     وترجع تاني أول ما تترفع. مابتاخدش أي لمسة (pointer-events:none). */
  var tipDown = false;
  function hideTip() {
    if (!tip) return;
    tip.classList.remove('in');
  }
  function showTip() {
    if (!tip || !TIP_ON || !allowed || open || tipDown) return;
    tip.hidden = false;
    requestAnimationFrame(function () { if (tip && !tipDown && allowed && !open) tip.classList.add('in'); });
  }
  function armTip() {
    if (!tip || tip.__armed) return;
    tip.__armed = true;
    var down = function () { tipDown = true; hideTip(); };
    var up = function () { tipDown = false; showTip(); };
    document.addEventListener('pointerdown', down, true);
    document.addEventListener('touchstart', down, { capture: true, passive: true });
    document.addEventListener('mousedown', down, true);
    document.addEventListener('pointerup', up, true);
    document.addEventListener('touchend', up, true);
    document.addEventListener('mouseup', up, true);
    document.addEventListener('pointercancel', up, true);
    document.addEventListener('touchcancel', up, true);
  }

  function setOpen(v) {
    if (v && !allowed) return;
    open = !!v;
    panel.hidden = !open;
    fab.classList.toggle('is-open', open);
    fab.setAttribute('aria-expanded', open ? 'true' : 'false');
    fab.setAttribute('aria-label', open ? 'اقفل الشات' : TITLE);
    if (open) {
      hideTip();
      placeFab();
      if (!bodyEl.childElementCount) render();
      if (window.innerWidth > 520) { try { inputEl.focus(); } catch (e) {} }
      scrollDown();
    } else {
      placeFab();
      showTip();
    }
  }
  function toggle() { if (!allowed) return; setOpen(!open); }
  function scrollDown() { try { bodyEl.scrollTop = bodyEl.scrollHeight; } catch (e) {} }

  function bubble(kind, html) {
    var d = document.createElement('div');
    d.className = 'ahai-msg ' + kind;
    d.innerHTML = html;
    bodyEl.appendChild(d);
    scrollDown();
    return d;
  }

  function hello() {
    var wrap = document.createElement('div');
    wrap.className = 'ahai-hi';
    var tips = [
      'اشرحلي Present Perfect ببساطة',
      'مش فاهم سؤال الـpassive',
      'مسألة في الماث واقف عندها'
    ];
    var html = '<b>أهلاً بيك 👋</b>أنا مساعد المستر. اكتب سؤالك وأنا أشرحلك خطوة خطوة.'
      + (MODE === 'hint' ? '<br><span style="font-size:11.5px">وضع التلميح شغال: هساعدك تفهم من غير ما أديك الإجابة النهائية.</span>' : '')
      + '<div class="ahai-chips">' + tips.map(function (t) {
        return '<button type="button" class="ahai-chip">' + esc(t) + '</button>';
      }).join('') + '</div>';
    wrap.innerHTML = html;
    bodyEl.appendChild(wrap);
    Array.prototype.forEach.call(wrap.querySelectorAll('.ahai-chip'), function (b) {
      b.addEventListener('click', function () { ask(b.textContent); });
    });
    if (!WORKER) {
      var w = document.createElement('div');
      w.className = 'ahai-msg bad';
      w.innerHTML = 'الشات لسه مش متظبط: لازم رابط الوركر يتحط في ملف <code>ai-chat-config.js</code>.';
      bodyEl.appendChild(w);
    }
    scrollDown();
  }

  function render() {
    bodyEl.innerHTML = '';
    hello();
    msgs.forEach(function (m) {
      bubble(m.role === 'user' ? 'u' : 'a', fmt(m.text));
    });
    scrollDown();
  }

  /* ---------- الإرسال ---------- */
  function setBusy(v) {
    busy = v;
    sendEl.disabled = v;
    inputEl.disabled = v;
  }

  function showDots() {
    dots = document.createElement('div');
    dots.className = 'ahai-dots';
    dots.innerHTML = '<i></i><i></i><i></i>';
    bodyEl.appendChild(dots);
    scrollDown();
  }
  function hideDots() {
    if (dots && dots.parentNode) dots.parentNode.removeChild(dots);
    dots = null;
  }

  function fail(text) { bubble('bad', esc(text)); }

  function ask(raw) {
    var text = String(raw || '').trim().slice(0, MAXLEN);
    if (!text || busy) return;
    if (Date.now() - lastSend < 1200) return;
    lastSend = Date.now();

    if (!WORKER) {
      fail('الشات لسه مش متظبط — كلّم المستر يظبط رابط الوركر في ai-chat-config.js.');
      return;
    }

    inputEl.value = '';
    inputEl.style.height = 'auto';
    msgs.push({ role: 'user', text: text });
    save();
    bubble('u', fmt(text));
    setBusy(true);
    showDots();

    var ctrl = null, timer = null;
    try {
      ctrl = new AbortController();
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 60000);
    } catch (e) {}

    fetch(WORKER, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: msgs.slice(-SEND_N).map(function (m) { return { role: m.role, content: m.text }; }),
        page: pageLabel(),
        mode: MODE
      }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        return { ok: res.ok, status: res.status, body: j || {} };
      });
    }).then(function (r) {
      clearTimeout(timer); hideDots(); setBusy(false);
      var b = r.body || {};
      if (r.ok && b.reply) {
        msgs.push({ role: 'model', text: b.reply });
        save();
        bubble('a', fmt(b.reply));
        return;
      }
      if (b.error === 'rate_limited') return fail('في أسئلة كتير دلوقتي — استنى دقيقة وجرّب تاني.');
      if (b.error === 'no_key') return fail('الشات مش متظبط: مفتاح الـAI ناقص عند المستر.');
      if (b.error === 'forbidden_origin') return fail('الشات مش متاح من العنوان ده.');
      if (r.status === 429) return fail('في أسئلة كتير دلوقتي — استنى دقيقة وجرّب تاني.');
      if (b.error === 'bad_request') return fail('السؤال طويل أوي — اختصره وجرّب تاني.');
      fail('حصلت مشكلة مؤقتة. جرّب تاني بعد شوية.' + (b.code ? ' (' + esc(b.code) + ')' : ''));
    }).catch(function (err) {
      clearTimeout(timer); hideDots(); setBusy(false);
      var aborted = err && (err.name === 'AbortError');
      fail(aborted ? 'السؤال خد وقت طويل والرد مجاش. جرّب تاني.' : 'النت قطع أو الشات مش متاح دلوقتي. جرّب تاني.');
    });
  }

  /* ---------- القفل: طلبة مسجّلين ومقبولين بس ---------- */
  function syncGate() {
    if (!fab) return;
    fab.hidden = !allowed;
    if (!allowed) { setOpen(false); hideTip(); return; }
    armTip();
    showTip();
  }

  function applyGate() {
    if (!GATE) { allowed = true; syncGate(); return; }
    var AH = window.AH;
    if (!AH || typeof AH.on !== 'function' || typeof AH.isApproved !== 'function') {
      allowed = false; syncGate(); return;        // مقفول لو مفيش نظام حسابات
    }
    try {
      AH.on(function (st) {
        var ok = false;
        try { ok = !!(st && st.ready && AH.isApproved()); } catch (e) { ok = false; }
        if (ok === allowed) return;
        allowed = ok;
        syncGate();
      });
    } catch (e) { allowed = false; syncGate(); }
  }

  /* ---------- تشغيل ---------- */
  function start() {
    injectCSS();
    build();
    applyGate();
    if (msgs.length) render();
    var t = setInterval(function () {
      if (document.querySelector('.exam-bar')) { placeFab(); clearInterval(t); }
    }, 1500);
    setTimeout(function () { clearInterval(t); }, 12000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
