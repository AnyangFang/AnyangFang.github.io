/*!
 * 友链头像实时检测
 * - 页面打开后立即检测每个友链头像是否可加载
 * - 每 60 秒自动复检（页面不可见时暂停），支持手动“重新检测”
 * - 头像失效时自动换成首字默认头像，并在卡片角标 + 底部状态栏提示
 * - 头像恢复后自动切回原图
 */
(function () {
  'use strict';

  var wrap = document.querySelector('.friend-wrap');
  if (!wrap) return;

  var cards = Array.prototype.slice.call(wrap.querySelectorAll('.friend-item-wrap'));
  if (!cards.length) return;

  var INTERVAL = 60000;
  var PROBE_TIMEOUT = 8000;
  var items = [];
  var monitor = null;
  var running = false;
  var lastChecked = 0;
  var timer = null;

  function createMonitor() {
    var el = document.createElement('div');
    el.className = 'friend-avatar-monitor';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('data-state', 'checking');

    var dot = document.createElement('span');
    dot.className = 'friend-avatar-monitor-dot';
    dot.setAttribute('aria-hidden', 'true');

    var text = document.createElement('span');
    text.className = 'friend-avatar-monitor-text';
    text.textContent = '正在检测友链头像…';

    var time = document.createElement('span');
    time.className = 'friend-avatar-monitor-time';
    time.textContent = '检测中…';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'friend-avatar-monitor-refresh';
    btn.setAttribute('aria-label', '重新检测友链头像');
    btn.textContent = '重新检测';

    el.appendChild(dot);
    el.appendChild(text);
    el.appendChild(time);
    el.appendChild(btn);

    return { el: el, text: text, time: time, btn: btn };
  }

  function firstChar(name) {
    var chars = Array.from((name || '友').trim());
    return chars[0] || '友';
  }

  function buildProbeUrl(src) {
    if (!src) return '';
    if (/^(data|blob):/i.test(src)) return src;
    try {
      var u = new URL(src, window.location.href);
      u.searchParams.set('_avatar_check', String(Date.now()));
      return u.href;
    } catch (e) {
      return src + (src.indexOf('?') === -1 ? '?' : '&') + '_avatar_check=' + Date.now();
    }
  }

  function probe(url) {
    return new Promise(function (resolve) {
      if (!url) {
        resolve(false);
        return;
      }
      if (/^(data|blob):/i.test(url)) {
        resolve(true);
        return;
      }
      var img = new Image();
      var settled = false;
      var deadline = window.setTimeout(function () {
        finish(false);
      }, PROBE_TIMEOUT);

      function finish(ok) {
        if (settled) return;
        settled = true;
        window.clearTimeout(deadline);
        img.onload = null;
        img.onerror = null;
        resolve(ok);
      }

      img.onload = function () {
        finish(true);
      };
      img.onerror = function () {
        finish(false);
      };
      img.src = url;
    });
  }

  function parseItem(card) {
    var iconWrap = card.querySelector('.friend-icon-wrap');
    var img = card.querySelector('.friend-icon-wrap img');
    if (!iconWrap || !img) return null;

    var nameEl = card.querySelector('.friend-name');
    var name = (nameEl && nameEl.textContent ? nameEl.textContent : '友').trim();
    var src = img.getAttribute('data-src') || img.getAttribute('src') || img.currentSrc || '';

    var fallback = document.createElement('div');
    fallback.className = 'friend-avatar-fallback';
    fallback.setAttribute('aria-hidden', 'true');
    var fallbackChar = document.createElement('span');
    fallbackChar.textContent = firstChar(name);
    fallback.appendChild(fallbackChar);
    iconWrap.appendChild(fallback);

    var status = document.createElement('span');
    status.className = 'friend-avatar-status';
    status.setAttribute('aria-hidden', 'true');
    var statusDot = document.createElement('span');
    statusDot.className = 'friend-avatar-status-dot';
    status.appendChild(statusDot);
    iconWrap.appendChild(status);

    card.setAttribute('data-avatar-state', 'checking');

    return {
      card: card,
      iconWrap: iconWrap,
      img: img,
      name: name,
      src: src,
      state: 'checking'
    };
  }

  function formatTime(ts) {
    try {
      return new Date(ts).toLocaleTimeString('zh-CN', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (e) {
      return new Date(ts).toTimeString().slice(0, 8);
    }
  }

  function renderSummary(results) {
    if (!monitor) return;
    var total = items.length;
    var ok = 0;
    var failedNames = [];
    items.forEach(function (item) {
      if (item.state === 'ok') {
        ok += 1;
      } else {
        failedNames.push(item.name);
      }
    });
    var bad = total - ok;

    monitor.el.setAttribute('data-state', bad ? 'error' : 'ok');
    if (bad) {
      monitor.text.textContent =
        '友链头像实时检测：' + ok + ' / ' + total + ' 正常，' + bad + ' 个已使用默认头像';
      monitor.el.setAttribute('title', '头像异常：' + failedNames.join('、'));
    } else {
      monitor.text.textContent = '友链头像实时检测：' + ok + ' / ' + total + ' 正常';
      monitor.el.setAttribute('title', '所有友链头像加载正常');
    }
    monitor.time.textContent =
      '最近 ' + formatTime(lastChecked) + ' 更新 · 每 60 秒自动检测';
    monitor.btn.disabled = false;
    monitor.btn.textContent = '重新检测';
  }

  function setChecking() {
    if (!monitor) return;
    monitor.el.setAttribute('data-state', 'checking');
    monitor.text.textContent = '正在检测友链头像…';
    monitor.time.textContent = '检测中…';
    monitor.btn.disabled = true;
    monitor.btn.textContent = '检测中…';
    monitor.el.removeAttribute('title');
  }

  function checkAll() {
    if (running || !items.length) return;
    running = true;
    setChecking();

    var jobs = items.map(function (item) {
      var wasError = item.state === 'error';
      var url = buildProbeUrl(item.src);
      return probe(url).then(function (ok) {
        item.state = ok ? 'ok' : 'error';
        item.card.setAttribute('data-avatar-state', item.state);

        if (ok) {
          item.iconWrap.classList.remove('is-avatar-fallback');
          // 之前失效、现在恢复：用带缓存破坏参数的地址重新载入，避免浏览器沿用失败缓存
          if (wasError || !item.img.getAttribute('src')) item.img.src = url;
        } else {
          item.iconWrap.classList.add('is-avatar-fallback');
        }
        return ok;
      });
    });

    Promise.all(jobs)
      .then(function () {
        running = false;
        lastChecked = Date.now();
        renderSummary();
      })
      .catch(function () {
        running = false;
        items.forEach(function (item) {
          item.state = 'error';
          item.card.setAttribute('data-avatar-state', 'error');
          item.iconWrap.classList.add('is-avatar-fallback');
        });
        lastChecked = Date.now();
        renderSummary();
      });
  }

  function boot() {
    monitor = createMonitor();
    wrap.insertAdjacentElement('beforebegin', monitor.el);

    cards.forEach(function (card) {
      var item = parseItem(card);
      if (item) items.push(item);
    });

    if (!items.length) {
      monitor.el.remove();
      monitor = null;
      return;
    }

    monitor.btn.addEventListener('click', function () {
      if (!running) checkAll();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (!lastChecked || Date.now() - lastChecked > 45000) checkAll();
    });

    window.addEventListener('pagehide', function () {
      if (timer) window.clearInterval(timer);
    });

    timer = window.setInterval(function () {
      if (!document.hidden) checkAll();
    }, INTERVAL);

    // 等首屏稳定一点点再发起检测，避免和图片/字体加载抢带宽
    window.setTimeout(checkAll, 180);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
