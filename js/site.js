(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const nav = $('#nav');
  const menu = $('.menu');
  const search = $('#site-search');
  const clear = $('#clear-search');
  const status = $('#search-status');
  const themeButton = $('#theme');
  const sections = [...document.querySelectorAll('[data-section]')];
  const recommendations = $('#recommendations');
  let wasOpen = false;
  const platforms = [...document.querySelectorAll('.platform button')];
  const entries = [...document.querySelectorAll('[data-search-item]')].map(el => ({
    el: el.closest('li') || el,
    section: el.closest('section'),
    words: [el.closest('section').querySelector('h2, summary').textContent, el.textContent, el.dataset.searchText].join(' ').toLowerCase()
  }));


  function syncTheme() {
    const dark = document.documentElement.dataset.theme === 'dark';
    themeButton.querySelector('use').setAttribute('href', dark ? '#i-sun' : '#i-moon');
    themeButton.title = dark ? '切换浅色模式' : '切换深色模式';
    themeButton.setAttribute('aria-label', themeButton.title);
    $('meta[name="theme-color"]').content = dark ? '#101c30' : '#f5f9ff';
  }
  themeButton.addEventListener('click', () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem('nine.theme', root.dataset.theme); } catch {}
    syncTheme();
  });
  syncTheme();

  function toggleMenu(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
  }
  menu.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) toggleMenu(false);
  });

  const navLinks = [...nav.querySelectorAll('a')];
  let active = '';
  function markSection() {
    const marker = $('.masthead').offsetHeight + 60;
    const atBottom = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 3;
    const visible = sections.filter(s => !s.hidden && s.id !== 'games');
    const target = visible.find(s => '#' + s.id === location.hash);
    // On a tall screen the final two anchors can share the same scroll position.
    const current = atBottom
      ? (target && target.getBoundingClientRect().top >= marker - 40 ? target : visible.at(-1))
      : visible.filter(s => s.getBoundingClientRect().top <= marker).at(-1);
    const id = document.body.classList.contains('searching') ? '' : '#' + (current?.id || 'top');
    if (id === active) return;
    active = id;
    for (const link of navLinks) {
      if (link.hash === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', markSection, {passive:true});
  window.addEventListener('resize', markSection);
  window.addEventListener('hashchange', markSection);
  markSection();

  let platform = '';
  let beforeSearch = 0;
  function filter() {
    const query = search.value.trim().toLowerCase();
    const wasSearching = document.body.classList.contains('searching');
    if (query && !wasSearching) {
      beforeSearch = window.scrollY;
      wasOpen = recommendations.open;
    }
    const terms = query.split(/\s+/);
    let found = 0;
    for (const {el, words} of entries) {
      const match = query ? terms.every(word => words.includes(word)) :
        (!platform || !el.closest('#downloads') || words.includes(platform));
      el.hidden = !match;
      if (match) found += 1;
    }
    document.querySelectorAll('.dl-group').forEach(group => {
      group.hidden = !group.querySelector('li:not([hidden])');
    });
    sections.forEach(section => {
      section.hidden = !entries.some(entry => entry.section === section && !entry.el.hidden);
    });
    if (query) recommendations.open = !$('#games').hidden;
    else if (wasSearching) recommendations.open = wasOpen;
    status.textContent = found ? '找到 ' + found + ' 项内容' : '没有找到匹配的内容，试试其他关键词。';
    status.hidden = !query;
    clear.hidden = !search.value && !document.body.classList.contains('search-open');
    document.body.classList.toggle('searching', !!query);
    if (query || wasSearching) window.scrollTo({top: query ? 0 : beforeSearch, behavior: 'instant'});
    markSection();
  }
  platforms.forEach((button, i) => button.addEventListener('click', () => {
    platform = i ? button.textContent.toLowerCase() : '';
    platforms.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    filter();
  }));
  function openSearch() {
    toggleMenu(false);
    if (matchMedia('(max-width:720px)').matches) {
      document.body.classList.add('search-open');
      clear.hidden = false;
    }
    search.focus();
  }
  function closeSearch() {
    document.body.classList.remove('search-open');
    search.value = '';
    filter();
    search.blur();
  }
  search.addEventListener('input', filter);
  $('.mobile-search').addEventListener('click', openSearch);
  clear.addEventListener('click', closeSearch);
  document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', () => {
    if (search.value) closeSearch();
  }));
  document.addEventListener('keydown', event => {
    if ($('#arcade').open || event.isComposing) return;
    if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey &&
        !event.target.matches('input, textarea, [contenteditable]')) {
      event.preventDefault();
      openSearch();
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      toggleMenu(false);
      closeSearch();
    }
  });
})();
