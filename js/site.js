/* 一许轻唱的一隅 — 交互脚本
   无依赖。动效均通过 CSS 完成，此处只负责状态切换。 */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 标记脚本已接管：CSS 据此决定是否启用滚动揭示的初始隐藏状态。
  // 若脚本加载失败，页面内容仍保持可见。
  document.documentElement.classList.add('js-on');

  /* ---------- 顶部栏：滚动后收紧 ---------- */

  var masthead = document.getElementById('masthead');
  var lastY = 0;
  var ticking = false;

  function updateMasthead() {
    var y = window.scrollY || window.pageYOffset;
    if (masthead) masthead.classList.toggle('is-stuck', y > 24);
    lastY = y;
    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      window.requestAnimationFrame(updateMasthead);
      ticking = true;
    }
  }, { passive: true });
  updateMasthead();

  /* ---------- 滚动揭示：标题、卡片依次进入 ---------- */

  var revealTargets = [];
  document.querySelectorAll('.section-head, .tool, .dl-group, .site-list li, .toc').forEach(function (el, i) {
    el.setAttribute('data-reveal', '');
    // 同一区块内依次错开，避免同时涌入
    el.style.setProperty('--d', (i % 4) * 70 + 'ms');
    revealTargets.push(el);
  });

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealTargets.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        obs.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

    revealTargets.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- 区块进入：展开标题下的细线 ---------- */

  var sections = Array.prototype.slice.call(document.querySelectorAll('[data-section]'));
  if ('IntersectionObserver' in window) {
    var sectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) entry.target.classList.add('is-in');
      });
    }, { rootMargin: '0px 0px -20% 0px', threshold: 0.05 });
    sections.forEach(function (s) { sectionObserver.observe(s); });
  } else {
    sections.forEach(function (s) { s.classList.add('is-in'); });
  }

  /* ---------- 导航高亮：当前所在区块 ---------- */

  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[href^="#"]'));
  if ('IntersectionObserver' in window && navLinks.length) {
    var navObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var id = entry.target.getAttribute('id');
        navLinks.forEach(function (link) {
          link.classList.toggle('is-active', link.getAttribute('href') === '#' + id);
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { navObserver.observe(s); });

    // 回到首屏时清除高亮（首屏不属于任何导航区块）
    var hero = document.getElementById('top');
    if (hero) {
      var heroObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            navLinks.forEach(function (link) { link.classList.remove('is-active'); });
          }
        });
      }, { rootMargin: '-45% 0px -40% 0px', threshold: 0 });
      heroObserver.observe(hero);
    }
  }

  /* ---------- 搜索：实时过滤 ---------- */

  var search = document.getElementById('site-search');
  var clear = document.getElementById('clear-search');
  var empty = document.getElementById('empty-state');
  var items = Array.prototype.slice.call(document.querySelectorAll('[data-search-item]'));
  var searchBox = search ? search.closest('.search') : null;

  function applyFilter() {
    var query = (search.value || '').trim().toLowerCase();
    var visible = 0;

    items.forEach(function (item) {
      var text = (item.getAttribute('data-search-text') || item.textContent || '').toLowerCase();
      var match = !query || text.indexOf(query) !== -1;
      item.classList.toggle('is-filtered', !match);
      if (match) visible += 1;
    });

    // 整块内容都被过滤掉时，隐藏该区块
    sections.forEach(function (section) {
      var hasVisible = section.querySelector('[data-search-item]:not(.is-filtered)');
      section.classList.toggle('is-empty', !hasVisible);
    });

    if (empty) empty.hidden = visible > 0;
    if (clear) clear.hidden = !query;
    if (searchBox) searchBox.classList.toggle('has-value', !!query);
    document.body.classList.toggle('is-searching', !!query);

    // 有查询且首屏已滚过时，把结果区带回视野
    if (query && visible > 0 && lastY > window.innerHeight * 0.5) {
      var anchor = document.querySelector('.section:not(.is-empty)');
      if (anchor) {
        anchor.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }
  }

  if (search) {
    search.addEventListener('input', applyFilter);

    // 按 / 聚焦搜索，Esc 清空
    document.addEventListener('keydown', function (event) {
      var tag = (event.target && event.target.tagName) || '';
      var typing = tag === 'INPUT' || tag === 'TEXTAREA' || event.target.isContentEditable;

      if (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        search.focus();
      } else if (event.key === 'Escape' && document.activeElement === search) {
        if (search.value) {
          search.value = '';
          applyFilter();
        } else {
          search.blur();
        }
      }
    });
  }

  if (clear) {
    clear.addEventListener('click', function () {
      search.value = '';
      applyFilter();
      search.focus();
    });
  }

  /* ---------- 复制 QQ ---------- */

  document.querySelectorAll('.copy-qq').forEach(function (button) {
    button.addEventListener('click', function () {
      var value = button.getAttribute('data-qq');
      var done = function () {
        button.classList.add('is-copied');
        window.setTimeout(function () { button.classList.remove('is-copied'); }, 1800);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(value).then(done, function () {
          window.prompt('复制 QQ 号码：', value);
        });
      } else {
        // 旧环境降级
        var temp = document.createElement('textarea');
        temp.value = value;
        temp.setAttribute('readonly', '');
        temp.style.position = 'absolute';
        temp.style.left = '-9999px';
        document.body.appendChild(temp);
        temp.select();
        try {
          document.execCommand('copy');
          done();
        } catch (err) {
          window.prompt('复制 QQ 号码：', value);
        }
        document.body.removeChild(temp);
      }
    });
  });
})();
