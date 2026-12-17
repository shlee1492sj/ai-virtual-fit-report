/* =========================================================
   AI Virtual Fit — presentation.js
   Core engine: scaling, navigation, TOC, notes, video, lightbox,
   detail drawers, replay/skip, count-up.
   Presenter moves on manually — no auto-advance.
   ========================================================= */
(function () {
  'use strict';
  const stage = document.getElementById('stage');
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const hooks = {};               // id -> {enter, leave}
  let cur = -1;
  let startTime = Date.now();

  /* ---------- scaling ---------- */
  function fit() {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.transform = `scale(${s}) translate(-50%, -50%)`;
    stage.style.transformOrigin = '0 0';
    stage.style.left = '50%'; stage.style.top = '50%';
    // translate(-50%,-50%) after scale works in stage units
  }
  window.addEventListener('resize', fit); fit();

  /* ---------- count-up ---------- */
  function countUp(root) {
    root.querySelectorAll('[data-count]').forEach(el => {
      const to = parseFloat(el.dataset.count);
      const from = parseFloat(el.dataset.from || '0');
      const dec = parseInt(el.dataset.dec || '0', 10);
      const host = el.closest('[data-a]');
      const cssD = host ? parseInt((getComputedStyle(host).getPropertyValue('--d') || '0').trim(), 10) : 0;
      const delay = (parseInt(el.dataset.delay || '0', 10) || 0) + (isNaN(cssD) ? 0 : cssD) + 300;
      const dur = 1200;
      const fmt = v => v.toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
      el.textContent = fmt(from);
      clearTimeout(el._t); cancelAnimationFrame(el._raf);
      if (root.classList.contains('skip')) { el.textContent = fmt(to); return; }
      el._t = setTimeout(() => {
        const t0 = performance.now();
        const step = now => {
          const p = Math.min(1, (now - t0) / dur);
          const e = 1 - Math.pow(1 - p, 3);
          el.textContent = fmt(from + (to - from) * e);
          if (p < 1) el._raf = requestAnimationFrame(step);
        };
        el._raf = requestAnimationFrame(step);
      }, delay);
    });
  }
  function finishCounts(root) {
    root.querySelectorAll('[data-count]').forEach(el => {
      clearTimeout(el._t); cancelAnimationFrame(el._raf);
      const dec = parseInt(el.dataset.dec || '0', 10);
      el.textContent = parseFloat(el.dataset.count).toLocaleString('ko-KR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    });
  }

  /* ---------- play / replay / skip ---------- */
  function play(sc) {
    sc.classList.remove('play', 'skip');
    void sc.offsetWidth;            // reflow → restart CSS animations
    sc.classList.add('play');
    countUp(sc);
  }
  function skip() {
    const sc = scenes[cur]; if (!sc) return;
    sc.classList.add('skip');
    finishCounts(sc);
    const h = hooks[sc.id]; if (h && h.skip) h.skip(sc);
  }
  function replay() {
    const sc = scenes[cur]; if (!sc) return;
    const h = hooks[sc.id];
    if (h && h.leave) h.leave(sc);
    play(sc);
    if (h && h.enter) h.enter(sc, true);
  }

  /* ---------- video helpers ---------- */
  function stopVideos(sc) {
    sc.querySelectorAll('video').forEach(v => { try { v.pause(); } catch (e) {} });
  }

  /* ---------- navigation ---------- */
  function go(i, opts = {}) {
    i = Math.max(0, Math.min(scenes.length - 1, i));
    if (i === cur && !opts.force) return;
    const prev = scenes[cur];
    if (prev) {
      const h = hooks[prev.id]; if (h && h.leave) h.leave(prev);
      stopVideos(prev);
      prev.classList.remove('active');
      setTimeout(() => { if (!prev.classList.contains('active')) prev.classList.remove('play', 'skip'); }, 700);
    }
    closeOverlays();
    cur = i;
    const sc = scenes[cur];
    sc.classList.add('active');
    play(sc);
    const h = hooks[sc.id]; if (h && h.enter) h.enter(sc, false);
    updateChrome();
    if (location.hash !== '#' + sc.id) history.replaceState(null, '', '#' + sc.id);
  }
  const next = () => go(cur + 1);
  const prev = () => go(cur - 1);

  /* ---------- chrome (progress / hud / toc / notes) ---------- */
  const partNames = { '01': 'PART 01 · 서비스 가치', '02': 'PART 02 · 실제 서비스 경험', '03': 'PART 03 · 개발 성과 및 기술', 'AX': 'APPENDIX · 기술 부록' };
  function updateChrome() {
    const sc = scenes[cur];
    document.querySelector('#progress i').style.width = ((cur + 1) / scenes.length * 100) + '%';
    document.getElementById('partLabel').textContent = partNames[sc.dataset.part] || '';
    document.body.classList.toggle('vscene-on', sc.classList.contains('vscene'));  // video scenes: keep the bottom-right corner clear
    document.getElementById('hudPos').textContent = (cur + 1) + ' / ' + scenes.length;
    document.querySelectorAll('#tocCols button').forEach(b => b.classList.toggle('cur', +b.dataset.k === cur));
    renderNotes();
  }
  function buildToc() {
    const cols = document.getElementById('tocCols');
    // columns follow the slide order: a scene whose part already ended earlier (e.g. the ending after the
    // appendix) joins the current last column, so numbers always read 01 → 25 in sequence
    const groups = {}; let last = null;
    scenes.forEach((sc, k) => {
      let p = sc.dataset.part;
      if (groups[p] && p !== last) p = last;
      (groups[p] = groups[p] || []).push([sc, k]); last = p;
    });
    Object.keys(groups).forEach(p => {
      const col = document.createElement('div'); col.className = 'toc-col';
      col.innerHTML = `<h4>${partNames[p] || p}</h4>`;
      groups[p].forEach(([sc, k]) => {
        const b = document.createElement('button');
        b.dataset.k = k;
        b.innerHTML = `<i>${String(k + 1).padStart(2, '0')}</i>${sc.dataset.title}`;
        b.addEventListener('click', () => { toggle('toc', false); go(k); });
        col.appendChild(b);
      });
      cols.appendChild(col);
    });
  }
  function toggle(id, force) {
    const el = document.getElementById(id);
    const on = force === undefined ? !el.classList.contains('on') : force;
    el.classList.toggle('on', on);
    return on;
  }

  /* notes */
  let notesWin = null;
  function sceneNotes(sc) { const n = sc && sc.querySelector('.notes'); return n ? n.textContent.trim().replace(/\n\s+/g, '\n') : ''; }
  function renderNotes() {
    const sc = scenes[cur]; const nx = scenes[cur + 1];
    document.getElementById('npScene').textContent = `${cur + 1}. ${sc.dataset.title}`;
    document.getElementById('npBody').textContent = sceneNotes(sc);
    document.getElementById('npNext').textContent = nx ? `다음 → ${nx.dataset.title}` : '마지막 화면';
    if (notesWin && !notesWin.closed) {
      const d = notesWin.document;
      d.getElementById('t').textContent = `${cur + 1} / ${scenes.length} · ${sc.dataset.title}`;
      d.getElementById('b').textContent = sceneNotes(sc);
      d.getElementById('n').textContent = nx ? `다음 → ${nx.dataset.title}` : '마지막 화면';
    }
  }
  function openNotesWindow() {
    notesWin = window.open('', 'avf-notes', 'width=760,height=620');
    if (!notesWin) { toggle('notesPanel', true); return; }
    notesWin.document.open();
    notesWin.document.write(`<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>발표자 노트 — AI 가상착장 완료보고서</title>
      <style>body{margin:0;padding:28px 34px;background:#151514;color:#eee8de;font-family:"Malgun Gothic",sans-serif}
      #t{color:#d8bfa3;font-size:18px;font-weight:700}#c{float:right;color:#999;font-size:22px;font-variant-numeric:tabular-nums}
      #b{white-space:pre-line;font-size:22px;line-height:1.75;margin-top:18px}#n{margin-top:22px;color:#8f8a82;font-size:16px}
      .k{margin-top:26px;font-size:13px;color:#777}</style></head><body><div id="c">00:00</div><div id="t"></div><div id="b"></div><div id="n"></div>
      <div class="k">이 창에서도 ← → Space 키로 발표 화면을 넘길 수 있습니다.</div></body></html>`);
    notesWin.document.close();
    notesWin.document.addEventListener('keydown', onKey);
    renderNotes();
  }
  setInterval(() => {
    const s = Math.floor((Date.now() - startTime) / 1000);
    const t = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
    document.getElementById('npTimer').textContent = t;
    if (notesWin && !notesWin.closed) { const c = notesWin.document.getElementById('c'); if (c) c.textContent = t; }
  }, 1000);

  /* ---------- overlays: lightbox, drawers ---------- */
  function closeOverlays() {
    document.querySelectorAll('.drawer.on, #lightbox.on, #help.on').forEach(e => e.classList.remove('on'));
  }
  function anyOverlay() { return document.querySelector('.drawer.on, #lightbox.on, #toc.on, #help.on'); }
  document.addEventListener('click', e => {
    const z = e.target.closest('[data-zoom]');
    if (z && stage.contains(z)) {
      const src = z.dataset.zoom || z.getAttribute('src') || (z.querySelector('img') || {}).src;
      const lb = document.getElementById('lightbox');
      lb.querySelector('img').src = src; lb.classList.add('on');
      return;
    }
    if (e.target.closest('#lightbox')) { toggle('lightbox', false); return; }
    const d = e.target.closest('.btn-detail');
    if (d) { document.getElementById(d.dataset.detail).classList.add('on'); return; }
    if (e.target.closest('.dr-close')) { e.target.closest('.drawer, #lightbox').classList.remove('on'); return; }
    if (e.target.id === 'help') toggle('help', false);
    if (e.target.id === 'toc') toggle('toc', false);
  });
  document.getElementById('npPopup').addEventListener('click', openNotesWindow);
  // never leave focus on a button (Space must always mean "next")
  document.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setTimeout(() => b.blur(), 0); }, true);

  /* ---------- HUD ---------- */
  const hud = document.getElementById('hud');
  let hudTimer;
  document.addEventListener('mousemove', e => {
    document.body.classList.remove('hide-cursor');
    // video control rows sit near the bottom edge — keep the HUD from covering them
    if (e.target.closest && e.target.closest('.vs-ctrl')) hud.classList.remove('show');
    else if (e.clientY > window.innerHeight - 110) { hud.classList.add('show'); }
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => { hud.classList.remove('show'); if (document.fullscreenElement) document.body.classList.add('hide-cursor'); }, 2400);
  });
  hud.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    ({ prev, next, toc: () => toggle('toc'), replay, skip, notes: () => toggle('notesPanel'), fs: fullscreen, help: () => toggle('help') })[b.dataset.cmd]();
    b.blur();
  });
  function fullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen();
  }

  /* ---------- keyboard ---------- */
  function onKey(e) {
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' && e.target.type === 'range' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const sc = scenes[cur]; const h = hooks[sc.id];
    if (h && h.key && h.key(e, sc)) { e.preventDefault(); return; }
    switch (k) {
      case 'ArrowRight': case 'PageDown': case ' ': case 'Enter':
        if (k === 'Enter' && tag === 'button') return;
        e.preventDefault(); if (!anyOverlay()) next(); else closeOverlays(); break;
      case 'ArrowLeft': case 'PageUp': e.preventDefault(); if (!anyOverlay()) prev(); else closeOverlays(); break;
      case 'Home': e.preventDefault(); go(0); break;
      case 'End': e.preventDefault(); go(scenes.length - 1); break;
      case 'f': case 'F': fullscreen(); break;
      case 't': case 'T': toggle('toc'); break;
      case 'n': if (!e.shiftKey) toggle('notesPanel'); break;
      case 'N': openNotesWindow(); break;
      case 'r': case 'R': replay(); break;
      case 's': case 'S': skip(); break;
      case 'p': case 'P': {
        const v = window.AVF.activeVideo(); if (v) { v.paused ? v.play() : v.pause(); }
        break;
      }
      case 'd': case 'D': {
        const open = document.querySelector('.drawer.on');
        if (open) open.classList.remove('on');
        else { const b = sc.querySelector('.btn-detail'); if (b) document.getElementById(b.dataset.detail).classList.add('on'); }
        break;
      }
      case '?': toggle('help'); break;
      case 'Escape': toggle('toc', false); toggle('help', false); closeOverlays(); break;
    }
  }
  document.addEventListener('keydown', onKey);
  // prevent space/enter on focused buttons from double-firing
  document.addEventListener('keyup', e => { if (e.key === ' ' && document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.blur(); });

  /* ---------- touch / click navigation on empty area ---------- */
  let tx = null;
  document.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  document.addEventListener('touchend', e => { if (tx === null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 60) (dx < 0 ? next : prev)(); tx = null; });

  /* ---------- public API for scenes.js ---------- */
  window.AVF = {
    hook(id, h) { hooks[id] = h; },
    current: () => scenes[cur],
    go, next, prev,
    activeVideo() {
      const sc = scenes[cur]; if (!sc) return null;
      const vids = Array.from(sc.querySelectorAll('video'));
      return vids.find(v => !v.paused) || vids.find(v => v.closest('.ov-zoom.on')) || vids[0] || null;
    }
  };

  /* ---------- init ---------- */
  buildToc();
  window.addEventListener('DOMContentLoaded', () => {
    const idx = scenes.findIndex(s => '#' + s.id === location.hash);
    // fonts can take a moment — wait for them so the opening is not janky
    const start = () => go(idx >= 0 ? idx : 0, { force: true });
    if (document.fonts && document.fonts.ready) Promise.race([Promise.all([document.fonts.ready, window.AVF_READY]), new Promise(r => setTimeout(r, window.AVF_READY ? 8000 : 1500))]).then(start);
    else start();
  });
  // direct jump by editing the URL hash (e.g. index.html#s-cost)
  window.addEventListener('hashchange', () => {
    const idx = scenes.findIndex(s => '#' + s.id === location.hash);
    if (idx >= 0 && idx !== cur) go(idx);
  });
})();
