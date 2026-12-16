/*!
 * 友链头像后台刷新
 * - 页面打开后在后台检查头像，不显示任何检测面板/状态点/按钮
 * - 每 60 秒自动复检（页面隐藏时暂停）
 * - 通过 HEAD 对比远端头像的 Last-Modified：有更新才加载新图并在后台换上
 * - 远端可用时以远端最新头像为准，本地头像作为兜底
 * - 本地和远端都失效时，静默显示首字默认头像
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
  var timer = null;
  var running = false;
  var lastRun = 0;

  function firstChar(name) {
    var chars = Array.from((name || '友').trim());
    return chars[0] || '友';
  }

  function cacheBust(src, key) {
    if (!src) return '';
    if (/^(data|blob):/i.test(src)) return src;
    try {
      var u = new URL(src, window.location.href);
      u.searchParams.set(key || '_avatar_t', String(Date.now()));
      return u.href;
    } catch (e) {
      return src + (src.indexOf('?') === -1 ? '?' : '&') + (key || '_avatar_t') + '=' + Date.now();
    }
  }

  function imageHealthy(img) {
    return !!(img && img.complete && img.naturalWidth > 0);
  }

  function waitForImage(img, timeout) {
    if (imageHealthy(img)) return Promise.resolve(true);
    if (!img) return Promise.resolve(false);
    return new Promise(function (resolve) {
      var settled = false;
      var deadline = window.setTimeout(function () {
        finish(imageHealthy(img));
      }, timeout || 2500);

      function finish(ok) {
        if (settled) return;
        settled = true;
        window.clearTimeout(deadline);
        img.removeEventListener('load', onLoad);
        img.removeEventListener('error', onError);
        resolve(ok);
      }

      function onLoad() {
        finish(true);
      }

      function onError() {
        finish(false);
      }

      img.addEventListener('load', onLoad);
      img.addEventListener('error', onError);
    });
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

  function headFingerprint(url) {
    return fetch(url, { method: 'HEAD', cache: 'no-store', mode: 'cors' })
      .then(function (res) {
        if (!res.ok) return null;
        return (
          res.headers.get('last-modified') ||
          res.headers.get('etag') ||
          res.headers.get('content-length') ||
          null
        );
      })
      .catch(function () {
        return null;
      });
  }

  function markHealthy(item) {
    item.iconWrap.classList.remove('is-avatar-fallback');
    item.img.classList.add('lazyloaded');
  }

  function setRemoteImage(item, fingerprint) {
    var remoteUrl = cacheBust(item.remote, '_avatar_refresh');
    return probe(remoteUrl).then(function (ok) {
      if (!ok) throw new Error('Remote avatar unavailable');
      item.img.classList.add('lazyloaded');
      item.img.src = remoteUrl;
      // 主题会用 lazysizes 接管 .article-entry 图片；同步 data-src 防止它把本地图重新盖回来
      item.img.setAttribute('data-src', remoteUrl);
      item.mode = 'remote';
      if (fingerprint) item.fingerprint = fingerprint;
      item.iconWrap.classList.remove('is-avatar-fallback');
    });
  }

  function loadLocal(item) {
    if (!item.localSrc) {
      item.iconWrap.classList.add('is-avatar-fallback');
      return Promise.resolve(false);
    }
    return waitForImage(item.img).then(function (ok) {
      if (ok) {
        markHealthy(item);
        item.mode = 'local';
        return true;
      }
      var localUrl = cacheBust(item.localSrc, '_avatar_local');
      return probe(localUrl).then(function (localOk) {
        if (localOk) {
          item.img.classList.add('lazyloaded');
          item.img.src = localUrl;
          item.img.setAttribute('data-src', localUrl);
          item.mode = 'local';
          item.iconWrap.classList.remove('is-avatar-fallback');
        } else {
          item.iconWrap.classList.add('is-avatar-fallback');
        }
        return localOk;
      });
    });
  }

  function refreshItem(item) {
    var localFallback = function () {
      return loadLocal(item);
    };

    if (!item.remote) return localFallback();

    return headFingerprint(item.remote).then(function (fingerprint) {
      var unchanged = !!(fingerprint && item.fingerprint && fingerprint === item.fingerprint);

      if (unchanged) {
        return waitForImage(item.img).then(function (ok) {
          if (ok) {
            markHealthy(item);
            return null;
          }
          // 本地图失效，即使远端版本号没变，也尝试加载远端图
          return setRemoteImage(item, fingerprint).catch(localFallback);
        });
      }

      // 远端有新版本（或首次没有版本号 / HEAD 失败）：直接尝试远端最新图
      return setRemoteImage(item, fingerprint).catch(function () {
        return waitForImage(item.img).then(function (ok) {
          if (ok) {
            markHealthy(item);
            return null;
          }
          return localFallback();
        });
      });
    });
  }

  function refreshAll() {
    if (running || !items.length) return;
    running = true;
    Promise.all(items.map(refreshItem))
      .catch(function () {
        /* 后台任务静默失败，下一轮继续重试 */
      })
      .then(function () {
        running = false;
        lastRun = Date.now();
      });
  }

  function boot() {
    cards.forEach(function (card) {
      var iconWrap = card.querySelector('.friend-icon-wrap');
      var img = card.querySelector('.friend-icon-wrap img');
      if (!iconWrap || !img) return;

      var nameEl = card.querySelector('.friend-name');
      var name = (nameEl && nameEl.textContent ? nameEl.textContent : '友').trim();
      var localSrc =
        img.getAttribute('src') || img.getAttribute('data-src') || img.currentSrc || '';
      var remote = card.getAttribute('data-avatar-remote') || '';
      var fingerprint = card.getAttribute('data-avatar-remote-updated') || '';

      var fallback = document.createElement('div');
      fallback.className = 'friend-avatar-fallback';
      fallback.setAttribute('aria-hidden', 'true');
      var fallbackChar = document.createElement('span');
      fallbackChar.textContent = firstChar(name);
      fallback.appendChild(fallbackChar);
      iconWrap.appendChild(fallback);

      items.push({
        card: card,
        iconWrap: iconWrap,
        img: img,
        name: name,
        localSrc: localSrc,
        remote: remote,
        fingerprint: fingerprint,
        mode: 'local'
      });
    });

    if (!items.length) return;

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) return;
      if (!lastRun || Date.now() - lastRun > 45000) refreshAll();
    });

    window.addEventListener('pagehide', function () {
      if (timer) window.clearInterval(timer);
    });

    timer = window.setInterval(function () {
      if (!document.hidden) refreshAll();
    }, INTERVAL);

    // 首屏稳定后再静默刷新，避免和图片/字体抢带宽
    window.setTimeout(refreshAll, 350);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
