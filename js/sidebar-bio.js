/* ==========================================================
   侧边栏简介：把多行简介拆成三行，并给 Location 加上红色定位针
   ========================================================== */
(function () {
  'use strict';

  var PIN_SVG =
    '<svg class="bio-pin" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path fill="currentColor" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>' +
    '</svg>';

  function enhanceSidebarBio() {
    var el = document.querySelector('.sidebar-description');
    if (!el || el.dataset.bioEnhanced === '1') return;

    var lines = (el.textContent || '')
      .split(/\r?\n/)
      .map(function (line) { return line.trim(); })
      .filter(Boolean);

    if (lines.length < 2) return;

    el.dataset.bioEnhanced = '1';
    el.textContent = '';

    lines.forEach(function (line, index) {
      var span = document.createElement('span');
      var location = line.match(/^(?:Location|地址|坐标)\s*[:：]\s*(.+)$/i);

      if (location) {
        span.className = 'bio-line bio-location';
        span.innerHTML = PIN_SVG;
        var place = document.createElement('span');
        place.textContent = location[1];
        span.appendChild(place);
      } else {
        span.className = 'bio-line ' + (index === 0 ? 'bio-school' : 'bio-motto');
        span.textContent = line;
      }

      el.appendChild(span);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', enhanceSidebarBio);
  } else {
    enhanceSidebarBio();
  }
})();
