// The dialog owns the clock, keyboard, pointer capture and saved scores for the game collection.
(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const cards = [...document.querySelectorAll('.game-card')];
  const dialog = $('#arcade');
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const overlay = $('.game-overlay');
  const start = $('#start');
  const pause = $('#pause');
  const sound = $('#sound');
  const keys = new Set();
  const panel = $('#tactics');
  const ability = $('#ability');
  const skill = $('#skill');
  function setSkill(label, ready) {
    if (skill.textContent !== label) skill.textContent = label;
    skill.disabled = !ready;
  }
  const size = 480;
  ctx.scale(canvas.width / size, canvas.height / size);

  const memory = new Map();
  function read(key) {
    if (memory.has(key)) return memory.get(key);
    try { return localStorage.getItem('nine.arcade.' + key); }
    catch { return memory.get(key); }
  }
  function save(key, value) {
    memory.set(key, String(value));
    try { localStorage.setItem('nine.arcade.' + key, String(value)); } catch {}
  }
  function record(card) {
    const best = Number(read(card.dataset.game)) || 0;
    card.querySelector('.record').hidden = !best;
    card.querySelector('.record span').textContent = best;
    return best;
  }
  function setButton(button, label, icon) {
    button.title = label;
    button.setAttribute('aria-label', label);
    button.querySelector('use').setAttribute('href', '#i-' + icon);
  }

  // Short synthesized sound effects. No remote audio or autoplay.
  let audio;
  let audible = read('sound') !== 'off';
  function enableAudio() {
    if (!audible || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch {}
  }
  function effect(type) {
    if (!audible || !audio) return;
    const [from, to, duration] = {
      pop: [440, 1100, .11], hit: [155, 45, .22], jump: [250, 520, .08], boost: [350, 1500, .19]
    }[type];
    const t = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type === 'hit' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(.045, t);
    gain.gain.exponentialRampToValueAtTime(.0001, t + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration);
  }
  function syncSound() {
    setButton(sound, audible ? '关闭音效' : '开启音效', audible ? 'music' : 'muted');
  }
  sound.addEventListener('click', () => {
    audible = !audible;
    save('sound', audible ? 'on' : 'off');
    syncSound();
    enableAudio();
    effect('pop');
  });
  syncSound();

  let state = 'closed';
  let card, game, config, pointer, frameId, last;
  let score, previousBest;
  function setScore(n, info) {
    score = Math.floor(n);
    if ($('#score').textContent !== String(score)) {
      $('#score').textContent = score;
      $('#best').textContent = Math.max(previousBest, score);
    }
    if ($('#extra').textContent !== info) $('#extra').textContent = info;
  }
  function saveScore() {
    if (score > 0 && score > (Number(read(card.dataset.game)) || 0)) {
      save(card.dataset.game, score);
      record(card);
    }
  }
  function stopInput() {
    keys.clear();
    if (pointer !== undefined && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    pointer = undefined;
    game?.release?.();
  }
  function showMessage(next, title, description, label) {
    state = next;
    cancelAnimationFrame(frameId);
    stopInput();
    $('#message').textContent = title;
    $('#rules').textContent = description;
    start.querySelector('span').textContent = label;
    $('#retry').hidden = state !== 'paused';
    overlay.hidden = false;
    panel.inert = true;
    ability.inert = true;
    pause.disabled = state !== 'paused';
    if (state === 'paused') setButton(pause, '继续游戏', 'play');
    else setButton(pause, '暂停游戏', 'pause');
    if (dialog.open) start.focus({preventScroll:true});
  }
  function finish(summary, result) {
    if (state !== 'playing') return;
    saveScore();
    showMessage('finished', result || (score > previousBest ? '刷新纪录！' : '本局结束'), summary + '\n本局得分 ' + score, '再来一局');
  }
  function reset(fresh = false) {
    previousBest = record(card);
    $('#best').textContent = previousBest;
    panel.hidden = card.dataset.game !== 'defense';
    ability.hidden = !config.skill;
    panel.onclick = null;
    panel.replaceChildren();
    game = config.create({ctx, keys, setScore, effect, finish, panel, setSkill, fresh});
    game.draw();
    $('#objective').textContent = game.objective?.() || '';
  }
  function showGame(selected) {
    card = selected;
    const id = selected.dataset.game;
    dialog.dataset.game = id;
    config = window.nineGames[id];
    const name = selected.querySelector('strong').textContent;
    $('#game-title').textContent = name;
    canvas.setAttribute('aria-label', name);
    $('#game-help').textContent = config.help;
    reset();
    showMessage('ready', game.resume ? '继续守卫核心' : config.title, game.resume || config.rules, game.resume ? '继续挑战' : '开始游戏');
    if (game.resume) $('#retry').hidden = false;
    dialog.showModal();
    start.focus({preventScroll:true});
  }
  function tick(now) {
    if (state !== 'playing') return;
    // Keep fast collisions stable even on a slow frame, without simulating time spent away.
    let dt = Math.min((now - last) / 1000, .06);
    last = now;
    while (dt > 0 && state === 'playing') {
      const step = Math.min(dt, 1/90);
      game.update(step);
      dt -= step;
    }
    game.draw();
    if (game.objective) {
      const label=game.objective();
      if ($('#objective').textContent!==label) $('#objective').textContent=label;
    }
    if (state === 'playing') frameId = requestAnimationFrame(tick);
  }
  function play(restart) {
    if (state === 'playing' || !dialog.open) return;
    enableAudio();
    if (restart || state === 'finished') reset(true);
    panel.inert = false;
    ability.inert = false;
    state = 'playing';
    overlay.hidden = true;
    pause.disabled = false;
    setButton(pause, '暂停游戏 (P)', 'pause');
    canvas.focus({preventScroll:true});
    last = performance.now();
    frameId = requestAnimationFrame(tick);
  }
  function suspend() {
    if (state !== 'playing') return;
    saveScore();
    showMessage('paused', '游戏暂停', '当前得分 ' + score, '继续游戏');
  }
  function togglePause() {
    if (state === 'paused') play(false);
    else suspend();
  }
  function exit() {
    cancelAnimationFrame(frameId);
    stopInput();
    saveScore();
    state = 'closed';
    panel.onclick = null;
    game = null;
    dialog.close();
  }

  for (const item of cards) {
    record(item);
    item.addEventListener('click', () => showGame(item));
  }
  skill.addEventListener('click', () => {
    if (state !== 'playing') return;
    game.skill?.();
    canvas.focus({preventScroll:true});
  });
  start.addEventListener('click', () => play(false));
  $('#retry').addEventListener('click', () => play(true));
  pause.addEventListener('click', togglePause);
  $('#exit').addEventListener('click', exit);
  dialog.addEventListener('cancel', event => { event.preventDefault(); exit(); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
      if (state === 'playing') suspend();
      else exit();
    }
  });
  window.addEventListener('blur', suspend);
  window.addEventListener('pagehide', suspend);
  document.addEventListener('visibilitychange', () => { if (document.hidden) suspend(); });
  dialog.addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === 'KeyP') {
      event.preventDefault();
      if (!event.repeat) togglePause();
      return;
    }
    if (state !== 'playing' || !['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','Enter'].includes(event.code)) return;
    if (event.target !== canvas && ['Space','Enter'].includes(event.code)) return;
    event.preventDefault();
    if (event.code === 'Space' && game.skill && !event.repeat) game.skill();
    keys.add(event.code);
    game.key?.(event.code, event.repeat);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  function point(event, first) {
    const rect = canvas.getBoundingClientRect();
    game.point((event.clientX - rect.left) * size / rect.width, (event.clientY - rect.top) * size / rect.height, first);
  }
  canvas.addEventListener('pointerdown', event => {
    if (state !== 'playing' || pointer !== undefined || event.button !== 0) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    point(event, true);
  });
  canvas.addEventListener('pointermove', event => {
    if (pointer === event.pointerId && state === 'playing') point(event, false);
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (event.pointerId === pointer) {
      pointer = undefined;
      game?.release?.();
    }
  });
})();
