/* ==========================================================
   1) 文章页封面：下拉时缩放（视差推近）
   2) 标题打字机：站点标题、文章标题、归档/标签页标题都生效
   ========================================================== */
(function () {
  'use strict';

  /* ---------- 1. 滚动缩放（仅文章页） ---------- */
  function initHeroZoom() {
    var header = document.getElementById('header');
    var isPost = !!document.querySelector('article.article');
    var heroImg = header ? header.querySelector('img') : null;
    if (!isPost || !header || !heroImg) return;

    var ticking = false;

    function update() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var h = header.offsetHeight || window.innerHeight;
      var p = Math.min(Math.max(y / h, 0), 1);
      var scale = 1 + p * 0.18;
      var shift = p * 3;
      heroImg.style.transform =
        'scale(' + scale.toFixed(4) + ') translate3d(0,' + shift.toFixed(2) + '%,0)';
    }

    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });

    update();
  }

  /* ---------- 2. 标题打字机 ---------- */
  var TITLE_SELECTOR = [
    '#header-title h1',      // Reimu 首页 / 文章页 / 归档页 / 标签页的页面大标题
    '#page-header h1',       // 兜底
    '#header-title #subtitle' // 首页副标题
  ].join(',');

  function typeTitle(el) {
    if (!el || el.dataset.typingDone === '1') return;

    var full = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!full || full.length < 2) return;

    el.dataset.typingDone = '1';
    el.setAttribute('aria-label', full);
    el.textContent = '';
    el.classList.add('typing-caret');

    var i = 0;
    var BASE = 120;           // 每个字的间隔(ms)

    function step() {
      i += 1;
      el.textContent = full.slice(0, i);
      if (i < full.length) {
        window.setTimeout(step, BASE + Math.random() * 70);
      } else {
        window.setTimeout(function () {
          el.classList.remove('typing-caret');
        }, 1200);
      }
    }

    window.setTimeout(step, 200);
  }

  function initTyping() {
    var nodes = document.querySelectorAll(TITLE_SELECTOR);
    Array.prototype.forEach.call(nodes, typeTitle);
  }

  /* 尊重系统的"减少动态效果"设置 */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function boot() {
    initHeroZoom();
    if (!reduce) initTyping();
  }

  if (document.readyState === 'complete') {
    boot();
  } else {
    window.addEventListener('load', function () {
      window.setTimeout(boot, 60);
    });
  }
})();
