/* ==========================================================
   1) 文章页封面：下拉时缩放（视差推近）
   2) 站点标题 / 文章标题：从左往右打字机效果
   ========================================================== */
(function () {
  'use strict';

  /* ---------------- 1. 滚动缩放 ---------------- */
  var header = document.getElementById('header');
  var isPost = !!document.querySelector('article.article');
  var heroImg = header ? header.querySelector('img') : null;

  if (isPost && header && heroImg) {
    var ticking = false;

    var update = function () {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var h = header.offsetHeight || window.innerHeight;
      var p = Math.min(Math.max(y / h, 0), 1);     // 0 → 1 滚动进度
      var scale = 1 + p * 0.18;                     // 放大到 1.18
      var shift = p * 3;                            // 轻微上移
      heroImg.style.transform =
        'scale(' + scale.toFixed(4) + ') translate3d(0,' + shift.toFixed(2) + '%,0)';
    };

    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    update();
  }

  /* ---------------- 2. 标题打字机 ---------------- */
  var titles = document.querySelectorAll('#header-title h1');

  Array.prototype.forEach.call(titles, function (el) {
    var full = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!full) return;

    el.setAttribute('aria-label', full);
    el.textContent = '';
    el.classList.add('typing-caret');

    var i = 0;
    var BASE = 110;      // 每个字之间的基础间隔(ms)

    var step = function () {
      i += 1;
      el.textContent = full.slice(0, i);
      if (i < full.length) {
        window.setTimeout(step, BASE + Math.random() * 80);
      } else {
        window.setTimeout(function () {
          el.classList.remove('typing-caret');
        }, 900);
      }
    };

    window.setTimeout(step, 260);
  });
})();
