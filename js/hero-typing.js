/* ==========================================================
   1) 文章/栏目页封面：下拉时画面轻微缩小，并收成顶部吸顶条
      —— 封面不会彻底消失，始终能看出自己在哪个板块/文章
   2) 标题打字机：站点标题、文章标题、归档/标签页标题都生效
   ========================================================== */
(function () {
  'use strict';

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. 缩小的封面 + 吸顶标题条 ---------- */
  function initSectionBar() {
    var header = document.getElementById('header');
    if (!header) return;

    // 首页保持原样（首页有文章卡片，或路径为 /）；不生成吸顶条
    if (document.querySelector('#main .post-wrapper') || /^\/(index\.html)?$/.test(window.location.pathname)) {
      return;
    }

    var heroImg = header.querySelector('img');
    var src = heroImg ? (heroImg.currentSrc || heroImg.src || heroImg.getAttribute('src')) : '';
    if (!src) return;

    var titleEl = header.querySelector('#header-title h1') || header.querySelector('h1');
    var title = titleEl
      ? (titleEl.textContent || '').replace(/\s+/g, ' ').trim()
      : (document.title || '').split('|')[0].trim();
    if (!title) return;

    var nav = document.getElementById('header-nav');
    var bar = document.createElement('button');
    bar.type = 'button';
    bar.id = 'section-bar';
    bar.className = 'section-bar';
    bar.tabIndex = -1;
    bar.setAttribute('aria-hidden', 'true');
    bar.setAttribute('aria-label', '返回顶部 · ' + title);

    var bg = document.createElement('span');
    bg.className = 'section-bar-bg';
    bg.setAttribute('aria-hidden', 'true');
    bg.style.backgroundImage = 'url("' + src.replace(/"/g, '\\"') + '")';

    var overlay = document.createElement('span');
    overlay.className = 'section-bar-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    var inner = document.createElement('span');
    inner.className = 'section-bar-inner';

    var brand = document.createElement('span');
    brand.className = 'section-bar-brand';
    brand.textContent = 'Ciallo~';

    var dot = document.createElement('span');
    dot.className = 'section-bar-dot';
    dot.setAttribute('aria-hidden', 'true');

    var titleNode = document.createElement('span');
    titleNode.className = 'section-bar-title';
    titleNode.textContent = title;

    inner.appendChild(brand);
    inner.appendChild(dot);
    inner.appendChild(titleNode);
    bar.appendChild(bg);
    bar.appendChild(overlay);
    bar.appendChild(inner);
    document.body.appendChild(bar);

    var ticking = false;

    function syncNav() {
      var navH = nav ? nav.offsetHeight : 56;
      bar.style.height = navH + 'px';
      var navHidden = nav && nav.classList.contains('header-nav-hidden');
      // 导航收起时贴顶；导航出现时紧贴在导航下方，保证版块标题始终可见
      bar.style.top = navHidden ? '0px' : navH + 'px';
    }

    function update() {
      ticking = false;
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      var h = header.offsetHeight || window.innerHeight;

      // 下拉时大图轻微缩一点（1.05 → 1.0），保持画面的“收拢感”
      if (heroImg && !reduce) {
        var p = Math.min(Math.max(y / h, 0), 1);
        heroImg.style.transform = 'scale(' + (1.05 - 0.05 * p).toFixed(4) + ')';
      }

      // 大图滚过约四分之三后，缩成顶部横条
      var threshold = Math.max(h * 0.72, 160);
      var visible = y > threshold;

      bar.classList.toggle('is-visible', visible);
      bar.tabIndex = visible ? 0 : -1;
      bar.setAttribute('aria-hidden', visible ? 'false' : 'true');

      syncNav();
    }

    function requestUpdate() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', function () {
      syncNav();
      requestUpdate();
    }, { passive: true });

    // 点击缩略条回到顶部
    bar.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });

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

  function boot() {
    initSectionBar();
    if (!reduce) initTyping();
  }

  // 不再等 window.load（首屏图片多时可能很晚才触发）；
  // DOM 就绪后立刻生成吸顶条并启动打字机，滚动时随时可用。
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      window.setTimeout(boot, 30);
    }, { once: true });
  } else {
    window.setTimeout(boot, 30);
  }
})();
