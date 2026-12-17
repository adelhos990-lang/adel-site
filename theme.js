/* الوضع الفاتح / الداكن */
(function () {
  var KEY = 'ah-theme';
  var root = document.documentElement;
  function apply(t) {
    var dark = t === 'dark';
    var l = document.getElementById('cssLight'), d = document.getElementById('cssDark');
    if (l) l.disabled = dark;
    if (d) d.disabled = !dark;
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#060A12' : '#FFF8ED');
    var bs = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < bs.length; i++) {
      bs[i].setAttribute('aria-pressed', dark ? 'true' : 'false');
      bs[i].setAttribute('aria-label', dark ? 'الوضع الفاتح' : 'الوضع الداكن');
      bs[i].setAttribute('title', dark ? 'الوضع الفاتح' : 'الوضع الداكن');
    }
  }
  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) {}
  apply(stored === 'dark' ? 'dark' : 'light');
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-theme-toggle]') : null;
    if (!t) return;
    e.preventDefault();
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch (err) {}
    apply(next);
  });
})();
